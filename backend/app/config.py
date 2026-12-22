"""Settings, all read from the environment. ACCOUNTABLE_DB names an SQLite file, so tests can use their own."""

import os
from pathlib import Path

DEFAULT_DB = Path("backend") / "data" / "accountable.db"


def database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)


def _setting(name: str) -> str:
    """A setting's value. Empty when it is not set, or set to nothing."""
    return os.environ.get(name, "").strip()


POSTGRES_SCHEMES = ("postgresql", "postgres")


class SettingsError(Exception):
    """The settings are wrong, so the app must not start (AUTH-10)."""


def is_supabase() -> bool:
    """Whether the database is the team's Postgres on Supabase, not an SQLite file. ACCOUNTABLE_DB wins."""
    return not _setting("ACCOUNTABLE_DB") and bool(_setting("DATABASE_URL"))


def database_url() -> str:
    """The database's address for SQLAlchemy: Postgres through psycopg, or an SQLite file."""
    if not is_supabase():
        return f"sqlite:///{database_path().as_posix()}"
    scheme, _, rest = _setting("DATABASE_URL").partition("://")
    if scheme.lower() not in POSTGRES_SCHEMES or not rest:
        # The address holds the database's password, so the sentence never repeats any of it.
        raise SettingsError(
            "Accountable won't start because DATABASE_URL is not a Postgres address. "
            "It must start with postgresql:// . .env.example shows the shape."
        )
    _address, _, options = rest.partition("?")
    if not any(option.partition("=")[0] == "sslmode" for option in options.split("&")):
        # The team's data crosses the internet, so the connection must be encrypted.
        rest += ("&" if options else "?") + "sslmode=require"
    return f"postgresql+psycopg://{rest}"


def stand_in_on() -> bool:
    """Whether the stand-in sign-in is switched on (AUTH-9)."""
    return _setting("ACCOUNTABLE_STAND_IN") == "1"


def supabase_url() -> str:
    return _setting("SUPABASE_URL")


def publishable_key() -> str:
    return _setting("SUPABASE_PUBLISHABLE_KEY")


SUPABASE_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")


def check() -> None:
    """Refuse to start when the settings would leave the app with no sign-in, or the team's data with no lock."""
    if stand_in_on():
        if is_supabase():
            raise SettingsError(
                "Accountable won't start with ACCOUNTABLE_STAND_IN=1 and DATABASE_URL both set, "
                "because the team's data would open with no password. Take one of them out. "
                ".env.example says when to use which."
            )
        return
    missing = [name for name in SUPABASE_SETTINGS if not _setting(name)]
    if len(missing) == len(SUPABASE_SETTINGS):
        raise SettingsError(
            "Accountable has no sign-in set up. Set ACCOUNTABLE_STAND_IN=1 to run on the local SQLite file, "
            "or set DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to use Supabase. "
            ".env.example shows both."
        )
    if missing:
        raise SettingsError(
            f"Accountable won't start because {' and '.join(missing)} is missing. "
            "Using Supabase takes DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY together. "
            ".env.example lists them."
        )
    # Raises when DATABASE_URL is set to something that is not a Postgres address.
    database_url()


def load_env_file(path: Path) -> None:
    """Put the settings from a file of NAME=value lines into the environment.

    A setting that is already set is left alone, and so is a name with no value. No file, nothing happens.
    """
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        name, equals, value = line.partition("=")
        name, value = name.strip(), value.strip().strip("\"'")
        if not equals or name.startswith("#") or not value:
            continue
        os.environ.setdefault(name, value)
