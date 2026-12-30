def test_bus_crud(client, admin_headers, student_headers):
    # Create
    res = client.post(
        "/api/buses",
        headers=admin_headers,
        json={
            "bus_number": "999Z",
            "bus_name": "Test Express",
            "registration_number": "KA-01-TST-9999",
            "capacity": 48,
            "estimated_arrival_minutes": 4,
            "status": "ACTIVE",
        },
    )
    assert res.status_code == 201
    bus_id = res.get_json()["bus"]["id"]

    # Read
    get_res = client.get(f"/api/buses/{bus_id}", headers=student_headers)
    assert get_res.status_code == 200
    assert get_res.get_json()["bus"]["bus_number"] == "999Z"
    assert "driver_contact" not in get_res.get_json()["bus"]

    # Update
    upd = client.put(
        f"/api/buses/{bus_id}",
        headers=admin_headers,
        json={"capacity": 52, "estimated_arrival_minutes": 3},
    )
    assert upd.status_code == 200
    assert upd.get_json()["bus"]["capacity"] == 52

    # Validation error
    bad = client.put(
        f"/api/buses/{bus_id}",
        headers=admin_headers,
        json={"capacity": -5},
    )
    assert bad.status_code == 400

    # Delete
    dele = client.delete(f"/api/buses/{bus_id}", headers=admin_headers)
    assert dele.status_code == 200
    assert client.get(f"/api/buses/{bus_id}", headers=admin_headers).status_code == 404


def test_route_crud_with_stops(client, admin_headers, student_headers):
    res = client.post(
        "/api/routes",
        headers=admin_headers,
        json={
            "route_number": "R-999",
            "route_name": "Test Loop",
            "start_location": "Gate A",
            "destination": "Gate B",
            "stops": [
                {"stop_name": "Gate A", "estimated_time": "0 min"},
                {"stop_name": "Lab Block", "estimated_time": "5 min"},
                {"stop_name": "Gate B", "estimated_time": "10 min"},
            ],
        },
    )
    assert res.status_code == 201
    route_id = res.get_json()["route"]["id"]
    assert res.get_json()["route"]["stop_count"] == 3

    upd = client.put(
        f"/api/routes/{route_id}",
        headers=admin_headers,
        json={
            "route_name": "Updated Loop",
            "stops": [{"stop_name": "Start", "estimated_time": "0 min"}],
        },
    )
    assert upd.status_code == 200
    assert upd.get_json()["route"]["route_name"] == "Updated Loop"
    assert upd.get_json()["route"]["stop_count"] == 1

    assert client.get("/api/routes/999999", headers=student_headers).status_code == 404
    assert client.delete(f"/api/routes/{route_id}", headers=admin_headers).status_code == 200
