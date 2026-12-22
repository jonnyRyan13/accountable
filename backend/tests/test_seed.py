"""SEED-1 to SEED-4: the sample data."""

from datetime import date, timedelta
from itertools import pairwise
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert, select

from backend.app import clock, db, seed, stages, tables
from backend.app.rules.activities import follow_up_state
from backend.app.rules.deals import is_late
from backend.tests.conftest import TODAY, SetToday
from backend.tests.helpers import bearer

Rows = dict[str, list[seed.Row]]  # every table's rows, by table name


def dump() -> Rows:
    with db.begin() as conn:
        return {
            table.name: [dict(row._mapping) for row in conn.execute(select(table).order_by(table.c.id))]
            for table in tables.metadata.sorted_tables
        }


@pytest.fixture
def data(app_env: None) -> Rows:
    seed.reset()
    return dump()


def month_of(day: date) -> tuple[int, int]:
    return (day.year, day.month)


def last_six_months(today: date) -> list[tuple[int, int]]:
    return [month_of(seed._month_start(today, back)) for back in range(6)]


def test_about_the_right_amount_of_everything(data: Rows) -> None:
    assert 18 <= len(data["organizations"]) <= 24
    assert 55 <= len(data["contacts"]) <= 66
    assert 45 <= len(data["deals"]) <= 56
    assert 140 <= len(data["activities"]) <= 160


def test_organizations_cover_at_least_six_industries_from_the_list(data: Rows) -> None:
    from backend.app.schemas import INDUSTRIES

    industries = {org["industry"] for org in data["organizations"]}
    assert len(industries) >= 6
    assert industries <= set(INDUSTRIES)


def test_contacts_at_every_status_and_a_few_with_no_organization(data: Rows) -> None:
    assert {c["status"] for c in data["contacts"]} == {"Lead", "Qualified", "Customer"}
    unattached = [c for c in data["contacts"] if c["organization_id"] is None]
    assert 2 <= len(unattached) <= 6
    assert len({c["name"] for c in data["contacts"]}) == len(data["contacts"])


def test_deals_at_every_stage(data: Rows) -> None:
    assert {d["stage"] for d in data["deals"]} == set(stages.STAGES)
    assert len({d["name"] for d in data["deals"]}) == len(data["deals"])


def test_three_or_four_open_deals_are_late_and_the_rest_are_due_ahead(data: Rows) -> None:
    open_deals = [d for d in data["deals"] if stages.is_open(d["stage"])]
    late = [d for d in open_deals if is_late(d["stage"], d["expected_close_date"], TODAY)]
    assert 3 <= len(late) <= 4
    assert all(d["closed_on"] is None for d in open_deals)
    assert any(d["expected_close_date"] > TODAY + timedelta(days=30) for d in open_deals)


@pytest.mark.parametrize("today", [TODAY, date(2026, 3, 1), date(2026, 1, 31), date(2026, 12, 8)])
def test_won_and_lost_deals_in_each_of_the_last_six_months(app_env: None, set_today: SetToday, today: date) -> None:
    set_today(today)
    seed.reset()
    deals = dump()["deals"]
    for stage in ["Won", "Lost"]:
        closed = [d for d in deals if d["stage"] == stage]
        assert all(d["closed_on"] <= today for d in closed)
        assert {month_of(d["closed_on"]) for d in closed} == set(last_six_months(today))
        assert any(d["closed_on"] < today - timedelta(days=30) for d in closed)
    assert any(d["closed_on"] >= today - timedelta(days=30) for d in deals if d["stage"] == "Won")


@pytest.mark.parametrize("today", [TODAY, date(2026, 3, 1), date(2026, 1, 31)])
def test_nothing_happened_in_the_future(app_env: None, set_today: SetToday, today: date) -> None:
    set_today(today)
    seed.reset()
    data = dump()
    now = clock.now()
    assert all(a["happened_at"] <= now for a in data["activities"])
    assert all(c["changed_at"] <= now for c in data["stage_changes"])
    assert all(d["created_at"] <= now for d in data["deals"])


def test_follow_ups_overdue_coming_up_further_ahead_and_done(data: Rows) -> None:
    states = [follow_up_state(a["follow_up_date"], a["done"], TODAY) for a in data["activities"] if a["follow_up_date"]]
    assert 4 <= states.count("overdue") <= 8
    assert states.count("coming_up") >= 4
    assert states.count("later") >= 1
    assert states.count("done") >= 1
    assert not any(a["done"] for a in data["activities"] if a["follow_up_date"] is None)


def test_every_activity_is_on_exactly_one_contact_or_deal(data: Rows) -> None:
    assert all((a["contact_id"] is None) != (a["deal_id"] is None) for a in data["activities"])
    assert any(a["contact_id"] for a in data["activities"])
    assert any(a["deal_id"] for a in data["activities"])
    assert {a["type"] for a in data["activities"]} == {"Note", "Call", "Email"}


def test_every_deal_has_the_stage_changes_that_explain_its_stage(data: Rows) -> None:
    changes: dict[int, list[seed.Row]] = {}
    for change in data["stage_changes"]:
        changes.setdefault(change["deal_id"], []).append(change)
    for deal in data["deals"]:
        path = sorted(changes.get(deal["id"], []), key=lambda c: c["changed_at"])
        if deal["stage"] == "New":
            assert path == []
            continue
        assert path[0]["from_stage"] == "New", deal["name"]
        assert path[-1]["to_stage"] == deal["stage"], deal["name"]
        for earlier, later in pairwise(path):
            assert earlier["to_stage"] == later["from_stage"]
            assert earlier["changed_at"] < later["changed_at"]
        assert deal["created_at"] < path[0]["changed_at"]
        if not stages.is_open(deal["stage"]):
            assert deal["stage_before_close"] == path[-1]["from_stage"]
            assert path[-1]["changed_at"].date() == deal["closed_on"]


def test_lost_deals_were_lost_from_different_stages(data: Rows) -> None:
    lost_from = {d["stage_before_close"] for d in data["deals"] if d["stage"] == "Lost"}
    assert lost_from == set(stages.OPEN_STAGES)


def test_a_deals_main_contact_is_at_its_organization(data: Rows) -> None:
    organization_of = {c["id"]: c["organization_id"] for c in data["contacts"]}
    with_contact = [d for d in data["deals"] if d["contact_id"]]
    assert with_contact and len(with_contact) < len(data["deals"])
    assert all(organization_of[d["contact_id"]] == d["organization_id"] for d in with_contact)


def test_positions_run_from_zero_in_each_stage(data: Rows) -> None:
    for stage in stages.STAGES:
        positions = sorted(d["position"] for d in data["deals"] if d["stage"] == stage)
        assert positions == list(range(len(positions)))


def test_seeding_twice_gives_the_same_data(data: Rows) -> None:
    seed.reset()
    assert dump() == data


def test_seeding_replaces_what_was_there(client: TestClient, data: Rows) -> None:
    client.post("/api/organizations", json={"name": "Added by hand"})
    assert len(client.get("/api/organizations").json()) == len(data["organizations"]) + 1
    seed.reset()
    assert len(client.get("/api/organizations").json()) == len(data["organizations"])


def test_a_new_database_fills_itself_on_startup(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient

    from backend.app.main import app

    db.dispose()
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "brand-new.db"))
    with TestClient(app, headers=bearer("stand-in:dana")) as fresh:
        assert len(fresh.get("/api/organizations").json()) >= 18
        assert len(fresh.get("/api/deals").json()) >= 45


def test_the_sample_rows_have_nobody_as_who_added_them(data: Rows) -> None:
    for name in ["organizations", "contacts", "deals", "activities"]:
        assert all(
            (row["created_by"], row["updated_at"], row["updated_by"]) == (None, None, None) for row in data[name]
        ), name
    assert all(change["changed_by"] is None for change in data["stage_changes"])


def test_seeding_leaves_the_people_as_they_were(app_env: None) -> None:
    dana = {"id": "dana", "name": "Dana Okafor", "email": "dana@accountable.example"}
    with db.begin() as conn:
        conn.execute(insert(tables.people), [dana])
    seed.reset()
    seed.reset()
    assert dump()["people"] == [dana]


def test_seeding_is_refused_on_supabase_without_the_extra_word(
    client: TestClient, data: Rows, monkeypatch: pytest.MonkeyPatch
) -> None:
    client.post("/api/organizations", json={"name": "Added by hand"})
    with monkeypatch.context() as on_supabase:
        on_supabase.delenv("ACCOUNTABLE_DB")
        # Nothing listens at this address, so a seed that got as far as the database would fail another way.
        on_supabase.setenv("DATABASE_URL", "postgresql://nobody@127.0.0.1:1/nothing")
        with pytest.raises(seed.Refused, match="--replace-team-data"):
            seed.reset()
    assert len(client.get("/api/organizations").json()) == len(data["organizations"]) + 1


def test_starting_fills_a_new_local_file_and_leaves_one_that_is_there(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db.prepare()  # the tests' own database is there already, and empty
    assert dump()["organizations"] == []

    db.dispose()
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "brand-new.db"))
    db.prepare()
    assert len(dump()["organizations"]) >= 18
