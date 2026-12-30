import random
from datetime import timedelta
from flask import current_app
from app.extensions import db, utcnow
from app.models import (
    Bus,
    Camera,
    Notification,
    Occupancy,
    Route,
    RouteStop,
    SystemConfig,
    User,
)
from ai_engine.occupancy import calculate_occupancy


ROUTES_DATA = [
    {
        "route_number": "R-101",
        "route_name": "Campus to City Center",
        "start_location": "Main Campus Gate",
        "destination": "City Center Hub",
        "schedule_summary": "Every 3–5 min (7:00 AM – 9:30 PM)",
        "stops": [
            ("Main Campus Gate", "0 min"),
            ("Engineering Block", "3 min"),
            ("Central Library Junction", "6 min"),
            ("Metro Plaza", "12 min"),
            ("City Center Hub", "18 min"),
        ],
    },
    {
        "route_number": "R-102",
        "route_name": "Campus to Railway Station",
        "start_location": "North Hostel Square",
        "destination": "Central Railway Station",
        "schedule_summary": "Every 8–10 min (6:30 AM – 10:00 PM)",
        "stops": [
            ("North Hostel Square", "0 min"),
            ("Academic Tower B", "5 min"),
            ("Science Park Stop", "11 min"),
            ("Old Market Crossing", "18 min"),
            ("Central Railway Station", "26 min"),
        ],
    },
    {
        "route_number": "R-103",
        "route_name": "North Campus Express",
        "start_location": "Main Campus Gate",
        "destination": "Innovation Valley",
        "schedule_summary": "Every 10 min (7:30 AM – 8:00 PM)",
        "stops": [
            ("Main Campus Gate", "0 min"),
            ("Sports Complex", "4 min"),
            ("Research Annex", "9 min"),
            ("Innovation Valley", "15 min"),
        ],
    },
    {
        "route_number": "R-104",
        "route_name": "South Hostel & Tech Corridor",
        "start_location": "South Residence Halls",
        "destination": "IT Park Terminal",
        "schedule_summary": "Every 12 min (7:00 AM – 9:00 PM)",
        "stops": [
            ("South Residence Halls", "0 min"),
            ("Medical Center", "5 min"),
            ("Convention Hall", "10 min"),
            ("Tech Plaza", "17 min"),
            ("IT Park Terminal", "23 min"),
        ],
    },
    {
        "route_number": "R-105",
        "route_name": "Evening Ring Shuttle",
        "start_location": "Central Library",
        "destination": "Campus Perimeter Loop",
        "schedule_summary": "Every 10 min (4:00 PM – 10:30 PM)",
        "stops": [
            ("Central Library", "0 min"),
            ("Auditorium Circle", "4 min"),
            ("Food Court", "8 min"),
            ("Girls Hostel Block", "12 min"),
            ("Boys Hostel Block", "16 min"),
            ("Central Library", "20 min"),
        ],
    },
]

BUSES_DATA = [
    # Route R-101 (Matches SeatIQ Home Screen.png reference closely)
    {
        "bus_number": "101A",
        "bus_name": "Campus Express",
        "registration_number": "KA-01-SQ-1011",
        "capacity": 50,
        "route_number": "R-101",
        "driver_name": "Rajesh Nair",
        "driver_contact": "+91-98450-11001",
        "eta": 2,
        "status": "ACTIVE",
        "current_count": 28,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    {
        "bus_number": "102B",
        "bus_name": "Main Route",
        "registration_number": "KA-01-SQ-1022",
        "capacity": 50,
        "route_number": "R-101",
        "driver_name": "Suresh Patil",
        "driver_contact": "+91-98450-11002",
        "eta": 5,
        "status": "ACTIVE",
        "current_count": 45,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    {
        "bus_number": "103C",
        "bus_name": "Late Shuttle",
        "registration_number": "KA-01-SQ-1033",
        "capacity": 50,
        "route_number": "R-101",
        "driver_name": "Vikram Rao",
        "driver_contact": "+91-98450-11003",
        "eta": 10,
        "status": "ACTIVE",
        "current_count": 55,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    {
        "bus_number": "104D",
        "bus_name": "Loop Line",
        "registration_number": "KA-01-SQ-1044",
        "capacity": 50,
        "route_number": "R-101",
        "driver_name": "Mahesh Gowda",
        "driver_contact": "+91-98450-11004",
        "eta": 15,
        "status": "ACTIVE",
        "current_count": 18,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    # Route R-102
    {
        "bus_number": "201A",
        "bus_name": "Station Express",
        "registration_number": "KA-01-SQ-2011",
        "capacity": 45,
        "route_number": "R-102",
        "driver_name": "Harish Shetty",
        "driver_contact": "+91-98450-22001",
        "eta": 4,
        "status": "ACTIVE",
        "current_count": 49,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    {
        "bus_number": "202B",
        "bus_name": "Rail Link Comfort",
        "registration_number": "KA-01-SQ-2022",
        "capacity": 45,
        "route_number": "R-102",
        "driver_name": "Deepak Verma",
        "driver_contact": "+91-98450-22002",
        "eta": 9,
        "status": "ACTIVE",
        "current_count": 21,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    # Route R-103
    {
        "bus_number": "301A",
        "bus_name": "North Fast",
        "registration_number": "KA-01-SQ-3011",
        "capacity": 55,
        "route_number": "R-103",
        "driver_name": "Arun Kulkarni",
        "driver_contact": "+91-98450-33001",
        "eta": 3,
        "status": "ACTIVE",
        "current_count": 44,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    {
        "bus_number": "302B",
        "bus_name": "Innovation Hopper",
        "registration_number": "KA-01-SQ-3022",
        "capacity": 55,
        "route_number": "R-103",
        "driver_name": "Prakash Joshi",
        "driver_contact": "+91-98450-33002",
        "eta": 11,
        "status": "ACTIVE",
        "current_count": 16,
        "cam_status": "OFFLINE",
        "cam_proc": "ERROR",
    },
    # Route R-104
    {
        "bus_number": "401A",
        "bus_name": "South Corridor",
        "registration_number": "KA-01-SQ-4011",
        "capacity": 50,
        "route_number": "R-104",
        "driver_name": "Naveen Menon",
        "driver_contact": "+91-98450-44001",
        "eta": 6,
        "status": "ACTIVE",
        "current_count": 39,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    {
        "bus_number": "402B",
        "bus_name": "Tech Shuttle",
        "registration_number": "KA-01-SQ-4022",
        "capacity": 50,
        "route_number": "R-104",
        "driver_name": "Ravi Shankar",
        "driver_contact": "+91-98450-44002",
        "eta": 12,
        "status": "ACTIVE",
        "current_count": 14,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    # Route R-105
    {
        "bus_number": "501A",
        "bus_name": "Ring Alpha",
        "registration_number": "KA-01-SQ-5011",
        "capacity": 40,
        "route_number": "R-105",
        "driver_name": "Karthik Reddy",
        "driver_contact": "+91-98450-55001",
        "eta": 7,
        "status": "ACTIVE",
        "current_count": 24,
        "cam_status": "ONLINE",
        "cam_proc": "RUNNING",
    },
    {
        "bus_number": "502B",
        "bus_name": "Ring Beta",
        "registration_number": "KA-01-SQ-5022",
        "capacity": 40,
        "route_number": "R-105",
        "driver_name": "Manoj Kumar",
        "driver_contact": "+91-98450-55002",
        "eta": 16,
        "status": "ACTIVE",
        "current_count": 43,
        "cam_status": "OFFLINE",
        "cam_proc": "STOPPED",
    },
]

STUDENTS_DATA = [
    ("Ananya Sharma", "ananya.sharma@seatiq.edu", "Student@123", "SIQ-2026-101", "Computer Science", "3rd Year", "R-101"),
    ("Rohan Verma", "rohan.verma@seatiq.edu", "Student@123", "SIQ-2026-102", "Electronics & Comm.", "2nd Year", "R-101"),
    ("Priya Nair", "priya.nair@seatiq.edu", "Student@123", "SIQ-2026-103", "Data Science", "4th Year", "R-102"),
    ("Arjun Mehta", "arjun.mehta@seatiq.edu", "Student@123", "SIQ-2026-104", "Mechanical Eng.", "1st Year", "R-103"),
    ("Sneha Iyer", "sneha.iyer@seatiq.edu", "Student@123", "SIQ-2026-105", "Information Science", "3rd Year", "R-104"),
]


def seed_database(force: bool = False) -> dict:
    """Idempotently populate SeatIQ demonstration records (explicitly tagged DEMO)."""
    if not force and Route.query.first() is not None:
        return {"seeded": False, "message": "Database already contains data."}

    cfg = SystemConfig.get_current()
    green_max = cfg.green_max_pct
    yellow_max = cfg.yellow_max_pct
    now = utcnow()
    rng = random.Random(42)

    # 1. Admin account
    admin_email = current_app.config["SEED_ADMIN_EMAIL"]
    admin = User.query.filter_by(email=admin_email).first()
    if admin is None:
        admin = User(
            name=current_app.config["SEED_ADMIN_NAME"],
            email=admin_email,
            role="ADMIN",
            department="Campus Transport Operations",
            is_active=True,
        )
        admin.set_password(current_app.config["SEED_ADMIN_PASSWORD"])
        db.session.add(admin)

    # 2. Routes and stops
    routes_by_num: dict[str, Route] = {}
    for rdata in ROUTES_DATA:
        route = Route.query.filter_by(route_number=rdata["route_number"]).first()
        if route is None:
            route = Route(
                route_number=rdata["route_number"],
                route_name=rdata["route_name"],
                start_location=rdata["start_location"],
                destination=rdata["destination"],
                schedule_summary=rdata["schedule_summary"],
                is_active=True,
            )
            db.session.add(route)
            db.session.flush()
            for idx, (stop_name, est_time) in enumerate(rdata["stops"], start=1):
                db.session.add(
                    RouteStop(
                        route_id=route.id,
                        stop_name=stop_name,
                        stop_order=idx,
                        estimated_time=est_time,
                    )
                )
        routes_by_num[rdata["route_number"]] = route

    db.session.flush()

    # 3. Students
    for name, email, pwd, sid, dept, year, rnum in STUDENTS_DATA:
        if User.query.filter_by(email=email).first() is None:
            student = User(
                name=name,
                email=email,
                role="STUDENT",
                student_id=sid,
                department=dept,
                year=year,
                selected_route_id=routes_by_num[rnum].id if rnum in routes_by_num else None,
                is_active=True,
            )
            student.set_password(pwd)
            db.session.add(student)

    # 4. Buses, Cameras, and Historical Occupancy (DEMO mode)
    buses_by_num: dict[str, Bus] = {}
    for bdata in BUSES_DATA:
        bus = Bus.query.filter_by(bus_number=bdata["bus_number"]).first()
        if bus is None:
            route = routes_by_num.get(bdata["route_number"])
            bus = Bus(
                bus_number=bdata["bus_number"],
                bus_name=bdata["bus_name"],
                registration_number=bdata["registration_number"],
                capacity=bdata["capacity"],
                route_id=route.id if route else None,
                driver_name=bdata["driver_name"],
                driver_contact=bdata["driver_contact"],
                estimated_arrival_minutes=bdata["eta"],
                status=bdata["status"],
            )
            db.session.add(bus)
            db.session.flush()

            # Camera mapping (1 per bus, credentials masked on output)
            cam_code = f"CAM-{bdata['bus_number']}"
            is_online = bdata["cam_status"] == "ONLINE"
            cam = Camera(
                camera_code=cam_code,
                camera_name=f"Overhead Cabin Cam - Bus {bdata['bus_number']}",
                bus_id=bus.id,
                source_type="DEMO" if is_online else "RTSP",
                source_reference=(
                    f"demo://bus-{bdata['bus_number'].lower()}-cabin"
                    if is_online
                    else f"rtsp://cam_user:demo_secret@192.168.10.{bus.id + 10}:554/stream1"
                ),
                connection_status=bdata["cam_status"],
                processing_status=bdata["cam_proc"],
                detection_mode="DEMO",
                last_frame_at=now - timedelta(seconds=rng.randint(8, 45)) if is_online else now - timedelta(hours=2),
                last_error=(
                    None
                    if is_online
                    else "RTSP stream handshake timed out (simulated offline camera for testing)."
                ),
            )
            db.session.add(cam)

            # 7 days of historical hourly records (peak-aware curve, DEMO tagged)
            base_cap = bdata["capacity"]
            for day_offset in range(6, -1, -1):
                for hour in (8, 9, 10, 12, 14, 16, 17, 18, 20):
                    ts = (now - timedelta(days=day_offset)).replace(
                        hour=hour, minute=rng.randint(0, 50), second=0, microsecond=0
                    )
                    if ts >= now - timedelta(minutes=5):
                        continue
                    # Morning & evening rush peaks
                    if hour in (8, 9, 17, 18):
                        factor = rng.uniform(0.72, 1.12)
                    elif hour in (10, 16):
                        factor = rng.uniform(0.50, 0.85)
                    else:
                        factor = rng.uniform(0.28, 0.65)
                    count = max(3, int(round(base_cap * factor)))
                    calc = calculate_occupancy(count, base_cap, green_max, yellow_max)
                    db.session.add(
                        Occupancy(
                            bus_id=bus.id,
                            passenger_count=calc["passenger_count"],
                            capacity=base_cap,
                            occupancy_percentage=calc["occupancy_percentage"],
                            crowd_status=calc["crowd_status"],
                            detection_mode="DEMO",
                            confidence=round(rng.uniform(0.84, 0.96), 3),
                            recorded_at=ts,
                        )
                    )

            # Latest live snapshot matching reference showcase values
            latest_calc = calculate_occupancy(
                bdata["current_count"], base_cap, green_max, yellow_max
            )
            db.session.add(
                Occupancy(
                    bus_id=bus.id,
                    passenger_count=latest_calc["passenger_count"],
                    capacity=base_cap,
                    occupancy_percentage=latest_calc["occupancy_percentage"],
                    crowd_status=latest_calc["crowd_status"],
                    detection_mode="DEMO",
                    confidence=round(rng.uniform(0.86, 0.95), 3),
                    recorded_at=now - timedelta(seconds=rng.randint(5, 35)),
                )
            )

        buses_by_num[bdata["bus_number"]] = bus

    # 5. Initial notifications
    if Notification.query.first() is None:
        sample_notifs = [
            (
                "STUDENT",
                buses_by_num.get("101A").id if "101A" in buses_by_num else None,
                "Seats Available on Bus 101A",
                "Bus 101A – Campus Express arrives in 2 min with 22 estimated seats available (DEMO data).",
                "SEATS_AVAILABLE",
                "success",
            ),
            (
                "STUDENT",
                buses_by_num.get("103C").id if "103C" in buses_by_num else None,
                "Bus 103C Is Fully Crowded",
                "Bus 103C – Late Shuttle is currently at 110% occupancy. Consider waiting for Bus 104D (Loop Line).",
                "CROWDED",
                "danger",
            ),
            (
                "ADMIN",
                buses_by_num.get("302B").id if "302B" in buses_by_num else None,
                "CCTV Connection Unavailable: CAM-302B",
                "Camera on Bus 302B (Innovation Hopper) has not reported a frame in over 2 hours.",
                "CAMERA_OFFLINE",
                "warning",
            ),
            (
                "ADMIN",
                buses_by_num.get("502B").id if "502B" in buses_by_num else None,
                "CCTV Connection Unavailable: CAM-502B",
                "Camera on Bus 502B (Ring Beta) is currently stopped. Inspect stream configuration.",
                "CAMERA_OFFLINE",
                "warning",
            ),
        ]
        for role_target, bus_id, title, msg, cat, sev in sample_notifs:
            db.session.add(
                Notification(
                    role_target=role_target,
                    bus_id=bus_id,
                    title=title,
                    message=msg,
                    category=cat,
                    severity=sev,
                )
            )

    db.session.commit()
    return {
        "seeded": True,
        "routes": Route.query.count(),
        "buses": Bus.query.count(),
        "cameras": Camera.query.count(),
        "users": User.query.count(),
        "occupancy_records": Occupancy.query.count(),
    }
