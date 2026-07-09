"""
Dataset insights: preview, recommendations, correlations, model suggestions.
Pure functions over a pandas DataFrame, callable from API endpoints.
"""
from typing import Any
import math

import numpy as np
import pandas as pd


# --- Loading ---

def load_dataset(local_path: str, original_filename: str) -> pd.DataFrame:
    import os
    ext = os.path.splitext(original_filename)[1].lower()
    if ext == ".csv":
        return pd.read_csv(local_path)
    if ext in (".xlsx", ".xls"):
        return pd.read_excel(local_path)
    if ext == ".parquet":
        return pd.read_parquet(local_path)
    if ext == ".json":
        return pd.read_json(local_path)
    raise ValueError(f"Unsupported file type: {ext}")


# --- Preview ---

def preview_rows(df: pd.DataFrame, n: int = 100) -> dict:
    sample = df.head(n)
    columns = list(sample.columns)
    rows = []
    for _, row in sample.iterrows():
        rows.append({col: _safe(row[col]) for col in columns})
    return {
        "columns": columns,
        "rows": rows,
        "total_rows": int(df.shape[0]),
        "preview_rows": int(sample.shape[0]),
    }


def _safe(v: Any) -> Any:
    if v is None:
        return None
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating,)):
        return float(v) if not (math.isnan(v) or math.isinf(v)) else None
    if isinstance(v, (np.bool_,)):
        return bool(v)
    if isinstance(v, (pd.Timestamp,)):
        return v.isoformat()
    return v


# --- Column profiling (deeper than what's stored at upload time) ---

def profile_column(df: pd.DataFrame, col: str) -> dict:
    s = df[col]
    n = len(s)
    null_count = int(s.isna().sum())
    unique = int(s.nunique(dropna=True))

    profile: dict[str, Any] = {
        "name": col,
        "dtype": str(s.dtype),
        "null_count": null_count,
        "null_pct": round(null_count / n * 100, 2) if n else 0,
        "unique_count": unique,
        "unique_pct": round(unique / n * 100, 2) if n else 0,
        "n_rows": n,
    }

    # Numeric column
    if pd.api.types.is_numeric_dtype(s):
        clean = s.dropna()
        if len(clean):
            profile["semantic_type"] = "numeric"
            profile["min"] = _safe(clean.min())
            profile["max"] = _safe(clean.max())
            profile["mean"] = _safe(round(float(clean.mean()), 4))
            profile["median"] = _safe(round(float(clean.median()), 4))
            profile["std"] = _safe(round(float(clean.std()), 4)) if len(clean) > 1 else None

            # Histogram (20 bins)
            try:
                counts, edges = np.histogram(clean, bins=min(20, max(unique, 2)))
                profile["histogram"] = {
                    "bins": [round(float(e), 4) for e in edges],
                    "counts": [int(c) for c in counts],
                }
            except Exception:
                profile["histogram"] = None
        else:
            profile["semantic_type"] = "numeric_empty"

    # Datetime column
    elif pd.api.types.is_datetime64_any_dtype(s):
        clean = s.dropna()
        profile["semantic_type"] = "datetime"
        if len(clean):
            profile["min"] = _safe(clean.min())
            profile["max"] = _safe(clean.max())

    # Boolean column
    elif pd.api.types.is_bool_dtype(s):
        profile["semantic_type"] = "boolean"
        vc = s.value_counts(dropna=True)
        profile["value_counts"] = [
            {"value": _safe(k), "count": int(v)} for k, v in vc.items()
        ]

    # Categorical / object
    else:
        profile["semantic_type"] = "categorical" if unique <= 50 else "high_cardinality_text"
        vc = s.astype(str).value_counts(dropna=True).head(20)
        profile["value_counts"] = [
            {"value": str(k), "count": int(v)} for k, v in vc.items()
        ]

    # Quality flags
    flags = []
    if profile["null_pct"] > 30:
        flags.append("high_nulls")
    if unique == 1:
        flags.append("constant")
    if unique == n and n > 10:
        flags.append("identifier_like")
    if profile["semantic_type"] == "high_cardinality_text":
        flags.append("high_cardinality")
    profile["flags"] = flags
    return profile


def profile_all(df: pd.DataFrame) -> dict:
    cols = [profile_column(df, c) for c in df.columns]
    quality_score = compute_quality_score(cols, df)
    return {
        "columns": cols,
        "quality_score": quality_score,
        "n_rows": int(df.shape[0]),
        "n_cols": int(df.shape[1]),
    }


def compute_quality_score(cols: list[dict], df: pd.DataFrame) -> dict:
    """Returns 0-100 score with reasons."""
    score = 100.0
    reasons = []

    # Penalty for nulls
    avg_null = float(np.mean([c["null_pct"] for c in cols])) if cols else 0
    if avg_null > 0:
        penalty = min(avg_null * 1.5, 30)
        score -= penalty
        if penalty > 5:
            reasons.append(f"Average null rate is {avg_null:.1f}%")

    # Penalty for too few rows
    if df.shape[0] < 100:
        score -= 25
        reasons.append("Dataset has fewer than 100 rows — limited statistical power")
    elif df.shape[0] < 500:
        score -= 10
        reasons.append("Dataset is small (<500 rows)")

    # Penalty for constant or identifier columns
    bad_cols = [c["name"] for c in cols if "constant" in c["flags"] or "identifier_like" in c["flags"]]
    if bad_cols:
        score -= min(len(bad_cols) * 5, 20)
        reasons.append(f"{len(bad_cols)} unusable column(s): {', '.join(bad_cols[:3])}")

    score = max(0, min(100, round(score)))

    grade = "A" if score >= 90 else "B" if score >= 75 else "C" if score >= 60 else "D" if score >= 40 else "F"
    return {"score": int(score), "grade": grade, "reasons": reasons}


# --- Correlation matrix ---

def correlation_matrix(df: pd.DataFrame, max_cols: int = 20) -> dict:
    numeric = df.select_dtypes(include=[np.number])
    if numeric.shape[1] < 2:
        return {"columns": [], "matrix": []}

    if numeric.shape[1] > max_cols:
        # Take columns with highest variance
        top = numeric.var().sort_values(ascending=False).head(max_cols).index.tolist()
        numeric = numeric[top]

    corr = numeric.corr().fillna(0)
    cols = list(corr.columns)
    matrix = [[round(float(corr.iloc[i, j]), 3) for j in range(len(cols))] for i in range(len(cols))]
    return {"columns": cols, "matrix": matrix}


# --- Smart recommendations ---

def recommend_for_dataset(df: pd.DataFrame) -> dict:
    """
    Returns suggested target columns, task types, and feature recommendations.
    """
    n_rows = df.shape[0]
    suggestions = []

    for col in df.columns:
        s = df[col]
        unique = s.nunique(dropna=True)
        null_pct = s.isna().sum() / n_rows * 100 if n_rows else 100
        if null_pct > 50:
            continue
        if unique <= 1:
            continue

        # Numeric -> regression candidate
        if pd.api.types.is_numeric_dtype(s):
            # Heuristic: if low cardinality numeric, could be classification (e.g. 0/1)
            if unique <= 10 and n_rows > 0 and unique / n_rows < 0.05:
                task = "classification"
                reason = f"Low-cardinality numeric ({unique} unique values), likely a class label"
                score = 75 if unique == 2 else 65
            else:
                task = "regression"
                reason = "Continuous numeric — suitable for regression"
                score = 70
            suggestions.append({
                "column": col,
                "task_type": task,
                "n_classes": int(unique) if task == "classification" else None,
                "score": score,
                "reason": reason,
                "null_pct": round(null_pct, 1),
            })

        # Boolean -> binary classification
        elif pd.api.types.is_bool_dtype(s):
            suggestions.append({
                "column": col,
                "task_type": "classification",
                "n_classes": 2,
                "score": 90,
                "reason": "Boolean column — perfect binary target",
                "null_pct": round(null_pct, 1),
            })

        # Categorical -> classification candidate (if reasonable cardinality)
        else:
            if 2 <= unique <= 20:
                suggestions.append({
                    "column": col,
                    "task_type": "classification",
                    "n_classes": int(unique),
                    "score": 85 if unique <= 10 else 65,
                    "reason": f"Categorical with {unique} classes — good classification target",
                    "null_pct": round(null_pct, 1),
                })

    suggestions.sort(key=lambda x: x["score"], reverse=True)
    return {
        "n_rows": n_rows,
        "n_cols": df.shape[1],
        "suggestions": suggestions[:10],
    }


def recommend_features(df: pd.DataFrame, target: str, k: int = 10) -> dict:
    """Rank candidate features by correlation/predictive proxy with target."""
    if target not in df.columns:
        return {"features": []}

    target_s = df[target]
    target_is_numeric = pd.api.types.is_numeric_dtype(target_s)

    rankings = []
    for col in df.columns:
        if col == target:
            continue
        col_s = df[col]
        if col_s.isna().sum() / len(df) > 0.5:
            continue

        score = 0.0
        why = ""

        try:
            if target_is_numeric and pd.api.types.is_numeric_dtype(col_s):
                # Pearson correlation magnitude
                corr = col_s.corr(target_s)
                score = abs(float(corr)) if corr is not None else 0
                why = f"r = {corr:.2f}"
            elif not target_is_numeric and pd.api.types.is_numeric_dtype(col_s):
                # ANOVA F approx: variance of group means / total variance
                groups = col_s.groupby(target_s).mean()
                if groups.std() and col_s.std():
                    score = min(1.0, float(groups.std() / col_s.std()))
                why = "Group-mean variance"
            elif target_is_numeric and not pd.api.types.is_numeric_dtype(col_s):
                groups = target_s.groupby(col_s).mean()
                if groups.std() and target_s.std():
                    score = min(1.0, float(groups.std() / target_s.std()))
                why = "Target varies across categories"
            else:
                # Two categoricals: Cramer's V approximation via contingency
                ct = pd.crosstab(col_s, target_s)
                from scipy.stats import chi2_contingency
                chi2, _, _, _ = chi2_contingency(ct)
                n = ct.sum().sum()
                phi2 = chi2 / n
                r, k2 = ct.shape
                denom = min(k2 - 1, r - 1)
                score = math.sqrt(phi2 / denom) if denom > 0 else 0
                why = "Cramer's V"
        except Exception:
            score = 0
            why = "Could not compute"

        # Penalty for ID-like columns
        unique = col_s.nunique(dropna=True)
        if unique == len(col_s):
            score = 0
            why = "Unique per row (likely ID)"

        rankings.append({
            "column": col,
            "score": round(float(score), 3),
            "explanation": why,
            "selected_by_default": False,
        })

    rankings.sort(key=lambda x: x["score"], reverse=True)
    for r in rankings[:k]:
        r["selected_by_default"] = r["score"] > 0.05

    return {"target": target, "features": rankings}


# --- Model recommendations ---

def recommend_models(task_type: str, n_rows: int, n_features: int) -> list[dict]:
    """
    Returns ranked list of model recommendations with explanations.
    Each model card has: name, label, badges, why_recommended, complexity, defaults.
    """
    base = {
        "classification": [
            {
                "name": "LogisticRegression",
                "label": "Logistic Regression",
                "complexity": "beginner",
                "speed": "fast",
                "interpretability": "high",
                "description": "A simple linear model. Easy to interpret and very fast. Best when relationships in your data are roughly linear.",
                "defaults": {"C": 1.0, "max_iter": 1000, "random_state": 42},
            },
            {
                "name": "RandomForestClassifier",
                "label": "Random Forest",
                "complexity": "intermediate",
                "speed": "medium",
                "interpretability": "medium",
                "description": "An ensemble of decision trees. Handles non-linear relationships well, robust to outliers, and gives reliable feature importance.",
                "defaults": {"n_estimators": 100, "max_depth": None, "random_state": 42},
            },
            {
                "name": "GradientBoostingClassifier",
                "label": "Gradient Boosting",
                "complexity": "advanced",
                "speed": "slow",
                "interpretability": "medium",
                "description": "Builds trees sequentially, each correcting the last. Often the most accurate, but slower to train and tune.",
                "defaults": {"n_estimators": 100, "learning_rate": 0.1, "max_depth": 3, "random_state": 42},
            },
            {
                "name": "HistGradientBoostingClassifier",
                "label": "Hist Gradient Boosting",
                "complexity": "advanced",
                "speed": "fast",
                "interpretability": "medium",
                "description": "sklearn's histogram-based booster. Much faster than classic Gradient Boosting on medium-to-large data with comparable accuracy. Handles missing values natively.",
                "defaults": {"max_iter": 200, "learning_rate": 0.1, "max_depth": None, "random_state": 42},
            },
            {
                "name": "XGBClassifier",
                "label": "XGBoost",
                "complexity": "advanced",
                "speed": "fast",
                "interpretability": "medium",
                "description": "Industry-standard gradient boosted trees. Consistently wins tabular competitions. 10\u2013100x faster than sklearn's GradientBoosting and handles missing values natively.",
                "defaults": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": 6, "tree_method": "hist", "n_jobs": -1, "random_state": 42, "eval_metric": "logloss"},
            },
            {
                "name": "LGBMClassifier",
                "label": "LightGBM",
                "complexity": "advanced",
                "speed": "fast",
                "interpretability": "medium",
                "description": "Microsoft's fast leaf-wise gradient booster. Often the fastest choice on wide tabular data, with strong accuracy. Handles missing values natively.",
                "defaults": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": -1, "num_leaves": 31, "n_jobs": -1, "verbose": -1, "random_state": 42},
            },
            {
                "name": "CatBoostClassifier",
                "label": "CatBoost",
                "complexity": "advanced",
                "speed": "medium",
                "interpretability": "medium",
                "description": "Yandex's gradient booster. Excellent out-of-the-box defaults, strong on categorical-heavy data. Slower than LightGBM but often more accurate without tuning.",
                "defaults": {"iterations": 200, "learning_rate": 0.1, "depth": 6, "verbose": 0, "thread_count": -1, "random_state": 42},
            },
        ],
        "regression": [
            {
                "name": "LinearRegression",
                "label": "Linear Regression",
                "complexity": "beginner",
                "speed": "fast",
                "interpretability": "high",
                "description": "The classic baseline. Predicts the target as a weighted sum of features. Always start here.",
                "defaults": {"fit_intercept": True},
            },
            {
                "name": "RandomForestRegressor",
                "label": "Random Forest",
                "complexity": "intermediate",
                "speed": "medium",
                "interpretability": "medium",
                "description": "An ensemble of decision trees that captures non-linear patterns. Strong default for tabular regression.",
                "defaults": {"n_estimators": 100, "max_depth": None, "random_state": 42},
            },
            {
                "name": "GradientBoostingRegressor",
                "label": "Gradient Boosting",
                "complexity": "advanced",
                "speed": "slow",
                "interpretability": "medium",
                "description": "Sequentially-built trees that often achieve the highest accuracy. Slower; sensitive to hyperparameters.",
                "defaults": {"n_estimators": 100, "learning_rate": 0.1, "max_depth": 3, "random_state": 42},
            },
            {
                "name": "HistGradientBoostingRegressor",
                "label": "Hist Gradient Boosting",
                "complexity": "advanced",
                "speed": "fast",
                "interpretability": "medium",
                "description": "sklearn's histogram-based booster. Much faster than classic Gradient Boosting on medium-to-large data. Handles missing values natively.",
                "defaults": {"max_iter": 200, "learning_rate": 0.1, "max_depth": None, "random_state": 42},
            },
            {
                "name": "XGBRegressor",
                "label": "XGBoost",
                "complexity": "advanced",
                "speed": "fast",
                "interpretability": "medium",
                "description": "Industry-standard gradient boosted trees. Very fast, strong accuracy, handles missing values natively.",
                "defaults": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": 6, "tree_method": "hist", "n_jobs": -1, "random_state": 42},
            },
            {
                "name": "LGBMRegressor",
                "label": "LightGBM",
                "complexity": "advanced",
                "speed": "fast",
                "interpretability": "medium",
                "description": "Fast leaf-wise gradient booster. Often the fastest choice on wide tabular data.",
                "defaults": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": -1, "num_leaves": 31, "n_jobs": -1, "verbose": -1, "random_state": 42},
            },
            {
                "name": "CatBoostRegressor",
                "label": "CatBoost",
                "complexity": "advanced",
                "speed": "medium",
                "interpretability": "medium",
                "description": "Gradient booster with excellent defaults. Strong on categorical-heavy data.",
                "defaults": {"iterations": 200, "learning_rate": 0.1, "depth": 6, "verbose": 0, "thread_count": -1, "random_state": 42},
            },
        ],
        "clustering": [
            {
                "name": "KMeans",
                "label": "K-Means",
                "complexity": "beginner",
                "speed": "fast",
                "interpretability": "medium",
                "description": "Partitions data into K groups by minimizing within-cluster distance. Fast and easy to interpret.",
                "defaults": {"n_clusters": 8, "random_state": 42},
            },
            {
                "name": "DBSCAN",
                "label": "DBSCAN",
                "complexity": "intermediate",
                "speed": "medium",
                "interpretability": "medium",
                "description": "Density-based clustering that can find clusters of arbitrary shape and detect outliers.",
                "defaults": {"eps": 0.5, "min_samples": 5},
            },
        ],
    }

    models = base.get(task_type, [])

    # Annotate recommendations
    for m in models:
        recommended = False
        why = []
        if n_rows < 1000 and m["complexity"] == "beginner":
            recommended = True
            why.append("Simple model preferred for small dataset")
        if n_rows >= 1000 and m["complexity"] == "intermediate":
            recommended = True
            why.append("Strong default for medium-to-large datasets")
        if n_rows >= 10000 and m["complexity"] == "advanced":
            why.append("Worth trying once you have a baseline")
        m["recommended"] = recommended
        m["why_recommended"] = " · ".join(why) if why else None

    return models


# --- Hyperparameter presets ---

def hyperparam_presets(model_name: str) -> dict:
    presets = {
        "LogisticRegression": {
            "quick": {"C": 1.0, "max_iter": 100, "random_state": 42},
            "balanced": {"C": 1.0, "max_iter": 1000, "random_state": 42},
            "best": {"C": 0.5, "max_iter": 5000, "random_state": 42},
        },
        "RandomForestClassifier": {
            "quick": {"n_estimators": 25, "max_depth": 8, "random_state": 42},
            "balanced": {"n_estimators": 100, "max_depth": None, "random_state": 42},
            "best": {"n_estimators": 500, "max_depth": None, "min_samples_split": 2, "random_state": 42},
        },
        "GradientBoostingClassifier": {
            "quick": {"n_estimators": 50, "learning_rate": 0.1, "max_depth": 3, "random_state": 42},
            "balanced": {"n_estimators": 100, "learning_rate": 0.1, "max_depth": 3, "random_state": 42},
            "best": {"n_estimators": 300, "learning_rate": 0.05, "max_depth": 5, "random_state": 42},
        },
        "HistGradientBoostingClassifier": {
            "quick": {"max_iter": 50, "learning_rate": 0.1, "max_depth": None, "random_state": 42},
            "balanced": {"max_iter": 200, "learning_rate": 0.1, "max_depth": None, "random_state": 42},
            "best": {"max_iter": 600, "learning_rate": 0.05, "max_depth": 8, "random_state": 42},
        },
        "XGBClassifier": {
            "quick": {"n_estimators": 50, "learning_rate": 0.1, "max_depth": 3, "tree_method": "hist", "n_jobs": -1, "random_state": 42, "eval_metric": "logloss"},
            "balanced": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": 6, "tree_method": "hist", "n_jobs": -1, "random_state": 42, "eval_metric": "logloss"},
            "best": {"n_estimators": 600, "learning_rate": 0.03, "max_depth": 8, "tree_method": "hist", "n_jobs": -1, "random_state": 42, "eval_metric": "logloss"},
        },
        "LGBMClassifier": {
            "quick": {"n_estimators": 50, "learning_rate": 0.1, "max_depth": -1, "num_leaves": 31, "n_jobs": -1, "verbose": -1, "random_state": 42},
            "balanced": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": -1, "num_leaves": 63, "n_jobs": -1, "verbose": -1, "random_state": 42},
            "best": {"n_estimators": 600, "learning_rate": 0.03, "max_depth": -1, "num_leaves": 127, "n_jobs": -1, "verbose": -1, "random_state": 42},
        },
        "CatBoostClassifier": {
            "quick": {"iterations": 50, "learning_rate": 0.1, "depth": 4, "verbose": 0, "thread_count": -1, "random_state": 42},
            "balanced": {"iterations": 200, "learning_rate": 0.1, "depth": 6, "verbose": 0, "thread_count": -1, "random_state": 42},
            "best": {"iterations": 600, "learning_rate": 0.03, "depth": 8, "verbose": 0, "thread_count": -1, "random_state": 42},
        },
        "LinearRegression": {
            "quick": {"fit_intercept": True},
            "balanced": {"fit_intercept": True},
            "best": {"fit_intercept": True},
        },
        "RandomForestRegressor": {
            "quick": {"n_estimators": 25, "max_depth": 8, "random_state": 42},
            "balanced": {"n_estimators": 100, "max_depth": None, "random_state": 42},
            "best": {"n_estimators": 500, "max_depth": None, "random_state": 42},
        },
        "GradientBoostingRegressor": {
            "quick": {"n_estimators": 50, "learning_rate": 0.1, "max_depth": 3, "random_state": 42},
            "balanced": {"n_estimators": 100, "learning_rate": 0.1, "max_depth": 3, "random_state": 42},
            "best": {"n_estimators": 300, "learning_rate": 0.05, "max_depth": 5, "random_state": 42},
        },
        "HistGradientBoostingRegressor": {
            "quick": {"max_iter": 50, "learning_rate": 0.1, "max_depth": None, "random_state": 42},
            "balanced": {"max_iter": 200, "learning_rate": 0.1, "max_depth": None, "random_state": 42},
            "best": {"max_iter": 600, "learning_rate": 0.05, "max_depth": 8, "random_state": 42},
        },
        "XGBRegressor": {
            "quick": {"n_estimators": 50, "learning_rate": 0.1, "max_depth": 3, "tree_method": "hist", "n_jobs": -1, "random_state": 42},
            "balanced": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": 6, "tree_method": "hist", "n_jobs": -1, "random_state": 42},
            "best": {"n_estimators": 600, "learning_rate": 0.03, "max_depth": 8, "tree_method": "hist", "n_jobs": -1, "random_state": 42},
        },
        "LGBMRegressor": {
            "quick": {"n_estimators": 50, "learning_rate": 0.1, "max_depth": -1, "num_leaves": 31, "n_jobs": -1, "verbose": -1, "random_state": 42},
            "balanced": {"n_estimators": 200, "learning_rate": 0.1, "max_depth": -1, "num_leaves": 63, "n_jobs": -1, "verbose": -1, "random_state": 42},
            "best": {"n_estimators": 600, "learning_rate": 0.03, "max_depth": -1, "num_leaves": 127, "n_jobs": -1, "verbose": -1, "random_state": 42},
        },
        "CatBoostRegressor": {
            "quick": {"iterations": 50, "learning_rate": 0.1, "depth": 4, "verbose": 0, "thread_count": -1, "random_state": 42},
            "balanced": {"iterations": 200, "learning_rate": 0.1, "depth": 6, "verbose": 0, "thread_count": -1, "random_state": 42},
            "best": {"iterations": 600, "learning_rate": 0.03, "depth": 8, "verbose": 0, "thread_count": -1, "random_state": 42},
        },
        "KMeans": {
            "quick": {"n_clusters": 4, "random_state": 42},
            "balanced": {"n_clusters": 8, "random_state": 42},
            "best": {"n_clusters": 8, "random_state": 42, "n_init": 10},
        },
        "DBSCAN": {
            "quick": {"eps": 0.5, "min_samples": 5},
            "balanced": {"eps": 0.5, "min_samples": 5},
            "best": {"eps": 0.3, "min_samples": 10},
        },
    }
    return presets.get(model_name, {"balanced": {}})
