"""Timelines: activities and stage changes as one list, newest first (TIME-1, CON-3)."""

from typing import Any

from sqlalchemy import Connection, or_, select

from backend.app import clock
from backend.app.rules import people
from backend.app.rules.activities import activity_out
from backend.app.tables import activities, deals, stage_changes


def _timeline(conn: Connection, contact_id: int | None, deal_names: dict[int, str | None]) -> list[dict[str, Any]]:
    """Activities on the contact and on these deals, and the deals' stage changes.

    deal_names maps each deal's id to the name its entries carry: None on the deal's own page.
    """
    today = clock.today()
    deal_ids = list(deal_names)
    conditions = []
    if contact_id is not None:
        conditions.append(activities.c.contact_id == contact_id)
    if deal_ids:
        conditions.append(activities.c.deal_id.in_(deal_ids))

    entries: list[dict[str, Any]] = []
    if conditions:
        for row in conn.execute(select(activities).where(or_(*conditions))):
            entry = activity_out(row, today)
            entry["kind"] = "activity"
            entry["when"] = entry["happened_at"]
            entry["deal_name"] = deal_names.get(entry["deal_id"])
            entries.append(entry)
    if deal_ids:
        for row in conn.execute(select(stage_changes).where(stage_changes.c.deal_id.in_(deal_ids))):
            entries.append(
                {
                    "kind": "stage_change",
                    "id": row.id,
                    "deal_id": row.deal_id,
                    "deal_name": deal_names[row.deal_id],
                    "from_stage": row.from_stage,
                    "to_stage": row.to_stage,
                    "when": row.changed_at,
                    "changed_by": row.changed_by,
                }
            )
    _name_people(conn, entries)
    # Newest first; of two at the same moment, the one entered later.
    entries.sort(key=lambda entry: (entry["when"], entry["id"]), reverse=True)
    return entries


def _name_people(conn: Connection, entries: list[dict[str, Any]]) -> None:
    """Give each entry the name of who added the activity or made the stage change (WHO-2).

    The name is empty on an entry from the sample data (WHO-4).
    """
    names = people.shown_names(conn, [entry.get("created_by") or entry.get("changed_by") for entry in entries])
    for entry in entries:
        if entry["kind"] == "activity":
            entry["created_by_name"] = names.get(entry["created_by"])
        else:
            entry["changed_by_name"] = names.get(entry["changed_by"])


def for_deal(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    return _timeline(conn, None, {deal_id: None})


def for_contact(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    """The contact's own activities, plus everything on the deals they are the main contact on (CON-3)."""
    rows = conn.execute(select(deals.c.id, deals.c.name).where(deals.c.contact_id == contact_id))
    return _timeline(conn, contact_id, {row.id: row.name for row in rows})
