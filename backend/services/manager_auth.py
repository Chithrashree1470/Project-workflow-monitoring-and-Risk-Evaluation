import hmac
import os

from flask import session


def manager_credentials_configured():
    return bool(
        os.getenv("MANAGER_USERNAME")
        and os.getenv("MANAGER_PASSWORD")
    )


def verify_manager_credentials(username, password):
    expected_username = os.getenv("MANAGER_USERNAME", "")
    expected_password = os.getenv("MANAGER_PASSWORD", "")

    if not expected_username or not expected_password:
        return False

    username_ok = hmac.compare_digest(
        str(username or "").strip(),
        expected_username,
    )
    password_ok = hmac.compare_digest(
        str(password or ""),
        expected_password,
    )
    return username_ok and password_ok


def is_manager_authenticated():
    return session.get("manager_authenticated") is True


def require_manager_session():
    if not is_manager_authenticated():
        return False
    return True
