"""What a delete takes with it (DEL-1 to DEL-3).

One function, `collect`, works out the full set of records a delete removes. The preview counts
that set and the delete removes that set, so the dialog's counts can't differ from what happens.
"""

from dataclasses import dataclass, field

from sqlalchemy import ColumnElement, Connection, Table, delete, or_, select

from backend.app.errors import NotFound
from backend.app.tables import activities, contacts, deals, organizations, stage_changes

KINDS = {"organizations": organizations, "contacts": contacts, "deals": deals}


@dataclass
class DeleteSet:
    """The ids of every record one delete removes, the record itself included."""

    name: str = ""
    organizations: set[int] = field(default_factory=set)
    contacts: set[int] = field(default_factory=set)
    deals: set[int] = field(default_factory=set)
    activities: set[int] = field(default_factory=set)
    stage_changes: set[int] = field(default_factory=set)


def _ids(conn: Connection, table: Table, condition: ColumnElement[bool]) -> set[int]:
    return set(conn.execute(select(table.c.id).where(condition)).scalars())


def collect(conn: Connection, kind: str, record_id: int) -> DeleteSet:
    table = KINDS[kind]
    name = conn.execute(select(table.c.name).where(table.c.id == record_id)).scalar_one_or_none()
    if name is None:
        raise NotFound()
    found = DeleteSet(name=name)

    if kind == "organizations":
        found.organizations = {record_id}
        # DEL-1: its contacts and its deals.
        found.contacts = _ids(conn, contacts, contacts.c.organization_id == record_id)
        found.deals = _ids(conn, deals, deals.c.organization_id == record_id)
    elif kind == "contacts":
        found.contacts = {record_id}
    else:
        found.deals = {record_id}

    # DEL-2: a contact takes the deals they are the main contact on.
    if found.contacts:
        found.deals |= _ids(conn, deals, deals.c.contact_id.in_(found.contacts))

    # DEL-2 and DEL-3: activities logged on those contacts and deals, and the deals' stage changes.
    on_these = []
    if found.contacts:
        on_these.append(activities.c.contact_id.in_(found.contacts))
    if found.deals:
        on_these.append(activities.c.deal_id.in_(found.deals))
        found.stage_changes = _ids(conn, stage_changes, stage_changes.c.deal_id.in_(found.deals))
    if on_these:
        found.activities = _ids(conn, activities, or_(*on_these))
    return found


def preview(conn: Connection, kind: str, record_id: int) -> dict[str, str | int]:
    """The counts for the delete dialog: the linked records that go too, not the record itself."""
    found = collect(conn, kind, record_id)
    own = {"organizations": 0, "contacts": 0, "deals": 0}
    own[kind] = 1
    return {
        "name": found.name,
        "contacts": len(found.contacts) - own["contacts"],
        "deals": len(found.deals) - own["deals"],
        "activities": len(found.activities),
    }


def _remove(conn: Connection, table: Table, ids: set[int]) -> None:
    if ids:
        conn.execute(delete(table).where(table.c.id.in_(ids)))


def delete_record(conn: Connection, kind: str, record_id: int) -> None:
    """Remove the record and everything `collect` found. The caller's transaction makes it all or nothing."""
    found = collect(conn, kind, record_id)
    _remove(conn, activities, found.activities)
    _remove(conn, stage_changes, found.stage_changes)
    _remove(conn, deals, found.deals)
    _remove(conn, contacts, found.contacts)
    _remove(conn, organizations, found.organizations)
