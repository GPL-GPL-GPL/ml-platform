"""
Celery tasks: preprocess -> train -> evaluate pipeline.
Each task publishes structured log events to Redis pub/sub for real-time streaming.
"""
import json
import os
import tempfile
import traceback
from datetime import datetime, timezone

import mlflow
import mlflow.sklearn
import numpy as np
import pandas as pd
import redis
from celery import shared_task
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.cluster import KMeans, DBSCAN
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import (
    accuracy_score, classification_report, confusion_matrix,
    f1_score, mean_absolute_error, mean_squared_error, r2_score,
    roc_auc_score, silhouette_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler, MinMaxScaler
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.workers.celery_app import celery_app

# Sync SQLAlchemy for Celery workers
sync_engine = create_engine(settings.sync_database_url, pool_pre_ping=True)
SyncSession = sessionmaker(sync_engine)

MODEL_REGISTRY = {
    "LogisticRegression": LogisticRegression,
    "RandomForestClassifier": RandomForestClassifier,
    "GradientBoostingClassifier": GradientBoostingClassifier,
    "LinearRegression": LinearRegression,
    "RandomForestRegressor": RandomForestRegressor,
    "GradientBoostingRegressor": GradientBoostingRegressor,
    "KMeans": KMeans,
    "DBSCAN": DBSCAN,
}


def get_redis() -> redis.Redis:
    return redis.from_url(settings.redis_url, decode_responses=True)


def publish(r: redis.Redis, job_id: str, event_type: str, data: dict):
    payload = json.dumps({"type": event_type, "timestamp": datetime.now(timezone.utc).isoformat(), **data})
    r.publish(f"job:{job_id}:logs", payload)


def log_msg(r: redis.Redis, job_id: str, msg: str, level: str = "INFO"):
    publish(r, job_id, "log", {"level": level, "message": msg})


def check_cancelled(r: redis.Redis, job_id: str) -> bool:
    return bool(r.get(f"job:{job_id}:cancel"))


def update_job_status(session, job_id: str, status: str, **kwargs):
    from app.models.db import Job, JobStatus
    job = session.query(Job).filter_by(id=job_id).first()
    if job:
        job.status = JobStatus(status)
        for k, v in kwargs.items():
            setattr(job, k, v)
        session.commit()


# --- Preprocessing Task ---

@celery_app.task(bind=True, name="tasks.preprocess_dataset")
def preprocess_dataset_task(self, dataset_id: str):
    from app.models.db import Dataset, DatasetStatus
    r = get_redis()

    with SyncSession() as session:
        dataset = session.query(Dataset).filter_by(id=dataset_id).first()
        if not dataset:
            return

        dataset.status = DatasetStatus.PREPROCESSING
        session.commit()

        r.publish(f"dataset:{dataset_id}:status", json.dumps({"status": "PREPROCESSING"}))

        try:
            from app.core.storage import LocalStorage
            store = LocalStorage()
            import asyncio
            local_path = asyncio.get_event_loop().run_until_complete(store.download_path(dataset.storage_path))

            # Load
            ext = os.path.splitext(dataset.original_filename)[1].lower()
            if ext in (".csv",):
                df = pd.read_csv(local_path)
            elif ext in (".xlsx", ".xls"):
                df = pd.read_excel(local_path)
            elif ext == ".parquet":
                df = pd.read_parquet(local_path)
            elif ext == ".json":
                df = pd.read_json(local_path)
            else:
                raise ValueError(f"Unsupported file: {ext}")

            # Schema info
            schema_info = {
                "columns": list(df.columns),
                "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
                "shape": list(df.shape),
            }

            # Quality report
            quality_report = {}
            for col in df.columns:
                null_count = int(df[col].isna().sum())
                quality_report[col] = {
                    "null_count": null_count,
                    "null_pct": round(null_count / len(df) * 100, 2) if len(df) > 0 else 0,
                    "dtype": str(df[col].dtype),
                    "unique_count": int(df[col].nunique()),
                }
                if pd.api.types.is_numeric_dtype(df[col]):
                    stats = df[col].describe()
                    quality_report[col].update({
                        "mean": round(float(stats["mean"]), 4) if not pd.isna(stats["mean"]) else None,
                        "std": round(float(stats["std"]), 4) if not pd.isna(stats["std"]) else None,
                        "min": round(float(stats["min"]), 4) if not pd.isna(stats["min"]) else None,
                        "max": round(float(stats["max"]), 4) if not pd.isna(stats["max"]) else None,
                    })

            dataset.schema_info = schema_info
            dataset.quality_report = quality_report
            dataset.status = DatasetStatus.READY
            session.commit()

            r.publish(f"dataset:{dataset_id}:status", json.dumps({
                "status": "READY",
                "schema_info": schema_info,
                "quality_report": quality_report,
            }))

        except Exception as e:
            dataset.status = DatasetStatus.ERROR
            session.commit()
            r.publish(f"dataset:{dataset_id}:status", json.dumps({"status": "ERROR", "error": str(e)}))
            raise


# --- Training Pipeline Task ---

@celery_app.task(bind=True, name="tasks.run_training_pipeline")
def run_training_pipeline(self, job_id: str):
    from app.models.db import Job, JobStatus, ModelSnapshot, Dataset
    r = get_redis()

    with SyncSession() as session:
        job = session.query(Job).filter_by(id=job_id).first()
        if not job:
            return

        dataset = session.query(Dataset).filter_by(id=job.dataset_id).first()

        try:
            # --- Status: RUNNING ---
            job.status = JobStatus.RUNNING
            job.started_at = datetime.now(timezone.utc)
            job.celery_task_id = self.request.id
            session.commit()

            publish(r, job_id, "status", {"status": "RUNNING", "progress": 0})
            log_msg(r, job_id, f"Starting training job: {job.name}")
            log_msg(r, job_id, f"Model: {job.model_type} | Task: {job.task_type}")

            # --- MLflow experiment ---
            mlflow.set_tracking_uri(settings.mlflow_tracking_uri)
            experiment_name = f"job_{job_id}"
            exp = mlflow.set_experiment(experiment_name)
            job.mlflow_experiment_id = exp.experiment_id
            session.commit()

            with mlflow.start_run(run_name=job.name) as run:
                job.mlflow_run_id = run.info.run_id
                session.commit()

                mlflow.log_params(job.hyperparameters)
                mlflow.set_tag("job_id", job_id)
                mlflow.set_tag("model_type", job.model_type)
                mlflow.set_tag("task_type", job.task_type)
                mlflow.set_tag("dataset_id", job.dataset_id)

                # --- Load dataset ---
                log_msg(r, job_id, "Loading dataset...")
                if check_cancelled(r, job_id):
                    raise CancelledError()

                from app.core.storage import LocalStorage
                import asyncio
                store = LocalStorage()
                local_path = asyncio.get_event_loop().run_until_complete(
                    store.download_path(dataset.storage_path)
                )

                ext = os.path.splitext(dataset.original_filename)[1].lower()
                if ext == ".csv":
                    df = pd.read_csv(local_path)
                elif ext in (".xlsx", ".xls"):
                    df = pd.read_excel(local_path)
                elif ext == ".parquet":
                    df = pd.read_parquet(local_path)
                elif ext == ".json":
                    df = pd.read_json(local_path)
                else:
                    raise ValueError(f"Unsupported format: {ext}")

                log_msg(r, job_id, f"Dataset loaded: {df.shape[0]} rows x {df.shape[1]} cols")
                publish(r, job_id, "status", {"status": "RUNNING", "progress": 10})

                # --- Preprocessing ---
                cfg = job.preprocessing_config
                target = job.target_column
                features = job.feature_columns or [c for c in df.columns if c != target]

                log_msg(r, job_id, "Preprocessing data...")
                df = _preprocess(df, features, target, cfg, job.task_type)

                X = df[features].values
                y = df[target].values if target and target in df.columns else None

                if check_cancelled(r, job_id):
                    raise CancelledError()

                publish(r, job_id, "status", {"status": "RUNNING", "progress": 20})

                # --- Train/test split ---
                if job.task_type != "clustering" and y is not None:
                    test_size = cfg.get("test_size", 0.2)
                    val_size = cfg.get("val_size", 0.1)
                    stratify = y if job.task_type == "classification" and len(np.unique(y)) < 50 else None
                    X_train, X_test, y_train, y_test = train_test_split(
                        X, y, test_size=test_size + val_size, random_state=42, stratify=stratify
                    )
                    stratify_val = y_train if job.task_type == "classification" and len(np.unique(y_train)) < 50 else None
                    X_train, X_val, y_train, y_val = train_test_split(
                        X_train, y_train, test_size=val_size / (1 - test_size), random_state=42,
                        stratify=stratify_val,
                    )
                    log_msg(r, job_id, f"Split: train={len(X_train)}, val={len(X_val)}, test={len(X_test)}")
                else:
                    X_train = X_val = X_test = X
                    y_train = y_val = y_test = y

                # --- Build model ---
                model_cls = MODEL_REGISTRY.get(job.model_type)
                if not model_cls:
                    raise ValueError(f"Unknown model: {job.model_type}")

                # Filter hyperparams to valid ones
                import inspect
                valid_params = set(inspect.signature(model_cls.__init__).parameters.keys()) - {"self"}
                init_kwargs = {k: v for k, v in job.hyperparameters.items() if k in valid_params}
                model = model_cls(**init_kwargs)

                log_msg(r, job_id, f"Training {job.model_type}...")
                publish(r, job_id, "status", {"status": "RUNNING", "progress": 30})

                if check_cancelled(r, job_id):
                    raise CancelledError()

                # --- Fit ---
                if hasattr(model, "fit"):
                    if job.task_type == "clustering":
                        model.fit(X_train)
                    else:
                        model.fit(X_train, y_train)

                publish(r, job_id, "status", {"status": "RUNNING", "progress": 70})
                log_msg(r, job_id, "Training complete. Evaluating...")

                # --- Evaluate ---
                eval_report = _evaluate(model, X_train, y_train, X_val, y_val, X_test, y_test, job.task_type, r, job_id)

                # --- Additional explainability artifacts (confusion matrix, feature importance,
                # prediction samples) so the validation page can render rich charts. ---
                try:
                    eval_report["explainability"] = _explainability(
                        model, features, X_test, y_test, job.task_type
                    )
                except Exception as exc:
                    log_msg(r, job_id, f"Skipped explainability: {exc}", "WARNING")

                for metric_name, metric_val in eval_report.get("test", {}).items():
                    if isinstance(metric_val, (int, float)):
                        mlflow.log_metric(f"test_{metric_name}", metric_val)
                for metric_name, metric_val in eval_report.get("val", {}).items():
                    if isinstance(metric_val, (int, float)):
                        mlflow.log_metric(f"val_{metric_name}", metric_val)

                # --- Save model ---
                log_msg(r, job_id, "Saving model artifact...")
                with tempfile.TemporaryDirectory() as tmp_dir:
                    model_path = os.path.join(tmp_dir, "model")
                    mlflow.sklearn.log_model(model, "model")

                model_uri = f"runs:/{run.info.run_id}/model"

                # --- Register model in DB ---
                snapshot = ModelSnapshot(
                    job_id=job_id,
                    name=f"{job.model_type}_{job.task_type}",
                    mlflow_run_id=run.info.run_id,
                    mlflow_model_uri=model_uri,
                    metrics=eval_report.get("test", {}),
                    params=job.hyperparameters,
                    tags={"dataset_id": job.dataset_id},
                )
                session.add(snapshot)

                # --- Done ---
                job.status = JobStatus.COMPLETED
                job.completed_at = datetime.now(timezone.utc)
                job.evaluation_report = eval_report
                session.commit()

                publish(r, job_id, "status", {"status": "COMPLETED", "progress": 100})
                log_msg(r, job_id, f"Job completed. MLflow run: {run.info.run_id}")
                publish(r, job_id, "complete", {
                    "status": "COMPLETED",
                    "mlflow_run_id": run.info.run_id,
                    "metrics": eval_report.get("test", {}),
                })

        except CancelledError:
            job.status = JobStatus.CANCELLED
            job.completed_at = datetime.now(timezone.utc)
            session.commit()
            log_msg(r, job_id, "Job cancelled by user.", "WARNING")
            publish(r, job_id, "status", {"status": "CANCELLED"})

        except Exception as e:
            tb = traceback.format_exc()
            job.status = JobStatus.FAILED
            job.completed_at = datetime.now(timezone.utc)
            job.error_message = str(e)
            session.commit()
            log_msg(r, job_id, f"Job failed: {e}", "ERROR")
            log_msg(r, job_id, tb, "ERROR")
            publish(r, job_id, "status", {"status": "FAILED", "error": str(e)})
            raise


class CancelledError(Exception):
    pass


# --- Helpers ---

def _preprocess(df: pd.DataFrame, features: list, target: str | None, cfg: dict, task_type: str) -> pd.DataFrame:
    # Impute nulls
    impute_strategy = cfg.get("impute_strategy", "mean")
    for col in df.columns:
        if df[col].isna().any():
            if pd.api.types.is_numeric_dtype(df[col]):
                if impute_strategy == "mean":
                    df[col] = df[col].fillna(df[col].mean())
                elif impute_strategy == "median":
                    df[col] = df[col].fillna(df[col].median())
                else:
                    df[col] = df[col].fillna(0)
            else:
                df[col] = df[col].fillna(df[col].mode().iloc[0] if not df[col].mode().empty else "unknown")

    # Encode categoricals in features
    for col in features:
        if col in df.columns and not pd.api.types.is_numeric_dtype(df[col]):
            le = LabelEncoder()
            df[col] = le.fit_transform(df[col].astype(str))

    # Encode target for classification
    if target and target in df.columns and task_type == "classification":
        if not pd.api.types.is_numeric_dtype(df[target]):
            le = LabelEncoder()
            df[target] = le.fit_transform(df[target].astype(str))

    return df


def _evaluate(model, X_train, y_train, X_val, y_val, X_test, y_test, task_type: str, r, job_id: str) -> dict:
    report = {}

    if task_type == "clustering":
        labels = model.labels_ if hasattr(model, "labels_") else model.predict(X_test)
        score = silhouette_score(X_test, labels) if len(set(labels)) > 1 else -1
        report["test"] = {"silhouette_score": round(float(score), 4)}
        publish(r, job_id, "metric", {"silhouette_score": round(float(score), 4)})
        return report

    for split_name, (X, y) in [("val", (X_val, y_val)), ("test", (X_test, y_test))]:
        if X is None or y is None:
            continue
        preds = model.predict(X)
        split_metrics = {}

        if task_type == "classification":
            split_metrics["accuracy"] = round(float(accuracy_score(y, preds)), 4)
            split_metrics["f1_macro"] = round(float(f1_score(y, preds, average="macro", zero_division=0)), 4)
            if hasattr(model, "predict_proba") and len(np.unique(y)) == 2:
                proba = model.predict_proba(X)[:, 1]
                split_metrics["roc_auc"] = round(float(roc_auc_score(y, proba)), 4)
        elif task_type == "regression":
            split_metrics["mae"] = round(float(mean_absolute_error(y, preds)), 4)
            split_metrics["rmse"] = round(float(np.sqrt(mean_squared_error(y, preds))), 4)
            split_metrics["r2"] = round(float(r2_score(y, preds)), 4)

        report[split_name] = split_metrics
        if split_name == "val":
            publish(r, job_id, "metric", {"split": "val", **split_metrics})

    log_msg(r, job_id, f"Test metrics: {report.get('test', {})}")
    return report


def _explainability(model, features: list[str], X_test, y_test, task_type: str) -> dict:
    """
    Compute artifacts the post-training validation page renders:
      - feature_importance: ranked list of (feature, importance)
      - confusion_matrix: 2D matrix + class labels (classification only)
      - predictions_sample: up to 200 (true, predicted) pairs (regression: residuals plot)
    Best-effort — failures are caught by the caller.
    """
    out: dict = {}

    # Feature importance via model attribute, falling back to coefficients.
    importances: list[float] | None = None
    if hasattr(model, "feature_importances_"):
        importances = [float(v) for v in model.feature_importances_]
    elif hasattr(model, "coef_"):
        coef = np.asarray(model.coef_)
        if coef.ndim > 1:
            coef = np.mean(np.abs(coef), axis=0)
        importances = [float(abs(v)) for v in coef]

    if importances is not None and len(importances) == len(features):
        ranked = sorted(
            [{"feature": f, "importance": round(i, 4)} for f, i in zip(features, importances)],
            key=lambda r: r["importance"],
            reverse=True,
        )
        out["feature_importance"] = ranked[:30]

    if task_type == "classification" and y_test is not None:
        try:
            preds = model.predict(X_test)
            cm = confusion_matrix(y_test, preds)
            classes = sorted({*y_test.tolist(), *preds.tolist()})
            out["confusion_matrix"] = {
                "labels": [str(c) for c in classes],
                "matrix": [[int(v) for v in row] for row in cm.tolist()],
            }
            # Per-class report
            report_dict = classification_report(y_test, preds, output_dict=True, zero_division=0)
            out["per_class"] = {
                str(k): {
                    "precision": round(float(v["precision"]), 4),
                    "recall": round(float(v["recall"]), 4),
                    "f1": round(float(v["f1-score"]), 4),
                    "support": int(v["support"]),
                }
                for k, v in report_dict.items()
                if isinstance(v, dict) and "precision" in v
            }
        except Exception:
            pass

    if task_type == "regression" and y_test is not None:
        try:
            preds = model.predict(X_test)
            n = min(200, len(preds))
            idx = np.random.RandomState(42).choice(len(preds), size=n, replace=False)
            out["predictions_sample"] = [
                {"actual": float(y_test[i]), "predicted": float(preds[i]), "residual": float(y_test[i] - preds[i])}
                for i in idx
            ]
        except Exception:
            pass

    return out
