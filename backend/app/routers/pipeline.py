"""The pipeline board: cards by column, column and board totals, older-deal counts."""

from typing import Any

from fastapi import APIRouter

from backend.app import db
from backend.app.rules import pipeline as pipeline_rules

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.get("")
def get_pipeline() -> dict[str, Any]:
    with db.begin() as conn:
        return pipeline_rules.board(conn)
