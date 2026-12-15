import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const PORT = Number(process.env['E2E_PREVIEW_PORT'] ?? 5180);
/** PERF_STRICT=1 also runs the 400-staff People scroll test against the production bundle with strict frame-time bounds. */
const strict = process.env['PERF_STRICT'] === '1';

/** Smoke test against the production bundle (`vite preview` of dist/). Run via `npm run test:smoke`. */
export default defineConfig({
  ...base,
  testMatch: strict ? ['smoke.spec.ts', 'people.spec.ts', 'peoplePerf.spec.ts'] : 'smoke.spec.ts',
  grep: strict ? /app boots|400 staff|\[perf\]/ : undefined,
  use: { ...base.use, baseURL: `http://127.0.0.1:${String(PORT)}` },
  webServer: {
    command: `npx vite preview --port ${String(PORT)} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${String(PORT)}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
