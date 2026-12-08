import { defineConfig } from '@playwright/test'

// The end-to-end tests start the app themselves, on their own ports and with their own
// database, so they never touch ports 8000 or 5173 or the real data.
const API = 'http://127.0.0.1:8001'
const WEB = 'http://localhost:5174'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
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
      command: 'npm run dev -w frontend -- --port 5174 --strictPort',
      url: WEB,
      env: { VITE_API_TARGET: API },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
