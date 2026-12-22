"""WHO-1 to WHO-4: who added a record, who last changed it and when, and where the names show."""

from datetime import timedelta

from fastapi.testclient import TestClient

from backend.tests.conftest import FIXED_NOW, TODAY, SetToday
from backend.tests.helpers import (
    Json,
    RealSignIn,
    days,
    get_deal,
    make_activity,
    make_contact,
    make_deal,
    make_org,
    move,
    patch_deal,
    supabase_token,
)

DANA, SAM = "Dana Okafor", "Sam Rivera"
TOMORROW = TODAY + timedelta(days=1)
NOON_TOMORROW = (FIXED_NOW + timedelta(days=1)).isoformat()


def page(client: TestClient, kind: str, record_id: int) -> Json:
    """A record's page: one organization, contact or deal."""
    response = client.get(f"/api/{kind}/{record_id}")
    assert response.status_code == 200, response.text
    body: Json = response.json()
    return body


def edit(client: TestClient, kind: str, record_id: int, **fields: object) -> Json:
    response = client.patch(f"/api/{kind}/{record_id}", json=fields)
    assert response.status_code == 200, response.text
    body: Json = response.json()
    return body


def only_entry(client: TestClient, contact_id: int) -> Json:
    """The one entry on a contact's timeline."""
    (entry,) = page(client, "contacts", contact_id)["timeline"]
    assert isinstance(entry, dict)
    return entry


def who(record: Json) -> tuple[str | None, str | None, str | None]:
    """Who added the record, who last changed it and when."""
    return record["created_by_name"], record["updated_by_name"], record["updated_at"]


def test_adding_an_organization_records_who_with_no_last_changed(client: TestClient) -> None:
    organization = make_org(client)

    assert who(page(client, "organizations", organization["id"])) == (DANA, None, None)


def test_editing_an_organization_records_who_changed_it_and_when_and_keeps_who_added_it(
    client: TestClient, sam: TestClient, set_today: SetToday
) -> None:
    organization = make_org(client)

    set_today(TOMORROW)
    edit(sam, "organizations", organization["id"], notes="Renews in March")

    assert who(page(client, "organizations", organization["id"])) == (DANA, SAM, NOON_TOMORROW)


def test_adding_a_contact_records_who_with_no_last_changed(client: TestClient) -> None:
    contact = make_contact(client)

    assert who(page(client, "contacts", contact["id"])) == (DANA, None, None)


def test_editing_a_contact_records_who_changed_it_and_when_and_keeps_who_added_it(
    client: TestClient, sam: TestClient, set_today: SetToday
) -> None:
    contact = make_contact(client)

    set_today(TOMORROW)
    edit(sam, "contacts", contact["id"], status="Qualified")

    assert who(page(client, "contacts", contact["id"])) == (DANA, SAM, NOON_TOMORROW)


def test_adding_a_deal_records_who_with_no_last_changed(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])

    assert who(get_deal(client, deal["id"])) == (DANA, None, None)


def test_editing_a_deal_records_who_changed_it_and_when_and_keeps_who_added_it(
    client: TestClient, sam: TestClient, set_today: SetToday
) -> None:
    deal = make_deal(client, make_org(client)["id"])

    set_today(TOMORROW)
    patch_deal(sam, deal["id"], value=25000)

    assert who(get_deal(client, deal["id"])) == (DANA, SAM, NOON_TOMORROW)


def test_a_move_counts_for_the_deal_moved_and_not_for_the_cards_that_shifted(
    client: TestClient, sam: TestClient, set_today: SetToday
) -> None:
    organization_id = make_org(client)["id"]
    stays = make_deal(client, organization_id, "Stays in New")
    shifts = make_deal(client, organization_id, "Shifts down in Qualified", stage="Qualified")
    moved = make_deal(client, organization_id, "Moved")

    set_today(TOMORROW)
    move(sam, moved["id"], "Qualified", index=0)

    assert who(get_deal(client, moved["id"])) == (DANA, SAM, NOON_TOMORROW)
    # One card closed the gap in the column the deal left, the other made room in the column it joined.
    assert who(get_deal(client, stays["id"])) == (DANA, None, None)
    assert who(get_deal(client, shifts["id"])) == (DANA, None, None)


def test_a_move_within_a_column_counts_for_the_deal_moved_only(client: TestClient, sam: TestClient) -> None:
    organization_id = make_org(client)["id"]
    lower = make_deal(client, organization_id, "Starts lower")
    upper = make_deal(client, organization_id, "Starts on top")

    move(sam, lower["id"], "New", index=0)

    assert who(get_deal(client, lower["id"]))[:2] == (DANA, SAM)
    assert who(get_deal(client, upper["id"])) == (DANA, None, None)


def test_adding_a_deal_does_not_count_as_a_change_to_the_cards_it_shifts(client: TestClient, sam: TestClient) -> None:
    organization_id = make_org(client)["id"]
    first = make_deal(client, organization_id, "First")

    make_deal(sam, organization_id, "Goes on top")

    assert who(get_deal(client, first["id"])) == (DANA, None, None)


def test_an_undo_of_a_move_counts_as_a_change_to_the_deal(
    client: TestClient, sam: TestClient, set_today: SetToday
) -> None:
    deal = make_deal(client, make_org(client)["id"])
    undo = move(client, deal["id"], "Proposal")["undo"]

    set_today(TOMORROW)
    response = sam.post(f"/api/deals/{deal['id']}/undo-move", json=undo)
    assert response.status_code == 200, response.text

    assert who(get_deal(client, deal["id"])) == (DANA, SAM, NOON_TOMORROW)


def test_a_stage_change_records_who_made_it_from_an_edit_and_from_a_move(client: TestClient, sam: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])

    patch_deal(sam, deal["id"], stage="Qualified")
    move(client, deal["id"], "Proposal")

    changes = [entry for entry in get_deal(client, deal["id"])["timeline"] if entry["kind"] == "stage_change"]
    assert [(change["to_stage"], change["changed_by_name"]) for change in changes] == [
        ("Proposal", DANA),
        ("Qualified", SAM),
    ]


def test_adding_an_activity_records_who_with_no_last_changed(client: TestClient) -> None:
    contact = make_contact(client)
    make_activity(client, contact_id=contact["id"])

    entry = only_entry(client, contact["id"])

    assert (entry["created_by_name"], entry["updated_by"], entry["updated_at"]) == (DANA, None, None)


def test_editing_an_activity_records_who_changed_it_and_when_and_keeps_who_added_it(
    client: TestClient, sam: TestClient, set_today: SetToday
) -> None:
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"])

    set_today(TOMORROW)
    edit(sam, "activities", activity["id"], description="Spoke about pricing and terms")

    entry = only_entry(client, contact["id"])
    assert (entry["created_by_name"], entry["updated_by"], entry["updated_at"]) == (DANA, "sam", NOON_TOMORROW)


def test_a_done_tick_on_a_follow_up_counts_as_a_change_to_the_activity(
    client: TestClient, sam: TestClient, set_today: SetToday
) -> None:
    contact = make_contact(client)
    activity = make_activity(client, contact_id=contact["id"], follow_up_date=days(3))

    set_today(TOMORROW)
    edit(sam, "activities", activity["id"], done=True)

    entry = only_entry(client, contact["id"])
    assert (entry["created_by_name"], entry["updated_by"], entry["updated_at"]) == (DANA, "sam", NOON_TOMORROW)


def test_a_timeline_names_who_added_each_activity(client: TestClient, sam: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    make_activity(client, deal_id=deal["id"], description="Dana's note")
    make_activity(sam, deal_id=deal["id"], description="Sam's call", type="Call")

    timeline = get_deal(client, deal["id"])["timeline"]

    assert {entry["description"]: entry["created_by_name"] for entry in timeline} == {
        "Dana's note": DANA,
        "Sam's call": SAM,
    }


def test_the_lists_the_tables_use_carry_no_names(client: TestClient, sam: TestClient) -> None:
    organization = make_org(client)
    contact = make_contact(client, organization_id=organization["id"])
    deal = make_deal(client, organization["id"], contact_id=contact["id"])
    for kind, record in (("organizations", organization), ("contacts", contact), ("deals", deal)):
        edit(sam, kind, record["id"], name="Renamed")

    rows = [row for kind in ("organizations", "contacts", "deals") for row in client.get(f"/api/{kind}").json()]
    # The rows a record's page lists under it are tables too.
    on_pages = page(client, "organizations", organization["id"])
    rows += on_pages["contacts"] + on_pages["deals"] + page(client, "contacts", contact["id"])["deals"]

    assert len(rows) == 6
    assert [key for row in rows for key in row if key.endswith("_by_name")] == []


def keys_in(answer: object) -> set[str]:
    """Every field name in an answer, however deep."""
    if isinstance(answer, dict):
        return set(answer) | {key for value in answer.values() for key in keys_in(value)}
    if isinstance(answer, list):
        return {key for item in answer for key in keys_in(item)}
    return set()


def test_the_dashboard_and_the_pipeline_carry_no_names(client: TestClient, sam: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    make_activity(sam, deal_id=deal["id"], follow_up_date=days(1))
    move(sam, deal["id"], "Qualified")

    for path in ("/api/dashboard", "/api/pipeline"):
        response = client.get(path)
        assert response.status_code == 200, response.text
        assert {key for key in keys_in(response.json()) if key.endswith("_by_name")} == set()


def test_a_record_still_carries_a_persons_name_when_they_no_longer_sign_in(client: TestClient, sam: TestClient) -> None:
    organization_id = make_org(sam)["id"]
    contact = make_contact(sam, organization_id=organization_id)
    deal = make_deal(sam, organization_id, contact_id=contact["id"])
    make_activity(sam, contact_id=contact["id"])
    patch_deal(sam, deal["id"], stage="Qualified")

    # Sam is gone; only Dana asks from here on.
    contact_page = page(client, "contacts", contact["id"])

    assert who(contact_page)[0] == SAM
    assert [entry.get("created_by_name") or entry.get("changed_by_name") for entry in contact_page["timeline"]] == [
        SAM,
        SAM,
    ]


def test_a_person_with_no_name_shows_by_their_email(real: RealSignIn) -> None:
    token = supabase_token(real.key, user_metadata={})
    added = real.ask("POST", "/api/organizations", token, json={"name": "Northwind Traders"})
    assert added.status_code == 201, added.text

    organization = real.ask("GET", f"/api/organizations/{added.json()['id']}", token).json()

    assert organization["created_by_name"] == "ada@accountable.example"
