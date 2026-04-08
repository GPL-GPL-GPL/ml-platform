.PHONY: up down build migrate init-db logs worker api frontend

up:
	docker compose up -d

down:
	docker compose down

build:
	docker compose build

# Run DB migrations inside the API container
migrate:
	docker compose exec api alembic upgrade head

# Create first admin user interactively
init-db:
	docker compose exec api python scripts/init_db.py

# Create MLflow database
init-mlflow-db:
	docker compose exec api python scripts/create_mlflow_db.py

logs:
	docker compose logs -f api worker

worker-logs:
	docker compose logs -f worker

# Scale workers
scale-workers:
	docker compose up -d --scale worker=4

# Local dev without Docker
dev-backend:
	cd backend && uvicorn app.main:app --reload --port 8000

dev-worker:
	cd backend && celery -A app.workers.celery_app worker --loglevel=info

dev-frontend:
	cd frontend && npm run dev
