import hashlib
import secrets
from datetime import timedelta
from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from app.auth.decorators import auth_required, get_current_user
from app.extensions import db, utcnow
from app.models import PasswordResetToken, Route, User
from app.schemas.validators import validate_email, validate_password

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    student_id = (data.get("student_id") or "").strip() or None
    department = (data.get("department") or "").strip() or None
    year = (data.get("year") or "").strip() or None
    selected_route_id = data.get("selected_route_id")

    if not name:
        return jsonify({"error": "Full name is required."}), 400
    if not validate_email(email):
        return jsonify({"error": "A valid email address is required."}), 400
    ok, err = validate_password(password)
    if not ok:
        return jsonify({"error": err}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409
    if student_id and User.query.filter_by(student_id=student_id).first():
        return jsonify({"error": "This Student ID is already registered."}), 409

    route_id = None
    if selected_route_id:
        route = db.session.get(Route, int(selected_route_id))
        if route:
            route_id = route.id

    user = User(
        name=name,
        email=email,
        role="STUDENT",  # Self-registration is strictly STUDENT role
        student_id=student_id,
        department=department,
        year=year,
        selected_route_id=route_id,
        is_active=True,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = create_access_token(identity=str(user.id))
    return (
        jsonify({"access_token": token, "user": user.to_dict(), "message": "Registration successful."}),
        201,
    )


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email or password."}), 401
    if not user.is_active:
        return jsonify({"error": "This account has been deactivated. Contact an administrator."}), 403

    token = create_access_token(identity=str(user.id))
    return jsonify({"access_token": token, "user": user.to_dict()})


@auth_bp.get("/me")
@auth_required
def me():
    user = get_current_user()
    return jsonify({"user": user.to_dict()})


@auth_bp.put("/me")
@auth_required
def update_me():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    if "name" in data:
        name = (data.get("name") or "").strip()
        if not name:
            return jsonify({"error": "Name cannot be empty."}), 400
        user.name = name
    if "department" in data:
        user.department = (data.get("department") or "").strip() or None
    if "year" in data:
        user.year = (data.get("year") or "").strip() or None
    if "student_id" in data:
        sid = (data.get("student_id") or "").strip() or None
        if sid and sid != user.student_id and User.query.filter_by(student_id=sid).first():
            return jsonify({"error": "Student ID is already in use."}), 409
        user.student_id = sid
    if "selected_route_id" in data:
        rid = data.get("selected_route_id")
        if rid in (None, ""):
            user.selected_route_id = None
        else:
            route = db.session.get(Route, int(rid))
            if not route:
                return jsonify({"error": "Selected route does not exist."}), 404
            user.selected_route_id = route.id
    if "theme_preference" in data and data["theme_preference"] in ("light", "dark"):
        user.theme_preference = data["theme_preference"]
    if "notification_preferences" in data and isinstance(data["notification_preferences"], dict):
        merged = dict(user.notification_preferences or {})
        for k in ("approaching_bus", "seats_available", "crowded_alerts", "stale_data_alerts", "camera_offline_alerts"):
            if k in data["notification_preferences"]:
                merged[k] = bool(data["notification_preferences"][k])
        user.notification_preferences = merged

    db.session.commit()
    return jsonify({"user": user.to_dict(), "message": "Profile updated successfully."})


@auth_bp.put("/change-password")
@auth_required
def change_password():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    current_password = data.get("current_password") or ""
    new_password = data.get("new_password") or ""

    if not user.check_password(current_password):
        return jsonify({"error": "Current password is incorrect."}), 400
    ok, err = validate_password(new_password)
    if not ok:
        return jsonify({"error": err}), 400
    user.set_password(new_password)
    db.session.commit()
    return jsonify({"message": "Password changed successfully."})


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not validate_email(email):
        return jsonify({"error": "Please provide a valid email address."}), 400

    user = User.query.filter_by(email=email).first()
    response = {
        "message": (
            "If an account exists for that email, a password reset token has been generated. "
            "In local development mode, no external email service is configured."
        )
    }
    if user:
        raw_token = secrets.token_urlsafe(24)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        prt = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=utcnow() + timedelta(hours=1),
            used=False,
        )
        db.session.add(prt)
        db.session.commit()
        # Surface dev token ONLY in non-production environments to keep the flow testable locally
        from flask import current_app
        if not current_app.config.get("IS_PROD", False):
            response["dev_reset_token"] = raw_token

    return jsonify(response)


@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    raw_token = (data.get("token") or "").strip()
    new_password = data.get("new_password") or ""

    if not raw_token:
        return jsonify({"error": "Reset token is required."}), 400
    ok, err = validate_password(new_password)
    if not ok:
        return jsonify({"error": err}), 400

    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    prt = PasswordResetToken.query.filter_by(token_hash=token_hash, used=False).first()
    if not prt or prt.expires_at < utcnow():
        return jsonify({"error": "Invalid or expired reset token."}), 400

    user = db.session.get(User, prt.user_id)
    if not user:
        return jsonify({"error": "Associated user account not found."}), 404

    user.set_password(new_password)
    prt.used = True
    db.session.commit()
    return jsonify({"message": "Password reset successfully. You can now log in."})
