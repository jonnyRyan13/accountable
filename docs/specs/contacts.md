# Spec: contacts

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

## The record

| Field | Rules |
|---|---|
| Name | Required |
| Email | Optional; must look like an email address |
| Phone | Optional |
| Job title | Optional |
| Organization | Optional |
| Status | Lead, Qualified or Customer. A new contact starts as Lead. A lead is a contact with the Lead status; there is no separate list of leads |
| Added by, last changed by | Set by the app; see WHO-1 |

## The Contacts table

The rules every table shares (TBL-1 to TBL-6) are in `general.md`.

| Table | Columns | Default order |
|---|---|---|
| Contacts | Name, organization, job title, email, phone, status | Name |

- **CON-1** The Contacts table has a status filter: All, Lead, Qualified, Customer, each with its count.

## The contact's page

- **CON-2** A contact's page shows their details, a link to their organization, the deals they are the main contact on, and their timeline.
- **CON-3** A contact's timeline holds the activities logged on the contact, plus the activities and stage changes of every deal they are the main contact on. An entry from a deal names the deal and links to it.
