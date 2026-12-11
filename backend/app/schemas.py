"""What the API accepts, with the field rules in the spec's section 2.

Every field is optional here so one model serves both add and edit. The routes check
which fields an add must have (see `require`).
"""

import re
from datetime import date, datetime
from typing import Any, Self

from pydantic import BaseModel, field_validator, model_validator

from backend.app import stages
from backend.app.errors import FieldErrors

INDUSTRIES = [
    "Education",
    "Financial services",
    "Food and drink",
    "Healthcare",
    "Hospitality",
    "Logistics",
    "Professional services",
    "Retail",
    "Technology",
    "Other",
]
STATUSES = ["Lead", "Qualified", "Customer"]
ACTIVITY_TYPES = ["Note", "Call", "Email"]

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_HTTP = re.compile(r"^https?://", re.IGNORECASE)
WEBSITE_MESSAGE = "Enter a web address, such as company.com."


def _text(value: Any) -> Any:
    """Trim text, and treat an empty box as nothing."""
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _one_of[T: str | None](value: T, choices: list[str], message: str) -> T:
    if value is not None and value not in choices:
        raise ValueError(message)
    return value


class Fields(BaseModel):
    @field_validator("*", mode="before")
    @classmethod
    def _trim(cls, value: Any) -> Any:
        return _text(value)

    def given(self) -> dict[str, Any]:
        """Only the fields the request sent."""
        return self.model_dump(exclude_unset=True)


class OrganizationFields(Fields):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    @field_validator("website")
    @classmethod
    def _website(cls, value: str | None) -> str | None:
        """A web address always starts with http:// or https://, so its link leaves the app."""
        if value is None:
            return value
        if any(character.isspace() for character in value):
            raise ValueError(WEBSITE_MESSAGE)
        if not _HTTP.match(value):
            if "://" in value:
                raise ValueError(WEBSITE_MESSAGE)
            value = f"https://{value}"
        if len(_HTTP.sub("", value)) == 0:
            raise ValueError(WEBSITE_MESSAGE)
        return value

    @field_validator("industry")
    @classmethod
    def _industry(cls, value: str | None) -> str | None:
        return _one_of(value, INDUSTRIES, "Choose an industry from the list.")


class ContactFields(Fields):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: str | None = None

    @field_validator("email")
    @classmethod
    def _email(cls, value: str | None) -> str | None:
        if value is not None and not _EMAIL.match(value):
            raise ValueError("Enter an email address, such as name@company.com.")
        return value

    @field_validator("status")
    @classmethod
    def _status(cls, value: str | None) -> str | None:
        return _one_of(value, STATUSES, "Choose Lead, Qualified or Customer.")


class DealFields(Fields):
    name: str | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: str | None = None
    value: int | None = None
    probability: int | None = None
    expected_close_date: date | None = None

    @field_validator("stage")
    @classmethod
    def _stage(cls, value: str | None) -> str | None:
        return _one_of(value, stages.STAGES, "Choose a stage from the list.")

    @field_validator("value")
    @classmethod
    def _value(cls, value: int | None) -> int | None:
        if value is not None and value < 0:
            raise ValueError("Enter zero or more.")
        return value

    @field_validator("probability")
    @classmethod
    def _probability(cls, value: int | None) -> int | None:
        if value is not None and not 0 <= value <= 100:
            raise ValueError("Enter a number from 0 to 100.")
        return value


class ActivityFields(Fields):
    type: str | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    description: str | None = None
    happened_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None

    @field_validator("type")
    @classmethod
    def _type(cls, value: str | None) -> str | None:
        return _one_of(value, ACTIVITY_TYPES, "Choose Note, Call or Email.")


CANT_UNDO = "This move can no longer be undone."


class Move(BaseModel):
    """A drop on the pipeline board: the stage and the place in its column."""

    stage: str
    index: int = 0

    @field_validator("stage")
    @classmethod
    def _stage(cls, value: str) -> str:
        return _one_of(value, stages.STAGES, "Choose a stage from the list.")


class Undo(BaseModel):
    """What a move changed, so it can be put back (PIPE-9)."""

    stage: str
    index: int
    probability: int
    expected_close_date: date
    closed_on: date | None = None
    stage_before_close: str | None = None
    stage_change_id: int | None = None

    @field_validator("stage")
    @classmethod
    def _stage(cls, value: str) -> str:
        return _one_of(value, stages.STAGES, "Choose a stage from the list.")

    @field_validator("probability")
    @classmethod
    def _probability(cls, value: int) -> int:
        if not 0 <= value <= 100:
            raise ValueError("Enter a number from 0 to 100.")
        return value

    @field_validator("stage_before_close")
    @classmethod
    def _stage_before_close(cls, value: str | None) -> str | None:
        return _one_of(value, stages.OPEN_STAGES, "Choose an open stage.")

    @model_validator(mode="after")
    def _dates_fit_the_stage(self) -> Self:
        """An open deal has no closed-on date; a Won or Lost one always has."""
        if stages.is_open(self.stage):
            if self.closed_on is not None or self.stage_before_close is not None:
                raise ValueError(CANT_UNDO)
        elif self.closed_on is None:
            raise ValueError(CANT_UNDO)
        return self


def require(data: dict[str, Any], fields: dict[str, str]) -> None:
    """Refuse the request if any of these fields is missing or empty."""
    missing = {field: message for field, message in fields.items() if data.get(field) is None}
    if missing:
        raise FieldErrors(missing)


def refuse_emptied(data: dict[str, Any], fields: dict[str, str]) -> None:
    """On an edit, refuse a required field that was sent empty."""
    emptied = {field: message for field, message in fields.items() if field in data and data[field] is None}
    if emptied:
        raise FieldErrors(emptied)
