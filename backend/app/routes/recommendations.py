from flask import Blueprint, jsonify, request
from app.auth.decorators import auth_required
from app.services.recommendation_service import get_recommendations_for_route

recommendations_bp = Blueprint("recommendations", __name__, url_prefix="/api/recommendations")


@recommendations_bp.get("")
@auth_required
def recommendations():
    route_id = request.args.get("route_id", type=int)
    return jsonify(get_recommendations_for_route(route_id=route_id))
