from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    app_name: str = "ML Training Platform"
    environment: str = "development"
    secret_key: str = "changeme-in-production-32chars-min"
    access_token_expire_minutes: int = 480
    refresh_token_expire_days: int = 30

    # Database
    database_url: str = "postgresql+asyncpg://mlplatform:mlplatform@localhost:5432/mlplatform"

    # Redis
    redis_url: str = "redis://:mlplatform@localhost:6379/0"
    redis_password: str = "mlplatform"

    # MinIO / S3
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "datasets"
    minio_secure: bool = False

    # MLflow
    mlflow_tracking_uri: str = "http://localhost:5000"

    # Storage - local fallback
    local_storage_path: str = "/storage"

    # Rate limiting
    rate_limit_requests: int = 100
    rate_limit_period: int = 60  # seconds

    @property
    def sync_database_url(self) -> str:
        return self.database_url.replace("+asyncpg", "+psycopg2")

    @property
    def celery_broker_url(self) -> str:
        return self.redis_url

    @property
    def celery_result_backend(self) -> str:
        return self.redis_url


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
