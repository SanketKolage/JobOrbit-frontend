import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 90000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("job_applier_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshing;
api.interceptors.response.use(undefined, async error => {
  const config = error.config;
  const refreshToken = sessionStorage.getItem("orbit_refresh");
  if (error.response?.status !== 401 || !config || config.url.startsWith("/auth/login") || config.url.startsWith("/auth/signup")) throw error;
  const clear = () => {
    localStorage.removeItem("job_applier_token");
    sessionStorage.removeItem("orbit_refresh");
    window.dispatchEvent(new Event("orbit-expired"));
  };
  if (!refreshToken || config.retried) { clear(); throw error; }
  config.retried = true;
  if (!refreshing) {
    refreshing = axios.post(api.defaults.baseURL + "/auth/refresh", { refreshToken }, { timeout: 60000 })
      .then(({ data }) => {
        if (sessionStorage.getItem("orbit_refresh") !== refreshToken) throw new Error("Session changed");
        sessionStorage.setItem("orbit_refresh", data.refreshToken);
        localStorage.setItem("job_applier_token", data.token);
      }).catch(err => { if (err.response?.status === 401) clear(); throw err; })
      .finally(() => { refreshing = null; });
  }
  await refreshing;
  return api(config);
});

// ── Resume ────────────────────────────────────────────────────────────────────
export const uploadResume = (formData, onUploadProgress) =>
  api.post("/resume/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress,
  });

export const getResumes = () => api.get("/resume");
export const getResume = (id) => api.get(`/resume/${id}`);
export const deleteResume = (id) => api.delete(`/resume/${id}`);

// ── Jobs ──────────────────────────────────────────────────────────────────────
export const searchJobs = (params) => api.post("/jobs/search", params, { timeout: 90000 });
export const getJobs = (params) => api.get("/jobs", { params, timeout: 90000 });
export const getJob = (id) => api.get(`/jobs/${id}`);
export const scoreJob = (id, resumeId) => api.post(`/jobs/${id}/score`, { resumeId });
export const toggleSaveJob = (id) => api.patch(`/jobs/${id}/save`);
export const hideJob = (id) => api.patch(`/jobs/${id}/hide`);

// ── Applications ──────────────────────────────────────────────────────────────
export const createApplication = (data) => api.post("/applications", data, { timeout: 90000 });
export const autoApplyJobs = (payload) => api.post("/applications/auto-apply", payload, { timeout: 90000 });
export const getApplications = (params) => api.get("/applications", { params, timeout: 90000 });
export const getApplication = (id) => api.get(`/applications/${id}`);
export const updateAppStatus = (id, data) => api.patch(`/applications/${id}/status`, data);
export const generateCoverLetter = (id) => api.post(`/applications/${id}/cover-letter`);
export const updateCoverLetter = (id, content) => api.patch(`/applications/${id}/cover-letter`, { content });
export const generateTailoring = (id) => api.post(`/applications/${id}/tailoring`);
export const sendApplicationEmail = (id, to, draft=false) => api.post(`/applications/${id}/send-email`, { to, draft });
export const addFollowUp = (id, data) => api.post(`/applications/${id}/follow-up`, data);
export const addInterview = (id, data) => api.post(`/applications/${id}/interview`, data);
export const deleteApplication = (id) => api.delete(`/applications/${id}`);
export const getAppStats = (params) => api.get("/applications/stats", { params });

// ── Profile ───────────────────────────────────────────────────────────────────
export const getProfile = () => api.get("/profile");
export const updateProfile = (payload) => api.put("/profile", payload);
export const syncProfileFromResume = () => api.post("/profile/sync-from-resume");

export const login = (payload) => api.post("/auth/login", payload);
export const signup = (payload) => api.post("/auth/signup", payload);
export const getCurrentUser = () => api.get("/auth/me");
export const getPlans = () => api.get("/subscription/plans");
export const getSubscription = () => api.get("/subscription/me");
export const createSubscriptionCheckout = (payload) => api.post("/subscription/checkout", payload);
export const verifySubscriptionCheckout = (payload) => api.post("/subscription/verify", payload);
export const cancelSubscription = (cancelAtCycleEnd = true) => api.post("/subscription/cancel", { cancelAtCycleEnd });

export default api;
