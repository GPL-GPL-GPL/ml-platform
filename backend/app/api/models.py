from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.db import ModelSnapshot, ModelStage, AuditLog, AuditAction, User
from app.schemas.model import ModelSnapshotOut, ModelPromoteRequest
from app.api.deps import get_current_user, require_admin

router = APIRouter(prefix="/models", tags=["models"])


@router.get("", response_model=list[ModelSnapshotOut])
async def list_models(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(ModelSnapshot).order_by(ModelSnapshot.created_at.desc()))
    return result.scalars().all()


@router.get("/{model_id}", response_model=ModelSnapshotOut)
async def get_model(
    model_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(ModelSnapshot).where(ModelSnapshot.id == model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@router.post("/{model_id}/promote", response_model=ModelSnapshotOut)
async def promote_model(
    model_id: str,
    body: ModelPromoteRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    result = await db.execute(select(ModelSnapshot).where(ModelSnapshot.id == model_id))
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    # If promoting to Production, archive the current Production model
    if body.stage == ModelStage.PRODUCTION:
        prod_result = await db.execute(
            select(ModelSnapshot).where(
                ModelSnapshot.name == model.name,
                ModelSnapshot.stage == ModelStage.PRODUCTION,
            )
        )
        for prod_model in prod_result.scalars().all():
            if prod_model.id != model_id:
                prod_model.stage = ModelStage.ARCHIVED

    model.stage = body.stage
    model.promoted_at = datetime.now(timezone.utc)
    model.promoted_by = current_user.id

    log = AuditLog(
        user_id=current_user.id,
        user_email=current_user.email,
        action=AuditAction.MODEL_PROMOTE,
        resource_type="model",
        resource_id=model_id,
        ip_address=request.client.host if request.client else None,
        metadata_={"stage": body.stage.value},
    )
    db.add(log)
    return model


@router.get("/compare/runs")
async def compare_runs(
    run_ids: str,
    current_user: User = Depends(get_current_user),
):
    """Compare multiple MLflow runs. run_ids is comma-separated."""
    ids = [r.strip() for r in run_ids.split(",") if r.strip()]
    if len(ids) < 2:
        raise HTTPException(status_code=400, detail="Provide at least 2 run IDs to compare")

    import mlflow
    from app.config import settings
    mlflow.set_tracking_uri(settings.mlflow_tracking_uri)
    client = mlflow.tracking.MlflowClient()

    runs = []
    for run_id in ids:
        try:
            run = client.get_run(run_id)
            runs.append({
                "run_id": run_id,
                "params": run.data.params,
                "metrics": run.data.metrics,
                "tags": {k: v for k, v in run.data.tags.items() if not k.startswith("mlflow.")},
                "status": run.info.status,
                "start_time": run.info.start_time,
                "end_time": run.info.end_time,
            })
        except Exception as e:
            runs.append({"run_id": run_id, "error": str(e)})

    return {"runs": runs}
