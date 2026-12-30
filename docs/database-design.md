# SeatIQ Database Design

SeatIQ uses SQLAlchemy ORM models compatible with **SQLite** (default for local development) and **PostgreSQL** (recommended for production).

## Entity Relationship Overview

```
ROUTES (1) ────────< (N) ROUTE_STOPS
  │
  ├──< (N) USERS (selected_route_id)
  │
  └──< (N) BUSES (1) ─────── (1) CAMERAS
             │
             ├──< (N) OCCUPANCIES (indexed by bus_id, recorded_at)
             ├──< (N) NOTIFICATIONS
             └──< (N) VIDEO_PROCESSING_JOBS
```

## Tables

1. **`users`**:
   - `id`, `name`, `email` (unique, indexed), `password_hash`, `role` (`STUDENT`/`ADMIN`), `student_id` (unique, nullable), `department`, `year`, `selected_route_id` (FK -> `routes.id`), `notification_preferences` (JSON), `theme_preference`, `is_active`, `created_at`.
2. **`routes`**:
   - `id`, `route_number` (unique, indexed), `route_name`, `start_location`, `destination`, `schedule_summary`, `is_active`, `created_at`.
3. **`route_stops`**:
   - `id`, `route_id` (FK -> `routes.id`, cascade delete), `stop_name`, `stop_order`, `estimated_time`.
4. **`buses`**:
   - `id`, `bus_number` (unique, indexed), `bus_name`, `registration_number` (unique), `capacity`, `route_id` (FK -> `routes.id`, SET NULL), `driver_name`, `driver_contact` (exposed to ADMIN only), `estimated_arrival_minutes`, `status` (`ACTIVE`/`INACTIVE`/`MAINTENANCE`), `created_at`.
5. **`occupancies`**:
   - `id`, `bus_id` (FK -> `buses.id`, cascade delete), `passenger_count`, `capacity`, `occupancy_percentage`, `crowd_status` (`GREEN`/`YELLOW`/`RED`), `detection_mode` (`AI`/`DEMO`), `confidence`, `recorded_at`.
   - Composite index: `ix_occupancies_bus_recorded (bus_id, recorded_at)`.
6. **`cameras`**:
   - `id`, `camera_code` (unique), `camera_name`, `bus_id` (unique FK -> `buses.id`), `source_type` (`RTSP`/`HTTP`/`VIDEO_FILE`/`WEBCAM`/`DEMO`), `source_reference` (masked on API output), `connection_status` (`ONLINE`/`OFFLINE`/`DEGRADED`), `processing_status` (`RUNNING`/`STOPPED`/`ERROR`), `detection_mode`, `last_frame_at`, `last_error`, `last_updated`.
7. **`system_config`**: Singleton settings row storing configurable thresholds (`green_max_pct`, `yellow_max_pct`), `default_mode`, `confidence_threshold`, `smoothing_window`, `frame_interval_seconds`, `stale_after_minutes`.
8. **`notifications`**: In-app alerts targeted by `user_id` or `role_target`.
9. **`password_reset_tokens`**: SHA-256 hashed single-use expiring tokens.
10. **`video_processing_jobs`**: Metadata and frame-level metrics for AI Video Lab jobs.

## Switching to PostgreSQL

Update `DATABASE_URL` in `backend/.env`:
```env
DATABASE_URL=postgresql://seatiq_user:strong_password@localhost:5432/seatiq
```
Then run:
```bash
python migrations/init_db.py
```
