"""Who did what: the values a write adds to a row, and the names a page shows for them (WHO-1 to WHO-4)."""

from typing import Any

from sqlalchemy import Connection

from backend.app import clock
from backend.app.auth import Person
from backend.app.rules import people


def added_by(person: Person) -> dict[str, Any]:  # Any: column values of different types
    """What a new row records: who added it. "Last changed" stays empty until its first edit (WHO-3)."""
    return {"created_by": person.id}


def changed_by(person: Person) -> dict[str, Any]:  # Any: column values of different types
    """What a saved change records: who made it and when (WHO-1)."""
    return {"updated_by": person.id, "updated_at": clock.now()}


def name_people(conn: Connection, record: dict[str, Any]) -> dict[str, Any]:  # Any: a row as the API returns it
    """Give a record's page the names of who added it and who last changed it (WHO-2).

    A name is empty where nobody is recorded: on the sample data, and before a first edit (WHO-3, WHO-4).
    """
    names = people.shown_names(conn, [record["created_by"], record["updated_by"]])
    record["created_by_name"] = names.get(record["created_by"])
    record["updated_by_name"] = names.get(record["updated_by"])
    return record
