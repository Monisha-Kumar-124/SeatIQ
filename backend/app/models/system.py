from app.extensions import db, iso_utc, utcnow


class SystemConfig(db.Model):
    __tablename__ = "system_config"

    id = db.Column(db.Integer, primary_key=True)
    green_max_pct = db.Column(db.Float, nullable=False, default=70.0)
    yellow_max_pct = db.Column(db.Float, nullable=False, default=100.0)
    default_mode = db.Column(db.String(20), nullable=False, default="DEMO")
    confidence_threshold = db.Column(db.Float, nullable=False, default=0.35)
    smoothing_window = db.Column(db.Integer, nullable=False, default=5)
    frame_interval_seconds = db.Column(db.Float, nullable=False, default=1.0)
    stale_after_minutes = db.Column(db.Integer, nullable=False, default=15)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    @classmethod
    def get_current(cls) -> "SystemConfig":
        cfg = cls.query.order_by(cls.id.asc()).first()
        if cfg is None:
            cfg = cls()
            db.session.add(cfg)
            db.session.commit()
        return cfg

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "green_max_pct": self.green_max_pct,
            "yellow_max_pct": self.yellow_max_pct,
            "default_mode": self.default_mode,
            "confidence_threshold": self.confidence_threshold,
            "smoothing_window": self.smoothing_window,
            "frame_interval_seconds": self.frame_interval_seconds,
            "stale_after_minutes": self.stale_after_minutes,
            "updated_at": iso_utc(self.updated_at),
        }


class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    role_target = db.Column(db.String(20), nullable=True, index=True)
    bus_id = db.Column(
        db.Integer, db.ForeignKey("buses.id", ondelete="SET NULL"), nullable=True
    )
    title = db.Column(db.String(140), nullable=False)
    message = db.Column(db.String(400), nullable=False)
    category = db.Column(db.String(40), nullable=False, default="GENERAL")
    severity = db.Column(db.String(20), nullable=False, default="info")
    is_read = db.Column(db.Boolean, nullable=False, default=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "role_target": self.role_target,
            "bus_id": self.bus_id,
            "title": self.title,
            "message": self.message,
            "category": self.category,
            "severity": self.severity,
            "is_read": self.is_read,
            "created_at": iso_utc(self.created_at),
        }


class PasswordResetToken(db.Model):
    __tablename__ = "password_reset_tokens"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash = db.Column(db.String(128), unique=True, nullable=False, index=True)
    expires_at = db.Column(db.DateTime, nullable=False)
    used = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)


class VideoProcessingJob(db.Model):
    __tablename__ = "video_processing_jobs"

    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(255), nullable=False)
    original_filename = db.Column(db.String(255), nullable=False)
    bus_id = db.Column(
        db.Integer, db.ForeignKey("buses.id", ondelete="SET NULL"), nullable=True
    )
    status = db.Column(db.String(30), nullable=False, default="UPLOADED", index=True)
    detection_mode = db.Column(db.String(20), nullable=False, default="AI")
    detector_backend = db.Column(db.String(50), nullable=True)
    frames_processed = db.Column(db.Integer, nullable=False, default=0)
    total_frames = db.Column(db.Integer, nullable=False, default=0)
    latest_passenger_count = db.Column(db.Integer, nullable=True)
    average_passenger_count = db.Column(db.Float, nullable=True)
    peak_passenger_count = db.Column(db.Integer, nullable=True)
    capacity = db.Column(db.Integer, nullable=False, default=50)
    occupancy_percentage = db.Column(db.Float, nullable=True)
    crowd_status = db.Column(db.String(20), nullable=True)
    average_confidence = db.Column(db.Float, nullable=True)
    annotated_video_filename = db.Column(db.String(255), nullable=True)
    preview_frame_filename = db.Column(db.String(255), nullable=True)
    frame_metrics_json = db.Column(db.JSON, nullable=True)
    error_message = db.Column(db.String(500), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    completed_at = db.Column(db.DateTime, nullable=True)

    bus = db.relationship("Bus", lazy="joined")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "filename": self.filename,
            "original_filename": self.original_filename,
            "bus_id": self.bus_id,
            "bus_number": self.bus.bus_number if self.bus else None,
            "status": self.status,
            "detection_mode": self.detection_mode,
            "detector_backend": self.detector_backend,
            "frames_processed": self.frames_processed,
            "total_frames": self.total_frames,
            "latest_passenger_count": self.latest_passenger_count,
            "average_passenger_count": (
                round(self.average_passenger_count, 1)
                if self.average_passenger_count is not None
                else None
            ),
            "peak_passenger_count": self.peak_passenger_count,
            "capacity": self.capacity,
            "occupancy_percentage": (
                round(self.occupancy_percentage, 1)
                if self.occupancy_percentage is not None
                else None
            ),
            "crowd_status": self.crowd_status,
            "average_confidence": (
                round(self.average_confidence, 3)
                if self.average_confidence is not None
                else None
            ),
            "source_video_url": f"/api/ai/media/{self.filename}",
            "annotated_video_url": (
                f"/api/ai/media/{self.annotated_video_filename}"
                if self.annotated_video_filename
                else None
            ),
            "preview_frame_url": (
                f"/api/ai/media/{self.preview_frame_filename}"
                if self.preview_frame_filename
                else None
            ),
            "frame_metrics": self.frame_metrics_json or [],
            "error_message": self.error_message,
            "created_at": iso_utc(self.created_at),
            "completed_at": iso_utc(self.completed_at),
        }
