"""The five tables in the spec's section 5."""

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

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", DateTime, nullable=False),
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
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", ForeignKey("deals.id"), nullable=False, index=True),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", DateTime, nullable=False),
)
