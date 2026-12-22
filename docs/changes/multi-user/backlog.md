# Backlog: multi-user

Noticed while building sign-in, search and the user menu, and not done. What is still to do on Supabase and Render is in `docs/STATUS.md`, under "Multi-user: not done yet".

## Decisions for Jon

- **`docs/standards/python.md` says errors are `HTTPException`; the code uses its own classes.** `backend/app/errors.py` has `NotFound`, `FieldErrors`, `NotSignedIn` and `CannotCheckSignIn`, each answered in one place. Either the rule changes or the code does. The standard was left as it is.
- **A way for a person to set their name.** Supabase's dashboard has no box for one, so on the real sign-in everyone shows by their email (known limit 31). The routes are in `docs/changes/multi-user/research.md`, section 2.
- **`AGENTS.md` doesn't warn agents off `npm run dev`, `npm run start` and `npm run seed`.** On a computer whose `.env` points at Supabase, those three reach the team's data. The rule was given to this change's agents by hand. Nothing in `AGENTS.md` is false, so it was not changed.
- **`docs/changes/multi-user/research.md` names the Supabase project's address.** It holds no key and no password, and the address is public to anyone who opens the app, but it is the one place in the repo that names the project. It was committed before the build.

## Seen in the browser

- **In "Log activity", the calendar icon covers part of "AM" or "PM" in the When box.** Seen in both modes at 1280 px, where the box shows the date in the US format. Very likely there before this change.
- **A long email breaks in the middle of a word on an organization's page**, such as "orchardlane.exa" and "mple". The wrap is what stops the page scrolling sideways (REC-3); a break at the "@" or a dot would read better.
- **A contact's name wraps onto two lines in the short table on an organization's page** even when the Job title column beside it is empty.
- **The sidebar shows two sections marked for a moment** when a search result opens a record in another section: the old mark fades out as the new one fades in, over 150 ms.

## Seen once, not seen again

- **The first load of the Pipeline disagreeing with the Dashboard** on expected revenue and close dates. One backend was running and the app keeps no saved data. Watched for on the walk-through of 22 December 2026, in both modes: the two agreed.
- **"Invalid hook call" from the menu**, in an old browser log, during a live reload while the menu's file was being written. Watched for on the same walk-through: the console stayed clean.

## Tests

- **Two end-to-end tests fail now and then in a full run on a busy computer, and pass alone**: "a deleted record reached with the Back button says it was deleted" in `e2e/records.spec.ts`, which `docs/changes/dark-mode/backlog.md` also lists, and "Won and Lost are separate places to drop, and each lights up under a card" in `e2e/pipeline.spec.ts`.
- **A third end-to-end test failed once in a full run, and the cause is known and fixed**: "the menu opens, moves and closes with the keyboard" in `e2e/menu.spec.ts`, on 22 December 2026. It pressed the up arrow twice with no check between, and the menu library moves focus on a timer, so the second key could come before the first had landed. The test now checks the focus after each key. The menu's code did not change.
- **The sample-data test in `e2e/who.spec.ts` names the seed's organization "Kestrel Logistics".** A change to the sample data's names would break it.
- **No test runs on Postgres** (known limit 37).

## Code

- **`signInAs` and `start` in `frontend/src/auth/session.ts` don't allow for blocked local storage.** With it blocked, the stand-in can't sign in (known limit 40). `signOut` and the theme do allow for it.
- **`FormDialog`'s `TextField` has no password type**, so `frontend/src/auth/SignIn.tsx` writes its two inputs by hand.
- **The menu button's initials are not part of its name for a screen reader**, which is "Menu". The mockup is the same.
- **The tick in the menu is a copy made when the menu is first shown.** A theme chosen in another tab changes the page's stored choice but leaves this tab's tick where it was, until a reload.
- **A reply to the key fetch that is JSON but not the expected shape answers 401, not 503** (known limit 39).
- **The search reads every name on every search** (known limit 38).
