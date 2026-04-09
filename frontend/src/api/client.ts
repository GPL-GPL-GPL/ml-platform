import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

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

// --- Silent refresh on 401 ----------------------------------------------------
//
// When a request comes back 401, try once to swap our refresh token for a new
// access token and replay the original request. Only kick the user back to
// /login if the refresh itself fails. A single in-flight refresh promise is
// shared across concurrent requests so we don't pile up duplicate refreshes.

let refreshInFlight: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const refreshToken = localStorage.getItem("refresh_token");
  if (!refreshToken) return null;
  try {
    // Use a bare axios call so the interceptor doesn't recurse on 401.
    const res = await axios.post(`${BASE}/api/auth/refresh`, { refresh_token: refreshToken });
    const { access_token, refresh_token: newRefresh } = res.data;
    localStorage.setItem("access_token", access_token);
    if (newRefresh) localStorage.setItem("refresh_token", newRefresh);
    return access_token;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retried?: boolean };
    const status = error.response?.status;

    // Don't try to refresh on auth endpoints themselves — that's an infinite loop.
    const url = original?.url || "";
    const isAuthCall = url.includes("/auth/login") || url.includes("/auth/refresh");

    if (status === 401 && !original._retried && !isAuthCall) {
      original._retried = true;
      refreshInFlight = refreshInFlight ?? performRefresh().finally(() => { refreshInFlight = null; });
      const newToken = await refreshInFlight;
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api.request(original);
      }
      // Refresh failed — clear and bounce.
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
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
    // The backend returns ALL columns ranked; k only flags how many are
    // pre-selected as recommended. We always want the full list here.
    api.get(`/datasets/${datasetId}/feature-recommendations?target=${encodeURIComponent(target)}&k=${k}`).then((r) => r.data),
  modelRecommendations: (taskType: string, nRows: number, nFeatures: number) =>
    api.get(`/recommendations/models?task_type=${taskType}&n_rows=${nRows}&n_features=${nFeatures}`).then((r) => r.data),
  modelPresets: (modelName: string) =>
    api.get(`/recommendations/presets/${modelName}`).then((r) => r.data),
  trainingEstimate: (modelName: string, nRows: number, nFeatures: number) =>
    api.get(`/recommendations/training-estimate?model_name=${modelName}&n_rows=${nRows}&n_features=${nFeatures}`).then((r) => r.data),
};

// --- Suggestions ---
export const suggestionsApi = {
  create: (data: { author: string; module: string; body: string }) =>
    api.post("/suggestions", data).then((r) => r.data),
  list: () => api.get("/suggestions").then((r) => r.data),
};

// --- Admin ---
export const adminApi = {
  listUsers: () => api.get("/admin/users").then((r) => r.data),
  updateUser: (id: string, data: Record<string, unknown>) =>
    api.patch(`/admin/users/${id}`, data).then((r) => r.data),
  auditLog: (limit = 100, offset = 0) =>
    api.get(`/admin/audit-log?limit=${limit}&offset=${offset}`).then((r) => r.data),
};
