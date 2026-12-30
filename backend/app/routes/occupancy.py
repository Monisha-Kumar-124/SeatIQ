import random
from flask import Blueprint, jsonify, request
from app.auth.decorators import admin_required, auth_required
from app.extensions import db
from app.models import Bus, Occupancy
from app.schemas.validators import validate_positive_int
from app.services.occupancy_service import record_occupancy

occupancy_bp = Blueprint("occupancy", __name__, url_prefix="/api/occupancy")


@occupancy_bp.get("")
@auth_required
def list_latest_occupancy():
    buses = Bus.query.order_by(Bus.estimated_arrival_minutes.asc()).all()
    items = []
    for bus in buses:
        latest = bus.get_latest_occupancy()
        if latest:
            entry = latest.to_dict()
            entry["bus_number"] = bus.bus_number
            entry["bus_name"] = bus.bus_name
            entry["route_id"] = bus.route_id
            entry["route_number"] = bus.route.route_number if bus.route else None
            entry["estimated_arrival_minutes"] = bus.estimated_arrival_minutes
            items.append(entry)
    return jsonify({"occupancies": items, "total": len(items)})


@occupancy_bp.get("/<int:bus_id>")
@auth_required
def get_bus_occupancy(bus_id: int):
    bus = db.session.get(Bus, bus_id)
    if not bus:
        return jsonify({"error": "Bus not found."}), 404
    latest = bus.get_latest_occupancy()
    return jsonify(
        {
            "bus": bus.to_dict(include_route=True, include_occupancy=False, include_camera=True),
            "occupancy": latest.to_dict() if latest else None,
        }
    )


@occupancy_bp.post("/update")
@admin_required
def update_occupancy():
    data = request.get_json(silent=True) or {}
    bus_id = data.get("bus_id")
    if not bus_id:
        return jsonify({"error": "bus_id is required."}), 400
    bus = db.session.get(Bus, int(bus_id))
    if not bus:
        return jsonify({"error": "Bus not found."}), 404

    count, err = validate_positive_int(data.get("passenger_count"), "passenger_count", 0, 300)
    if err:
        return jsonify({"error": err}), 400

    mode = (data.get("detection_mode") or "DEMO").upper()
    if mode not in ("AI", "DEMO"):
        return jsonify({"error": "detection_mode must be 'AI' or 'DEMO'."}), 400

    confidence = data.get("confidence")
    if confidence is not None:
        confidence = max(0.0, min(1.0, float(confidence)))

    record = record_occupancy(bus=bus, passenger_count=count, detection_mode=mode, confidence=confidence)
    return jsonify({"occupancy": record.to_dict(), "message": "Occupancy updated."}), 201


@occupancy_bp.get("/history/<int:bus_id>")
@auth_required
def get_occupancy_history(bus_id: int):
    bus = db.session.get(Bus, bus_id)
    if not bus:
        return jsonify({"error": "Bus not found."}), 404
    limit = min(200, max(1, request.args.get("limit", 48, type=int)))
    records = (
        Occupancy.query.filter_by(bus_id=bus_id)
        .order_by(Occupancy.recorded_at.desc())
        .limit(limit)
        .all()
    )
    records.reverse()
    return jsonify({"bus_id": bus_id, "history": [r.to_dict() for r in records]})


@occupancy_bp.post("/demo-tick")
@admin_required
def demo_tick():
    """Simulate a fresh live DEMO-mode reading across active buses."""
    buses = Bus.query.filter_by(status="ACTIVE").all()
    updated = []
    rng = random.Random()
    for bus in buses:
        latest = bus.get_latest_occupancy()
        base = latest.passenger_count if latest else int(bus.capacity * 0.5)
        delta = rng.randint(-4, 5)
        new_count = max(2, min(int(bus.capacity * 1.2), base + delta))
        rec = record_occupancy(
            bus=bus,
            passenger_count=new_count,
            detection_mode="DEMO",
            confidence=round(rng.uniform(0.84, 0.96), 3),
        )
        updated.append({"bus_number": bus.bus_number, "occupancy": rec.to_dict()})
    return jsonify({"message": f"Updated {len(updated)} buses with simulated DEMO readings.", "updated": updated})
