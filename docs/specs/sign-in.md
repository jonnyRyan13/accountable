# Spec: sign-in and who did what

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

This file holds signing in and out (AUTH) and the record of who added and changed things (WHO).

Similar names: AUTH is about getting into the app; WHO is about the names shown on records once you are in.

## Signing in

The layout of the sign-in screen is `docs/changes/multi-user/mockups/final.html`.

- **AUTH-1** Signed out, every address shows the sign-in screen and nothing else of the app. Every route under `/api` refuses a request that has no valid sign-in.
- **AUTH-2** The sign-in screen is in two halves: the Accountable name and its tagline on a dark half in the sidebar's color, and on the other half the heading "Sign in", an email field, a password field and a "Sign in" button. It follows the theme (THEME-3). There is no sign-up and no password reset; one line reads "Forgotten your password? Ask whoever added you."
- **AUTH-3** A failed sign-in says "Email or password is wrong." and doesn't say which. An empty field is reported next to the field (GEN-8). When the sign-in service can't be reached, the screen says "Accountable can't reach the sign-in service. Check your connection, then try again."
- **AUTH-4** After signing in, the person lands on the address they asked for. With no address asked for, that is the Dashboard (GEN-1).
- **AUTH-5** A person stays signed in after a refresh and after the browser restarts, until they sign out. When the sign-in runs out, they see the sign-in screen, and after signing in they land back on the page they were on.
- **AUTH-6** "Sign out" is in the menu (MENU-1). It shows the sign-in screen.
- **AUTH-7** People are added in Supabase's dashboard, with an email and a password. Everyone who can sign in can do everything: there are no roles.
- **AUTH-8** The backend checks the sign-in on every request and takes the person from it, never from anything else in the request. It checks the token itself, with the Supabase project's public keys, which it fetches and keeps for ten minutes.

### The stand-in sign-in

- **AUTH-9** A stand-in sign-in exists for the tests and for running on the local SQLite file. It has two fixed people. The sign-in screen then shows one button for each of them, and no password is asked for. Everything else works as it does with a real sign-in, WHO-1 to WHO-5 included.
- **AUTH-10** The stand-in is on only when a setting turns it on. With neither the stand-in nor the Supabase settings, the app refuses to start. With the stand-in on and `DATABASE_URL` pointing at Supabase, the app refuses to start, so the team's data can never be opened without a real sign-in.

## Who did what

- **WHO-1** Each organization, contact, deal and activity records who added it, who last changed it and when it was last changed. A stage change records who made it. Any saved change counts, including a "Done" tick on a follow-up and a move on the pipeline. A move counts for the deal that was moved, not for the cards that shifted to make room.
- **WHO-2** It shows in two places. A record's page reads "Added by Dana on 7 Dec 2026, last changed by Sam on 9 Dec 2026" (REC-2). A timeline entry names who added the activity, and a stage change reads "Moved from Proposal to Negotiation by Dana" (TIME-1). It doesn't show in the tables, on the Dashboard or on Pipeline cards.
- **WHO-3** "Last changed" shows only after a record's first edit. Until then the line reads "Added by Dana on 7 Dec 2026".
- **WHO-4** A person is shown by the name typed into their details in Supabase, or by their email when there is no name. The initials on the menu button come from the same text: the first letters of the first and last words of a name, or the first two letters of an email. The sample data shows "Sample data" as who added it, and a stage change from the sample data names nobody.
- **WHO-5** Accountable keeps its own list of people, with each one's name and email, refreshed each time they sign in. A record still shows a person's name after they are removed from Supabase.
