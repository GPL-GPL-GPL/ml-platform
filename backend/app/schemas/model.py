from pydantic import BaseModel
from datetime import datetime
from app.models.db import ModelStage


class ModelSnapshotOut(BaseModel):
    id: str
    job_id: str
    name: str
    mlflow_run_id: str
    mlflow_model_uri: str | None
    stage: ModelStage
    version: int
    metrics: dict
    params: dict
    tags: dict
    created_at: datetime
    promoted_at: datetime | None
    promoted_by: str | None

    model_config = {"from_attributes": True}


class ModelPromoteRequest(BaseModel):
    stage: ModelStage


class ModelCompareRequest(BaseModel):
    run_ids: list[str]
