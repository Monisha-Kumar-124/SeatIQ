from flask import Blueprint, jsonify, request
from app.auth.decorators import admin_required, auth_required, get_current_user
from app.extensions import db
from app.models import Bus, Camera, Route
from app.schemas.validators import validate_positive_int
from app.services.occupancy_service import record_occupancy
from app.services.recommendation_service import get_recommendations_for_route

buses_bp = Blueprint("buses", __name__, url_prefix="/api/buses")


@buses_bp.get("")
@auth_required
def list_buses():
    user = get_current_user()
    is_admin = user.role == "ADMIN"

    route_id = request.args.get("route_id", type=int)
    status_filter = (request.args.get("crowd_status") or "").strip().upper()
    bus_status = (request.args.get("status") or "").strip().upper()
    search = (request.args.get("search") or "").strip().lower()
    sort_by = (request.args.get("sort_by") or "arrival").strip().lower()

    query = Bus.query
    if route_id:
        query = query.filter_by(route_id=route_id)
    if bus_status in ("ACTIVE", "INACTIVE", "MAINTENANCE"):
        query = query.filter_by(status=bus_status)

    buses = query.all()

    recommended_id = None
    if route_id:
        rec = get_recommendations_for_route(route_id)
        if rec["recommended"]:
            recommended_id = rec["recommended"]["id"]

    results = []
    for bus in buses:
        item = bus.to_dict(
            include_route=True,
            include_occupancy=True,
            include_camera=True,
            include_driver_contact=is_admin,
        )
        item["is_recommended"] = bus.id == recommended_id

        if search:
            haystack = " ".join(
                [
                    bus.bus_number,
                    bus.bus_name,
                    bus.registration_number,
                    bus.route.route_name if bus.route else "",
                    bus.route.route_number if bus.route else "",
                ]
            ).lower()
            if search not in haystack:
                continue

        if status_filter == "OFFLINE":
            if bus.camera and bus.camera.connection_status == "ONLINE":
                continue
        elif status_filter in ("GREEN", "YELLOW", "RED"):
            latest = item.get("latest_occupancy")
            if not latest or latest["crowd_status"] != status_filter:
                continue

        results.append(item)

    if sort_by == "occupancy":
        results.sort(
            key=lambda x: (x.get("latest_occupancy") or {}).get("occupancy_percentage", -1),
            reverse=True,
        )
    elif sort_by == "number":
        results.sort(key=lambda x: x["bus_number"])
    elif sort_by == "capacity":
        results.sort(key=lambda x: x["capacity"], reverse=True)
    else:
        results.sort(key=lambda x: x["estimated_arrival_minutes"])

    return jsonify({"buses": results, "total": len(results)})


@buses_bp.get("/<int:bus_id>")
@auth_required
def get_bus(bus_id: int):
    user = get_current_user()
    bus = db.session.get(Bus, bus_id)
    if not bus:
        return jsonify({"error": "Bus not found."}), 404
    data = bus.to_dict(
        include_route=True,
        include_occupancy=True,
        include_camera=True,
        include_driver_contact=(user.role == "ADMIN"),
    )
    if bus.route:
        data["route"]["stops"] = [s.to_dict() for s in bus.route.stops]
    return jsonify({"bus": data})


@buses_bp.post("")
@admin_required
def create_bus():
    data = request.get_json(silent=True) or {}
    bus_number = (data.get("bus_number") or "").strip().upper()
    bus_name = (data.get("bus_name") or "").strip()
    reg_number = (data.get("registration_number") or "").strip().upper()

    if not bus_number or not bus_name or not reg_number:
        return jsonify({"error": "bus_number, bus_name, and registration_number are required."}), 400
    if Bus.query.filter_by(bus_number=bus_number).first():
        return jsonify({"error": f"Bus {bus_number} already exists."}), 409
    if Bus.query.filter_by(registration_number=reg_number).first():
        return jsonify({"error": f"Registration number {reg_number} already exists."}), 409

    cap, err = validate_positive_int(data.get("capacity", 50), "capacity", 1, 200)
    if err:
        return jsonify({"error": err}), 400
    eta, err = validate_positive_int(data.get("estimated_arrival_minutes", 5), "estimated_arrival_minutes", 0, 180)
    if err:
        return jsonify({"error": err}), 400

    route_id = data.get("route_id")
    if route_id:
        if not db.session.get(Route, int(route_id)):
            return jsonify({"error": "Assigned route does not exist."}), 404
        route_id = int(route_id)
    else:
        route_id = None

    status = (data.get("status") or "ACTIVE").upper()
    if status not in ("ACTIVE", "INACTIVE", "MAINTENANCE"):
        return jsonify({"error": "Invalid bus status."}), 400

    bus = Bus(
        bus_number=bus_number,
        bus_name=bus_name,
        registration_number=reg_number,
        capacity=cap,
        route_id=route_id,
        driver_name=(data.get("driver_name") or "").strip() or None,
        driver_contact=(data.get("driver_contact") or "").strip() or None,
        estimated_arrival_minutes=eta,
        status=status,
    )
    db.session.add(bus)
    db.session.flush()

    # Optional initial camera entry
    if data.get("camera_source_reference") or data.get("create_camera", True):
        source_type = (data.get("camera_source_type") or "DEMO").upper()
        source_ref = (data.get("camera_source_reference") or f"demo://bus-{bus_number.lower()}").strip()
        cam = Camera(
            camera_code=f"CAM-{bus_number}",
            camera_name=f"Overhead Cabin Cam - Bus {bus_number}",
            bus_id=bus.id,
            source_type=source_type,
            source_reference=source_ref,
            connection_status="ONLINE" if source_type == "DEMO" else "OFFLINE",
            processing_status="STOPPED",
            detection_mode="DEMO" if source_type == "DEMO" else "AI",
        )
        db.session.add(cam)

    db.session.commit()

    # Optional initial occupancy
    if "initial_passenger_count" in data:
        record_occupancy(bus, int(data["initial_passenger_count"]), detection_mode="DEMO")

    return jsonify({"bus": bus.to_dict(include_driver_contact=True), "message": "Bus created successfully."}), 201


@buses_bp.put("/<int:bus_id>")
@admin_required
def update_bus(bus_id: int):
    bus = db.session.get(Bus, bus_id)
    if not bus:
        return jsonify({"error": "Bus not found."}), 404

    data = request.get_json(silent=True) or {}
    if "bus_number" in data:
        bn = (data.get("bus_number") or "").strip().upper()
        if not bn:
            return jsonify({"error": "bus_number cannot be empty."}), 400
        if bn != bus.bus_number and Bus.query.filter_by(bus_number=bn).first():
            return jsonify({"error": f"Bus {bn} already exists."}), 409
        bus.bus_number = bn
    if "bus_name" in data:
        name = (data.get("bus_name") or "").strip()
        if not name:
            return jsonify({"error": "bus_name cannot be empty."}), 400
        bus.bus_name = name
    if "registration_number" in data:
        reg = (data.get("registration_number") or "").strip().upper()
        if reg != bus.registration_number and Bus.query.filter_by(registration_number=reg).first():
            return jsonify({"error": f"Registration number {reg} already exists."}), 409
        bus.registration_number = reg
    if "capacity" in data:
        cap, err = validate_positive_int(data.get("capacity"), "capacity", 1, 200)
        if err:
            return jsonify({"error": err}), 400
        bus.capacity = cap
    if "estimated_arrival_minutes" in data:
        eta, err = validate_positive_int(data.get("estimated_arrival_minutes"), "estimated_arrival_minutes", 0, 180)
        if err:
            return jsonify({"error": err}), 400
        bus.estimated_arrival_minutes = eta
    if "route_id" in data:
        rid = data.get("route_id")
        if rid in (None, ""):
            bus.route_id = None
        else:
            if not db.session.get(Route, int(rid)):
                return jsonify({"error": "Route not found."}), 404
            bus.route_id = int(rid)
    if "driver_name" in data:
        bus.driver_name = (data.get("driver_name") or "").strip() or None
    if "driver_contact" in data:
        bus.driver_contact = (data.get("driver_contact") or "").strip() or None
    if "status" in data:
        st = (data.get("status") or "").upper()
        if st not in ("ACTIVE", "INACTIVE", "MAINTENANCE"):
            return jsonify({"error": "Invalid status."}), 400
        bus.status = st

    db.session.commit()
    return jsonify({"bus": bus.to_dict(include_driver_contact=True), "message": "Bus updated successfully."})


@buses_bp.delete("/<int:bus_id>")
@admin_required
def delete_bus(bus_id: int):
    bus = db.session.get(Bus, bus_id)
    if not bus:
        return jsonify({"error": "Bus not found."}), 404
    db.session.delete(bus)
    db.session.commit()
    return jsonify({"message": f"Bus {bus.bus_number} deleted successfully."})
