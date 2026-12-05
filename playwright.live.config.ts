// Opt-in live e2e (`npm run test:e2e:live`): the game against the real leaderboard Worker under
// `wrangler dev --local`, no mocks. Not part of `npm run test:e2e` (playwright.config.ts ignores e2e/live).
import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const GAME_PORT = Number(process.env['LIVE_GAME_PORT'] ?? 5610);
const WORKER_PORT = Number(process.env['LIVE_WORKER_PORT'] ?? 5600);
const GAME = `http://127.0.0.1:${String(GAME_PORT)}`;
const WORKER = `http://127.0.0.1:${String(WORKER_PORT)}`;
process.env['LIVE_WORKER_URL'] = WORKER;

export default defineConfig({
  ...base,
  testDir: './e2e/live',
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  use: { ...base.use, baseURL: GAME },
  webServer: [
    {
      // A fresh local D1 every run (migrations + season 1), so ranks are deterministic.
      command: 'npx tsx e2e/live/worker.ts',
      url: `${WORKER}/seasons`,
      env: { LIVE_WORKER_PORT: String(WORKER_PORT), LIVE_GAME_ORIGIN: GAME },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
    },
    {
      command: `npx vite --port ${String(GAME_PORT)} --strictPort --host 127.0.0.1`,
      url: GAME,
      env: { VITE_LEADERBOARD_URL: WORKER },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
