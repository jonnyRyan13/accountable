"""The deal rules: stage changes, close dates, reopening, the late check, positions, move and undo.

Every route that changes a deal goes through here, so the table, the form and the board can't disagree.
"""

from datetime import date
from typing import Any

from sqlalchemy import ColumnElement, Connection, Select, delete, insert, select, update

from backend.app import clock, stages
from backend.app.auth import Person
from backend.app.errors import FieldErrors, NotFound
from backend.app.rules import who
from backend.app.schemas import CANT_UNDO
from backend.app.tables import contacts, deals, organizations, stage_changes

# ---- Reading -------------------------------------------------------------------------------


def is_late(stage: str, expected_close_date: date, today: date) -> bool:
    """DEAL-5: an open deal is late when its expected close date is before today."""
    return stages.is_open(stage) and expected_close_date < today


def deal_out(row: Any, today: date) -> dict[str, Any]:
    """A deal as the API returns it, with its close date (DEAL-3) and whether it is late."""
    data = dict(row._mapping) if hasattr(row, "_mapping") else dict(row)
    open_ = stages.is_open(data["stage"])
    data["is_open"] = open_
    data["close_date"] = data["expected_close_date"] if open_ else data["closed_on"]
    data["is_late"] = is_late(data["stage"], data["expected_close_date"], today)
    return data


def select_deals() -> Select[*tuple[Any, ...]]:  # the columns aren't known to the type checker
    """Deals with the names the tables and pages show beside them."""
    contact_org = organizations.alias("contact_org")
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
        contacts.c.organization_id.label("contact_organization_id"),
        contact_org.c.name.label("contact_organization_name"),
    ).select_from(
        deals.join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .outerjoin(contact_org, contacts.c.organization_id == contact_org.c.id)
    )


def list_deals(conn: Connection, *conditions: ColumnElement[bool]) -> list[dict[str, Any]]:
    query = select_deals().order_by(deals.c.stage, deals.c.position, deals.c.id)
    for condition in conditions:
        query = query.where(condition)
    today = clock.today()
    return [deal_out(row, today) for row in conn.execute(query)]


def get_deal(conn: Connection, deal_id: int) -> dict[str, Any]:
    row = conn.execute(select_deals().where(deals.c.id == deal_id)).first()
    if row is None:
        raise NotFound()
    return deal_out(row, clock.today())


# ---- Positions (PIPE-2) --------------------------------------------------------------------


def _column(conn: Connection, stage: str, without: int | None = None) -> list[int]:
    """The ids of a stage's deals from the top of its column down."""
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if without is not None:
        query = query.where(deals.c.id != without)
    return list(conn.execute(query).scalars())


def _renumber(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def _place(conn: Connection, deal_id: int, stage: str, index: int) -> None:
    """Put a deal at an index in its stage's column and renumber the column."""
    ids = _column(conn, stage, without=deal_id)
    index = max(0, min(index, len(ids)))
    ids.insert(index, deal_id)
    _renumber(conn, ids)


# ---- Checks --------------------------------------------------------------------------------


def _check_organization(conn: Connection, organization_id: int) -> None:
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if found is None:
        raise FieldErrors({"organization_id": "Choose an organization."})


def _contact_is_at(conn: Connection, contact_id: int, organization_id: int) -> bool:
    found = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == contact_id)).first()
    return found is not None and found.organization_id == organization_id


def _check_contact(conn: Connection, contact_id: int | None, organization_id: int) -> None:
    """DEAL-6: a main contact must belong to the deal's organization."""
    if contact_id is not None and not _contact_is_at(conn, contact_id, organization_id):
        raise FieldErrors({"contact_id": "Choose a contact at this organization."})


# ---- Stage changes (DEAL-2 to DEAL-4, DEAL-7) ----------------------------------------------


def _stage_fields(deal: dict[str, Any], new_stage: str) -> dict[str, Any]:
    """The fields a change of stage sets. The expected close date is never touched (DEAL-3, DEAL-4)."""
    fields: dict[str, Any] = {
        "stage": new_stage,
        "probability": stages.USUAL_PROBABILITY[new_stage],
    }
    if stages.is_open(new_stage):
        fields["closed_on"] = None
        fields["stage_before_close"] = None
    else:
        fields["closed_on"] = clock.today()
        # Won straight to Lost (or back) keeps the open stage the deal first left.
        was_open = stages.is_open(deal["stage"])
        fields["stage_before_close"] = deal["stage"] if was_open else deal["stage_before_close"]
    return fields


def _record_stage_change(conn: Connection, deal_id: int, from_stage: str, to_stage: str, person: Person) -> int:
    result = conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=clock.now(), changed_by=person.id
        )
    )
    key = result.inserted_primary_key
    assert key is not None  # an insert of one row always gives its key
    change_id: int = key[0]
    return change_id


# ---- Add and edit --------------------------------------------------------------------------


def create_deal(conn: Connection, data: dict[str, Any], person: Person) -> int:
    stage = data.get("stage") or "New"
    _check_organization(conn, data["organization_id"])
    _check_contact(conn, data.get("contact_id"), data["organization_id"])

    probability = data.get("probability")
    if probability is None or not stages.is_open(stage):
        probability = stages.USUAL_PROBABILITY[stage]

    # A new deal goes to the top of its stage and the rest shift down.
    conn.execute(update(deals).where(deals.c.stage == stage).values(position=deals.c.position + 1))
    result = conn.execute(
        insert(deals).values(
            name=data["name"],
            organization_id=data["organization_id"],
            contact_id=data.get("contact_id"),
            stage=stage,
            value=data["value"],
            probability=probability,
            expected_close_date=data["expected_close_date"],
            closed_on=None if stages.is_open(stage) else clock.today(),
            stage_before_close=None,
            position=0,
            created_at=clock.now(),
            **who.added_by(person),
        )
    )
    key = result.inserted_primary_key
    assert key is not None  # an insert of one row always gives its key
    deal_id: int = key[0]
    return deal_id


def update_deal(conn: Connection, deal_id: int, changes: dict[str, Any], person: Person) -> None:
    deal = get_deal(conn, deal_id)
    values: dict[str, Any] = {}

    for simple in ("name", "value", "expected_close_date"):
        if simple in changes:
            values[simple] = changes[simple]

    organization_id = changes.get("organization_id", deal["organization_id"])
    if organization_id != deal["organization_id"]:
        _check_organization(conn, organization_id)
        values["organization_id"] = organization_id

    contact_sent = "contact_id" in changes and (
        changes["contact_id"] != deal["contact_id"] or "organization_id" in values
    )
    if contact_sent:
        _check_contact(conn, changes["contact_id"], organization_id)
        values["contact_id"] = changes["contact_id"]
    elif deal["contact_id"] is not None and not _contact_is_at(conn, deal["contact_id"], organization_id):
        # DEAL-6: the organization changed and the main contact isn't at the new one.
        if "organization_id" in values:
            values["contact_id"] = None

    new_stage = changes.get("stage") or deal["stage"]
    stage_changed = new_stage != deal["stage"]
    if stage_changed:
        # DEAL-2: the probability becomes the new stage's usual one, whatever the form sent.
        values.update(_stage_fields(deal, new_stage))
    elif changes.get("probability") is not None and changes["probability"] != deal["probability"]:
        if not deal["is_open"]:
            raise FieldErrors({"probability": "The probability of a won or lost deal can't be changed."})
        values["probability"] = changes["probability"]

    if values:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, **who.changed_by(person)))
    if stage_changed:
        _record_stage_change(conn, deal_id, deal["stage"], new_stage, person)
        # A deal that changes stage anywhere but the board goes to the top of its new stage.
        _renumber(conn, _column(conn, deal["stage"]))
        _place(conn, deal_id, new_stage, 0)


# ---- Move and undo (PIPE-3, PIPE-9) --------------------------------------------------------


def move_deal(conn: Connection, deal_id: int, stage: str, index: int, person: Person) -> dict[str, Any]:
    """A drop on the board. Returns what it changed, so the move can be undone.

    The move counts as a change to this deal only, not to the cards that shift to make room (WHO-1).
    """
    deal = get_deal(conn, deal_id)
    undo = {
        "stage": deal["stage"],
        "index": _column(conn, deal["stage"]).index(deal_id),
        "probability": deal["probability"],
        "expected_close_date": deal["expected_close_date"],
        "closed_on": deal["closed_on"],
        "stage_before_close": deal["stage_before_close"],
        "stage_change_id": None,
    }
    stage_fields = _stage_fields(deal, stage) if stage != deal["stage"] else {}
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**stage_fields, **who.changed_by(person)))
    if stage != deal["stage"]:
        undo["stage_change_id"] = _record_stage_change(conn, deal_id, deal["stage"], stage, person)
        _renumber(conn, _column(conn, deal["stage"]))
    _place(conn, deal_id, stage, index)
    return undo


def _check_undo(conn: Connection, deal: dict[str, Any], undo: dict[str, Any]) -> None:
    """Refuse an undo that isn't of the deal's latest move.

    A move to another stage wrote a stage change, and only that one may be removed (DEAL-7):
    it must be the deal's newest, and run from the stage being restored to the stage the deal is at.
    A move within a column wrote none, so its undo names none and keeps the stage.
    """
    refused = FieldErrors({"undo": CANT_UNDO})
    change_id = undo.get("stage_change_id")
    if undo["stage"] == deal["stage"]:
        if change_id is not None:
            raise refused
        return
    if change_id is None:
        raise refused
    latest = conn.execute(
        select(stage_changes).where(stage_changes.c.deal_id == deal["id"]).order_by(stage_changes.c.id.desc()).limit(1)
    ).first()
    if (
        latest is None
        or latest.id != change_id
        or latest.from_stage != undo["stage"]
        or latest.to_stage != deal["stage"]
    ):
        raise refused


def undo_move(conn: Connection, deal_id: int, undo: dict[str, Any], person: Person) -> None:
    """Put back everything a move changed, and remove the stage-change row it wrote.

    Who last changed the deal is not put back: the undo is itself a change, by whoever made it (WHO-1).
    """
    deal = get_deal(conn, deal_id)
    _check_undo(conn, deal, undo)
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            stage=undo["stage"],
            probability=undo["probability"],
            expected_close_date=undo["expected_close_date"],
            closed_on=undo["closed_on"],
            stage_before_close=undo["stage_before_close"],
            **who.changed_by(person),
        )
    )
    if undo.get("stage_change_id") is not None:
        conn.execute(
            delete(stage_changes).where(
                stage_changes.c.id == undo["stage_change_id"],
                stage_changes.c.deal_id == deal_id,
            )
        )
    if undo["stage"] != deal["stage"]:
        _renumber(conn, _column(conn, deal["stage"]))
    _place(conn, deal_id, undo["stage"], undo["index"])
