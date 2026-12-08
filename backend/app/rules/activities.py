"""Follow-ups: when one is overdue or coming up (ACT-1)."""

from datetime import date, timedelta
from typing import Any

COMING_UP_DAYS = 7


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """None without a follow-up date; otherwise done, overdue, coming_up or later.

    Today counts as coming up. Further than seven days ahead is later, and shows only in timelines.
    """
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=COMING_UP_DAYS):
        return "coming_up"
    return "later"


def activity_out(row: Any, today: date) -> dict[str, Any]:
    """An activity as the API returns it."""
    data = dict(row._mapping) if hasattr(row, "_mapping") else dict(row)
    data["follow_up_state"] = follow_up_state(data["follow_up_date"], data["done"], today)
    return data
