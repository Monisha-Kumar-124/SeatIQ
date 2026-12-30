def test_register_and_duplicate_email(client):
    res = client.post(
        "/api/auth/register",
        json={
            "name": "Test Student",
            "email": "test.new@seatiq.edu",
            "password": "Password@123",
            "student_id": "SIQ-TEST-900",
            "department": "CSE",
            "year": "2nd Year",
        },
    )
    assert res.status_code == 201
    data = res.get_json()
    assert data["user"]["role"] == "STUDENT"
    assert "password_hash" not in data["user"]
    assert data["access_token"]

    dup = client.post(
        "/api/auth/register",
        json={
            "name": "Duplicate",
            "email": "test.new@seatiq.edu",
            "password": "Password@123",
        },
    )
    assert dup.status_code == 409


def test_login_and_me(client, student_headers):
    bad = client.post(
        "/api/auth/login",
        json={"email": "ananya.sharma@seatiq.edu", "password": "wrong"},
    )
    assert bad.status_code == 401

    me = client.get("/api/auth/me", headers=student_headers)
    assert me.status_code == 200
    assert me.get_json()["user"]["email"] == "ananya.sharma@seatiq.edu"
    assert "password_hash" not in me.get_json()["user"]


def test_role_based_access_control(client, student_headers, admin_headers):
    assert client.get("/api/admin/dashboard").status_code == 401
    assert client.get("/api/admin/dashboard", headers=student_headers).status_code == 403
    assert client.get("/api/admin/dashboard", headers=admin_headers).status_code == 200
    assert client.post("/api/buses", json={}, headers=student_headers).status_code == 403


def test_forgot_and_reset_password(client):
    forgot = client.post(
        "/api/auth/forgot-password",
        json={"email": "ananya.sharma@seatiq.edu"},
    )
    assert forgot.status_code == 200
    token = forgot.get_json().get("dev_reset_token")
    assert token

    reset = client.post(
        "/api/auth/reset-password",
        json={"token": token, "new_password": "NewPassword@456"},
    )
    assert reset.status_code == 200

    login = client.post(
        "/api/auth/login",
        json={"email": "ananya.sharma@seatiq.edu", "password": "NewPassword@456"},
    )
    assert login.status_code == 200

    # Token reuse must fail
    reuse = client.post(
        "/api/auth/reset-password",
        json={"token": token, "new_password": "AnotherPassword@789"},
    )
    assert reuse.status_code == 400
