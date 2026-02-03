import axios from 'axios';
import { API_BASE } from './utils';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem('refresh');
      if (refresh) {
        try {
          const { data } = await axios.post(`${API_BASE}/auth/refresh/`, { refresh });
          localStorage.setItem('access', data.access);
          original.headers.Authorization = `Bearer ${data.access}`;
          return api(original);
        } catch {
          localStorage.removeItem('access');
          localStorage.removeItem('refresh');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login/', { email, password }),
  register: (data: Record<string, unknown>) =>
    api.post('/auth/register/student/', data),
  registerAdmin: (data: Record<string, unknown>) =>
    api.post('/auth/register/admin/', data),
  me: () => api.get('/auth/me/'),
  updateMe: (data: Record<string, unknown>) =>
    api.put('/auth/me/update/', data),
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password/', { email }),
  resetPassword: (uid: string, token: string, new_password: string) =>
    api.post('/auth/reset-password/', { uid, token, new_password }),
};

// Departments & Users (auth routes)
export const departmentsApi = {
  list: (params?: Record<string, string>) =>
    api.get('/auth/departments/', { params }),
  get: (id: number) => api.get(`/auth/departments/${id}/`),
  create: (data: Record<string, unknown>) =>
    api.post('/auth/departments/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.put(`/auth/departments/${id}/`, data),
  delete: (id: number) => api.delete(`/auth/departments/${id}/`),
};

export const usersApi = {
  list: (params?: Record<string, string>) =>
    api.get('/auth/users/', { params }),
  createAdmin: (data: { email: string; full_name: string; password: string; password_confirm: string; department?: number; role: string }) =>
    api.post('/auth/users/create-admin/', data),
};

// Categories & Complaints
export const categoriesApi = {
  list: (params?: Record<string, string>) =>
    api.get('/categories/', { params }),
  get: (id: number) => api.get(`/categories/${id}/`),
  create: (data: Record<string, unknown>) =>
    api.post('/categories/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.put(`/categories/${id}/`, data),
  delete: (id: number) => api.delete(`/categories/${id}/`),
};

export const complaintsApi = {
  list: (params?: Record<string, string>) =>
    api.get('/complaints/', { params }),
  exportCsv: (params?: Record<string, string>) =>
    api.get('/complaints/export/csv/', { params, responseType: 'blob' }),
  get: (id: number) => api.get(`/complaints/${id}/`),
  create: (data: FormData | Record<string, unknown>) =>
    api.post('/complaints/create/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/complaints/${id}/update/`, data),
  addTimeline: (id: number, data: { action?: string; note?: string }) =>
    api.post(`/complaints/${id}/timeline/`, data),
  feedback: (id: number, data: { rating: number; comment?: string }) =>
    api.post(`/complaints/${id}/feedback/`, data),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats/'),
  analytics: () => api.get('/analytics/'),
};
