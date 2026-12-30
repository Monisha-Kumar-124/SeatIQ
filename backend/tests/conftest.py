import sys
from pathlib import Path
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app
from app.extensions import db
from app.utils.seed import seed_database


@pytest.fixture()
def app():
    app = create_app("testing")
    with app.app_context():
        db.create_all()
        seed_database(force=True)
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def login_token(client, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.get_json()
    return res.get_json()["access_token"]


@pytest.fixture()
def admin_headers(client):
    token = login_token(client, "admin@seatiq.edu", "Admin@SeatIQ2026")
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def student_headers(client):
    token = login_token(client, "ananya.sharma@seatiq.edu", "Student@123")
    return {"Authorization": f"Bearer {token}"}
