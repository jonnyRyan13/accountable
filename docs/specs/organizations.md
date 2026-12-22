# Spec: organizations

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

## The record

| Field | Rules |
|---|---|
| Name | Required |
| Website | Optional. Saved with `https://` in front if typed without it, so its link opens the website |
| Industry | Optional, chosen from a fixed list (the industries in the sample data, plus Other) |
| Notes | Optional, free text |
| Added by, last changed by | Set by the app; see WHO-1 |

## The Organizations table

The rules every table shares (TBL-1 to TBL-6) are in `general.md`.

| Table | Columns | Default order |
|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name |

## The organization's page

- **ORG-1** An organization's page shows its details, its contacts and its deals, each as a short table linking to the record, with a button to add a contact or a deal already set to this organization.
