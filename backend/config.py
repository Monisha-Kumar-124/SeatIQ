import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-seatiq-secret-key-change-in-production")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-seatiq-jwt-secret-key-change-in-production")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        hours=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES_HOURS", "24"))
    )

    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", f"sqlite:///{(BASE_DIR / 'seatiq.db').as_posix()}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    UPLOAD_FOLDER = str(
        (BASE_DIR / os.getenv("UPLOAD_FOLDER", "uploads")).resolve()
    )
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH_MB", "100")) * 1024 * 1024

    DEFAULT_DETECTION_MODE = os.getenv("DEFAULT_DETECTION_MODE", "DEMO").upper()
    YOLO_MODEL_PATH = str(
        (BASE_DIR / os.getenv("YOLO_MODEL_PATH", "ai_engine/weights/yolov8n.pt")).resolve()
    )
    YOLO_CONFIDENCE_THRESHOLD = float(os.getenv("YOLO_CONFIDENCE_THRESHOLD", "0.35"))
    AI_FRAME_INTERVAL_SECONDS = float(os.getenv("AI_FRAME_INTERVAL_SECONDS", "1.0"))
    AI_SMOOTHING_WINDOW = int(os.getenv("AI_SMOOTHING_WINDOW", "5"))

    SEED_ADMIN_EMAIL = os.getenv("SEED_ADMIN_EMAIL", "admin@seatiq.edu")
    SEED_ADMIN_PASSWORD = os.getenv("SEED_ADMIN_PASSWORD", "Admin@SeatIQ2026")
    SEED_ADMIN_NAME = os.getenv("SEED_ADMIN_NAME", "SeatIQ Administrator")


class DevelopmentConfig(Config):
    DEBUG = os.getenv("FLASK_DEBUG", "0") == "1"


class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    JWT_SECRET_KEY = "test-seatiq-jwt-secret-key-minimum-32-bytes-long"
    SECRET_KEY = "test-seatiq-secret-key-minimum-32-bytes-long"
    UPLOAD_FOLDER = str((BASE_DIR / "uploads_test").resolve())
    SQLALCHEMY_ENGINE_OPTIONS = {}


class ProductionConfig(Config):
    DEBUG = False


CONFIG_MAP = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
