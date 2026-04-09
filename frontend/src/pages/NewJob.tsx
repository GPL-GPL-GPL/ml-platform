import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { datasetsApi, jobsApi } from "@/api/client";
import { useNavigate } from "react-router-dom";
import { ChevronRight, ChevronLeft } from "lucide-react";

interface Dataset {
  id: string;
  name: string;
  status: string;
  schema_info?: { columns: string[]; shape: number[] };
}

const MODEL_OPTIONS: Record<string, { label: string; models: { value: string; label: string; defaults: Record<string, unknown> }[] }> = {
  classification: {
    label: "Classification",
    models: [
      { value: "LogisticRegression", label: "Logistic Regression", defaults: { C: 1.0, max_iter: 1000, random_state: 42 } },
      { value: "RandomForestClassifier", label: "Random Forest", defaults: { n_estimators: 100, max_depth: null, random_state: 42 } },
      { value: "GradientBoostingClassifier", label: "Gradient Boosting", defaults: { n_estimators: 100, learning_rate: 0.1, max_depth: 3, random_state: 42 } },
    ],
  },
  regression: {
    label: "Regression",
    models: [
      { value: "LinearRegression", label: "Linear Regression", defaults: { fit_intercept: true } },
      { value: "RandomForestRegressor", label: "Random Forest", defaults: { n_estimators: 100, max_depth: null, random_state: 42 } },
      { value: "GradientBoostingRegressor", label: "Gradient Boosting", defaults: { n_estimators: 100, learning_rate: 0.1, max_depth: 3, random_state: 42 } },
    ],
  },
  clustering: {
    label: "Clustering",
    models: [
      { value: "KMeans", label: "K-Means", defaults: { n_clusters: 8, random_state: 42 } },
      { value: "DBSCAN", label: "DBSCAN", defaults: { eps: 0.5, min_samples: 5 } },
    ],
  },
};

const STEPS = ["Dataset", "Preprocessing", "Model", "Review"];

export default function NewJob() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [jobName, setJobName] = useState("");
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [taskType, setTaskType] = useState("classification");
  const [selectedModel, setSelectedModel] = useState("LogisticRegression");
  const [targetColumn, setTargetColumn] = useState("");
  const [featureColumns, setFeatureColumns] = useState<string[]>([]);
  const [hyperparams, setHyperparams] = useState<Record<string, unknown>>({});
  const [preprocessConfig, setPreprocessConfig] = useState({
    impute_strategy: "mean",
    test_size: 0.2,
    val_size: 0.1,
  });

  const { data: datasets = [] } = useQuery<Dataset[]>({
    queryKey: ["datasets"],
    queryFn: datasetsApi.list,
  });

  const readyDatasets = datasets.filter((d) => d.status === "READY");
  const selectedDataset = datasets.find((d) => d.id === selectedDatasetId);
  const availableColumns = selectedDataset?.schema_info?.columns || [];

  const createMutation = useMutation({
    mutationFn: jobsApi.create,
    onSuccess: (job) => navigate(`/jobs/${job.id}`),
  });

  const handleTaskTypeChange = (type: string) => {
    setTaskType(type);
    const firstModel = MODEL_OPTIONS[type]?.models[0];
    if (firstModel) {
      setSelectedModel(firstModel.value);
      setHyperparams(firstModel.defaults);
    }
  };

  const handleModelChange = (modelValue: string) => {
    setSelectedModel(modelValue);
    const modelDef = Object.values(MODEL_OPTIONS)
      .flatMap((g) => g.models)
      .find((m) => m.value === modelValue);
    if (modelDef) setHyperparams(modelDef.defaults);
  };

  const handleToggleFeature = (col: string) => {
    setFeatureColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const handleSubmit = () => {
    createMutation.mutate({
      name: jobName || `${selectedModel} on ${selectedDataset?.name}`,
      dataset_id: selectedDatasetId,
      model_type: selectedModel,
      task_type: taskType,
      target_column: targetColumn || undefined,
      feature_columns: featureColumns.length > 0 ? featureColumns : undefined,
      hyperparameters: hyperparams,
      preprocessing_config: preprocessConfig,
      priority: 5,
    });
  };

  const canNext = () => {
    if (step === 0) return !!selectedDatasetId;
    if (step === 1) return true;
    if (step === 2) return !!selectedModel;
    return true;
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-1">New Training Job</h1>
      <p className="text-sm text-muted-foreground mb-6">Configure and launch a training run</p>

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-8">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                i < step
                  ? "bg-primary text-primary-foreground"
                  : i === step
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {i + 1}
            </div>
            <span className={`text-sm ${i === step ? "font-medium" : "text-muted-foreground"}`}>{s}</span>
            {i < STEPS.length - 1 && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </div>
        ))}
      </div>

      {/* Step 0: Dataset */}
      {step === 0 && (
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-1">Job Name (optional)</label>
            <input
              type="text"
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              placeholder="e.g. Customer churn v1"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <div>
            <label className="text-sm font-medium block mb-2">Select Dataset</label>
            {readyDatasets.length === 0 ? (
              <p className="text-sm text-muted-foreground">No ready datasets. Upload a dataset first.</p>
            ) : (
              <div className="space-y-2">
                {readyDatasets.map((ds) => (
                  <label
                    key={ds.id}
                    className={`flex items-center gap-3 border rounded-lg p-3 cursor-pointer transition-colors ${
                      selectedDatasetId === ds.id ? "border-primary bg-primary/5" : "hover:bg-muted/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="dataset"
                      value={ds.id}
                      checked={selectedDatasetId === ds.id}
                      onChange={() => setSelectedDatasetId(ds.id)}
                      className="text-primary"
                    />
                    <div>
                      <p className="text-sm font-medium">{ds.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {ds.schema_info?.shape[0].toLocaleString()} rows &middot; {ds.schema_info?.columns.length} columns
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 1: Preprocessing */}
      {step === 1 && (
        <div className="space-y-6">
          <div>
            <label className="text-sm font-medium block mb-2">Task Type</label>
            <div className="flex gap-2">
              {Object.entries(MODEL_OPTIONS).map(([key, { label }]) => (
                <button
                  key={key}
                  onClick={() => handleTaskTypeChange(key)}
                  className={`px-4 py-2 rounded-md text-sm font-medium border transition-colors ${
                    taskType === key ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted/50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {taskType !== "clustering" && (
            <div>
              <label className="text-sm font-medium block mb-2">Target Column</label>
              <select
                value={targetColumn}
                onChange={(e) => setTargetColumn(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="">Auto-detect</option>
                {availableColumns.map((col) => (
                  <option key={col} value={col}>{col}</option>
                ))}
              </select>
            </div>
          )}

          {availableColumns.length > 0 && (
            <div>
              <label className="text-sm font-medium block mb-2">
                Feature Columns{" "}
                <span className="text-muted-foreground font-normal">(leave empty to use all)</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto border rounded-lg p-3">
                {availableColumns.filter((c) => c !== targetColumn).map((col) => (
                  <label key={col} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={featureColumns.includes(col)}
                      onChange={() => handleToggleFeature(col)}
                    />
                    <span className="truncate font-mono text-xs">{col}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium block mb-1">Imputation</label>
              <select
                value={preprocessConfig.impute_strategy}
                onChange={(e) => setPreprocessConfig((p) => ({ ...p, impute_strategy: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="mean">Mean</option>
                <option value="median">Median</option>
                <option value="zero">Zero</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Test Size</label>
              <input
                type="number" step="0.05" min="0.05" max="0.4"
                value={preprocessConfig.test_size}
                onChange={(e) => setPreprocessConfig((p) => ({ ...p, test_size: parseFloat(e.target.value) }))}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Val Size</label>
              <input
                type="number" step="0.05" min="0.05" max="0.3"
                value={preprocessConfig.val_size}
                onChange={(e) => setPreprocessConfig((p) => ({ ...p, val_size: parseFloat(e.target.value) }))}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Model */}
      {step === 2 && (
        <div className="space-y-6">
          <div>
            <label className="text-sm font-medium block mb-2">Model</label>
            <div className="space-y-2">
              {MODEL_OPTIONS[taskType]?.models.map((m) => (
                <label
                  key={m.value}
                  className={`flex items-center gap-3 border rounded-lg p-3 cursor-pointer transition-colors ${
                    selectedModel === m.value ? "border-primary bg-primary/5" : "hover:bg-muted/30"
                  }`}
                >
                  <input
                    type="radio" name="model" value={m.value}
                    checked={selectedModel === m.value}
                    onChange={() => handleModelChange(m.value)}
                  />
                  <span className="text-sm font-medium">{m.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium block mb-2">Hyperparameters</label>
            <div className="space-y-3">
              {Object.entries(hyperparams).map(([key, val]) => (
                <div key={key} className="flex items-center gap-3">
                  <label className="text-sm font-mono text-muted-foreground w-40 shrink-0">{key}</label>
                  <input
                    type={typeof val === "number" ? "number" : "text"}
                    value={val === null ? "" : String(val)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const parsed = typeof val === "number" ? (raw === "" ? null : parseFloat(raw)) : raw === "true" ? true : raw === "false" ? false : raw;
                      setHyperparams((p) => ({ ...p, [key]: parsed }));
                    }}
                    className="flex-1 border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Review */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="border rounded-lg divide-y">
            {[
              ["Job Name", jobName || `${selectedModel} on ${selectedDataset?.name}`],
              ["Dataset", selectedDataset?.name],
              ["Task", taskType],
              ["Model", selectedModel],
              ["Target Column", targetColumn || "auto"],
              ["Test Size", preprocessConfig.test_size],
              ["Imputation", preprocessConfig.impute_strategy],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex justify-between px-4 py-2.5 text-sm">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-medium">{String(value ?? "-")}</span>
              </div>
            ))}
          </div>
          <div className="border rounded-lg p-4">
            <p className="text-sm font-medium mb-2">Hyperparameters</p>
            <pre className="text-xs font-mono text-muted-foreground">
              {JSON.stringify(hyperparams, null, 2)}
            </pre>
          </div>
          {createMutation.error && (
            <p className="text-sm text-destructive">
              {(createMutation.error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to create job"}
            </p>
          )}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between mt-8">
        <button
          onClick={() => setStep((s) => s - 1)}
          disabled={step === 0}
          className="flex items-center gap-2 px-4 py-2 border rounded-md text-sm font-medium hover:bg-muted/50 transition-colors disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </button>
        {step < STEPS.length - 1 ? (
          <button
            onClick={() => setStep((s) => s + 1)}
            disabled={!canNext()}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={createMutation.isPending}
            className="bg-primary text-primary-foreground px-6 py-2 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {createMutation.isPending ? "Launching..." : "Launch Training"}
          </button>
        )}
      </div>
    </div>
  );
}
