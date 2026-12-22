"""SEARCH-2, SEARCH-3 and SEARCH-7: what the search box in the top bar finds."""

from fastapi.testclient import TestClient

from backend.tests.helpers import Json, make_contact, make_deal, make_org, patch_deal


def search(client: TestClient, q: str) -> Json:
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    body: Json = response.json()
    return body


def names(results: list[Json]) -> list[str]:
    return [result["name"] for result in results]


def test_part_of_a_name_finds_an_organization_a_contact_and_a_deal(client: TestClient) -> None:
    org = make_org(client, "Northwind Traders")
    other = make_org(client, "Globex")
    contact = make_contact(client, "Nora North")
    make_contact(client, "Priya Raman")
    deal = make_deal(client, org["id"], "Northwind renewal")
    make_deal(client, other["id"], "Globex pilot")

    found = search(client, "north")

    assert [r["id"] for r in found["organizations"]] == [org["id"]]
    assert [r["id"] for r in found["contacts"]] == [contact["id"]]
    assert [r["id"] for r in found["deals"]] == [deal["id"]]


def test_upper_lower_and_mixed_case_give_the_same_answer(client: TestClient) -> None:
    org = make_org(client, "Northwind Traders")
    make_contact(client, "nora north")
    make_deal(client, org["id"], "NORTHWIND RENEWAL")

    lower = search(client, "north")

    assert names(lower["organizations"]) == ["Northwind Traders"]
    assert names(lower["contacts"]) == ["nora north"]
    assert names(lower["deals"]) == ["NORTHWIND RENEWAL"]
    assert search(client, "NORTH") == lower
    assert search(client, "nOrTh") == lower


def test_a_letter_outside_a_to_z_is_found_in_any_case(client: TestClient) -> None:
    # SQLite lowers only A to Z, so the match is made here and not by the database (SEARCH-7).
    org = make_org(client, "Émile et Fils")
    make_contact(client, "ÉMILE ZOLA")
    make_deal(client, org["id"], "Café émile")

    lower = search(client, "émile")

    assert names(lower["organizations"]) == ["Émile et Fils"]
    assert names(lower["contacts"]) == ["ÉMILE ZOLA"]
    assert names(lower["deals"]) == ["Café émile"]
    assert search(client, "ÉMILE") == lower
    assert search(client, "Émile") == lower


def test_won_and_lost_deals_are_found(client: TestClient) -> None:
    org = make_org(client, "Globex")
    won = make_deal(client, org["id"], "Harbour upgrade")
    lost = make_deal(client, org["id"], "Harbour pilot")
    patch_deal(client, won["id"], stage="Won")
    patch_deal(client, lost["id"], stage="Lost")

    found = search(client, "harbour")

    assert found["deals"] == [
        {"id": lost["id"], "name": "Harbour pilot", "detail": "Lost"},
        {"id": won["id"], "name": "Harbour upgrade", "detail": "Won"},
    ]


def test_an_email_a_phone_number_and_notes_are_not_matched(client: TestClient) -> None:
    make_org(client, "Globex", notes="Asked about the zephyr plan", website="https://zephyr.example")
    make_contact(client, "Priya Raman", email="priya@zephyr.example", phone="555 0199", job_title="Zephyr lead")

    assert search(client, "zephyr") == {"organizations": [], "contacts": [], "deals": []}
    assert search(client, "0199") == {"organizations": [], "contacts": [], "deals": []}


def test_at_most_five_of_each_kind_in_name_order(client: TestClient) -> None:
    # Added out of order, and one in lower case: SQLite alone would put "acme echo" after "Acme Golf".
    letters = ["Golf", "Bravo", "Foxtrot", "Alpha", "Delta", "Charlie"]
    for letter in letters:
        make_org(client, f"Acme {letter}")
        make_contact(client, f"Acme {letter}")
    make_org(client, "acme echo")
    make_contact(client, "acme echo")
    org = make_org(client, "Globex")
    for letter in letters:
        make_deal(client, org["id"], f"Acme {letter}")
    make_deal(client, org["id"], "acme echo")

    found = search(client, "acme")

    first_five = ["Acme Alpha", "Acme Bravo", "Acme Charlie", "Acme Delta", "acme echo"]
    assert names(found["organizations"]) == first_five
    assert names(found["contacts"]) == first_five
    assert names(found["deals"]) == first_five


def test_each_result_carries_its_detail(client: TestClient) -> None:
    org = make_org(client, "Northwind Traders", industry="Retail")
    contact = make_contact(client, "Nora North", organization_id=org["id"])
    deal = make_deal(client, org["id"], "Northwind renewal")
    patch_deal(client, deal["id"], stage="Proposal")

    assert search(client, "north") == {
        "organizations": [{"id": org["id"], "name": "Northwind Traders", "detail": "Retail"}],
        "contacts": [{"id": contact["id"], "name": "Nora North", "detail": "Northwind Traders"}],
        "deals": [{"id": deal["id"], "name": "Northwind renewal", "detail": "Proposal"}],
    }


def test_a_detail_that_is_missing_is_empty(client: TestClient) -> None:
    make_org(client, "Northwind Traders")
    make_contact(client, "Nora North")

    found = search(client, "north")

    assert found["organizations"][0]["detail"] == ""
    assert found["contacts"][0]["detail"] == ""


def test_percent_and_underscore_are_matched_as_themselves(client: TestClient) -> None:
    make_org(client, "50% Off Ltd")
    make_org(client, "500 Offices")
    make_org(client, "snake_case Labs")
    make_org(client, "snakeXcase Labs")
    make_org(client, "Back\\slash Co")

    assert names(search(client, "50%")["organizations"]) == ["50% Off Ltd"]
    assert names(search(client, "%")["organizations"]) == ["50% Off Ltd"]
    assert names(search(client, "snake_case")["organizations"]) == ["snake_case Labs"]
    assert names(search(client, "_")["organizations"]) == ["snake_case Labs"]
    assert names(search(client, "k\\s")["organizations"]) == ["Back\\slash Co"]


def test_a_blank_search_gives_three_empty_lists(client: TestClient) -> None:
    org = make_org(client, "Northwind Traders")
    make_contact(client, "Nora North")
    make_deal(client, org["id"], "Northwind renewal")

    nothing: Json = {"organizations": [], "contacts": [], "deals": []}
    assert search(client, "") == nothing
    assert search(client, "   ") == nothing
    assert client.get("/api/search").json() == nothing


def test_spaces_round_what_was_typed_are_ignored(client: TestClient) -> None:
    make_org(client, "Northwind Traders")

    assert names(search(client, "  north ")["organizations"]) == ["Northwind Traders"]


def test_a_sharp_s_and_a_double_s_find_each_other(client: TestClient) -> None:
    make_org(client, "Straße Eins")
    make_org(client, "Strasse Zwei")

    both = ["Straße Eins", "Strasse Zwei"]
    assert names(search(client, "strasse")["organizations"]) == both
    assert names(search(client, "STRASSE")["organizations"]) == both
    assert names(search(client, "straße")["organizations"]) == both


def test_an_accent_stored_as_its_own_mark_matches_the_single_letter(client: TestClient) -> None:
    # "é" can be one character or an "e" followed by a separate accent mark. They are the same letter.
    make_org(client, "Cafe\u0301 Rouge")
    make_org(client, "Caf\u00e9 Noir")

    both = ["Caf\u00e9 Noir", "Cafe\u0301 Rouge"]
    assert names(search(client, "caf\u00e9")["organizations"]) == both
    assert names(search(client, "cafe\u0301")["organizations"]) == both


def test_a_name_with_an_accent_sits_with_its_plain_letter(client: TestClient) -> None:
    for name in ["Zeta Co", "Émile Co", "Fox Co", "Echo Co", "eagle Co"]:
        make_org(client, name)

    assert names(search(client, " co")["organizations"]) == ["eagle Co", "Echo Co", "Émile Co", "Fox Co", "Zeta Co"]
