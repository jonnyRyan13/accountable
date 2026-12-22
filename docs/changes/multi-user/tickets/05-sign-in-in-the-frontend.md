# 05: Sign-in, in the frontend

**Part:** 1D in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** Signed out, every address shows the sign-in screen and nothing else. After signing in, the person lands on the address they asked for and stays signed in after a refresh. With the stand-in, the screen shows one button per person.

**Blocked by:** 01 (part 1A: Groundwork)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `frontend/src/auth/session.ts` (new)
- `frontend/src/auth/AuthGate.tsx` (new)
- `frontend/src/auth/SignIn.tsx` (new)
- `frontend/src/auth/useMe.ts` (new)
- `frontend/src/auth/session.test.ts` (new)
- `frontend/src/auth/SignIn.test.tsx` (new)
- `frontend/src/auth/AuthGate.test.tsx` (new)
- `frontend/src/styles/signin.css` (new)
- `frontend/src/api/client.ts`
- `frontend/src/App.tsx`
- `frontend/src/App.test.tsx`
- `frontend/src/main.tsx` (join file)

## Done when

- [x] Every test listed under `auth/session.test.ts`, `SignIn.test.tsx` and `AuthGate.test.tsx` in the plan's Proof is written and passes
- [x] The screen matches `docs/changes/multi-user/mockups/final.html` in light and dark mode, with the brand skill loaded
- [x] The three messages read exactly as AUTH-3 says
- [x] `@supabase/supabase-js` is loaded only when the stand-in is off
- [x] `signin.css` names no color of its own: tokens only
- [x] Frontend side: `npm run lint -w frontend`, `npm run typecheck -w frontend` and `npm run test -w frontend` pass
