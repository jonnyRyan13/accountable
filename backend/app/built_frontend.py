"""The built frontend, served by the API, so the whole app is one web service (as on Render).

`npm run build -w frontend` writes the build to `frontend/dist`, and `npm run start` runs it first. With no build
there, nothing here is added: the tests get no frontend, and `npm run dev` gets it from Vite alone.

A build left there by an earlier `npm run start` is served by `npm run dev`'s backend too, on port 8000. The frontend
that `npm run dev` runs on its own port comes from Vite and is not changed by it.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from starlette.types import Receive, Scope, Send

DIST = Path("frontend") / "dist"

# Vite's folder for scripts and styles. Each file's name carries a hash of what is in it.
ASSETS = "assets/"


def names_a_file(address: str) -> bool:
    """Whether `address`, with no `/` at its start, can only name something inside the build's folder.

    It reads the text alone and never asks the disk. On Windows a second `/` at the start or a `\\` names a
    network share, and a `:` a drive: `pathlib` would drop the build's folder and go there.
    """
    if address.startswith("/") or "\\" in address or ":" in address:
        return False
    return ".." not in address.split("/")


def file_in(root: Path, address: str) -> Path | None:
    """The file in the build that `address` names, or None. `root` is the build's folder, resolved."""
    if not names_a_file(address):
        return None
    try:
        file = (root / address).resolve()
        # A second lock: a link inside the build must not reach a file outside it.
        if file.is_relative_to(root) and file.is_file():
            return file
    except (ValueError, OSError):
        # A name no disk can hold, such as one with a null character or one that is too long.
        pass
    return None


def install(app: FastAPI, dist: Path) -> None:
    """Serve the build in `dist`. It answers only what no route of the API does, so every route answers as before."""
    page = dist / "index.html"
    if not page.is_file():
        return
    root = dist.resolve()
    not_found = app.router.default

    async def built(scope: Scope, receive: Receive, send: Send) -> None:
        path: str = scope.get("path", "")
        # An address under /api is never the app's page: the frontend must be told the route isn't there.
        in_the_api = path == "/api" or path.startswith("/api/")
        if scope["type"] != "http" or scope["method"] not in ("GET", "HEAD") or in_the_api:
            await not_found(scope, receive, send)
            return
        address = path.removeprefix("/")
        file = file_in(root, address)
        if file is not None:
            await FileResponse(file)(scope, receive, send)
        elif address.startswith(ASSETS):
            # A script from an older build. The app's page in its place would fail as a script, without a word.
            await not_found(scope, receive, send)
        else:
            # Every other address belongs to the frontend's own router, so a refresh on /deals/31 works.
            # The page names the scripts of this build, so the browser must check for a newer one each time.
            await FileResponse(page, headers={"Cache-Control": "no-cache"})(scope, receive, send)

    # The router calls this when no route matches. A wrong method on a real route (405) and a `/` too many at the
    # end of one (a redirect) are settled before it, as they are with no build.
    app.router.default = built
