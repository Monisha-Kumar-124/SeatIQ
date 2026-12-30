from app.extensions import db, iso_utc, utcnow


class Bus(db.Model):
    __tablename__ = "buses"

    id = db.Column(db.Integer, primary_key=True)
    bus_number = db.Column(db.String(30), unique=True, nullable=False, index=True)
    bus_name = db.Column(db.String(120), nullable=False)
    registration_number = db.Column(db.String(40), unique=True, nullable=False)
    capacity = db.Column(db.Integer, nullable=False, default=50)
    route_id = db.Column(
        db.Integer, db.ForeignKey("routes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    driver_name = db.Column(db.String(100), nullable=True)
    driver_contact = db.Column(db.String(40), nullable=True)
    estimated_arrival_minutes = db.Column(db.Integer, nullable=False, default=5)
    status = db.Column(db.String(20), nullable=False, default="ACTIVE", index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    route = db.relationship("Route", back_populates="buses", lazy="joined")
    occupancies = db.relationship(
        "Occupancy",
        back_populates="bus",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )
    camera = db.relationship(
        "Camera",
        back_populates="bus",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="joined",
    )

    def get_latest_occupancy(self):
        from app.models.occupancy import Occupancy

        return (
            Occupancy.query.filter_by(bus_id=self.id)
            .order_by(Occupancy.recorded_at.desc(), Occupancy.id.desc())
            .first()
        )

    def to_dict(
        self,
        include_route: bool = True,
        include_occupancy: bool = True,
        include_camera: bool = True,
        include_driver_contact: bool = False,
    ) -> dict:
        data = {
            "id": self.id,
            "bus_number": self.bus_number,
            "bus_name": self.bus_name,
            "registration_number": self.registration_number,
            "capacity": self.capacity,
            "route_id": self.route_id,
            "driver_name": self.driver_name,
            "estimated_arrival_minutes": self.estimated_arrival_minutes,
            "status": self.status,
            "created_at": iso_utc(self.created_at),
        }
        if include_driver_contact:
            data["driver_contact"] = self.driver_contact
        if include_route:
            data["route"] = (
                {
                    "id": self.route.id,
                    "route_number": self.route.route_number,
                    "route_name": self.route.route_name,
                    "start_location": self.route.start_location,
                    "destination": self.route.destination,
                }
                if self.route
                else None
            )
        if include_occupancy:
            latest = self.get_latest_occupancy()
            data["latest_occupancy"] = latest.to_dict() if latest else None
        if include_camera:
            data["camera"] = (
                {
                    "id": self.camera.id,
                    "camera_code": self.camera.camera_code,
                    "camera_name": self.camera.camera_name,
                    "connection_status": self.camera.connection_status,
                    "processing_status": self.camera.processing_status,
                    "detection_mode": self.camera.detection_mode,
                    "last_frame_at": iso_utc(self.camera.last_frame_at),
                    "last_error": self.camera.last_error,
                }
                if self.camera
                else None
            )
        return data
