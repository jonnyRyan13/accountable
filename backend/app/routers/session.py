"""The sign-in itself: how to sign in, and who is signed in."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from backend.app import config
from backend.app.auth import STAND_IN_PEOPLE, Person, current_person

# Open to all, so the browser can learn how to sign in (AUTH-1). Gives out no record.
open_router = APIRouter(prefix="/api", tags=["session"])
router = APIRouter(prefix="/api", tags=["session"])


class StandInPerson(BaseModel):
    token: str
    name: str | None
    email: str


class StandInSignIn(BaseModel):
    kind: Literal["stand-in"] = "stand-in"
    people: list[StandInPerson]


class SupabaseSignIn(BaseModel):
    kind: Literal["supabase"] = "supabase"
    url: str
    publishable_key: str


class Me(BaseModel):
    name: str | None
    email: str


@open_router.get("/sign-in")
def how_to_sign_in() -> StandInSignIn | SupabaseSignIn:
    if config.stand_in_on():
        return StandInSignIn(
            people=[
                StandInPerson(token=token, name=person.name, email=person.email)
                for token, person in STAND_IN_PEOPLE.items()
            ]
        )
    return SupabaseSignIn(url=config.supabase_url().rstrip("/"), publishable_key=config.publishable_key())


@router.get("/me")
def me(person: Annotated[Person, Depends(current_person)]) -> Me:
    return Me(name=person.name, email=person.email)
