"""The list of people, and who added or changed each record. On Postgres, every table is locked to the browser."""

import sqlalchemy as sa
from alembic import op
from alembic.operations import BatchOperations

revision = "0002"
down_revision = "0001"

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
# Every table there is at this point, the migrations' own record included: Supabase shows any table in
# `public` to the browser's key unless it is locked. A later migration that adds a table must lock it too.
EVERY_TABLE = ("people", *RECORD_TABLES, "stage_changes", "alembic_version")


# The names `tables.py` gives keys and indexes. Kept here as they were when this migration was written.
NAMING_RULE = {
    "pk": "pk_%(table_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "ix": "ix_%(column_0_label)s",
}


def _add_person(batch: BatchOperations, table: str, column: str) -> None:
    """An optional column that points at a person."""
    batch.add_column(sa.Column(column, sa.String))
    batch.create_foreign_key(f"fk_{table}_{column}_people", "people", [column], ["id"])


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.String, nullable=False),
        sa.Column("name", sa.String),
        sa.Column("email", sa.String, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_people"),
    )
    # SQLite can't add a named foreign key to a table, so there Alembic makes each table again and copies
    # its rows over. The naming rule gives the old local file's unnamed keys their names on the way.
    # On Postgres these are plain ALTER TABLE statements.
    for table in RECORD_TABLES:
        with op.batch_alter_table(table, naming_convention=NAMING_RULE) as batch:
            _add_person(batch, table, "created_by")
            batch.add_column(sa.Column("updated_at", sa.DateTime))
            _add_person(batch, table, "updated_by")
    with op.batch_alter_table("stage_changes", naming_convention=NAMING_RULE) as batch:
        _add_person(batch, "stage_changes", "changed_by")

    if op.get_context().dialect.name == "postgresql":
        # Row level security on, with no rules: the browser's key reaches nothing. The backend owns the
        # tables, so it still reaches everything.
        # Raw SQL, against the standard, because SQLAlchemy Core has no form for row level security.
        for table in EVERY_TABLE:
            op.execute(sa.text(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY"))
