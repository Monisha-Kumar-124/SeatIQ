# SeatIQ — Standing Is Optional.

**AI-Powered College Bus Crowd Monitoring and Seat Availability Platform**

[![Live Preview](https://img.shields.io/badge/Live%20Preview-Google%20Cloud%20Run-0D9488?style=for-the-badge)](https://seatiq-hjin55ulna-el.a.run.app)

SeatIQ turns existing college bus CCTV cameras into privacy-safe, real-time seat availability indicators so students can see which upcoming bus has empty seats **before** they board.

## Live Preview

- **Application URL:** https://seatiq-hjin55ulna-el.a.run.app
- **API Health Check:** https://seatiq-hjin55ulna-el.a.run.app/api/health
- **Demo Student Account:** `ananya.sharma@seatiq.edu` / `Student@123`
- **Demo Admin Account:** `admin@seatiq.edu` / `Admin@SeatIQ2026` *(dev/preview only — change before production use)*

> **Cloud Run Preview Notes:** The hosted preview runs in **DEMO MODE** backed by ephemeral SQLite (`/tmp/seatiq.db`, seeded automatically on cold start) and uses lightweight OpenCV HOG (`opencv-hog`) for **AI MODE**. Running locally with `backend/requirements.txt` enables full **YOLOv8n** (`yolov8n.pt`) person detection.

> **Demo Data Disclaimer:** Out of the box, SeatIQ starts in **DEMO MODE** with realistic simulated campus bus readings so you can explore every workflow without CCTV hardware. Switch to **AI MODE** inside the Admin AI Video Lab (or configure a real camera stream) to run computer vision person detection on real video footage.

---

## 1. Introduction

On busy campus corridors, dozens of students commute daily using back-to-back college buses. SeatIQ eliminates blind boarding by adding the single missing layer of transit intelligence: **how full is the bus right now?**

## 2. Problem Statement

Students frequently rush into the first arriving college bus out of fear of missing a ride—even when buses arriving just a few minutes behind have plenty of open seats. The result is overcrowded aisles, 30–40 minute standing commutes, safety risks during sudden braking, and morning fatigue. It isn't a shortage of buses; it's an **information gap**.

## 3. Proposed Solution

SeatIQ analyzes frames from existing onboard CCTV safety cameras using computer vision to count anonymous passengers, compares that count against the bus's seating capacity, and classifies every bus into three unmistakable color states:

- **GREEN – Seats Available** (default: ≤ 70% occupancy)
- **YELLOW – Standing Space Only** (default: 70% – 100% occupancy)
- **RED – Fully Crowded** (default: > 100% occupancy)

Thresholds are fully configurable by administrators.

## 4. Key Features

- **Student Portal (Mobile-First + Desktop)**: Live bus cards inspired by the original SeatIQ concept, smart "Best choice" bus recommendations, route comparison with ordered stops, bus details with occupancy history charts, profile & notification preferences, dark/light theme.
- **Admin Operations Console**: KPI summary cards, live searchable/filterable fleet monitoring table, full Bus & Route CRUD, CCTV camera lifecycle controls with masked credentials, Student management, configurable crowd thresholds, and system health diagnostics.
- **AI Video Testing Lab**: Upload MP4 CCTV clips or generate a synthetic test video, run real YOLOv8n person detection (or compare against DEMO mode), view annotated bounding-box previews, frame-by-frame smoothed count charts, and live browser webcam frame testing.
- **Analytics & Reports**: Hourly and daily occupancy trends, route-wise bars, crowd distribution pie chart, most/least crowded rankings, date/route/mode filters, and CSV report export.
- **In-App Notifications**: Alerts for seats available, crowding transitions, and offline cameras (architecture ready for optional external email/push).
- **Privacy by Design**: Zero facial recognition, zero personal tracking, zero raw video retention on live feeds.

## 5. Reference Designs & Screenshots

| Student App Concept | How It Works (CCTV + AI Flow) | Student Impact |
| :---: | :---: | :---: |
| ![Home Screen](assets/Home%20Screen.png) | ![How It Works](assets/How%20It%20Works%20%28CCTV%20%2B%20AI%20Flow%29.png) | ![Student Experience](assets/Student%20Experience%20%28Emotional%20Impact%29.png) |

## 6. Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide React, Recharts.
- **Backend**: Python 3.12, Flask, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-CORS, Werkzeug.
- **Database**: SQLite (local development) / PostgreSQL-compatible SQLAlchemy schema (production).
- **AI / Computer Vision**: OpenCV, Ultralytics YOLOv8 (`yolov8n.pt`) with OpenCV HOG fallback, rolling-window passenger count smoothing.
- **Testing**: Pytest (backend & AI integration tests), TypeScript strict build + Vite bundling.

## 7. Architecture

See [docs/architecture.md](docs/architecture.md) for the complete architecture diagram and design decisions.

## 8. System Workflow

1. Receive permitted CCTV stream or test MP4 via OpenCV.
2. Sample frames at the configured interval (in memory).
3. Detect generic human bounding boxes (COCO class `0`: person).
4. Apply optional ROI polygon filtering and rolling-window smoothing (`PassengerCounter`).
5. Compute occupancy percentage, estimated open seats, standing count, and `GREEN` / `YELLOW` / `RED` status.
6. Persist aggregate metrics to SQLAlchemy DB with `detection_mode` and `confidence`.
7. Serve live occupancy and smart recommendations to Student & Admin portals.

## 9. AI Passenger Detection & Limitations

See [docs/ai-workflow.md](docs/ai-workflow.md).

- **Model**: Ultralytics YOLOv8n (`yolov8n.pt`, AGPL-3.0 license). Commercial closed-source deployments should review Ultralytics Enterprise licensing.
- **Limitations**: Occlusion, camera angle/distortion, low lighting, packed standing aisles, and simultaneous boarding/alighting can affect counts. No fixed accuracy claim is made without validation on your specific campus CCTV footage.

## 10. Database Design

See [docs/database-design.md](docs/database-design.md) for full ER diagram and table definitions (`users`, `routes`, `route_stops`, `buses`, `occupancies`, `cameras`, `system_config`, `notifications`, `password_reset_tokens`, `video_processing_jobs`).

## 11. Installation (Windows & Linux/macOS)

Full instructions: [docs/installation.md](docs/installation.md).

### Windows PowerShell — Quick Start

```powershell
# 1. Backend
cd SeatIQ\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
copy .env.example .env
python migrations\init_db.py
python run.py
```

```powershell
# 2. Frontend (separate terminal)
cd SeatIQ\frontend
copy .env.example .env
npm install
npm run dev
```

## 12. Backend Execution

Runs on **http://localhost:5000** (`GET /api/health`).

## 13. Frontend Execution

Runs on **http://localhost:5173** and proxies `/api` requests to `http://127.0.0.1:5000`.

## 14. AI Model Setup

Weights are gitignored (`*.pt`). On first **AI MODE** detection, Ultralytics downloads `yolov8n.pt` (~6.2 MB) into `backend/ai_engine/weights/yolov8n.pt`. If offline, copy `yolov8n.pt` to that path manually; if YOLO cannot load, SeatIQ gracefully falls back to OpenCV HOG and honestly reports `opencv-hog` as the active backend.

## 15. Demo Mode & Seed Accounts

The seed script creates **5 routes**, **12 buses**, **12 cameras** (2 simulated offline), **738 historical occupancy records** (tagged `DEMO`), **5 students**, and **1 administrator**.

| Role | Email | Password |
|------|-------|----------|
| **Admin** (dev only — change before prod!) | `admin@seatiq.edu` | `Admin@SeatIQ2026` |
| **Student** | `ananya.sharma@seatiq.edu` | `Student@123` |

## 16. API Documentation

Full endpoint reference: [docs/api-documentation.md](docs/api-documentation.md).

## 17. Testing

```bash
# Backend pytest suite (auth, RBAC, CRUD, occupancy, recommendations, AI & cameras)
cd backend
pytest -v

# Frontend TypeScript check & production build
cd frontend
npm run build
```

## 18. Environment Configuration

Copy `.env.example` to `.env` inside both `backend/` and `frontend/`. Never commit `.env` files, database files, or CCTV credentials.

## 19. Privacy and Security

See [docs/privacy.md](docs/privacy.md). Highlights: no facial recognition, no personal tracking, masked RTSP/HTTP camera credentials, salted password hashing, JWT RBAC.

## 20. Future Enhancements

- WebSocket/SSE push updates to replace polling for large fleets.
- Real-time GPS + ETA integration with existing campus tracking apps.
- Email / Firebase Cloud Messaging push alerts for subscribed routes.
- Edge deployment (Jetson Nano / Raspberry Pi) running quantized ONNX models directly on buses.
- Automated ROI calibration tool in the Admin UI.
- Campus pilot evaluation dashboard comparing actual manual headcounts vs AI predictions.

## 21. Contributors

SeatIQ Project Contributors — MIT License.
