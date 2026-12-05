// Client ↔ server contract: the real client API module (src/ui/leaderboard/api.ts) talks to the real app handler
// (routing, D1 stand-in, queue, the real verifier), so request bodies and response shapes are pinned by one test.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { rulesHash, scoreClaimOf } from '../../src/sim';
import { ApiError, getBoard, getDaily, getRun, getSeasons, pollRun, submitRun } from '../../src/ui/leaderboard/api';
import { checkName as clientCheckName } from '../../src/ui/leaderboard/names';
import { CONFIG } from '../src/config';
import { derivePlayerId } from '../src/identity';
import { checkName as serverCheckName } from '../src/names';
import { verifyRun } from '../src/verify';
import { BOT_PLAYER_ID, BOT_SECRET, finishedRun, type FinishedRun } from './bot-runs';
import { makeHarness, newSecret, ORIGIN, type Harness } from './harness';

const BASE = 'https://api.example';

let run: FinishedRun;
let h: Harness;
/** Client IP the fake fetch sends from (changeable per test). */
let ip = '198.51.100.20';

beforeAll(() => {
  run = finishedRun('naive', 1);
  h = makeHarness({ postPerIp: 100 });
  h.db.sqlite.exec(`UPDATE seasons SET rules_hash = '${rulesHash()}'`);
  h.verify.fn = verifyRun;
  vi.stubEnv('VITE_LEADERBOARD_URL', `${BASE}/`);
  // The browser adds Origin; Cloudflare adds CF-Connecting-IP.
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('Origin', ORIGIN);
    headers.set('CF-Connecting-IP', ip);
    const body = init.body instanceof Blob ? new Uint8Array(await init.body.arrayBuffer()) : init.body;
    return h.fetch(new Request(url, { method: init.method ?? 'GET', headers, body }));
  });
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('client api.ts against the app', () => {
  it('the bot run is bound to the player id the server derives from its secret', async () => {
    // (src/ui/leaderboard/identity.ts re-exports this same derivePlayerId.)
    expect(run.log.opts.playerId).toBe(BOT_PLAYER_ID);
    expect(await derivePlayerId(BOT_SECRET)).toBe(BOT_PLAYER_ID);
  });

  it('the client and server name checks agree (one shared rule set)', () => {
    for (const n of ['Ada', ' Ada  Lovelace ', 'Scunthorpe Labs', 'Adm1n', 'f.u.c.k', 'sh1t head', 'ab', 'Café', 'x'.repeat(21)]) {
      const s = serverCheckName(n);
      const c = clientCheckName(n);
      expect(c.ok, n).toBe(s.ok);
      if (c.ok && s.ok) expect(c.name).toBe(s.name);
    }
  });

  it('submitRun posts exactly { schema, playerSecret, name, claim, log } and gets 202 { id, status, pollAfterMs }', async () => {
    const claim = scoreClaimOf(run.state);
    expect(claim).not.toBeNull();
    const accepted = await submitRun({ playerSecret: BOT_SECRET, name: 'Naive Bot', claim: claim!, log: run.state.replay! });
    expect(accepted).toEqual({ id: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/) as string, status: 'queued', pollAfterMs: CONFIG.pollAfterMs });

    const queued = await getRun(accepted.id);
    expect(queued).toMatchObject({ id: accepted.id, status: 'queued', rejectCode: null, score: null, ranks: null });

    await h.drain();
    const final = await pollRun(accepted.id, { pollAfterMs: 0 });
    expect(final).toMatchObject({
      id: accepted.id,
      status: 'verified',
      rejectCode: null,
      name: 'Naive Bot',
      playerId: BOT_PLAYER_ID,
      difficulty: 'hard',
      season: 1,
      outcome: claim!.outcome,
      endTick: claim!.endTick,
      score: { total: claim!.total },
      ranks: { alltime: 1, weekly: 1, daily: null },
    });

    // Resubmitting (a client retry) is the idempotent 200 duplicate.
    const again = await submitRun({ playerSecret: BOT_SECRET, name: 'Naive Bot', claim: claim!, log: run.state.replay! });
    expect(again).toEqual({ id: accepted.id, status: 'verified', duplicate: true });
  });

  it('getBoard returns { board, season, difficulty, period, rows, you, players } with the caller row', async () => {
    const b = await getBoard({ board: 'alltime', difficulty: 'hard', player: BOT_PLAYER_ID });
    expect(Object.keys(b).sort()).toEqual(['board', 'difficulty', 'period', 'players', 'rows', 'season', 'you']);
    expect(b).toMatchObject({ board: 'alltime', season: 1, difficulty: 'hard', players: 1 });
    expect(b.rows[0]).toEqual({
      rank: 1,
      playerId: BOT_PLAYER_ID,
      name: 'Naive Bot',
      total: run.claim.total,
      outcome: run.claim.outcome,
      endTick: run.claim.endTick,
      runId: expect.any(String) as string,
      verifiedAt: expect.any(Number) as number,
    });
    expect(b.you).toEqual(b.rows[0]);
    const weekly = await getBoard({ board: 'weekly', difficulty: 'hard', season: 1, period: '2026-W49' });
    expect(weekly).toMatchObject({ board: 'weekly', period: '2026-W49', you: null });
  });

  it('getDaily and getSeasons parse the server answers', async () => {
    const d = await getDaily();
    expect(d).toEqual({ date: '2026-12-05', seed: expect.any(Number) as number, closesAt: expect.any(Number) as number });
    expect(d.seed).toBeGreaterThanOrEqual(1);
    expect(await getSeasons()).toEqual([{ number: 1, rulesHash: rulesHash(), startedAt: expect.any(Number) as number, closesAt: null }]);
  });

  it('errors surface as ApiError with the server code (player_mismatch, not_found, rate_limited + Retry-After)', async () => {
    const claim = scoreClaimOf(run.state)!;
    const other = newSecret();
    const mismatch = await submitRun({ playerSecret: other, name: 'Thief', claim, log: run.state.replay! }).catch((e: unknown) => e);
    expect(mismatch).toBeInstanceOf(ApiError);
    expect(mismatch).toMatchObject({ kind: 'http', status: 403, code: 'player_mismatch' });

    expect(await getRun('01ARZ3NDEKTSV4RRFFQ69G5FAV').catch((e: unknown) => e)).toMatchObject({ status: 404, code: 'not_found' });

    ip = '203.0.113.250';
    const limited = makeHarness();
    const saved = h;
    h = limited;
    try {
      let last: unknown = null;
      for (let i = 0; i <= CONFIG.postPerIpPerMin; i++) {
        last = await submitRun({ playerSecret: other, name: 'Spam', claim, log: run.state.replay! }).catch((e: unknown) => e);
      }
      expect(last).toMatchObject({ kind: 'http', status: 429, code: 'rate_limited', retryAfter: CONFIG.rateLimitRetryAfterSeconds });
    } finally {
      h = saved;
    }
  });
});
