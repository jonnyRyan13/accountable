# Spec: known limits and open decisions

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

These are known and accepted as the product stands. Each is a candidate for a later change.

### Decisions worth a second look

1. **Deleting a contact deletes their deals, including won ones.** The organization still exists but loses the deals, and the dashboard's past revenue drops. DEL-4 makes the dialog say so, but there is no undo. If this turns out to bite, the fix is to keep the deals and clear their main contact.
2. **Reopening a deal.** DEAL-4 brings back the expected date the deal had before it closed. Using the day it closed instead would make the deal late by the next morning.
3. **A contact who changes organization** keeps being the main contact on deals at the old one. Those deals are left alone rather than cleared silently. The deal's page shows the mismatch plainly because the contact's organization is listed beside their name.
4. **The funnel's definition is one choice among several.** DASH-4 uses "value that reached this stage or later", which needs each lost deal to remember the stage it was lost from.
5. **Expected revenue on Won and Lost** would always be the full value and zero, so PIPE-5 shows only count and value on those two, unlike the open columns.
6. **Sample data ages.** Dates are set when the data is created, so after a few months of not reseeding, the charts thin out and everything is overdue. That is right for real use; for a demo, run `npm run seed` first.

### Brand points

7. **White text on Cerulean and on Raspberry is under the usual contrast level for small text** (about 4.0:1 and 3.6:1; the level is 4.5:1). The app uses white on them only in bold at 14 px or more, and uses the darker versions for small text and tags. The brand skill could say this.
8. **Six stages, five brand colors.** The app adds a Slate tint of Midnight for Negotiation so that Won can be Sea Green and Lost Raspberry. The alternative is to follow the brand's order strictly and give up green for Won.
9. **"From Google Fonts" conflicts with serving every asset from the app (GEN-3).** The fonts are bundled with the app instead.
10. **"No outline" on panels leaves inputs and table rows without edges.** The app treats that rule as being about panels: inputs get a full thin border and rows a thin divider inside the panel.
11. **Money format.** The brand asks for the currency every time. `USD 48,000` is clear but wide; the funnel and the chart axes need the short form in GEN-4. Pipeline cards have room for the full figure.

### Weak spots in the experience

12. **A wrong drop is costly.** Dropping a card on Won by mistake resets its probability and close date. PIPE-9 adds Undo rather than a confirm dialog, which would slow every correct move.
13. **Drag and drop shuts out keyboard users.** PIPE-8 and the stage field in the edit form cover it.
14. **The board doesn't quite fit a 1280 px laptop.** Putting Won and Lost in one column (PIPE-1) brings it down to five columns, which fit from about 1550 px. Below that the board scrolls sideways. One thing follows from the shared column: Won and Lost sit one above the other, so a drop near the join can land in the wrong one: each box should light up while a card is over it, and Undo (PIPE-9) covers a mistake.
15. **Older closed deals disappear from the board** with only a count. PIPE-6 makes the count a link, which needs the stage filter in DEALS-2.
16. **Follow-ups exist only on the dashboard and in timelines.** A salesperson with 40 overdue items gets a long scrolling panel. A proper task list is a good next change.
17. **Follow-ups more than seven days out are invisible** except in the timeline they were logged on.
18. **Deletes can't be undone**, and one click can remove an organization, its contacts, deals and history. The counts and the focus on Cancel (DEL-5) are the only guard. Typing the name to confirm, for an organization with deals, would be a cheap extra.
19. **No check for duplicate contacts or organizations.** Worth a warning later.

### Light and dark mode

20. **The theme belongs to the browser, not to the person.** It is the one choice that isn't in the database (THEME-2), so it doesn't follow a person to another browser, and clearing the browser's site data puts the app back on System. Keeping it with the person would fix both.
21. **Three brand colors are dim as fills on dark green.** Against a dark panel Cerulean is about 3.7:1, Raspberry about 4.1:1 and the light-mode Slate about 2.9:1. Cerulean and Raspberry are clear enough for a bar, a band or a button, but not for small text, which is why each has a lighter text version in dark mode. Slate is lightened for dark mode altogether.
22. **The dashboard and pipeline mockups are light mode only.** Dark mode has no mockup for them; the screenshots in `docs/changes/dark-mode/` are the record of how it looks. The mockup for the top bar, the menu and the sign-in screen shows both modes.

### Sharing and sign-in

23. **The last save wins.** When two people save the same record at the same moment, the second save replaces the first, with no warning.
24. **Other people's changes don't appear by themselves.** A screen shows what someone else changed the next time it loads its data, such as after a refresh or a move to another page.
25. **Deleting leaves no trace of who deleted.** The record is gone, and so is the line that said who added it.
26. **Everyone can do everything.** Anyone who can sign in can delete an organization with all its contacts and deals (DEL-1). Roles would be a later change.
27. **A forgotten password needs whoever manages Supabase.** There is no reset in the app (AUTH-2).
28. **The free plan sleeps.** Render puts the app to sleep after 15 minutes with no visits, and the next visit waits about a minute.
29. **Search shows five of each kind and no more.** With more than five matches, the way to the rest is to type more of the name (SEARCH-3).
30. **A new name shows late.** Accountable reads a person's name from their sign-in token (WHO-5). A name changed in Supabase shows once the token is next renewed, which Supabase's documents put at about once an hour, or after the person signs in again. This has not been tried on the project.
31. **Open decision: there is no easy way to give a person a name.** Supabase's dashboard has no box for a name when a person is added: it takes an email and a password only. A name can be set only by other routes, which `docs/changes/multi-user/research.md` lists. Until one is chosen, everyone shows by their email (WHO-4).
32. **To confirm with the first real sign-in: the key the Supabase project signs with.** AUTH-8 needs the public-key kind. The project publishes one such key (ES256), which is very likely the one in use. The first real token settles it.
33. **A person can change the name they show by.** The name comes from details that the signed-in person can edit themselves in Supabase, and Supabase doesn't check them. So a person can show under another name in "Added by". It decides nothing else: everyone can do everything anyway (limit 26).
34. **Records from before sign-in read "Sample data".** A local SQLite file that was in use before this change is brought up to date with nobody recorded on its records, so a record a person added then reads the same as the sample data (WHO-4).
35. **New sign-ups are switched off by hand.** AUTH-7 depends on a setting in Supabase's dashboard. The app can't check it, and with it on, anyone could make an account and get in.
36. **A removed person can still get in for up to an hour.** The backend checks the token itself (AUTH-8) and doesn't ask Supabase, so a token given out before the person was removed stays good until it runs out.
37. **The tests never run on Postgres.** Every test uses SQLite. What only Postgres does, the lock on every table and the move of the id counters after a seed, is written and has not been run yet: the first run on Supabase is still to do, and it is checked by hand there.
38. **Search reads every name.** Each search reads the name of every organization, contact and deal (SEARCH-7). That is fine for one team's records and needs another look at tens of thousands.
39. **One odd answer from the key fetch is taken for a bad sign-in.** When the reply to the fetch of the public keys is JSON but not the expected shape, the backend answers 401, not 503 (AUTH-8), so the person sees the sign-in screen, not "try again in a moment".
40. **With local storage blocked, the stand-in can't sign in.** The stand-in keeps its sign-in in the browser's local storage (AUTH-9) and doesn't allow for a browser that blocks it. The real sign-in is not affected.
41. **To confirm with the first deploy: Render's build.** Whether Render's Python service honours the Node version pinned in `package.json`, and finds `uv` when the app starts, is not proved until the first deploy. If the pin is ignored, setting `NODE_VERSION` in `render.yaml` is the fallback; if `uv` is missing at the start, starting `.venv/bin/uvicorn` directly is.
