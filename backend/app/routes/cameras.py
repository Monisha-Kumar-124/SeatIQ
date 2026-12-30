from flask import Blueprint, current_app, jsonify, request
from app.auth.decorators import admin_required
from app.extensions import db
from app.models import Bus, Camera
from app.services.camera_manager import camera_manager

cameras_bp = Blueprint("cameras", __name__, url_prefix="/api/cameras")

VALID_SOURCE_TYPES = ("RTSP", "HTTP", "VIDEO_FILE", "WEBCAM", "DEMO")


@cameras_bp.get("")
@admin_required
def list_cameras():
    cameras = Camera.query.order_by(Camera.camera_code.asc()).all()
    return jsonify({"cameras": [c.to_dict() for c in cameras], "total": len(cameras)})


@cameras_bp.post("")
@admin_required
def create_camera():
    data = request.get_json(silent=True) or {}
    camera_code = (data.get("camera_code") or "").strip().upper()
    camera_name = (data.get("camera_name") or "").strip()
    source_type = (data.get("source_type") or "DEMO").upper()
    source_ref = (data.get("source_reference") or "").strip() or None
    detection_mode = (data.get("detection_mode") or ("DEMO" if source_type == "DEMO" else "AI")).upper()

    if not camera_code or not camera_name:
        return jsonify({"error": "camera_code and camera_name are required."}), 400
    if source_type not in VALID_SOURCE_TYPES:
        return jsonify({"error": f"source_type must be one of {VALID_SOURCE_TYPES}."}), 400
    if Camera.query.filter_by(camera_code=camera_code).first():
        return jsonify({"error": f"Camera {camera_code} already exists."}), 409

    bus_id = data.get("bus_id")
    if bus_id:
        bus = db.session.get(Bus, int(bus_id))
        if not bus:
            return jsonify({"error": "Associated bus not found."}), 404
        if Camera.query.filter_by(bus_id=bus.id).first():
            return jsonify({"error": f"Bus {bus.bus_number} already has a camera assigned."}), 409
        bus_id = bus.id
    else:
        bus_id = None

    cam = Camera(
        camera_code=camera_code,
        camera_name=camera_name,
        bus_id=bus_id,
        source_type=source_type,
        source_reference=source_ref,
        connection_status="ONLINE" if source_type == "DEMO" else "OFFLINE",
        processing_status="STOPPED",
        detection_mode=detection_mode,
    )
    db.session.add(cam)
    db.session.commit()
    return jsonify({"camera": cam.to_dict(), "message": "Camera created."}), 201


@cameras_bp.put("/<int:cam_id>")
@admin_required
def update_camera(cam_id: int):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found."}), 404
    data = request.get_json(silent=True) or {}
    if "camera_name" in data:
        cam.camera_name = (data.get("camera_name") or "").strip() or cam.camera_name
    if "source_type" in data:
        st = (data.get("source_type") or "").upper()
        if st not in VALID_SOURCE_TYPES:
            return jsonify({"error": "Invalid source_type."}), 400
        cam.source_type = st
    if "source_reference" in data and data.get("source_reference") is not None:
        # Only overwrite when non-empty so admins don't accidentally wipe saved credentials
        ref = str(data.get("source_reference")).strip()
        if ref and "***:***" not in ref:
            cam.source_reference = ref
    if "detection_mode" in data and data["detection_mode"] in ("AI", "DEMO"):
        cam.detection_mode = data["detection_mode"]
    if "bus_id" in data:
        rid = data.get("bus_id")
        if rid in (None, ""):
            cam.bus_id = None
        else:
            existing = Camera.query.filter_by(bus_id=int(rid)).first()
            if existing and existing.id != cam.id:
                return jsonify({"error": "Another camera is already assigned to that bus."}), 409
            cam.bus_id = int(rid)
    db.session.commit()
    return jsonify({"camera": cam.to_dict(), "message": "Camera configuration updated."})


@cameras_bp.delete("/<int:cam_id>")
@admin_required
def delete_camera(cam_id: int):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found."}), 404
    camera_manager.stop_camera(cam)
    db.session.delete(cam)
    db.session.commit()
    return jsonify({"message": f"Camera {cam.camera_code} deleted."})


@cameras_bp.post("/<int:cam_id>/start")
@admin_required
def start_camera(cam_id: int):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found."}), 404
    result = camera_manager.start_camera(current_app._get_current_object(), cam)
    return jsonify(result)


@cameras_bp.post("/<int:cam_id>/stop")
@admin_required
def stop_camera(cam_id: int):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found."}), 404
    result = camera_manager.stop_camera(cam)
    return jsonify(result)


@cameras_bp.post("/<int:cam_id>/restart")
@admin_required
def restart_camera(cam_id: int):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found."}), 404
    result = camera_manager.restart_camera(current_app._get_current_object(), cam)
    return jsonify(result)


@cameras_bp.post("/<int:cam_id>/test")
@admin_required
def test_camera(cam_id: int):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found."}), 404
    result = camera_manager.test_connection(cam)
    return jsonify(result)


@cameras_bp.get("/<int:cam_id>/status")
@admin_required
def camera_status(cam_id: int):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found."}), 404
    return jsonify({"camera": cam.to_dict()})
