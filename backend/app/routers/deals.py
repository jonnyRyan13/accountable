"""Deals: the potential sales. The rules live in rules/deals.py."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection

from backend.app import auth, db
from backend.app.auth import Person
from backend.app.rules import deals as deal_rules
from backend.app.rules import deletes, who
from backend.app.rules import timeline as timeline_rules
from backend.app.schemas import DealFields, Move, Undo, refuse_emptied, require

router = APIRouter(prefix="/api/deals", tags=["deals"])

NEEDED = {
    "name": "Enter a name.",
    "organization_id": "Choose an organization.",
    "value": "Enter a value in US dollars.",
    "expected_close_date": "Enter the date you expect it to close.",
}


def _get(conn: Connection, deal_id: int) -> dict[str, Any]:
    """One deal, with the names of who added it and who last changed it (WHO-2). The list carries none."""
    return who.name_people(conn, deal_rules.get_deal(conn, deal_id))


@router.get("")
def list_deals() -> list[dict[str, Any]]:
    with db.begin() as conn:
        return deal_rules.list_deals(conn)


@router.post("", status_code=201)
def add_deal(body: DealFields, person: Annotated[Person, Depends(auth.current_person)]) -> dict[str, Any]:
    data = body.given()
    require(data, NEEDED)
    with db.begin() as conn:
        deal_id = deal_rules.create_deal(conn, data, person)
        return _get(conn, deal_id)


@router.get("/{deal_id}")
def get_deal(deal_id: int) -> dict[str, Any]:
    """One deal with its timeline (DEALS-3)."""
    with db.begin() as conn:
        deal = _get(conn, deal_id)
        deal["timeline"] = timeline_rules.for_deal(conn, deal_id)
        return deal


@router.patch("/{deal_id}")
def edit_deal(
    deal_id: int, body: DealFields, person: Annotated[Person, Depends(auth.current_person)]
) -> dict[str, Any]:
    data = body.given()
    refuse_emptied(data, NEEDED)
    with db.begin() as conn:
        deal_rules.update_deal(conn, deal_id, data, person)
        return _get(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: Move, person: Annotated[Person, Depends(auth.current_person)]) -> dict[str, Any]:
    """A drop on the pipeline board: the stage and the place in its column."""
    with db.begin() as conn:
        undo = deal_rules.move_deal(conn, deal_id, body.stage, body.index, person)
        return {"deal": _get(conn, deal_id), "undo": undo}


@router.post("/{deal_id}/undo-move")
def undo_move(deal_id: int, body: Undo, person: Annotated[Person, Depends(auth.current_person)]) -> dict[str, Any]:
    with db.begin() as conn:
        deal_rules.undo_move(conn, deal_id, body.model_dump(), person)
        return _get(conn, deal_id)


@router.get("/{deal_id}/delete-preview")
def delete_preview(deal_id: int) -> dict[str, Any]:
    with db.begin() as conn:
        return deletes.preview(conn, "deals", deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int) -> Response:
    with db.begin() as conn:
        deletes.delete_record(conn, "deals", deal_id)
    return Response(status_code=204)
