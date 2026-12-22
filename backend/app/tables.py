"""The tables in `docs/specs/technical.md`."""

from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

# Every primary key, foreign key and index gets a name worked out from its table and column, so a
# migration can name it on Postgres and on SQLite alike. Check constraints are named where they are written.
NAMING_RULE = {
    "pk": "pk_%(table_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "ix": "ix_%(column_0_label)s",
}

metadata = MetaData(naming_convention=NAMING_RULE)

# Everyone who has signed in (WHO-5). The id is the person's id in Supabase, or the stand-in's.
people = Table(
    "people",
    metadata,
    Column("id", String, primary_key=True),
    Column("name", String),
    Column("email", String, nullable=False),
)


def _who_columns() -> list[Column[Any]]:  # Any: the columns hold different types
    """Who added a record, and who last changed it and when. All empty on the sample data (WHO-3, WHO-4)."""
    return [
        Column("created_by", ForeignKey("people.id")),
        Column("updated_at", DateTime),
        Column("updated_by", ForeignKey("people.id")),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
    *_who_columns(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id"), index=True),
    Column("status", String, nullable=False),
    Column("created_at", DateTime, nullable=False),
    *_who_columns(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False, index=True),
    Column("contact_id", ForeignKey("contacts.id"), index=True),
    Column("stage", String, nullable=False, index=True),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    # The date the deal is expected to close. Kept when the deal closes, so reopening brings it back.
    Column("expected_close_date", Date, nullable=False),
    # The day the deal moved to Won or Lost. Empty while the deal is open.
    Column("closed_on", Date),
    # The open stage a closed deal left. The funnel counts a Lost deal up to this stage.
    Column("stage_before_close", String),
    # The deal's place in its stage's column, 0 at the top.
    Column("position", Integer, nullable=False),
    Column("created_at", DateTime, nullable=False),
    *_who_columns(),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), index=True),
    Column("deal_id", ForeignKey("deals.id"), index=True),
    Column("description", Text, nullable=False),
    Column("happened_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    CheckConstraint(
        "(contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)",
        name="activity_on_exactly_one",
    ),
    *_who_columns(),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", ForeignKey("deals.id"), nullable=False, index=True),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", DateTime, nullable=False),
    Column("changed_by", ForeignKey("people.id")),
)
