import os
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import CONFIG_MAP
from app.extensions import db, utcnow


def create_app(config_name: str | None = None) -> Flask:
    env = (config_name or os.getenv("FLASK_ENV", "development")).lower()
    app = Flask(__name__)
    cfg_class = CONFIG_MAP.get(env, CONFIG_MAP["development"])
    app.config.from_object(cfg_class)
    app.config["IS_PROD"] = env == "production"

    Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    db.init_app(app)
    jwt = JWTManager(app)
    origins = app.config["CORS_ORIGINS"]
    if "*" in origins:
        CORS(app, resources={r"/api/*": {"origins": "*"}})
    else:
        CORS(
            app,
            resources={r"/api/*": {"origins": origins + ["http://localhost:5173", "http://127.0.0.1:5173"]}},
            supports_credentials=True,
        )

    @jwt.unauthorized_loader
    def missing_token_callback(err):
        return jsonify({"error": "Authorization token required.", "detail": err}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(err):
        return jsonify({"error": "Invalid authentication token.", "detail": err}), 401

    @jwt.expired_token_loader
    def expired_token_callback(_header, _payload):
        return jsonify({"error": "Your session has expired. Please log in again."}), 401

    # Register blueprints
    from app.routes.auth import auth_bp
    from app.routes.buses import buses_bp
    from app.routes.routes_bp import routes_bp
    from app.routes.occupancy import occupancy_bp
    from app.routes.recommendations import recommendations_bp
    from app.routes.notifications import notifications_bp
    from app.routes.cameras import cameras_bp
    from app.routes.ai import ai_bp
    from app.routes.admin import admin_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(buses_bp)
    app.register_blueprint(routes_bp)
    app.register_blueprint(occupancy_bp)
    app.register_blueprint(recommendations_bp)
    app.register_blueprint(notifications_bp)
    app.register_blueprint(cameras_bp)
    app.register_blueprint(ai_bp)
    app.register_blueprint(admin_bp)

    @app.get("/api/health")
    def health():
        from app.models import SystemConfig
        try:
            mode = SystemConfig.get_current().default_mode
        except Exception:
            mode = app.config["DEFAULT_DETECTION_MODE"]
        return jsonify(
            {
                "service": "SeatIQ API",
                "tagline": "Standing Is Optional.",
                "status": "ok",
                "mode": mode,
                "timestamp": utcnow().isoformat() + "Z",
            }
        )

    @app.get("/api/public/stats")
    def public_stats():
        """Lightweight non-sensitive summary for the landing page."""
        from app.models import Bus, Route, SystemConfig
        cfg = SystemConfig.get_current()
        return jsonify(
            {
                "total_buses": Bus.query.count(),
                "total_routes": Route.query.count(),
                "mode": cfg.default_mode,
                "green_max_pct": cfg.green_max_pct,
                "yellow_max_pct": cfg.yellow_max_pct,
            }
        )

    static_web_dir = (Path(__file__).resolve().parent.parent / "static_web").resolve()

    if static_web_dir.exists():
        @app.get("/")
        def serve_spa_index():
            return send_from_directory(str(static_web_dir), "index.html")

        @app.get("/<path:asset_path>")
        def serve_spa_asset(asset_path: str):
            if asset_path.startswith("api/") or asset_path == "api":
                return jsonify({"error": "Endpoint or resource not found."}), 404
            candidate = (static_web_dir / asset_path).resolve()
            if candidate.is_file() and static_web_dir in candidate.parents:
                return send_from_directory(str(static_web_dir), asset_path)
            return send_from_directory(str(static_web_dir), "index.html")

    @app.errorhandler(404)
    def not_found(_e):
        if static_web_dir.exists() and request.method == "GET" and not request.path.startswith("/api"):
            return send_from_directory(str(static_web_dir), "index.html")
        return jsonify({"error": "Endpoint or resource not found."}), 404

    @app.errorhandler(413)
    def file_too_large(_e):
        return jsonify({"error": "Uploaded file exceeds the maximum allowed size."}), 413

    @app.errorhandler(500)
    def server_error(_e):
        return jsonify({"error": "An unexpected server error occurred."}), 500

    return app
