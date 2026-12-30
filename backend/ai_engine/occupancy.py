"""Occupancy calculation and crowd classification logic for SeatIQ."""

from typing import Dict

STATUS_LABELS = {
    "GREEN": "Seats Available",
    "YELLOW": "Standing Space Only",
    "RED": "Fully Crowded",
}


def classify_crowd_status(
    occupancy_percentage: float,
    green_max: float = 70.0,
    yellow_max: float = 100.0,
) -> str:
    """Classify crowd status using configurable percentage thresholds.

    - GREEN: occupancy <= green_max (default 70%)
    - YELLOW: green_max < occupancy <= yellow_max (default 70%–100%)
    - RED: occupancy > yellow_max (default > 100%)
    """
    if occupancy_percentage <= green_max:
        return "GREEN"
    if occupancy_percentage <= yellow_max:
        return "YELLOW"
    return "RED"


def calculate_occupancy(
    passenger_count: int,
    capacity: int,
    green_max: float = 70.0,
    yellow_max: float = 100.0,
) -> Dict:
    """Calculate seating availability, standing count, occupancy %, and status."""
    safe_capacity = max(1, int(capacity))
    safe_count = max(0, int(passenger_count))
    occupancy_percentage = round((safe_count / safe_capacity) * 100.0, 1)
    available_seats = max(0, safe_capacity - safe_count)
    standing_passengers = max(0, safe_count - safe_capacity)
    crowd_status = classify_crowd_status(occupancy_percentage, green_max, yellow_max)

    return {
        "passenger_count": safe_count,
        "capacity": safe_capacity,
        "occupancy_percentage": occupancy_percentage,
        "available_seats": available_seats,
        "standing_passengers": standing_passengers,
        "crowd_status": crowd_status,
        "status_label": STATUS_LABELS[crowd_status],
    }
