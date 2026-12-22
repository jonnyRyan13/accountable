import { defineConfig } from '@playwright/test'

// The end-to-end tests start the app themselves, on their own ports and with their own
// database, so they never touch ports 8000 or 5173 or the real data.
const API = 'http://127.0.0.1:8001'
const WEB = 'http://localhost:5174'

// The tests' backend runs with the stand-in sign-in (AUTH-9), and every test starts signed in as Dana.
// e2e/helpers.ts has `signedOut` for a test that must start with nobody signed in.
const DANA = 'stand-in:dana'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  // A test.only left in by mistake would quietly skip the rest, so it fails the run.
  forbidOnly: true,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: WEB,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    // The app finds Dana's token where it keeps a stand-in sign-in, so it opens signed in.
    storageState: {
      cookies: [],
      origins: [{ origin: WEB, localStorage: [{ name: 'accountable-sign-in', value: DANA }] }],
    },
    // A test's own requests to the API (`page.request`) carry Dana's token too.
    extraHTTPHeaders: { Authorization: `Bearer ${DANA}` },
  },
  webServer: [
    {
      // Seeding first replaces the e2e database, so each run starts from fresh sample data.
      // `backend.app.main` and `backend.app.seed` never read `.env` (`backend.app.local` does), and
      // ACCOUNTABLE_DB wins over any DATABASE_URL, so the tests can't reach the team's database.
      command: 'uv run python -m backend.app.seed && uv run uvicorn backend.app.main:app --port 8001',
      url: `${API}/api/health`,
      env: { ACCOUNTABLE_DB: 'backend/data/e2e.db', ACCOUNTABLE_STAND_IN: '1' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // Vite refuses a second dev server for one project, so the tests' server bypasses that lock
      // and keeps its own cache. `npm test` then works while `npm run dev` is running.
      command: 'npm run dev -w frontend -- --port 5174 --strictPort --bypass-lock',
      url: WEB,
      env: { VITE_API_TARGET: API, VITE_CACHE_DIR: 'node_modules/.vite-e2e' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
