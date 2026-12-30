from werkzeug.security import check_password_hash, generate_password_hash
from app.extensions import db, iso_utc, utcnow


DEFAULT_NOTIFICATION_PREFS = {
    "approaching_bus": True,
    "seats_available": True,
    "crowded_alerts": True,
    "stale_data_alerts": True,
    "camera_offline_alerts": True,
}


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="STUDENT", index=True)
    student_id = db.Column(db.String(50), unique=True, nullable=True, index=True)
    department = db.Column(db.String(100), nullable=True)
    year = db.Column(db.String(30), nullable=True)
    selected_route_id = db.Column(
        db.Integer, db.ForeignKey("routes.id", ondelete="SET NULL"), nullable=True
    )
    notification_preferences = db.Column(
        db.JSON, nullable=False, default=lambda: dict(DEFAULT_NOTIFICATION_PREFS)
    )
    theme_preference = db.Column(db.String(20), nullable=False, default="light")
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    selected_route = db.relationship("Route", foreign_keys=[selected_route_id], lazy="joined")

    def set_password(self, raw_password: str) -> None:
        self.password_hash = generate_password_hash(raw_password)

    def check_password(self, raw_password: str) -> bool:
        return check_password_hash(self.password_hash, raw_password)

    def to_dict(self) -> dict:
        prefs = dict(DEFAULT_NOTIFICATION_PREFS)
        if isinstance(self.notification_preferences, dict):
            prefs.update(self.notification_preferences)
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "student_id": self.student_id,
            "department": self.department,
            "year": self.year,
            "selected_route_id": self.selected_route_id,
            "selected_route": (
                {
                    "id": self.selected_route.id,
                    "route_number": self.selected_route.route_number,
                    "route_name": self.selected_route.route_name,
                }
                if self.selected_route
                else None
            ),
            "notification_preferences": prefs,
            "theme_preference": self.theme_preference,
            "is_active": self.is_active,
            "created_at": iso_utc(self.created_at),
        }
