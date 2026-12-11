"""What the pipeline board shows (PIPE-5, PIPE-6)."""

from datetime import timedelta
from typing import Any

from sqlalchemy import Connection

from backend.app import clock, stages
from backend.app.rules import deals as deal_rules

CLOSED_DAYS_SHOWN = 30


def expected_revenue(deals: list[dict[str, Any]]) -> int:
    """Each deal's value times its probability of close, added up, then rounded once (halves go up).

    frontend/src/lib/board.ts works it out the same way, so the two can't disagree.
    """
    hundredths: int = sum(deal["value"] * deal["probability"] for deal in deals)
    return (hundredths + 50) // 100


def figures(deals: list[dict[str, Any]]) -> dict[str, int]:
    return {
        "count": len(deals),
        "value": sum(deal["value"] for deal in deals),
        "expected_revenue": expected_revenue(deals),
    }


def board(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    by_stage: dict[str, list[dict[str, Any]]] = {stage: [] for stage in stages.STAGES}
    for deal in deal_rules.list_deals(conn):  # already in position order within each stage
        by_stage[deal["stage"]].append(deal)

    columns = [{"stage": stage, **figures(by_stage[stage]), "deals": by_stage[stage]} for stage in stages.OPEN_STAGES]

    # Won and Lost show the deals closed in the last 30 days, with a count of the older ones.
    # Today and the 29 days before it.
    cutoff = today - timedelta(days=CLOSED_DAYS_SHOWN - 1)
    closed = []
    for stage in stages.CLOSED_STAGES:
        recent = [deal for deal in by_stage[stage] if deal["closed_on"] and deal["closed_on"] >= cutoff]
        closed.append(
            {
                "stage": stage,
                "count": len(recent),
                "value": sum(deal["value"] for deal in recent),
                "older_count": len(by_stage[stage]) - len(recent),
                "deals": recent,
            }
        )

    open_deals = [deal for stage in stages.OPEN_STAGES for deal in by_stage[stage]]
    return {"open": figures(open_deals), "columns": columns, "closed": closed}
