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
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.cluster import KMeans, DBSCAN
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import (
    accuracy_score, average_precision_score, classification_report, confusion_matrix,
    f1_score, mean_absolute_error, mean_squared_error, precision_score, r2_score,
    recall_score, roc_auc_score, silhouette_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler, MinMaxScaler
from xgboost import XGBClassifier, XGBRegressor
from lightgbm import LGBMClassifier, LGBMRegressor
from catboost import CatBoostClassifier, CatBoostRegressor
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
    "HistGradientBoostingClassifier": HistGradientBoostingClassifier,
    "XGBClassifier": XGBClassifier,
    "LGBMClassifier": LGBMClassifier,
    "CatBoostClassifier": CatBoostClassifier,
    "LinearRegression": LinearRegression,
    "RandomForestRegressor": RandomForestRegressor,
    "GradientBoostingRegressor": GradientBoostingRegressor,
    "HistGradientBoostingRegressor": HistGradientBoostingRegressor,
    "XGBRegressor": XGBRegressor,
    "LGBMRegressor": LGBMRegressor,
    "CatBoostRegressor": CatBoostRegressor,
    "KMeans": KMeans,
    "DBSCAN": DBSCAN,
}

TREE_MODEL_CLASSES = (
    RandomForestClassifier, RandomForestRegressor,
    GradientBoostingClassifier, GradientBoostingRegressor,
    HistGradientBoostingClassifier, HistGradientBoostingRegressor,
    XGBClassifier, XGBRegressor,
    LGBMClassifier, LGBMRegressor,
    CatBoostClassifier, CatBoostRegressor,
)
LINEAR_MODEL_CLASSES = (LogisticRegression, LinearRegression)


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

                # Time-based split setup: pre-sort the frame chronologically so downstream
                # index-based slicing produces clean past->future boundaries. The time column
                # itself is dropped from the feature list because it's a timestamp, not a
                # predictor (and LabelEncoder would turn it into a leaking ordinal id).
                time_col = cfg.get("time_split_column")
                time_boundaries = None
                if time_col and time_col in df.columns:
                    parsed = pd.to_datetime(df[time_col], errors="coerce")
                    df = df.assign(**{time_col: parsed}).dropna(subset=[time_col])
                    df = df.sort_values(time_col).reset_index(drop=True)
                    features = [f for f in features if f != time_col]
                    log_msg(r, job_id, f"Sorting chronologically by '{time_col}' for time-based split")
                elif time_col:
                    log_msg(r, job_id, f"time_split_column '{time_col}' not found; falling back to random split", "WARNING")
                    time_col = None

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
                    if time_col:
                        n = len(X)
                        n_test = max(1, int(n * test_size))
                        n_val = max(1, int(n * val_size)) if val_size > 0 else 0
                        n_train = n - n_test - n_val
                        if n_train < 1:
                            raise ValueError(
                                f"Time-based split left no training rows (n={n}, test={n_test}, val={n_val})"
                            )
                        X_train, y_train = X[:n_train], y[:n_train]
                        X_val, y_val = X[n_train:n_train + n_val], y[n_train:n_train + n_val]
                        X_test, y_test = X[n_train + n_val:], y[n_train + n_val:]
                        ts = df[time_col].reset_index(drop=True)
                        train_max = ts.iloc[n_train - 1] if n_train > 0 else None
                        val_max = ts.iloc[n_train + n_val - 1] if n_val > 0 else None
                        test_max = ts.iloc[-1]
                        time_boundaries = {
                            "column": time_col,
                            "train_end": str(train_max) if train_max is not None else None,
                            "val_end": str(val_max) if val_max is not None else None,
                            "test_end": str(test_max),
                        }
                        log_msg(
                            r, job_id,
                            f"Chronological split: train \u2264 {train_max} | val \u2264 {val_max} | test \u2264 {test_max}",
                        )
                        log_msg(r, job_id, f"Split: train={len(X_train)}, val={len(X_val)}, test={len(X_test)}")
                    else:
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

                # Apply class-weight strategy if the job requests balancing.
                if (
                    job.task_type == "classification"
                    and cfg.get("class_weight_strategy") == "balanced"
                    and y_train is not None
                ):
                    _apply_class_weight(
                        model_cls, init_kwargs, valid_params, y_train, log=lambda m: log_msg(r, job_id, m)
                    )

                model = model_cls(**init_kwargs)

                # --- SMOTE oversampling (after preprocessing, before fit, train split only) ---
                if (
                    job.task_type == "classification"
                    and cfg.get("smote")
                    and y_train is not None
                ):
                    try:
                        from imblearn.over_sampling import SMOTE
                        classes_before, counts_before = np.unique(y_train, return_counts=True)
                        if len(classes_before) >= 2 and counts_before.min() >= 2:
                            sm = SMOTE(random_state=42)
                            X_train, y_train = sm.fit_resample(X_train, y_train)
                            log_msg(
                                r, job_id,
                                f"SMOTE applied: train rows {int(counts_before.sum())} \u2192 {int(len(X_train))} "
                                f"(minority count {int(counts_before.min())} \u2192 {int(counts_before.max())})",
                            )
                        else:
                            log_msg(
                                r, job_id,
                                f"SMOTE skipped: minority class has fewer than 2 samples (counts={counts_before.tolist()})",
                                "WARNING",
                            )
                    except Exception as exc:
                        log_msg(r, job_id, f"SMOTE failed: {exc}. Continuing without oversampling.", "WARNING")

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

                # --- Probability calibration (classification only) ---
                # Wrap the fitted estimator with an isotonic CalibratedClassifierCV using the
                # validation split. This rescales predict_proba outputs so they're actually
                # interpretable as probabilities; rank order is preserved, so AUC/lift are
                # unchanged. For SHAP we explain the underlying base estimator, not the wrapper.
                base_estimator_for_shap = model
                calibration_applied = False
                if (
                    job.task_type == "classification"
                    and cfg.get("calibrate")
                    and X_val is not None
                    and y_val is not None
                    and len(X_val) > 0
                    and hasattr(model, "predict_proba")
                ):
                    try:
                        from sklearn.calibration import CalibratedClassifierCV
                        base_estimator_for_shap = model
                        calibrated = CalibratedClassifierCV(model, method="isotonic", cv="prefit")
                        calibrated.fit(X_val, y_val)
                        model = calibrated
                        calibration_applied = True
                        log_msg(r, job_id, "Probability calibration applied (isotonic, prefit on validation split)")
                    except Exception as exc:
                        log_msg(r, job_id, f"Calibration failed: {exc}. Continuing with uncalibrated model.", "WARNING")

                # --- Evaluate ---
                eval_report = _evaluate(model, X_train, y_train, X_val, y_val, X_test, y_test, job.task_type, r, job_id)
                if time_boundaries:
                    eval_report["time_split"] = time_boundaries
                if calibration_applied:
                    eval_report["calibration"] = {"method": "isotonic", "cv": "prefit"}

                # --- Threshold tuning (binary classification only) ---
                threshold_objective = cfg.get("threshold_tuning", "none")
                if (
                    job.task_type == "classification"
                    and threshold_objective
                    and threshold_objective != "none"
                    and hasattr(model, "predict_proba")
                    and X_val is not None and y_val is not None and len(X_val) > 0
                    and len(np.unique(y_val)) == 2
                ):
                    try:
                        classes = np.unique(y_val)
                        pos_label = classes[1]
                        proba_val = model.predict_proba(X_val)[:, 1]
                        threshold = _tune_threshold(y_val, proba_val, threshold_objective, pos_label)
                        # Recompute test metrics at the tuned threshold.
                        if X_test is not None and y_test is not None and len(X_test) > 0:
                            proba_test = model.predict_proba(X_test)[:, 1]
                            preds_tuned = (proba_test >= threshold).astype(int)
                            y_test_binary = (y_test == pos_label).astype(int)
                            tuned_metrics = {
                                "accuracy": round(float(accuracy_score(y_test_binary, preds_tuned)), 4),
                                "f1": round(float(f1_score(y_test_binary, preds_tuned, zero_division=0)), 4),
                                "precision": round(float(precision_score(y_test_binary, preds_tuned, zero_division=0)), 4),
                                "recall": round(float(recall_score(y_test_binary, preds_tuned, zero_division=0)), 4),
                            }
                            eval_report["threshold"] = {
                                "value": round(float(threshold), 4),
                                "objective": threshold_objective,
                                "test_metrics_at_threshold": tuned_metrics,
                            }
                            log_msg(
                                r, job_id,
                                f"Threshold tuned to {threshold:.3f} ({threshold_objective}). "
                                f"Test @ tuned: {tuned_metrics}",
                            )
                    except Exception as exc:
                        log_msg(r, job_id, f"Threshold tuning failed: {exc}", "WARNING")

                # --- Additional explainability artifacts (confusion matrix, feature importance,
                # prediction samples) so the validation page can render rich charts. ---
                try:
                    eval_report["explainability"] = _explainability(
                        model, features, X_test, y_test, job.task_type,
                        base_model=base_estimator_for_shap,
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

def _apply_class_weight(model_cls, init_kwargs: dict, valid_params: set, y_train, log) -> None:
    """
    Mutate init_kwargs in-place to enable class balancing, using whichever parameter the
    target estimator accepts:
      - sklearn estimators with a `class_weight` param  -> class_weight='balanced'
      - XGBoost / LightGBM binary classifiers           -> scale_pos_weight = neg / pos
      - CatBoost classifier                             -> auto_class_weights='Balanced'
    Regression / clustering / multiclass-without-support fall through with a warning.
    """
    classes, counts = np.unique(y_train, return_counts=True)
    is_binary = len(classes) == 2

    if "class_weight" in valid_params:
        init_kwargs.setdefault("class_weight", "balanced")
        log("Class balance: set class_weight='balanced'")
        return

    if "scale_pos_weight" in valid_params:
        if not is_binary:
            log(
                f"Class balance: scale_pos_weight only applies to binary targets "
                f"(got {len(classes)} classes); skipping.",
            )
            return
        neg, pos = counts[0], counts[1]
        if pos == 0:
            log("Class balance: positive class has 0 samples; skipping scale_pos_weight.")
            return
        ratio = float(neg) / float(pos)
        init_kwargs.setdefault("scale_pos_weight", ratio)
        log(f"Class balance: set scale_pos_weight={ratio:.3f} (neg={int(neg)}, pos={int(pos)})")
        return

    if "auto_class_weights" in valid_params:
        init_kwargs.setdefault("auto_class_weights", "Balanced")
        log("Class balance: set auto_class_weights='Balanced' (CatBoost)")
        return

    log(
        f"Class balance requested but {model_cls.__name__} exposes no class_weight, "
        f"scale_pos_weight, or auto_class_weights parameter; skipping.",
    )


def _tune_threshold(y_val, proba_val, objective: str, pos_label) -> float:
    """
    Pick a decision threshold on the validation split to optimize a business objective.

    - "max_f1":            sweep 0.01-0.99 step 0.01, pick the threshold that maximizes F1.
    - "max_lift_top_decile": pick the threshold at the 90th percentile of predicted probs,
                            i.e. the cutoff that surfaces the top-10% riskiest customers.
    """
    y_binary = (np.asarray(y_val) == pos_label).astype(int)
    proba = np.asarray(proba_val)
    if objective == "max_f1":
        grid = np.arange(0.01, 1.0, 0.01)
        best_t, best_score = 0.5, -1.0
        for t in grid:
            preds = (proba >= t).astype(int)
            score = f1_score(y_binary, preds, zero_division=0)
            if score > best_score:
                best_score = score
                best_t = float(t)
        return best_t
    if objective == "max_lift_top_decile":
        if len(proba) == 0:
            return 0.5
        return float(np.quantile(proba, 0.90))
    return 0.5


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
            classes = np.unique(y)
            if hasattr(model, "predict_proba"):
                proba_all = model.predict_proba(X)
                if len(classes) == 2:
                    proba = proba_all[:, 1]
                    split_metrics["roc_auc"] = round(float(roc_auc_score(y, proba)), 4)
                    split_metrics["pr_auc"] = round(float(average_precision_score(y, proba)), 4)
                    # lift@top-decile: positive rate in top 10% of ranked probs / overall positive rate
                    base_rate = float(np.mean(y == classes[1]))
                    if base_rate > 0:
                        n_top = max(1, int(len(proba) * 0.1))
                        top_idx = np.argsort(proba)[::-1][:n_top]
                        top_rate = float(np.mean(y[top_idx] == classes[1]))
                        split_metrics["lift_top_decile"] = round(top_rate / base_rate, 4)
                elif len(classes) > 2:
                    split_metrics["pr_auc"] = round(
                        float(average_precision_score(y, proba_all, average="macro")), 4
                    )
        elif task_type == "regression":
            split_metrics["mae"] = round(float(mean_absolute_error(y, preds)), 4)
            split_metrics["rmse"] = round(float(np.sqrt(mean_squared_error(y, preds))), 4)
            split_metrics["r2"] = round(float(r2_score(y, preds)), 4)

        report[split_name] = split_metrics
        if split_name == "val":
            publish(r, job_id, "metric", {"split": "val", **split_metrics})

    log_msg(r, job_id, f"Test metrics: {report.get('test', {})}")
    return report


def _explainability(
    model, features: list[str], X_test, y_test, task_type: str,
    base_model=None,
) -> dict:
    """
    Compute artifacts the post-training validation page renders:
      - feature_importance: ranked list of (feature, importance)
      - confusion_matrix: 2D matrix + class labels (classification only)
      - predictions_sample: up to 200 (true, predicted) pairs (regression: residuals plot)
      - shap.global: mean |SHAP| per feature (top 30)
      - shap.per_row: up to 100 rows with per-feature SHAP values for waterfall plots
    Best-effort — failures are caught by the caller.

    base_model: the uncalibrated estimator to use for SHAP + importance readings, when
    `model` is wrapped by CalibratedClassifierCV (SHAP can't explain the wrapper directly).
    """
    out: dict = {}
    shap_source = base_model if base_model is not None else model

    # Feature importance via model attribute, falling back to coefficients.
    importances: list[float] | None = None
    if hasattr(shap_source, "feature_importances_"):
        importances = [float(v) for v in shap_source.feature_importances_]
    elif hasattr(shap_source, "coef_"):
        coef = np.asarray(shap_source.coef_)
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

    # --- SHAP (global summary + per-row waterfalls) ---
    shap_out = _shap(shap_source, features, X_test, task_type)
    if shap_out:
        out["shap"] = shap_out

    return out


def _shap(base, features: list[str], X_test, task_type: str) -> dict:
    """
    Compute SHAP values for global feature impact + per-row waterfalls.
    Best-effort: any failure returns {} rather than raising.
    """
    try:
        import shap as shap_lib
    except Exception:
        return {}

    if X_test is None or len(X_test) == 0:
        return {}

    try:
        X_arr = np.asarray(X_test)
        n_rows = min(200, len(X_arr))
        X_sample = X_arr[:n_rows]

        if isinstance(base, TREE_MODEL_CLASSES):
            explainer = shap_lib.TreeExplainer(base)
        elif isinstance(base, LINEAR_MODEL_CLASSES):
            explainer = shap_lib.LinearExplainer(base, X_sample)
        else:
            return {}

        shap_values = explainer.shap_values(X_sample)
        expected = explainer.expected_value

        # For binary classifiers some explainers return a list [neg, pos] — pick positive.
        if isinstance(shap_values, list):
            shap_values = shap_values[-1]
            if isinstance(expected, (list, np.ndarray)) and np.ndim(expected) > 0:
                expected = expected[-1]

        shap_values = np.asarray(shap_values)
        # Newer SHAP on multiclass returns shape (n, n_features, n_classes) — collapse
        # to positive class for binary, or mean |.| over classes for multiclass.
        if shap_values.ndim == 3:
            if shap_values.shape[-1] == 2:
                shap_values = shap_values[:, :, 1]
                if isinstance(expected, (list, np.ndarray)) and np.ndim(expected) > 0:
                    expected = np.asarray(expected)[-1]
            else:
                shap_values = np.mean(np.abs(shap_values), axis=-1)

        if shap_values.shape[1] != len(features):
            return {}

        mean_abs = np.mean(np.abs(shap_values), axis=0)
        global_summary = sorted(
            [
                {"feature": f, "mean_abs_shap": round(float(v), 4)}
                for f, v in zip(features, mean_abs)
            ],
            key=lambda r: r["mean_abs_shap"],
            reverse=True,
        )[:30]

        base_value = float(expected) if np.isscalar(expected) else float(np.asarray(expected).ravel()[0])

        # Per-row contributions — cap at 100 rows.
        n_waterfall = min(100, n_rows)
        try:
            preds = base.predict(X_sample[:n_waterfall])
            preds = [float(p) for p in preds]
        except Exception:
            preds = [None] * n_waterfall

        per_row = []
        for i in range(n_waterfall):
            per_row.append({
                "row_idx": int(i),
                "base_value": round(base_value, 4),
                "prediction": preds[i] if preds[i] is None else round(preds[i], 4),
                "contributions": [
                    {
                        "feature": f,
                        "shap": round(float(shap_values[i][j]), 4),
                        "value": round(float(X_sample[i][j]), 4),
                    }
                    for j, f in enumerate(features)
                ],
            })

        return {"global": global_summary, "per_row": per_row}
    except Exception:
        return {}
