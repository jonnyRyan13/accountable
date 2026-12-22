"""Section 2's field rules and GEN-8: a 422 with a message per field."""

from typing import NoReturn

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response

from backend.tests.conftest import FIXED_NOW
from backend.tests.helpers import Json, bearer, days, make_contact, make_deal, make_org


def errors(response: Response) -> dict[str, str]:
    assert response.status_code == 422, response.text
    body: Json = response.json()
    assert all(isinstance(message, str) and message for message in body["errors"].values())
    field_errors: dict[str, str] = body["errors"]
    return field_errors


def test_an_organization_needs_a_name(client: TestClient) -> None:
    assert "name" in errors(client.post("/api/organizations", json={}))
    assert "name" in errors(client.post("/api/organizations", json={"name": "   "}))
    org = make_org(client)
    assert "name" in errors(client.patch(f"/api/organizations/{org['id']}", json={"name": ""}))


def test_an_industry_comes_from_the_list(client: TestClient) -> None:
    assert "industry" in errors(client.post("/api/organizations", json={"name": "X", "industry": "Wizardry"}))
    assert make_org(client, industry="Other")["industry"] == "Other"


def test_a_contact_needs_a_name_and_starts_as_a_lead(client: TestClient) -> None:
    assert "name" in errors(client.post("/api/contacts", json={"email": "a@b.co"}))
    contact = make_contact(client)
    assert contact["status"] == "Lead"
    assert contact["organization_id"] is None


@pytest.mark.parametrize("email", ["not-an-email", "a@b", "a b@c.com", "@c.com"])
def test_an_email_must_look_like_one(client: TestClient, email: str) -> None:
    assert "email" in errors(client.post("/api/contacts", json={"name": "X", "email": email}))


def test_a_good_or_empty_email_is_fine(client: TestClient) -> None:
    assert make_contact(client, email="priya@northwind.example")["email"] == "priya@northwind.example"
    assert make_contact(client, "No Email", email="")["email"] is None


def test_a_contacts_status_comes_from_the_list(client: TestClient) -> None:
    assert "status" in errors(client.post("/api/contacts", json={"name": "X", "status": "Prospect"}))
    assert make_contact(client, status="Customer")["status"] == "Customer"


def test_a_contacts_organization_must_exist(client: TestClient) -> None:
    assert "organization_id" in errors(client.post("/api/contacts", json={"name": "X", "organization_id": 999}))


def test_a_deal_needs_name_organization_value_and_date(client: TestClient) -> None:
    found = errors(client.post("/api/deals", json={}))
    assert {"name", "organization_id", "value", "expected_close_date"} <= set(found)


def test_a_deals_value_is_zero_or_more_and_whole(client: TestClient) -> None:
    org = make_org(client)["id"]
    base = {"name": "X", "organization_id": org, "expected_close_date": days(3)}
    assert "value" in errors(client.post("/api/deals", json={**base, "value": -1}))
    assert "value" in errors(client.post("/api/deals", json={**base, "value": 10.5}))
    assert "value" in errors(client.post("/api/deals", json={**base, "value": "lots"}))
    assert make_deal(client, org, value=0)["value"] == 0


@pytest.mark.parametrize("probability", [-1, 101, 50.5])
def test_probability_is_a_whole_number_from_0_to_100(client: TestClient, probability: float) -> None:
    org = make_org(client)["id"]
    body = {"name": "X", "organization_id": org, "value": 1, "expected_close_date": days(3), "probability": probability}
    assert "probability" in errors(client.post("/api/deals", json=body))


def test_probability_limits_are_allowed(client: TestClient) -> None:
    org = make_org(client)["id"]
    assert make_deal(client, org, probability=0)["probability"] == 0
    assert make_deal(client, org, probability=100)["probability"] == 100


def test_a_deals_stage_date_and_organization_must_be_real(client: TestClient) -> None:
    org = make_org(client)["id"]
    base = {"name": "X", "organization_id": org, "value": 1, "expected_close_date": days(3)}
    assert "stage" in errors(client.post("/api/deals", json={**base, "stage": "Maybe"}))
    assert "expected_close_date" in errors(client.post("/api/deals", json={**base, "expected_close_date": "soon"}))
    assert "organization_id" in errors(client.post("/api/deals", json={**base, "organization_id": 999}))


def test_an_activity_relates_to_exactly_one_contact_or_deal(client: TestClient) -> None:
    org = make_org(client)["id"]
    contact = make_contact(client, organization_id=org)["id"]
    deal = make_deal(client, org)["id"]
    base = {"type": "Call", "description": "Rang them"}
    assert "relates_to" in errors(client.post("/api/activities", json=base))
    assert "relates_to" in errors(client.post("/api/activities", json={**base, "contact_id": contact, "deal_id": deal}))
    assert client.post("/api/activities", json={**base, "contact_id": contact}).status_code == 201
    assert client.post("/api/activities", json={**base, "deal_id": deal}).status_code == 201
    assert "relates_to" in errors(client.post("/api/activities", json={**base, "deal_id": 999}))


def test_an_activity_needs_a_type_and_a_description(client: TestClient) -> None:
    contact = make_contact(client)["id"]
    found = errors(client.post("/api/activities", json={"contact_id": contact}))
    assert {"type", "description"} <= set(found)
    assert "type" in errors(
        client.post("/api/activities", json={"contact_id": contact, "type": "Fax", "description": "x"})
    )
    assert "description" in errors(
        client.post("/api/activities", json={"contact_id": contact, "type": "Note", "description": " "})
    )


def test_an_activity_defaults_to_now_and_not_done(client: TestClient) -> None:
    contact = make_contact(client)["id"]
    activity = client.post("/api/activities", json={"contact_id": contact, "type": "Note", "description": "x"}).json()
    assert activity["happened_at"] == FIXED_NOW.isoformat()
    assert activity["done"] is False
    assert activity["follow_up_date"] is None


def test_nothing_is_saved_when_a_form_is_wrong(client: TestClient) -> None:
    client.post("/api/organizations", json={"name": ""})
    assert client.get("/api/organizations").json() == []


# ---- Review findings 3, 4 and 5 --------------------------------------------------------------


@pytest.mark.parametrize(
    "typed,saved",
    [
        ("acme.com", "https://acme.com"),
        ("www.acme.com/about", "https://www.acme.com/about"),
        ("  acme.com  ", "https://acme.com"),
        ("https://acme.com", "https://acme.com"),
        ("http://acme.com", "http://acme.com"),
        ("HTTPS://Acme.com", "HTTPS://Acme.com"),
        ("", None),
    ],
)
def test_a_website_always_leaves_the_app(client: TestClient, typed: str, saved: str | None) -> None:
    org = make_org(client, website=typed)
    assert org["website"] == saved
    edited = client.patch(f"/api/organizations/{org['id']}", json={"website": typed})
    assert edited.json()["website"] == saved


@pytest.mark.parametrize("website", ["ftp://acme.com", "acme .com", "https://", "file:///etc/hosts"])
def test_a_website_that_is_not_a_web_address_is_refused(client: TestClient, website: str) -> None:
    assert "website" in errors(client.post("/api/organizations", json={"name": "X", "website": website}))


def test_a_done_follow_up_given_a_new_date_is_to_do_again(client: TestClient) -> None:
    contact = make_contact(client)
    activity = client.post(
        "/api/activities",
        json={
            "type": "Call",
            "description": "Ring back",
            "contact_id": contact["id"],
            "follow_up_date": days(-2),
        },
    ).json()
    path = f"/api/activities/{activity['id']}"
    assert client.patch(path, json={"done": True}).json()["done"] is True
    # Editing something else, or sending the same date, leaves it done.
    assert client.patch(path, json={"description": "Ring back later"}).json()["done"] is True
    assert client.patch(path, json={"follow_up_date": days(-2)}).json()["done"] is True
    # A new date makes it a follow-up to do again.
    moved = client.patch(path, json={"follow_up_date": days(3)}).json()
    assert (moved["done"], moved["follow_up_state"]) == (False, "coming_up")
    # Unless the same request says it is done.
    both = client.patch(path, json={"follow_up_date": days(5), "done": True}).json()
    assert both["done"] is True


def test_a_fault_in_the_backend_answers_in_json(app_env: None, monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient

    from backend.app.main import app
    from backend.app.rules import pipeline as pipeline_rules

    def broken(_conn: object) -> NoReturn:
        raise RuntimeError("boom")

    monkeypatch.setattr(pipeline_rules, "board", broken)
    with TestClient(app, raise_server_exceptions=False, headers=bearer("stand-in:dana")) as quiet:
        response = quiet.get("/api/pipeline")
    assert response.status_code == 500
    assert response.json() == {"detail": "Something went wrong in Accountable. Try again."}
