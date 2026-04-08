import hashlib
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models.db import Dataset, DatasetStatus, AuditLog, AuditAction, User
from app.schemas.dataset import DatasetOut, DatasetUpdate
from app.api.deps import get_current_user, require_analyst, require_admin
from app.core.storage import storage

router = APIRouter(prefix="/datasets", tags=["datasets"])


@router.get("", response_model=list[DatasetOut])
async def list_datasets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Dataset).where(Dataset.is_deleted == False).order_by(Dataset.created_at.desc())
    )
    return result.scalars().all()


@router.post("", response_model=DatasetOut, status_code=201)
async def upload_dataset(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_analyst),
):
    dataset_id = str(uuid.uuid4())
    ext = Path(file.filename).suffix.lower()
    if ext not in {".csv", ".xlsx", ".xls", ".parquet", ".json"}:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    key = f"raw/{dataset_id}{ext}"
    dataset = Dataset(
        id=dataset_id,
        name=file.filename,
        original_filename=file.filename,
        storage_path=key,
        status=DatasetStatus.UPLOADING,
        uploaded_by=current_user.id,
    )
    db.add(dataset)
    await db.flush()

    # Stream upload with SHA-256 computation
    hasher = hashlib.sha256()
    total_bytes = 0
    import tempfile, os
    tmp_path = tempfile.mktemp(suffix=ext)
    with open(tmp_path, "wb") as tmp:
        while chunk := await file.read(1024 * 1024):
            tmp.write(chunk)
            hasher.update(chunk)
            total_bytes += len(chunk)

    with open(tmp_path, "rb") as tmp:
        await storage.upload(key, tmp, total_bytes)
    os.unlink(tmp_path)

    dataset.sha256_hash = hasher.hexdigest()
    dataset.size_bytes = total_bytes
    dataset.status = DatasetStatus.UPLOADED

    # Kick off async preprocessing
    from app.workers.tasks import preprocess_dataset_task
    task = preprocess_dataset_task.apply_async(
        args=[dataset_id],
        queue="default",
    )
    dataset.status = DatasetStatus.PREPROCESSING

    log = AuditLog(
        user_id=current_user.id,
        user_email=current_user.email,
        action=AuditAction.UPLOAD,
        resource_type="dataset",
        resource_id=dataset_id,
        ip_address=request.client.host if request.client else None,
        metadata_={"filename": file.filename, "size_bytes": total_bytes},
    )
    db.add(log)
    return dataset


@router.get("/{dataset_id}", response_model=DatasetOut)
async def get_dataset(
    dataset_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Dataset).where(Dataset.id == dataset_id, Dataset.is_deleted == False))
    dataset = result.scalar_one_or_none()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return dataset


@router.patch("/{dataset_id}", response_model=DatasetOut)
async def update_dataset(
    dataset_id: str,
    body: DatasetUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_analyst),
):
    result = await db.execute(select(Dataset).where(Dataset.id == dataset_id, Dataset.is_deleted == False))
    dataset = result.scalar_one_or_none()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    if body.name is not None:
        dataset.name = body.name
    if body.description is not None:
        dataset.description = body.description
    return dataset


@router.delete("/{dataset_id}", status_code=204)
async def delete_dataset(
    dataset_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_analyst),
):
    result = await db.execute(select(Dataset).where(Dataset.id == dataset_id, Dataset.is_deleted == False))
    dataset = result.scalar_one_or_none()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    dataset.is_deleted = True
    log = AuditLog(
        user_id=current_user.id,
        user_email=current_user.email,
        action=AuditAction.DELETE,
        resource_type="dataset",
        resource_id=dataset_id,
        ip_address=request.client.host if request.client else None,
    )
    db.add(log)
