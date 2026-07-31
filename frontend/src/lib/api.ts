import axios, { AxiosError, AxiosRequestConfig } from "axios";
import Cookies from "js-cookie";

// ---------------------------------------------------------------------------
// Axios instance
// ---------------------------------------------------------------------------

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor — attach JWT
api.interceptors.request.use((config) => {
  const token = Cookies.get("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor — handle 401 → refresh token
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean };
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = Cookies.get("refresh_token");
      if (refreshToken) {
        try {
          const res = await axios.post(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/auth/refresh`,
            { refresh_token: refreshToken }
          );
          const { access_token, refresh_token } = res.data;
          Cookies.set("access_token", access_token, { expires: 1 });
          Cookies.set("refresh_token", refresh_token, { expires: 7 });
          if (original.headers) {
            original.headers.Authorization = `Bearer ${access_token}`;
          }
          return api(original);
        } catch {
          Cookies.remove("access_token");
          Cookies.remove("refresh_token");
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

export { api };
export default api;

// Helper to build fetch headers with auth
function authHeaders(): HeadersInit {
  const token = Cookies.get("access_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// ---------------------------------------------------------------------------
// Auth API
// ---------------------------------------------------------------------------
export const authApi = {
  register: (data: { email: string; username: string; password: string; full_name?: string }) =>
    api.post("/api/v1/auth/register", data),

  login: (email: string, password: string) =>
    api.post<{ access_token: string; refresh_token: string }>("/api/v1/auth/login", { email, password }),

  refresh: (refresh_token: string) =>
    api.post("/api/v1/auth/refresh", { refresh_token }),

  me: () => api.get("/api/v1/auth/me"),

  verifyOtp: (email: string, otp: string) =>
    api.post("/api/v1/auth/verify-otp", { email, otp }),

  googleOauth: (code: string) =>
    api.post("/api/v1/auth/oauth/google", { code, provider: "google" }),

  githubOauth: (code: string) =>
    api.post("/api/v1/auth/oauth/github", { code, provider: "github" }),
};

// ---------------------------------------------------------------------------
// Documents API
// ---------------------------------------------------------------------------
export const documentsApi = {
  upload: (formData: FormData) =>
    api.post("/api/v1/documents/upload", formData, {
      headers: { "Content-Type": undefined },
    }),

  list: (doc_type?: string) =>
    api.get("/api/v1/documents/", { params: { doc_type } }),

  get: (id: string) => api.get(`/api/v1/documents/${id}`),

  preview: (id: string, max_chars?: number) =>
    api.get(`/api/v1/documents/${id}/preview`, { params: { max_chars } }),

  update: (id: string, data: { name?: string; description?: string; doc_type?: string }) =>
    api.patch(`/api/v1/documents/${id}`, data),

  reindex: (id: string) => api.post(`/api/v1/documents/${id}/reindex`),

  search: (query: string, doc_type?: string, top_k?: number) =>
    api.get("/api/v1/documents/search", { params: { q: query, doc_type, top_k } }),

  delete: (id: string) => api.delete(`/api/v1/documents/${id}`),
};

// ---------------------------------------------------------------------------
// Chat API
// ---------------------------------------------------------------------------
export const chatApi = {
  createSession: (title?: string) =>
    api.post("/api/v1/chat/", { title: title || "New Chat" }),

  listSessions: (params?: URLSearchParams) =>
    api.get(`/api/v1/chat/${params ? `?${params.toString()}` : ""}`),

  getSession: (id: string) => api.get(`/api/v1/chat/${id}`),

  getMessages: (sessionId: string) => api.get(`/api/v1/chat/${sessionId}/messages`),

  updateSession: (id: string, data: Record<string, unknown>) =>
    api.patch(`/api/v1/chat/${id}`, data),

  rename: (id: string, title: string) =>
    api.patch(`/api/v1/chat/${id}`, { title }),

  duplicate: (id: string) => api.post(`/api/v1/chat/${id}/duplicate`),

  delete: (id: string) => api.delete(`/api/v1/chat/${id}`),

  // Streaming — returns Response for SSE reading
  sendMessage: async (sessionId: string, content: string, signal?: AbortSignal): Promise<Response> => {
    return fetch(`${BASE_URL}/api/v1/chat/${sessionId}/message`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ content }),
      signal,
    });
  },

  regenerate: async (sessionId: string, signal?: AbortSignal): Promise<Response> => {
    return fetch(`${BASE_URL}/api/v1/chat/${sessionId}/regenerate`, {
      method: "POST",
      headers: authHeaders(),
      signal,
    });
  },
};

// ---------------------------------------------------------------------------
// ATS API
// ---------------------------------------------------------------------------
export const atsApi = {
  analyze: (data: {
    document_id?: string;
    resume_text?: string;
    job_description: string;
    job_title?: string;
    company?: string;
  }) => api.post("/api/v1/ats/analyze", data),

  getReports: () => api.get("/api/v1/ats/reports"),
};

// ---------------------------------------------------------------------------
// Interview API
// ---------------------------------------------------------------------------
export const interviewApi = {
  createSession: (data: {
    session_type: string;
    difficulty: string;
    company?: string;
    role?: string;
    num_questions?: number;
  }) => api.post("/api/v1/interview/session", data),

  listSessions: () => api.get("/api/v1/interview/sessions"),

  getSession: (id: string) => api.get(`/api/v1/interview/session/${id}`),

  getQuestions: (sessionId: string) =>
    api.get(`/api/v1/interview/session/${sessionId}/questions`),

  submitAnswer: (sessionId: string, question_id: string, answer: string) =>
    api.post(`/api/v1/interview/session/${sessionId}/answer`, { question_id, answer }),

  complete: (sessionId: string) =>
    api.post(`/api/v1/interview/session/${sessionId}/complete`),
};

// ---------------------------------------------------------------------------
// Resume API (Improve + JD Match)
// ---------------------------------------------------------------------------
export const resumeApi = {
  improve: (data: {
    section_type: string;
    original_text: string;
    target_role?: string;
    target_company?: string;
  }) => api.post("/api/v1/resume/improve", data),

  matchJD: (data: {
    job_description: string;
    job_title?: string;
    company?: string;
    document_id?: string;
  }) => api.post("/api/v1/resume/jd-match", data),
};

// ---------------------------------------------------------------------------
// Coach API
// ---------------------------------------------------------------------------
export const coachApi = {
  coach: (target_style: string, section?: string) =>
    api.post("/api/v1/resume/coach", { target_style, section }),
};

// ---------------------------------------------------------------------------
// Skill Gap API
// ---------------------------------------------------------------------------

export const skillGapApi = {
  analyze: (target_role: string) =>
    api.post("/api/v1/skill-gap/analyze", { target_role }),
};



// ---------------------------------------------------------------------------
// Agent API
// ---------------------------------------------------------------------------
export const agentApi = {
  run: (query: string, tools?: string[], max_steps?: number) =>
    api.post("/api/v1/agent/run", { query, tools, max_steps }),

  stream: async (query: string): Promise<Response> => {
    return fetch(`${BASE_URL}/api/v1/agent/stream`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ query }),
    });
  },
};

// ---------------------------------------------------------------------------
// Analytics API
// ---------------------------------------------------------------------------
export const analyticsApi = {
  getResumeStats: () => api.get("/api/v1/analytics/resume-stats"),
  getUserStats: () => api.get("/api/v1/analytics/user-stats"),
};

// ---------------------------------------------------------------------------
// Admin API
// ---------------------------------------------------------------------------
export const adminApi = {
  getStats: () => api.get("/api/v1/admin/stats"),
  listUsers: (offset = 0, limit = 50) => api.get("/api/v1/admin/users", { params: { offset, limit } }),
  toggleUserActive: (id: string) => api.patch(`/api/v1/admin/users/${id}/toggle-active`),
  makeAdmin: (id: string) => api.patch(`/api/v1/admin/users/${id}/make-admin`),
};
