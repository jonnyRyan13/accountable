"""DASH-1 to DASH-6: every figure on the dashboard."""

from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from backend.app import clock, seed
from backend.tests.conftest import FIXED_NOW, TODAY, SetToday
from backend.tests.helpers import Json, make_activity, make_contact, make_deal, make_org, move, patch_deal


def dashboard(client: TestClient) -> Json:
    response = client.get("/api/dashboard")
    assert response.status_code == 200
    body: Json = response.json()
    return body


def close(
    client: TestClient,
    set_today: SetToday,
    org: int,
    name: str,
    value: int,
    stage: str,
    on: date,
    via: str | None = None,
) -> Json:
    """Add a deal and close it on a given day, optionally from a later stage than New."""
    set_today(on)
    deal = make_deal(client, org, name=name, value=value)
    if via:
        patch_deal(client, deal["id"], stage=via)
    patch_deal(client, deal["id"], stage=stage)
    set_today(TODAY)
    return deal


def funnel(board: Json) -> dict[str, int]:
    return {band["stage"]: band["value"] for band in board["funnel"]}


def test_an_empty_database_gives_zeros_not_errors(client: TestClient) -> None:
    board = dashboard(client)
    assert board["today"] == TODAY.isoformat()
    assert board["figures"] == {
        "revenue_won": 0,
        "revenue_won_last_month": 0,
        "deals_won": 0,
        "deals_won_last_month": 0,
        "open_value": 0,
        "expected_revenue": 0,
        "open_count": 0,
    }
    assert [m["month"] for m in board["months"]] == ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]
    assert all((m["revenue_won"], m["deals_won"], m["deals_lost"]) == (0, 0, 0) for m in board["months"])
    assert funnel(board) == {"New": 0, "Qualified": 0, "Proposal": 0, "Negotiation": 0, "Won": 0}
    assert board["win_share"] is None
    assert board["follow_ups"] == {"overdue": 0, "coming_up": 0, "items": []}
    assert board["recent"] == []


def test_the_four_figures(client: TestClient, set_today: SetToday) -> None:
    """DASH-1."""
    org = make_org(client)["id"]
    close(client, set_today, org, "Won this month", 10000, "Won", date(2026, 6, 2))
    close(client, set_today, org, "Won today", 5000, "Won", TODAY)
    close(client, set_today, org, "Lost this month", 70000, "Lost", date(2026, 6, 3))
    close(client, set_today, org, "Won last month", 8000, "Won", date(2026, 5, 20))
    close(client, set_today, org, "Won long ago", 900, "Won", date(2026, 3, 1))
    make_deal(client, org, name="Open new", value=20000)  # 10% -> 2,000
    make_deal(client, org, name="Open proposal", value=10000, stage="Proposal")  # 50% -> 5,000

    assert dashboard(client)["figures"] == {
        "revenue_won": 15000,
        "revenue_won_last_month": 8000,
        "deals_won": 2,
        "deals_won_last_month": 1,
        "open_value": 30000,
        "expected_revenue": 7000,
        "open_count": 2,
    }


def test_the_open_figures_are_the_pipelines(client: TestClient) -> None:
    org = make_org(client)["id"]
    for value, probability in [(5, 50), (5, 50), (5, 50), (1234, 33)]:
        make_deal(client, org, value=value, probability=probability)
    figures = dashboard(client)["figures"]
    pipeline = client.get("/api/pipeline").json()["open"]
    assert (figures["open_value"], figures["expected_revenue"], figures["open_count"]) == (
        pipeline["value"],
        pipeline["expected_revenue"],
        pipeline["count"],
    )


def test_six_months_by_the_month_a_deal_closed(client: TestClient, set_today: SetToday) -> None:
    """DASH-2 and DASH-3."""
    org = make_org(client)["id"]
    close(client, set_today, org, "Last day of May", 1000, "Won", date(2026, 5, 31))
    close(client, set_today, org, "First day of June", 2000, "Won", date(2026, 6, 1))
    close(client, set_today, org, "June again", 4000, "Won", date(2026, 6, 10))
    close(client, set_today, org, "Lost in June", 9999, "Lost", date(2026, 6, 5))
    close(client, set_today, org, "Lost in January", 9999, "Lost", date(2026, 1, 1))
    close(client, set_today, org, "Won in January", 8000, "Won", date(2026, 1, 31))
    close(client, set_today, org, "Too long ago", 16000, "Won", date(2025, 12, 31))
    make_deal(client, org, name="Still open")

    months = {m["month"]: (m["revenue_won"], m["deals_won"], m["deals_lost"]) for m in dashboard(client)["months"]}
    assert months == {
        "2026-01": (8000, 1, 1),
        "2026-02": (0, 0, 0),
        "2026-03": (0, 0, 0),
        "2026-04": (0, 0, 0),
        "2026-05": (1000, 1, 0),
        "2026-06": (6000, 2, 1),
    }


def test_the_six_months_cross_a_new_year(client: TestClient, set_today: SetToday) -> None:
    org = make_org(client)["id"]
    close(client, set_today, org, "December win", 500, "Won", date(2025, 12, 15))
    set_today(date(2026, 2, 10))
    board = dashboard(client)
    assert [m["month"] for m in board["months"]] == ["2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]
    assert board["months"][3]["revenue_won"] == 500
    # January is last month, and nothing was won in it.
    assert board["figures"]["revenue_won_last_month"] == 0


def test_a_reopened_deal_no_longer_counts_as_won(client: TestClient, set_today: SetToday) -> None:
    org = make_org(client)["id"]
    deal = close(client, set_today, org, "Won then reopened", 3000, "Won", date(2026, 6, 4))
    assert dashboard(client)["figures"]["revenue_won"] == 3000
    patch_deal(client, deal["id"], stage="Negotiation")
    board = dashboard(client)
    assert board["figures"]["revenue_won"] == 0
    assert board["months"][-1]["deals_won"] == 0
    assert board["figures"]["open_value"] == 3000


def test_the_funnel_counts_each_deal_up_to_the_stage_it_reached(client: TestClient, set_today: SetToday) -> None:
    """DASH-4."""
    org = make_org(client)["id"]
    make_deal(client, org, name="Open in New", value=1000)
    make_deal(client, org, name="Open in Proposal", value=2000, stage="Proposal")
    won = make_deal(client, org, name="Won", value=4000)
    move(client, won["id"], "Won")
    close(client, set_today, org, "Lost from Negotiation", 8000, "Lost", TODAY, via="Negotiation")
    close(client, set_today, org, "Lost from New", 16000, "Lost", TODAY)
    make_deal(client, org, name="Added straight into Lost", value=32000, stage="Lost")

    board = dashboard(client)
    assert funnel(board) == {
        "New": 63000,  # every deal
        "Qualified": 14000,  # Proposal + Won + lost from Negotiation
        "Proposal": 14000,
        "Negotiation": 12000,  # Won + lost from Negotiation
        "Won": 4000,
    }
    assert [band["stage"] for band in board["funnel"]] == ["New", "Qualified", "Proposal", "Negotiation", "Won"]
    assert board["win_share"] == 6  # 4,000 of 63,000


def test_the_funnel_follows_a_deal_that_is_reopened_and_moved_back(client: TestClient) -> None:
    org = make_org(client)["id"]
    deal = make_deal(client, org, value=500, stage="Negotiation")
    patch_deal(client, deal["id"], stage="Lost")
    assert funnel(dashboard(client))["Negotiation"] == 500
    patch_deal(client, deal["id"], stage="Qualified")
    assert funnel(dashboard(client)) == {"New": 500, "Qualified": 500, "Proposal": 0, "Negotiation": 0, "Won": 0}


def test_recent_activity_is_the_latest_six_of_both_kinds(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    """DASH-5."""
    org = make_org(client)["id"]
    contact = make_contact(client, organization_id=org)
    deal = make_deal(client, org, name="Recent deal")

    def hours_ago(hours: int) -> str:
        return (FIXED_NOW - timedelta(hours=hours)).isoformat()

    for hours in [70, 60, 50, 40]:
        make_activity(client, deal_id=deal["id"], description=f"Deal note {hours}", happened_at=hours_ago(hours))
    make_activity(client, contact_id=contact["id"], type="Call", description="Contact call", happened_at=hours_ago(30))
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW - timedelta(hours=20))
    patch_deal(client, deal["id"], stage="Qualified")
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW)
    make_activity(client, deal_id=deal["id"], type="Email", description="Newest", happened_at=hours_ago(1))

    recent = dashboard(client)["recent"]
    assert len(recent) == 6
    assert [entry.get("description") or f"{entry['from_stage']}>{entry['to_stage']}" for entry in recent] == [
        "Newest",
        "New>Qualified",
        "Contact call",
        "Deal note 40",
        "Deal note 50",
        "Deal note 60",
    ]
    assert (
        recent[0]["kind"] == "activity"
        and recent[0]["deal_name"] == "Recent deal"
        and recent[0]["deal_id"] == deal["id"]
    )
    assert (
        recent[1]["kind"] == "stage_change"
        and recent[1]["deal_name"] == "Recent deal"
        and recent[1]["deal_id"] == deal["id"]
    )
    assert recent[2]["contact_name"] == "Priya Raman" and recent[2]["contact_id"] == contact["id"]
    assert recent[2]["deal_id"] is None


def test_follow_ups_are_overdue_oldest_first_then_coming_up_soonest_first(client: TestClient) -> None:
    """DASH-6 and ACT-1."""
    org = make_org(client)["id"]
    contact = make_contact(client, organization_id=org)
    deal = make_deal(client, org, name="Follow-up deal")

    def on(offset: int) -> str:
        return (TODAY + timedelta(days=offset)).isoformat()

    make_activity(client, deal_id=deal["id"], description="In a week", follow_up_date=on(7))
    make_activity(client, deal_id=deal["id"], description="Yesterday", follow_up_date=on(-1))
    make_activity(client, contact_id=contact["id"], description="Today", follow_up_date=on(0))
    make_activity(client, contact_id=contact["id"], description="Long overdue", follow_up_date=on(-30))
    make_activity(client, deal_id=deal["id"], description="In eight days", follow_up_date=on(8))
    make_activity(client, deal_id=deal["id"], description="Tomorrow", follow_up_date=on(1))
    make_activity(client, deal_id=deal["id"], description="No follow-up")
    done = make_activity(client, deal_id=deal["id"], description="Done already", follow_up_date=on(-2))
    client.patch(f"/api/activities/{done['id']}", json={"done": True})

    follow_ups = dashboard(client)["follow_ups"]
    assert [item["description"] for item in follow_ups["items"]] == [
        "Long overdue",
        "Yesterday",
        "Today",
        "Tomorrow",
        "In a week",
    ]
    assert [item["follow_up_state"] for item in follow_ups["items"]] == [
        "overdue",
        "overdue",
        "coming_up",
        "coming_up",
        "coming_up",
    ]
    assert (follow_ups["overdue"], follow_ups["coming_up"]) == (2, 3)
    assert (
        follow_ups["items"][0]["contact_name"] == "Priya Raman"
        and follow_ups["items"][0]["contact_id"] == contact["id"]
    )
    assert follow_ups["items"][1]["deal_name"] == "Follow-up deal" and follow_ups["items"][1]["deal_id"] == deal["id"]

    # Ticking one done takes it off the list.
    first = follow_ups["items"][0]["id"]
    client.patch(f"/api/activities/{first}", json={"done": True})
    after = dashboard(client)["follow_ups"]
    assert [item["description"] for item in after["items"]][0] == "Yesterday"
    assert after["overdue"] == 1


def test_the_sample_data_fills_the_dashboard(client: TestClient) -> None:
    seed.reset()
    board = dashboard(client)
    assert all(month["deals_won"] >= 1 and month["revenue_won"] > 0 for month in board["months"])
    assert sum(month["deals_lost"] for month in board["months"]) >= 6
    assert board["figures"]["open_count"] >= 12
    values = [band["value"] for band in board["funnel"]]
    assert values == sorted(values, reverse=True) and values[-1] > 0
    assert 0 < board["win_share"] < 100
    assert board["follow_ups"]["overdue"] >= 1 and board["follow_ups"]["coming_up"] >= 1
    assert len(board["recent"]) == 6
