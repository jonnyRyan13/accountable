"""PIPE-2: a deal's place in its column."""

from fastapi.testclient import TestClient

from backend.app import db
from backend.tests.helpers import column, make_deal, make_org, move, patch_deal


def test_a_new_deal_goes_to_the_top(client: TestClient) -> None:
    org = make_org(client)["id"]
    for name in ["A", "B", "C"]:
        make_deal(client, org, name=name)
    assert column(client, "New") == ["C", "B", "A"]


def test_a_drop_at_any_index_renumbers_the_column(client: TestClient) -> None:
    org = make_org(client)["id"]
    deals = {name: make_deal(client, org, name=name) for name in ["A", "B", "C", "D"]}
    assert column(client, "New") == ["D", "C", "B", "A"]
    move(client, deals["A"]["id"], "New", 1)
    assert column(client, "New") == ["D", "A", "C", "B"]
    move(client, deals["D"]["id"], "New", 3)
    assert column(client, "New") == ["A", "C", "B", "D"]
    positions = sorted(d["position"] for d in client.get("/api/deals").json())
    assert positions == [0, 1, 2, 3]


def test_a_drop_in_another_column_lands_where_it_was_dropped(client: TestClient) -> None:
    org = make_org(client)["id"]
    for name in ["Q1", "Q2", "Q3"]:
        make_deal(client, org, name=name, stage="Qualified")
    mover = make_deal(client, org, name="Mover")
    make_deal(client, org, name="Stays")
    move(client, mover["id"], "Qualified", 2)
    assert column(client, "Qualified") == ["Q3", "Q2", "Mover", "Q1"]
    assert column(client, "New") == ["Stays"]
    assert [d["position"] for d in client.get("/api/deals").json() if d["stage"] == "New"] == [0]


def test_an_index_past_the_end_goes_to_the_bottom(client: TestClient) -> None:
    org = make_org(client)["id"]
    make_deal(client, org, name="A", stage="Proposal")
    mover = make_deal(client, org, name="Mover")
    move(client, mover["id"], "Proposal", 99)
    assert column(client, "Proposal") == ["A", "Mover"]


def test_order_survives_a_reload(client: TestClient) -> None:
    org = make_org(client)["id"]
    deals = {name: make_deal(client, org, name=name) for name in ["A", "B", "C"]}
    move(client, deals["A"]["id"], "New", 0)
    db.dispose()  # as a restart would: every connection is closed and reopened
    assert column(client, "New") == ["A", "C", "B"]


def test_a_stage_change_in_the_form_goes_to_the_top(client: TestClient) -> None:
    org = make_org(client)["id"]
    make_deal(client, org, name="Q1", stage="Qualified")
    deal = make_deal(client, org, name="Edited")
    patch_deal(client, deal["id"], stage="Qualified")
    assert column(client, "Qualified") == ["Edited", "Q1"]
