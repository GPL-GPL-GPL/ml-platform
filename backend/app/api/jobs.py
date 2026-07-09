import asyncio
import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models.db import Job, Dataset, DatasetStatus, JobStatus, AuditLog, AuditAction, User
from app.schemas.job import JobCreate, JobOut
from app.api.deps import get_current_user, require_trainer

router = APIRouter(prefix="/jobs", tags=["jobs"])

# Map task_type -> model_type -> estimated queue
QUEUE_MAP = {
    "classification": {
        "LogisticRegression": "default",
        "RandomForestClassifier": "default",
        "GradientBoostingClassifier": "low_priority",
        "HistGradientBoostingClassifier": "default",
        "XGBClassifier": "default",
        "LGBMClassifier": "default",
        "CatBoostClassifier": "low_priority",
        "NeuralNetwork": "low_priority",
    },
    "regression": {
        "LinearRegression": "default",
        "RandomForestRegressor": "default",
        "GradientBoostingRegressor": "low_priority",
        "HistGradientBoostingRegressor": "default",
        "XGBRegressor": "default",
        "LGBMRegressor": "default",
        "CatBoostRegressor": "low_priority",
    },
    "clustering": {"KMeans": "default", "DBSCAN": "default"},
}


@router.get("", response_model=list[JobOut])
async def list_jobs(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Job).order_by(Job.created_at.desc()).limit(200))
    return result.scalars().all()


@router.post("", response_model=JobOut, status_code=202)
async def create_job(
    body: JobCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_trainer),
):
    ds_result = await db.execute(
        select(Dataset).where(Dataset.id == body.dataset_id, Dataset.is_deleted == False)
    )
    dataset = ds_result.scalar_one_or_none()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(status_code=400, detail=f"Dataset is not ready (status: {dataset.status})")

    queue = QUEUE_MAP.get(body.task_type, {}).get(body.model_type, "default")

    job = Job(
        name=body.name,
        dataset_id=body.dataset_id,
        model_type=body.model_type,
        task_type=body.task_type,
        target_column=body.target_column,
        feature_columns=body.feature_columns,
        hyperparameters=body.hyperparameters,
        preprocessing_config=body.preprocessing_config,
        created_by=current_user.id,
        priority=body.priority,
        queue=queue,
        status=JobStatus.QUEUED,
    )
    db.add(job)
    await db.flush()

    from app.workers.tasks import run_training_pipeline
    task = run_training_pipeline.apply_async(
        args=[job.id],
        queue=queue,
        priority=body.priority,
    )
    job.celery_task_id = task.id

    log = AuditLog(
        user_id=current_user.id,
        user_email=current_user.email,
        action=AuditAction.JOB_SUBMIT,
        resource_type="job",
        resource_id=job.id,
        ip_address=request.client.host if request.client else None,
        metadata_={"model_type": body.model_type, "task_type": body.task_type},
    )
    db.add(log)
    return job


@router.get("/{job_id}", response_model=JobOut)
async def get_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Job).where(Job.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.delete("/{job_id}", status_code=202)
async def cancel_job(
    job_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_trainer),
):
    result = await db.execute(select(Job).where(Job.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status not in (JobStatus.QUEUED, JobStatus.RUNNING, JobStatus.PREPROCESSING):
        raise HTTPException(status_code=400, detail=f"Cannot cancel job in state {job.status}")

    if job.status == JobStatus.QUEUED:
        # No worker is running this job yet — skip CANCELLING and finalize immediately.
        job.status = JobStatus.CANCELLED
        job.completed_at = func.now()
    else:
        # Worker is active — set Redis flag so it checks and stops.
        import redis as redis_lib
        from app.config import settings
        r = redis_lib.from_url(settings.redis_url)
        r.set(f"job:{job_id}:cancel", "1", ex=3600)
        job.status = JobStatus.CANCELLING

    log = AuditLog(
        user_id=current_user.id,
        user_email=current_user.email,
        action=AuditAction.JOB_CANCEL,
        resource_type="job",
        resource_id=job_id,
        ip_address=request.client.host if request.client else None,
    )
    db.add(log)
    return {"message": "Job cancelled" if job.status == JobStatus.CANCELLED else "Cancellation requested"}


@router.get("/{job_id}/stream")
async def stream_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Job).where(Job.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    async def event_generator():
        import redis.asyncio as aioredis
        from app.config import settings

        r = await aioredis.from_url(settings.redis_url)
        pubsub = r.pubsub()
        await pubsub.subscribe(f"job:{job_id}:logs")

        try:
            while True:
                # Check job status from DB every 2 seconds via a background task
                message = await asyncio.wait_for(pubsub.get_message(ignore_subscribe_messages=True), timeout=2.0)
                if message:
                    data = message["data"]
                    if isinstance(data, bytes):
                        data = data.decode()
                    try:
                        parsed = json.loads(data)
                        event_type = parsed.get("type", "log")
                        yield f"event: {event_type}\ndata: {json.dumps(parsed)}\n\n"
                    except json.JSONDecodeError:
                        yield f"event: log\ndata: {json.dumps({'message': data})}\n\n"
                else:
                    # Poll DB for status
                    async with db.__class__(db.get_bind()) as status_db:
                        pass
                    yield f"event: ping\ndata: {{}}\n\n"

                    # Check terminal states
                    db_result = await db.execute(select(Job).where(Job.id == job_id))
                    current_job = db_result.scalar_one_or_none()
                    if current_job and current_job.status in (
                        JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED
                    ):
                        yield f"event: status\ndata: {json.dumps({'status': current_job.status.value})}\n\n"
                        break
        except asyncio.CancelledError:
            pass
        finally:
            await pubsub.unsubscribe(f"job:{job_id}:logs")
            await r.aclose()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
