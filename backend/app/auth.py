"""The one place that checks a sign-in (AUTH-8): reads the token, and hands the route the person.

Not to be mixed up with `frontend/src/auth/`, the frontend's sign-in screen and session.
"""

import json
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Annotated, Protocol

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import Connection

from backend.app import config, db
from backend.app.errors import CannotCheckSignIn, NotSignedIn
from backend.app.rules import people

KEYS_KEPT_FOR_SECONDS = 600
KEY_FETCH_LIMIT_SECONDS = 5
# Supabase's clock and this computer's are never quite the same, so a token's times get this much room.
CLOCKS_MAY_DIFFER_BY_SECONDS = 30


@dataclass(frozen=True)
class Person:
    """Whoever is signed in. The id is theirs in Supabase, or the stand-in's."""

    id: str
    name: str | None
    email: str


# The stand-in's two people, by token (AUTH-9).
STAND_IN_PEOPLE = {
    "stand-in:dana": Person(id="dana", name="Dana Okafor", email="dana@accountable.example"),
    "stand-in:sam": Person(id="sam", name="Sam Rivera", email="sam@accountable.example"),
}


class SigningKeys(Protocol):
    """Where the public key that signed a token comes from. `jwt.PyJWKClient` is one."""

    def get_signing_key_from_jwt(self, token: str) -> jwt.PyJWK: ...


def issuer() -> str:
    """Who signs the team's tokens: the Supabase project's sign-in service."""
    return f"{config.supabase_url().rstrip('/')}/auth/v1"


def supabase_keys() -> SigningKeys:
    """Fetches the project's public keys when first needed, and keeps them for ten minutes.

    Made once when the app starts and held on the app, so every request shares the kept keys.
    """
    return jwt.PyJWKClient(
        f"{issuer()}/.well-known/jwks.json",
        lifespan=KEYS_KEPT_FOR_SECONDS,
        timeout=KEY_FETCH_LIMIT_SECONDS,
    )


def _person_from_supabase(token: str, keys: SigningKeys) -> Person:
    try:
        key = keys.get_signing_key_from_jwt(token)
    except (jwt.PyJWKClientConnectionError, jwt.PyJWKSetError, json.JSONDecodeError) as error:
        # No answer, an answer with no keys in it, or one that isn't JSON: the fault is not the person's.
        raise CannotCheckSignIn() from error
    except (jwt.PyJWKClientError, jwt.InvalidTokenError) as error:
        raise NotSignedIn() from error
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=["ES256"],
            audience="authenticated",
            issuer=issuer(),
            options={"require": ["exp", "sub", "aud", "iss"]},
            leeway=CLOCKS_MAY_DIFFER_BY_SECONDS,
        )
    except jwt.InvalidTokenError as error:
        raise NotSignedIn() from error
    person_id, email = claims["sub"], claims.get("email")
    if not (isinstance(person_id, str) and person_id and isinstance(email, str) and email):
        raise NotSignedIn()
    details = claims.get("user_metadata")
    name = details.get("name") if isinstance(details, dict) else None
    return Person(id=person_id, name=name if isinstance(name, str) and name.strip() else None, email=email)


def _person_from(token: str, keys: SigningKeys) -> Person:
    if not config.stand_in_on():
        return _person_from_supabase(token, keys)
    person = STAND_IN_PEOPLE.get(token)
    if person is None:
        raise NotSignedIn()
    return person


def _person_the_token_names(
    request: Request,
    sign_in: Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))],
) -> Person:
    if sign_in is None:
        raise NotSignedIn()
    return _person_from(sign_in.credentials, request.app.state.signing_keys)


def _connection(_person: Annotated[Person, Depends(_person_the_token_names)]) -> Iterator[Connection]:
    """A connection, taken only once the token has passed: it asks for the person so FastAPI checks the token first.

    So a request that is refused, or one waiting on the fetch of the keys, holds no connection.
    """
    with db.engine().connect() as conn:
        yield conn


def current_person(
    person: Annotated[Person, Depends(_person_the_token_names)],
    conn: Annotated[Connection, Depends(_connection)],
) -> Person:
    """The person the token names, and nobody the rest of the request names. Refuses without a valid token.

    Also keeps Accountable's own list of people up to date (WHO-5), so a row can be stamped with this person.
    """
    with conn.begin():
        people.remember(conn, person.id, person.name, person.email)
    # Handed back now, not when the request ends: the route opens a connection of its own, and SQLite
    # lets one writer in at a time.
    conn.close()
    return person
