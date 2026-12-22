"""For the npm commands only: loads `.env`, then hands over to the app or to the seed.

`npm run dev` and `npm run start` give uvicorn `backend.app.local:app`. `npm run seed` runs this file as a
program. The tests and Render use `backend.app.main:app`, so they never read `.env`.
"""

import runpy
from pathlib import Path

from backend.app import config

config.load_env_file(Path(".env"))

if __name__ == "__main__":
    # The seed reads its own extra words, such as --replace-team-data, from the command line.
    runpy.run_module("backend.app.seed", run_name="__main__")
else:
    from backend.app.main import app

    __all__ = ["app"]
