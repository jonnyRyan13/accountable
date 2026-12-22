"""The database: Postgres on Supabase when DATABASE_URL is set, else a local SQLite file (see `config.py`)."""

from contextlib import AbstractContextManager
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, create_engine, event, inspect
from sqlalchemy.engine.interfaces import DBAPIConnection
from sqlalchemy.pool import ConnectionPoolEntry

from backend.app import config, tables

MIGRATIONS = Path(__file__).parent.parent / "migrations"
FIRST_MIGRATION = "0001"

_engines: dict[str, Engine] = {}


def _turn_on_foreign_keys(dbapi_connection: DBAPIConnection, _record: ConnectionPoolEntry) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def _new_engine() -> Engine:
    if config.is_supabase():
        # Supabase's pooler drops a connection left idle, so each one is tried before it is used.
        return create_engine(config.database_url(), pool_pre_ping=True)
    config.database_path().parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(config.database_url(), connect_args={"check_same_thread": False})
    event.listen(engine, "connect", _turn_on_foreign_keys)
    return engine


def engine() -> Engine:
    """The engine for the configured database, made once per database."""
    key = "supabase" if config.is_supabase() else str(config.database_path().resolve())
    if key not in _engines:
        _engines[key] = _new_engine()
    return _engines[key]


def begin() -> AbstractContextManager[Connection]:
    """A connection in one transaction: committed at the end of the `with`, rolled back on an error."""
    return engine().begin()


def _alembic(conn: Connection) -> Config:
    """Alembic's settings, with the app's own connection for `migrations/env.py` to use."""
    settings = Config()
    settings.set_main_option("script_location", MIGRATIONS.as_posix())
    settings.attributes["connection"] = conn
    return settings


def migrate() -> None:
    """Bring the tables up to date, making them if they aren't there."""
    with engine().connect() as conn:
        is_sqlite = conn.dialect.name == "sqlite"
        if is_sqlite:
            # A migration may make a table again to change it, which SQLite refuses while it checks foreign
            # keys. The setting can only change outside a transaction.
            conn.exec_driver_sql("PRAGMA foreign_keys=OFF")
            conn.commit()
        try:
            with conn.begin():
                found = set(inspect(conn).get_table_names())
                if "organizations" in found and "alembic_version" not in found:
                    # A local file from before there were migrations: its tables are migration 1's.
                    command.stamp(_alembic(conn), FIRST_MIGRATION)
                command.upgrade(_alembic(conn), "head")
        finally:
            if is_sqlite:
                conn.exec_driver_sql("PRAGMA foreign_keys=ON")
                conn.commit()


def prepare() -> None:
    """What the app does to the database when it starts: migrate, then fill a new local file (SEED-6).

    Supabase is migrated and never filled: the sample data goes in there only by the guarded `npm run seed`.
    """
    from backend.app import seed  # here, not at the top, because the seed imports this module

    is_new_local_file = not config.is_supabase() and not config.database_path().exists()
    migrate()
    if is_new_local_file:
        seed.reset()


def create_tables() -> None:
    """For the unit tests: make every table in one go, and record that no migration is left to run."""
    with begin() as conn:
        tables.metadata.create_all(conn)
        command.stamp(_alembic(conn), "head")


def drop_tables() -> None:
    tables.metadata.drop_all(engine())


def dispose() -> None:
    """Close every connection, as stopping the app does."""
    for old_engine in _engines.values():
        old_engine.dispose()
    _engines.clear()
