from celery import Celery
from app.config import settings

celery_app = Celery(
    "ml_platform",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_queues={
        "high_priority": {"exchange": "high_priority", "routing_key": "high_priority"},
        "default": {"exchange": "default", "routing_key": "default"},
        "low_priority": {"exchange": "low_priority", "routing_key": "low_priority"},
    },
    task_default_queue="default",
)
