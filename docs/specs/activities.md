# Spec: activities and timelines

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

## The record

| Field | Rules |
|---|---|
| Type | Note, Call or Email |
| Relates to | Exactly one contact or one deal |
| Description | Required |
| When it happened | Date and time; defaults to now |
| Follow-up date | Optional |
| Done | Only for an activity with a follow-up date; starts as not done. Giving a done follow-up a new date makes it not done again, unless the same edit marks it done |
| Added by, last changed by | Set by the app; see WHO-1 |

- **ACT-1** A follow-up is overdue when its date is before today and it isn't done. It is coming up when its date is today or in the next seven days and it isn't done. A follow-up further ahead shows only in the timeline.

## Timelines

- **TIME-1** Timelines are newest first. Each entry shows its type, description, when, and who added it (WHO-2). A stage change reads "Moved from Proposal to Negotiation by Dana".
- **TIME-2** A "Log activity" form sits at the top of every timeline: type, description, when, and an optional follow-up date. On a contact's page it logs against the contact. If "when" is left as the form opened, the activity is logged at the moment it is saved.
- **TIME-3** An activity can be edited and deleted from its timeline entry. A follow-up shows its date and a "Done" checkbox; an overdue one is tagged "Overdue".
