# Python standards (backend)

This applies [`../STANDARDS.md`](../STANDARDS.md) to the backend: Python 3.12, FastAPI, SQLAlchemy Core and pytest. Read the core first. Rules there are not repeated here.

## Types

- **Put type hints on every function parameter and return value.** The type checker runs in strict mode, and it can only check what is declared.
- **Do not use `Any`, `cast` or `# type: ignore` without a comment on the same line saying why.** Each one switches the checker off for that value.
- **Model structured data as a Pydantic model or a dataclass, not as a bare `dict`.** A dict's keys and value types are invisible to the checker and to the reader.

## Routes

- **Keep route functions thin: read the request, call one function, return the response.** Logic inside a route can only be reached, and tested, through HTTP.
- **Declare the request body and the response as Pydantic models.** FastAPI then validates input at the boundary and documents the API from the same definition.
- **Return errors as `HTTPException` with a status code and a message a client can act on.** Do not return a 200 with an error inside it.
- **Pass the database connection in with `Depends`. Do not import a global one.** Tests can then supply their own database.

## Data and state

- **Write each data change as one function that takes a connection and does the whole change.** Routes, the seed script and tests all call that function, so the rules live in one place.
- **Run each request's writes in one transaction, using `with engine.begin()`.** Either all of a change is saved or none of it is.
- **Use SQLAlchemy Core expressions. Do not write raw SQL strings.** Expressions are checked, composable and safe from injection.
- **Declare `NOT NULL`, `UNIQUE`, `CHECK` and foreign keys on the tables for rules that must always hold.** Also check them in code where a clear error message is needed; the constraint is the guarantee.
- **Hold no state in module-level variables.** The database is the owner of every fact that outlives a request.

## Errors

- **Catch a specific exception, and only where you handle it.** Never write a bare `except:` or `except Exception:` that carries on.
- **Raise an exception for a failure. Do not return `None` to mean "it went wrong".** A caller can ignore a `None` without noticing.

## Tests

- **Test the API through FastAPI's test client against the real test database.** That exercises validation, the write function, the transaction and the constraints together.
- **Test a write function directly when it has rules worth checking on their own.** Do not mock SQLAlchemy to do so.
- **Give each test the data it needs. Do not rely on another test's leftovers or on test order.**

## Naming and layout

- **Follow PEP 8 names**: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_SNAKE_CASE` for constants. The formatter and linter settle everything else.
- **Name tables and columns with the spec's words, the same ones the API and frontend use.**
