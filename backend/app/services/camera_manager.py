"""CCTV camera lifecycle & connection testing manager for SeatIQ."""

import random
import threading
import time
import cv2
from flask import current_app
from app.extensions import db, utcnow
from app.models import Bus, Camera, Notification, SystemConfig
from app.services.occupancy_service import record_occupancy


class CameraManager:
    """Manages camera start/stop/restart/test actions safely without blocking HTTP requests."""

    def __init__(self):
        self._lock = threading.Lock()
        self._threads: dict[int, threading.Event] = {}

    def start_camera(self, app, camera: Camera) -> dict:
        with self._lock:
            existing = self._threads.get(camera.id)
            if existing and not existing.is_set():
                camera.processing_status = "RUNNING"
                db.session.commit()
                return {"status": "already_running", "camera": camera.to_dict()}

            stop_event = threading.Event()
            self._threads[camera.id] = stop_event

        camera.processing_status = "RUNNING"
        camera.last_error = None
        if camera.source_type == "DEMO":
            camera.connection_status = "ONLINE"
        camera.last_frame_at = utcnow()
        db.session.commit()

        # Run lightweight background worker for DEMO mode cameras
        if camera.source_type == "DEMO" or camera.detection_mode == "DEMO":
            worker = threading.Thread(
                target=self._demo_worker,
                args=(app, camera.id, stop_event),
                daemon=True,
            )
            worker.start()

        return {"status": "started", "camera": camera.to_dict()}

    def stop_camera(self, camera: Camera) -> dict:
        with self._lock:
            ev = self._threads.pop(camera.id, None)
            if ev:
                ev.set()
        camera.processing_status = "STOPPED"
        db.session.commit()
        return {"status": "stopped", "camera": camera.to_dict()}

    def restart_camera(self, app, camera: Camera) -> dict:
        self.stop_camera(camera)
        return self.start_camera(app, camera)

    def test_connection(self, camera: Camera) -> dict:
        """Test camera connectivity honestly without fabricating RTSP success."""
        now = utcnow()
        if camera.source_type == "DEMO":
            camera.connection_status = "ONLINE"
            camera.last_error = None
            camera.last_frame_at = now
            db.session.commit()
            return {
                "reachable": True,
                "mode": "DEMO",
                "message": "Simulated camera feed is active and healthy (DEMO mode).",
                "camera": camera.to_dict(),
            }

        ref = (camera.source_reference or "").strip()
        if not ref:
            camera.connection_status = "OFFLINE"
            camera.last_error = "No stream source reference configured."
            db.session.commit()
            return {
                "reachable": False,
                "mode": "AI",
                "message": camera.last_error,
                "camera": camera.to_dict(),
            }

        try:
            source = int(ref) if camera.source_type == "WEBCAM" and ref.isdigit() else ref
            cap = cv2.VideoCapture(source)
            ok = cap.isOpened()
            frame_ok = False
            if ok:
                frame_ok, _ = cap.read()
            cap.release()
            if ok and frame_ok:
                camera.connection_status = "ONLINE"
                camera.last_error = None
                camera.last_frame_at = now
                db.session.commit()
                return {
                    "reachable": True,
                    "mode": "AI",
                    "message": "Successfully connected and decoded a test frame.",
                    "camera": camera.to_dict(),
                }
            camera.connection_status = "OFFLINE"
            camera.last_error = "Unable to read a video frame from the configured camera source."
            db.session.commit()
            return {
                "reachable": False,
                "mode": "AI",
                "message": camera.last_error,
                "camera": camera.to_dict(),
            }
        except Exception as exc:
            camera.connection_status = "OFFLINE"
            camera.last_error = f"Camera connection error: {str(exc)[:240]}"
            db.session.commit()
            db.session.add(
                Notification(
                    role_target="ADMIN",
                    bus_id=camera.bus_id,
                    title=f"CCTV Offline: {camera.camera_code}",
                    message=camera.last_error,
                    category="CAMERA_OFFLINE",
                    severity="warning",
                )
            )
            db.session.commit()
            return {
                "reachable": False,
                "mode": "AI",
                "message": camera.last_error,
                "camera": camera.to_dict(),
            }

    def _demo_worker(self, app, camera_id: int, stop_event: threading.Event) -> None:
        rng = random.Random()
        while not stop_event.wait(timeout=30.0):
            try:
                with app.app_context():
                    cam = db.session.get(Camera, camera_id)
                    if not cam or cam.processing_status != "RUNNING" or not cam.bus_id:
                        break
                    bus = db.session.get(Bus, cam.bus_id)
                    if not bus:
                        break
                    latest = bus.get_latest_occupancy()
                    base = latest.passenger_count if latest else int(bus.capacity * 0.5)
                    delta = rng.randint(-3, 4)
                    new_count = max(0, min(int(bus.capacity * 1.25), base + delta))
                    record_occupancy(
                        bus=bus,
                        passenger_count=new_count,
                        detection_mode="DEMO",
                        confidence=round(rng.uniform(0.84, 0.96), 3),
                    )
                    cam.last_frame_at = utcnow()
                    cam.connection_status = "ONLINE"
                    db.session.commit()
            except Exception:
                time.sleep(5)


camera_manager = CameraManager()
