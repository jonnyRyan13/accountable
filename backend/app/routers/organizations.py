"""Organizations: the companies we do business with."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Connection, Select, case, func, insert, select, update

from backend.app import auth, clock, db, stages
from backend.app.auth import Person
from backend.app.errors import NotFound
from backend.app.rules import deals as deal_rules
from backend.app.rules import deletes, who
from backend.app.schemas import OrganizationFields, refuse_emptied, require
from backend.app.tables import contacts, deals, organizations

router = APIRouter(prefix="/api/organizations", tags=["organizations"])

NAME_NEEDED = {"name": "Enter a name."}


def _select_organizations() -> Select[*tuple[Any, ...]]:  # the columns aren't known to the type checker
    """Organizations with the counts their table shows."""
    contact_count = select(func.count()).where(contacts.c.organization_id == organizations.c.id).scalar_subquery()
    is_open = deals.c.stage.in_(stages.OPEN_STAGES)
    open_deal_count = (
        select(func.coalesce(func.sum(case((is_open, 1), else_=0)), 0))
        .where(deals.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    open_value = (
        select(func.coalesce(func.sum(case((is_open, deals.c.value), else_=0)), 0))
        .where(deals.c.organization_id == organizations.c.id)
        .scalar_subquery()
    )
    return select(
        organizations,
        contact_count.label("contact_count"),
        open_deal_count.label("open_deal_count"),
        open_value.label("open_value"),
    )


def _get(conn: Connection, organization_id: int) -> dict[str, Any]:
    """One organization, with the names of who added it and who last changed it (WHO-2). The list carries none."""
    row = conn.execute(_select_organizations().where(organizations.c.id == organization_id)).first()
    if row is None:
        raise NotFound()
    return who.name_people(conn, dict(row._mapping))


@router.get("")
def list_organizations() -> list[dict[str, Any]]:
    with db.begin() as conn:
        rows = conn.execute(_select_organizations().order_by(organizations.c.name))
        return [dict(row._mapping) for row in rows]


@router.post("", status_code=201)
def add_organization(
    body: OrganizationFields, person: Annotated[Person, Depends(auth.current_person)]
) -> dict[str, Any]:
    data = body.given()
    require(data, NAME_NEEDED)
    with db.begin() as conn:
        result = conn.execute(
            insert(organizations).values(
                name=data["name"],
                website=data.get("website"),
                industry=data.get("industry"),
                notes=data.get("notes"),
                created_at=clock.now(),
                **who.added_by(person),
            )
        )
        key = result.inserted_primary_key
        assert key is not None  # an insert of one row always gives its key
        return _get(conn, key[0])


@router.get("/{organization_id}")
def get_organization(organization_id: int) -> dict[str, Any]:
    """One organization with its contacts and its deals (ORG-1)."""
    with db.begin() as conn:
        organization = _get(conn, organization_id)
        people = conn.execute(
            select(contacts).where(contacts.c.organization_id == organization_id).order_by(contacts.c.name)
        )
        organization["contacts"] = [dict(row._mapping) for row in people]
        organization["deals"] = deal_rules.list_deals(conn, deals.c.organization_id == organization_id)
        return organization


@router.patch("/{organization_id}")
def edit_organization(
    organization_id: int, body: OrganizationFields, person: Annotated[Person, Depends(auth.current_person)]
) -> dict[str, Any]:
    data = body.given()
    refuse_emptied(data, NAME_NEEDED)
    with db.begin() as conn:
        _get(conn, organization_id)
        if data:
            conn.execute(
                update(organizations)
                .where(organizations.c.id == organization_id)
                .values(**data, **who.changed_by(person))
            )
        return _get(conn, organization_id)


@router.get("/{organization_id}/delete-preview")
def delete_preview(organization_id: int) -> dict[str, Any]:
    with db.begin() as conn:
        return deletes.preview(conn, "organizations", organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int) -> Response:
    with db.begin() as conn:
        deletes.delete_record(conn, "organizations", organization_id)
    return Response(status_code=204)
