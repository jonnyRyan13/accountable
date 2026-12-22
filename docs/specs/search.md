# Spec: search

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

Similar names: SEARCH is the search box in the top bar, which looks across all records. TBL-1, in `general.md`, is the search box above one table, which filters that table's rows.

The layout of the search box and its results is `docs/changes/multi-user/mockups/final.html`.

- **SEARCH-1** A search box sits in the top bar, so on every screen (NAV-4). Its hint reads "Search organizations, contacts and deals".
- **SEARCH-2** It matches part of a name, ignoring case: an organization's name, a contact's name or a deal's name. Every deal counts, Won and Lost too. Nothing else is matched: not an email, a phone number or notes. Spaces before and after what was typed are ignored. An accent has to be typed to match, but how it is stored doesn't matter: "é" kept as one character and "é" kept as an "e" and a separate mark are the same letter. "ß" and "ss" match each other.
- **SEARCH-3** Results show in a list under the box as the person types. They are grouped by kind, in the order Organizations, Contacts, Deals, each group under its heading and in order of name. In that order case is ignored and a letter with an accent sits with its plain letter: "Émile" is with the E names, not after Z. A group shows at most five results; a kind with none isn't listed. Each result shows its name, with the part that matches in bold and in Cerulean's text version, and one detail beside it: an organization's industry, a contact's organization or a deal's stage, shown as its stage tag. An organization with no industry, or a contact with no organization, shows no detail. Where the match can't be shown in the name, as with "strasse" in "Straße", the name has no bold. The first result is marked, and each new list of results starts with its first result marked.
  - The search runs 0.2 seconds after the last key. While the first answer to a search is on its way, the list reads "Searching…".
  - While the same search is still being typed, added to or deleted from at its end, the last list stays on screen until the new one arrives. It is to look at only: a result in it can't be opened until the list is the answer to what is typed now. A different search doesn't keep the old list.
  - A search that fails shows the error in the list, in place of results.
- **SEARCH-4** Clicking a result opens the record's page, closes the list and clears the box. Moving the mouse over a result marks it. Clicking away from the box closes the list and keeps what was typed; coming back to the box, by focus or by a click, opens it again.
- **SEARCH-5** The list works with the keyboard: the arrow keys move through the results, Enter opens the one marked, and Escape closes the list. The arrow keys stop at the first and last result: they don't wrap round. The marked result is kept in view. Escape keeps what was typed, and works while an answer is still on its way; an arrow key opens the list again.
- **SEARCH-6** When nothing matches, the list reads "No matches." A screen reader says this, and an error, aloud.
- **SEARCH-7** The backend does the matching, and gives the same results on SQLite and on Postgres. It reads every name of each kind and does the matching and the ordering itself, not in the database, because the two databases treat case and order differently. `%` and `_` are plain characters in a search. A search with nothing typed, or only spaces, finds nothing.
