# Spec: sign-in and who did what

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

This file holds signing in and out (AUTH) and the record of who added and changed things (WHO).

Similar names: AUTH is about getting into the app; WHO is about the names shown on records once you are in.

## Signing in

The layout of the sign-in screen is `docs/changes/multi-user/mockups/final.html`.

- **AUTH-1** Signed out, every address shows the sign-in screen and nothing else of the app. Every route under `/api` refuses a request that has no valid sign-in, except two: `GET /api/health`, so Render can check the app, and `GET /api/sign-in`, so the browser can learn how to sign in. Neither gives out any record. A refused request is answered 401 with "Sign in to carry on."
- **AUTH-2** The sign-in screen is in two halves: the Accountable name and its tagline on a dark half in the sidebar's color, and on the other half the heading "Sign in", an email field, a password field and a "Sign in" button. It follows the theme (THEME-3). There is no sign-up and no password reset; one line reads "Forgotten your password? Ask whoever added you."
- **AUTH-3** A failed sign-in says "Email or password is wrong." and doesn't say which. An empty field is reported next to the field (GEN-8). When the sign-in service can't be reached, the screen says "Accountable can't reach the sign-in service. Check your connection, then try again." When the sign-in service refuses for any other reason, such as too many tries, the screen says "Accountable couldn't sign you in. Try again in a moment." When the backend can't tell the browser how to sign in, the screen shows the message for a backend that isn't answering (GEN-7), with "Try again".
- **AUTH-4** After signing in, the person lands on the address they asked for. With no address asked for, that is the Dashboard (GEN-1).
- **AUTH-5** A person stays signed in after a refresh and after the browser restarts, until they sign out. When the sign-in runs out, they see the sign-in screen, and after signing in they land back on the page they were on. Before it shows the sign-in screen, the app asks Supabase once for a fresh token and tries the refused request once more, so a token that ran out while the sign-in is still good costs the person nothing.
- **AUTH-6** "Sign out" is in the menu (MENU-1). It shows the sign-in screen.
- **AUTH-7** People are added in Supabase's dashboard, with an email and a password. Everyone who can sign in can do everything: there are no roles. New sign-ups must be switched off in Supabase ("Allow new users to sign up" off), because anyone with an account gets in.
- **AUTH-8** The backend checks the sign-in on every request and takes the person from it, never from anything else in the request. It checks the token itself, with the Supabase project's public keys, which it fetches and keeps for ten minutes. A fetch may take five seconds at most. When it can't fetch the keys, it answers 503 with "Accountable can't check your sign-in. Try again in a moment."
  - A token passes only when it is signed with the public-key kind (ES256), comes from this Supabase project, is meant for a signed-in person, has not run out, and carries the person's id and email. A token with no email is refused.
  - The two clocks may differ by 30 seconds: a token's times get that much room.

### The stand-in sign-in

- **AUTH-9** A stand-in sign-in exists for the tests and for running on the local SQLite file. It has two fixed people, Dana Okafor and Sam Rivera. The sign-in screen then shows one button for each of them, "Sign in as Dana Okafor" and "Sign in as Sam Rivera", and under them the line "This is the stand-in sign-in, for testing. No password is asked for." The browser keeps a stand-in sign-in in its local storage. Everything else works as it does with a real sign-in, WHO-1 to WHO-5 included.
- **AUTH-10** The stand-in is on only when the setting `ACCOUNTABLE_STAND_IN=1` turns it on. The app refuses to start, with a sentence that says what to change and names `.env.example`, in each of these cases:
  - With neither the stand-in nor the Supabase settings: there would be no sign-in.
  - With the stand-in on and `DATABASE_URL` pointing at Supabase, so the team's data can never be opened without a real sign-in.
  - With the stand-in off and some, but not all three, of the Supabase settings.
  - With a `DATABASE_URL` that is not a Postgres address. The sentence never repeats the address, because it holds the database's password.

## Who did what

- **WHO-1** Each organization, contact, deal and activity records who added it, who last changed it and when it was last changed. A stage change records who made it. Any saved change counts, including a "Done" tick on a follow-up, a move on the pipeline and the Undo of a move (PIPE-9). A move counts for the deal that was moved, not for the cards that shifted to make room.
- **WHO-2** It shows in two places. A record's page reads "Added by Dana on 7 Dec 2026, last changed by Sam on 9 Dec 2026" under its details (REC-2). A timeline entry names who added the activity, beside when it happened, and a stage change reads "Moved from Proposal to Negotiation by Dana" (TIME-1). It doesn't show in the tables, on the Dashboard or on Pipeline cards.
- **WHO-3** "Last changed" shows only after a record's first edit. Until then the line reads "Added by Dana on 7 Dec 2026".
- **WHO-4** A person is shown by their name when their sign-in carries one, or by their email when it doesn't. The name is the `name` in the person's details in Supabase (`user_metadata`), which reaches the app in the sign-in token; Supabase's dashboard has no box to type it into (known limit 31). The initials on the menu button come from the same text: the first letters of the first and last words of a name, or the first two letters of an email.
  - The sample data has nobody recorded. Its record pages read "Sample data" in place of "Added by", and its activities show "Sample data" where the name goes. A stage change from the sample data names nobody.
  - Sample data that someone later edits reads "Sample data, last changed by Sam on 9 Dec 2026".
- **WHO-5** Accountable keeps its own list of people, with each one's name and email. A person joins it with their first request, and it takes a changed name or email from the sign-in token of any later request. A record still shows a person's name after they are removed from Supabase. `npm run seed` leaves the list alone.
