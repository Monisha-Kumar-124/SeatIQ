from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional, Tuple


@dataclass
class AIConfig:
    model_path: str = str(
        Path(__file__).resolve().parent / "weights" / "yolov8n.pt"
    )
    confidence_threshold: float = 0.35
    frame_interval_seconds: float = 1.0
    smoothing_window: int = 5
    roi_polygon: Optional[List[Tuple[int, int]]] = None
    person_class_id: int = 0
    enable_hog_fallback: bool = True
    max_processed_frames: int = 60
