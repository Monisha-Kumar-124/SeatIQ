"""Video & single-frame processing pipeline for SeatIQ passenger counting."""

import base64
import math
from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np

from ai_engine.config import AIConfig
from ai_engine.detector import PersonDetector
from ai_engine.occupancy import calculate_occupancy
from ai_engine.passenger_counter import PassengerCounter
from ai_engine.utils import draw_annotated_frame, filter_by_roi


def _simulate_demo_detections(frame: np.ndarray, frame_idx: int, capacity: int) -> Dict:
    """Explicitly labeled simulated detections for DEMO MODE testing only."""
    h, w = frame.shape[:2]
    base = max(4, min(int(capacity * 0.85), int(capacity * (0.42 + 0.16 * math.sin(frame_idx * 0.65)))))
    boxes = []
    cols = max(3, min(8, int(math.ceil(math.sqrt(base * 1.4)))))
    cell_w = (w - 120) / cols
    rows = max(1, int(math.ceil(base / cols)))
    cell_h = (h - 190) / rows
    for i in range(base):
        c = i % cols
        r = i // cols
        x1 = int(60 + c * cell_w + (i % 3) * 4)
        y1 = int(120 + r * cell_h)
        x2 = min(w - 20, x1 + max(28, int(cell_w * 0.52)))
        y2 = min(h - 20, y1 + max(46, int(cell_h * 0.72)))
        boxes.append({"bbox": [x1, y1, x2, y2], "confidence": 0.90, "label": "person"})
    return {
        "detections": boxes,
        "count": len(boxes),
        "confidence": 0.90,
        "backend": "demo-simulator",
    }


class VideoProcessor:
    """Processes CCTV videos or live webcam frames into occupancy estimates."""

    def __init__(self, config: Optional[AIConfig] = None, detector: Optional[PersonDetector] = None):
        self.config = config or AIConfig()
        self.detector = detector or PersonDetector(self.config)

    def get_detector_status(self) -> Dict:
        return self.detector.get_status()

    def process_video(
        self,
        video_path: str,
        capacity: int = 50,
        mode: str = "AI",
        output_video_path: Optional[str] = None,
        preview_image_path: Optional[str] = None,
        green_max: float = 70.0,
        yellow_max: float = 100.0,
        confidence_threshold: Optional[float] = None,
        frame_interval_seconds: Optional[float] = None,
        smoothing_window: Optional[int] = None,
        roi_polygon: Optional[List[Tuple[int, int]]] = None,
    ) -> Dict:
        mode = mode.upper()
        if mode not in ("AI", "DEMO"):
            raise ValueError("mode must be 'AI' or 'DEMO'")

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise RuntimeError(f"Unable to open video file: {video_path}")

        fps = cap.get(cv2.CAP_PROP_FPS) or 15.0
        if fps <= 0 or math.isnan(fps):
            fps = 15.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 640)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 360)

        interval_sec = (
            frame_interval_seconds
            if frame_interval_seconds is not None
            else self.config.frame_interval_seconds
        )
        sample_step = max(1, int(round(fps * max(0.2, interval_sec))))

        writer = None
        if output_video_path:
            # Output annotated frames at readable cadence (2–5 fps depending on sampling)
            out_fps = max(2.0, min(8.0, fps / sample_step))
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            writer = cv2.VideoWriter(output_video_path, fourcc, out_fps, (width, height))

        counter = PassengerCounter(window_size=smoothing_window or self.config.smoothing_window)
        frame_metrics: List[Dict] = []
        smoothed_history: List[int] = []
        confidences: List[float] = []
        best_preview_frame = None
        best_preview_count = -1
        last_backend = "demo-simulator" if mode == "DEMO" else "yolov8n"

        frame_idx = 0
        sampled_idx = 0

        try:
            while True:
                ok, frame = cap.read()
                if not ok:
                    break
                if frame_idx % sample_step == 0 and sampled_idx < self.config.max_processed_frames:
                    if mode == "AI":
                        det_result = self.detector.detect_people(frame, confidence_threshold)
                    else:
                        det_result = _simulate_demo_detections(frame, sampled_idx, capacity)

                    last_backend = det_result["backend"]
                    detections = filter_by_roi(det_result["detections"], roi_polygon)
                    raw_count = len(detections)
                    frame_conf = det_result["confidence"]

                    smoothed = counter.update(raw_count, frame_conf)
                    occ = calculate_occupancy(
                        smoothed["smoothed_count"], capacity, green_max, yellow_max
                    )

                    annotated = draw_annotated_frame(
                        frame=frame,
                        detections=detections,
                        occupancy_result=occ,
                        detection_mode=mode,
                        confidence=frame_conf,
                        detector_backend=last_backend,
                        roi_polygon=roi_polygon,
                    )
                    if writer is not None:
                        writer.write(annotated)

                    if raw_count >= best_preview_count:
                        best_preview_count = raw_count
                        best_preview_frame = annotated

                    timestamp_sec = round(frame_idx / fps, 2)
                    smoothed_history.append(occ["passenger_count"])
                    if frame_conf is not None:
                        confidences.append(frame_conf)

                    frame_metrics.append(
                        {
                            "sample": sampled_idx + 1,
                            "frame_index": frame_idx,
                            "timestamp_sec": timestamp_sec,
                            "raw_count": raw_count,
                            "smoothed_count": occ["passenger_count"],
                            "occupancy_percentage": occ["occupancy_percentage"],
                            "crowd_status": occ["crowd_status"],
                            "confidence": frame_conf,
                        }
                    )
                    sampled_idx += 1

                frame_idx += 1
        finally:
            cap.release()
            if writer is not None:
                writer.release()

        if preview_image_path and best_preview_frame is not None:
            cv2.imwrite(preview_image_path, best_preview_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 88])

        summary = counter.get_summary(smoothed_history)
        final_occ = calculate_occupancy(summary["latest"], capacity, green_max, yellow_max)
        avg_conf = round(sum(confidences) / len(confidences), 3) if confidences else None

        return {
            "detection_mode": mode,
            "detector_backend": last_backend,
            "total_frames": total_frames or frame_idx,
            "frames_processed": sampled_idx,
            "fps": round(fps, 2),
            "resolution": {"width": width, "height": height},
            "latest_passenger_count": summary["latest"],
            "average_passenger_count": summary["average"],
            "peak_passenger_count": summary["peak"],
            "capacity": capacity,
            "occupancy_percentage": final_occ["occupancy_percentage"],
            "available_seats": final_occ["available_seats"],
            "standing_passengers": final_occ["standing_passengers"],
            "crowd_status": final_occ["crowd_status"],
            "status_label": final_occ["status_label"],
            "average_confidence": avg_conf,
            "frame_metrics": frame_metrics,
        }

    def process_single_frame(
        self,
        image_bytes: bytes,
        capacity: int = 50,
        mode: str = "AI",
        green_max: float = 70.0,
        yellow_max: float = 100.0,
        confidence_threshold: Optional[float] = None,
    ) -> Dict:
        """Run person detection on a single JPEG/PNG image frame (for webcam testing)."""
        mode = mode.upper()
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Invalid image data provided.")

        if mode == "AI":
            det_result = self.detector.detect_people(frame, confidence_threshold)
        else:
            det_result = _simulate_demo_detections(frame, 1, capacity)

        detections = det_result["detections"]
        occ = calculate_occupancy(len(detections), capacity, green_max, yellow_max)

        annotated = draw_annotated_frame(
            frame=frame,
            detections=detections,
            occupancy_result=occ,
            detection_mode=mode,
            confidence=det_result["confidence"],
            detector_backend=det_result["backend"],
        )
        ok, buf = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
        if not ok:
            raise RuntimeError("Failed to encode annotated frame.")
        b64 = base64.b64encode(buf.tobytes()).decode("ascii")

        return {
            **occ,
            "detection_mode": mode,
            "detector_backend": det_result["backend"],
            "confidence": det_result["confidence"],
            "detections_count": len(detections),
            "annotated_image": f"data:image/jpeg;base64,{b64}",
        }
