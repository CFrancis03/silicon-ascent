import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const PORT = 5180;

/** Smoke test against the production bundle (`vite preview` of dist/). Run via `npm run test:smoke`. */
export default defineConfig({
  ...base,
  testMatch: 'smoke.spec.ts',
  use: { ...base.use, baseURL: `http://127.0.0.1:${String(PORT)}` },
  webServer: {
    command: `npx vite preview --port ${String(PORT)} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${String(PORT)}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
