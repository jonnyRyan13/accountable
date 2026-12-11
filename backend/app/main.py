"""The Accountable API."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend.app import config, db, errors, seed
from backend.app.routers import activities, contacts, dashboard, deals, organizations, pipeline


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    # A new database is created and filled with the sample data.
    if not config.database_path().exists():
        seed.reset()
    yield
    db.dispose()


app = FastAPI(title="Accountable", lifespan=lifespan)
errors.install(app)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


for module in (organizations, contacts, deals, activities, pipeline, dashboard):
    app.include_router(module.router)
