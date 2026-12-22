"""The built frontend, served by the API: one web service, as on Render.

Each test makes its own `dist` folder in a temp folder, so the real `frontend/dist` is never read.
"""

from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response

from backend.app import built_frontend, errors

PAGE = "<!doctype html><title>Accountable</title><div id=root></div>"
SCRIPT = "console.log('accountable')"


@pytest.fixture
def dist(tmp_path: Path) -> Path:
    """A made-up build: the app's page, one script and one file at the top."""
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(PAGE, encoding="utf-8")
    (folder / "assets" / "index-abc123.js").write_text(SCRIPT, encoding="utf-8")
    (folder / "favicon.svg").write_text("<svg/>", encoding="utf-8")
    # Beside the build, not in it: nothing may serve this.
    (tmp_path / "secret.txt").write_text("not for the browser", encoding="utf-8")
    return folder


def visitor(folder: Path) -> TestClient:
    """An API with one route of its own and the build in `folder`, asked by somebody who has not signed in."""
    app = FastAPI()
    errors.install(app)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    built_frontend.install(app, folder)
    return TestClient(app)


def test_the_front_address_gives_the_apps_page(dist: Path) -> None:
    response = visitor(dist).get("/")

    assert response.status_code == 200
    assert response.text == PAGE
    assert response.headers["content-type"].startswith("text/html")


def test_a_refresh_on_a_records_address_gives_the_apps_page(dist: Path) -> None:
    response = visitor(dist).get("/deals/31")

    assert response.status_code == 200
    assert response.text == PAGE


def test_the_apps_page_is_checked_again_on_every_visit(dist: Path) -> None:
    # The page names the scripts of one build, so a kept copy would ask for files a new deploy removed.
    assert visitor(dist).get("/deals/31").headers["cache-control"] == "no-cache"


def test_a_file_in_the_build_is_served(dist: Path) -> None:
    client = visitor(dist)

    script = client.get("/assets/index-abc123.js")
    assert script.status_code == 200
    assert script.text == SCRIPT
    assert "javascript" in script.headers["content-type"]

    assert client.get("/favicon.svg").text == "<svg/>"


def test_a_script_that_is_not_in_the_build_is_a_404_not_the_apps_page(dist: Path) -> None:
    response = visitor(dist).get("/assets/index-old999.js")

    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


@pytest.mark.parametrize("address", ["/..%2Fsecret.txt", "/assets/..%2F..%2Fsecret.txt", "/%2E%2E/secret.txt"])
def test_a_file_outside_the_build_is_never_served(dist: Path, address: str) -> None:
    assert "not for the browser" not in visitor(dist).get(address).text


@pytest.mark.parametrize("address", ["/api/nope", "/api/deals/31/nope", "/api", "/api/"])
@pytest.mark.parametrize("method", ["GET", "POST", "DELETE"])
def test_an_unknown_address_under_api_still_answers_404_in_json(dist: Path, method: str, address: str) -> None:
    response = visitor(dist).request(method, address)

    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_the_apis_own_routes_still_answer(dist: Path) -> None:
    assert visitor(dist).get("/api/health").json() == {"status": "ok"}


def test_the_build_adds_nothing_to_the_apis_list_of_routes(dist: Path) -> None:
    assert list(visitor(dist).app.openapi()["paths"]) == ["/api/health"]  # type: ignore[attr-defined]  # .app is the FastAPI app


def test_with_no_dist_folder_the_app_is_as_it_is_today(tmp_path: Path) -> None:
    client = visitor(tmp_path / "dist")

    assert client.get("/api/health").json() == {"status": "ok"}
    for address in ("/", "/deals/31", "/api/nope"):
        response = client.get(address)
        assert response.status_code == 404
        assert response.json() == {"detail": "Not Found"}
    assert client.post("/api/nope").status_code == 404


def test_the_real_app_keeps_its_sign_in_and_its_404(client: TestClient) -> None:
    # The real app, whether or not this computer has a `frontend/dist`.
    assert client.get("/api/nope").status_code == 404
    assert client.get("/api/nope").json() == {"detail": "Not Found"}
    assert client.get("/api/deals", headers={"Authorization": ""}).status_code == 401


def ask(client: TestClient, raw: str, method: str = "GET") -> Response:
    """Ask for `raw` with its `/`s and `%`s as written: the client would tidy them. It still works out a plain `..`."""
    request = client.build_request(method, "/")
    request.url = request.url.copy_with(raw_path=raw.encode("ascii"))
    return client.send(request)


# Each of these makes `pathlib` leave the build's folder: for a network share, another drive or the folder above.
OUTSIDE = [
    "/host/share/x",
    "\\host\\share\\x",
    "\\\\host\\share\\x",
    "assets\\..\\..\\secret.txt",
    "C:/Windows/win.ini",
    "C:secret.txt",
    "favicon.svg:stream",
    "../secret.txt",
    "assets/../../secret.txt",
    "assets/..",
    "..",
]


@pytest.mark.parametrize("address", OUTSIDE)
def test_an_address_that_could_leave_the_build_is_not_a_file_name(address: str) -> None:
    assert built_frontend.names_a_file(address) is False


@pytest.mark.parametrize("address", ["favicon.svg", "assets/index-abc123.js", "deals/31", "a..b/c", ".well-known/x"])
def test_a_plain_address_may_be_a_file_name(address: str) -> None:
    assert built_frontend.names_a_file(address) is True


@pytest.fixture
def looked_at(monkeypatch: pytest.MonkeyPatch) -> list[Path]:
    """Every path the filesystem is asked about through `pathlib`, once the fixture is on."""
    seen: list[Path] = []
    for name in ("resolve", "is_file", "exists", "stat"):
        real = getattr(Path, name)

        def spy(self: Path, *args: Any, _real: Any = real, **kwargs: Any) -> Any:  # any pathlib method
            seen.append(self)
            return _real(self, *args, **kwargs)

        monkeypatch.setattr(Path, name, spy)
    return seen


@pytest.mark.parametrize(
    "raw",
    [
        "///host/share/x",
        "/%5C%5Chost%5Cshare%5Cx",
        "/%5Chost/share/x",
        "/assets%5C..%5C..%5Csecret.txt",
        "/C:/Windows/win.ini",
        "/C:secret.txt",
        "/..%2Fsecret.txt",
        "/x/..%2F..%2Fsecret.txt",
        "/%2E%2E/secret.txt",
    ],
)
def test_an_address_that_could_leave_the_build_gets_the_page_and_no_look_at_the_disk(
    dist: Path, looked_at: list[Path], raw: str
) -> None:
    client = visitor(dist)
    looked_at.clear()

    response = ask(client, raw)

    assert response.status_code == 200
    assert response.text == PAGE
    assert looked_at == []


@pytest.mark.parametrize("raw", ["/assets/%5C%5Chost%5Cx", "/assets/C:/x", "/assets/..%2F..%2Fsecret.txt"])
def test_under_assets_such_an_address_is_a_404_and_no_look_at_the_disk(
    dist: Path, looked_at: list[Path], raw: str
) -> None:
    client = visitor(dist)
    looked_at.clear()

    response = ask(client, raw)

    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
    assert looked_at == []


@pytest.mark.parametrize("raw", ["/%00", "/favicon.svg%00", "/" + "a" * 300, "/deals/" + "a" * 300 + "/x"])
def test_an_address_the_disk_cannot_hold_gets_the_page_not_a_500(dist: Path, raw: str) -> None:
    response = ask(visitor(dist), raw)

    assert response.status_code == 200
    assert response.text == PAGE


@pytest.mark.parametrize("built", [True, False])
def test_a_wrong_method_or_a_slash_too_many_on_a_real_route_answers_the_same_with_or_without_a_build(
    dist: Path, tmp_path: Path, built: bool
) -> None:
    client = visitor(dist if built else tmp_path / "none")

    wrong_method = client.post("/api/health")
    assert wrong_method.status_code == 405
    assert wrong_method.headers["allow"] == "GET"

    slash = client.get("/api/health/", follow_redirects=False)
    assert slash.status_code == 307
    assert slash.headers["location"] == "http://testserver/api/health"


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_only_a_read_gets_the_page_or_a_file(dist: Path, method: str) -> None:
    for address in ("/", "/deals/31", "/favicon.svg"):
        response = visitor(dist).request(method, address)
        assert response.status_code == 404
        assert response.json() == {"detail": "Not Found"}


def test_head_gets_the_pages_headers_and_no_body(dist: Path) -> None:
    response = visitor(dist).head("/deals/31")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-cache"
    assert response.text == ""


@pytest.mark.parametrize("address", ["/docs", "/redoc", "/openapi.json", "/docs/oauth2-redirect"])
def test_fastapis_own_pages_are_switched_off(client: TestClient, address: str) -> None:
    # The real app. With no build these are a 404; with one they get the app's page, like any other address.
    response = client.get(address, headers={"Authorization": ""})

    if response.status_code == 404:
        assert response.json() == {"detail": "Not Found"}
    else:
        # Bytes, not text: on Windows the built page has CRLF line ends, which read_text would change.
        assert response.content == (built_frontend.DIST / "index.html").read_bytes()
