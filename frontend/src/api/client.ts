import axios from "axios";

const BASE = import.meta.env.VITE_API_URL || "";

export const api = axios.create({
  baseURL: `${BASE}/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("access_token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// --- Datasets ---
export const datasetsApi = {
  list: () => api.get("/datasets").then((r) => r.data),
  get: (id: string) => api.get(`/datasets/${id}`).then((r) => r.data),
  upload: (file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    return api.post("/datasets", form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    }).then((r) => r.data);
  },
  update: (id: string, data: { name?: string; description?: string }) =>
    api.patch(`/datasets/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/datasets/${id}`),
};

// --- Jobs ---
export const jobsApi = {
  list: () => api.get("/jobs").then((r) => r.data),
  get: (id: string) => api.get(`/jobs/${id}`).then((r) => r.data),
  create: (data: Record<string, unknown>) => api.post("/jobs", data).then((r) => r.data),
  cancel: (id: string) => api.delete(`/jobs/${id}`).then((r) => r.data),
  streamUrl: (id: string) => `${BASE}/api/jobs/${id}/stream`,
};

// --- Models ---
export const modelsApi = {
  list: () => api.get("/models").then((r) => r.data),
  get: (id: string) => api.get(`/models/${id}`).then((r) => r.data),
  promote: (id: string, stage: string) => api.post(`/models/${id}/promote`, { stage }).then((r) => r.data),
  compare: (runIds: string[]) =>
    api.get(`/models/compare/runs?run_ids=${runIds.join(",")}`).then((r) => r.data),
};

// --- Auth ---
export const authApi = {
  login: (email: string, password: string) =>
    api.post("/auth/login", { email, password }).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
  register: (data: Record<string, unknown>) => api.post("/auth/register", data).then((r) => r.data),
  setup: (data: Record<string, unknown>) => api.post("/auth/setup", data).then((r) => r.data),
};

// --- Insights (guided wizard) ---
export const insightsApi = {
  preview: (datasetId: string, n = 100) =>
    api.get(`/datasets/${datasetId}/preview?n=${n}`).then((r) => r.data),
  profile: (datasetId: string) =>
    api.get(`/datasets/${datasetId}/profile`).then((r) => r.data),
  correlations: (datasetId: string, maxCols = 20) =>
    api.get(`/datasets/${datasetId}/correlations?max_cols=${maxCols}`).then((r) => r.data),
  recommendations: (datasetId: string) =>
    api.get(`/datasets/${datasetId}/recommendations`).then((r) => r.data),
  featureRecommendations: (datasetId: string, target: string, k = 15) =>
    api.get(`/datasets/${datasetId}/feature-recommendations?target=${encodeURIComponent(target)}&k=${k}`).then((r) => r.data),
  modelRecommendations: (taskType: string, nRows: number, nFeatures: number) =>
    api.get(`/recommendations/models?task_type=${taskType}&n_rows=${nRows}&n_features=${nFeatures}`).then((r) => r.data),
  modelPresets: (modelName: string) =>
    api.get(`/recommendations/presets/${modelName}`).then((r) => r.data),
  trainingEstimate: (modelName: string, nRows: number, nFeatures: number) =>
    api.get(`/recommendations/training-estimate?model_name=${modelName}&n_rows=${nRows}&n_features=${nFeatures}`).then((r) => r.data),
};

// --- Admin ---
export const adminApi = {
  listUsers: () => api.get("/admin/users").then((r) => r.data),
  updateUser: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/users/${id}`, data).then((r) => r.data),
  auditLog: (limit = 100, offset = 0) =>
    api.get(`/admin/audit-log?limit=${limit}&offset=${offset}`).then((r) => r.data),
};
