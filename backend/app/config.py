"""Settings. The database path comes from ACCOUNTABLE_DB so tests can use their own file."""

import os
from pathlib import Path

DEFAULT_DB = Path("backend") / "data" / "accountable.db"


def database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)
