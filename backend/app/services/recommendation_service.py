"""Intelligent bus recommendation service for SeatIQ."""

from app.extensions import utcnow
from app.models import Bus, SystemConfig


def _score_bus(bus: Bus, latest, cfg: SystemConfig) -> tuple[float, list[str]]:
    """Score a bus lower = better balance of seats available, short ETA, and fresh data."""
    reasons: list[str] = []
    eta = max(0, int(bus.estimated_arrival_minutes or 0))
    now = utcnow()

    if latest is None:
        return 1000.0 + eta, ["No recent occupancy reading available."]

    status = latest.crowd_status
    pct = float(latest.occupancy_percentage)
    age_min = max(0.0, (now - latest.recorded_at).total_seconds() / 60.0)

    # Strong penalty for crowded buses; prefer green buses within reasonable wait time
    status_penalty = {"GREEN": 0.0, "YELLOW": 45.0, "RED": 110.0}.get(status, 80.0)
    eta_penalty = eta * 2.2
    occ_penalty = pct * 0.35
    stale_penalty = 20.0 if age_min > cfg.stale_after_minutes else 0.0

    # Extra penalty if arrival is very far away (> 20 min)
    if eta > 20:
        eta_penalty += (eta - 20) * 3.0

    score = status_penalty + eta_penalty + occ_penalty + stale_penalty

    if status == "GREEN":
        reasons.append(f"{latest.available_seats} estimated seats available ({pct:.0f}% full)")
    elif status == "YELLOW":
        reasons.append(f"standing space only ({pct:.0f}% full)")
    else:
        reasons.append(f"fully crowded at {pct:.0f}% occupancy")

    reasons.append(f"arrives in {eta} min")

    if age_min > cfg.stale_after_minutes:
        reasons.append(f"data is {int(age_min)} min old")

    return round(score, 2), reasons


def get_recommendations_for_route(route_id: int | None = None) -> dict:
    """Return the recommended bus and ranked alternatives for a given route."""
    cfg = SystemConfig.get_current()
    query = Bus.query.filter_by(status="ACTIVE")
    if route_id is not None:
        query = query.filter_by(route_id=route_id)

    buses = query.order_by(Bus.estimated_arrival_minutes.asc()).all()
    if not buses:
        return {
            "route_id": route_id,
            "recommended": None,
            "alternatives": [],
            "explanation": "No active buses found for the selected route.",
        }

    scored = []
    for bus in buses:
        latest = bus.get_latest_occupancy()
        score, reasons = _score_bus(bus, latest, cfg)
        entry = bus.to_dict(include_route=True, include_occupancy=True, include_camera=True)
        entry["recommendation_score"] = score
        entry["reason_parts"] = reasons
        scored.append(entry)

    scored.sort(key=lambda item: item["recommendation_score"])
    best = scored[0]
    alternatives = scored[1:]

    best_occ = best.get("latest_occupancy") or {}
    best_status = best_occ.get("crowd_status", "UNKNOWN")
    best_eta = best.get("estimated_arrival_minutes", 0)
    best_seats = best_occ.get("available_seats", 0)

    # Explain clearly why this bus beats the earliest arriving bus if different
    earliest = min(buses, key=lambda b: b.estimated_arrival_minutes)
    if earliest.id != best["id"]:
        e_occ = earliest.get_latest_occupancy()
        e_status = e_occ.crowd_status if e_occ else "UNKNOWN"
        explanation = (
            f"Recommended: Bus {best['bus_number']} ({best['bus_name']}) — arriving in {best_eta} min "
            f"with {best_seats} estimated seats available ({best_status}). "
            f"It is preferred over earlier Bus {earliest.bus_number} ({earliest.estimated_arrival_minutes} min, {e_status}) "
            f"to avoid standing travel."
        )
    else:
        explanation = (
            f"Recommended: Bus {best['bus_number']} ({best['bus_name']}) — arrives earliest in "
            f"{best_eta} min and offers {best_seats} estimated seats available ({best_status})."
            if best_status == "GREEN"
            else f"Best available option: Bus {best['bus_number']} ({best['bus_name']}) — arrives in "
            f"{best_eta} min ({', '.join(best['reason_parts'])})."
        )

    best["is_recommended"] = True
    for alt in alternatives:
        alt["is_recommended"] = False

    return {
        "route_id": route_id,
        "recommended": best,
        "alternatives": alternatives,
        "explanation": explanation,
    }
