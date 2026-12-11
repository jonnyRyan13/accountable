"""Short ways to make records through the API, and to look into the database."""

from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.app import db, tables
from backend.tests.conftest import TODAY

Json = dict[str, Any]  # JSON from the API: any shape


def days(n: int) -> str:
    return (TODAY + timedelta(days=n)).isoformat()


def make_org(client: TestClient, name: str = "Northwind Traders", **fields: object) -> Json:
    response = client.post("/api/organizations", json={"name": name, **fields})
    assert response.status_code == 201, response.text
    answer: Json = response.json()
    return answer


def make_contact(client: TestClient, name: str = "Priya Raman", **fields: object) -> Json:
    response = client.post("/api/contacts", json={"name": name, **fields})
    assert response.status_code == 201, response.text
    answer: Json = response.json()
    return answer


def make_deal(client: TestClient, organization_id: int, name: str = "Northwind renewal", **fields: object) -> Json:
    body = {
        "name": name,
        "organization_id": organization_id,
        "value": 10000,
        "expected_close_date": days(30),
        **fields,
    }
    response = client.post("/api/deals", json=body)
    assert response.status_code == 201, response.text
    answer: Json = response.json()
    return answer


def make_activity(client: TestClient, **fields: object) -> Json:
    body = {"type": "Note", "description": "Spoke about pricing", **fields}
    response = client.post("/api/activities", json=body)
    assert response.status_code == 201, response.text
    answer: Json = response.json()
    return answer


def patch_deal(client: TestClient, deal_id: int, **fields: object) -> Json:
    response = client.patch(f"/api/deals/{deal_id}", json=fields)
    assert response.status_code == 200, response.text
    answer: Json = response.json()
    return answer


def get_deal(client: TestClient, deal_id: int) -> Json:
    response = client.get(f"/api/deals/{deal_id}")
    assert response.status_code == 200, response.text
    answer: Json = response.json()
    return answer


def move(client: TestClient, deal_id: int, stage: str, index: int = 0) -> Json:
    response = client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "index": index})
    assert response.status_code == 200, response.text
    answer: Json = response.json()
    return answer


def column(client: TestClient, stage: str) -> list[str]:
    """The names of the deals at a stage, in position order."""
    deals = [d for d in client.get("/api/deals").json() if d["stage"] == stage]
    return [d["name"] for d in sorted(deals, key=lambda d: d["position"])]


def table_counts() -> dict[str, int]:
    """How many rows each table holds, read straight from the database."""
    with db.begin() as conn:
        return {
            table.name: conn.execute(select(func.count()).select_from(table)).scalar_one()
            for table in tables.metadata.sorted_tables
        }


def stage_changes_of(deal_id: int) -> list[dict[str, Any]]:  # table rows: a value of any column type
    with db.begin() as conn:
        rows = conn.execute(
            select(tables.stage_changes)
            .where(tables.stage_changes.c.deal_id == deal_id)
            .order_by(tables.stage_changes.c.id)
        )
        return [dict(row._mapping) for row in rows]
