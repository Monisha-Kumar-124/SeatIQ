from ai_engine.occupancy import calculate_occupancy, classify_crowd_status
from ai_engine.passenger_counter import PassengerCounter


def test_occupancy_calculation_and_thresholds():
    g = calculate_occupancy(28, 50)
    assert g["occupancy_percentage"] == 56.0
    assert g["available_seats"] == 22
    assert g["standing_passengers"] == 0
    assert g["crowd_status"] == "GREEN"

    y = calculate_occupancy(45, 50)
    assert y["occupancy_percentage"] == 90.0
    assert y["available_seats"] == 5
    assert y["standing_passengers"] == 0
    assert y["crowd_status"] == "YELLOW"

    r = calculate_occupancy(55, 50)
    assert r["occupancy_percentage"] == 110.0
    assert r["available_seats"] == 0
    assert r["standing_passengers"] == 5
    assert r["crowd_status"] == "RED"

    # Custom configurable thresholds
    assert classify_crowd_status(65.0, green_max=60.0, yellow_max=90.0) == "YELLOW"
    assert classify_crowd_status(95.0, green_max=60.0, yellow_max=90.0) == "RED"


def test_passenger_counter_smoothing():
    counter = PassengerCounter(window_size=5)
    for val in [10, 11, 10, 40, 11]:
        out = counter.update(val, 0.85)
    # Outlier 40 should be smoothed down significantly by median + weighted mean
    assert out["smoothed_count"] < 25
    assert out["confidence"] == 0.85


def test_recommendation_prefers_green_upcoming_bus(client, student_headers):
    routes = client.get("/api/routes", headers=student_headers).get_json()["routes"]
    r101 = next(r for r in routes if r["route_number"] == "R-101")
    rec = client.get(f"/api/recommendations?route_id={r101['id']}", headers=student_headers)
    assert rec.status_code == 200
    data = rec.get_json()
    assert data["recommended"]["bus_number"] == "101A"
    assert "seats available" in data["explanation"].lower()

    # On R-102, 201A (4 min) is RED (49/45), while 202B (9 min) is GREEN (21/45)
    r102 = next(r for r in routes if r["route_number"] == "R-102")
    rec2 = client.get(f"/api/recommendations?route_id={r102['id']}", headers=student_headers)
    data2 = rec2.get_json()
    assert data2["recommended"]["bus_number"] == "202B"
    assert "201A" in data2["explanation"]


def test_occupancy_update_and_analytics_csv(client, admin_headers, student_headers):
    buses = client.get("/api/buses", headers=student_headers).get_json()["buses"]
    bus = buses[0]
    upd = client.post(
        "/api/occupancy/update",
        headers=admin_headers,
        json={"bus_id": bus["id"], "passenger_count": 62, "detection_mode": "AI", "confidence": 0.91},
    )
    assert upd.status_code == 201
    assert upd.get_json()["occupancy"]["crowd_status"] == "RED"
    assert upd.get_json()["occupancy"]["detection_mode"] == "AI"

    analytics = client.get("/api/admin/analytics", headers=admin_headers)
    assert analytics.status_code == 200
    assert analytics.get_json()["summary"]["total_readings"] > 0

    csv_res = client.get("/api/admin/analytics/export", headers=admin_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type
    assert b"Occupancy %" in csv_res.data
