import re
from app.extensions import db, iso_utc, utcnow

_CREDENTIALS_RE = re.compile(r"(://)([^:/@\s]+):([^@/\s]+)@")


def mask_source_reference(source_reference: str | None) -> str:
    """Mask embedded credentials (user:pass@host) before exposing camera refs to clients."""
    if not source_reference:
        return ""
    return _CREDENTIALS_RE.sub(r"\1***:***@", source_reference)


class Camera(db.Model):
    __tablename__ = "cameras"

    id = db.Column(db.Integer, primary_key=True)
    camera_code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    camera_name = db.Column(db.String(120), nullable=False)
    bus_id = db.Column(
        db.Integer,
        db.ForeignKey("buses.id", ondelete="SET NULL"),
        unique=True,
        nullable=True,
        index=True,
    )
    source_type = db.Column(db.String(30), nullable=False, default="DEMO")
    source_reference = db.Column(db.String(255), nullable=True)
    connection_status = db.Column(db.String(20), nullable=False, default="ONLINE", index=True)
    processing_status = db.Column(db.String(20), nullable=False, default="STOPPED", index=True)
    detection_mode = db.Column(db.String(20), nullable=False, default="DEMO")
    last_frame_at = db.Column(db.DateTime, nullable=True)
    last_error = db.Column(db.String(500), nullable=True)
    last_updated = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    bus = db.relationship("Bus", back_populates="camera")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "camera_code": self.camera_code,
            "camera_name": self.camera_name,
            "bus_id": self.bus_id,
            "bus_number": self.bus.bus_number if self.bus else None,
            "bus_name": self.bus.bus_name if self.bus else None,
            "source_type": self.source_type,
            "source_reference_masked": mask_source_reference(self.source_reference),
            "has_credentials": bool(
                self.source_reference and _CREDENTIALS_RE.search(self.source_reference)
            ),
            "connection_status": self.connection_status,
            "processing_status": self.processing_status,
            "detection_mode": self.detection_mode,
            "last_frame_at": iso_utc(self.last_frame_at),
            "last_error": self.last_error,
            "last_updated": iso_utc(self.last_updated),
        }
