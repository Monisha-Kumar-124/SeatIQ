from app.extensions import db, iso_utc, utcnow

STATUS_LABELS = {
    "GREEN": "Seats Available",
    "YELLOW": "Standing Space Only",
    "RED": "Fully Crowded",
}


class Occupancy(db.Model):
    __tablename__ = "occupancies"
    __table_args__ = (
        db.Index("ix_occupancies_bus_recorded", "bus_id", "recorded_at"),
    )

    id = db.Column(db.Integer, primary_key=True)
    bus_id = db.Column(
        db.Integer, db.ForeignKey("buses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    passenger_count = db.Column(db.Integer, nullable=False, default=0)
    capacity = db.Column(db.Integer, nullable=False, default=50)
    occupancy_percentage = db.Column(db.Float, nullable=False, default=0.0)
    crowd_status = db.Column(db.String(20), nullable=False, default="GREEN", index=True)
    detection_mode = db.Column(db.String(20), nullable=False, default="DEMO", index=True)
    confidence = db.Column(db.Float, nullable=True)
    recorded_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)

    bus = db.relationship("Bus", back_populates="occupancies")

    @property
    def available_seats(self) -> int:
        return max(0, self.capacity - self.passenger_count)

    @property
    def standing_passengers(self) -> int:
        return max(0, self.passenger_count - self.capacity)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "bus_id": self.bus_id,
            "passenger_count": self.passenger_count,
            "capacity": self.capacity,
            "available_seats": self.available_seats,
            "standing_passengers": self.standing_passengers,
            "occupancy_percentage": round(self.occupancy_percentage, 1),
            "crowd_status": self.crowd_status,
            "status_label": STATUS_LABELS.get(self.crowd_status, "Unknown"),
            "detection_mode": self.detection_mode,
            "confidence": round(self.confidence, 3) if self.confidence is not None else None,
            "recorded_at": iso_utc(self.recorded_at),
        }
