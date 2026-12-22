"""The settings: which database, which sign-in, and AUTH-10's refusals to start."""

import os
from pathlib import Path

import pytest

from backend.app import config

SETTINGS = ("ACCOUNTABLE_DB", "ACCOUNTABLE_STAND_IN", "DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


@pytest.fixture(autouse=True)
def nothing_set(app_env: None, monkeypatch: pytest.MonkeyPatch) -> None:
    for name in SETTINGS:
        # Set first, so monkeypatch also takes away whatever a test's env file sets.
        monkeypatch.setenv(name, "")
        monkeypatch.delenv(name)


def test_with_nothing_set_the_database_is_the_local_sqlite_file() -> None:
    assert config.database_url() == "sqlite:///backend/data/accountable.db"
    assert not config.is_supabase()


@pytest.mark.parametrize("scheme", ["postgresql", "postgres"])
def test_database_url_set_gives_postgres_through_psycopg(monkeypatch: pytest.MonkeyPatch, scheme: str) -> None:
    monkeypatch.setenv("DATABASE_URL", f"{scheme}://someone@db.example:5432/postgres")

    assert config.database_url() == "postgresql+psycopg://someone@db.example:5432/postgres?sslmode=require"
    assert config.is_supabase()


def test_the_postgres_address_asks_for_encryption_beside_its_other_options(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@db.example:5432/postgres?application_name=accountable")

    assert config.database_url() == (
        "postgresql+psycopg://someone@db.example:5432/postgres?application_name=accountable&sslmode=require"
    )


def test_an_address_that_sets_sslmode_itself_is_left_as_it_is(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@db.example:5432/postgres?sslmode=verify-full")

    assert config.database_url() == "postgresql+psycopg://someone@db.example:5432/postgres?sslmode=verify-full"


@pytest.mark.parametrize(
    "address",
    [
        pytest.param("mysql://someone:hunter2@db.example:3306/team", id="another database"),
        pytest.param("https://someone:hunter2@db.example/team", id="a web address"),
        pytest.param("someone:hunter2@db.example/team", id="no scheme"),
    ],
)
def test_an_address_that_is_not_postgres_is_refused_and_never_printed(
    monkeypatch: pytest.MonkeyPatch, address: str
) -> None:
    monkeypatch.setenv("DATABASE_URL", address)
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "publishable-key-for-tests")

    for refused in (config.database_url, config.check):
        with pytest.raises(config.SettingsError) as refusal:
            refused()

        message = str(refusal.value)
        assert "DATABASE_URL" in message
        assert "postgresql://" in message
        assert ".env.example" in message
        for part in ("hunter2", "someone", "db.example", "mysql", "https"):
            assert part not in message


def test_accountable_db_wins_over_database_url(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@db.example:5432/postgres")
    monkeypatch.setenv("ACCOUNTABLE_DB", "somewhere/own.db")

    assert config.database_url() == "sqlite:///somewhere/own.db"
    assert not config.is_supabase()


def set_supabase(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone@db.example:5432/postgres")
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "publishable-key-for-tests")


def test_check_refuses_with_neither_the_stand_in_nor_the_supabase_settings() -> None:
    with pytest.raises(config.SettingsError) as refusal:
        config.check()

    message = str(refusal.value)
    assert ".env.example" in message
    assert "DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY" in message


def test_check_refuses_with_the_stand_in_on_and_database_url_set(monkeypatch: pytest.MonkeyPatch) -> None:
    set_supabase(monkeypatch)
    monkeypatch.setenv("ACCOUNTABLE_STAND_IN", "1")

    with pytest.raises(config.SettingsError) as refusal:
        config.check()

    message = str(refusal.value)
    assert ".env.example" in message
    assert "ACCOUNTABLE_STAND_IN" in message
    assert "DATABASE_URL" in message


def test_check_passes_with_the_stand_in_on_and_sqlite(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ACCOUNTABLE_STAND_IN", "1")

    config.check()

    assert config.stand_in_on()


def test_check_passes_with_all_three_supabase_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    set_supabase(monkeypatch)

    config.check()

    assert not config.stand_in_on()
    assert config.supabase_url() == "https://project.supabase.example"
    assert config.publishable_key() == "publishable-key-for-tests"


@pytest.mark.parametrize("left_out", ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"])
def test_check_refuses_when_a_supabase_setting_is_left_out(monkeypatch: pytest.MonkeyPatch, left_out: str) -> None:
    set_supabase(monkeypatch)
    monkeypatch.setenv(left_out, "")

    with pytest.raises(config.SettingsError) as refusal:
        config.check()

    message = str(refusal.value)
    assert ".env.example" in message
    assert f"{left_out} is missing" in message
    assert "publishable-key-for-tests" not in message
    assert "db.example" not in message


def test_load_env_file_reads_a_file(tmp_path: Path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text(
        "# The stand-in, for running on this computer.\n"
        "ACCOUNTABLE_STAND_IN=1\n"
        "\n"
        "DATABASE_URL=\n"
        'SUPABASE_URL="https://project.supabase.example"\n'
        "SUPABASE_PUBLISHABLE_KEY = key=with=equals\n",  # gitleaks:allow (a made-up value)
        encoding="utf-8",
    )

    config.load_env_file(env_file)

    assert config.stand_in_on()
    assert not config.is_supabase()
    assert config.supabase_url() == "https://project.supabase.example"
    assert config.publishable_key() == "key=with=equals"


def test_load_env_file_leaves_a_setting_that_is_already_set(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("SUPABASE_URL=https://from-the-file.example\n", encoding="utf-8")
    monkeypatch.setenv("SUPABASE_URL", "https://already-set.example")

    config.load_env_file(env_file)

    assert config.supabase_url() == "https://already-set.example"


def test_load_env_file_does_nothing_when_the_file_is_missing(tmp_path: Path) -> None:
    before = dict(os.environ)

    config.load_env_file(tmp_path / ".env")

    assert dict(os.environ) == before


def test_a_copy_of_the_example_file_gives_the_stand_in_on_sqlite() -> None:
    config.load_env_file(Path(__file__).parents[2] / ".env.example")

    config.check()

    assert config.stand_in_on()
    assert config.database_url() == "sqlite:///backend/data/accountable.db"
