"""PIPE-3 and PIPE-9: moving a deal on the board, and taking the move back."""

from datetime import timedelta

from fastapi.testclient import TestClient
from httpx2 import Response

from backend.tests.conftest import TODAY, SetToday
from backend.tests.helpers import (
    Json,
    column,
    days,
    get_deal,
    make_deal,
    make_org,
    move,
    patch_deal,
    stage_changes_of,
)


def test_a_move_applies_the_deal_rules_and_returns_an_undo(client: TestClient) -> None:
    org = make_org(client)["id"]
    make_deal(client, org, name="Other")
    deal = make_deal(client, org, name="Mover", expected_close_date=days(12))
    patch_deal(client, deal["id"], probability=33)
    result = move(client, deal["id"], "Won", 0)
    moved = result["deal"]
    assert moved["stage"] == "Won"
    assert moved["probability"] == 100
    assert moved["closed_on"] == TODAY.isoformat()
    assert moved["stage_before_close"] == "New"
    undo = result["undo"]
    assert undo["stage"] == "New"
    assert undo["index"] == 0
    assert undo["probability"] == 33
    assert undo["expected_close_date"] == days(12)
    assert undo["closed_on"] is None
    assert undo["stage_before_close"] is None
    assert undo["stage_change_id"] == stage_changes_of(deal["id"])[0]["id"]


def test_a_move_within_a_column_writes_no_stage_change(client: TestClient) -> None:
    org = make_org(client)["id"]
    make_deal(client, org, name="Other")
    deal = make_deal(client, org, name="Mover")
    result = move(client, deal["id"], "New", 1)
    assert result["undo"]["stage_change_id"] is None
    assert stage_changes_of(deal["id"]) == []
    assert result["deal"]["probability"] == 10


def test_undo_restores_the_whole_record_and_removes_the_stage_change(client: TestClient) -> None:
    org = make_org(client)["id"]
    for name in ["A", "B"]:
        make_deal(client, org, name=name, stage="Negotiation")
    deal = make_deal(client, org, name="Mover", stage="Negotiation", expected_close_date=days(9))
    make_deal(client, org, name="C", stage="Negotiation")
    patch_deal(client, deal["id"], probability=80)
    original = get_deal(client, deal["id"])
    order = column(client, "Negotiation")
    assert order == ["C", "Mover", "B", "A"]

    result = move(client, deal["id"], "Won", 0)
    assert column(client, "Negotiation") == ["C", "B", "A"]

    response = client.post(f"/api/deals/{deal['id']}/undo-move", json=result["undo"])
    assert response.status_code == 200
    # The deal's page also carries its timeline, which the move routes don't return.
    assert original.pop("timeline") == []
    assert response.json() == original
    assert get_deal(client, deal["id"]) == {**original, "timeline": []}
    assert column(client, "Negotiation") == order
    assert stage_changes_of(deal["id"]) == []


def test_undo_of_a_reopen_closes_it_again_as_it_was(client: TestClient, set_today: SetToday) -> None:
    org = make_org(client)["id"]
    deal = make_deal(client, org, stage="Proposal")
    patch_deal(client, deal["id"], stage="Lost")
    closed = get_deal(client, deal["id"])
    set_today(TODAY + timedelta(days=2))
    result = move(client, deal["id"], "Qualified", 0)
    assert result["deal"]["closed_on"] is None
    client.post(f"/api/deals/{deal['id']}/undo-move", json=result["undo"])
    undone = get_deal(client, deal["id"])
    # The undo is itself a change, so "last changed" moves on; everything else is as it was.
    assert undone.pop("updated_at") != closed.pop("updated_at")
    assert undone == closed
    assert len(stage_changes_of(deal["id"])) == 1


def test_moving_a_missing_deal_is_a_404(client: TestClient) -> None:
    assert client.post("/api/deals/999/move", json={"stage": "Won", "index": 0}).status_code == 404


def test_a_move_to_a_stage_that_does_not_exist_is_refused(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Maybe", "index": 0})
    assert response.status_code == 422


# ---- The undo route keeps to the deal rules (review finding 2) ------------------------------


def _undo(client: TestClient, deal_id: int, undo: Json) -> Response:
    return client.post(f"/api/deals/{deal_id}/undo-move", json=undo)


def test_undo_refuses_a_stage_that_does_not_exist(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    undo = move(client, deal["id"], "Won")["undo"]
    assert _undo(client, deal["id"], {**undo, "stage": "Bogus"}).status_code == 422
    assert get_deal(client, deal["id"])["stage"] == "Won"
    # The pipeline and the dashboard still answer.
    assert client.get("/api/pipeline").status_code == 200
    assert client.get("/api/dashboard").status_code == 200


def test_undo_refuses_values_no_deal_can_have(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    undo = move(client, deal["id"], "Won")["undo"]
    wrongs: list[Json] = [
        {"probability": 500},
        {"probability": -1},
        {"closed_on": days(-3)},  # an open deal has no closed-on date
        {"stage_before_close": "Proposal"},
        {"stage_before_close": "Won"},
    ]
    for wrong in wrongs:
        assert _undo(client, deal["id"], {**undo, **wrong}).status_code == 422, wrong
    reopened = move(client, deal["id"], "New")["undo"]
    assert _undo(client, deal["id"], {**reopened, "closed_on": None}).status_code == 422
    assert get_deal(client, deal["id"])["stage"] == "New"


def test_undo_only_removes_the_stage_change_of_the_latest_move(client: TestClient) -> None:
    deal = make_deal(client, make_org(client)["id"])
    first = move(client, deal["id"], "Qualified")["undo"]
    second = move(client, deal["id"], "Proposal")["undo"]
    assert len(stage_changes_of(deal["id"])) == 2

    # The first move is no longer the latest, so its undo is refused.
    assert _undo(client, deal["id"], first).status_code == 422
    # Naming the older stage change, or none, doesn't get round it.
    assert _undo(client, deal["id"], {**second, "stage_change_id": first["stage_change_id"]}).status_code == 422
    assert _undo(client, deal["id"], {**second, "stage_change_id": None}).status_code == 422
    # Nor does an undo that keeps the stage but names a stage change to delete.
    same = {**second, "stage": "Proposal"}
    assert _undo(client, deal["id"], same).status_code == 422
    assert len(stage_changes_of(deal["id"])) == 2
    assert get_deal(client, deal["id"])["stage"] == "Proposal"

    # The latest move can still be undone, and then the one before it.
    assert _undo(client, deal["id"], second).status_code == 200
    assert _undo(client, deal["id"], first).status_code == 200
    assert stage_changes_of(deal["id"]) == []
    assert get_deal(client, deal["id"])["stage"] == "New"


def test_undo_of_a_move_within_a_column_still_works(client: TestClient) -> None:
    org = make_org(client)["id"]
    make_deal(client, org, name="Other")
    deal = make_deal(client, org, name="Mover")
    undo = move(client, deal["id"], "New", 1)["undo"]
    assert column(client, "New") == ["Other", "Mover"]
    assert _undo(client, deal["id"], undo).status_code == 200
    assert column(client, "New") == ["Mover", "Other"]
