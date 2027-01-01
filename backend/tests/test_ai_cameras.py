from ai_engine.utils import generate_sample_bus_video
from ai_engine.video_processor import VideoProcessor


def test_camera_credential_masking(client, admin_headers):
    cams = client.get("/api/cameras", headers=admin_headers).get_json()["cameras"]
    rtsp_cam = next(c for c in cams if c["source_type"] == "RTSP")
    assert "demo_secret" not in rtsp_cam["source_reference_masked"]
    assert "***:***" in rtsp_cam["source_reference_masked"]
    assert rtsp_cam["has_credentials"] is True


def test_camera_start_stop_test(client, admin_headers):
    cams = client.get("/api/cameras", headers=admin_headers).get_json()["cameras"]
    demo_cam = next(c for c in cams if c["source_type"] == "DEMO")
    assert client.post(f"/api/cameras/{demo_cam['id']}/stop", headers=admin_headers).status_code == 200
    assert client.post(f"/api/cameras/{demo_cam['id']}/start", headers=admin_headers).status_code == 200
    test_res = client.post(f"/api/cameras/{demo_cam['id']}/test", headers=admin_headers)
    assert test_res.status_code == 200
    assert test_res.get_json()["reachable"] is True


def test_video_processor_on_generated_mp4(tmp_path):
    mp4 = str(tmp_path / "sample.mp4")
    out_mp4 = str(tmp_path / "annotated.mp4")
    preview = str(tmp_path / "preview.jpg")
    generate_sample_bus_video(mp4, width=640, height=360, fps=8, duration_seconds=2)

    vp = VideoProcessor()
    demo_res = vp.process_video(
        video_path=mp4,
        capacity=50,
        mode="DEMO",
        output_video_path=out_mp4,
        preview_image_path=preview,
        frame_interval_seconds=0.5,
    )
    assert demo_res["frames_processed"] >= 2
    assert demo_res["detection_mode"] == "DEMO"
    assert demo_res["detector_backend"] == "demo-simulator"

    ai_res = vp.process_video(
        video_path=mp4,
        capacity=50,
        mode="AI",
        frame_interval_seconds=1.0,
    )
    assert ai_res["frames_processed"] >= 1
    assert ai_res["detection_mode"] == "AI"
    assert ai_res["detector_backend"] in ("yolov8n", "opencv-hog")


def test_ai_sample_video_api_flow(client, admin_headers):
    status_res = client.get("/api/ai/status", headers=admin_headers)
    assert status_res.status_code == 200
    assert "detector" in status_res.get_json()

    sample = client.post("/api/ai/sample-video", headers=admin_headers, json={"detection_mode": "DEMO"})
    assert sample.status_code == 201
    job_id = sample.get_json()["job"]["id"]

    proc = client.post(
        "/api/ai/process-video",
        headers=admin_headers,
        json={"job_id": job_id, "detection_mode": "DEMO", "frame_interval_seconds": 1.0},
    )
    assert proc.status_code == 200
    job = proc.get_json()["job"]
    assert job["status"] == "COMPLETED"
    assert job["preview_frame_url"]


def test_hog_fallback_detector(tmp_path, monkeypatch):
    import builtins
    import cv2
    from ai_engine.detector import PersonDetector

    real_import = builtins.__import__

    def block_ultralytics(name, *args, **kwargs):
        if name == "ultralytics" or name.startswith("ultralytics."):
            raise ImportError("Simulated missing ultralytics for HOG fallback test")
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", block_ultralytics)

    mp4 = str(tmp_path / "hog_sample.mp4")
    generate_sample_bus_video(mp4, width=800, height=450, fps=8, duration_seconds=1)
    cap = cv2.VideoCapture(mp4)
    ok, frame = cap.read()
    cap.release()
    assert ok

    detector = PersonDetector()
    status = detector.get_status()
    assert status["available"] is True
    assert status["backend"] == "opencv-hog"

    result = detector.detect_people(frame)
    assert result["backend"] == "opencv-hog"
    assert isinstance(result["detections"], list)
    assert result["count"] == len(result["detections"])
