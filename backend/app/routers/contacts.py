"""Contacts: the people we deal with, including leads and customers."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection, Select, insert, select, update

from backend.app import auth, clock, db
from backend.app.auth import Person
from backend.app.errors import FieldErrors, NotFound
from backend.app.rules import deals as deal_rules
from backend.app.rules import deletes, who
from backend.app.rules import timeline as timeline_rules
from backend.app.schemas import ContactFields, refuse_emptied, require
from backend.app.tables import contacts, deals, organizations

router = APIRouter(prefix="/api/contacts", tags=["contacts"])

NAME_NEEDED = {"name": "Enter a name."}


def _select_contacts() -> Select[*tuple[Any, ...]]:  # the columns aren't known to the type checker
    return select(contacts, organizations.c.name.label("organization_name")).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )


def _get(conn: Connection, contact_id: int) -> dict[str, Any]:
    """One contact, with the names of who added it and who last changed it (WHO-2). The list carries none."""
    row = conn.execute(_select_contacts().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise NotFound()
    return who.name_people(conn, dict(row._mapping))


def _check_organization(conn: Connection, data: dict[str, Any]) -> None:
    organization_id = data.get("organization_id")
    if organization_id is None:
        return
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if found is None:
        raise FieldErrors({"organization_id": "Choose an organization from the list."})


@router.get("")
def list_contacts() -> list[dict[str, Any]]:
    with db.begin() as conn:
        rows = conn.execute(_select_contacts().order_by(contacts.c.name))
        return [dict(row._mapping) for row in rows]


@router.post("", status_code=201)
def add_contact(body: ContactFields, person: Annotated[Person, Depends(auth.current_person)]) -> dict[str, Any]:
    data = body.given()
    require(data, NAME_NEEDED)
    with db.begin() as conn:
        _check_organization(conn, data)
        result = conn.execute(
            insert(contacts).values(
                name=data["name"],
                email=data.get("email"),
                phone=data.get("phone"),
                job_title=data.get("job_title"),
                organization_id=data.get("organization_id"),
                status=data.get("status") or "Lead",
                created_at=clock.now(),
                **who.added_by(person),
            )
        )
        key = result.inserted_primary_key
        assert key is not None  # an insert of one row always gives its key
        return _get(conn, key[0])


@router.get("/{contact_id}")
def get_contact(contact_id: int) -> dict[str, Any]:
    """One contact with the deals they are the main contact on and their timeline (CON-2, CON-3)."""
    with db.begin() as conn:
        contact = _get(conn, contact_id)
        contact["deals"] = deal_rules.list_deals(conn, deals.c.contact_id == contact_id)
        contact["timeline"] = timeline_rules.for_contact(conn, contact_id)
        return contact


@router.patch("/{contact_id}")
def edit_contact(
    contact_id: int, body: ContactFields, person: Annotated[Person, Depends(auth.current_person)]
) -> dict[str, Any]:
    data = body.given()
    refuse_emptied(data, {**NAME_NEEDED, "status": "Choose Lead, Qualified or Customer."})
    with db.begin() as conn:
        _get(conn, contact_id)
        _check_organization(conn, data)
        if data:
            conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**data, **who.changed_by(person)))
        return _get(conn, contact_id)


@router.get("/{contact_id}/delete-preview")
def delete_preview(contact_id: int) -> dict[str, Any]:
    with db.begin() as conn:
        return deletes.preview(conn, "contacts", contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int) -> Response:
    with db.begin() as conn:
        deletes.delete_record(conn, "contacts", contact_id)
    return Response(status_code=204)
