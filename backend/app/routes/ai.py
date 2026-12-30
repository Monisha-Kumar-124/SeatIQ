import base64
import os
import uuid
from pathlib import Path
from flask import Blueprint, current_app, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename

from ai_engine.config import AIConfig
from ai_engine.utils import generate_sample_bus_video
from ai_engine.video_processor import VideoProcessor
from app.auth.decorators import admin_required
from app.extensions import db, utcnow
from app.models import Bus, SystemConfig, VideoProcessingJob
from app.services.occupancy_service import record_occupancy

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")

ALLOWED_EXTENSIONS = {"mp4", "avi", "mov", "mkv", "webm"}


def _get_processor() -> VideoProcessor:
    cfg = SystemConfig.get_current()
    ai_cfg = AIConfig(
        model_path=current_app.config["YOLO_MODEL_PATH"],
        confidence_threshold=cfg.confidence_threshold,
        frame_interval_seconds=cfg.frame_interval_seconds,
        smoothing_window=cfg.smoothing_window,
    )
    if not hasattr(current_app, "_seatiq_video_processor"):
        current_app._seatiq_video_processor = VideoProcessor(ai_cfg)
    else:
        current_app._seatiq_video_processor.config = ai_cfg
    return current_app._seatiq_video_processor


def _upload_dir() -> Path:
    d = Path(current_app.config["UPLOAD_FOLDER"])
    d.mkdir(parents=True, exist_ok=True)
    return d


@ai_bp.get("/status")
@admin_required
def ai_status():
    processor = _get_processor()
    cfg = SystemConfig.get_current()
    recent_jobs = (
        VideoProcessingJob.query.order_by(VideoProcessingJob.created_at.desc())
        .limit(10)
        .all()
    )
    return jsonify(
        {
            "detector": processor.get_detector_status(),
            "system_mode": cfg.default_mode,
            "thresholds": {
                "green_max_pct": cfg.green_max_pct,
                "yellow_max_pct": cfg.yellow_max_pct,
            },
            "recent_jobs": [j.to_dict() for j in recent_jobs],
        }
    )


@ai_bp.post("/upload-video")
@admin_required
def upload_video():
    if "video" not in request.files:
        return jsonify({"error": "No video file field ('video') provided."}), 400
    f = request.files["video"]
    if not f or not f.filename:
        return jsonify({"error": "Empty filename."}), 400

    ext = f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        return jsonify({"error": f"Unsupported file format. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}"}), 400

    orig = secure_filename(f.filename)
    stored_name = f"{uuid.uuid4().hex}_{orig}"
    dest = _upload_dir() / stored_name
    f.save(str(dest))

    bus_id = request.form.get("bus_id", type=int)
    capacity = request.form.get("capacity", 50, type=int)
    if bus_id:
        bus = db.session.get(Bus, bus_id)
        if bus:
            capacity = bus.capacity

    job = VideoProcessingJob(
        filename=stored_name,
        original_filename=orig,
        bus_id=bus_id,
        status="UPLOADED",
        detection_mode=request.form.get("detection_mode", "AI").upper(),
        capacity=max(1, capacity),
    )
    db.session.add(job)
    db.session.commit()

    return jsonify({"job": job.to_dict(), "message": "Video uploaded successfully."}), 201


@ai_bp.post("/sample-video")
@admin_required
def create_sample_video():
    """Generate a synthetic bus-interior MP4 video for quick local testing."""
    data = request.get_json(silent=True) or {}
    bus_id = data.get("bus_id")
    capacity = int(data.get("capacity", 50))
    if bus_id:
        bus = db.session.get(Bus, int(bus_id))
        if bus:
            capacity = bus.capacity

    stored_name = f"sample_{uuid.uuid4().hex[:8]}.mp4"
    dest = _upload_dir() / stored_name
    generate_sample_bus_video(str(dest))

    job = VideoProcessingJob(
        filename=stored_name,
        original_filename="sample_synthetic_bus_cctv.mp4",
        bus_id=int(bus_id) if bus_id else None,
        status="UPLOADED",
        detection_mode=(data.get("detection_mode") or "AI").upper(),
        capacity=max(1, capacity),
    )
    db.session.add(job)
    db.session.commit()
    return jsonify({"job": job.to_dict(), "message": "Sample test video generated."}), 201


@ai_bp.post("/process-video")
@admin_required
def process_video():
    data = request.get_json(silent=True) or {}
    job_id = data.get("job_id")
    if not job_id:
        return jsonify({"error": "job_id is required."}), 400
    job = db.session.get(VideoProcessingJob, int(job_id))
    if not job:
        return jsonify({"error": "Video job not found."}), 404

    src_path = _upload_dir() / job.filename
    if not src_path.exists():
        return jsonify({"error": "Uploaded video file is missing on disk."}), 404

    mode = (data.get("detection_mode") or job.detection_mode or "AI").upper()
    if mode not in ("AI", "DEMO"):
        return jsonify({"error": "detection_mode must be 'AI' or 'DEMO'."}), 400

    bus_id = data.get("bus_id", job.bus_id)
    capacity = int(data.get("capacity", job.capacity or 50))
    update_bus = bool(data.get("update_bus", False))

    if bus_id:
        bus = db.session.get(Bus, int(bus_id))
        if bus:
            job.bus_id = bus.id
            capacity = bus.capacity

    cfg = SystemConfig.get_current()
    conf_thr = float(data.get("confidence_threshold", cfg.confidence_threshold))
    interval_sec = float(data.get("frame_interval_seconds", cfg.frame_interval_seconds))
    smoothing = int(data.get("smoothing_window", cfg.smoothing_window))

    annotated_name = f"annotated_{uuid.uuid4().hex[:8]}.mp4"
    preview_name = f"preview_{uuid.uuid4().hex[:8]}.jpg"
    annotated_path = _upload_dir() / annotated_name
    preview_path = _upload_dir() / preview_name

    job.status = "PROCESSING"
    job.detection_mode = mode
    job.capacity = capacity
    job.error_message = None
    db.session.commit()

    try:
        processor = _get_processor()
        result = processor.process_video(
            video_path=str(src_path),
            capacity=capacity,
            mode=mode,
            output_video_path=str(annotated_path),
            preview_image_path=str(preview_path),
            green_max=cfg.green_max_pct,
            yellow_max=cfg.yellow_max_pct,
            confidence_threshold=conf_thr,
            frame_interval_seconds=interval_sec,
            smoothing_window=smoothing,
        )

        job.status = "COMPLETED"
        job.detector_backend = result["detector_backend"]
        job.frames_processed = result["frames_processed"]
        job.total_frames = result["total_frames"]
        job.latest_passenger_count = result["latest_passenger_count"]
        job.average_passenger_count = result["average_passenger_count"]
        job.peak_passenger_count = result["peak_passenger_count"]
        job.occupancy_percentage = result["occupancy_percentage"]
        job.crowd_status = result["crowd_status"]
        job.average_confidence = result["average_confidence"]
        job.annotated_video_filename = annotated_name if annotated_path.exists() else None
        job.preview_frame_filename = preview_name if preview_path.exists() else None
        job.frame_metrics_json = result["frame_metrics"]
        job.completed_at = utcnow()
        db.session.commit()

        if update_bus and job.bus_id:
            bus = db.session.get(Bus, job.bus_id)
            if bus:
                record_occupancy(
                    bus=bus,
                    passenger_count=result["latest_passenger_count"],
                    detection_mode=mode,
                    confidence=result["average_confidence"],
                )

        return jsonify({"job": job.to_dict(), "summary": result, "message": "Video processing completed."})
    except Exception as exc:
        job.status = "FAILED"
        job.error_message = str(exc)[:480]
        db.session.commit()
        return jsonify({"error": f"Video processing failed: {exc}", "job": job.to_dict()}), 500


@ai_bp.get("/jobs")
@admin_required
def list_jobs():
    jobs = VideoProcessingJob.query.order_by(VideoProcessingJob.created_at.desc()).limit(25).all()
    return jsonify({"jobs": [j.to_dict() for j in jobs]})


@ai_bp.get("/jobs/<int:job_id>")
@admin_required
def get_job(job_id: int):
    job = db.session.get(VideoProcessingJob, job_id)
    if not job:
        return jsonify({"error": "Job not found."}), 404
    return jsonify({"job": job.to_dict()})


@ai_bp.get("/media/<path:filename>")
def get_media(filename: str):
    """Serve processed preview JPEGs and uploaded MP4 files safely from UPLOAD_FOLDER."""
    safe = secure_filename(filename)
    if not safe:
        return jsonify({"error": "Invalid filename."}), 400
    target = _upload_dir() / safe
    if not target.exists():
        return jsonify({"error": "Media file not found."}), 404
    return send_from_directory(str(_upload_dir()), safe)


@ai_bp.post("/analyze-frame")
@admin_required
def analyze_frame():
    """Run person detection on a single base64-encoded JPEG/PNG webcam frame."""
    data = request.get_json(silent=True) or {}
    img_b64 = data.get("image") or ""
    if "," in img_b64:
        img_b64 = img_b64.split(",", 1)[1]
    if not img_b64:
        return jsonify({"error": "Base64 image data is required."}), 400

    try:
        image_bytes = base64.b64decode(img_b64)
    except Exception:
        return jsonify({"error": "Invalid base64 image payload."}), 400

    capacity = max(1, int(data.get("capacity", 50)))
    mode = (data.get("detection_mode") or "AI").upper()
    if mode not in ("AI", "DEMO"):
        mode = "AI"

    cfg = SystemConfig.get_current()
    processor = _get_processor()
    try:
        result = processor.process_single_frame(
            image_bytes=image_bytes,
            capacity=capacity,
            mode=mode,
            green_max=cfg.green_max_pct,
            yellow_max=cfg.yellow_max_pct,
            confidence_threshold=cfg.confidence_threshold,
        )
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": f"Frame analysis failed: {exc}"}), 500
