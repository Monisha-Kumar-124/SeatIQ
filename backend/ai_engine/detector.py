"""YOLO / OpenCV HOG person detection wrapper for SeatIQ.

Privacy guarantee: detects generic human bounding boxes only (COCO class 0).
No facial recognition, biometric templates, or personal tracking are performed.
"""

from pathlib import Path
from typing import Dict, List, Optional
import cv2
import numpy as np
from ai_engine.config import AIConfig


YOLO_SETUP_INSTRUCTIONS = (
    "Install dependencies with `pip install ultralytics opencv-python-headless` "
    "and place `yolov8n.pt` in `backend/ai_engine/weights/yolov8n.pt` (or allow "
    "Ultralytics to download it on first run with internet access)."
)

YOLO_LICENSE_NOTE = (
    "Ultralytics YOLOv8 is distributed under the AGPL-3.0 license. "
    "Commercial closed-source deployments should review Ultralytics Enterprise licensing."
)


class PersonDetector:
    """Lazy-loading person detector backed by YOLOv8n with OpenCV HOG fallback."""

    def __init__(self, config: Optional[AIConfig] = None):
        self.config = config or AIConfig()
        self._yolo_model = None
        self._hog = None
        self._backend = "uninitialized"
        self._load_error: Optional[str] = None
        self._initialized = False

    def _initialize(self) -> None:
        if self._initialized:
            return
        self._initialized = True

        model_path = Path(self.config.model_path)
        try:
            from ultralytics import YOLO

            if model_path.exists():
                self._yolo_model = YOLO(str(model_path))
                self._backend = "yolov8n"
                return
            # Try standard model name (downloads only if network allows and cache writable)
            model_path.parent.mkdir(parents=True, exist_ok=True)
            self._yolo_model = YOLO(str(model_path))
            self._backend = "yolov8n"
            return
        except Exception as exc:
            self._load_error = f"YOLOv8 unavailable: {exc}"
            self._yolo_model = None

        if self.config.enable_hog_fallback:
            try:
                hog = cv2.HOGDescriptor()
                hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
                self._hog = hog
                self._backend = "opencv-hog"
                return
            except Exception as exc:
                self._load_error = f"{self._load_error}; HOG fallback failed: {exc}"

        self._backend = "unavailable"

    def get_status(self) -> Dict:
        model_exists = Path(self.config.model_path).exists()
        try:
            import ultralytics  # noqa: F401
            ultralytics_installed = True
        except Exception:
            ultralytics_installed = False

        hog_available = bool(
            self.config.enable_hog_fallback
            and hasattr(cv2, "HOGDescriptor")
            and hasattr(cv2, "HOGDescriptor_getDefaultPeopleDetector")
        )

        if self._initialized:
            backend = self._backend
            available = backend in ("yolov8n", "opencv-hog")
        else:
            if ultralytics_installed and model_exists:
                backend = "yolov8n"
                available = True
            elif ultralytics_installed:
                backend = "yolov8n (weights auto-download on first run)"
                available = True
            elif hog_available:
                backend = "opencv-hog"
                available = True
            else:
                backend = "unavailable"
                available = False

        return {
            "available": available,
            "backend": backend,
            "model_path": self.config.model_path,
            "weights_present": model_exists,
            "ultralytics_installed": ultralytics_installed,
            "confidence_threshold": self.config.confidence_threshold,
            "load_error": self._load_error,
            "setup_instructions": YOLO_SETUP_INSTRUCTIONS,
            "license_note": YOLO_LICENSE_NOTE,
            "limitations": [
                "Heavy occlusion between seated or standing passengers can reduce counts.",
                "Low-light or night-time CCTV feeds lower detection confidence.",
                "Extreme fish-eye overhead camera distortion may require ROI calibration.",
                "Simultaneous boarding/alighting at doorways causes temporary count spikes.",
                "No claimed accuracy figure is asserted without campus-specific validation.",
            ],
        }

    def detect_people(
        self, frame: np.ndarray, confidence_threshold: Optional[float] = None
    ) -> Dict:
        """Run real person detection on a BGR OpenCV frame."""
        self._initialize()
        conf_thr = (
            float(confidence_threshold)
            if confidence_threshold is not None
            else self.config.confidence_threshold
        )

        detections: List[Dict] = []

        if self._backend == "yolov8n" and self._yolo_model is not None:
            results = self._yolo_model.predict(
                source=frame,
                classes=[self.config.person_class_id],
                conf=conf_thr,
                verbose=False,
            )
            if results:
                boxes = results[0].boxes
                if boxes is not None:
                    for box in boxes:
                        xyxy = box.xyxy[0].tolist()
                        conf = float(box.conf[0].item())
                        detections.append(
                            {
                                "bbox": [round(v, 1) for v in xyxy],
                                "confidence": round(conf, 3),
                                "label": "person",
                            }
                        )
        elif self._backend == "opencv-hog" and self._hog is not None:
            h, w = frame.shape[:2]
            scale_factor = 1.0
            proc_frame = frame
            if w > 960:
                scale_factor = 960.0 / float(w)
                proc_frame = cv2.resize(
                    frame,
                    (960, max(1, int(round(h * scale_factor)))),
                    interpolation=cv2.INTER_AREA,
                )

            rects, weights = self._hog.detectMultiScale(
                proc_frame,
                winStride=(8, 8),
                padding=(8, 8),
                scale=1.05,
            )

            raw_boxes: List[List[int]] = []
            raw_scores: List[float] = []
            inv_scale = 1.0 / scale_factor
            for (x, y, bw, bh), weight in zip(rects, weights):
                w_val = float(np.asarray(weight).reshape(-1)[0])
                conf = float(min(0.99, max(0.1, w_val / 2.5)))
                if conf >= conf_thr:
                    sx = int(round(float(x) * inv_scale))
                    sy = int(round(float(y) * inv_scale))
                    sw = int(round(float(bw) * inv_scale))
                    sh = int(round(float(bh) * inv_scale))
                    raw_boxes.append([sx, sy, sw, sh])
                    raw_scores.append(conf)

            if raw_boxes:
                indices = cv2.dnn.NMSBoxes(raw_boxes, raw_scores, conf_thr, 0.4)
                flat_indices = (
                    np.asarray(indices).reshape(-1).tolist() if len(indices) > 0 else []
                )
                for idx in flat_indices:
                    bx, by, bw, bh = raw_boxes[int(idx)]
                    detections.append(
                        {
                            "bbox": [float(bx), float(by), float(bx + bw), float(by + bh)],
                            "confidence": round(raw_scores[int(idx)], 3),
                            "label": "person",
                        }
                    )
        else:
            raise RuntimeError(
                "No computer vision detector is available. " + YOLO_SETUP_INSTRUCTIONS
            )

        avg_conf = (
            round(sum(d["confidence"] for d in detections) / len(detections), 3)
            if detections
            else None
        )

        return {
            "detections": detections,
            "count": len(detections),
            "confidence": avg_conf,
            "backend": self._backend,
        }
