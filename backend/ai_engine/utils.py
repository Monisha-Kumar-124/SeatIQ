"""Drawing, ROI filtering, and synthetic sample video utilities for SeatIQ AI engine."""

from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np


STATUS_COLORS_BGR = {
    "GREEN": (74, 163, 22),   # #16A34A
    "YELLOW": (6, 119, 217),  # #D97706
    "RED": (38, 38, 220),     # #DC2626
}


def filter_by_roi(
    detections: List[Dict], roi_polygon: Optional[List[Tuple[int, int]]]
) -> List[Dict]:
    """Keep detections whose bounding-box center lies inside the optional ROI polygon."""
    if not roi_polygon or len(roi_polygon) < 3:
        return detections
    contour = np.array(roi_polygon, dtype=np.int32)
    kept = []
    for det in detections:
        x1, y1, x2, y2 = det["bbox"]
        cx = int((x1 + x2) / 2)
        cy = int((y1 + y2) / 2)
        if cv2.pointPolygonTest(contour, (cx, cy), False) >= 0:
            kept.append(det)
    return kept


def draw_annotated_frame(
    frame: np.ndarray,
    detections: List[Dict],
    occupancy_result: Dict,
    detection_mode: str = "AI",
    confidence: Optional[float] = None,
    detector_backend: str = "yolov8n",
    roi_polygon: Optional[List[Tuple[int, int]]] = None,
) -> np.ndarray:
    """Render anonymous bounding boxes and privacy-safe occupancy HUD on a frame."""
    annotated = frame.copy()
    h, w = annotated.shape[:2]

    if roi_polygon and len(roi_polygon) >= 3:
        pts = np.array(roi_polygon, dtype=np.int32)
        cv2.polylines(annotated, [pts], isClosed=True, color=(136, 148, 13), thickness=2)

    status = occupancy_result.get("crowd_status", "GREEN")
    accent = STATUS_COLORS_BGR.get(status, (136, 148, 13))

    for idx, det in enumerate(detections, start=1):
        x1, y1, x2, y2 = [int(v) for v in det["bbox"]]
        conf = det.get("confidence", 0.0)
        # Anonymous silhouette label only - NO face ID or tracking
        cv2.rectangle(annotated, (x1, y1), (x2, y2), accent, 2)
        label = f"P{idx} {int(conf * 100)}%"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
        label_y = max(y1 - 6, th + 6)
        cv2.rectangle(annotated, (x1, label_y - th - 4), (x1 + tw + 8, label_y + 2), accent, -1)
        cv2.putText(
            annotated,
            label,
            (x1 + 4, label_y - 2),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.45,
            (255, 255, 255),
            1,
            cv2.LINE_AA,
        )

    # Top-left HUD card
    overlay = annotated.copy()
    box_w = min(w - 20, 410)
    cv2.rectangle(overlay, (10, 10), (10 + box_w, 92), (15, 23, 42), -1)
    cv2.addWeighted(overlay, 0.78, annotated, 0.22, 0, annotated)

    mode_tag = f"{detection_mode} MODE ({detector_backend})"
    count = occupancy_result.get("passenger_count", 0)
    cap = occupancy_result.get("capacity", 50)
    pct = occupancy_result.get("occupancy_percentage", 0.0)
    conf_text = f"Conf: {int(confidence * 100)}%" if confidence is not None else "Conf: N/A"

    cv2.putText(
        annotated,
        f"SeatIQ  |  {mode_tag}",
        (22, 34),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.54,
        (226, 232, 240),
        1,
        cv2.LINE_AA,
    )
    cv2.putText(
        annotated,
        f"Count: {count}/{cap} ({pct:.1f}%)  |  {status}  |  {conf_text}",
        (22, 60),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.48,
        (255, 255, 255),
        1,
        cv2.LINE_AA,
    )
    cv2.putText(
        annotated,
        "Privacy: Anonymous person counting only (no face recognition)",
        (22, 81),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.38,
        (148, 163, 184),
        1,
        cv2.LINE_AA,
    )

    return annotated


def generate_sample_bus_video(
    output_path: str,
    width: int = 800,
    height: int = 450,
    fps: int = 10,
    duration_seconds: int = 6,
) -> str:
    """Create a synthetic bus-interior CCTV test video for local demo testing.

    Note: Used strictly as a test input fixture when real CCTV MP4 footage is
    unavailable. Actual AI detection runs unmodified on whatever video is supplied.
    """
    total_frames = fps * duration_seconds
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(output_path, fourcc, fps, (width, height))

    if not writer.isOpened():
        raise RuntimeError(f"Failed to create sample video writer at {output_path}")

    # Seat row anchors along left and right of bus aisle
    left_seats = [(145, 215), (185, 260), (225, 315), (125, 330)]
    right_seats = [(655, 215), (615, 260), (575, 315), (675, 330)]
    seated_positions = left_seats + right_seats

    for f_idx in range(total_frames):
        frame = np.full((height, width, 3), (236, 241, 246), dtype=np.uint8)

        # Bus ceiling & floor perspective
        cv2.rectangle(frame, (0, 0), (width, 75), (205, 216, 228), -1)
        aisle_pts = np.array(
            [(290, 125), (510, 125), (620, height), (180, height)], dtype=np.int32
        )
        cv2.fillPoly(frame, [aisle_pts], (148, 163, 178))

        # Back window
        cv2.rectangle(frame, (280, 95), (520, 175), (186, 214, 232), -1)
        cv2.rectangle(frame, (280, 95), (520, 175), (100, 116, 139), 2)

        # Side windows
        for side_pts in [
            [(20, 85), (230, 105), (230, 210), (20, 220)],
            [(780, 85), (570, 105), (570, 210), (780, 220)],
        ]:
            cv2.fillPoly(frame, [np.array(side_pts, dtype=np.int32)], (196, 222, 238))

        # Handrails
        cv2.line(frame, (275, 65), (185, 20), (140, 160, 175), 4)
        cv2.line(frame, (525, 65), (615, 20), (140, 160, 175), 4)

        # Seat backs
        for sx, sy in seated_positions:
            cv2.rectangle(frame, (sx - 34, sy - 20), (sx + 34, sy + 52), (71, 85, 105), -1)
            cv2.rectangle(frame, (sx - 34, sy - 20), (sx + 34, sy + 52), (51, 65, 85), 2)

        # Draw seated passenger silhouettes (gradually boarding)
        active_seated = min(len(seated_positions), 5 + (f_idx // 15))
        for i in range(active_seated):
            sx, sy = seated_positions[i]
            # Shoulders & torso
            cv2.ellipse(frame, (sx, sy + 6), (24, 22), 0, 0, 360, (30, 41, 59), -1)
            # Head (generic silhouette - no facial features)
            cv2.circle(frame, (sx, sy - 26), 13, (45, 55, 72), -1)

        # Draw walking passengers along the aisle
        walkers = [
            (370, 190 + int((f_idx / max(1, total_frames)) * 180)),
            (435, 340 - int((f_idx / max(1, total_frames)) * 120)),
        ]
        for wx, wy in walkers:
            # Legs
            cv2.rectangle(frame, (wx - 10, wy + 25), (wx - 2, wy + 72), (30, 41, 59), -1)
            cv2.rectangle(frame, (wx + 2, wy + 25), (wx + 10, wy + 72), (30, 41, 59), -1)
            # Torso
            cv2.rectangle(frame, (wx - 16, wy - 20), (wx + 16, wy + 28), (51, 65, 85), -1)
            # Head
            cv2.circle(frame, (wx, wy - 36), 12, (45, 55, 72), -1)

        # Timestamp overlay (typical CCTV look)
        cv2.putText(
            frame,
            f"SAMPLE SYNTHETIC BUS FEED  |  FRAME {f_idx + 1:03d}/{total_frames:03d}",
            (18, height - 18),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (15, 23, 42),
            1,
            cv2.LINE_AA,
        )
        writer.write(frame)

    writer.release()
    return output_path
