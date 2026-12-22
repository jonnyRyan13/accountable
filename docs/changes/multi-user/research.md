# Research: multi-user

Summary: the Supabase project publishes one ES256 public key, so the backend can check tokens with PyJWT and a cached JWKS; but the dashboard has no box to type a person's name, so the name has to get into `raw_user_meta_data` another way.

Checked on 22 Dec 2026. The project looked at is `https://prtdbyvvyvropkamkajq.supabase.co`. It is the only project the Supabase connection in this repo reaches (the tools take no project argument). Everything read from it was read-only.

## 1. Which key the project signs with

1. `GET /auth/v1/.well-known/jwks.json` on the project answers `200` with exactly one key: `alg` `ES256`, `kty` `EC`, `crv` `P-256`, `use` `sig`, `key_ops` `["verify"]`, and it has a `kid`. [fetched from `https://prtdbyvvyvropkamkajq.supabase.co/auth/v1/.well-known/jwks.json`]
2. The endpoint returns no keys for a project that is not on asymmetric signing keys. This one returns a key, so the project has an asymmetric key. [https://supabase.com/docs/guides/auth/jwts]
3. ES256 is the type Supabase recommends. No dashboard change is needed to get public keys. [https://supabase.com/docs/guides/auth/signing-keys]
4. The response carries `Cache-Control: public, max-age=600`. Supabase's edge caches the endpoint for 10 minutes and the docs say not to cache it for longer in the app. The intent's ten minutes matches. [response header of the same URL; https://supabase.com/docs/guides/auth/jwts]
5. A standby key (made ready but not yet signing) is also advertised. So one ES256 key in the JWKS means either "ES256 is signing now" or "the old shared secret is signing and ES256 is on standby". The JWKS alone can't tell these apart. [https://supabase.com/docs/guides/auth/signing-keys]
6. Evidence for "signing now": new projects use asymmetric keys by default since 1 October 2025, and this project's only user was added on 22 Dec 2026. The project's own creation date was not read. [https://supabase.com/blog/jwt-signing-keys; read-only query on `auth.users`]
7. No token has been issued yet: `auth.sessions` has 0 rows. So no real token header could be looked at. [read-only count on `auth.sessions`]
8. The project's issuer is `https://prtdbyvvyvropkamkajq.supabase.co/auth/v1`, and its discovery document points `jwks_uri` at the path in fact 1. [fetched from `https://prtdbyvvyvropkamkajq.supabase.co/auth/v1/.well-known/openid-configuration`]
9. The `public` schema has no tables yet. [Supabase `list_tables`, read-only]

## 2. Where a person's name lives

1. The dashboard's "Add user" dialog has three fields only: email, password and "Auto confirm user?". There is no name field. [https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/Auth/Users/CreateUserModal.tsx, commit `4f3e5bb`]
2. The dashboard's user panel shows fixed read-only fields (User ID, Email, Phone, Providers, dates, SSO, Anonymous, Banned until) and a Raw JSON tab. Its only update action is ban and unban. No name can be typed there. [https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/Auth/Users/UserFields.tsx and `UserOverview.tsx`, same commit]
3. The Users table does have a "Display name" column. It is worked out, not stored: the dashboard reads keys from `auth.users.raw_user_meta_data`. [https://github.com/supabase/supabase/blob/master/apps/studio/components/interfaces/Auth/Users/Users.constants.ts and `Users.utils.tsx`, same commit]
4. The order the dashboard tries the keys: `name`, `displayName`, `display_name`, then the same two inside `custom_claims`, `fullName`, `full_name`, then first plus last name keys (`given_name`, `first_name`, `family_name`, `last_name` and their camelCase forms). No value shows as `-`. [`getDisplayName` in `Users.utils.tsx`, same commit]
5. There is no `display_name` column. `auth.users` has `email`, `raw_user_meta_data` and `raw_app_meta_data` among its 35 columns, and nothing named for a name. [read-only query on `information_schema.columns`]
6. User metadata is stored in the `raw_user_meta_data` column of `auth.users`. [https://supabase.com/docs/guides/auth/managing-user-data]
7. On this project the one user's `raw_user_meta_data` has a single key, `email_verified`. `raw_app_meta_data` has `provider` and `providers`. No name key exists today. [read-only query returning metadata keys only]
8. The access token carries the metadata as the optional claim `user_metadata`. The docs' example is `"user_metadata": {"name": "John Doe"}`. So a name stored under key `name` reaches the token at `user_metadata.name`. [https://supabase.com/docs/guides/auth/jwt-fields]
9. `email` is a required claim, and `sub` is the user's id (a UUID). The email fallback is always there. [https://supabase.com/docs/guides/auth/jwt-fields]
10. `user_metadata` is editable by the signed-in user themselves and Supabase does not check its values. The docs say not to use it for access decisions. Using it for a shown name is fine; everyone can do everything in this change anyway. [https://supabase.com/docs/guides/auth/managing-user-data]
11. Documented ways to set the metadata: `signUp` with `options.data`; the signed-in user calling `updateUser` with `data`; and the admin call `auth.admin.updateUserById` with `user_metadata`, which needs the project's secret key on a trusted server. [https://supabase.com/docs/guides/auth/managing-user-data; https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid]
12. The docs say the Auth schema can be viewed in the dashboard's Table Editor. Whether `raw_user_meta_data` can be edited there is not stated. [https://supabase.com/docs/guides/auth/managing-user-data]
13. Access tokens last 1 hour by default and `supabase-js` refreshes them automatically. A changed name shows up in a token only after the next refresh or sign-in. The docs imply this (they describe `refreshSession()` as the way to pick up changed claims) but do not state it outright. [https://supabase.com/docs/guides/auth/sessions]
14. Deleting a user does not cancel a token already issued. It stays valid until it expires. [https://supabase.com/docs/guides/auth/managing-user-data]

## 3. Checking an ES256 token with PyJWT

1. `PyJWKClient(uri)` fetches a JWKS from a URL. `get_signing_key_from_jwt(token)` reads the `kid` from the token's header and returns the matching key, which is then passed to `jwt.decode(token, signing_key, algorithms=[...], audience=...)`. [https://pyjwt.readthedocs.io/en/stable/usage.html]
2. Constructor defaults: `cache_keys=False`, `max_cached_keys=16`, `cache_jwk_set=True`, `lifespan=300`, `headers=None`, `timeout=30`, `ssl_context=None`, `cooldown_duration=30`. [https://pyjwt.readthedocs.io/en/stable/api.html]
3. The key set is cached in memory by default and expires after `lifespan` seconds. The default is 5 minutes, so ten minutes needs `lifespan=600`. `lifespan` must be greater than 0. [https://pyjwt.readthedocs.io/en/stable/api.html; https://github.com/jpadilla/pyjwt/blob/master/jwt/jwks_client.py]
4. The second cache, `cache_keys`, is off by default. It is an LRU of single keys with no expiry by time. [https://pyjwt.readthedocs.io/en/stable/api.html]
5. If the token's `kid` is not in the cached set, the client fetches the set again once and retries, then raises `PyJWKClientError`. Such forced fetches are at least `cooldown_duration` seconds apart (30 by default). [https://pyjwt.readthedocs.io/en/stable/usage.html; https://pyjwt.readthedocs.io/en/stable/api.html]
6. A failed fetch raises `PyJWKClientConnectionError`, a subclass of `PyJWKClientError`. Token faults raise subclasses of `InvalidTokenError`: `ExpiredSignatureError`, `InvalidAudienceError`, `InvalidIssuerError`, `InvalidSignatureError`, `InvalidAlgorithmError`, `MissingRequiredClaimError`. [https://pyjwt.readthedocs.io/en/stable/api.html]
7. ES256 and RS256 need the `cryptography` package. The docs recommend writing the requirement as `pyjwt[crypto]`. The fetch itself uses Python's built-in `urllib`, so no HTTP library is needed. [https://pyjwt.readthedocs.io/en/stable/installation.html; https://github.com/jpadilla/pyjwt/blob/master/jwt/jwks_client.py]
8. The fetch is a blocking call with a 30 second default timeout. [https://pyjwt.readthedocs.io/en/stable/api.html]
9. Supabase tokens for a signed-in user carry `aud` `"authenticated"` and `iss` `https://<project-ref>.supabase.co/auth/v1`, which is `SUPABASE_URL` plus `/auth/v1`. [https://supabase.com/docs/guides/auth/jwt-fields]
10. If a token has `aud` and `decode` is given no `audience`, PyJWT raises `InvalidAudienceError`. So `audience="authenticated"` must be passed. A wrong `issuer` raises `InvalidIssuerError`. [https://github.com/jpadilla/pyjwt/blob/master/jwt/api_jwt.py; https://pyjwt.readthedocs.io/en/stable/usage.html]
11. `exp` is checked by default. `options={"require": ["exp", "sub"]}` makes named claims compulsory. `leeway=` allows for clock drift, in seconds. [https://pyjwt.readthedocs.io/en/stable/usage.html; https://pyjwt.readthedocs.io/en/stable/api.html]
12. Supabase's guidance for checking a token: verify the signature, check `exp`, check `iss` matches the project, check `aud`. Match the header's `kid` and `alg` against the JWKS. [https://supabase.com/docs/guides/auth/jwt-fields; https://supabase.com/docs/guides/auth/jwts]
13. Supabase's docs have no Python or PyJWT example. Their examples use `getClaims()` and the `jose` library. [https://supabase.com/docs/guides/auth/jwts; https://supabase.com/blog/jwt-signing-keys]
14. Latest release is PyJWT 2.15.1, Python 3.9 or newer; the `crypto` extra asks for `cryptography>=3.4.0`. [https://pypi.org/pypi/PyJWT/json]

## 4. Alembic at start-up, with Core `MetaData`, and SQLite

1. Migrations can be run from Python: build a `Config`, then call `command.upgrade(cfg, "head")`. [https://alembic.sqlalchemy.org/en/latest/api/commands.html]
2. A `Config` can be built with no `.ini` file, by calling `set_main_option("script_location", ...)` and `set_main_option("sqlalchemy.url", ...)`. A `%` in the value must be doubled to `%%`; this matters for a password with escaped characters. [https://alembic.sqlalchemy.org/en/latest/api/config.html]
3. The app can hand Alembic its own connection instead of a URL: open `engine.begin()`, set `cfg.attributes["connection"] = connection`, run `command.upgrade`. `env.py` must be written to use that connection when present. This avoids the `%` problem and uses the app's engine. [https://alembic.sqlalchemy.org/en/latest/cookbook.html]
4. If the URL should come from an environment variable, the docs say to change `env.py` to read it. `sqlalchemy.url` in `alembic.ini` is only used if `env.py` asks for it. [https://alembic.sqlalchemy.org/en/latest/tutorial.html]
5. The same thing from a shell is `alembic upgrade head`, which could sit in front of the server in a start command. The first run creates the `alembic_version` table. [https://alembic.sqlalchemy.org/en/latest/tutorial.html]
6. `target_metadata` in `env.py` takes a `MetaData` object. The docs' example is `Base.metadata`, which is a `MetaData`; they don't show a Core-only one but nothing in them needs the ORM. It is only needed for autogenerate. [https://alembic.sqlalchemy.org/en/latest/autogenerate.html]
7. Autogenerate compares the metadata with a live database. It misses renames (shown as drop plus add) and unnamed constraints, and the result must be read by hand. [https://alembic.sqlalchemy.org/en/latest/autogenerate.html]
8. For tests: the documented pattern for a fresh database is `metadata.create_all(engine)` and then `command.stamp(cfg, "head")`. Tests that never run migrations can do the `create_all` alone. [https://alembic.sqlalchemy.org/en/latest/cookbook.html]
9. There is no built-in operation for row level security. `op.execute()` runs any SQL string or Core statement, which is how `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` goes into a migration. [https://alembic.sqlalchemy.org/en/latest/ops.html]
10. SQLite supports very little `ALTER TABLE`. Alembic's batch mode works round it with "move and copy": make a new table, copy the rows, drop the old one, rename. [https://alembic.sqlalchemy.org/en/latest/batch.html]
11. On SQLite only `add_column()` avoids the move and copy. Any other change inside `op.batch_alter_table()` triggers it. [https://alembic.sqlalchemy.org/en/latest/batch.html]
12. On Postgres a batch block emits the usual `ALTER` statements, as if there were no batch. So one migration file can serve both. `render_as_batch=True` in `env.py` makes autogenerate write batch blocks. [https://alembic.sqlalchemy.org/en/latest/batch.html]
13. Batch limits on SQLite: unnamed CHECK constraints are dropped from the rebuilt table (a warning since 1.20); unnamed foreign keys can't be dropped without a `naming_convention`; and `PRAGMA foreign_keys` must be off during the batch or the old table can't be dropped. [https://alembic.sqlalchemy.org/en/latest/batch.html]
14. A `naming_convention` on the `MetaData` gives every constraint a predictable name, and Alembic uses it through `target_metadata`. [https://alembic.sqlalchemy.org/en/latest/naming.html]
15. Latest release is Alembic 1.20.1. It needs Python 3.10 or newer and SQLAlchemy 2.0 or newer, and it installs `Mako`. [https://pypi.org/pypi/alembic/json]

## 5. Render: `render.yaml` for one Python web service

1. Fields for the service: `type: web`, `name`, `runtime: python`, `plan: free`, `region` (default `oregon`), `branch`, `buildCommand`, `startCommand`, `healthCheckPath`, `autoDeployTrigger`, `envVars`. `plan` must be written, because the default for a new service is a paid one. [https://render.com/docs/blueprint-spec]
2. Node is there during a Python build. All native runtimes include `node`, `npm`, `pnpm`, `yarn` and `bun`, at build time and at run time. So one `buildCommand` can run both the pip install and the Vite build. [https://render.com/docs/native-runtimes]
3. Render's FastAPI commands are: build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`. [https://render.com/docs/deploy-fastapi]
4. A web service must bind to host `0.0.0.0`. Render recommends the port in the `PORT` variable, which is `10000` by default. [https://render.com/docs/web-services]
5. `healthCheckPath` must start with `/`. Render sends a GET to it; a `2xx` or `3xx` within 5 seconds passes. A new deploy that doesn't pass within 15 minutes is cancelled and the old one keeps serving. At run time, 60 seconds of failures restarts the service. [https://render.com/docs/blueprint-spec; https://render.com/docs/health-checks]
6. `autoDeployTrigger` takes `commit`, `checksPass` or `off`. `commit` is the default for a new service. The older `autoDeploy` field is deprecated. [https://render.com/docs/blueprint-spec]
7. `branch`, when left out, is the Blueprint's branch. [https://render.com/docs/blueprint-spec]
8. Python is pinned with the `PYTHON_VERSION` variable, which must be a full version such as `3.13.5`, or with a `.python-version` file in the repo root, which may leave off the patch number. The variable wins. The default for new services is `3.14.10`. [https://render.com/docs/python-version]
9. Node is pinned, in order, by the `NODE_VERSION` variable, a `.node-version` file, an `.nvmrc` file, or `engines.node` in `package.json`. The default for services made on or after 21 Dec 2026 is `26.15.1`. [https://render.com/docs/node-version]
10. In `envVars`, an entry with `key` and `sync: false` keeps the value out of the file; an entry with `key` and `value` writes it in (fine for version pins). [https://render.com/docs/blueprint-spec]
11. `preDeployCommand` is for paid services, so migrations on the free plan go in the start path. [https://render.com/docs/blueprint-spec]
12. The service answers at an `onrender.com` address built from its `name`. [https://render.com/docs/web-services]
13. Free plan extras: Render may restart a free service at any time, files written at run time are lost, and there is no shell. Builds count against monthly build minutes. [https://render.com/docs/free]
14. `rootDir` defaults to the repo root. If it is set, changes outside it don't trigger a build. [https://render.com/docs/blueprint-spec]

## Not settled

- Whether the ES256 key is the one signing now, or a standby behind the old shared secret. Likely signing now (section 1, fact 6). Settle it by signing in once and reading the token header: `alg` should be `ES256` with a `kid`. Or look at the JWT signing keys page in the dashboard.
- How a name gets typed in at all. The intent says "the name typed into their details in Supabase", but the dashboard has no such box. The documented routes are the admin call (needs the secret key, which is not one of the three settings in the intent) or the person's own `updateUser`. Editing `raw_user_meta_data` in the dashboard's Table Editor or SQL editor: not found in the docs.
- Which metadata key to read. `name` is the dashboard's first choice and the docs' example, but nothing makes it the rule. Nothing on the project uses any name key yet.
- That a changed name reaches the token only at the next refresh: implied by the docs, not stated.
- Whether `NODE_VERSION` and the Node pin files are honoured in a `runtime: python` service. The Node page is written for Node services only. Not found.
- Whether a health check on a free service behaves differently, for example during the wake from sleep. Not found.
- A Supabase-written Python example for checking tokens. Not found; section 3 joins PyJWT's docs with Supabase's claim list.
- The dashboard facts in section 2 come from the dashboard's source code at one commit, not from a docs page. The hosted dashboard could differ or change.
