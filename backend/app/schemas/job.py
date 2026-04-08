from pydantic import BaseModel
from datetime import datetime
from app.models.db import JobStatus


class JobCreate(BaseModel):
    name: str
    dataset_id: str
    model_type: str
    task_type: str
    target_column: str | None = None
    feature_columns: list[str] | None = None
    hyperparameters: dict = {}
    preprocessing_config: dict = {}
    priority: int = 5


class JobOut(BaseModel):
    id: str
    name: str
    dataset_id: str
    status: JobStatus
    model_type: str
    task_type: str
    target_column: str | None
    feature_columns: list | None
    hyperparameters: dict
    preprocessing_config: dict
    celery_task_id: str | None
    mlflow_run_id: str | None
    mlflow_experiment_id: str | None
    created_by: str
    created_at: datetime
    started_at: datetime | None
    completed_at: datetime | None
    error_message: str | None
    evaluation_report: dict | None
    priority: int
    queue: str

    model_config = {"from_attributes": True}
