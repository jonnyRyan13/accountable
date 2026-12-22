"""Activities: notes, calls and emails logged on a contact or a deal, with optional follow-ups."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection, delete, insert, select, update

from backend.app import auth, clock, db
from backend.app.auth import Person
from backend.app.errors import FieldErrors, NotFound
from backend.app.rules import who
from backend.app.rules.activities import activity_out
from backend.app.schemas import ActivityFields, refuse_emptied, require
from backend.app.tables import activities, contacts, deals

router = APIRouter(prefix="/api/activities", tags=["activities"])

NEEDED = {"type": "Choose Note, Call or Email.", "description": "Say what happened."}
ONE_OF = "An activity belongs to one contact or one deal."


def _get(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise NotFound()
    return activity_out(row, clock.today())


def _check_relates_to(conn: Connection, data: dict[str, Any]) -> None:
    """Exactly one of a contact and a deal, and it must exist."""
    contact_id, deal_id = data.get("contact_id"), data.get("deal_id")
    if (contact_id is None) == (deal_id is None):
        raise FieldErrors({"relates_to": ONE_OF})
    table, record_id = (contacts, contact_id) if contact_id is not None else (deals, deal_id)
    if conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is None:
        raise FieldErrors({"relates_to": ONE_OF})


@router.post("", status_code=201)
def log_activity(body: ActivityFields, person: Annotated[Person, Depends(auth.current_person)]) -> dict[str, Any]:
    data = body.given()
    require(data, NEEDED)
    with db.begin() as conn:
        _check_relates_to(conn, data)
        result = conn.execute(
            insert(activities).values(
                type=data["type"],
                contact_id=data.get("contact_id"),
                deal_id=data.get("deal_id"),
                description=data["description"],
                happened_at=data.get("happened_at") or clock.now(),
                follow_up_date=data.get("follow_up_date"),
                done=bool(data.get("done")) and data.get("follow_up_date") is not None,
                **who.added_by(person),
            )
        )
        key = result.inserted_primary_key
        assert key is not None  # an insert of one row always gives its key
        return _get(conn, key[0])


@router.patch("/{activity_id}")
def edit_activity(
    activity_id: int, body: ActivityFields, person: Annotated[Person, Depends(auth.current_person)]
) -> dict[str, Any]:
    """Edit an activity, or tick its follow-up done: either counts as a change to it (WHO-1).

    What it relates to can't be changed.
    """
    data = body.given()
    refuse_emptied(data, {**NEEDED, "happened_at": "Enter when it happened."})
    values = {key: data[key] for key in ("type", "description", "happened_at", "follow_up_date", "done") if key in data}
    with db.begin() as conn:
        current = _get(conn, activity_id)
        follow_up = values.get("follow_up_date", current["follow_up_date"])
        if "done" in values:
            values["done"] = bool(values["done"])
        elif follow_up != current["follow_up_date"]:
            # A follow-up given a new date is to be done again.
            values["done"] = False
        if follow_up is None:
            # Done only means something on an activity with a follow-up date.
            values["done"] = False
        if values:
            conn.execute(
                update(activities).where(activities.c.id == activity_id).values(**values, **who.changed_by(person))
            )
        return _get(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int) -> Response:
    with db.begin() as conn:
        _get(conn, activity_id)
        conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
