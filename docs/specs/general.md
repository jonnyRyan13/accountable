# Spec: rules that apply everywhere

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

This file holds the rules for the whole app (GEN), the shell (NAV), the three tables (TBL), record pages (REC) and deleting (DEL).

## Rules that apply everywhere

- **GEN-1** One user, no sign-in. The app opens on the Dashboard.
- **GEN-2** Every change is saved to the database as it is made. It is there after a refresh and after a restart. The one thing kept elsewhere is the choice of light or dark mode, which stays in the browser (THEME-2).
- **GEN-3** The app needs no internet connection. Fonts and every other asset are served from the app itself.
- **GEN-4** Money is whole US dollars, shown as `USD 48,000`. Where space is tight (chart axes, pipeline cards) it is shortened to `USD 48K` or `USD 1.2M`, with the full figure on hover.
- **GEN-5** Dates are shown as `7 Dec 2026`. "Today" is the date on the user's computer.
- **GEN-6** A light mode and a dark mode (THEME-1 to THEME-4), both designed for a window 1280 px wide or more. Below that the page scrolls sideways; nothing overlaps or is cut off. The page's minimum width is 1264 px, so a 1280 px window with a scrollbar doesn't scroll sideways.
- **GEN-7** Every screen has a loading state, an empty state with a way to add the first record, and a plain message when something fails: "Accountable can't reach its backend. Check that it is still running, then try again." when the backend isn't answering, and "Something went wrong in Accountable. Try again." when the backend fails. Opening a record that no longer exists shows "This record was deleted" with a link back to its table.
- **GEN-8** A form says what is wrong next to the field, in words, when it is saved with a mistake. Nothing is saved until the form is valid.

## Shell

- **NAV-1** A sidebar on the left holds the Accountable name, five links (Dashboard, Organizations, Contacts, Deals, Pipeline) and, at its foot, the switch between light and dark mode (THEME-1). The current section is marked.
- **NAV-2** Every screen has its own address, so refresh, back and forward work, and a record's page can be bookmarked: `/`, `/organizations`, `/organizations/12`, `/contacts`, `/contacts/7`, `/deals`, `/deals/31`, `/pipeline`.
- **NAV-3** Record pages show where they are, such as "Deals / Northwind renewal", with the first part a link back to the table.

## Tables (Organizations, Contacts, Deals)

- **TBL-1** A search box filters the rows as the user types. It matches any text column shown in the table, ignoring case.
- **TBL-2** Clicking a column heading sorts by it; clicking again reverses the order. The heading shows the direction. Money and dates sort by value, not as text.
- **TBL-3** An "Add" button opens a form in a dialog. Each row has Edit and Delete, and clicking the row's name opens the record's page.
- **TBL-4** The table shows how many rows match, such as "18 of 64 contacts". When nothing matches, it says so and offers to clear the search.
- **TBL-5** Tables show 25 rows a page.
- **TBL-6** Search, filter, sort and page are kept in the address, so they survive a refresh and the back button.

Each table's columns and default order are in its own file: `organizations.md`, `contacts.md` and `deals.md`.

## Record pages

- **REC-1** Record pages have Edit and Delete. After deleting, the app goes back to the table.

## Deleting

- **DEL-1** Deleting an organization deletes its contacts, its deals, and everything those deletions delete.
- **DEL-2** Deleting a contact deletes the activities logged on them and the deals they are the main contact on.
- **DEL-3** Deleting a deal deletes the activities logged on it and its stage changes.
- **DEL-4** Before anything is deleted, a dialog names the record and lists how many records of each kind will go with it, such as "This also deletes 3 contacts, 2 deals and 14 activities." The counts are the true totals after following every rule above. Kinds with a count of zero aren't listed.
- **DEL-5** The dialog's confirm button reads "Delete" and the cancel button has the focus when it opens. Pressing Escape cancels.
- **DEL-6** Deleting an activity asks first too, with no counts.
