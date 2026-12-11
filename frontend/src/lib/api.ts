import axios from 'axios';
import { API_BASE } from './utils';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

let refreshPromise: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    const refresh = localStorage.getItem('refresh');
    if (!refresh) {
      return Promise.reject(new Error('No refresh token available'));
    }
    refreshPromise = axios
      .post(`${API_BASE}/auth/refresh/`, { refresh }, { timeout: 15000 })
      .then(({ data }) => {
        localStorage.setItem('access', data.access);
        if (data.refresh) localStorage.setItem('refresh', data.refresh);
        return data.access as string;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err.config;
    const reqUrl = String(original?.url || '');
    const isAuthEndpoint =
      reqUrl.includes('/auth/login/') ||
      reqUrl.includes('/auth/refresh/') ||
      reqUrl.includes('/auth/register/') ||
      reqUrl.includes('/auth/logout/');

    if (err.response?.status === 401 && !original?._retry && !isAuthEndpoint) {
      original._retry = true;
      const refresh = localStorage.getItem('refresh');
      if (refresh) {
        try {
          const newAccess = await refreshAccessToken();
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        } catch {
          localStorage.removeItem('access');
          localStorage.removeItem('refresh');
          const isAdminPath = window.location.pathname.startsWith('/admin');
          window.location.href = isAdminPath ? '/login/admin' : '/login/student';
        }
      }
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const authApi = {
  warmup: () => api.get('/health/', { timeout: 8000 }).catch(() => {}),
  login: (email: string, password: string, portal?: 'student' | 'admin') =>
    api.post('/auth/login/', { email, password, ...(portal ? { portal } : {}) }),
  googleConfig: () => api.get('/auth/google/config/'),
  googleLogin: (data: {
    credential?: string;
    access_token?: string;
    portal?: 'student' | 'admin';
    password?: string;
  }) => api.post('/auth/google/', data),
  whatsappSendOtp: (data: { phone_number: string; portal?: 'student' | 'admin' }) =>
    api.post('/auth/whatsapp/send-otp/', data),
  whatsappVerifyOtp: (data: { phone_number: string; otp: string; portal?: 'student' | 'admin'; full_name?: string }) =>
    api.post('/auth/whatsapp/verify-otp/', data),
  emailSendOtp: (data: { email: string; portal?: 'student' | 'admin' }) =>
    api.post('/auth/email/send-otp/', data),
  emailVerifyOtp: (data: { email: string; otp: string; portal?: 'student' | 'admin'; full_name?: string }) =>
    api.post('/auth/email/verify-otp/', data),
  logout: (refresh?: string | null) =>
    api.post('/auth/logout/', { refresh }),
  register: (data: Record<string, unknown>) =>
    api.post('/auth/register/student/', data),
  registerAdmin: (data: Record<string, unknown>) =>
    api.post('/auth/register/admin/', data),
  me: () => api.get('/auth/me/'),
  updateMe: (data: Record<string, unknown>) =>
    api.put('/auth/me/update/', data),
  uploadAvatar: (formData: FormData) =>
    api.post('/auth/me/avatar/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteMe: (data: { password?: string; confirmation?: string; refresh?: string | null }) =>
    api.post('/auth/me/delete/', data),
  changePassword: (data: { old_password?: string; new_password: string; confirm_password: string }) =>
    api.post('/auth/change-password/', data),
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password/', { email }),
  resetPassword: (payload: {
    email?: string;
    otp?: string;
    uid?: string;
    token?: string;
    new_password: string;
  }) => api.post('/auth/reset-password/', payload),
};

// Departments & Users (auth routes)
export const departmentsApi = {
  list: (params?: Record<string, string>) =>
    api.get('/auth/departments/', { params }),
  get: (id: number) => api.get(`/auth/departments/${id}/`),
  create: (data: Record<string, unknown>) =>
    api.post('/auth/departments/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/auth/departments/${id}/`, data),
  delete: (id: number) => api.delete(`/auth/departments/${id}/`),
};

export const usersApi = {
  list: (params?: Record<string, string>) =>
    api.get('/auth/users/', { params }),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/auth/users/${id}/`, data),
  deactivate: (id: number) => api.delete(`/auth/users/${id}/`),
  remove: (id: number) => api.delete(`/auth/users/${id}/?hard=true`),
  createAdmin: (data: {
    email: string;
    full_name: string;
    password: string;
    password_confirm: string;
    department?: number;
    role: string;
  }) => api.post('/auth/users/create-admin/', data),
};

// Categories & Complaints
export const categoriesApi = {
  list: (params?: Record<string, string>) =>
    api.get('/categories/', { params }),
  get: (id: number) => api.get(`/categories/${id}/`),
  create: (data: Record<string, unknown>) =>
    api.post('/categories/', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/categories/${id}/`, data),
  delete: (id: number) => api.delete(`/categories/${id}/`),
};

export const complaintsApi = {
  list: (params?: Record<string, string | number>) =>
    api.get('/complaints/', { params }),
  syncState: () => api.get<{ version: string; total: number }>('/complaints/sync-state/'),
  exportCsv: (params?: Record<string, string>) =>
    api.get('/complaints/export/csv/', { params, responseType: 'blob' }),
  get: (id: number) => api.get(`/complaints/${id}/`),
  create: (data: FormData | Record<string, unknown>) => {
    const isForm = typeof FormData !== 'undefined' && data instanceof FormData;
    return api.post('/complaints/create/', data, isForm ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined);
  },
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/complaints/${id}/update/`, data),
  addTimeline: (id: number, data: { action?: string; note?: string }) =>
    api.post(`/complaints/${id}/timeline/`, data),
  reanalyzeMl: (id: number) =>
    api.post(`/complaints/${id}/ml-analyze/`),
  feedback: (id: number, data: { rating: number; comment?: string }) =>
    api.post(`/complaints/${id}/feedback/`, data),
};

export const notificationsApi = {
  list: () => api.get('/notifications/'),
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats/'),
  analytics: () => api.get('/analytics/'),
};

// Machine Learning Engine
export const mlApi = {
  predict: (data: { title: string; description: string; category?: number; priority?: string }) =>
    api.post('/ml/predict/', data),
  publicSummary: () => api.get('/ml/public-summary/'),
  insights: () => api.get('/ml/insights/'),
  retrain: () => api.post('/ml/retrain/'),
};

export const movementsApi = {
  list: (params?: Record<string, string>) => api.get('/movements/', { params }),
  create: (data: {
    current_lecturer: number;
    requested_faculty: number;
    destination_department?: number | null;
    destination_location?: string;
    reason: string;
  }) => api.post('/movements/create/', data),
  facultyOptions: () => api.get('/movements/faculty-options/'),
  analytics: () => api.get('/movements/analytics/'),
  notifications: () => api.get('/movements/notifications/'),
  markNotificationsRead: () => api.post('/movements/notifications/mark-read/', {}),
  syncState: () => api.get<{ version: string; unread_notifications: number }>('/movements/sync-state/'),
  facultyDecision: (id: number, data: { decision: 'approve' | 'reject'; note?: string }) =>
    api.post(`/movements/${id}/faculty-decision/`, data),
  lecturerDecision: (id: number, data: { decision: 'authorize' | 'deny'; pass_duration_minutes?: number; note?: string }) =>
    api.post(`/movements/${id}/lecturer-decision/`, data),
  submitArrival: (id: number, formData: FormData) =>
    api.post(`/movements/${id}/arrival/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  fetchArrivalPhotoBlob: (id: number) =>
    api.get(`/movements/${id}/arrival-photo/`, { responseType: 'blob' }),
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
    notes?: string;
    category?: string;
    priority?: string;
    due_date?: string;
    reminder_at?: string | null;
  }) => api.post('/todos/create/', data),
  toggle: (id: number) => api.patch(`/todos/${id}/toggle/`, {}),
  remove: (id: number) => api.delete(`/todos/${id}/delete/`),
  leaderboard: () => api.get('/todos/leaderboard/'),
};

export const campusApi = {
  hubSummary: () => api.get('/campus/hub/summary/'),
  // Attendance & Personal Timetable
  attendanceList: () => api.get('/campus/attendance/'),
  attendanceCreate: (data: Record<string, unknown>) => api.post('/campus/attendance/', data),
  attendanceMark: (id: number, action: 'present' | 'absent') =>
    api.post(`/campus/attendance/${id}/mark/`, { action }),
  attendanceDelete: (id: number) => api.delete(`/campus/attendance/${id}/`),
  attendanceImportCsv: (data: FormData | { csv_text: string }) =>
    data instanceof FormData
      ? api.post('/campus/attendance/import-csv/', data, { headers: { 'Content-Type': 'multipart/form-data' } })
      : api.post('/campus/attendance/import-csv/', data),

  // Zero-Proxy Smart QR + SonicLock Attendance
  sessionStart: (data: { course_code: string; course_name?: string; room_number?: string; sonic_enabled?: boolean }) =>
    api.post('/campus/attendance-session/start/', data),
  sessionLive: (id: number) => api.get(`/campus/attendance-session/${id}/live/`),
  sessionClose: (id: number) => api.post(`/campus/attendance-session/${id}/close/`, {}),
  sessionRevoke: (id: number, checkinId: number) =>
    api.delete(`/campus/attendance-session/${id}/revoke/${checkinId}/`),
  sessionCheckIn: (data: {
    session_id: number;
    token: string;
    challenge_emoji: string;
    device_hash: string;
    sonic_verified: boolean;
    biometric_verified: boolean;
  }) => api.post('/campus/attendance-session/checkin/', data),

  timetableList: () => api.get('/campus/timetable/'),
  timetableCreate: (data: Record<string, unknown>) => api.post('/campus/timetable/', data),
  timetableDelete: (id: number) => api.delete(`/campus/timetable/${id}/`),
  timetableImportCsv: (data: FormData | { csv_text: string; replace?: boolean }) =>
    data instanceof FormData
      ? api.post('/campus/timetable/import-csv/', data, { headers: { 'Content-Type': 'multipart/form-data' } })
      : api.post('/campus/timetable/import-csv/', data),

  // Empty Study Room & Open Lab Finder
  roomsLive: (params?: Record<string, string>) => api.get('/campus/rooms/live/', { params }),
  roomsImportCsv: (data: FormData | { csv_text: string; replace?: boolean }) =>
    data instanceof FormData
      ? api.post('/campus/rooms/import-csv/', data, { headers: { 'Content-Type': 'multipart/form-data' } })
      : api.post('/campus/rooms/import-csv/', data),

  // PYQ, Notes & 5-Min AI Flashcards
  resourcesList: (params?: Record<string, string>) => api.get('/campus/resources/', { params }),
  resourcesCreate: (data: FormData | Record<string, unknown>) =>
    data instanceof FormData
      ? api.post('/campus/resources/', data, { headers: { 'Content-Type': 'multipart/form-data' } })
      : api.post('/campus/resources/', data),
  resourceVerify: (id: number) => api.post(`/campus/resources/${id}/verify/`, {}),
  resourceFlashcards: (id: number) => api.get(`/campus/resources/${id}/flashcards/`),
  flashcardComplete: (resourceId: number) =>
    api.post('/campus/flashcards/complete/', { resource_id: resourceId }),

  // Faculty Cabins & Peer Doubt Board
  cabinsList: (params?: Record<string, string>) => api.get('/campus/cabins/', { params }),
  cabinCreate: (data: Record<string, unknown>) => api.post('/campus/cabins/', data),
  cabinStatus: (id: number, data: { status: string; note?: string }) =>
    api.patch(`/campus/cabins/${id}/status/`, data),
  cabinsImportCsv: (data: FormData | { csv_text: string }) =>
    data instanceof FormData
      ? api.post('/campus/cabins/import-csv/', data, { headers: { 'Content-Type': 'multipart/form-data' } })
      : api.post('/campus/cabins/import-csv/', data),

  doubtsList: (params?: Record<string, string>) => api.get('/campus/doubts/', { params }),
  doubtCreate: (data: { subject: string; course?: string; title: string; description: string }) =>
    api.post('/campus/doubts/', data),
  doubtReply: (id: number, body: string) => api.post(`/campus/doubts/${id}/reply/`, { body }),
  doubtMarkHelpful: (id: number, replyId: number) =>
    api.post(`/campus/doubts/${id}/helpful/${replyId}/`, {}),

  // Smart Campus Lost & Found
  lostFoundList: (params?: Record<string, string>) => api.get('/campus/lost-found/', { params }),
  lostFoundCreate: (data: FormData | Record<string, unknown>) =>
    data instanceof FormData
      ? api.post('/campus/lost-found/', data, { headers: { 'Content-Type': 'multipart/form-data' } })
      : api.post('/campus/lost-found/', data),
  lostFoundHandover: (id: number, handed_over_to?: string) =>
    api.post(`/campus/lost-found/${id}/handover/`, { handed_over_to }),
};
