# Spec: deals

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

## The record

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
| Added by, last changed by | Set by the app; see WHO-1 |

- **DEAL-1** Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **DEAL-2** When a deal's stage changes, by dragging or in the edit form, its probability becomes the new stage's usual one. A probability set by hand is kept until the next stage change. The probability of a Won or Lost deal can't be edited.
- **DEAL-3** A deal's close date is its expected close date while it is open, and its closed-on date once it is Won or Lost. Moving to Won or Lost sets closed-on to today.
- **DEAL-4** Moving a Won or Lost deal to an open stage reopens it: closed-on is cleared and the close date is the expected one again, editable. The expected date is the one the deal had before it closed, not the day it closed, so a reopened deal isn't late by the next morning.
- **DEAL-5** An open deal is late when its expected close date is before today.
- **DEAL-6** Changing a deal's organization clears its main contact if that contact isn't at the new organization.
- **DEAL-7** Every stage change is recorded: from stage, to stage, when and who made it (WHO-1). The record can't be edited or deleted on its own; it goes when the deal is deleted.

## The Deals table

The rules every table shares (TBL-1 to TBL-6) are in `general.md`.

| Table | Columns | Default order |
|---|---|---|
| Deals | Name, organization, main contact, stage, value, probability, close date | Close date, soonest first |

- **DEALS-1** A late deal has a "Late" tag beside its close date, and the date is in Raspberry.
- **DEALS-2** The Deals table has a stage filter: All, Open, Won, Lost, and each stage.

## The deal's page

- **DEALS-3** A deal's page shows its details, links to its organization and main contact, and its timeline: its activities and its stage changes.
