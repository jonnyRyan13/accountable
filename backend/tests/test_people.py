"""Accountable's own list of people (WHO-4, WHO-5), kept up to date by each signed-in request."""

from fastapi.testclient import TestClient

from backend.app import db
from backend.app.rules import people
from backend.tests.helpers import RealSignIn, make_org, table_counts

ADA = "5f0c3a9e-0000-4000-8000-00000000ada1"


def names_of(*person_ids: str | None) -> dict[str, str]:
    with db.begin() as conn:
        return people.shown_names(conn, person_ids)


def test_a_first_request_adds_the_person_and_a_later_one_with_a_new_name_changes_it(real: RealSignIn) -> None:
    assert names_of(ADA) == {}

    assert real.me().status_code == 200
    assert names_of(ADA) == {ADA: "Ada Byron"}

    assert real.me(user_metadata={"name": "Ada Lovelace"}).status_code == 200
    assert names_of(ADA) == {ADA: "Ada Lovelace"}
    assert table_counts()["people"] == 1


def test_a_refused_request_adds_nobody(real: RealSignIn) -> None:
    assert real.me(aud="anon").status_code == 401

    assert table_counts()["people"] == 0


def test_the_shown_name_is_the_name_or_the_email_when_there_is_no_name(real: RealSignIn) -> None:
    assert people.shown_name("Dana Okafor", "dana@accountable.example") == "Dana Okafor"
    assert people.shown_name(None, "sam@accountable.example") == "sam@accountable.example"

    real.me(user_metadata={})
    assert names_of(ADA, None) == {ADA: "ada@accountable.example"}

    # A changed email is refreshed too.
    real.me(user_metadata={}, email="ada@new.example")
    assert names_of(ADA) == {ADA: "ada@new.example"}


def test_a_persons_name_is_still_there_when_they_no_longer_sign_in(client: TestClient, sam: TestClient) -> None:
    assert sam.get("/api/me").status_code == 200

    # Sam is gone; only Dana works from here on.
    make_org(client)
    client.get("/api/organizations")

    assert names_of("sam", "dana") == {"sam": "Sam Rivera", "dana": "Dana Okafor"}
