"""Standalone database initialization & migration script for SeatIQ.

Run from backend/:
    python migrations/init_db.py
"""
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app
from app.extensions import db
from app.utils.seed import seed_database


def init_db() -> None:
    app = create_app()
    with app.app_context():
        db.create_all()
        result = seed_database()
        print(f"[SeatIQ DB] Initialized successfully: {result}")


if __name__ == "__main__":
    init_db()
