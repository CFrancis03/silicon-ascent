import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';
import { dismissEvent } from './helpers';
import { buildRankedFixture } from './rankedRun';

// The leaderboard URL is baked in by playwright.config.ts (VITE_LEADERBOARD_URL); the API is mocked with page.route.
const API = 'http://127.0.0.1:5598';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };

const json = (route: Route, body: unknown, status = 200): Promise<void> =>
  route.fulfill({ status, headers: { ...CORS, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('submit a ranked run from the Score screen, then find your highlighted row on the Leaderboard', async ({ page }: { page: Page }) => {
  const fx = buildRankedFixture();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  let posted: { encoding: string | undefined; bytes: number } | null = null;
  let polls = 0;
  const row = (rank: number, playerId: string, name: string, total: number) => ({ rank, playerId, name, total, outcome: 'defeat:bankruptcy', endTick: 40 + rank, runId: `run-${String(rank)}`, verifiedAt: 1 });
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (req.method() === 'POST' && url.pathname === '/runs') {
      posted = { encoding: req.headers()['content-encoding'], bytes: req.postDataBuffer()?.length ?? 0 };
      return json(route, { id: 'run-e2e', status: 'queued', pollAfterMs: 50 }, 202);
    }
    if (url.pathname === '/runs/run-e2e') {
      polls += 1;
      const final = polls >= 2;
      return json(route, {
        id: 'run-e2e', status: final ? 'verified' : 'verifying', rejectCode: null, name: 'Ada', playerId: fx.playerId, difficulty: 'normal', season: 1,
        outcome: 'defeat:bankruptcy', endTick: 45, score: final ? { total: fx.total } : null, ranks: final ? { alltime: 7, weekly: 2, daily: null } : null,
      });
    }
    if (url.pathname === '/seasons') return json(route, [{ number: 1, rulesHash: 'x', startedAt: 0, closesAt: null }]);
    if (url.pathname.startsWith('/boards/')) {
      const rows = [row(1, 'someone-else', 'Linus', 9000), row(2, fx.playerId, 'Ada', fx.total)];
      return json(route, { board: url.pathname.split('/')[2], season: 1, difficulty: url.searchParams.get('difficulty'), period: '2026-W49', rows, you: rows[1], players: 2 });
    }
    return json(route, { error: { code: 'not_found', message: 'not found' } }, 404);
  });

  await page.addInitScript(
    ({ envelope, profile, secret }) => {
      if (sessionStorage.getItem('e2e-init') === null) {
        localStorage.clear();
        localStorage.setItem('silicon-ascent.mode', JSON.stringify({ mode: 'dark' }));
        localStorage.setItem('silicon-ascent.save.auto', envelope);
        localStorage.setItem('silicon-ascent:profile', profile);
        localStorage.setItem('silicon-ascent:player', JSON.stringify({ secret, name: 'Ada' }));
        sessionStorage.setItem('e2e-init', '1');
      }
    },
    { envelope: fx.envelope, profile: fx.profile, secret: fx.secret },
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Load autosave' }).click();
  await dismissEvent(page);

  // Score screen -> Submit -> verifying -> verified with the rank.
  const region = page.getByRole('region', { name: 'Leaderboard' });
  await region.getByRole('button', { name: 'Submit to leaderboard' }).click();
  await expect(region.getByTestId('submit-status')).toContainText('Verified: #7 on Normal (all-time), #2 this week.');
  expect(posted).toMatchObject({ encoding: 'gzip' });
  expect((posted as { bytes: number } | null)?.bytes).toBeGreaterThan(0);

  // Back to the menu, open the Leaderboard screen, and see your row highlighted.
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Leaderboard', exact: true }).click();
  await expect(page.getByText('Linus')).toBeVisible();
  const mine = page.locator('.dt-row.lb-me');
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText('Ada');
  await expect(page.locator('.dt-row', { hasText: 'Linus' })).not.toHaveClass(/lb-me/);

  // Board and difficulty tabs.
  await page.getByRole('tab', { name: 'Hard' }).click();
  await page.getByRole('tab', { name: 'Weekly' }).click();
  await expect(page.locator('.dt-row.lb-me')).toHaveCount(1);
  expect(errors).toEqual([]);
});
