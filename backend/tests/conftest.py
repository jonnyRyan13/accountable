"""Each test gets an empty temporary database and a fixed clock."""

from datetime import date, datetime, time

import pytest
from fastapi.testclient import TestClient

from backend.app import clock, db

FIXED_NOW = datetime(2026, 6, 15, 12, 0, 0)
TODAY = FIXED_NOW.date()


@pytest.fixture(autouse=True)
def app_env(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW)
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    db.create_tables()
    yield
    db.dispose()


@pytest.fixture
def set_today(monkeypatch):
    """Move the clock to another day."""

    def _set(day: date) -> None:
        monkeypatch.setattr(clock, "now", lambda: datetime.combine(day, time(12, 0)))
        monkeypatch.setattr(clock, "today", lambda: day)

    return _set


@pytest.fixture
def client(app_env):
    from backend.app.main import app

    with TestClient(app) as test_client:
        yield test_client
