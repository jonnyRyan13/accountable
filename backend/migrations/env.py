"""Alembic's way in. The migrations run on the connection the app hands over: see `migrate()` in `db.py`."""

from alembic import context

from backend.app import tables

context.configure(connection=context.config.attributes["connection"], target_metadata=tables.metadata)

with context.begin_transaction():
    context.run_migrations()
