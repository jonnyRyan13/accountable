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
9. **"From Google Fonts" conflicts with "needs no internet".** The fonts are bundled with the app instead.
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

20. **The mode belongs to the browser, not to the data.** It is the one choice that isn't in the database (THEME-2), so it doesn't follow the user to another browser, and clearing the browser's site data puts the app back in light mode. A settings table would fix both when there is more than one setting to keep.
21. **The app ignores the computer's own dark setting.** Someone whose computer is in dark mode still gets light mode until they switch. Following the computer the first time, and the user's choice after that, is a small later change.
22. **Three brand colors are dim as fills on dark green.** Against a dark panel Cerulean is about 3.7:1, Raspberry about 4.1:1 and the light-mode Slate about 2.9:1. Cerulean and Raspberry are clear enough for a bar, a band or a button, but not for small text, which is why each has a lighter text version in dark mode. Slate is lightened for dark mode altogether.
23. **The mockups are light mode only.** Dark mode has no mockup; the screenshots in `docs/changes/dark-mode/` are the record of how it looks.
