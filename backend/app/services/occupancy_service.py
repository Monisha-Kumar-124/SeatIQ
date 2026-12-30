"""Occupancy recording and automated in-app notification service."""

from app.extensions import db, utcnow
from app.models import Bus, Notification, Occupancy, SystemConfig
from ai_engine.occupancy import calculate_occupancy


def record_occupancy(
    bus: Bus,
    passenger_count: int,
    detection_mode: str = "DEMO",
    confidence: float | None = None,
    recorded_at=None,
) -> Occupancy:
    cfg = SystemConfig.get_current()
    mode = detection_mode.upper() if detection_mode else cfg.default_mode
    if mode not in ("AI", "DEMO"):
        mode = "DEMO"

    prev = bus.get_latest_occupancy()
    calc = calculate_occupancy(
        passenger_count=passenger_count,
        capacity=bus.capacity,
        green_max=cfg.green_max_pct,
        yellow_max=cfg.yellow_max_pct,
    )

    record = Occupancy(
        bus_id=bus.id,
        passenger_count=calc["passenger_count"],
        capacity=calc["capacity"],
        occupancy_percentage=calc["occupancy_percentage"],
        crowd_status=calc["crowd_status"],
        detection_mode=mode,
        confidence=confidence,
        recorded_at=recorded_at or utcnow(),
    )
    db.session.add(record)

    # Trigger in-app notifications on meaningful crowd transitions
    if prev and prev.crowd_status != calc["crowd_status"]:
        if calc["crowd_status"] == "RED":
            db.session.add(
                Notification(
                    role_target="STUDENT",
                    bus_id=bus.id,
                    title=f"Bus {bus.bus_number} Is Now Fully Crowded",
                    message=(
                        f"Bus {bus.bus_number} ({bus.bus_name}) reached "
                        f"{calc['occupancy_percentage']}% occupancy ({mode} mode). "
                        f"Consider waiting for a less crowded bus on this route."
                    ),
                    category="CROWDED",
                    severity="danger",
                )
            )
        elif calc["crowd_status"] == "GREEN" and prev.crowd_status in ("YELLOW", "RED"):
            db.session.add(
                Notification(
                    role_target="STUDENT",
                    bus_id=bus.id,
                    title=f"Seats Now Available on Bus {bus.bus_number}",
                    message=(
                        f"Bus {bus.bus_number} ({bus.bus_name}) now has "
                        f"{calc['available_seats']} estimated seats available ({mode} mode)."
                    ),
                    category="SEATS_AVAILABLE",
                    severity="success",
                )
            )

    db.session.commit()
    return record
