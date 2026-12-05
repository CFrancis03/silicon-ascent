import { expect, test } from '@playwright/test';
import { freshStart, startSeededGame } from './helpers';

/**
 * Boots the app and starts a game with no console errors. Runs against the dev server in `npm run test:e2e`
 * and against the production bundle in `npm run test:smoke`, which catches bundle-only failures
 * (e.g. an import cycle that renders a blank page in the minified build).
 */
test('app boots and starts a new game without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${String(r.status())} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await freshStart(page);
  await startSeededGame(page, 3);
  expect(errors).toEqual([]);
});
