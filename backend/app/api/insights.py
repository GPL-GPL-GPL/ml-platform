"""
Insights API: dataset preview, profiling, recommendations, and model suggestions
that power the guided experiment-setup wizard on the frontend.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.db import Dataset, User
from app.api.deps import get_current_user
from app.core.storage import storage
from app.core import insights

router = APIRouter(tags=["insights"])


async def _load_df(dataset_id: str, db: AsyncSession):
    result = await db.execute(
        select(Dataset).where(Dataset.id == dataset_id, Dataset.is_deleted == False)
    )
    dataset = result.scalar_one_or_none()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    try:
        local_path = await storage.download_path(dataset.storage_path)
        df = insights.load_dataset(local_path, dataset.original_filename)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not load dataset: {exc}")
    return dataset, df


@router.get("/datasets/{dataset_id}/preview")
async def dataset_preview(
    dataset_id: str,
    n: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return the first N rows of a dataset for the preview table."""
    _, df = await _load_df(dataset_id, db)
    return insights.preview_rows(df, n=n)


@router.get("/datasets/{dataset_id}/profile")
async def dataset_profile(
    dataset_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Full per-column profiling plus a quality score."""
    _, df = await _load_df(dataset_id, db)
    return insights.profile_all(df)


@router.get("/datasets/{dataset_id}/correlations")
async def dataset_correlations(
    dataset_id: str,
    max_cols: int = Query(20, ge=2, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Numeric correlation matrix (top-variance columns)."""
    _, df = await _load_df(dataset_id, db)
    return insights.correlation_matrix(df, max_cols=max_cols)


@router.get("/datasets/{dataset_id}/recommendations")
async def dataset_recommendations(
    dataset_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Suggested target columns and inferred task types."""
    _, df = await _load_df(dataset_id, db)
    return insights.recommend_for_dataset(df)


@router.get("/datasets/{dataset_id}/feature-recommendations")
async def dataset_feature_recommendations(
    dataset_id: str,
    target: str = Query(..., description="Name of the chosen target column"),
    k: int = Query(15, ge=1, le=10000, description="How many top features to flag as recommended; ALL columns are still returned ranked"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Rank ALL candidate features for a chosen target.
    `k` only controls how many of the top-ranked features get
    `selected_by_default = True`. Every column is returned regardless.
    """
    _, df = await _load_df(dataset_id, db)
    return insights.recommend_features(df, target=target, k=k)


@router.get("/recommendations/models")
async def model_recommendations(
    task_type: str = Query(..., regex="^(classification|regression|clustering)$"),
    n_rows: int = Query(0, ge=0),
    n_features: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
):
    """Return ranked model cards for a given task and dataset shape."""
    return {"models": insights.recommend_models(task_type, n_rows, n_features)}


@router.get("/recommendations/presets/{model_name}")
async def model_presets(
    model_name: str,
    current_user: User = Depends(get_current_user),
):
    """Return quick/balanced/best hyperparameter presets for a model."""
    return insights.hyperparam_presets(model_name)


@router.get("/recommendations/training-estimate")
async def training_estimate(
    model_name: str,
    n_rows: int = Query(..., ge=1),
    n_features: int = Query(..., ge=1),
    current_user: User = Depends(get_current_user),
):
    """
    Very rough training-time estimate so the wizard can warn users
    before they kick off something that will take a long time.
    """
    base = {
        "LogisticRegression": 0.000002,
        "LinearRegression": 0.000001,
        "RandomForestClassifier": 0.00002,
        "RandomForestRegressor": 0.00002,
        "GradientBoostingClassifier": 0.00006,
        "GradientBoostingRegressor": 0.00006,
        "HistGradientBoostingClassifier": 0.000015,
        "HistGradientBoostingRegressor": 0.000015,
        "XGBClassifier": 0.000015,
        "XGBRegressor": 0.000015,
        "LGBMClassifier": 0.00001,
        "LGBMRegressor": 0.00001,
        "CatBoostClassifier": 0.00003,
        "CatBoostRegressor": 0.00003,
        "KMeans": 0.000003,
        "DBSCAN": 0.00001,
    }
    factor = base.get(model_name, 0.00001)
    seconds = max(1.0, factor * n_rows * n_features * 100)
    return {
        "model_name": model_name,
        "estimated_seconds": round(seconds, 1),
        "estimated_label": (
            "under a minute" if seconds < 60
            else f"about {round(seconds / 60)} minutes" if seconds < 3600
            else f"about {round(seconds / 3600, 1)} hours"
        ),
    }
