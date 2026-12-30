from flask import Blueprint, jsonify
from sqlalchemy import or_
from app.auth.decorators import auth_required, get_current_user
from app.extensions import db
from app.models import Notification

notifications_bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@notifications_bp.get("")
@auth_required
def list_notifications():
    user = get_current_user()
    items = (
        Notification.query.filter(
            or_(
                Notification.user_id == user.id,
                Notification.role_target == user.role,
                Notification.role_target.is_(None),
            )
        )
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )
    unread = sum(1 for n in items if not n.is_read)
    return jsonify({"notifications": [n.to_dict() for n in items], "unread_count": unread})


@notifications_bp.put("/<int:notif_id>/read")
@auth_required
def mark_read(notif_id: int):
    notif = db.session.get(Notification, notif_id)
    if not notif:
        return jsonify({"error": "Notification not found."}), 404
    notif.is_read = True
    db.session.commit()
    return jsonify({"notification": notif.to_dict()})


@notifications_bp.put("/read-all")
@auth_required
def mark_all_read():
    user = get_current_user()
    Notification.query.filter(
        or_(
            Notification.user_id == user.id,
            Notification.role_target == user.role,
            Notification.role_target.is_(None),
        ),
        Notification.is_read.is_(False),
    ).update({"is_read": True}, synchronize_session=False)
    db.session.commit()
    return jsonify({"message": "All notifications marked as read."})
