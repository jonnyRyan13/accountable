"""Errors the API answers with: a 422 with a message per field, a 404 for a missing record, a 401 with no sign-in."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

SERVER_ERROR = "Something went wrong in Accountable. Try again."
NOT_SIGNED_IN = "Sign in to carry on."
CANNOT_CHECK_SIGN_IN = "Accountable can't check your sign-in. Try again in a moment."


class FieldErrors(Exception):
    """Something in the request breaks a rule. Maps each field to a message in plain words."""

    def __init__(self, errors: dict[str, str]):
        super().__init__(str(errors))
        self.errors = errors


class NotFound(Exception):
    """The record isn't there."""


class NotSignedIn(Exception):
    """The request has no sign-in, or one that isn't valid (AUTH-1)."""


class CannotCheckSignIn(Exception):
    """The keys that check a sign-in couldn't be fetched, so nobody can be let in or refused."""


def _message(error: dict[str, Any]) -> str:  # one of pydantic's error details: any shape
    kind = error["type"]
    if kind == "missing":
        return "This is required."
    if kind.startswith("int"):
        return "Enter a whole number."
    if kind.startswith("date") or kind.startswith("datetime"):
        return "Enter a date."
    if kind == "value_error":
        return str(error["msg"]).removeprefix("Value error, ")
    return "This isn't valid."


def _unprocessable(errors: dict[str, str]) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={"detail": "Some of the details need another look.", "errors": errors},
    )


def install(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        errors: dict[str, str] = {}
        for error in exc.errors():
            location = [part for part in error["loc"] if part != "body"]
            field = str(location[-1]) if location else "form"
            errors.setdefault(field, _message(error))
        return _unprocessable(errors)

    @app.exception_handler(FieldErrors)
    async def _field_errors(_request: Request, exc: FieldErrors) -> JSONResponse:
        return _unprocessable(exc.errors)

    @app.exception_handler(NotFound)
    async def _not_found(_request: Request, _exc: NotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": "This record was deleted."})

    @app.exception_handler(NotSignedIn)
    async def _not_signed_in(_request: Request, _exc: NotSignedIn) -> JSONResponse:
        return JSONResponse(status_code=401, content={"detail": NOT_SIGNED_IN}, headers={"WWW-Authenticate": "Bearer"})

    @app.exception_handler(CannotCheckSignIn)
    async def _cannot_check_sign_in(_request: Request, _exc: CannotCheckSignIn) -> JSONResponse:
        return JSONResponse(status_code=503, content={"detail": CANNOT_CHECK_SIGN_IN})

    @app.exception_handler(Exception)
    async def _server_error(_request: Request, _exc: Exception) -> JSONResponse:
        # Answered in JSON, so the app can tell a fault here from a backend it can't reach.
        return JSONResponse(status_code=500, content={"detail": SERVER_ERROR})
