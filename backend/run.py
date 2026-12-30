"""SeatIQ Backend Server Entrypoint."""

import os
from app import create_app
from app.extensions import db
from app.utils.seed import seed_database

app = create_app()

with app.app_context():
    db.create_all()
    seed_database()


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    host = os.getenv("HOST", "0.0.0.0")
    app.run(host=host, port=port, debug=app.config.get("DEBUG", False))
