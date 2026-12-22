# Spec: Accountable

This describes the whole of Accountable as it stands today: what it does and how it is designed. It is the first document to read. This file is a short summary of the whole product with an index; the detail lives in one file per area in `docs/specs/`. It is built on the stack in `docs/TECH_STACK.md`, with the look in the brand skill (`.claude/skills/brand/SKILL.md`). A change that alters what the product does updates this spec in the same change, so the spec and the code always agree.

Requirements have IDs (such as **PIPE-3**) so that plans and tests can point to them. An ID keeps its number for good.

The dashboard and the pipeline follow two chosen mockups, `docs/mockups/final-dashboard.html` and `docs/mockups/final-pipeline.html`, each with a screenshot beside it. They settle the layout; the requirements in the area files settle the behaviour. The mockups show light mode only. The other files in `docs/mockups/` are options that weren't chosen.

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

## Index

Read this file first, then only the area files a change touches.

| Area | File | Requirement IDs |
|---|---|---|
| Rules everywhere, the shell, tables, record pages, deleting | `docs/specs/general.md` | GEN, NAV, TBL, REC, DEL |
| Organizations | `docs/specs/organizations.md` | ORG |
| Contacts | `docs/specs/contacts.md` | CON |
| Deals | `docs/specs/deals.md` | DEAL, DEALS |
| Activities and timelines | `docs/specs/activities.md` | ACT, TIME |
| Pipeline | `docs/specs/pipeline.md` | PIPE |
| Dashboard | `docs/specs/dashboard.md` | DASH |
| Light and dark mode, type, color, shape, words | `docs/specs/look-and-feel.md` | THEME |
| Technical design: shape, libraries, database tables, API, sample data, commands | `docs/specs/technical.md` | SEED |
| Testing | `docs/specs/testing.md` | |
| Known limits and open decisions | `docs/specs/known-limits.md` | |

Similar names: DEAL is a rule about the deal record; DEALS is a rule about the Deals table and the deal's page. Both are in `deals.md`.

## Not built

Sign-in, user accounts and several users; a record of who did what; use from beyond the computer it runs on; following the computer's own light or dark setting; a layout for phones; AI features; email, calendar and phone integrations; currencies other than US dollars; reports beyond the dashboard; tags and custom fields; changing the pipeline stages; import and export; a search across all records; undo for deletes; warnings about duplicate contacts.
