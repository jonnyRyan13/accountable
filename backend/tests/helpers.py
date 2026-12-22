"""Short ways to make records through the API, and to look into the database."""

import time
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.app import db, tables
from backend.tests.conftest import TODAY

Json = dict[str, Any]  # JSON from the API: any shape

SUPABASE_URL = "https://project.supabase.example"
PUBLISHABLE_KEY = "publishable-key-for-tests"


def bearer(token: str) -> dict[str, str]:
    """The header that carries a sign-in."""
    return {"Authorization": f"Bearer {token}"}


def signed_out(client: TestClient) -> TestClient:
    """The same app, asked by somebody with no sign-in."""
    return TestClient(client.app)


def new_key() -> ec.EllipticCurvePrivateKey:
    """A key pair made here, so a test signs its own tokens and nothing leaves the computer."""
    return ec.generate_private_key(ec.SECP256R1())


class OneKey:
    """Stands in for the fetch of the Supabase project's public keys: always answers with this one."""

    def __init__(self, public_key: ec.EllipticCurvePublicKey):
        self._key = jwt.PyJWK.from_dict(jwt.algorithms.ECAlgorithm.to_jwk(public_key, as_dict=True))

    def get_signing_key_from_jwt(self, _token: str) -> jwt.PyJWK:
        return self._key


def supabase_token(key: ec.EllipticCurvePrivateKey | str, *, algorithm: str = "ES256", **changes: object) -> str:
    """A token as Supabase signs one for Ada Byron. A claim set to `None` is left out."""
    now = int(time.time())
    claims: dict[str, object] = {
        "sub": "5f0c3a9e-0000-4000-8000-00000000ada1",
        "email": "ada@accountable.example",
        "aud": "authenticated",
        "iss": f"{SUPABASE_URL}/auth/v1",
        "iat": now,
        "exp": now + 3600,
        "user_metadata": {"name": "Ada Byron"},
        **changes,
    }
    given = {name: value for name, value in claims.items() if value is not None}
    return jwt.encode(given, key, algorithm=algorithm)


@dataclass(frozen=True)
class RealSignIn:
    """The app with the stand-in off, and the key pair its tokens are checked against."""

    client: TestClient
    key: ec.EllipticCurvePrivateKey

    def ask(self, method: str, path: str, token: str, **more: Any) -> Any:  # Any: passed on to the client
        return self.client.request(method, path, headers=bearer(token), **more)

    def me(self, **changes: object) -> Any:  # Any: the client's response
        """Ask who is signed in, with a token signed by the right key."""
        return self.ask("GET", "/api/me", supabase_token(self.key, algorithm="ES256", **changes))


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
