"""The dashboard: every figure in one response, worked out fresh each time (DASH-7)."""

from typing import Any

from fastapi import APIRouter

from backend.app import db
from backend.app.rules import dashboard as dashboard_rules

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("")
def get_dashboard() -> dict[str, Any]:
    with db.begin() as conn:
        return dashboard_rules.dashboard(conn)
