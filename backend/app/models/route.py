from app.extensions import db, iso_utc, utcnow


class Route(db.Model):
    __tablename__ = "routes"

    id = db.Column(db.Integer, primary_key=True)
    route_number = db.Column(db.String(30), unique=True, nullable=False, index=True)
    route_name = db.Column(db.String(140), nullable=False)
    start_location = db.Column(db.String(120), nullable=False)
    destination = db.Column(db.String(120), nullable=False)
    schedule_summary = db.Column(db.String(200), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    stops = db.relationship(
        "RouteStop",
        back_populates="route",
        cascade="all, delete-orphan",
        order_by="RouteStop.stop_order",
        lazy="selectin",
    )
    buses = db.relationship("Bus", back_populates="route", lazy="selectin")

    def to_dict(self, include_stops: bool = True, include_buses: bool = False) -> dict:
        data = {
            "id": self.id,
            "route_number": self.route_number,
            "route_name": self.route_name,
            "start_location": self.start_location,
            "destination": self.destination,
            "schedule_summary": self.schedule_summary or "Every 5–10 min during peak hours",
            "is_active": self.is_active,
            "stop_count": len(self.stops),
            "bus_count": len(self.buses),
            "created_at": iso_utc(self.created_at),
        }
        if include_stops:
            data["stops"] = [s.to_dict() for s in self.stops]
        if include_buses:
            data["buses"] = [b.to_dict(include_route=False) for b in self.buses]
        return data


class RouteStop(db.Model):
    __tablename__ = "route_stops"

    id = db.Column(db.Integer, primary_key=True)
    route_id = db.Column(
        db.Integer, db.ForeignKey("routes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stop_name = db.Column(db.String(120), nullable=False)
    stop_order = db.Column(db.Integer, nullable=False, default=1)
    estimated_time = db.Column(db.String(40), nullable=False, default="0 min")

    route = db.relationship("Route", back_populates="stops")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "route_id": self.route_id,
            "stop_name": self.stop_name,
            "stop_order": self.stop_order,
            "estimated_time": self.estimated_time,
        }
