import re

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def validate_email(email: str | None) -> bool:
    return bool(email and EMAIL_RE.match(email.strip().lower()))


def validate_password(password: str | None) -> tuple[bool, str | None]:
    if not password or len(password) < 6:
        return False, "Password must be at least 6 characters long."
    return True, None


def validate_positive_int(value, field_name: str, minimum: int = 1, maximum: int = 300) -> tuple[int | None, str | None]:
    try:
        ival = int(value)
    except (TypeError, ValueError):
        return None, f"{field_name} must be a valid integer."
    if ival < minimum or ival > maximum:
        return None, f"{field_name} must be between {minimum} and {maximum}."
    return ival, None


def validate_thresholds(green_max, yellow_max) -> tuple[tuple[float, float] | None, str | None]:
    try:
        g = float(green_max)
        y = float(yellow_max)
    except (TypeError, ValueError):
        return None, "Thresholds must be valid numbers."
    if not (0 < g < y <= 250):
        return None, "Thresholds must satisfy 0 < green_max < yellow_max <= 250."
    return (round(g, 1), round(y, 1)), None
