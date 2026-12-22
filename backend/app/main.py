"""The Accountable API."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI

from backend.app import auth, built_frontend, config, db, errors
from backend.app.routers import activities, contacts, dashboard, deals, organizations, pipeline, search, session


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    config.check()
    db.prepare()
    # The keys that check a real sign-in. The stand-in needs none.
    app.state.signing_keys = None if config.stand_in_on() else auth.supabase_keys()
    yield
    db.dispose()


# FastAPI's own pages (/docs, /redoc, /openapi.json) are switched off: they need no sign-in, and /docs loads scripts
# from another site.
app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
errors.install(app)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# Open to all, with the health check (AUTH-1).
app.include_router(session.open_router)

# Everything else needs a valid sign-in.
for module in (session, organizations, contacts, deals, activities, pipeline, dashboard, search):
    app.include_router(module.router, dependencies=[Depends(auth.current_person)])

# Last, because it answers every address the routes above do not.
built_frontend.install(app, built_frontend.DIST)
