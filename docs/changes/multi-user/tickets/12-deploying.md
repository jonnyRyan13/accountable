# 12: Deploying

**Part:** 4A in `docs/changes/multi-user/plan.md`. The plan says what changes in each file and in what order.

**What to build:** The built app runs as one web service: FastAPI serves the frontend and the API. `render.yaml` describes it for Render's free plan.

**Blocked by:** 11 (part 3B: The user menu)

**Status:** ready-for-agent

## Files this ticket owns

Edit only these. If the work needs another file, stop and say so.

- `backend/app/built_frontend.py` (new)
- `backend/tests/test_built_frontend.py` (new)
- `backend/app/main.py` (join file: one line)
- `render.yaml` (new)

## Done when

- [ ] Every test listed under `test_built_frontend.py` in the plan's Proof is written and passes
- [ ] `render.yaml` says `plan: free`, and holds no value for any Supabase setting
- [ ] **Jon's word first:** `npm run start` runs the built app on this computer, signed in against Supabase (success criterion 6)
- [ ] Creating the service in Render and entering the settings are left to Jon
- [ ] `npm run check` passes
