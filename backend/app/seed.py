"""The sample data (SEED-1 to SEED-6).

The names are fixed lists, so the data is the same every time. Every date is worked out
from clock.today(), so it always looks current. `npm run seed` runs this module, which replaces
every record in the database. On Supabase it refuses without an extra word:

    npm run seed -- --replace-team-data
"""

import sys
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection, delete, func, insert, select

from backend.app import clock, config, db, stages
from backend.app.tables import activities, contacts, deals, organizations, stage_changes

Row = dict[str, Any]  # a table row: column name to a value of that column's type

# The tables the seed empties and refills, in an order that lets each row point at one already there.
SAMPLE_TABLES = (organizations, contacts, deals, stage_changes, activities)
# The extra word that lets the seed replace the team's data on Supabase (SEED-5).
REPLACE_TEAM_DATA = "--replace-team-data"

# (name, short name used in deal names, industry, website)
ORGANIZATIONS = [
    ("Kestrel Logistics", "Kestrel Logistics", "Logistics", "kestrellogistics.example"),
    ("Orchard Lane Bakery", "Orchard Lane", "Food and drink", "orchardlane.example"),
    ("Summit Ridge Clinics", "Summit Ridge", "Healthcare", "summitridge.example"),
    ("Tidewater Marine", "Tidewater", "Logistics", "tidewatermarine.example"),
    ("Northwind Traders", "Northwind", "Retail", "northwindtraders.example"),
    ("Pallas Robotics", "Pallas Robotics", "Technology", "pallasrobotics.example"),
    ("Marlow & Co", "Marlow & Co", "Professional services", "marlowandco.example"),
    ("Fenwick Schools Trust", "Fenwick Schools", "Education", "fenwickschools.example"),
    ("Brightwater Transit", "Brightwater", "Logistics", "brightwatertransit.example"),
    ("Lumen Studio", "Lumen Studio", "Professional services", "lumenstudio.example"),
    ("Castell Dental", "Castell Dental", "Healthcare", "castelldental.example"),
    ("Harbor Freight Lines", "Harbor Freight Lines", "Logistics", "harborfreightlines.example"),
    ("Greyfield Insurance", "Greyfield", "Financial services", "greyfield.example"),
    ("Ostrava Labs", "Ostrava Labs", "Technology", "ostravalabs.example"),
    ("Alder & Finch", "Alder & Finch", "Retail", "alderandfinch.example"),
    ("Halden Foods", "Halden Foods", "Food and drink", "haldenfoods.example"),
    ("Quillon Legal", "Quillon Legal", "Professional services", "quillonlegal.example"),
    ("Wren & Vale", "Wren & Vale", "Financial services", "wrenandvale.example"),
    ("Verity Health", "Verity Health", "Healthcare", "verityhealth.example"),
    ("Verano Foods", "Verano Foods", "Food and drink", "veranofoods.example"),
    ("Dunmore Hotels", "Dunmore Hotels", "Hospitality", "dunmorehotels.example"),
]

ORGANIZATION_NOTES = [
    "Buys through a yearly budget set in the autumn.",
    "Introduced by an existing customer.",
    "Met at the regional trade show.",
    None,
    "Prefers quarterly invoicing.",
    None,
    "Decisions go through the operations director.",
]

FIRST_NAMES = [
    "Priya",
    "Marcus",
    "Dana",
    "Tomas",
    "Elena",
    "Jamal",
    "Sofia",
    "Henrik",
    "Aiko",
    "Mateo",
    "Nadia",
    "Owen",
    "Lucia",
    "Ravi",
    "Grace",
    "Felix",
]
LAST_NAMES = [
    "Raman",
    "Oyelaran",
    "Whitlock",
    "Keller",
    "Marchetti",
    "Okafor",
    "Lindqvist",
    "Brandt",
    "Tanaka",
    "Alvarez",
    "Haddad",
    "Gallagher",
    "Ferreira",
    "Menon",
    "Holloway",
    "Novak",
]
JOB_TITLES = [
    "Operations Director",
    "Head of Procurement",
    "Finance Manager",
    "Managing Director",
    "IT Manager",
    "Office Manager",
    "Chief Operating Officer",
    "Purchasing Lead",
]
# Three people at each of the first 18 organizations, two at each of the last three.
PEOPLE_PER_ORGANIZATION = [3] * 18 + [2] * 3
UNATTACHED_CONTACTS = 4

# The open deals: (name, organization, stage, value, days until the expected close, probability).
# A negative number of days means the deal is running late.
OPEN_DEALS = [
    ("Kestrel Logistics starter plan", 0, "New", 18000, 45, 10),
    ("Orchard Lane rebrand support", 1, "New", 9500, 53, 10),
    ("Summit Ridge onboarding", 2, "New", 42000, 68, 10),
    ("Tidewater audit", 3, "New", 27000, -10, 15),
    ("Northwind pilot", 4, "Qualified", 36000, 38, 25),
    ("Pallas Robotics seats", 5, "Qualified", 64000, 43, 25),
    ("Marlow & Co retainer", 6, "Qualified", 22000, 32, 30),
    ("Fenwick Schools license", 7, "Qualified", 51000, -5, 25),
    ("Brightwater fleet upgrade", 8, "Proposal", 128000, 11, 50),
    ("Lumen Studio retainer", 9, "Proposal", 48000, 10, 60),
    ("Castell Dental group plan", 10, "Proposal", 75000, 28, 50),
    ("Greyfield claims portal", 12, "Proposal", 39000, -2, 50),
    ("Harbor Freight Lines renewal", 11, "Negotiation", 96000, -8, 75),
    ("Greyfield expansion", 12, "Negotiation", 142000, 8, 80),
    ("Ostrava Labs analytics", 13, "Negotiation", 58000, 15, 75),
]

# Closed deals: how many were won and lost in each month, from this month back five.
WON_PER_MONTH = [4, 6, 4, 5, 3, 4]
LOST_PER_MONTH = [1, 2, 2, 1, 2, 2]
CLOSED_DEAL_KINDS = [
    "annual plan",
    "rollout",
    "seats",
    "support plan",
    "platform",
    "extension",
    "training",
    "migration",
    "consulting",
    "add-on seats",
    "integration",
    "workshop",
]
CLOSED_DEAL_VALUES = [
    54000,
    31000,
    21000,
    12000,
    67000,
    38000,
    26500,
    45000,
    18000,
    72000,
    29000,
    33500,
    16000,
    58000,
    24000,
    41000,
    9500,
    36000,
    49500,
    27000,
    62000,
    14500,
    43000,
    22000,
    35000,
    19000,
]
# The open stage each lost deal was in when it was lost, in turn.
LOST_FROM = ["Proposal", "Qualified", "Negotiation", "New", "Proposal", "Negotiation", "Qualified"]

DESCRIPTIONS = {
    "Note": [
        "Budget approved for next quarter",
        "Decision sits with the operations director",
        "Prefers email to calls",
        "Asked for references in their industry",
        "Legal review under way",
        "Comparing us with one other supplier",
    ],
    "Call": [
        "Intro call, wants a demo",
        "Agreed scope for phase one",
        "Walked through pricing",
        "Talked through onboarding dates",
        "Answered their security questions",
        "Checked in after the demo",
    ],
    "Email": [
        "Sent proposal and pricing",
        "Sent case studies",
        "Shared the contract draft",
        "Followed up on the quote",
        "Sent notes from the meeting",
        "Introduced the account team",
    ],
}
TYPES = ["Call", "Email", "Note"]

# Follow-ups: (type, description, "deal" or "contact", which one, days until due, done).
FOLLOW_UPS = [
    # Overdue
    ("Email", "Send revised quote", "deal", 12, -9, False),
    ("Call", "Call back about onboarding dates", "contact", 0, -6, False),
    ("Email", "Chase signed contract", "deal", 10, -4, False),
    ("Call", "Ask about the board's decision", "deal", 7, -2, False),
    ("Note", "Check the purchase order arrived", "contact", 9, -1, False),
    # Coming up
    ("Call", "Book product demo", "contact", 1, 0, False),
    ("Email", "Confirm pricing with finance", "deal", 9, 1, False),
    ("Email", "Send case studies", "contact", 2, 2, False),
    ("Call", "Check in after trial", "deal", 4, 3, False),
    ("Call", "Walk through the contract terms", "deal", 13, 5, False),
    ("Email", "Send onboarding plan", "deal", 8, 7, False),
    # Further ahead: these show only in the timeline
    ("Call", "Quarterly check-in", "contact", 14, 12, False),
    ("Email", "Send renewal reminder", "deal", 14, 18, False),
    ("Note", "Review usage before the renewal", "contact", 20, 25, False),
    # Done
    ("Call", "Call to confirm the start date", "deal", 5, -12, True),
    ("Email", "Send the signed order form", "deal", 6, -15, True),
    ("Call", "Follow up after the workshop", "contact", 5, -20, True),
    ("Email", "Send security questionnaire", "deal", 0, -7, True),
    ("Call", "Arrange site visit", "contact", 12, -30, True),
    ("Email", "Share pilot results", "deal", 4, -3, True),
    ("Note", "Confirm invoice details", "contact", 16, -45, True),
    ("Call", "Introduce the account manager", "deal", 2, -1, True),
]
GENERAL_CONTACT_ACTIVITIES = 26


def _month_start(today: date, months_back: int) -> date:
    year, month = today.year, today.month - months_back
    while month <= 0:
        year, month = year - 1, month + 12
    return date(year, month, 1)


def _day_in_month(today: date, months_back: int, which: int, of: int) -> date:
    """The day for deal number `which` of `of`, spread through a month and never after today."""
    start = _month_start(today, months_back)
    if months_back == 0:
        length = today.day
        if which == of - 1:
            return today  # the last one closed today, so the dashboard has something fresh
    else:
        length = (_month_start(today, months_back - 1) - start).days
    return start + timedelta(days=(which * length) // of + length // (2 * of))


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    """A time on a day, never later than now."""
    return min(datetime.combine(day, time(hour, minute)), clock.now())


def _build() -> dict[str, list[Row]]:
    """Work out every row. Ids are given here so rows can point at each other."""
    today, now = clock.today(), clock.now()

    organization_rows = [
        {
            "id": index + 1,
            "name": name,
            "website": f"https://www.{domain}",
            "industry": industry,
            "notes": ORGANIZATION_NOTES[index % len(ORGANIZATION_NOTES)],
            "created_at": _at(today - timedelta(days=400 - index * 9), 9),
        }
        for index, (name, _short, industry, domain) in enumerate(ORGANIZATIONS)
    ]

    # ---- Deals -----------------------------------------------------------------------------
    # Each plan is (name, organization index, final stage, value, probability, expected date,
    # closed_on, stage_before_close, when the last stage change happened).
    plans: list[tuple[str, int, str, int, int, date, date | None, str | None, datetime]] = []
    closed_on: date | None
    before: str | None
    for index, (name, org, stage, value, due_in, probability) in enumerate(OPEN_DEALS):
        last_change = _at(today - timedelta(days=2 + (index * 3) % 17), 10 + index % 6)
        plans.append((name, org, stage, value, probability, today + timedelta(days=due_in), None, None, last_change))

    closed_count = 0
    for stage, per_month in (("Won", WON_PER_MONTH), ("Lost", LOST_PER_MONTH)):
        lost_count = 0
        for months_back, how_many in enumerate(per_month):
            for which in range(how_many):
                org = (closed_count * 5 + 14) % len(ORGANIZATIONS)
                kind = CLOSED_DEAL_KINDS[closed_count % len(CLOSED_DEAL_KINDS)]
                closed_on = _day_in_month(today, months_back, which, how_many)
                before = "Negotiation"
                if stage == "Lost":
                    before = LOST_FROM[lost_count % len(LOST_FROM)]
                    lost_count += 1
                plans.append(
                    (
                        f"{ORGANIZATIONS[org][1]} {kind}",
                        org,
                        stage,
                        CLOSED_DEAL_VALUES[closed_count % len(CLOSED_DEAL_VALUES)],
                        stages.USUAL_PROBABILITY[stage],
                        closed_on + timedelta(days=(closed_count % 9) - 3),
                        closed_on,
                        before,
                        _at(closed_on, 9 + closed_count % 8, (closed_count * 13) % 60),
                    )
                )
                closed_count += 1

    # ---- Contacts --------------------------------------------------------------------------
    won_organizations = {plan[1] for plan in plans if plan[2] == "Won"}
    open_organizations = {plan[1] for plan in plans if plan[6] is None}
    contact_rows: list[Row] = []
    people_at: dict[int, list[int]] = {}

    def add_contact(org: int | None, slot: int) -> None:
        number = len(contact_rows)
        first = FIRST_NAMES[number % 16]
        last = LAST_NAMES[(number + 5 * (number // 16)) % 16]
        if org is None:
            status, domain = "Lead", "mailbox.example"
        else:
            domain = ORGANIZATIONS[org][3]
            if org in won_organizations and slot == 0:
                status = "Customer"
            elif org in open_organizations and slot <= 1:
                status = "Qualified"
            elif org in won_organizations and slot == 1:
                status = "Customer"
            else:
                status = "Lead"
            people_at.setdefault(org, []).append(number + 1)
        contact_rows.append(
            {
                "id": number + 1,
                "name": f"{first} {last}",
                "email": f"{first}.{last}@{domain}".lower(),
                "phone": f"+1 202 555 01{number:02d}",
                "job_title": JOB_TITLES[(number * 3) % len(JOB_TITLES)],
                "organization_id": None if org is None else org + 1,
                "status": status,
                "created_at": _at(today - timedelta(days=380 - number * 5), 11),
            }
        )

    for slot in range(3):
        for org, people in enumerate(PEOPLE_PER_ORGANIZATION):
            if slot < people:
                add_contact(org, slot)
    for _ in range(UNATTACHED_CONTACTS):
        add_contact(None, 0)

    # ---- Deal rows, with the stage changes that explain each one's stage --------------------
    deal_rows: list[Row] = []
    change_rows: list[Row] = []
    for index, plan in enumerate(plans):
        name, org, stage, value, probability, expected, closed_on, before, last_change = plan
        deal_id = index + 1
        reached = before if closed_on and before else stage
        path = stages.OPEN_STAGES[: stages.OPEN_STAGES.index(reached) + 1]
        if closed_on:
            path = path + [stage]
        # Walk back from the last change: each earlier step was a week or two before.
        when = last_change
        steps = []
        for step in range(len(path) - 1, 0, -1):
            steps.append((path[step - 1], path[step], when))
            when = when - timedelta(days=6 + (index + step) % 7, hours=(index + step) % 5)
        for from_stage, to_stage, changed_at in reversed(steps):
            change_rows.append(
                {
                    "id": len(change_rows) + 1,
                    "deal_id": deal_id,
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "changed_at": changed_at,
                }
            )
        people_here = people_at.get(org, [])
        contact_id = None if index % 7 == 6 or not people_here else people_here[index % 2 % len(people_here)]
        deal_rows.append(
            {
                "id": deal_id,
                "name": name,
                "organization_id": org + 1,
                "contact_id": contact_id,
                "stage": stage,
                "value": value,
                "probability": probability,
                "expected_close_date": expected,
                "closed_on": closed_on,
                "stage_before_close": before,
                "position": 0,
                "created_at": when - timedelta(days=5 + index % 6),
            }
        )

    # Places in each column: open deals in the order above, closed deals newest first.
    for stage in stages.STAGES:
        at_stage = [row for row in deal_rows if row["stage"] == stage]
        if stage in stages.CLOSED_STAGES:
            at_stage.sort(key=lambda row: (row["closed_on"], row["id"]), reverse=True)
        for position, row in enumerate(at_stage):
            row["position"] = position

    # ---- Activities ------------------------------------------------------------------------
    activity_rows: list[Row] = []

    def add_activity(
        kind: str,
        description: str,
        happened_at: datetime,
        *,
        deal: int | None = None,
        contact: int | None = None,
        follow_up: date | None = None,
        done: bool = False,
    ) -> None:
        activity_rows.append(
            {
                "id": len(activity_rows) + 1,
                "type": kind,
                "contact_id": contact,
                "deal_id": deal,
                "description": description,
                "happened_at": happened_at,
                "follow_up_date": follow_up,
                "done": done,
            }
        )

    # Two on every deal, before its last stage change for closed deals, in the last weeks for open ones.
    for index, row in enumerate(deal_rows):
        anchor = _at(row["closed_on"], 9) if row["closed_on"] else now
        for nth in range(2):
            kind = TYPES[(index + nth) % 3]
            texts = DESCRIPTIONS[kind]
            back = timedelta(days=1 + (index * 3 + nth * 5) % 9, hours=(index + nth * 3) % 6)
            add_activity(kind, texts[(index + nth * 2) % len(texts)], anchor - back, deal=row["id"])

    for index in range(GENERAL_CONTACT_ACTIVITIES):
        kind = TYPES[index % 3]
        texts = DESCRIPTIONS[kind]
        happened = _at(today - timedelta(days=(index * 5) % 120), 9 + index % 8, (index * 7) % 60)
        add_activity(
            kind,
            texts[(index * 5 + 1) % len(texts)],
            happened,
            contact=contact_rows[(index * 2 + 3) % len(contact_rows)]["id"],
        )

    open_deal_ids = [row["id"] for row in deal_rows if row["closed_on"] is None]
    for index, (kind, description, on, which, due_in, done) in enumerate(FOLLOW_UPS):
        # Logged a few days before it is due, and never in the future.
        logged = _at(today + timedelta(days=min(due_in, 0) - 2 - index % 4), 10 + index % 7, 15)
        target = {"deal": open_deal_ids[which]} if on == "deal" else {"contact": contact_rows[which]["id"]}
        add_activity(kind, description, logged, follow_up=today + timedelta(days=due_in), done=done, **target)

    return {
        "organizations": organization_rows,
        "contacts": contact_rows,
        "deals": deal_rows,
        "stage_changes": change_rows,
        "activities": activity_rows,
    }


class Refused(Exception):
    """The seed won't replace the team's data without being told to (SEED-5)."""


def _move_id_counters(conn: Connection) -> None:
    """Postgres only: start each table's next id after the sample rows, which came with ids of their own."""
    for table in SAMPLE_TABLES:
        counter = func.pg_get_serial_sequence(table.name, "id")
        conn.execute(select(func.setval(counter, select(func.max(table.c.id)).scalar_subquery())))


def reset(*, replace_team_data: bool = False) -> dict[str, int]:
    """Replace every record in the database with the sample data. Returns how many rows went in.

    The tables are brought up to date first, then emptied and refilled. The list of people is left alone.
    """
    if config.is_supabase() and not replace_team_data:
        raise Refused(
            "DATABASE_URL points at the team's database on Supabase, so nothing was changed. "
            f"To replace the team's data with the sample data, run: npm run seed -- {REPLACE_TEAM_DATA}"
        )
    rows = _build()
    db.migrate()
    with db.begin() as conn:
        for table in reversed(SAMPLE_TABLES):
            conn.execute(delete(table))
        for table in SAMPLE_TABLES:
            conn.execute(insert(table), rows[table.name])
        if conn.dialect.name == "postgresql":
            _move_id_counters(conn)
    return {name: len(found) for name, found in rows.items()}


if __name__ == "__main__":
    try:
        counts = reset(replace_team_data=REPLACE_TEAM_DATA in sys.argv[1:])
    except Refused as refused:
        sys.exit(str(refused))
    summary = ", ".join(f"{count} {name.replace('_', ' ')}" for name, count in counts.items())
    where = "the team's database on Supabase" if config.is_supabase() else str(config.database_path())
    print(f"Reset {where} to the sample data: {summary}.")
