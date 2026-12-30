"""Analytics computation and CSV report export service backed by SQLAlchemy."""

import csv
import io
from collections import defaultdict
from datetime import datetime, timedelta
from app.extensions import utcnow
from app.models import Bus, Camera, Occupancy, Route


def _parse_date(date_str: str | None) -> datetime | None:
    if not date_str:
        return None
    try:
        return datetime.fromisoformat(date_str.replace("Z", ""))
    except ValueError:
        return None


def compute_analytics(
    start_date: str | None = None,
    end_date: str | None = None,
    route_id: int | None = None,
    mode: str | None = None,
) -> dict:
    now = utcnow()
    dt_start = _parse_date(start_date) or (now - timedelta(days=7))
    dt_end = _parse_date(end_date)
    if dt_end is not None and dt_end.hour == 0 and dt_end.minute == 0:
        dt_end = dt_end + timedelta(days=1)

    query = Occupancy.query.join(Bus, Occupancy.bus_id == Bus.id).filter(
        Occupancy.recorded_at >= dt_start
    )
    if dt_end is not None:
        query = query.filter(Occupancy.recorded_at <= dt_end)
    if route_id is not None:
        query = query.filter(Bus.route_id == route_id)
    if mode and mode.upper() in ("AI", "DEMO"):
        query = query.filter(Occupancy.detection_mode == mode.upper())

    records = query.order_by(Occupancy.recorded_at.asc()).all()

    total_records = len(records)
    avg_occupancy = (
        round(sum(r.occupancy_percentage for r in records) / total_records, 1)
        if total_records
        else 0.0
    )
    avg_passengers = (
        round(sum(r.passenger_count for r in records) / total_records, 1)
        if total_records
        else 0.0
    )
    conf_vals = [r.confidence for r in records if r.confidence is not None]
    avg_confidence = round(sum(conf_vals) / len(conf_vals), 3) if conf_vals else None

    dist = {"GREEN": 0, "YELLOW": 0, "RED": 0}
    hourly_buckets: dict[int, list[float]] = defaultdict(list)
    daily_buckets: dict[str, list[float]] = defaultdict(list)
    bus_buckets: dict[int, list[float]] = defaultdict(list)
    route_buckets: dict[int, list[float]] = defaultdict(list)
    modes_seen = set()

    for r in records:
        dist[r.crowd_status] = dist.get(r.crowd_status, 0) + 1
        hourly_buckets[r.recorded_at.hour].append(r.occupancy_percentage)
        day_key = r.recorded_at.strftime("%Y-%m-%d")
        daily_buckets[day_key].append(r.occupancy_percentage)
        bus_buckets[r.bus_id].append(r.occupancy_percentage)
        if r.bus and r.bus.route_id:
            route_buckets[r.bus.route_id].append(r.occupancy_percentage)
        modes_seen.add(r.detection_mode)

    if avg_occupancy <= 70:
        avg_crowd_level = "GREEN"
    elif avg_occupancy <= 100:
        avg_crowd_level = "YELLOW"
    else:
        avg_crowd_level = "RED"

    buses = {b.id: b for b in Bus.query.all()}
    routes = {rt.id: rt for rt in Route.query.all()}

    bus_averages = []
    for bid, vals in bus_buckets.items():
        b = buses.get(bid)
        if not b:
            continue
        bus_averages.append(
            {
                "bus_id": b.id,
                "bus_number": b.bus_number,
                "bus_name": b.bus_name,
                "route_number": b.route.route_number if b.route else "Unassigned",
                "average_occupancy": round(sum(vals) / len(vals), 1),
                "readings": len(vals),
            }
        )
    bus_averages.sort(key=lambda x: x["average_occupancy"], reverse=True)

    route_wise = []
    for rid, vals in route_buckets.items():
        rt = routes.get(rid)
        if not rt:
            continue
        route_wise.append(
            {
                "route_id": rt.id,
                "route_number": rt.route_number,
                "route_name": rt.route_name,
                "average_occupancy": round(sum(vals) / len(vals), 1),
                "readings": len(vals),
            }
        )
    route_wise.sort(key=lambda x: x["route_number"])

    hourly_trends = [
        {
            "hour": f"{h:02d}:00",
            "average_occupancy": round(sum(hourly_buckets[h]) / len(hourly_buckets[h]), 1),
            "samples": len(hourly_buckets[h]),
        }
        for h in sorted(hourly_buckets.keys())
    ]

    daily_trends = [
        {
            "date": day,
            "average_occupancy": round(sum(daily_buckets[day]) / len(daily_buckets[day]), 1),
            "samples": len(daily_buckets[day]),
        }
        for day in sorted(daily_buckets.keys())
    ]

    cameras = Camera.query.all()
    online_cams = sum(1 for c in cameras if c.connection_status == "ONLINE")
    total_cams = len(cameras)
    cctv_availability_pct = round((online_cams / total_cams) * 100.0, 1) if total_cams else 0.0

    return {
        "summary": {
            "total_readings": total_records,
            "average_occupancy": avg_occupancy,
            "average_passengers": avg_passengers,
            "average_crowd_level": avg_crowd_level,
            "average_confidence": avg_confidence,
            "cctv_online": online_cams,
            "cctv_total": total_cams,
            "cctv_availability_pct": cctv_availability_pct,
            "data_modes": sorted(modes_seen) if modes_seen else ["DEMO"],
        },
        "distribution": [
            {"status": "GREEN", "label": "Seats Available", "count": dist.get("GREEN", 0)},
            {"status": "YELLOW", "label": "Standing Space", "count": dist.get("YELLOW", 0)},
            {"status": "RED", "label": "Fully Crowded", "count": dist.get("RED", 0)},
        ],
        "most_crowded_buses": bus_averages[:5],
        "least_crowded_buses": list(reversed(bus_averages[-5:])),
        "route_wise_occupancy": route_wise,
        "hourly_trends": hourly_trends,
        "daily_trends": daily_trends,
        "date_range": {
            "start": dt_start.strftime("%Y-%m-%d"),
            "end": (dt_end or now).strftime("%Y-%m-%d"),
        },
    }


def export_analytics_csv(
    start_date: str | None = None,
    end_date: str | None = None,
    route_id: int | None = None,
    mode: str | None = None,
) -> str:
    now = utcnow()
    dt_start = _parse_date(start_date) or (now - timedelta(days=7))
    dt_end = _parse_date(end_date)

    query = Occupancy.query.join(Bus, Occupancy.bus_id == Bus.id).filter(
        Occupancy.recorded_at >= dt_start
    )
    if dt_end is not None:
        query = query.filter(Occupancy.recorded_at <= dt_end + timedelta(days=1))
    if route_id is not None:
        query = query.filter(Bus.route_id == route_id)
    if mode and mode.upper() in ("AI", "DEMO"):
        query = query.filter(Occupancy.detection_mode == mode.upper())

    records = query.order_by(Occupancy.recorded_at.desc()).limit(5000).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Record ID",
            "Bus Number",
            "Bus Name",
            "Route",
            "Passengers",
            "Capacity",
            "Available Seats",
            "Standing Passengers",
            "Occupancy %",
            "Crowd Status",
            "Detection Mode",
            "Confidence",
            "Recorded At (UTC)",
        ]
    )
    for r in records:
        writer.writerow(
            [
                r.id,
                r.bus.bus_number if r.bus else "",
                r.bus.bus_name if r.bus else "",
                r.bus.route.route_number if r.bus and r.bus.route else "",
                r.passenger_count,
                r.capacity,
                r.available_seats,
                r.standing_passengers,
                round(r.occupancy_percentage, 1),
                r.crowd_status,
                r.detection_mode,
                round(r.confidence, 3) if r.confidence is not None else "",
                r.recorded_at.isoformat() + "Z",
            ]
        )
    return buf.getvalue()
