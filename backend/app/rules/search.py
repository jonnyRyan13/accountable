"""What the search box in the top bar finds (SEARCH-2, SEARCH-3, SEARCH-7)."""

import unicodedata
from typing import Any

from pydantic import BaseModel
from sqlalchemy import Connection, Select, select

from backend.app.tables import contacts, deals, organizations

MOST_PER_KIND = 5


class Result(BaseModel):
    id: int
    name: str
    # An organization's industry, a contact's organization or a deal's stage. Empty when there is none.
    detail: str


class Results(BaseModel):
    organizations: list[Result]
    contacts: list[Result]
    deals: list[Result]


def _folded(text: str) -> str:
    """Text as it is compared: "Straße" and "STRASSE" are the same, and so are the two ways to store "é"."""
    return unicodedata.normalize("NFC", text).casefold()


def _order(name: str) -> str:
    """Where a name sorts: by its letters without their accents, so "Émile" sits with the E names."""
    apart = unicodedata.normalize("NFKD", name)
    return "".join(char for char in apart if not unicodedata.combining(char)).casefold()


def _first_by_name(
    conn: Connection,
    query: Select[*tuple[Any, ...]],  # Any: columns of any type
    typed: str,
) -> list[Result]:
    """The first five of a kind whose name holds what was typed, in name order.

    `typed` is already folded. Case is ignored, and so is how an accent is stored.

    Matched and sorted here and not by the database, so the answer is the same on SQLite and Postgres
    (SEARCH-7): SQLite lowers only A to Z, and the two put names in a different order. It reads every name
    of the kind, which is fine for one team's records. `%` and `_` are plain letters here.
    """
    found = [
        Result(id=row.id, name=row.name, detail=row.detail or "")
        for row in conn.execute(query)
        if typed in _folded(row.name)
    ]
    found.sort(key=lambda result: (_order(result.name), result.name, result.id))
    return found[:MOST_PER_KIND]


def search(conn: Connection, q: str) -> Results:
    typed = _folded(q.strip())
    if not typed:
        return Results(organizations=[], contacts=[], deals=[])
    return Results(
        organizations=_first_by_name(
            conn,
            select(organizations.c.id, organizations.c.name, organizations.c.industry.label("detail")),
            typed,
        ),
        contacts=_first_by_name(
            conn,
            select(contacts.c.id, contacts.c.name, organizations.c.name.label("detail")).select_from(
                contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
            ),
            typed,
        ),
        # Every deal counts, Won and Lost too.
        deals=_first_by_name(conn, select(deals.c.id, deals.c.name, deals.c.stage.label("detail")), typed),
    )
