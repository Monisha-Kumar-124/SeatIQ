# SeatIQ REST API Documentation

Base URL (local development): `http://localhost:5000/api`

Protected endpoints require header:
`Authorization: Bearer <access_token>`

## Health & Public

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | Public | Service health, operating mode, UTC timestamp |
| GET | `/public/stats` | Public | Total buses, routes, mode, crowd thresholds |

## Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | Public | Register a new `STUDENT` account |
| POST | `/auth/login` | Public | Authenticate and return JWT + user profile |
| GET | `/auth/me` | JWT | Fetch current user profile |
| PUT | `/auth/me` | JWT | Update profile, preferred route, theme, notifications |
| PUT | `/auth/change-password` | JWT | Change authenticated user's password |
| POST | `/auth/forgot-password` | Public | Create password reset token (`dev_reset_token` in non-prod) |
| POST | `/auth/reset-password` | Public | Consume valid token and set new password |

## Buses (`/api/buses`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/buses` | JWT | List buses (filters: `route_id`, `crowd_status`, `status`, `search`, `sort_by`) |
| GET | `/buses/:id` | JWT | Bus details, stops, latest occupancy, camera status |
| POST | `/buses` | ADMIN | Create bus (and optional camera entry) |
| PUT | `/buses/:id` | ADMIN | Update bus fields, route, capacity, status |
| DELETE | `/buses/:id` | ADMIN | Delete bus and cascaded records |

## Routes (`/api/routes`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/routes` | JWT | List routes with stops (optional `include_buses=true`) |
| GET | `/routes/:id` | JWT | Get route with stops and operating buses |
| POST | `/routes` | ADMIN | Create route with ordered stops |
| PUT | `/routes/:id` | ADMIN | Update route metadata and stops |
| DELETE | `/routes/:id` | ADMIN | Delete route |

## Occupancy & Recommendations

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/occupancy` | JWT | Latest occupancy readings across fleet |
| GET | `/occupancy/:bus_id` | JWT | Latest occupancy reading for a specific bus |
| POST | `/occupancy/update` | ADMIN | Record a new passenger count reading (`AI` or `DEMO`) |
| GET | `/occupancy/history/:bus_id` | JWT | Historical readings (`limit`, default 48) |
| POST | `/occupancy/demo-tick` | ADMIN | Simulate fresh DEMO readings for all active buses |
| GET | `/recommendations` | JWT | Smart bus recommendation (`route_id`) with explanation |

## Notifications (`/api/notifications`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/notifications` | JWT | List user/role-scoped in-app notifications |
| PUT | `/notifications/:id/read` | JWT | Mark single notification read |
| PUT | `/notifications/read-all` | JWT | Mark all visible notifications read |

## CCTV Cameras (`/api/cameras`) — Admin Only

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/cameras` | List cameras with masked stream credentials |
| POST | `/cameras` | Add camera source |
| PUT | `/cameras/:id` | Update camera config (preserves credentials if omitted/masked) |
| DELETE | `/cameras/:id` | Stop and delete camera |
| POST | `/cameras/:id/start` | Start processing |
| POST | `/cameras/:id/stop` | Stop processing |
| POST | `/cameras/:id/restart` | Restart processing |
| POST | `/cameras/:id/test` | Test real connectivity (or simulated status in DEMO mode) |
| GET | `/cameras/:id/status` | Fetch single camera status |

## AI Video Lab (`/api/ai`) — Admin Only

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/ai/status` | Detector backend status, weights, limitations, recent jobs |
| POST | `/ai/upload-video` | Multipart upload (`video` field, MP4/AVI/MOV/MKV/WEBM) |
| POST | `/ai/sample-video` | Generate synthetic bus-interior MP4 fixture |
| POST | `/ai/process-video` | Run passenger detection (`job_id`, `detection_mode`, `update_bus`) |
| GET | `/ai/jobs` | List recent video processing jobs |
| GET | `/ai/jobs/:id` | Get job metrics, summary, preview/video URLs |
| GET | `/ai/media/:filename` | Retrieve preview JPEG or annotated MP4 from upload directory |
| POST | `/ai/analyze-frame` | Run detection on a single base64 webcam frame |

## Admin Operations (`/api/admin`) — Admin Only

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/dashboard` | Fleet KPI summary, thresholds, live monitoring table |
| GET | `/admin/analytics` | Aggregated analytics (`start_date`, `end_date`, `route_id`, `mode`) |
| GET | `/admin/analytics/export` | Download filtered occupancy CSV report |
| GET | `/admin/students` | List/search registered students |
| PUT | `/admin/students/:id` | Activate/suspend or update student info |
| DELETE | `/admin/students/:id` | Remove student account |
| GET | `/admin/settings` | Fetch crowd thresholds & AI parameters |
| PUT | `/admin/settings` | Update thresholds & AI parameters |
| GET | `/admin/health` | DB connectivity, camera summary, record count |
