import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { chromium, defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env['E2E_PORT'] ?? 5179);

/**
 * Browser: Playwright's own Chromium when installed (`npx playwright install chromium`); otherwise a system
 * Chrome/Chromium from PATH (e.g. on NixOS, where downloaded browsers can't run). PLAYWRIGHT_CHROMIUM overrides both.
 */
function chromePath(): string | undefined {
  const forced = process.env['PLAYWRIGHT_CHROMIUM'];
  if (forced) return forced;
  if (existsSync(chromium.executablePath())) return undefined;
  for (const dir of (process.env['PATH'] ?? '').split(delimiter)) {
    for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
      const p = join(dir, name);
      if (existsSync(p)) return p;
    }
  }
  return undefined;
}

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${String(PORT)}`,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], launchOptions: { executablePath: chromePath() } },
    },
  ],
  webServer: {
    command: `npx vite --port ${String(PORT)} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${String(PORT)}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
  },
});
