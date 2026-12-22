"""DEL-1 to DEL-4: what a delete takes with it."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, Table

from backend.app import db, tables
from backend.tests.helpers import (
    Json,
    make_activity,
    make_contact,
    make_deal,
    make_org,
    patch_deal,
    table_counts,
)


@pytest.fixture
def world(client: TestClient) -> dict[str, Json]:
    """Two organizations with contacts, deals, activities and stage changes."""
    org = make_org(client, "Northwind Traders")
    other = make_org(client, "Other Co")
    priya = make_contact(client, "Priya Raman", organization_id=org["id"])
    dana = make_contact(client, "Dana Whitlock", organization_id=org["id"])
    sam = make_contact(client, "Sam Other", organization_id=other["id"])
    renewal = make_deal(client, org["id"], "Renewal", contact_id=priya["id"])
    pilot = make_deal(client, org["id"], "Pilot")
    other_deal = make_deal(client, other["id"], "Other deal", contact_id=sam["id"])
    patch_deal(client, renewal["id"], stage="Qualified")
    patch_deal(client, renewal["id"], stage="Proposal")
    patch_deal(client, other_deal["id"], stage="Won")
    make_activity(client, contact_id=priya["id"])
    make_activity(client, contact_id=priya["id"])
    make_activity(client, contact_id=dana["id"])
    make_activity(client, deal_id=renewal["id"])
    make_activity(client, deal_id=pilot["id"])
    make_activity(client, deal_id=other_deal["id"])
    make_activity(client, contact_id=sam["id"])
    return {
        "org": org,
        "other": other,
        "priya": priya,
        "dana": dana,
        "sam": sam,
        "renewal": renewal,
        "pilot": pilot,
        "other_deal": other_deal,
    }


def test_deleting_a_deal_deletes_its_activities_and_stage_changes(client: TestClient, world: dict[str, Json]) -> None:
    before = table_counts()
    preview = client.get(f"/api/deals/{world['renewal']['id']}/delete-preview").json()
    assert preview == {"name": "Renewal", "contacts": 0, "deals": 0, "activities": 1}
    assert client.delete(f"/api/deals/{world['renewal']['id']}").status_code == 204
    after = table_counts()
    assert after["deals"] == before["deals"] - 1
    assert after["activities"] == before["activities"] - 1
    assert after["stage_changes"] == before["stage_changes"] - 2
    assert after["contacts"] == before["contacts"]


def test_deleting_a_contact_deletes_their_activities_and_their_deals(
    client: TestClient, world: dict[str, Json]
) -> None:
    before = table_counts()
    preview = client.get(f"/api/contacts/{world['priya']['id']}/delete-preview").json()
    # Two activities on the contact, one on the deal they are the main contact on.
    assert preview == {"name": "Priya Raman", "contacts": 0, "deals": 1, "activities": 3}
    assert client.delete(f"/api/contacts/{world['priya']['id']}").status_code == 204
    after = table_counts()
    assert after["contacts"] == before["contacts"] - 1
    assert after["deals"] == before["deals"] - 1
    assert after["activities"] == before["activities"] - 3
    assert after["stage_changes"] == before["stage_changes"] - 2
    assert after["organizations"] == before["organizations"]
    assert client.get(f"/api/deals/{world['renewal']['id']}").status_code == 404
    assert client.get(f"/api/deals/{world['pilot']['id']}").status_code == 200


def test_deleting_an_organization_deletes_everything_under_it(client: TestClient, world: dict[str, Json]) -> None:
    before = table_counts()
    preview = client.get(f"/api/organizations/{world['org']['id']}/delete-preview").json()
    assert preview == {"name": "Northwind Traders", "contacts": 2, "deals": 2, "activities": 5}
    assert client.delete(f"/api/organizations/{world['org']['id']}").status_code == 204
    assert table_counts() == {
        "organizations": before["organizations"] - 1,
        "contacts": before["contacts"] - 2,
        "deals": before["deals"] - 2,
        "activities": before["activities"] - 5,
        "people": before["people"],
        "stage_changes": before["stage_changes"] - 2,
    }
    # The other organization is untouched.
    assert client.get(f"/api/deals/{world['other_deal']['id']}").status_code == 200


def test_an_organizations_delete_follows_a_contact_to_a_deal_elsewhere(
    client: TestClient, world: dict[str, Json]
) -> None:
    """A contact who is the main contact on a deal at another organization takes that deal too."""
    with db.begin() as conn:
        conn.execute(
            tables.deals.update()
            .where(tables.deals.c.id == world["other_deal"]["id"])
            .values(contact_id=world["dana"]["id"])
        )
    preview = client.get(f"/api/organizations/{world['org']['id']}/delete-preview").json()
    assert preview["deals"] == 3
    assert preview["activities"] == 6
    before = table_counts()
    client.delete(f"/api/organizations/{world['org']['id']}")
    after = table_counts()
    assert before["deals"] - after["deals"] == preview["deals"]
    assert before["activities"] - after["activities"] == preview["activities"]
    assert before["contacts"] - after["contacts"] == preview["contacts"]


@pytest.mark.parametrize("kind,key", [("organizations", "org"), ("contacts", "priya"), ("deals", "renewal")])
def test_the_previews_counts_equal_the_records_removed(
    client: TestClient, world: dict[str, Json], kind: str, key: str
) -> None:
    record = world[key]
    before = table_counts()
    preview = client.get(f"/api/{kind}/{record['id']}/delete-preview").json()
    client.delete(f"/api/{kind}/{record['id']}")
    after = table_counts()
    own = {"organizations": 0, "contacts": 0, "deals": 0}
    own[kind] = 1
    assert before["contacts"] - after["contacts"] == preview["contacts"] + own["contacts"]
    assert before["deals"] - after["deals"] == preview["deals"] + own["deals"]
    assert before["activities"] - after["activities"] == preview["activities"]


def test_a_failed_delete_removes_nothing(
    client: TestClient, world: dict[str, Json], monkeypatch: pytest.MonkeyPatch
) -> None:
    from backend.app.rules import deletes

    original = deletes._remove

    def broken(conn: Connection, table: Table, ids: set[int]) -> None:
        if table.name == "contacts":
            raise RuntimeError("the disk fell over")
        return original(conn, table, ids)

    monkeypatch.setattr(deletes, "_remove", broken)
    before = table_counts()
    with pytest.raises(RuntimeError):
        client.delete(f"/api/organizations/{world['org']['id']}")
    assert table_counts() == before


def test_a_missing_record_is_a_404(client: TestClient) -> None:
    for kind in ["organizations", "contacts", "deals"]:
        assert client.delete(f"/api/{kind}/999").status_code == 404
        assert client.get(f"/api/{kind}/999/delete-preview").status_code == 404
        assert client.get(f"/api/{kind}/999").status_code == 404


def test_deleting_an_activity(client: TestClient, world: dict[str, Json]) -> None:
    activity = make_activity(client, deal_id=world["pilot"]["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404
