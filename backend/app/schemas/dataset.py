from pydantic import BaseModel
from datetime import datetime
from app.models.db import DatasetStatus


class DatasetOut(BaseModel):
    id: str
    name: str
    original_filename: str
    size_bytes: int
    sha256_hash: str | None
    status: DatasetStatus
    schema_info: dict | None
    quality_report: dict | None
    uploaded_by: str
    created_at: datetime
    description: str | None

    model_config = {"from_attributes": True}


class DatasetUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
