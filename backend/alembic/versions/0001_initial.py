"""Initial schema

Revision ID: 0001
Revises:
Create Date: 2026-04-07

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True, index=True),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=False),
        sa.Column("role", sa.Enum("VIEWER", "ANALYST", "TRAINER", "ADMIN", name="userrole"), nullable=False, server_default="ANALYST"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table(
        "datasets",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("original_filename", sa.String(500), nullable=False),
        sa.Column("storage_path", sa.String(1000), nullable=False),
        sa.Column("size_bytes", sa.BigInteger(), server_default="0"),
        sa.Column("sha256_hash", sa.String(64), nullable=True),
        sa.Column("status", sa.Enum("UPLOADING", "UPLOADED", "PREPROCESSING", "READY", "ERROR", name="datasetstatus"), server_default="UPLOADING"),
        sa.Column("schema_info", postgresql.JSONB(), nullable=True),
        sa.Column("quality_report", postgresql.JSONB(), nullable=True),
        sa.Column("uploaded_by", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("is_deleted", sa.Boolean(), server_default="false"),
        sa.Column("description", sa.Text(), nullable=True),
    )

    op.create_table(
        "jobs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("dataset_id", sa.String(36), sa.ForeignKey("datasets.id"), nullable=False),
        sa.Column("status", sa.Enum(
            "PENDING", "QUEUED", "PREPROCESSING", "PREPROCESSING_FAILED",
            "RUNNING", "COMPLETED", "FAILED", "CANCELLING", "CANCELLED",
            name="jobstatus"
        ), server_default="PENDING"),
        sa.Column("model_type", sa.String(100), nullable=False),
        sa.Column("task_type", sa.String(50), nullable=False),
        sa.Column("hyperparameters", postgresql.JSONB(), server_default="{}"),
        sa.Column("preprocessing_config", postgresql.JSONB(), server_default="{}"),
        sa.Column("target_column", sa.String(255), nullable=True),
        sa.Column("feature_columns", postgresql.JSONB(), nullable=True),
        sa.Column("celery_task_id", sa.String(255), nullable=True),
        sa.Column("mlflow_run_id", sa.String(255), nullable=True),
        sa.Column("mlflow_experiment_id", sa.String(255), nullable=True),
        sa.Column("created_by", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("evaluation_report", postgresql.JSONB(), nullable=True),
        sa.Column("priority", sa.Integer(), server_default="5"),
        sa.Column("queue", sa.String(50), server_default="default"),
    )

    op.create_table(
        "model_snapshots",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("job_id", sa.String(36), sa.ForeignKey("jobs.id"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("mlflow_run_id", sa.String(255), nullable=False),
        sa.Column("mlflow_model_uri", sa.String(1000), nullable=True),
        sa.Column("stage", sa.Enum("NONE", "STAGING", "PRODUCTION", "ARCHIVED", name="modelstage"), server_default="NONE"),
        sa.Column("version", sa.Integer(), server_default="1"),
        sa.Column("metrics", postgresql.JSONB(), server_default="{}"),
        sa.Column("params", postgresql.JSONB(), server_default="{}"),
        sa.Column("tags", postgresql.JSONB(), server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("promoted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("promoted_by", sa.String(36), nullable=True),
    )

    op.create_table(
        "audit_log",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), nullable=True),
        sa.Column("user_email", sa.String(255), nullable=True),
        sa.Column("action", sa.Enum(
            "UPLOAD", "DOWNLOAD", "DELETE", "JOB_SUBMIT", "JOB_CANCEL",
            "MODEL_PROMOTE", "LOGIN", "USER_CREATE",
            name="auditaction"
        ), nullable=False),
        sa.Column("resource_type", sa.String(100), nullable=True),
        sa.Column("resource_id", sa.String(36), nullable=True),
        sa.Column("ip_address", sa.String(45), nullable=True),
        sa.Column("user_agent", sa.String(500), nullable=True),
        sa.Column("timestamp", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("metadata", postgresql.JSONB(), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("audit_log")
    op.drop_table("model_snapshots")
    op.drop_table("jobs")
    op.drop_table("datasets")
    op.drop_table("users")
    op.execute("DROP TYPE IF EXISTS userrole")
    op.execute("DROP TYPE IF EXISTS datasetstatus")
    op.execute("DROP TYPE IF EXISTS jobstatus")
    op.execute("DROP TYPE IF EXISTS modelstage")
    op.execute("DROP TYPE IF EXISTS auditaction")
