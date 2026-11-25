import os

from flask import Blueprint, render_template, jsonify, request, session

from backend.supabase_client import supabase
from backend.services.project_service import refresh_project_task_metrics
from backend.services.manager_auth import (
    manager_credentials_configured,
    verify_manager_credentials,
    is_manager_authenticated,
)

dashboard_bp = Blueprint("dashboard", __name__)


def _get_project_rows(table_name, project_id):
    """Fetch records belonging to one project."""
    try:
        response = (
            supabase
            .table(table_name)
            .select("*")
            .eq("project_id", project_id)
            .execute()
        )
        return response.data or []

    except Exception as error:
        print(
            f"Dashboard lookup error ({table_name}) "
            f"for project {project_id}:",
            error,
        )
        return []


def _get_dynamic_risk(project_id):
    """Load the currently saved dynamic-risk record."""
    try:
        response = (
            supabase
            .table("project_dynamic_risk")
            .select("risk_level, risk_score, risk_trend")
            .eq("project_id", project_id)
            .limit(1)
            .execute()
        )

        rows = response.data or []
        return rows[0] if rows else None

    except Exception as error:
        print(
            f"Dashboard dynamic-risk lookup error "
            f"for project {project_id}:",
            error,
        )
        return None


def _normalise_risk(value, fallback="Low"):
    """Handle plain labels and list-like labels returned by the database."""
    if value is None:
        return fallback

    if isinstance(value, (list, tuple)):
        value = value[0] if value else fallback

    value = str(value).strip()

    if value.startswith("[") and value.endswith("]"):
        value = value[1:-1].strip().strip("'\"")

    return value or fallback


def _load_dashboard_data():
    """Load projects and calculate their current dashboard metrics."""

    try:
        response = (
            supabase
            .table("projects")
            .select("*")
            .order("id", desc=True)
            .execute()
        )

        projects = response.data or []

    except Exception as error:
        print("Dashboard error:", error)
        projects = []

    counts = {
        "Low": 0,
        "Medium": 0,
        "High": 0,
        "Critical": 0,
    }

    for project in projects:
        project_id = project.get("id")

        if project_id is None:
            continue

        # Refresh task execution metrics.
        try:
            metrics = refresh_project_task_metrics(project_id)

            if isinstance(metrics, dict):
                project.update(metrics)

        except Exception as error:
            print(
                f"Unable to refresh metrics for project "
                f"{project_id}:",
                error,
            )

        # Calculate team size from saved members and task assignments.
        team_members = _get_project_rows(
            "project_team_members",
            project_id,
        )

        # Older project snapshots may contain team members in project_details
        # even if the membership rows were not created at the time.
        if not team_members:
            details = project.get("project_details") or {}
            if isinstance(details, str):
                try:
                    import json
                    details = json.loads(details)
                except (TypeError, ValueError):
                    details = {}
            if isinstance(details, dict):
                team_members = details.get("team_members") or []

        tasks = _get_project_rows(
            "Tasks",
            project_id,
        )

        employee_ids = {
            str(member.get("employee_id")).strip()
            for member in team_members
            if member.get("employee_id") is not None
            and str(member.get("employee_id")).strip()
        }

        for task in tasks:
            employee_id = str(
                task.get("assigned_to") or ""
            ).strip()

            if employee_id:
                employee_ids.add(employee_id)

        project["team_size"] = len(employee_ids)

        # Prefer dynamic risk over initial prediction.
        dynamic_risk = _get_dynamic_risk(project_id)

        if (
            dynamic_risk
            and dynamic_risk.get("risk_level") is not None
        ):
            current_risk = dynamic_risk["risk_level"]
        else:
            current_risk = project.get("predicted_risk", "Low")

        current_risk = _normalise_risk(current_risk)

        project["current_risk"] = current_risk

        project["dynamic_risk_score"] = (
            dynamic_risk.get("risk_score")
            if dynamic_risk
            else None
        )

        project["risk_trend"] = (
            dynamic_risk.get("risk_trend")
            if dynamic_risk
            else None
        )

        if current_risk in counts:
            counts[current_risk] += 1

    return projects, counts


# Single-manager authentication for the React manager workspace.
@dashboard_bp.route("/api/manager/login", methods=["POST"])
def manager_login_api():
    if not manager_credentials_configured():
        return jsonify({
            "success": False,
            "error": "Manager credentials are not configured on the server.",
        }), 503

    data = request.get_json(silent=True) or {}
    username = str(data.get("username") or "").strip()
    password = data.get("password") or ""

    if not verify_manager_credentials(username, password):
        return jsonify({
            "success": False,
            "error": "Invalid manager username or password.",
        }), 401

    # Replace any previous session state after successful authentication.
    session.clear()
    session["manager_authenticated"] = True
    session["manager_username"] = username
    session.permanent = True

    return jsonify({
        "success": True,
        "username": username,
        "message": "Manager login successful.",
    }), 200


@dashboard_bp.route("/api/manager/auth/status", methods=["GET"])
def manager_auth_status_api():
    return jsonify({
        "authenticated": is_manager_authenticated(),
        "username": session.get("manager_username")
        if is_manager_authenticated() else None,
    }), 200


@dashboard_bp.route("/api/manager/logout", methods=["POST"])
def manager_logout_api():
    session.clear()
    return jsonify({
        "success": True,
        "message": "Logged out successfully.",
    }), 200


# Existing HTML dashboard route.
@dashboard_bp.route("/dashboard")
def dashboard():
    projects, counts = _load_dashboard_data()

    return render_template(
        "dashboard.html",
        projects=projects,
        counts=counts,
    )


# New JSON endpoint for React.
@dashboard_bp.route("/api/dashboard", methods=["GET"])
def dashboard_api():
    if not is_manager_authenticated():
        return jsonify({
            "success": False,
            "error": "Manager login is required.",
        }), 401

    try:
        projects, counts = _load_dashboard_data()

        return jsonify({
            "success": True,
            "projects": projects,
            "counts": counts,
            "total_projects": len(projects),
        }), 200

    except Exception as error:
        print("Dashboard API error:", error)

        return jsonify({
            "success": False,
            "error": "Unable to load dashboard data.",
        }), 500