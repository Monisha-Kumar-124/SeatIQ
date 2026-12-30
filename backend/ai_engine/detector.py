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
            elif self.config.enable_hog_fallback:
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
            rects, weights = self._hog.detectMultiScale(
                frame,
                winStride=(4, 4),
                padding=(8, 8),
                scale=1.05,
            )
            for (x, y, w, h), weight in zip(rects, weights):
                conf = float(min(0.99, max(0.1, weight / 2.5)))
                if conf >= conf_thr:
                    detections.append(
                        {
                            "bbox": [float(x), float(y), float(x + w), float(y + h)],
                            "confidence": round(conf, 3),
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
