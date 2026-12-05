// Live, unmocked leaderboard e2e: the real game (Vite) against the real Worker under `wrangler dev --local`, which
// replays the run with the sim and verifies it. Run with `npm run test:e2e:live` (playwright.live.config.ts starts
// both servers on a fresh local D1). Not part of `npm run test:e2e`.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { ReplayLog, ScoreClaim } from '../../src/sim';
import { fmtNum } from '../../src/ui/format';
import { dismissEvent } from '../helpers';
import { buildRankedFixture } from '../rankedRun';

const API = process.env['LIVE_WORKER_URL'] ?? 'http://127.0.0.1:5600';
const NAME = 'Ada Live';

interface Answer {
  status: number;
  body: Record<string, unknown>;
}

/** POST /runs the way the client does (gzipped JSON), but from Node with no Origin, like curl or a script. */
async function postRun(playerSecret: string, claim: ScoreClaim, log: ReplayLog): Promise<Answer> {
  const body = gzipSync(JSON.stringify({ schema: 1, playerSecret, name: 'Mallory', claim, log }));
  const res = await fetch(`${API}/runs`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' }, body });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

async function getJson(path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`);
  expect(res.status, path).toBe(200);
  return (await res.json()) as Record<string, unknown>;
}

/** Polls GET /runs/:id until verified or rejected. */
async function settle(id: string): Promise<Record<string, unknown>> {
  for (let i = 0; i < 120; i++) {
    const run = await getJson(`/runs/${id}`);
    if (run['status'] === 'verified' || run['status'] === 'rejected') return run;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`run ${id} never settled`);
}

test('a ranked run submitted from the Score screen is verified by the real Worker and highlighted on the board; tampered copies are refused', async ({ page }: { page: Page }) => {
  // A real game: the naive balance bot wins seed 3 on Normal (victory:legacy, ~2,350 weeks, ~3,900 actions). Seed 4 was
  // used before SIM_RULES_REV 2 keyed ranked randomness by player id; under this fixture's id it now goes bankrupt early.
  const fx = buildRankedFixture(3, 'naive');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // CORS or network failures against the real Worker show up as console errors.
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  // The server has season 1 open for this build's rules and nothing else.
  const seasons = (await (await fetch(`${API}/seasons`)).json()) as { number: number; rulesHash: string }[];
  expect(seasons).toEqual([expect.objectContaining({ number: 1, rulesHash: fx.log.rulesHash })]);

  // The save's ranked run is bound to the identity in localStorage (opts.playerId = id of this secret); no name yet.
  expect(fx.log.opts.playerId).toBe(fx.playerId);
  await page.addInitScript(
    ({ envelope, profile, secret }) => {
      if (sessionStorage.getItem('e2e-init') === null) {
        localStorage.clear();
        localStorage.setItem('silicon-ascent.mode', JSON.stringify({ mode: 'dark' }));
        localStorage.setItem('silicon-ascent.save.auto', envelope);
        localStorage.setItem('silicon-ascent:profile', profile);
        localStorage.setItem('silicon-ascent:player', JSON.stringify({ secret }));
        sessionStorage.setItem('e2e-init', '1');
      }
    },
    { envelope: fx.envelope, profile: fx.profile, secret: fx.secret },
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Load autosave' }).click();
  await dismissEvent(page);

  // Score screen: set a display name, then submit.
  const region = page.getByRole('region', { name: 'Leaderboard' });
  const submit = region.getByRole('button', { name: 'Submit to leaderboard' });
  await expect(submit).toBeDisabled();
  await region.getByRole('textbox').fill(NAME);
  await region.getByRole('button', { name: 'Save name' }).click();
  await expect(region.getByText(`Saved as ${NAME}.`)).toBeVisible();

  const posted = page.waitForResponse((r) => r.url() === `${API}/runs` && r.request().method() === 'POST');
  await submit.click();
  const postRes = await posted;
  expect(postRes.status()).toBe(202);
  const accepted = (await postRes.json()) as { id: string; status: string };
  expect(accepted.status).toBe('queued');
  expect(postRes.request().headers()['content-encoding']).toBe('gzip');
  await expect(region.getByTestId('submit-status')).toContainText('Verified: #1 on Normal (all-time), #1 this week.', { timeout: 60_000 });

  // The server's own view of the run: verified, with the replayed score equal to the client's.
  const run = await getJson(`/runs/${accepted.id}`);
  expect(run).toMatchObject({ status: 'verified', rejectCode: null, name: NAME, playerId: fx.playerId, difficulty: 'normal', season: 1 });
  expect(run).toMatchObject({ score: { total: fx.total }, ranks: { alltime: 1, weekly: 1, daily: null }, outcome: fx.claim.outcome, endTick: fx.claim.endTick });

  // Leaderboard screen: our row is the only one, highlighted, with the same score.
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Leaderboard', exact: true }).click();
  const mine = page.locator('.dt-row.lb-me');
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText(NAME);
  await expect(mine).toContainText(fmtNum(fx.total, 0));
  await expect(page.locator('.dt-row')).toHaveCount(1);
  await page.getByRole('tab', { name: 'Weekly' }).click();
  await expect(page.locator('.dt-row.lb-me')).toContainText(fmtNum(fx.total, 0));
  expect(errors).toEqual([]);

  // Tampered submissions through the real API (POST /runs allows 5 per minute per source: the UI's plus these 4).
  // 1. Same log, inflated claim, same player: the idempotent duplicate answer points at the verified run; the claim
  //    is never stored, so the score stays the replayed one.
  const dup = await postRun(fx.secret, { ...fx.claim, total: fx.total + 1_000_000 }, fx.log);
  expect(dup).toEqual({ status: 200, body: { id: accepted.id, status: 'verified', duplicate: true } });

  // 2. Same log under another identity: refused before queueing.
  const other = createHash('sha256').update('silicon-ascent live e2e other secret').digest().toString('base64url');
  const stolen = await postRun(other, fx.claim, fx.log);
  expect(stolen.status).toBe(403);
  expect(stolen.body).toMatchObject({ error: { code: 'player_mismatch' } });

  // 3. A valid, never-submitted log of the same player (the idle run: it goes bankrupt with 0 points) claiming the
  //    winning score: accepted for verification, then the replay's score differs.
  const idle = buildRankedFixture();
  expect(idle.playerId).toBe(fx.playerId);
  const forged = await postRun(fx.secret, { ...idle.claim, total: fx.total + 1 }, idle.log);
  expect(forged.status).toBe(202);
  const forgedVerdict = await settle(String(forged.body['id']));
  expect(forgedVerdict).toMatchObject({ status: 'rejected', rejectCode: 'score_mismatch', score: null, ranks: null });

  // 4. The winning log edited (another seed) with its honest claim: the recorded actions no longer fit the game.
  const edited = await postRun(fx.secret, fx.claim, { ...fx.log, opts: { ...fx.log.opts, seed: fx.log.opts.seed + 1 } });
  expect(edited.status).toBe(202);
  const editedVerdict = await settle(String(edited.body['id']));
  expect(editedVerdict).toMatchObject({ status: 'rejected', rejectCode: 'replay_action', score: null, ranks: null });

  // The board is unchanged: one row, the honest score.
  const board = await getJson(`/boards/alltime?difficulty=normal&player=${fx.playerId}`);
  expect(board['rows']).toEqual([expect.objectContaining({ rank: 1, playerId: fx.playerId, name: NAME, total: fx.total, runId: accepted.id })]);
  expect(board['you']).toMatchObject({ rank: 1, total: fx.total });
  console.log(
    `[live] ui run ${accepted.id}: verified #1 all-time / #1 weekly, total ${String(fx.total)}; ` +
      `inflated dup -> ${String(dup.status)}; other identity -> ${String(stolen.status)}; forged score -> ${String(forged.status)} then ${String(forgedVerdict['rejectCode'])}; ` +
      `edited log -> ${String(edited.status)} then ${String(editedVerdict['rejectCode'])}`,
  );
});
