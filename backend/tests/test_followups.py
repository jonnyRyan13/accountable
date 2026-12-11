"""ACT-1: when a follow-up is overdue or coming up."""

from datetime import date, timedelta

from fastapi.testclient import TestClient

from backend.app.rules.activities import follow_up_state
from backend.tests.conftest import TODAY
from backend.tests.helpers import days, make_activity, make_contact


def day(n: int) -> date:
    return TODAY + timedelta(days=n)


def test_overdue_when_the_date_has_passed() -> None:
    assert follow_up_state(day(-1), False, TODAY) == "overdue"
    assert follow_up_state(day(-40), False, TODAY) == "overdue"


def test_coming_up_today_and_for_seven_days() -> None:
    assert follow_up_state(day(0), False, TODAY) == "coming_up"
    assert follow_up_state(day(7), False, TODAY) == "coming_up"


def test_further_ahead_is_later() -> None:
    assert follow_up_state(day(8), False, TODAY) == "later"


def test_done_is_done_whatever_the_date() -> None:
    assert follow_up_state(day(-3), True, TODAY) == "done"
    assert follow_up_state(day(3), True, TODAY) == "done"


def test_no_follow_up_date_means_no_state() -> None:
    assert follow_up_state(None, False, TODAY) is None


def test_the_api_reports_the_state_and_done_can_be_ticked(client: TestClient) -> None:
    contact = make_contact(client)["id"]
    activity = make_activity(client, contact_id=contact, follow_up_date=days(-2))
    assert activity["follow_up_state"] == "overdue"
    ticked = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert ticked["done"] is True
    assert ticked["follow_up_state"] == "done"
