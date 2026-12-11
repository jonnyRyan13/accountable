"""The database engine and a connection helper."""

from contextlib import AbstractContextManager

from sqlalchemy import Connection, Engine, create_engine, event
from sqlalchemy.engine.interfaces import DBAPIConnection
from sqlalchemy.pool import ConnectionPoolEntry

from backend.app import config, tables

_engines: dict[str, Engine] = {}


def _turn_on_foreign_keys(dbapi_connection: DBAPIConnection, _record: ConnectionPoolEntry) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def engine() -> Engine:
    """The engine for the configured database file, made once per file."""
    path = config.database_path()
    key = str(path.resolve())
    if key not in _engines:
        path.parent.mkdir(parents=True, exist_ok=True)
        new_engine = create_engine(f"sqlite:///{path.as_posix()}", connect_args={"check_same_thread": False})
        event.listen(new_engine, "connect", _turn_on_foreign_keys)
        _engines[key] = new_engine
    return _engines[key]


def begin() -> AbstractContextManager[Connection]:
    """A connection in one transaction: committed at the end of the `with`, rolled back on an error."""
    return engine().begin()


def create_tables() -> None:
    tables.metadata.create_all(engine())


def drop_tables() -> None:
    tables.metadata.drop_all(engine())


def dispose() -> None:
    """Close every connection, as stopping the app does."""
    for old_engine in _engines.values():
        old_engine.dispose()
    _engines.clear()
