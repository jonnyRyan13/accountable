"""Accountable's own list of people: everyone who has signed in, with their name and email (WHO-4, WHO-5)."""

from collections.abc import Iterable

from sqlalchemy import Connection, select
from sqlalchemy.dialects import postgresql, sqlite

from backend.app.tables import people


def remember(conn: Connection, person_id: str, name: str | None, email: str) -> None:
    """Add the person, or refresh their name and email when either has changed."""
    known = conn.execute(select(people.c.name, people.c.email).where(people.c.id == person_id)).first()
    if known is not None and (known.name, known.email) == (name, email):
        return
    # One statement that adds or changes, so two first requests at once can't both add the person.
    insert = postgresql.insert if conn.dialect.name == "postgresql" else sqlite.insert
    details = {"name": name, "email": email}
    conn.execute(
        insert(people).values(id=person_id, **details).on_conflict_do_update(index_elements=[people.c.id], set_=details)
    )


def shown_name(name: str | None, email: str) -> str:
    """The text a person is shown by: their name, or their email when they have no name (WHO-4)."""
    return name or email


def shown_names(conn: Connection, person_ids: Iterable[str | None]) -> dict[str, str]:
    """The shown name of each of these people. Nobody (`None`) is left out."""
    wanted = {person_id for person_id in person_ids if person_id is not None}
    if not wanted:
        return {}
    rows = conn.execute(select(people).where(people.c.id.in_(wanted)))
    return {row.id: shown_name(row.name, row.email) for row in rows}
