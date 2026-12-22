"""The migrations make the same database as the tables in `tables.py`, and bring an old local file up to date."""

from dataclasses import dataclass
from pathlib import Path

import pytest
from sqlalchemy import inspect, select, text

from backend.app import db, tables


@dataclass(frozen=True)
class Shape:
    """What a table is made of. Each line is one column, key, index or check, written out as text."""

    columns: list[str]
    primary_key: str
    foreign_keys: list[str]
    indexes: list[str]
    checks: list[str]


def shape_of_database() -> dict[str, Shape]:
    """Every table in the tests' database except the migrations' own record, by name."""
    with db.begin() as conn:
        look = inspect(conn)
        return {
            name: Shape(
                columns=[f"{c['name']} {c['type']} {'optional' if c['nullable'] else 'required'}" for c in found],
                primary_key=str(look.get_pk_constraint(name)),
                foreign_keys=sorted(
                    f"{key['name']}: {key['constrained_columns']} -> {key['referred_table']} {key['referred_columns']}"
                    for key in look.get_foreign_keys(name)
                ),
                indexes=sorted(f"{index['name']}: {index['column_names']}" for index in look.get_indexes(name)),
                checks=sorted(f"{check['name']}: {check['sqltext']}" for check in look.get_check_constraints(name)),
            )
            for name in look.get_table_names()
            if name != "alembic_version"
            for found in [look.get_columns(name)]
        }


def use_new_database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, name: str) -> Path:
    """Point the app at an SQLite file that doesn't exist yet."""
    db.dispose()
    path = tmp_path / name
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


def test_the_migrations_make_the_same_database_as_create_all(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    made_in_one_go = shape_of_database()  # the tests' own database, from create_all
    assert set(made_in_one_go) == {"organizations", "contacts", "deals", "activities", "stage_changes", "people"}

    use_new_database(tmp_path, monkeypatch, "migrated.db")
    db.migrate()

    assert shape_of_database() == made_in_one_go


# The five tables as `main` made them, before there were migrations: copied from its CREATE statements.
OLD_TABLES = """
CREATE TABLE organizations (
    id INTEGER NOT NULL,
    name VARCHAR NOT NULL,
    website VARCHAR,
    industry VARCHAR,
    notes TEXT,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id)
);
CREATE TABLE contacts (
    id INTEGER NOT NULL,
    name VARCHAR NOT NULL,
    email VARCHAR,
    phone VARCHAR,
    job_title VARCHAR,
    organization_id INTEGER,
    status VARCHAR NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY(organization_id) REFERENCES organizations (id)
);
CREATE INDEX ix_contacts_organization_id ON contacts (organization_id);
CREATE TABLE deals (
    id INTEGER NOT NULL,
    name VARCHAR NOT NULL,
    organization_id INTEGER NOT NULL,
    contact_id INTEGER,
    stage VARCHAR NOT NULL,
    value INTEGER NOT NULL,
    probability INTEGER NOT NULL,
    expected_close_date DATE NOT NULL,
    closed_on DATE,
    stage_before_close VARCHAR,
    position INTEGER NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY(organization_id) REFERENCES organizations (id),
    FOREIGN KEY(contact_id) REFERENCES contacts (id)
);
CREATE INDEX ix_deals_contact_id ON deals (contact_id);
CREATE INDEX ix_deals_organization_id ON deals (organization_id);
CREATE INDEX ix_deals_stage ON deals (stage);
CREATE TABLE activities (
    id INTEGER NOT NULL,
    type VARCHAR NOT NULL,
    contact_id INTEGER,
    deal_id INTEGER,
    description TEXT NOT NULL,
    happened_at DATETIME NOT NULL,
    follow_up_date DATE,
    done BOOLEAN NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT activity_on_exactly_one CHECK ((contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)),
    FOREIGN KEY(contact_id) REFERENCES contacts (id),
    FOREIGN KEY(deal_id) REFERENCES deals (id)
);
CREATE INDEX ix_activities_contact_id ON activities (contact_id);
CREATE INDEX ix_activities_deal_id ON activities (deal_id);
CREATE TABLE stage_changes (
    id INTEGER NOT NULL,
    deal_id INTEGER NOT NULL,
    from_stage VARCHAR NOT NULL,
    to_stage VARCHAR NOT NULL,
    changed_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    FOREIGN KEY(deal_id) REFERENCES deals (id)
);
CREATE INDEX ix_stage_changes_deal_id ON stage_changes (deal_id);
INSERT INTO organizations VALUES (1, 'Northwind Traders', NULL, 'Retail', NULL, '2026-05-01 09:00:00.000000');
INSERT INTO contacts VALUES (1, 'Priya Raman', NULL, NULL, NULL, 1, 'Lead', '2026-05-02 09:00:00.000000');
INSERT INTO deals VALUES
    (1, 'Northwind renewal', 1, 1, 'Qualified', 10000, 25, '2026-07-15', NULL, NULL, 0, '2026-05-03 09:00:00.000000');
INSERT INTO activities VALUES (1, 'Note', NULL, 1, 'Spoke about pricing', '2026-05-04 09:00:00.000000', NULL, 0);
INSERT INTO stage_changes VALUES (1, 1, 'New', 'Qualified', '2026-05-05 09:00:00.000000');
"""  # noqa: E501 (the check is one long line, as SQLite keeps it)


def test_an_old_local_file_is_brought_up_to_date_and_keeps_its_rows(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    made_in_one_go = shape_of_database()
    use_new_database(tmp_path, monkeypatch, "old.db")
    with db.begin() as conn:
        for statement in OLD_TABLES.split(";"):
            if statement.strip():
                conn.execute(text(statement))

    db.migrate()

    assert shape_of_database() == made_in_one_go
    with db.begin() as conn:
        deal = conn.execute(select(tables.deals)).mappings().one()
        assert (deal["name"], deal["stage"], deal["value"]) == ("Northwind renewal", "Qualified", 10000)
        assert (deal["created_by"], deal["updated_at"], deal["updated_by"]) == (None, None, None)
        assert conn.execute(select(tables.organizations.c.name)).scalars().all() == ["Northwind Traders"]
        assert conn.execute(select(tables.contacts.c.name)).scalars().all() == ["Priya Raman"]
        assert conn.execute(select(tables.activities.c.description)).scalars().all() == ["Spoke about pricing"]
        change = conn.execute(select(tables.stage_changes)).mappings().one()
        assert (change["to_stage"], change["changed_by"]) == ("Qualified", None)
        assert conn.execute(select(tables.people)).all() == []
