import axios from 'axios';
import type {
  AppNotification,
  Bus,
  BusRoute,
  CameraInfo,
  Occupancy,
  RecommendationResponse,
  SystemSettings,
  User,
  VideoJob,
} from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.toString().replace(/\/$/, '') || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

export function resolveMediaUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  if (API_BASE_URL.startsWith('http')) {
    const origin = API_BASE_URL.replace(/\/api$/, '');
    return `${origin}${path}`;
  }
  return path;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('seatiq_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (!['/login', '/register', '/forgot-password', '/reset-password', '/'].includes(path)) {
        localStorage.removeItem('seatiq_token');
        localStorage.removeItem('seatiq_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  async login(email: string, password: string) {
    const { data } = await api.post<{ access_token: string; user: User }>('/auth/login', {
      email,
      password,
    });
    return data;
  },
  async register(payload: {
    name: string;
    email: string;
    password: string;
    student_id?: string;
    department?: string;
    year?: string;
    selected_route_id?: number | null;
  }) {
    const { data } = await api.post<{ access_token: string; user: User }>(
      '/auth/register',
      payload
    );
    return data;
  },
  async me() {
    const { data } = await api.get<{ user: User }>('/auth/me');
    return data.user;
  },
  async updateMe(payload: Partial<User>) {
    const { data } = await api.put<{ user: User; message: string }>('/auth/me', payload);
    return data;
  },
  async changePassword(current_password: string, new_password: string) {
    const { data } = await api.put<{ message: string }>('/auth/change-password', {
      current_password,
      new_password,
    });
    return data;
  },
  async forgotPassword(email: string) {
    const { data } = await api.post<{ message: string; dev_reset_token?: string }>(
      '/auth/forgot-password',
      { email }
    );
    return data;
  },
  async resetPassword(token: string, new_password: string) {
    const { data } = await api.post<{ message: string }>('/auth/reset-password', {
      token,
      new_password,
    });
    return data;
  },
};

export const publicService = {
  async stats() {
    const { data } = await api.get<{
      total_buses: number;
      total_routes: number;
      mode: 'DEMO' | 'AI';
      green_max_pct: number;
      yellow_max_pct: number;
    }>('/public/stats');
    return data;
  },
};

export const busService = {
  async list(params?: {
    route_id?: number | string;
    crowd_status?: string;
    search?: string;
    sort_by?: string;
  }) {
    const { data } = await api.get<{ buses: Bus[]; total: number }>('/buses', { params });
    return data;
  },
  async get(id: number) {
    const { data } = await api.get<{ bus: Bus }>(`/buses/${id}`);
    return data.bus;
  },
  async create(payload: Record<string, unknown>) {
    const { data } = await api.post<{ bus: Bus; message: string }>('/buses', payload);
    return data;
  },
  async update(id: number, payload: Record<string, unknown>) {
    const { data } = await api.put<{ bus: Bus; message: string }>(`/buses/${id}`, payload);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message: string }>(`/buses/${id}`);
    return data;
  },
};

export const routeService = {
  async list(include_buses = true) {
    const { data } = await api.get<{ routes: BusRoute[]; total: number }>('/routes', {
      params: { include_buses },
    });
    return data;
  },
  async get(id: number) {
    const { data } = await api.get<{ route: BusRoute }>(`/routes/${id}`);
    return data.route;
  },
  async create(payload: Record<string, unknown>) {
    const { data } = await api.post<{ route: BusRoute; message: string }>('/routes', payload);
    return data;
  },
  async update(id: number, payload: Record<string, unknown>) {
    const { data } = await api.put<{ route: BusRoute; message: string }>(`/routes/${id}`, payload);
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message: string }>(`/routes/${id}`);
    return data;
  },
};

export const occupancyService = {
  async history(busId: number, limit = 48) {
    const { data } = await api.get<{ bus_id: number; history: Occupancy[] }>(
      `/occupancy/history/${busId}`,
      { params: { limit } }
    );
    return data.history;
  },
  async recommendations(routeId?: number) {
    const { data } = await api.get<RecommendationResponse>('/recommendations', {
      params: routeId ? { route_id: routeId } : undefined,
    });
    return data;
  },
  async update(payload: {
    bus_id: number;
    passenger_count: number;
    detection_mode: 'AI' | 'DEMO';
    confidence?: number;
  }) {
    const { data } = await api.post<{ occupancy: Occupancy; message: string }>(
      '/occupancy/update',
      payload
    );
    return data;
  },
  async demoTick() {
    const { data } = await api.post<{ message: string }>('/occupancy/demo-tick');
    return data;
  },
};

export const notificationService = {
  async list() {
    const { data } = await api.get<{ notifications: AppNotification[]; unread_count: number }>(
      '/notifications'
    );
    return data;
  },
  async markRead(id: number) {
    await api.put(`/notifications/${id}/read`);
  },
  async markAllRead() {
    await api.put('/notifications/read-all');
  },
};

export const cameraService = {
  async list() {
    const { data } = await api.get<{ cameras: CameraInfo[]; total: number }>('/cameras');
    return data;
  },
  async create(payload: Record<string, unknown>) {
    const { data } = await api.post<{ camera: CameraInfo; message: string }>('/cameras', payload);
    return data;
  },
  async update(id: number, payload: Record<string, unknown>) {
    const { data } = await api.put<{ camera: CameraInfo; message: string }>(
      `/cameras/${id}`,
      payload
    );
    return data;
  },
  async remove(id: number) {
    const { data } = await api.delete<{ message: string }>(`/cameras/${id}`);
    return data;
  },
  async start(id: number) {
    const { data } = await api.post<{ status: string; camera: CameraInfo }>(
      `/cameras/${id}/start`
    );
    return data;
  },
  async stop(id: number) {
    const { data } = await api.post<{ status: string; camera: CameraInfo }>(
      `/cameras/${id}/stop`
    );
    return data;
  },
  async restart(id: number) {
    const { data } = await api.post<{ status: string; camera: CameraInfo }>(
      `/cameras/${id}/restart`
    );
    return data;
  },
  async test(id: number) {
    const { data } = await api.post<{
      reachable: boolean;
      mode: string;
      message: string;
      camera: CameraInfo;
    }>(`/cameras/${id}/test`);
    return data;
  },
};

export const aiService = {
  async status() {
    const { data } = await api.get<{
      detector: {
        available: boolean;
        backend: string;
        weights_present: boolean;
        ultralytics_installed: boolean;
        confidence_threshold: number;
        load_error: string | null;
        setup_instructions: string;
        license_note: string;
        limitations: string[];
      };
      system_mode: 'AI' | 'DEMO';
      thresholds: { green_max_pct: number; yellow_max_pct: number };
      recent_jobs: VideoJob[];
    }>('/ai/status');
    return data;
  },
  async uploadVideo(file: File, busId?: number | null, detectionMode: 'AI' | 'DEMO' = 'AI') {
    const form = new FormData();
    form.append('video', file);
    if (busId) form.append('bus_id', String(busId));
    form.append('detection_mode', detectionMode);
    const { data } = await api.post<{ job: VideoJob; message: string }>('/ai/upload-video', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async createSampleVideo(busId?: number | null, detectionMode: 'AI' | 'DEMO' = 'AI') {
    const { data } = await api.post<{ job: VideoJob; message: string }>('/ai/sample-video', {
      bus_id: busId ?? null,
      detection_mode: detectionMode,
    });
    return data;
  },
  async processVideo(payload: {
    job_id: number;
    detection_mode: 'AI' | 'DEMO';
    bus_id?: number | null;
    update_bus?: boolean;
    confidence_threshold?: number;
    frame_interval_seconds?: number;
  }) {
    const { data } = await api.post<{ job: VideoJob; message: string }>(
      '/ai/process-video',
      payload
    );
    return data;
  },
  async jobs() {
    const { data } = await api.get<{ jobs: VideoJob[] }>('/ai/jobs');
    return data.jobs;
  },
  async analyzeFrame(payload: {
    image: string;
    capacity: number;
    detection_mode: 'AI' | 'DEMO';
  }) {
    const { data } = await api.post<{
      passenger_count: number;
      capacity: number;
      available_seats: number;
      standing_passengers: number;
      occupancy_percentage: number;
      crowd_status: 'GREEN' | 'YELLOW' | 'RED';
      status_label: string;
      detection_mode: 'AI' | 'DEMO';
      detector_backend: string;
      confidence: number | null;
      annotated_image: string;
    }>('/ai/analyze-frame', payload);
    return data;
  },
};

export const adminService = {
  async dashboard() {
    const { data } = await api.get<{
      summary: {
        total_buses: number;
        active_buses: number;
        total_routes: number;
        total_students: number;
        buses_green: number;
        buses_yellow: number;
        buses_red: number;
        offline_cameras: number;
        total_cameras: number;
        total_passengers: number;
        total_capacity: number;
        fleet_occupancy_pct: number;
        system_mode: 'AI' | 'DEMO';
        active_data_modes: string[];
      };
      thresholds: SystemSettings;
      buses: Bus[];
    }>('/admin/dashboard');
    return data;
  },
  async analytics(params?: {
    start_date?: string;
    end_date?: string;
    route_id?: number | string;
    mode?: string;
  }) {
    const { data } = await api.get('/admin/analytics', { params });
    return data;
  },
  async exportCsv(params?: {
    start_date?: string;
    end_date?: string;
    route_id?: number | string;
    mode?: string;
  }) {
    const res = await api.get('/admin/analytics/export', {
      params,
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `seatiq_occupancy_report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
  async students(search?: string) {
    const { data } = await api.get<{ students: User[]; total: number }>('/admin/students', {
      params: search ? { search } : undefined,
    });
    return data;
  },
  async updateStudent(id: number, payload: Record<string, unknown>) {
    const { data } = await api.put<{ student: User }>(`/admin/students/${id}`, payload);
    return data;
  },
  async removeStudent(id: number) {
    const { data } = await api.delete<{ message: string }>(`/admin/students/${id}`);
    return data;
  },
  async getSettings() {
    const { data } = await api.get<{ settings: SystemSettings }>('/admin/settings');
    return data.settings;
  },
  async updateSettings(payload: Partial<SystemSettings>) {
    const { data } = await api.put<{ settings: SystemSettings; message: string }>(
      '/admin/settings',
      payload
    );
    return data;
  },
  async health() {
    const { data } = await api.get<{
      status: string;
      database: string;
      system_mode: string;
      cameras_online: number;
      cameras_total: number;
      occupancy_records: number;
      checked_at: string;
    }>('/admin/health');
    return data;
  },
};
