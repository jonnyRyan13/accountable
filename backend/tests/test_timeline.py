"""TIME-1 and CON-3: what a deal's and a contact's timeline hold."""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from backend.tests.conftest import FIXED_NOW, TODAY
from backend.tests.helpers import Json, get_deal, make_activity, make_contact, make_deal, make_org, move, patch_deal


def at(hours_ago: float) -> str:
    return (FIXED_NOW - timedelta(hours=hours_ago)).isoformat()


def contact_page(client: TestClient, contact_id: int) -> Json:
    response = client.get(f"/api/contacts/{contact_id}")
    assert response.status_code == 200
    body: Json = response.json()
    return body


def test_a_new_deal_has_an_empty_timeline(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    assert get_deal(client, deal["id"])["timeline"] == []


def test_a_deals_timeline_mixes_activities_and_stage_changes_newest_first(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from backend.app import clock

    deal = make_deal(client, make_org(client)["id"])
    make_activity(client, deal_id=deal["id"], description="Oldest note", happened_at=at(30))
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW - timedelta(hours=20))
    patch_deal(client, deal["id"], stage="Qualified")
    make_activity(client, deal_id=deal["id"], type="Call", description="Middle call", happened_at=at(10))
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW - timedelta(hours=5))
    move(client, deal["id"], "Proposal")
    make_activity(client, deal_id=deal["id"], type="Email", description="Newest email", happened_at=at(1))

    timeline = get_deal(client, deal["id"])["timeline"]
    assert [entry["kind"] for entry in timeline] == ["activity", "stage_change", "activity", "stage_change", "activity"]
    assert [entry.get("description") or f"{entry['from_stage']}>{entry['to_stage']}" for entry in timeline] == [
        "Newest email",
        "Qualified>Proposal",
        "Middle call",
        "New>Qualified",
        "Oldest note",
    ]
    whens = [datetime.fromisoformat(entry["when"]) for entry in timeline]
    assert whens == sorted(whens, reverse=True)
    assert timeline[0]["type"] == "Email"
    assert timeline[1]["deal_id"] == deal["id"]


def test_entries_at_the_same_moment_keep_the_later_one_first(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    first = make_activity(client, deal_id=deal["id"], description="First", happened_at=at(2))
    second = make_activity(client, deal_id=deal["id"], description="Second", happened_at=at(2))
    assert [e["id"] for e in get_deal(client, deal["id"])["timeline"]] == [second["id"], first["id"]]


def test_a_deals_timeline_holds_only_its_own_entries(client: TestClient) -> None:
    org = make_org(client)["id"]
    contact = make_contact(client, organization_id=org)
    deal = make_deal(client, org, contact_id=contact["id"])
    other = make_deal(client, org, name="Other deal", contact_id=contact["id"])
    make_activity(client, deal_id=deal["id"], description="Mine")
    make_activity(client, deal_id=other["id"], description="Theirs")
    make_activity(client, contact_id=contact["id"], description="On the contact")
    patch_deal(client, other["id"], stage="Won")
    assert [e["description"] for e in get_deal(client, deal["id"])["timeline"]] == ["Mine"]


def test_follow_ups_carry_their_state_in_the_timeline(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    make_activity(
        client, deal_id=deal["id"], description="Chase", follow_up_date=(TODAY - timedelta(days=1)).isoformat()
    )
    entry = get_deal(client, deal["id"])["timeline"][0]
    assert entry["follow_up_state"] == "overdue"
    assert entry["done"] is False


def test_a_contacts_timeline_adds_the_deals_they_are_main_contact_on(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """CON-3."""
    from backend.app import clock

    org = make_org(client)["id"]
    contact = make_contact(client, organization_id=org)
    colleague = make_contact(client, name="Someone Else", organization_id=org)
    deal = make_deal(client, org, name="Their deal", contact_id=contact["id"])
    not_theirs = make_deal(client, org, name="Colleague's deal", contact_id=colleague["id"])
    no_contact = make_deal(client, org, name="No contact deal")

    make_activity(client, contact_id=contact["id"], description="On the contact", happened_at=at(8))
    make_activity(client, deal_id=deal["id"], description="On their deal", happened_at=at(6))
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW - timedelta(hours=4))
    patch_deal(client, deal["id"], stage="Proposal")
    make_activity(client, deal_id=not_theirs["id"], description="Not theirs")
    make_activity(client, deal_id=no_contact["id"], description="Nobody's")
    make_activity(client, contact_id=colleague["id"], description="On the colleague")
    patch_deal(client, not_theirs["id"], stage="Lost")

    timeline = contact_page(client, contact["id"])["timeline"]
    assert [(e["kind"], e.get("description"), e["deal_name"]) for e in timeline] == [
        ("stage_change", None, "Their deal"),
        ("activity", "On their deal", "Their deal"),
        ("activity", "On the contact", None),
    ]
    assert timeline[0]["deal_id"] == deal["id"]
    assert (timeline[0]["from_stage"], timeline[0]["to_stage"]) == ("New", "Proposal")
    assert timeline[1]["deal_id"] == deal["id"]
    assert timeline[2]["contact_id"] == contact["id"]


def test_a_deal_leaves_the_contacts_timeline_when_its_main_contact_changes(client: TestClient) -> None:
    org = make_org(client)["id"]
    contact = make_contact(client, organization_id=org)
    colleague = make_contact(client, name="Someone Else", organization_id=org)
    deal = make_deal(client, org, contact_id=contact["id"])
    make_activity(client, deal_id=deal["id"], description="On the deal")
    assert len(contact_page(client, contact["id"])["timeline"]) == 1
    patch_deal(client, deal["id"], contact_id=colleague["id"])
    assert contact_page(client, contact["id"])["timeline"] == []
    assert len(contact_page(client, colleague["id"])["timeline"]) == 1


def test_an_undone_move_leaves_no_entry(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    undo = move(client, deal["id"], "Won")["undo"]
    assert len(get_deal(client, deal["id"])["timeline"]) == 1
    assert client.post(f"/api/deals/{deal['id']}/undo-move", json=undo).status_code == 200
    assert get_deal(client, deal["id"])["timeline"] == []


def test_editing_and_deleting_an_activity_shows_in_the_timeline(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    activity = make_activity(client, deal_id=deal["id"], description="Before")
    client.patch(f"/api/activities/{activity['id']}", json={"description": "After", "type": "Call"})
    entry = get_deal(client, deal["id"])["timeline"][0]
    assert (entry["description"], entry["type"]) == ("After", "Call")
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert get_deal(client, deal["id"])["timeline"] == []
