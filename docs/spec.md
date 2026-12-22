# Spec: Accountable

This describes the whole of Accountable as it stands today: what it does and how it is designed. It is the first document to read. This file is a short summary of the whole product with an index; the detail lives in one file per area in `docs/specs/`. It is built on the stack in `docs/TECH_STACK.md`, with the look in the brand skill (`.claude/skills/brand/SKILL.md`). A change that alters what the product does updates this spec in the same change, so the spec and the code always agree.

Requirements have IDs (such as **PIPE-3**) so that plans and tests can point to them. An ID keeps its number for good.

The dashboard and the pipeline follow two chosen mockups, `docs/mockups/final-dashboard.html` and `docs/mockups/final-pipeline.html`, each with a screenshot beside it. They settle the layout; the requirements in the area files settle the behaviour. The mockups show light mode only. The other files in `docs/mockups/` are options that weren't chosen. The top bar, the search results, the menu and the sign-in screen follow a third chosen mockup, `docs/changes/multi-user/mockups/final.html`, which shows light and dark mode, with screenshots in `shots/` beside it. `top-bar-options.html` in the same folder holds the options it was chosen from.

## The problem and the product

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies it deals with, who its contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM that a small team shares on the web: a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional, and be a pleasure to use.

- **Who uses it.** A small sales team, every day. Everyone signs in and works on the same organizations, contacts and deals, and everyone can do everything. People are added in Supabase's dashboard. No other systems are involved.
- **Five sections.** Dashboard (how sales are going at a glance), Organizations (the companies), Contacts (the people, including leads and customers), Deals (the potential sales) and Pipeline (the deals as cards on a board).
- **Four kinds of record.** Organization, contact, deal and activity (a note, call or email, with an optional follow-up).
- **Who did what.** Each record shows who added it and who last changed it.
- **Search and the menu.** A search box in the top bar finds any organization, contact or deal by name. A menu under the person's initials holds the theme (light, dark or system) and signing out.
- **Expected revenue** is each open deal's value times its probability of close, added up.

These hold for every change:

- It runs on the developer's computer with one documented command that works on Mac, Linux and Windows, once `.env.example` has been copied to `.env`. The team's copy runs on the web, on Render.
- The team's data and sign-in are on Supabase, so using them needs an internet connection. The tests need none, and neither does running on the local SQLite file.
- Every change the user makes is kept: it's there after a browser refresh and every time the app starts.
- One documented command resets the data to the sample data. It can't replace the team's data by accident (SEED-5).
- It comes with realistic sample data, so every screen looks alive the first time it starts.

## Index

Read this file first, then only the area files a change touches.

| Area | File | Requirement IDs |
|---|---|---|
| Rules everywhere, the shell, the menu, tables, record pages, deleting | `docs/specs/general.md` | GEN, NAV, MENU, TBL, REC, DEL |
| Sign-in and who did what | `docs/specs/sign-in.md` | AUTH, WHO |
| Search across all records | `docs/specs/search.md` | SEARCH |
| Organizations | `docs/specs/organizations.md` | ORG |
| Contacts | `docs/specs/contacts.md` | CON |
| Deals | `docs/specs/deals.md` | DEAL, DEALS |
| Activities and timelines | `docs/specs/activities.md` | ACT, TIME |
| Pipeline | `docs/specs/pipeline.md` | PIPE |
| Dashboard | `docs/specs/dashboard.md` | DASH |
| Light and dark mode, type, color, shape, words | `docs/specs/look-and-feel.md` | THEME |
| Technical design: shape, libraries, database tables, API, sample data, commands, the built app, settings, deploying | `docs/specs/technical.md` | SEED |
| Testing | `docs/specs/testing.md` | |
| Known limits and open decisions | `docs/specs/known-limits.md` | |

Similar names: DEAL is a rule about the deal record; DEALS is a rule about the Deals table and the deal's page. Both are in `deals.md`. SEARCH is the search box in the top bar, across all records; TBL-1 is the search box above one table.

## Not built

Roles and permissions (everyone can do everything); a sign-up page; signing in with Google or a magic link; a password reset; a way to set a person's name in the app; a record of who deleted what; a warning when two people edit the same record; other people's changes appearing without a reload; a page of search results; search beyond names; a layout for phones; AI features; email, calendar and phone integrations; currencies other than US dollars; reports beyond the dashboard; tags and custom fields; changing the pipeline stages; import and export; undo for deletes; warnings about duplicate contacts.
