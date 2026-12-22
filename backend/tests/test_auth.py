"""Sign-in, in the backend (AUTH-1, AUTH-8 to AUTH-10): who gets in, and who the backend takes them to be."""

import io
import re
import time
import urllib.request

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event

from backend.app import auth, db
from backend.app.main import app
from backend.tests.helpers import RealSignIn, bearer, new_key, signed_out, supabase_token

OPEN_TO_ALL = {("GET", "/api/health"), ("GET", "/api/sign-in")}


def test_every_route_but_health_and_sign_in_refuses_a_request_with_no_token(client: TestClient) -> None:
    visitor = signed_out(client)
    asked = set()
    # The app's own list of routes, so a new route can't be missed.
    for path, methods in app.openapi()["paths"].items():
        for method in (name.upper() for name in methods):
            if (method, path) in OPEN_TO_ALL:
                continue
            response = visitor.request(method, re.sub(r"\{\w+\}", "1", path))
            assert response.status_code == 401, f"{method} {path} answered {response.status_code}"
            assert response.json() == {"detail": "Sign in to carry on."}
            asked.add((method, path))

    assert {("GET", "/api/deals"), ("POST", "/api/organizations"), ("DELETE", "/api/contacts/{contact_id}")} <= asked
    assert ("GET", "/api/me") in asked
    assert all(path.startswith("/api/") for _method, path in asked)


def test_a_stand_in_token_is_refused_when_the_stand_in_is_off(real: RealSignIn) -> None:
    response = real.ask("GET", "/api/me", "stand-in:dana")

    assert response.status_code == 401
    assert response.json() == {"detail": "Sign in to carry on."}


def test_a_token_that_is_not_a_stand_in_person_is_refused(client: TestClient) -> None:
    assert client.get("/api/me", headers=bearer("stand-in:nobody")).status_code == 401
    assert client.get("/api/me", headers={"Authorization": "stand-in:dana"}).status_code == 401


def test_a_token_signed_by_the_projects_key_is_accepted(real: RealSignIn) -> None:
    response = real.me()

    assert response.status_code == 200
    assert response.json() == {"name": "Ada Byron", "email": "ada@accountable.example"}
    # And on a route that gives out records.
    assert real.ask("GET", "/api/organizations", supabase_token(real.key)).status_code == 200


@pytest.mark.parametrize(
    "changes",
    [
        pytest.param({"exp": int(time.time()) - 60}, id="out of date"),
        pytest.param({"exp": None}, id="no end time"),
        pytest.param({"aud": "anon"}, id="wrong audience"),
        pytest.param({"iss": "https://another.supabase.example/auth/v1"}, id="wrong issuer"),
        pytest.param({"sub": None}, id="no sub"),
        pytest.param({"sub": ""}, id="empty sub"),
        pytest.param({"email": None}, id="no email"),
    ],
)
def test_a_token_with_a_wrong_claim_is_refused(real: RealSignIn, changes: dict[str, object]) -> None:
    response = real.me(**changes)

    assert response.status_code == 401
    assert response.json() == {"detail": "Sign in to carry on."}


def test_a_token_from_a_clock_a_few_seconds_ahead_is_accepted(real: RealSignIn) -> None:
    # Supabase's clock and this computer's are never quite the same.
    now = int(time.time())

    assert real.me(iat=now + 5, exp=now + 3600).status_code == 200
    # The allowance is half a minute, no more.
    assert real.me(exp=now - 60).status_code == 401
    assert real.me(iat=now + 120, exp=now + 3600).status_code == 401


def test_a_token_signed_by_another_key_is_refused(real: RealSignIn) -> None:
    assert real.ask("GET", "/api/me", supabase_token(new_key())).status_code == 401


def test_a_token_signed_with_hs256_is_refused(real: RealSignIn) -> None:
    # Signed with a shared secret, not the project's key pair. Only ES256 is ever taken.
    forged = supabase_token("a-secret-that-is-long-enough-for-hs256", algorithm="HS256")

    assert real.ask("GET", "/api/me", forged).status_code == 401
    assert real.ask("GET", "/api/me", "not-a-token").status_code == 401


def test_keys_that_cannot_be_fetched_answer_503(real: RealSignIn) -> None:
    class Unreachable:
        def get_signing_key_from_jwt(self, _token: str) -> jwt.PyJWK:
            raise jwt.PyJWKClientConnectionError("no network in a test")

    app.state.signing_keys = Unreachable()

    response = real.me()

    assert response.status_code == 503
    assert response.json() == {"detail": "Accountable can't check your sign-in. Try again in a moment."}


def keys_reply_with(monkeypatch: pytest.MonkeyPatch, body: bytes) -> None:
    """Supabase's reply to the fetch of its public keys, so the real key client runs and no test reaches the network."""
    monkeypatch.setattr(urllib.request.OpenerDirector, "open", lambda *_args, **_more: io.BytesIO(body))
    app.state.signing_keys = auth.supabase_keys()


@pytest.mark.parametrize(
    "reply",
    [
        pytest.param(b'{"keys": []}', id="an empty list of keys"),
        pytest.param(b"<html>Bad gateway</html>", id="not JSON"),
    ],
)
def test_a_key_reply_that_holds_no_keys_answers_503(
    real: RealSignIn, monkeypatch: pytest.MonkeyPatch, reply: bytes
) -> None:
    keys_reply_with(monkeypatch, reply)

    response = real.me()

    assert response.status_code == 503
    assert response.json() == {"detail": "Accountable can't check your sign-in. Try again in a moment."}


def test_no_database_connection_is_taken_until_the_token_has_passed(real: RealSignIn) -> None:
    taken: list[str] = []
    event.listen(db.engine(), "checkout", lambda *_args: taken.append("a connection"))
    held_during_the_key_fetch: list[int] = []
    the_key = app.state.signing_keys

    class Watched:
        def get_signing_key_from_jwt(self, token: str) -> jwt.PyJWK:
            held_during_the_key_fetch.append(len(taken))
            key: jwt.PyJWK = the_key.get_signing_key_from_jwt(token)
            return key

    app.state.signing_keys = Watched()

    assert signed_out(real.client).get("/api/me").status_code == 401
    assert real.me(exp=int(time.time()) - 60).status_code == 401
    assert taken == []

    assert real.me().status_code == 200
    assert held_during_the_key_fetch == [0, 0]
    assert taken != []


def test_the_key_client_is_made_at_start_and_held_on_the_app(real: RealSignIn) -> None:
    with TestClient(app):
        keys = app.state.signing_keys

    assert isinstance(keys, jwt.PyJWKClient)
    assert keys.uri == "https://project.supabase.example/auth/v1/.well-known/jwks.json"
    assert keys.jwk_set_cache is not None
    assert (keys.jwk_set_cache.lifespan, keys.timeout) == (600, 5)


def test_the_person_comes_from_the_token_and_nothing_else_in_the_request(client: TestClient, sam: TestClient) -> None:
    claims_to_be_sam = {"id": "sam", "person_id": "sam", "created_by": "sam", "email": "sam@accountable.example"}

    response = client.get("/api/me", params=claims_to_be_sam, headers={"X-Person": "sam"})
    assert response.json() == {"name": "Dana Okafor", "email": "dana@accountable.example"}

    added = client.post("/api/organizations", params=claims_to_be_sam, json={"name": "Northwind", **claims_to_be_sam})
    assert added.status_code == 201
    assert added.json().get("created_by") != "sam"
    assert sam.get("/api/me").json() == {"name": "Sam Rivera", "email": "sam@accountable.example"}


def test_sign_in_gives_the_two_stand_in_people_when_the_stand_in_is_on(client: TestClient) -> None:
    response = signed_out(client).get("/api/sign-in")

    assert response.status_code == 200
    assert response.json() == {
        "kind": "stand-in",
        "people": [
            {"token": "stand-in:dana", "name": "Dana Okafor", "email": "dana@accountable.example"},
            {"token": "stand-in:sam", "name": "Sam Rivera", "email": "sam@accountable.example"},
        ],
    }


def test_sign_in_gives_the_supabase_address_and_key_when_the_stand_in_is_off(real: RealSignIn) -> None:
    response = real.client.get("/api/sign-in")

    assert response.status_code == 200
    assert response.json() == {
        "kind": "supabase",
        "url": "https://project.supabase.example",
        "publishable_key": "publishable-key-for-tests",
    }


def test_me_gives_the_persons_name_and_email(client: TestClient) -> None:
    assert client.get("/api/me").json() == {"name": "Dana Okafor", "email": "dana@accountable.example"}


def test_me_gives_no_name_for_a_person_supabase_has_no_name_for(real: RealSignIn) -> None:
    assert real.me(user_metadata={}).json() == {"name": None, "email": "ada@accountable.example"}
    assert real.me(user_metadata=None).json() == {"name": None, "email": "ada@accountable.example"}
