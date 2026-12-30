from flask import Blueprint, Response, jsonify, request
from sqlalchemy import text
from app.auth.decorators import admin_required
from app.extensions import db, utcnow
from app.models import Bus, Camera, Occupancy, Route, SystemConfig, User
from app.schemas.validators import validate_thresholds
from app.services.analytics_service import compute_analytics, export_analytics_csv

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/dashboard")
@admin_required
def dashboard():
    buses = Bus.query.all()
    routes_count = Route.query.count()
    students_count = User.query.filter_by(role="STUDENT").count()
    cameras = Camera.query.all()
    cfg = SystemConfig.get_current()

    active_buses = sum(1 for b in buses if b.status == "ACTIVE")
    green_count = 0
    yellow_count = 0
    red_count = 0
    total_passengers = 0
    total_capacity = 0
    bus_rows = []
    modes_seen = set()

    for b in buses:
        latest = b.get_latest_occupancy()
        total_capacity += b.capacity
        if latest:
            total_passengers += latest.passenger_count
            modes_seen.add(latest.detection_mode)
            if latest.crowd_status == "GREEN":
                green_count += 1
            elif latest.crowd_status == "YELLOW":
                yellow_count += 1
            elif latest.crowd_status == "RED":
                red_count += 1
        bus_rows.append(
            b.to_dict(
                include_route=True,
                include_occupancy=True,
                include_camera=True,
                include_driver_contact=True,
            )
        )

    offline_cameras = sum(1 for c in cameras if c.connection_status != "ONLINE")

    return jsonify(
        {
            "summary": {
                "total_buses": len(buses),
                "active_buses": active_buses,
                "total_routes": routes_count,
                "total_students": students_count,
                "buses_green": green_count,
                "buses_yellow": yellow_count,
                "buses_red": red_count,
                "offline_cameras": offline_cameras,
                "total_cameras": len(cameras),
                "total_passengers": total_passengers,
                "total_capacity": total_capacity,
                "fleet_occupancy_pct": round((total_passengers / total_capacity) * 100.0, 1)
                if total_capacity
                else 0.0,
                "system_mode": cfg.default_mode,
                "active_data_modes": sorted(modes_seen) if modes_seen else ["DEMO"],
            },
            "thresholds": cfg.to_dict(),
            "buses": bus_rows,
        }
    )


@admin_bp.get("/analytics")
@admin_required
def analytics():
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    route_id = request.args.get("route_id", type=int)
    mode = request.args.get("mode")
    return jsonify(
        compute_analytics(
            start_date=start_date,
            end_date=end_date,
            route_id=route_id,
            mode=mode,
        )
    )


@admin_bp.get("/analytics/export")
@admin_required
def export_analytics():
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    route_id = request.args.get("route_id", type=int)
    mode = request.args.get("mode")
    csv_data = export_analytics_csv(
        start_date=start_date,
        end_date=end_date,
        route_id=route_id,
        mode=mode,
    )
    filename = f"seatiq_occupancy_report_{utcnow().strftime('%Y%m%d')}.csv"
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@admin_bp.get("/students")
@admin_required
def list_students():
    search = (request.args.get("search") or "").strip().lower()
    query = User.query.filter_by(role="STUDENT").order_by(User.created_at.desc())
    students = query.all()
    result = []
    for s in students:
        if search:
            hay = " ".join(
                [s.name or "", s.email or "", s.student_id or "", s.department or ""]
            ).lower()
            if search not in hay:
                continue
        result.append(s.to_dict())
    return jsonify({"students": result, "total": len(result)})


@admin_bp.put("/students/<int:student_id>")
@admin_required
def update_student(student_id: int):
    student = User.query.filter_by(id=student_id, role="STUDENT").first()
    if not student:
        return jsonify({"error": "Student not found."}), 404
    data = request.get_json(silent=True) or {}
    if "is_active" in data:
        student.is_active = bool(data["is_active"])
    if "department" in data:
        student.department = (data.get("department") or "").strip() or None
    if "year" in data:
        student.year = (data.get("year") or "").strip() or None
    db.session.commit()
    return jsonify({"student": student.to_dict(), "message": "Student updated."})


@admin_bp.delete("/students/<int:student_id>")
@admin_required
def delete_student(student_id: int):
    student = User.query.filter_by(id=student_id, role="STUDENT").first()
    if not student:
        return jsonify({"error": "Student not found."}), 404
    db.session.delete(student)
    db.session.commit()
    return jsonify({"message": "Student account removed."})


@admin_bp.get("/settings")
@admin_required
def get_settings():
    return jsonify({"settings": SystemConfig.get_current().to_dict()})


@admin_bp.put("/settings")
@admin_required
def update_settings():
    cfg = SystemConfig.get_current()
    data = request.get_json(silent=True) or {}

    if "green_max_pct" in data or "yellow_max_pct" in data:
        parsed, err = validate_thresholds(
            data.get("green_max_pct", cfg.green_max_pct),
            data.get("yellow_max_pct", cfg.yellow_max_pct),
        )
        if err:
            return jsonify({"error": err}), 400
        cfg.green_max_pct, cfg.yellow_max_pct = parsed

    if "default_mode" in data:
        mode = str(data["default_mode"]).upper()
        if mode not in ("DEMO", "AI"):
            return jsonify({"error": "default_mode must be 'DEMO' or 'AI'."}), 400
        cfg.default_mode = mode

    if "confidence_threshold" in data:
        ct = float(data["confidence_threshold"])
        if not (0.05 <= ct <= 0.99):
            return jsonify({"error": "confidence_threshold must be between 0.05 and 0.99."}), 400
        cfg.confidence_threshold = round(ct, 2)

    if "smoothing_window" in data:
        sw = int(data["smoothing_window"])
        if not (1 <= sw <= 30):
            return jsonify({"error": "smoothing_window must be between 1 and 30."}), 400
        cfg.smoothing_window = sw

    if "frame_interval_seconds" in data:
        fi = float(data["frame_interval_seconds"])
        if not (0.2 <= fi <= 30.0):
            return jsonify({"error": "frame_interval_seconds must be between 0.2 and 30."}), 400
        cfg.frame_interval_seconds = round(fi, 1)

    if "stale_after_minutes" in data:
        sm = int(data["stale_after_minutes"])
        if not (1 <= sm <= 240):
            return jsonify({"error": "stale_after_minutes must be between 1 and 240."}), 400
        cfg.stale_after_minutes = sm

    db.session.commit()
    return jsonify({"settings": cfg.to_dict(), "message": "System settings updated."})


@admin_bp.get("/health")
@admin_required
def system_health():
    db_ok = True
    try:
        db.session.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    cfg = SystemConfig.get_current()
    cameras = Camera.query.all()
    online = sum(1 for c in cameras if c.connection_status == "ONLINE")
    return jsonify(
        {
            "status": "healthy" if db_ok else "degraded",
            "database": "connected" if db_ok else "error",
            "system_mode": cfg.default_mode,
            "cameras_online": online,
            "cameras_total": len(cameras),
            "occupancy_records": Occupancy.query.count(),
            "checked_at": utcnow().isoformat() + "Z",
        }
    )
