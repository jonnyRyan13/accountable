"""The clock. Every date rule calls today() or now(), so tests can replace them."""

from datetime import date, datetime


def now() -> datetime:
    """The local time, without a time zone, to the second."""
    return datetime.now().replace(microsecond=0)


def today() -> date:
    return now().date()
