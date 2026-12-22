# Spec: search

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

Similar names: SEARCH is the search box in the top bar, which looks across all records. TBL-1, in `general.md`, is the search box above one table, which filters that table's rows.

The layout of the search box and its results is `docs/changes/multi-user/mockups/final.html`.

- **SEARCH-1** A search box sits in the top bar, so on every screen (NAV-4). Its hint reads "Search organizations, contacts and deals".
- **SEARCH-2** It matches part of a name, ignoring case: an organization's name, a contact's name or a deal's name. Every deal counts, Won and Lost too. Nothing else is matched: not an email, a phone number or notes.
- **SEARCH-3** Results show in a list under the box as the person types. They are grouped by kind, in the order Organizations, Contacts, Deals, each group under its heading and in order of name. A group shows at most five results; a kind with none isn't listed. Each result shows its name, with the part that matches in bold, and one detail beside it: an organization's industry, a contact's organization or a deal's stage. The first result is marked.
- **SEARCH-4** Clicking a result opens the record's page, closes the list and clears the box.
- **SEARCH-5** The list works with the keyboard: the arrow keys move through the results, Enter opens the one marked, and Escape closes the list.
- **SEARCH-6** When nothing matches, the list reads "No matches."
- **SEARCH-7** The backend does the matching, and gives the same results on SQLite and on Postgres.
