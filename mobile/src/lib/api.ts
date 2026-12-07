import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://krmu-cpms-api.onrender.com/api';

const KEYS = {
  ACCESS: 'cpms_access_token',
  REFRESH: 'cpms_refresh_token',
  USER: 'cpms_cached_user',
  API_URL: 'cpms_api_url_override',
};

let currentBaseUrl = DEFAULT_API_URL;

export async function initApiBaseUrl(): Promise<string> {
  try {
    const saved = await SecureStore.getItemAsync(KEYS.API_URL);
    if (saved && saved.trim()) {
      currentBaseUrl = saved.trim().replace(/\/+$/, '');
      api.defaults.baseURL = currentBaseUrl;
    }
  } catch {
    // ignore SecureStore errors
  }
  return currentBaseUrl;
}

export async function setApiBaseUrlOverride(url: string | null) {
  if (!url || !url.trim()) {
    await SecureStore.deleteItemAsync(KEYS.API_URL);
    currentBaseUrl = DEFAULT_API_URL;
  } else {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(cleaned)) {
      throw new Error('Server URL must start with http:// or https://');
    }
    await SecureStore.setItemAsync(KEYS.API_URL, cleaned);
    currentBaseUrl = cleaned;
  }
  api.defaults.baseURL = currentBaseUrl;
}

export function getApiBaseUrl(): string {
  return currentBaseUrl;
}

export async function saveAuthSession(access: string, refresh: string, user: unknown) {
  await Promise.all([
    SecureStore.setItemAsync(KEYS.ACCESS, access),
    SecureStore.setItemAsync(KEYS.REFRESH, refresh),
    SecureStore.setItemAsync(KEYS.USER, JSON.stringify(user)),
  ]);
}

export async function getStoredSession() {
  const [access, refresh, userRaw] = await Promise.all([
    SecureStore.getItemAsync(KEYS.ACCESS),
    SecureStore.getItemAsync(KEYS.REFRESH),
    SecureStore.getItemAsync(KEYS.USER),
  ]);
  let user = null;
  if (userRaw) {
    try {
      user = JSON.parse(userRaw);
    } catch {
      user = null;
    }
  }
  return { access, refresh, user };
}

export async function clearAuthSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.ACCESS),
    SecureStore.deleteItemAsync(KEYS.REFRESH),
    SecureStore.deleteItemAsync(KEYS.USER),
  ]);
}

const api = axios.create({
  baseURL: currentBaseUrl,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(KEYS.ACCESS);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      const refresh = await SecureStore.getItemAsync(KEYS.REFRESH);
      if (refresh) {
        try {
          const { data } = await axios.post(`${currentBaseUrl}/auth/refresh/`, { refresh });
          await SecureStore.setItemAsync(KEYS.ACCESS, data.access);
          if (data.refresh) {
            await SecureStore.setItemAsync(KEYS.REFRESH, data.refresh);
          }
          original.headers.Authorization = `Bearer ${data.access}`;
          return api(original);
        } catch {
          await clearAuthSession();
        }
      }
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  login: (email: string, password: string, portal: 'student' | 'admin') =>
    api.post('/auth/login/', { email, password, portal }),
  googleConfig: () => api.get<{ enabled: boolean; client_id: string }>('/auth/google/config/'),
  googleLogin: (access_token: string, portal: 'student' | 'admin') =>
    api.post('/auth/google/', { access_token, portal }),
  registerExpoPush: (token: string, platform: string) =>
    api.post('/auth/push/expo-register/', { token, platform }),
  registerStudent: (data: {
    email: string;
    full_name: string;
    password: string;
    password_confirm: string;
    student_id?: string;
    course?: string;
    year?: string;
  }) => api.post('/auth/register/student/', data),
  me: () => api.get('/auth/me/'),
  updateMe: (data: Record<string, unknown>) => api.patch('/auth/me/update/', data),
  changePassword: (data: { old_password: string; new_password: string; confirm_password: string }) =>
    api.post('/auth/change-password/', data),
  logout: (refresh: string | null) => api.post('/auth/logout/', { refresh }),
};

export const departmentsApi = {
  list: () => api.get('/auth/departments/'),
};

export const categoriesApi = {
  list: () => api.get('/categories/'),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats/'),
};

export const complaintsApi = {
  list: (params?: Record<string, string>) => api.get('/complaints/', { params }),
  get: (id: number) => api.get(`/complaints/${id}/`),
  create: (data: FormData | Record<string, unknown>) => {
    const isForm = typeof FormData !== 'undefined' && data instanceof FormData;
    return api.post(
      '/complaints/create/',
      data,
      isForm ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
    );
  },
  update: (id: number, data: Record<string, unknown>) => api.patch(`/complaints/${id}/update/`, data),
  addTimeline: (id: number, data: { action?: string; note: string }) =>
    api.post(`/complaints/${id}/timeline/`, data),
  feedback: (id: number, data: { rating: number; comment?: string }) =>
    api.post(`/complaints/${id}/feedback/`, data),
};

export const mlApi = {
  predict: (data: { title: string; description: string }) => api.post('/ml/predict/', data),
};

export const movementsApi = {
  list: (params?: Record<string, string>) => api.get('/movements/', { params }),
  facultyOptions: () => api.get('/movements/faculty-options/'),
  analytics: () => api.get('/movements/analytics/'),
  create: (data: {
    current_lecturer: number;
    requested_faculty: number;
    destination_department?: number | null;
    destination_location?: string;
    reason: string;
  }) => api.post('/movements/create/', data),
  facultyDecision: (id: number, data: { decision: 'approve' | 'reject'; note?: string }) =>
    api.post(`/movements/${id}/faculty-decision/`, data),
  lecturerDecision: (id: number, data: { decision: 'authorize' | 'deny'; pass_duration_minutes?: number; note?: string }) =>
    api.post(`/movements/${id}/lecturer-decision/`, data),
  submitArrival: (id: number, formData: FormData) =>
    api.post(`/movements/${id}/arrival/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  verifyArrival: (id: number, data: { decision: 'verify' | 'reject'; note?: string }) =>
    api.post(`/movements/${id}/arrival-verify/`, data),
  requestReturn: (id: number) => api.post(`/movements/${id}/return-request/`, {}),
  confirmReturn: (id: number, data?: { note?: string }) =>
    api.post(`/movements/${id}/return-confirm/`, data || {}),
};

export const todosApi = {
  list: (params?: Record<string, string>) => api.get('/todos/', { params }),
  create: (data: {
    title: string;
    category?: string;
    priority?: string;
    due_date?: string;
    reminder_at?: string | null;
  }) => api.post('/todos/create/', data),
  toggle: (id: number) => api.patch(`/todos/${id}/toggle/`, {}),
  remove: (id: number) => api.delete(`/todos/${id}/delete/`),
  leaderboard: () => api.get('/todos/leaderboard/'),
};

export default api;
