"""Every figure on the dashboard (DASH-1 to DASH-6), worked out from the database each time."""

from collections.abc import Sequence
from datetime import date, timedelta
from typing import Any

from sqlalchemy import Connection, select

from backend.app import clock, stages
from backend.app.rules import pipeline as pipeline_rules
from backend.app.rules.activities import COMING_UP_DAYS, activity_out
from backend.app.tables import activities, contacts, deals, stage_changes

MONTHS_SHOWN = 6
RECENT_SHOWN = 6


def month_key(day: date) -> str:
    """2026-12, the month a day falls in."""
    return f"{day.year}-{day.month:02d}"


def last_months(today: date, count: int = MONTHS_SHOWN) -> list[str]:
    """This month and the ones before it, oldest first."""
    year, month = today.year, today.month
    keys = []
    for _ in range(count):
        keys.append(f"{year}-{month:02d}")
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return keys[::-1]


def months(all_deals: Sequence[Any], today: date) -> list[dict[str, Any]]:
    """Revenue won, deals won and deals lost in each of the last six months, by closed-on date."""
    by_month: dict[str, dict[str, Any]] = {  # each month holds its key, a str, and three int figures
        key: {"month": key, "revenue_won": 0, "deals_won": 0, "deals_lost": 0} for key in last_months(today)
    }
    for deal in all_deals:
        if deal.closed_on is None:
            continue
        month = by_month.get(month_key(deal.closed_on))
        if month is None:
            continue
        if deal.stage == "Won":
            month["revenue_won"] += deal.value
            month["deals_won"] += 1
        elif deal.stage == "Lost":
            month["deals_lost"] += 1
    return list(by_month.values())


def reached(deal: Any) -> int:
    """How far along the funnel a deal got, as a place in FUNNEL_STAGES.

    An open deal reaches its stage and a won one reaches Won. A lost deal reaches the stage it was
    lost from; one added straight into Lost has no such stage and counts in New only.
    """
    stage = deal.stage if deal.stage != "Lost" else (deal.stage_before_close or "New")
    return stages.FUNNEL_STAGES.index(stage)


def funnel(all_deals: Sequence[Any]) -> list[dict[str, Any]]:
    """Each stage's value: the total value of the deals that reached it or a later one."""
    values = [0] * len(stages.FUNNEL_STAGES)
    for deal in all_deals:
        for place in range(reached(deal) + 1):
            values[place] += deal.value
    return [{"stage": stage, "value": value} for stage, value in zip(stages.FUNNEL_STAGES, values, strict=True)]


def win_share(bands: list[dict[str, Any]]) -> int | None:
    """The share of the value entering the pipeline that is won, as a whole percentage."""
    entered, won = bands[0]["value"], bands[-1]["value"]
    return None if entered == 0 else round(won * 100 / entered)


def _names(conn: Connection) -> tuple[dict[int, str], dict[int, str]]:
    contact_names = {row.id: row.name for row in conn.execute(select(contacts.c.id, contacts.c.name))}
    deal_names = {row.id: row.name for row in conn.execute(select(deals.c.id, deals.c.name))}
    return contact_names, deal_names


def _named(entry: dict[str, Any], contact_names: dict[int, str], deal_names: dict[int, str]) -> dict[str, Any]:
    """Add the name of the contact or deal an entry belongs to, for its link."""
    contact_id: int | None = entry.get("contact_id")
    deal_id: int | None = entry.get("deal_id")
    entry["contact_name"] = None if contact_id is None else contact_names.get(contact_id)
    entry["deal_name"] = None if deal_id is None else deal_names.get(deal_id)
    return entry


def follow_ups(conn: Connection, today: date, names: tuple[dict[int, str], dict[int, str]]) -> dict[str, Any]:
    """Follow-ups not done: overdue, oldest first, then coming up, soonest first (DASH-6)."""
    rows = conn.execute(
        select(activities)
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=COMING_UP_DAYS),
        )
        # Overdue dates all come before today and coming-up ones after, so one order by date does both.
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    items = [_named(activity_out(row, today), *names) for row in rows]
    return {
        "overdue": sum(1 for item in items if item["follow_up_state"] == "overdue"),
        "coming_up": sum(1 for item in items if item["follow_up_state"] == "coming_up"),
        "items": items,
    }


def recent(conn: Connection, today: date, names: tuple[dict[int, str], dict[int, str]]) -> list[dict[str, Any]]:
    """The latest six activities and stage changes together (DASH-5)."""
    entries: list[dict[str, Any]] = []
    latest_activities = conn.execute(
        select(activities).order_by(activities.c.happened_at.desc(), activities.c.id.desc()).limit(RECENT_SHOWN)
    )
    for row in latest_activities:
        entry = activity_out(row, today)
        entry["kind"] = "activity"
        entry["when"] = entry["happened_at"]
        entries.append(_named(entry, *names))
    latest_changes = conn.execute(
        select(stage_changes).order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc()).limit(RECENT_SHOWN)
    )
    for row in latest_changes:
        entries.append(
            _named(
                {
                    "kind": "stage_change",
                    "id": row.id,
                    "deal_id": row.deal_id,
                    "contact_id": None,
                    "from_stage": row.from_stage,
                    "to_stage": row.to_stage,
                    "when": row.changed_at,
                },
                *names,
            )
        )
    entries.sort(key=lambda entry: (entry["when"], entry["id"]), reverse=True)
    return entries[:RECENT_SHOWN]


def dashboard(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    all_deals = conn.execute(
        select(deals.c.stage, deals.c.value, deals.c.probability, deals.c.closed_on, deals.c.stage_before_close)
    ).all()

    by_month = months(all_deals, today)
    this_month, last_month = by_month[-1], by_month[-2]
    open_deals = [
        {"value": deal.value, "probability": deal.probability} for deal in all_deals if stages.is_open(deal.stage)
    ]
    # The same sums as the pipeline page, so the two can't disagree.
    open_figures = pipeline_rules.figures(open_deals)
    bands = funnel(all_deals)
    names = _names(conn)

    return {
        "today": today,
        "figures": {
            "revenue_won": this_month["revenue_won"],
            "revenue_won_last_month": last_month["revenue_won"],
            "deals_won": this_month["deals_won"],
            "deals_won_last_month": last_month["deals_won"],
            "open_value": open_figures["value"],
            "expected_revenue": open_figures["expected_revenue"],
            "open_count": open_figures["count"],
        },
        "months": by_month,
        "funnel": bands,
        "win_share": win_share(bands),
        "follow_ups": follow_ups(conn, today, names),
        "recent": recent(conn, today, names),
    }
