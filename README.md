# ML Training Platform

ML Training Platform is a self-hosted web application for training, evaluating and comparing machine-learning models on tabular data. A user uploads a data file and configures a run in a seven-step wizard. A Celery worker then trains the model, logs it to MLflow and stores an evaluation report, which the interface displays with plain-language explanations. The stack is a FastAPI backend, a React and TypeScript frontend, PostgreSQL, Redis, MinIO and an MLflow tracking server, all run together with Docker Compose.

## What it does

### Data

Users with the Analyst role or higher upload `.csv`, `.xlsx`, `.xls`, `.parquet` or `.json` files. The API records a SHA-256 hash of each file and queues a profiling task, which stores column names, dtypes, shape and, for each column, null counts, unique counts and numeric summaries. The dataset can be selected once the task finishes. Each dataset's detail page shows a quality score from 0 to 100 with a letter grade (based on null rates, row count and constant or identifier-like columns), a profile of each column with a histogram or value counts, a preview of the first 100 rows, and a correlation matrix of up to 20 numeric columns.

### Training wizard

1. **Dataset**: choose a profiled dataset and see its quality grade and the reasons for it.
2. **Target and task**: the backend ranks up to ten candidate target columns by dtype, cardinality and null rate, and proposes classification or regression. The user confirms the choice or switches to clustering.
3. **Features**: each column is scored against the target by Pearson correlation, group-mean variance or Cramér's V, depending on the column types. Identifier-like columns score zero. The top 15 columns that score above 0.05 are preselected.
4. **Data split**: validation and test shares (15 percent each by default), and mean, median or zero imputation. Classification adds balanced class weights, SMOTE oversampling of the training split, and isotonic probability calibration on the validation split. Binary targets add a tuned decision threshold, set either to maximize F1 or at the 90th percentile of predicted probabilities. An optional time-based split sorts rows by a datetime column, so training gets the earliest rows and test the latest.
5. **Model**: model cards for the task, showing speed and interpretability, with one recommended based on the row count.
6. **Tuning**: quick, balanced and best hyperparameter presets, each value editable, and an estimate of training time.
7. **Review**: the full configuration and a job name. Launching requires the Trainer role or higher.

The run page shows the pipeline phase and status, with a cancel button. The results page shows each test metric with a plain-language reading of its value, and validation and test metrics side by side. Where they apply, it also shows test metrics at the tuned threshold; a confusion matrix and per-class precision, recall and F1 for classification; predicted against actual values for up to 200 rows for regression; feature importance; and, for tree and linear models, SHAP values as a global ranking and as per-row waterfalls for up to 100 test rows. The model registry lists every trained model with its test metrics. An Admin can set each model's stage (None, Staging, Production or Archived), and the registry compares the parameters and metrics of selected runs, read from MLflow.

### Models and metrics

| Task | Estimators | Metrics on the validation and test splits |
|---|---|---|
| Classification | LogisticRegression, RandomForestClassifier, GradientBoostingClassifier, HistGradientBoostingClassifier, XGBClassifier, LGBMClassifier, CatBoostClassifier | Accuracy and macro F1. Binary targets add ROC AUC, PR AUC and lift in the top decile. Multiclass targets add macro PR AUC. |
| Regression | LinearRegression, RandomForestRegressor, GradientBoostingRegressor, HistGradientBoostingRegressor, XGBRegressor, LGBMRegressor, CatBoostRegressor | MAE, RMSE, R² |
| Clustering | KMeans, DBSCAN | Silhouette score, computed on all rows |

### Learning aids

- **Glossary**: 46 one-line definitions covering metrics, preprocessing steps, hyperparameters, model types and core concepts. They appear as tooltips on dotted-underlined terms in the wizard and on the results pages.
- **Learn** (`/learn`): 17 concept guides in five sections: Getting started, Training fundamentals, Evaluating your model, Common pitfalls and Advanced topics. Each card shows a one-line summary and expands to a longer explanation. Where written, it adds an analogy, an example, when the concept matters and a common mistake. The same cards appear inside the wizard steps they relate to.
- **Guidance**: hover help on navigation and controls, a first-run guided tour that can be replayed, and light and dark themes.
- **Suggestions**: a side panel where any signed-in user can submit a name, a module and up to 4,000 characters of feedback. Admins read the submissions on the Admin page, which also manages users and shows the audit log.

## Architecture

| Service | Source | Host port | Role |
|---|---|---|---|
| `postgres` | `postgres:16-alpine` | 5432 | Platform database, plus the `<POSTGRES_DB>_mlflow` database that MLflow uses |
| `redis` | `redis:7-alpine` | 6379 | Celery broker and result backend, job event channels, cancellation flags |
| `minio` | `minio/minio` | 9000, 9001 | S3-compatible object store, and its console |
| `minio-init` | `minio/mc` | none | One-time job that creates the `mlflow` and `datasets` buckets |
| `mlflow` | `Dockerfile.mlflow` (MLflow 2.13.2) | 5000 | Tracking server. Its artifact root is `s3://mlflow/` on MinIO. |
| `api` | `backend/Dockerfile` (Python 3.11) | 8000 | FastAPI app under `/api`. OpenAPI docs are at `/api/docs`. |
| `worker` | `backend/Dockerfile` | none | Celery worker with concurrency 2, reading the `high_priority`, `default` and `low_priority` queues |
| `flower` | `backend/Dockerfile` | 5555 | Celery monitoring UI |
| `frontend` | `frontend/Dockerfile` (Node 20) | 5173 | Vite dev server for the React 18 app |
| `nginx` | `nginx:alpine` | 80 | Sends `/api/` to `api` (without buffering under `/api/jobs/`) and everything else to `frontend` |

### Path of a training job

1. `POST /api/jobs` checks that the dataset is ready and chooses a Celery queue by estimator: `low_priority` for scikit-learn gradient boosting and CatBoost, `default` for the rest. It saves the job as `QUEUED` and enqueues `tasks.run_training_pipeline`.
2. The worker marks the job `RUNNING`, creates the MLflow experiment `job_<id>` and logs the hyperparameters and tags. It then loads the file, fills in missing values, label-encodes non-numeric columns, splits the data, applies the selected class-balancing steps, fits and calibrates the model, evaluates it and computes the explainability output.
3. As the job runs, the worker publishes progress, log lines and validation metrics to the Redis channel `job:<id>:logs`. `GET /api/jobs/{id}/stream` relays that channel as server-sent events.
4. On success, the worker logs `val_*` and `test_*` metrics and the fitted model (`mlflow.sklearn.log_model`) to MLflow, inserts a model snapshot row, and stores the evaluation report as JSON on the job. On failure, it saves the error message on the job and publishes the traceback.
5. `DELETE /api/jobs/{id}` cancels a job. A queued job is marked `CANCELLED` immediately. For a running job, the API sets `job:<id>:cancel` in Redis, and the worker checks that flag between stages.

### Storage

- **Uploaded files**: `raw/<dataset id><extension>` under `/storage`, which is bind-mounted from `./local_storage` into both `api` and `worker`.
- **Platform database**: users; datasets with schema and quality report; jobs with configuration, status and evaluation report; model snapshots with metrics, parameters and stage; the audit log; and suggestions. Alembic migrations are in `backend/alembic/versions`.
- **MLflow**: runs, parameters and metrics in `<POSTGRES_DB>_mlflow`; model artifacts in the MinIO `mlflow` bucket.
- **Redis**: queue messages, job events, and cancellation flags that expire after one hour.

### Auth and sessions

Users sign in with email and password, and passwords are hashed with bcrypt. On sign-in the API returns two HS256 JWTs signed with `SECRET_KEY`: an access token valid for 8 hours and a refresh token valid for 30 days. The frontend stores both in `localStorage`, and when a request gets a 401 it refreshes the token and retries the request once. Each role includes the permissions of the roles below it: Viewer reads everything; Analyst also uploads, edits and deletes datasets; Trainer also submits and cancels jobs; Admin also manages users, reads the audit log and suggestions, and sets model stages. The audit log records logins, uploads, deletions, job submissions and cancellations, stage changes and user creation.

## Run it

Running the stack requires Docker with Compose v2, and `make`.

```sh
cp .env.example .env    # replace the changeme values
make build
make up
make migrate            # alembic upgrade head
make init-mlflow-db     # creates <POSTGRES_DB>_mlflow; see Status and limits
make up                 # starts any service that exited, such as mlflow
make init-db            # prompts for the first admin's email, name and password
```

`.env.example` defines `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `REDIS_PASSWORD`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `SECRET_KEY` and `ENVIRONMENT`. Compose substitutes all of them except `ENVIRONMENT`, which the `api` service sets to `development` itself.

Once the stack is up, the app is at `http://localhost` through nginx or `http://localhost:5173` directly. The API docs are at `http://localhost:8000/api/docs`, MLflow at `http://localhost:5000`, the MinIO console at `http://localhost:9001`, and Flower at `http://localhost:5555`.

Other Makefile targets: `make logs` and `make worker-logs` follow the container logs, `make scale-workers` runs four workers, and `make down` stops the stack. `make dev-backend`, `make dev-worker` and `make dev-frontend` start each process directly on the host, where `backend/app/config.py` points every connection at `localhost` by default.

## Status and limits

- There are no automated tests in the repository.
- Nothing in `docker-compose.yml` creates `<POSTGRES_DB>_mlflow`, so on a fresh volume the `mlflow` service starts before its database exists. `make init-mlflow-db` runs `scripts/create_mlflow_db.py`, which reads `POSTGRES_HOST` (default `localhost`), `POSTGRES_USER` and `POSTGRES_PASSWORD`. The `api` container it runs in sets none of these.
- `backend/requirements.txt` does not list `openpyxl` or `xlrd`, which pandas uses to read `.xlsx` and `.xls` files.
- There is no prediction or serving endpoint. Trained models exist only as MLflow artifacts, and the imputation values and label encoders fitted during preprocessing are not saved with them.
- Preprocessing consists only of imputation and label encoding, and both are fitted on the full dataset before the split. No scaling or one-hot encoding is applied.
- The worker keeps only the hyperparameters named in an estimator's `__init__` signature. `XGBClassifier` and `XGBRegressor` declare only `objective` and `**kwargs`, so XGBoost presets and edited values are logged to MLflow but never reach the model, and balanced class weighting is skipped for XGBoost.
- The wizard offers the time-based split only for columns that load with a datetime dtype. CSV date columns load as text, so they do not qualify.
- Metrics are computed for the validation and test splits only, so the results page's overfitting check, which compares training metrics with test metrics, never has training metrics to use.
- The live stream endpoint authenticates only through the `Authorization` header, which a browser `EventSource` cannot send. The token the frontend adds as a query parameter is never read, so the run page falls back to checking job status every five seconds.
- Cancelling a queued job sets its status to `CANCELLED` but does not revoke the Celery message. The worker does not check the status before it starts, so the job still runs. A running job stops only at three checkpoints (before the data loads, after preprocessing, and before fitting), so a fit already in progress runs to completion.
- Single node: dataset files go through the local storage backend on the shared `./local_storage` mount, so the API and all workers must share one filesystem. The API creates a MinIO storage backend at startup, but the upload route, the insight endpoints and the worker all use the local backend. The insight endpoints load the whole file into the API process on every request.
- Security: the stack runs in development mode (`uvicorn --reload`, the Vite dev server, SQL echo logging). Every service port is published on the host, and MLflow and Flower have no authentication. Without a `.env` file, Compose falls back to built-in default credentials and a default `SECRET_KEY`.
- Security: `POST /api/auth/setup` creates an Admin without any authentication until the first user exists. In the Vite dev server, the login page shows a one-click sign-in button that uses an email and password hard-coded in `frontend/src/pages/Login.tsx`. The CORS allowlist in `backend/app/main.py` is fixed to localhost origins.
