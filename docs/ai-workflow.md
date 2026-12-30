# SeatIQ AI Computer Vision Workflow

The AI module lives in `backend/ai_engine/` and performs **privacy-safe anonymous passenger counting** using OpenCV and YOLOv8.

## Module Structure

- `config.py`: `AIConfig` dataclass (model path, confidence threshold, sampling interval, smoothing window, ROI polygon).
- `detector.py`: `PersonDetector` wrapping `ultralytics.YOLO` (`yolov8n.pt`, filtered to COCO class `0` = `person`). Falls back to OpenCV's built-in HOG people detector if YOLO weights cannot be loaded, and always reports the exact active backend.
- `passenger_counter.py`: `PassengerCounter` applies a rolling window blending the median and recency-weighted mean to suppress transient occlusion spikes.
- `occupancy.py`: `calculate_occupancy()` and `classify_crowd_status()` compute `available_seats`, `standing_passengers`, `occupancy_percentage`, and `GREEN`/`YELLOW`/`RED` using configurable thresholds.
- `video_processor.py`: `VideoProcessor` handles both MP4 video files and single webcam frames, writing annotated preview images and frame-by-frame metrics.
- `utils.py`: ROI polygon filtering, privacy-safe bounding-box/HUD rendering, and synthetic sample bus video generation.

## Detection Pipeline

1. Decode frame via OpenCV (`cv2.VideoCapture` or `cv2.imdecode`).
2. Run `PersonDetector.detect_people(frame, confidence_threshold)` in `AI` mode (or clearly labeled `demo-simulator` in `DEMO` mode).
3. Filter bounding boxes by optional Region-of-Interest (ROI) polygon.
4. Update `PassengerCounter` rolling window to produce smoothed passenger count and mean confidence.
5. Calculate occupancy percentage, estimated available seats, standing count, and crowd classification (`GREEN` / `YELLOW` / `RED`).
6. Annotate frame with anonymous labels (`P1`, `P2`, …) and discard raw frame after recording aggregate metrics.

## Model Setup & Licensing

- **Recommended model**: Ultralytics `yolov8n.pt` (compact ~6.2 MB COCO-pretrained detector).
- Weights are excluded from Git via `.gitignore` (`*.pt`). Place `yolov8n.pt` in `backend/ai_engine/weights/yolov8n.pt` or allow Ultralytics to download it automatically on first run.
- **License Notice**: Ultralytics YOLOv8 is licensed under **AGPL-3.0**. Institutions planning closed-source commercial redistribution should review Ultralytics Enterprise licensing or substitute an Apache-2.0 detector.

## Real-World Limitations

Passenger counts from onboard bus CCTV are **estimates**, not exact ticketing totals. Factors affecting accuracy include:
- Heavy passenger occlusion (seated behind backpacks or standing tightly).
- Overhead fish-eye lens distortion requiring ROI calibration.
- Low-light, glare, or motion blur during nighttime commutes.
- Simultaneous boarding and alighting at busy stops.
- No accuracy percentage is claimed without campus-specific validation footage.
