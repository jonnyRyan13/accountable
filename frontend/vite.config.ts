import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The backend's address. The end-to-end tests point this at their own backend.
const apiTarget = process.env.VITE_API_TARGET ?? 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  // The end-to-end tests' dev server keeps its own cache, so it can run beside `npm run dev`.
  cacheDir: process.env.VITE_CACHE_DIR ?? 'node_modules/.vite',
  server: {
    port: 5173,
    proxy: { '/api': apiTarget },
  },
  test: {
    environment: 'jsdom',
    // An it.only left in by mistake would quietly skip the rest, so it fails the run.
    allowOnly: false,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
