# SeatIQ System Architecture

SeatIQ – Standing Is Optional uses a clean, modular, decoupled full-stack architecture that pairs a React/TypeScript SaaS interface with a Python Flask REST API and an OpenCV + YOLOv8 passenger counting engine.

## High-Level Architecture

```
┌───────────────────────────┐
│   Campus Bus CCTV Feed    │  (RTSP / HTTP / MP4 / Webcam / DEMO Simulator)
└─────────────┬─────────────┘
              │ Sampled frames (in-memory only)
              ▼
┌───────────────────────────┐
│   AI Engine (Python)      │
│  • OpenCV Frame Capture   │
│  • YOLOv8n Person Detect  │  (Class 0: person only; HOG fallback)
│  • ROI Polygon Filter     │
│  • PassengerCounter       │  (Median + weighted rolling smoothing)
│  • Occupancy Calculator   │  (Seats available / Standing / % / Status)
└─────────────┬─────────────┘
              │ Aggregate counts only (no faces, no raw video retention)
              ▼
┌───────────────────────────┐       ┌──────────────────────────┐
│   Flask REST API Backend  │◄─────►│  SQLite (Dev) /          │
│  • JWT Auth & RBAC        │       │  PostgreSQL (Prod)       │
│  • Bus & Route CRUD       │       │  via SQLAlchemy ORM      │
│  • Occupancy & History    │       └──────────────────────────┘
│  • Smart Recommendations  │
│  • Camera Lifecycle Mgr   │
│  • Analytics & CSV Export │
└─────────────┬─────────────┘
              │ HTTPS / JSON (REST + Polling)
              ▼
┌───────────────────────────┐
│   React + TypeScript SPA  │
│  • Vite + Tailwind CSS    │
│  • Student Portal (Mobile │
│    bottom nav + Desktop)  │
│  • Admin Control Center   │
│  • AI Video Testing Lab   │
│  • Recharts Analytics     │
└───────────────────────────┘
```

## Key Architectural Decisions

1. **Privacy by Construction**: Raw video frames are decoded in memory to compute integer passenger counts; zero biometric embeddings or facial features are extracted.
2. **Mode Transparency**: Every occupancy reading and UI view carries an explicit `detection_mode` (`AI` or `DEMO`) so simulated sample readings are never confused with real computer vision outputs.
3. **Database Portability**: Built on SQLAlchemy ORM using UTC-normalized timestamps and standard foreign keys, allowing zero-code switching from SQLite (`sqlite:///seatiq.db`) to PostgreSQL (`postgresql://...`).
4. **Role-Based Access Control (RBAC)**: JWT authentication separates `STUDENT` read/profile access from `ADMIN` fleet, camera, AI testing, student management, and analytics routes.
5. **Credential Masking**: Camera stream URLs containing embedded usernames/passwords (e.g. `rtsp://user:pass@host`) are masked server-side before being serialized in any API response.
