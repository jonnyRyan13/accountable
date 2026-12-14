# Spec: Accountable

This describes the whole of Accountable as it stands today: what it does and how it is designed. It is the first document to read. It is built on the stack in `docs/TECH_STACK.md`, with the look in the brand skill (`.claude/skills/brand/SKILL.md`). A change that alters what the product does updates this spec in the same change, so the spec and the code always agree.

Requirements have IDs (such as **PIPE-3**) so that plans and tests can point to them. An ID keeps its number for good.

The dashboard and the pipeline follow two chosen mockups, `docs/mockups/final-dashboard.html` and `docs/mockups/final-pipeline.html`, each with a screenshot beside it. They settle the layout; the requirements below settle the behaviour. The mockups show light mode only. The other files in `docs/mockups/` are options that weren't chosen.

## The problem and the product

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies it deals with, who its contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional, and be a pleasure to use.

- **Who uses it.** One salesperson, on their own computer, every day. The rest of the sales team joins later. No other systems are involved.
- **Five sections.** Dashboard (how sales are going at a glance), Organizations (the companies), Contacts (the people, including leads and customers), Deals (the potential sales) and Pipeline (the deals as cards on a board).
- **Four kinds of record.** Organization, contact, deal and activity (a note, call or email, with an optional follow-up).
- **Expected revenue** is each open deal's value times its probability of close, added up.

These hold for every change:

- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change the user makes is kept: it's there after a browser refresh and every time the app starts.
- One documented command resets the data to the sample data.
- It comes with realistic sample data, so every screen looks alive the first time it starts.

## 1. Rules that apply everywhere

- **GEN-1** One user, no sign-in. The app opens on the Dashboard.
- **GEN-2** Every change is saved to the database as it is made. It is there after a refresh and after a restart. The one thing kept elsewhere is the choice of light or dark mode, which stays in the browser (THEME-2).
- **GEN-3** The app needs no internet connection. Fonts and every other asset are served from the app itself.
- **GEN-4** Money is whole US dollars, shown as `USD 48,000`. Where space is tight (chart axes, pipeline cards) it is shortened to `USD 48K` or `USD 1.2M`, with the full figure on hover.
- **GEN-5** Dates are shown as `7 Dec 2026`. "Today" is the date on the user's computer.
- **GEN-6** A light mode and a dark mode (THEME-1 to THEME-4), both designed for a window 1280 px wide or more. Below that the page scrolls sideways; nothing overlaps or is cut off. The page's minimum width is 1264 px, so a 1280 px window with a scrollbar doesn't scroll sideways.
- **GEN-7** Every screen has a loading state, an empty state with a way to add the first record, and a plain message when something fails: "Accountable can't reach its backend. Check that it is still running, then try again." when the backend isn't answering, and "Something went wrong in Accountable. Try again." when the backend fails. Opening a record that no longer exists shows "This record was deleted" with a link back to its table.
- **GEN-8** A form says what is wrong next to the field, in words, when it is saved with a mistake. Nothing is saved until the form is valid.

## 2. Records

### Organization

| Field | Rules |
|---|---|
| Name | Required |
| Website | Optional. Saved with `https://` in front if typed without it, so its link opens the website |
| Industry | Optional, chosen from a fixed list (the industries in the sample data, plus Other) |
| Notes | Optional, free text |

### Contact

| Field | Rules |
|---|---|
| Name | Required |
| Email | Optional; must look like an email address |
| Phone | Optional |
| Job title | Optional |
| Organization | Optional |
| Status | Lead, Qualified or Customer. A new contact starts as Lead. A lead is a contact with the Lead status; there is no separate list of leads |

### Deal

| Field | Rules |
|---|---|
| Name | Required |
| Organization | Required |
| Main contact | Optional. Must be a contact at the deal's organization |
| Stage | New, Qualified, Proposal, Negotiation, Won or Lost. Starts at New unless added in a pipeline column |
| Value | Required, whole US dollars, zero or more |
| Probability of close | 0 to 100 percent, whole number |
| Expected close date | Required |
| Closed on | Set by the app when the deal moves to Won or Lost |
| Place in its column | Set by the app; see PIPE-2 |

- **DEAL-1** Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **DEAL-2** When a deal's stage changes, by dragging or in the edit form, its probability becomes the new stage's usual one. A probability set by hand is kept until the next stage change. The probability of a Won or Lost deal can't be edited.
- **DEAL-3** A deal's close date is its expected close date while it is open, and its closed-on date once it is Won or Lost. Moving to Won or Lost sets closed-on to today.
- **DEAL-4** Moving a Won or Lost deal to an open stage reopens it: closed-on is cleared and the close date is the expected one again, editable. The expected date is the one the deal had before it closed, not the day it closed, so a reopened deal isn't late by the next morning.
- **DEAL-5** An open deal is late when its expected close date is before today.
- **DEAL-6** Changing a deal's organization clears its main contact if that contact isn't at the new organization.
- **DEAL-7** Every stage change is recorded: from stage, to stage and when. The record can't be edited or deleted on its own; it goes when the deal is deleted.

### Activity

| Field | Rules |
|---|---|
| Type | Note, Call or Email |
| Relates to | Exactly one contact or one deal |
| Description | Required |
| When it happened | Date and time; defaults to now |
| Follow-up date | Optional |
| Done | Only for an activity with a follow-up date; starts as not done. Giving a done follow-up a new date makes it not done again, unless the same edit marks it done |

- **ACT-1** A follow-up is overdue when its date is before today and it isn't done. It is coming up when its date is today or in the next seven days and it isn't done. A follow-up further ahead shows only in the timeline.

### Deleting

- **DEL-1** Deleting an organization deletes its contacts, its deals, and everything those deletions delete.
- **DEL-2** Deleting a contact deletes the activities logged on them and the deals they are the main contact on.
- **DEL-3** Deleting a deal deletes the activities logged on it and its stage changes.
- **DEL-4** Before anything is deleted, a dialog names the record and lists how many records of each kind will go with it, such as "This also deletes 3 contacts, 2 deals and 14 activities." The counts are the true totals after following every rule above. Kinds with a count of zero aren't listed.
- **DEL-5** The dialog's confirm button reads "Delete" and the cancel button has the focus when it opens. Pressing Escape cancels.
- **DEL-6** Deleting an activity asks first too, with no counts.

## 3. Screens

### Shell

- **NAV-1** A sidebar on the left holds the Accountable name, five links (Dashboard, Organizations, Contacts, Deals, Pipeline) and, at its foot, the switch between light and dark mode (THEME-1). The current section is marked.
- **NAV-2** Every screen has its own address, so refresh, back and forward work, and a record's page can be bookmarked: `/`, `/organizations`, `/organizations/12`, `/contacts`, `/contacts/7`, `/deals`, `/deals/31`, `/pipeline`.
- **NAV-3** Record pages show where they are, such as "Deals / Northwind renewal", with the first part a link back to the table.

### Light and dark mode

- **THEME-1** A button at the foot of the sidebar, so on every screen, switches between light and dark mode. It reads "Dark mode" in light mode and "Light mode" in dark mode. The whole app changes at once, without a reload, and nothing else on the screen changes: the address, any open form and any search stay as they were. The button works with the keyboard like any other.
- **THEME-2** The app opens in light mode the first time. After that it opens in the mode last chosen, after a refresh and after a restart, and it is in that mode from the first thing it shows, without showing the other mode first. The choice is kept in the browser's local storage, not in the database: `npm run seed` doesn't reset it, and another browser starts in light mode. The app doesn't follow the computer's own light or dark setting.
- **THEME-3** Everything follows the mode: every screen, the sidebar, tables, forms, dialogs, messages, tags, a card while it is dragged, and the charts with their axes, legends and tooltips.
- **THEME-4** In dark mode, text is at least 4.5:1 against its background. Bold text at 14 px or more may be 3:1.

### Tables (Organizations, Contacts, Deals)

- **TBL-1** A search box filters the rows as the user types. It matches any text column shown in the table, ignoring case.
- **TBL-2** Clicking a column heading sorts by it; clicking again reverses the order. The heading shows the direction. Money and dates sort by value, not as text.
- **TBL-3** An "Add" button opens a form in a dialog. Each row has Edit and Delete, and clicking the row's name opens the record's page.
- **TBL-4** The table shows how many rows match, such as "18 of 64 contacts". When nothing matches, it says so and offers to clear the search.
- **TBL-5** Tables show 25 rows a page.
- **TBL-6** Search, filter, sort and page are kept in the address, so they survive a refresh and the back button.

Columns:

| Table | Columns | Default order |
|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name |
| Contacts | Name, organization, job title, email, phone, status | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Close date, soonest first |

- **CON-1** The Contacts table has a status filter: All, Lead, Qualified, Customer, each with its count.
- **DEALS-1** A late deal has a "Late" tag beside its close date, and the date is in Raspberry.
- **DEALS-2** The Deals table has a stage filter: All, Open, Won, Lost, and each stage.

### Record pages

- **ORG-1** An organization's page shows its details, its contacts and its deals, each as a short table linking to the record, with a button to add a contact or a deal already set to this organization.
- **CON-2** A contact's page shows their details, a link to their organization, the deals they are the main contact on, and their timeline.
- **CON-3** A contact's timeline holds the activities logged on the contact, plus the activities and stage changes of every deal they are the main contact on. An entry from a deal names the deal and links to it.
- **DEALS-3** A deal's page shows its details, links to its organization and main contact, and its timeline: its activities and its stage changes.
- **TIME-1** Timelines are newest first. Each entry shows its type, description, and when. A stage change reads "Moved from Proposal to Negotiation".
- **TIME-2** A "Log activity" form sits at the top of every timeline: type, description, when, and an optional follow-up date. On a contact's page it logs against the contact. If "when" is left as the form opened, the activity is logged at the moment it is saved.
- **TIME-3** An activity can be edited and deleted from its timeline entry. A follow-up shows its date and a "Done" checkbox; an overdue one is tagged "Overdue".
- **REC-1** Record pages have Edit and Delete. After deleting, the app goes back to the table.

### Pipeline

The layout is `docs/mockups/final-pipeline.html`.

- **PIPE-1** Five columns. The first four are the open stages in order: New, Qualified, Proposal, Negotiation. The fifth holds two boxes, Won above Lost. Each column is at least 232 px wide, the columns share any spare width, and the board scrolls sideways when the window is too narrow for all five.
- **PIPE-2** A card can be dragged to any place in any open column, or into the Won or the Lost box, which are separate places to drop. It stays where it was dropped, after a refresh and a restart. Each open column has a drop place under its last card, so a card dropped below the others goes last. A card created anywhere else goes to the top of its stage.
- **PIPE-3** Dropping a card in another column changes the deal's stage, with everything in DEAL-2 to DEAL-4 and DEAL-7.
- **PIPE-4** An open deal's card shows its name, organization, value and close date, and its probability as a thin bar in the stage's color with the percentage beside it. A late deal's card has the "Late" tag and its date in Raspberry. A Won or Lost deal is a compact row: name, value and "Closed" with the date; it can be dragged like a card. Clicking a card or row (not dragging) opens the deal.
- **PIPE-5** Beside the page title: an "Add deal" button. Above the board, a summary panel with the total value, expected revenue and count of all open deals, and under them a single bar split into the four open stages, each part in its stage's color and as wide as its share of the open value, with a legend giving each stage's name and value. Each open column has a heading panel with the stage's name, its count, its total value and its expected revenue. The Won and Lost boxes show their count and total value for the last 30 days. All figures change as soon as a card is dropped, without waiting for the server.
- **PIPE-6** Won and Lost show the deals closed in the last 30 days: today and the 29 days before it. Below each list a line reads "23 older deals" and links to the Deals table filtered to that stage.
- **PIPE-7** Each open column, and each of the Won and Lost boxes, has an "Add deal" button that opens the deal form with the stage set to that one.
- **PIPE-8** Cards can be moved with the keyboard: Space picks one up, the arrow keys move it, Space drops it, Escape puts it back.
- **PIPE-9** After a move to another column, a message such as "Northwind renewal moved to Won" appears for eight seconds with an Undo button. Undo puts the card, its stage, probability and dates back as they were and removes the stage-change entry. Only a deal's latest move can be undone: the backend refuses any other with "This move can no longer be undone.", and the app says "The move couldn't be undone."
- **PIPE-10** If saving a move fails, the card goes back and a message says the move wasn't saved.

### Dashboard

The layout is `docs/mockups/final-dashboard.html`: the four figures in a row, then the line chart beside the bar chart, then a bottom row split 50 / 25 / 25: the funnel takes half, follow-ups a quarter and recent activity a quarter. In the two quarter-width lists each row is compact: the date sits under the text, and an activity's type tag above its text.

- **DASH-1** Four figures across the top: revenue won this month, deals won this month, open pipeline value, expected revenue. The two "this month" figures show the change from last month: revenue as a percentage ("Down 42% from November"), deals won as a count ("Down 3 from November"), equal months as "Same as November", and revenue after a month with none as "Up from nothing in November". The open pipeline figure links to the Pipeline.
- **DASH-2** A line chart of revenue won in each of the last six months, including this one. A deal counts in the month of its closed-on date.
- **DASH-3** A bar chart of deals won and deals lost in each of the same six months.
- **DASH-4** A funnel of value by stage, New to Won, drawn as a real funnel: five bands stacked from New at the top to Won at the bottom, centered, each in its stage's color and as wide as its value, with slanted sides that narrow to the next band. Each band's value is the total value of the deals that have reached that stage or a later one. A Lost deal counts up to the stage it was in when it was lost; one added straight into Lost counts in New only. Won counts every won deal. The stage's name and value sit beside its band, not on it, and a line below says what share of the value that enters the pipeline is won.
- **DASH-5** Recent activity: the latest six activities and stage changes, each linking to its contact or deal.
- **DASH-6** Follow-ups: overdue first (oldest first), then coming up (soonest first), each with its date, description, the contact or deal it belongs to as a link, and a "Done" checkbox. Ticking it removes the row. The panel scrolls once the list is taller than 560 px, and its heading shows the counts.
- **DASH-7** Every figure is worked out from the database when the page loads, and again after any change made on the page.
- **DASH-8** Charts have a tooltip with the exact figure, labelled axes, and a line of text for screen readers that says what the chart shows.

## 4. Look and feel

All of this follows the brand skill, which wins over anything here.

### Type

| Use | Font |
|---|---|
| Headings, labels, body | Instrument Sans |
| The tagline under the Accountable name; empty-state lines | Instrument Serif |
| Money, percentages, dates, counts | JetBrains Mono, with tabular figures so columns line up |

The fonts are installed as npm packages and served by the app (GEN-3), not loaded from Google.

### Color

Light mode is the default. Dark mode is green: a dark green page, with the sidebar, panels and dialogs in different shades of green. The brand colors mean the same in both modes.

| Token | Light | Dark | Use |
|---|---|---|---|
| Page | `#F0F4F5` | `#061F17` | Page background |
| Panel | `#FFFFFF` | `#0C2E22` | Panels and cards |
| Raised | `#FFFFFF` | `#143D2E` | Dialogs, inputs, secondary buttons |
| Message | `#073B4C` | `#1D5441` | Messages and chart tooltips, with white text |
| Sidebar | `#073B4C` | `#03140E` | Sidebar background |
| Ink | `#073B4C` | `#CDD8DB` | Text |
| Ink soft | `#52727D` | `#8FB5A5` | Secondary text, axis labels |
| Line | `#DDE5E7` | `#24503F` | Row dividers inside a panel |
| Border | `#CDD8DB` | `#3F7460` | Outlines of inputs and secondary buttons |
| Sea Green | `#06D6A0` | `#06D6A0` | Primary buttons (Midnight text), Won, success |
| Marigold | `#FFC145` | `#FFC145` | Second series, Qualified |
| Coral | `#F78C6B` | `#F78C6B` | Third series, Proposal |
| Cerulean | `#118AB2` | `#118AB2` | New, information; links use its text version, underlined |
| Raspberry | `#EF476F` | `#EF476F` | Late, overdue, Lost, Delete |

Each brand color has a text version for small text, tags and links, because the color itself is too bright or too dim to read at that size:

| Color | Text version in light mode | Text version in dark mode |
|---|---|---|
| Sea Green | `#047A5C` | `#06D6A0` |
| Marigold | `#8A5A00` | `#FFC145` |
| Coral | `#B5482A` | `#F78C6B` |
| Cerulean | `#0E7396` | `#5CC4E6` |
| Raspberry | `#C72C52` | `#FF8FA8` |

The light versions are each about 5:1 against white. The dark versions are each at least 5:1 against Page, Panel and Raised. A tag's background is a pale tint of its color in light mode and a deep tint of it in dark mode. In dark mode the text version is at least 4.5:1 against that tint (THEME-4).

Stage colors, used on column headings, probability bars, stage tags and the funnel:

| Stage | Color |
|---|---|
| New | Cerulean |
| Qualified | Marigold |
| Proposal | Coral |
| Negotiation | Slate, a tint of Midnight: `#4F7482` in light mode, `#8FB0BC` in dark mode |
| Won | Sea Green |
| Lost | Raspberry |

A stage is never shown by color alone: its name is always there too.

Chart series follow the brand's order: Sea Green first, Marigold second, Coral third. On the won-and-lost bar chart, won is Sea Green and lost is Raspberry.

### Shape and layout

- Panels and cards are the Panel color (white in light mode), with 12 px rounded corners and no outline. In light mode they have a faint shadow. In dark mode they have none: a panel stands out by being a lighter green than the page, and a dialog by being lighter again. No panel has a border on one edge, and there is no line across the top of the page.
- Flat fills. The one allowed gradient is a soft fade under the revenue line.
- The sidebar is Midnight in light mode and the darkest green in dark mode, with Sea Mist text in both; the current section is marked with a Sea Green pill behind its label, in Midnight text.
- Spacing is in steps of 4 px; panels have 24 px of padding and 24 px between them.
- Buttons: primary is Sea Green with Midnight text; secondary is the Raised color with Ink text (white with Midnight in light mode); Delete is Raspberry with white text, in bold at 14 px or more.
- Every control shows a visible focus ring when reached by keyboard: 2 px, Cerulean in light mode and its lighter text version in dark mode.
- Movement is short (150 ms) and is switched off when the computer asks for reduced motion.

### Words

Plain business English. Buttons say what they do: "Add deal", "Log activity", "Delete". No exclamation marks, no jargon. Empty states are one line, such as "No deals yet."

## 5. Technical design

### Shape

- `frontend/`: React, TypeScript and Vite. One page per screen, routed in the browser.
- `backend/`: FastAPI. Serves a JSON API under `/api`. In development Vite passes `/api` requests on to it.
- One SQLite file, `backend/data/accountable.db`, ignored by git. An environment variable points the tests at a database of their own.
- All rules that change data (DEAL-1 to DEAL-7, DEL-1 to DEL-3, PIPE-2) live in the backend, so the table, the form and the board can't disagree. The frontend shows the result at once and corrects itself if the server says otherwise.
- Every color is a token, defined once for light mode and once for dark mode in `frontend/src/styles/tokens.css`. Styles and charts use the tokens and never a color of their own, so switching mode changes one set of values. The mode is the one thing the frontend keeps in the browser's local storage; the backend doesn't know about it.

### Libraries

Chosen for being popular and well supported.

| Need | Library |
|---|---|
| Routing | React Router |
| Fetching and caching API data | TanStack Query |
| Tables (sort, search, pages) | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit |
| Dialogs, menus, checkboxes | Radix UI primitives |
| Fonts | Fontsource packages |
| API validation | Pydantic |
| Database | SQLAlchemy Core |

### Tables in the database

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at |
| `contacts` | id, name, email, phone, job_title, organization_id (optional), status, created_at |
| `deals` | id, name, organization_id, contact_id (optional), stage, value, probability, expected_close_date, closed_on (optional), stage_before_close (optional), position, created_at |
| `activities` | id, type, contact_id or deal_id (exactly one), description, happened_at, follow_up_date (optional), done |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at |

Deleting is done in one transaction, so either everything in the dialog goes or nothing does. `position` is a number per stage; the backend renumbers a column when a card is dropped in it.

### API

| Method and path | Does |
|---|---|
| `GET /api/organizations`, `/contacts`, `/deals` | Lists, with the counts and names each table needs |
| `GET /api/<kind>/{id}` | One record with its linked records and timeline |
| `POST /api/<kind>`, `PATCH /api/<kind>/{id}` | Add, edit |
| `GET /api/<kind>/{id}/delete-preview` | The counts for the delete dialog |
| `DELETE /api/<kind>/{id}` | Delete, with linked records |
| `POST /api/deals/{id}/move` | Stage and place in column, from a drop. Returns what it changed |
| `POST /api/deals/{id}/undo-move` | Puts back what a move changed (PIPE-9) |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Log, edit (including Done), delete |
| `GET /api/pipeline` | Cards by column, column and board totals, older-deal counts |
| `GET /api/dashboard` | Every figure on the dashboard |

Searching, sorting and paging happen in the browser: the data for one salesperson is small enough to load whole.

### Sample data

- **SEED-1** A new database is filled with: about 20 organizations across at least six industries; about 60 contacts at every status, a few with no organization; about 50 deals at every stage; about 150 activities.
- **SEED-2** Dates are worked out from the day the data is created, so it always looks current: won and lost deals spread over each of the last six months and some older than 30 days, open deals due in the months ahead, three or four late, follow-ups due this week and a handful overdue.
- **SEED-3** Every deal has the stage changes that explain its current stage, so timelines and the funnel are filled in.
- **SEED-4** The data is the same every time, apart from the dates. `npm run seed` replaces the database with it.

### Commands

`npm run dev`, `npm test` and `npm run seed`, as in `docs/TECH_STACK.md`. `docs/STATUS.md` says how to run the app.

## 6. Testing

- Backend unit tests (pytest) for every rule in section 2: probabilities, close dates, reopening, each delete rule and its counts, the dashboard's figures and the funnel.
- Frontend unit tests (Vitest) for money and date formatting, late and overdue checks, and the totals the board shows while a card moves.
- End-to-end tests (Playwright) for what a salesperson does in each section: add, search, sort, edit and delete in each table; the status filter; a drag between columns and within one, checked again after a refresh; a move to Won and back; logging an activity and marking a follow-up done; the dashboard after a deal is won; switching to dark mode and back, with the choice still there after a reload.
- Before a change is called done, someone uses what it touched in a real browser, the way a salesperson would, checks each screen by eye against section 4, in light mode and in dark mode, and sees no errors in the console. Passing tests is necessary, but it isn't enough.

## 7. Not built

Sign-in, user accounts and several users; a record of who did what; use from beyond the computer it runs on; following the computer's own light or dark setting; a layout for phones; AI features; email, calendar and phone integrations; currencies other than US dollars; reports beyond the dashboard; tags and custom fields; changing the pipeline stages; import and export; a search across all records; undo for deletes; warnings about duplicate contacts.

## 8. Known limits and open decisions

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
