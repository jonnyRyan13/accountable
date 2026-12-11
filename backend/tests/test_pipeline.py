"""PIPE-5 and PIPE-6: what the board shows."""

from datetime import timedelta

from fastapi.testclient import TestClient

from backend.app import seed, stages
from backend.tests.conftest import TODAY, SetToday
from backend.tests.helpers import Json, make_deal, make_org, move, patch_deal


def pipeline(client: TestClient) -> Json:
    response = client.get("/api/pipeline")
    assert response.status_code == 200
    body: Json = response.json()
    return body


def column(board: Json, stage: str) -> Json:
    found: Json = next(c for c in board["columns"] + board["closed"] if c["stage"] == stage)
    return found


def test_an_empty_board_has_every_column_and_zero_figures(client: TestClient) -> None:
    board = pipeline(client)
    assert [c["stage"] for c in board["columns"]] == stages.OPEN_STAGES
    assert [c["stage"] for c in board["closed"]] == ["Won", "Lost"]
    assert board["open"] == {"count": 0, "value": 0, "expected_revenue": 0}
    assert all(c["deals"] == [] and c["count"] == 0 and c["value"] == 0 for c in board["columns"])
    assert all(c["older_count"] == 0 for c in board["closed"])


def test_column_figures_and_board_figures(client: TestClient) -> None:
    org = make_org(client)["id"]
    make_deal(client, org, name="N1", value=10000)  # 10% -> 1,000
    make_deal(client, org, name="N2", value=5000, probability=40)  # 40% -> 2,000
    make_deal(client, org, name="P1", value=20000, stage="Proposal")  # 50% -> 10,000
    make_deal(client, org, name="G1", value=8000, stage="Negotiation")  # 75% -> 6,000
    make_deal(client, org, name="W1", value=99000, stage="Won")
    board = pipeline(client)

    new = column(board, "New")
    assert (new["count"], new["value"], new["expected_revenue"]) == (2, 15000, 3000)
    assert [d["name"] for d in new["deals"]] == ["N2", "N1"]
    assert column(board, "Qualified")["count"] == 0
    proposal = column(board, "Proposal")
    assert (proposal["count"], proposal["value"], proposal["expected_revenue"]) == (1, 20000, 10000)
    # Won and Lost aren't part of the open figures.
    assert board["open"] == {"count": 4, "value": 43000, "expected_revenue": 19000}


def test_expected_revenue_is_rounded_once_for_the_total_not_per_deal(client: TestClient) -> None:
    org = make_org(client)["id"]
    for name in ["A", "B", "C"]:
        make_deal(client, org, name=name, value=5, probability=50)  # 2.5 each, 7.5 together
    board = pipeline(client)
    assert column(board, "New")["expected_revenue"] == 8
    assert board["open"]["expected_revenue"] == 8


def test_deals_come_in_position_order(client: TestClient) -> None:
    org = make_org(client)["id"]
    deals = {name: make_deal(client, org, name=name, stage="Qualified") for name in ["A", "B", "C"]}
    move(client, deals["A"]["id"], "Qualified", 0)
    assert [d["name"] for d in column(pipeline(client), "Qualified")["deals"]] == ["A", "C", "B"]


def test_won_and_lost_show_the_last_30_days_and_count_the_older_ones(client: TestClient, set_today: SetToday) -> None:
    org = make_org(client)["id"]
    for days_ago, name, stage, value in [
        (45, "Old won", "Won", 1000),
        (30, "Just too old", "Won", 2000),
        (29, "Day thirty", "Won", 4000),
        (3, "Recent won", "Won", 8000),
        (60, "Old lost", "Lost", 500),
        (0, "Lost today", "Lost", 700),
    ]:
        set_today(TODAY - timedelta(days=days_ago))
        deal = make_deal(client, org, name=name, value=value)
        patch_deal(client, deal["id"], stage=stage)
    set_today(TODAY)
    board = pipeline(client)

    won = column(board, "Won")
    assert sorted(d["name"] for d in won["deals"]) == ["Day thirty", "Recent won"]
    assert (won["count"], won["value"], won["older_count"]) == (2, 12000, 2)
    lost = column(board, "Lost")
    assert [d["name"] for d in lost["deals"]] == ["Lost today"]
    assert (lost["count"], lost["value"], lost["older_count"]) == (1, 700, 1)
    assert board["open"]["count"] == 0


def test_cards_carry_what_the_board_shows(client: TestClient) -> None:
    org = make_org(client)["id"]
    make_deal(client, org, name="Late one", value=1234, expected_close_date=(TODAY - timedelta(days=2)).isoformat())
    card = column(pipeline(client), "New")["deals"][0]
    assert card["name"] == "Late one"
    assert card["organization_name"] == "Northwind Traders"
    assert card["value"] == 1234
    assert card["probability"] == 10
    assert card["is_late"] is True
    assert card["close_date"] == (TODAY - timedelta(days=2)).isoformat()


def test_the_sample_data_fills_every_column(client: TestClient) -> None:
    seed.reset()
    board = pipeline(client)
    assert all(c["count"] >= 3 for c in board["columns"])
    assert all(c["count"] >= 1 and c["older_count"] >= 1 for c in board["closed"])
    assert board["open"]["count"] == sum(c["count"] for c in board["columns"])
    assert board["open"]["value"] == sum(c["value"] for c in board["columns"])
