"""Search: organizations, contacts and deals by part of a name (SEARCH-2)."""

from fastapi import APIRouter

from backend.app import db
from backend.app.rules import search as search_rules

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("")
def search(q: str = "") -> search_rules.Results:
    with db.begin() as conn:
        return search_rules.search(conn, q)
