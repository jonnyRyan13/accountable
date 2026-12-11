"""DEAL-1 to DEAL-7."""

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from backend.app import stages
from backend.tests.conftest import TODAY, SetToday
from backend.tests.helpers import (
    days,
    get_deal,
    make_contact,
    make_deal,
    make_org,
    patch_deal,
    stage_changes_of,
)


def test_usual_probabilities() -> None:
    assert stages.USUAL_PROBABILITY == {
        "New": 10,
        "Qualified": 25,
        "Proposal": 50,
        "Negotiation": 75,
        "Won": 100,
        "Lost": 0,
    }


def test_a_new_deal_starts_at_new_with_its_usual_probability(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    assert deal["stage"] == "New"
    assert deal["probability"] == 10


@pytest.mark.parametrize("stage,probability", list(stages.USUAL_PROBABILITY.items()))
def test_a_deal_added_at_a_stage_takes_its_probability(client: TestClient, stage: str, probability: int) -> None:
    deal = make_deal(client, make_org(client)["id"], stage=stage)
    assert deal["probability"] == probability


def test_changing_stage_sets_the_new_stages_probability(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    assert patch_deal(client, deal["id"], stage="Proposal")["probability"] == 50
    assert patch_deal(client, deal["id"], stage="Negotiation")["probability"] == 75


def test_a_hand_set_probability_is_kept_until_the_next_stage_change(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    assert patch_deal(client, deal["id"], probability=35)["probability"] == 35
    assert patch_deal(client, deal["id"], name="Renamed")["probability"] == 35
    assert patch_deal(client, deal["id"], stage="Qualified")["probability"] == 25


def test_a_probability_sent_with_a_stage_change_is_ignored(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    assert patch_deal(client, deal["id"], stage="Proposal", probability=99)["probability"] == 50


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_probability_cannot_be_edited_on_a_closed_deal(client: TestClient, stage: str) -> None:
    deal = make_deal(client, make_org(client)["id"], stage=stage)
    response = client.patch(f"/api/deals/{deal['id']}", json={"probability": 40})
    assert response.status_code == 422
    assert "probability" in response.json()["errors"]
    assert get_deal(client, deal["id"])["probability"] == stages.USUAL_PROBABILITY[stage]


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closing_sets_closed_on_and_keeps_the_expected_date(client: TestClient, stage: str) -> None:
    deal = make_deal(client, make_org(client)["id"], stage="Proposal", expected_close_date=days(20))
    closed = patch_deal(client, deal["id"], stage=stage)
    assert closed["closed_on"] == TODAY.isoformat()
    assert closed["close_date"] == TODAY.isoformat()
    assert closed["expected_close_date"] == days(20)
    assert closed["stage_before_close"] == "Proposal"
    assert closed["is_open"] is False


def test_reopening_restores_the_earlier_expected_date(client: TestClient, set_today: SetToday) -> None:
    deal = make_deal(client, make_org(client)["id"], stage="Negotiation", expected_close_date=days(20))
    patch_deal(client, deal["id"], stage="Won")
    set_today(TODAY + timedelta(days=3))
    reopened = patch_deal(client, deal["id"], stage="Proposal")
    assert reopened["closed_on"] is None
    assert reopened["stage_before_close"] is None
    assert reopened["close_date"] == days(20)
    assert reopened["probability"] == 50
    assert reopened["is_late"] is False
    edited = patch_deal(client, deal["id"], expected_close_date=days(45))
    assert edited["close_date"] == days(45)


def test_late_check(client: TestClient) -> None:
    org = make_org(client)["id"]
    assert make_deal(client, org, expected_close_date=days(-1))["is_late"] is True
    assert make_deal(client, org, expected_close_date=days(0))["is_late"] is False
    assert make_deal(client, org, expected_close_date=days(1))["is_late"] is False
    # A closed deal is never late.
    assert make_deal(client, org, expected_close_date=days(-9), stage="Won")["is_late"] is False


def test_the_list_carries_close_date_late_and_names(client: TestClient) -> None:
    org = make_org(client)["id"]
    contact = make_contact(client, organization_id=org)["id"]
    make_deal(client, org, name="Late one", expected_close_date=days(-2), contact_id=contact)
    listed = client.get("/api/deals").json()[0]
    assert listed["is_late"] is True
    assert listed["close_date"] == days(-2)
    assert listed["organization_name"] == "Northwind Traders"
    assert listed["contact_name"] == "Priya Raman"


def test_main_contact_must_be_at_the_deals_organization(client: TestClient) -> None:
    org = make_org(client)["id"]
    other = make_org(client, "Other Co")["id"]
    outsider = make_contact(client, "Sam Outsider", organization_id=other)["id"]
    response = client.post(
        "/api/deals",
        json={
            "name": "X",
            "organization_id": org,
            "contact_id": outsider,
            "value": 1,
            "expected_close_date": days(5),
        },
    )
    assert response.status_code == 422
    assert "contact_id" in response.json()["errors"]
    deal = make_deal(client, org)
    response = client.patch(f"/api/deals/{deal['id']}", json={"contact_id": outsider})
    assert response.status_code == 422


def test_changing_organization_clears_a_contact_from_the_old_one(client: TestClient) -> None:
    org = make_org(client)["id"]
    other = make_org(client, "Other Co")["id"]
    contact = make_contact(client, organization_id=org)["id"]
    deal = make_deal(client, org, contact_id=contact)
    assert deal["contact_name"] == "Priya Raman"
    moved = patch_deal(client, deal["id"], organization_id=other)
    assert moved["organization_id"] == other
    assert moved["contact_id"] is None


def test_changing_organization_keeps_a_contact_given_at_the_new_one(client: TestClient) -> None:
    org = make_org(client)["id"]
    other = make_org(client, "Other Co")["id"]
    new_contact = make_contact(client, "Dana Whitlock", organization_id=other)["id"]
    deal = make_deal(client, org)
    moved = patch_deal(client, deal["id"], organization_id=other, contact_id=new_contact)
    assert moved["contact_id"] == new_contact


def test_every_stage_change_is_recorded(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    patch_deal(client, deal["id"], stage="Qualified")
    patch_deal(client, deal["id"], stage="Won")
    patch_deal(client, deal["id"], name="No stage change here")
    changes = stage_changes_of(deal["id"])
    assert [(c["from_stage"], c["to_stage"]) for c in changes] == [
        ("New", "Qualified"),
        ("Qualified", "Won"),
    ]
    assert all(c["changed_at"].date() == TODAY for c in changes)
