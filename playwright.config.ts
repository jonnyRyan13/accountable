import { defineConfig } from '@playwright/test'

// The end-to-end tests start the app themselves, on their own ports and with their own
// database, so they never touch ports 8000 or 5173 or the real data.
const API = 'http://127.0.0.1:8001'
const WEB = 'http://localhost:5174'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  // A test.only left in by mistake would quietly skip the rest, so it fails the run.
  forbidOnly: true,
  fullyParallel: false,
  // CI also writes the HTML report to playwright-report/, which the workflow uploads when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      // Seeding first replaces the e2e database, so each run starts from fresh sample data.
      command: 'uv run python -m backend.app.seed && uv run uvicorn backend.app.main:app --port 8001',
      url: `${API}/api/health`,
      env: { ACCOUNTABLE_DB: 'backend/data/e2e.db' },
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
