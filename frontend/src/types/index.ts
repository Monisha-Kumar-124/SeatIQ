export type UserRole = 'STUDENT' | 'ADMIN';
export type CrowdStatus = 'GREEN' | 'YELLOW' | 'RED';
export type DetectionMode = 'AI' | 'DEMO';

export interface NotificationPrefs {
  approaching_bus: boolean;
  seats_available: boolean;
  crowded_alerts: boolean;
  stale_data_alerts: boolean;
  camera_offline_alerts: boolean;
}

export interface RouteStop {
  id: number;
  route_id?: number;
  stop_name: string;
  stop_order: number;
  estimated_time: string;
}

export interface RouteSummary {
  id: number;
  route_number: string;
  route_name: string;
  start_location?: string;
  destination?: string;
  stops?: RouteStop[];
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  student_id: string | null;
  department: string | null;
  year: string | null;
  selected_route_id: number | null;
  selected_route: RouteSummary | null;
  notification_preferences: NotificationPrefs;
  theme_preference: 'light' | 'dark';
  is_active: boolean;
  created_at: string;
}

export interface Occupancy {
  id: number;
  bus_id: number;
  passenger_count: number;
  capacity: number;
  available_seats: number;
  standing_passengers: number;
  occupancy_percentage: number;
  crowd_status: CrowdStatus;
  status_label: string;
  detection_mode: DetectionMode;
  confidence: number | null;
  recorded_at: string;
}

export interface CameraInfo {
  id: number;
  camera_code: string;
  camera_name: string;
  bus_id?: number | null;
  bus_number?: string | null;
  bus_name?: string | null;
  source_type?: string;
  source_reference_masked?: string;
  has_credentials?: boolean;
  connection_status: 'ONLINE' | 'OFFLINE' | 'DEGRADED';
  processing_status: 'RUNNING' | 'STOPPED' | 'ERROR';
  detection_mode: DetectionMode;
  last_frame_at: string | null;
  last_error: string | null;
  last_updated?: string;
}

export interface Bus {
  id: number;
  bus_number: string;
  bus_name: string;
  registration_number: string;
  capacity: number;
  route_id: number | null;
  driver_name: string | null;
  driver_contact?: string | null;
  estimated_arrival_minutes: number;
  status: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
  route: RouteSummary | null;
  latest_occupancy: Occupancy | null;
  camera: CameraInfo | null;
  is_recommended?: boolean;
  reason_parts?: string[];
  created_at: string;
}

export interface BusRoute {
  id: number;
  route_number: string;
  route_name: string;
  start_location: string;
  destination: string;
  schedule_summary: string;
  is_active: boolean;
  stop_count: number;
  bus_count: number;
  stops: RouteStop[];
  buses?: Bus[];
  created_at: string;
}

export interface RecommendationResponse {
  route_id: number | null;
  recommended: Bus | null;
  alternatives: Bus[];
  explanation: string;
}

export interface AppNotification {
  id: number;
  user_id: number | null;
  role_target: string | null;
  bus_id: number | null;
  title: string;
  message: string;
  category: string;
  severity: 'info' | 'success' | 'warning' | 'danger';
  is_read: boolean;
  created_at: string;
}

export interface SystemSettings {
  id: number;
  green_max_pct: number;
  yellow_max_pct: number;
  default_mode: DetectionMode;
  confidence_threshold: number;
  smoothing_window: number;
  frame_interval_seconds: number;
  stale_after_minutes: number;
  updated_at: string;
}

export interface FrameMetric {
  sample: number;
  frame_index: number;
  timestamp_sec: number;
  raw_count: number;
  smoothed_count: number;
  occupancy_percentage: number;
  crowd_status: CrowdStatus;
  confidence: number | null;
}

export interface VideoJob {
  id: number;
  filename: string;
  original_filename: string;
  bus_id: number | null;
  bus_number: string | null;
  status: 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  detection_mode: DetectionMode;
  detector_backend: string | null;
  frames_processed: number;
  total_frames: number;
  latest_passenger_count: number | null;
  average_passenger_count: number | null;
  peak_passenger_count: number | null;
  capacity: number;
  occupancy_percentage: number | null;
  crowd_status: CrowdStatus | null;
  average_confidence: number | null;
  source_video_url: string;
  annotated_video_url: string | null;
  preview_frame_url: string | null;
  frame_metrics: FrameMetric[];
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}
