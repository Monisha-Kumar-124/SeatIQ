"""Rolling window passenger count stabilization and confidence aggregation."""

from collections import deque
from statistics import median
from typing import Dict, List, Optional


class PassengerCounter:
    """Smooths frame-level person counts to reduce flicker from occlusion or lighting."""

    def __init__(self, window_size: int = 5):
        self.window_size = max(1, int(window_size))
        self._counts: deque[int] = deque(maxlen=self.window_size)
        self._confidences: deque[float] = deque(maxlen=self.window_size)

    def reset(self) -> None:
        self._counts.clear()
        self._confidences.clear()

    def update(self, raw_count: int, frame_confidence: Optional[float] = None) -> Dict:
        safe_count = max(0, int(raw_count))
        self._counts.append(safe_count)
        if frame_confidence is not None:
            self._confidences.append(float(frame_confidence))

        # Blend median (robust against single-frame outliers) with recency-weighted mean
        med = median(self._counts)
        weights = list(range(1, len(self._counts) + 1))
        weighted_avg = sum(c * w for c, w in zip(self._counts, weights)) / sum(weights)
        smoothed = int(round((med + weighted_avg) / 2.0))

        avg_conf = (
            round(sum(self._confidences) / len(self._confidences), 3)
            if self._confidences
            else None
        )

        return {
            "raw_count": safe_count,
            "smoothed_count": smoothed,
            "window_samples": len(self._counts),
            "confidence": avg_conf,
        }

    def get_summary(self, history: List[int]) -> Dict:
        if not history:
            return {"average": 0.0, "peak": 0, "latest": 0}
        return {
            "average": round(sum(history) / len(history), 1),
            "peak": max(history),
            "latest": history[-1],
        }
