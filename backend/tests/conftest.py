"""Each test gets an empty temporary database, a fixed clock and the stand-in sign-in."""

from collections.abc import Callable, Iterator
from datetime import date, datetime, time
from pathlib import Path
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from backend.app import clock, db

if TYPE_CHECKING:
    from backend.tests.helpers import RealSignIn

FIXED_NOW = datetime(2026, 6, 15, 12, 0, 0)
TODAY = FIXED_NOW.date()

SetToday = Callable[[date], None]


@pytest.fixture(autouse=True)
def app_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("ACCOUNTABLE_STAND_IN", "1")
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW)
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    db.create_tables()
    yield
    db.dispose()


@pytest.fixture
def set_today(monkeypatch: pytest.MonkeyPatch) -> SetToday:
    """Move the clock to another day."""

    def _set(day: date) -> None:
        monkeypatch.setattr(clock, "now", lambda: datetime.combine(day, time(12, 0)))
        monkeypatch.setattr(clock, "today", lambda: day)

    return _set


def _signed_in_as(token: str) -> Iterator[TestClient]:
    from backend.app.main import app

    with TestClient(app, headers={"Authorization": f"Bearer {token}"}) as test_client:
        yield test_client


@pytest.fixture
def client(app_env: None) -> Iterator[TestClient]:
    """The app, asked by Dana Okafor, one of the stand-in's two people."""
    yield from _signed_in_as("stand-in:dana")


@pytest.fixture
def sam(app_env: None) -> Iterator[TestClient]:
    """The same app, asked by Sam Rivera, the stand-in's other person."""
    yield from _signed_in_as("stand-in:sam")


@pytest.fixture
def real(app_env: None, monkeypatch: pytest.MonkeyPatch) -> Iterator["RealSignIn"]:
    """The app with the stand-in off, as on Supabase, but checking tokens against a key pair made here.

    ACCOUNTABLE_DB is still set and still wins, so the database stays the test's own SQLite file.
    """
    from backend.app.main import app
    from backend.tests import helpers  # here, not at the top, because the helpers import this module

    monkeypatch.delenv("ACCOUNTABLE_STAND_IN")
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@db.example:5432/postgres")
    monkeypatch.setenv("SUPABASE_URL", helpers.SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", helpers.PUBLISHABLE_KEY)
    key = helpers.new_key()
    with TestClient(app) as test_client:
        # In place of the keys fetched from Supabase, so no test reaches the network.
        app.state.signing_keys = helpers.OneKey(key.public_key())
        yield helpers.RealSignIn(test_client, key)
