"""The sample data. `uv run python -m backend.app.seed` replaces the database with it."""

from backend.app import config


def reset() -> None:
    """Remove the database file. Phase 2 fills a new one with the sample data."""
    path = config.database_path()
    if path.exists():
        path.unlink()


if __name__ == "__main__":
    reset()
    print(f"Reset {config.database_path()}")
