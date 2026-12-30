# SeatIQ Privacy & Security Guidelines

SeatIQ is built on **privacy-first passenger estimation**. Its sole purpose is to help students choose less crowded college buses.

## Privacy Guarantees

1. **No Facial Recognition**: YOLOv8 is constrained strictly to COCO class `0` (`person`). No face detection, recognition, age/gender inference, or biometric hashing is implemented.
2. **No Individual Tracking**: Detections are assigned transient frame-local indices (`P1`, `P2`, …) purely for visual debugging in the Admin AI Video Lab. No cross-frame identity tracking or re-identification is performed.
3. **Minimal Data Storage**: Only aggregate occupancy records (`passenger_count`, `capacity`, `occupancy_percentage`, `crowd_status`, `detection_mode`, `confidence`, `recorded_at`) are saved to the database.
4. **No Unnecessary Video Storage**: Live CCTV streams do not retain recordings. Video files in the AI Video Lab exist only when an administrator explicitly uploads or generates a sample fixture for testing.

## Application Security Controls

- Passwords hashed with Werkzeug salted cryptographic hashing (`scrypt`).
- Stateless JWT authentication with role checks (`STUDENT` vs `ADMIN`).
- Self-registration is locked to the `STUDENT` role; admin privileges cannot be self-assigned.
- RTSP/HTTP camera credentials are masked server-side (`***:***`) on every API response.
- All secrets, JWT keys, database URLs, and CORS origins are configured via environment variables (`.env`, excluded from Git).
- Single-use, expiring, SHA-256-hashed password reset tokens.
