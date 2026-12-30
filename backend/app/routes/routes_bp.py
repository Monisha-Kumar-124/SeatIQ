from flask import Blueprint, jsonify, request
from app.auth.decorators import admin_required, auth_required
from app.extensions import db
from app.models import Route, RouteStop

routes_bp = Blueprint("routes", __name__, url_prefix="/api/routes")


@routes_bp.get("")
@auth_required
def list_routes():
    include_buses = request.args.get("include_buses", "true").lower() == "true"
    routes = Route.query.order_by(Route.route_number.asc()).all()
    return jsonify(
        {
            "routes": [r.to_dict(include_stops=True, include_buses=include_buses) for r in routes],
            "total": len(routes),
        }
    )


@routes_bp.get("/<int:route_id>")
@auth_required
def get_route(route_id: int):
    route = db.session.get(Route, route_id)
    if not route:
        return jsonify({"error": "Route not found."}), 404
    return jsonify({"route": route.to_dict(include_stops=True, include_buses=True)})


@routes_bp.post("")
@admin_required
def create_route():
    data = request.get_json(silent=True) or {}
    route_number = (data.get("route_number") or "").strip().upper()
    route_name = (data.get("route_name") or "").strip()
    start_location = (data.get("start_location") or "").strip()
    destination = (data.get("destination") or "").strip()

    if not route_number or not route_name or not start_location or not destination:
        return (
            jsonify({"error": "route_number, route_name, start_location, and destination are required."}),
            400,
        )
    if Route.query.filter_by(route_number=route_number).first():
        return jsonify({"error": f"Route {route_number} already exists."}), 409

    route = Route(
        route_number=route_number,
        route_name=route_name,
        start_location=start_location,
        destination=destination,
        schedule_summary=(data.get("schedule_summary") or "").strip() or "Every 5–10 min during peak hours",
        is_active=bool(data.get("is_active", True)),
    )
    db.session.add(route)
    db.session.flush()

    stops = data.get("stops") or []
    for idx, stop in enumerate(stops, start=1):
        stop_name = (stop.get("stop_name") or "").strip()
        if not stop_name:
            continue
        db.session.add(
            RouteStop(
                route_id=route.id,
                stop_name=stop_name,
                stop_order=int(stop.get("stop_order", idx)),
                estimated_time=(stop.get("estimated_time") or f"{(idx - 1) * 5} min").strip(),
            )
        )

    db.session.commit()
    return jsonify({"route": route.to_dict(include_stops=True, include_buses=True), "message": "Route created successfully."}), 201


@routes_bp.put("/<int:route_id>")
@admin_required
def update_route(route_id: int):
    route = db.session.get(Route, route_id)
    if not route:
        return jsonify({"error": "Route not found."}), 404

    data = request.get_json(silent=True) or {}
    if "route_number" in data:
        rn = (data.get("route_number") or "").strip().upper()
        if rn != route.route_number and Route.query.filter_by(route_number=rn).first():
            return jsonify({"error": f"Route {rn} already exists."}), 409
        route.route_number = rn
    if "route_name" in data:
        route.route_name = (data.get("route_name") or "").strip()
    if "start_location" in data:
        route.start_location = (data.get("start_location") or "").strip()
    if "destination" in data:
        route.destination = (data.get("destination") or "").strip()
    if "schedule_summary" in data:
        route.schedule_summary = (data.get("schedule_summary") or "").strip()
    if "is_active" in data:
        route.is_active = bool(data["is_active"])

    if "stops" in data and isinstance(data["stops"], list):
        RouteStop.query.filter_by(route_id=route.id).delete()
        for idx, stop in enumerate(data["stops"], start=1):
            stop_name = (stop.get("stop_name") or "").strip()
            if not stop_name:
                continue
            db.session.add(
                RouteStop(
                    route_id=route.id,
                    stop_name=stop_name,
                    stop_order=int(stop.get("stop_order", idx)),
                    estimated_time=(stop.get("estimated_time") or f"{(idx - 1) * 5} min").strip(),
                )
            )

    db.session.commit()
    return jsonify({"route": route.to_dict(include_stops=True, include_buses=True), "message": "Route updated successfully."})


@routes_bp.delete("/<int:route_id>")
@admin_required
def delete_route(route_id: int):
    route = db.session.get(Route, route_id)
    if not route:
        return jsonify({"error": "Route not found."}), 404
    db.session.delete(route)
    db.session.commit()
    return jsonify({"message": f"Route {route.route_number} deleted successfully."})
