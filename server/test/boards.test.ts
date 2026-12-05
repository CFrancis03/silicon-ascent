// Boards (§6, §8.3): ordering, tie-breaks, one row per player, weekly boundary, daily board, queries.
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { playerIdFromSecret } from '../src/crypto';
import { dailySeed } from '../src/periods';
import { body, get, makeHarness, newSecret, SECRET, submission, submitAndVerify, T0, type Harness } from './harness';

interface Row {
  rank: number;
  playerId: string;
  name: string;
  total: number;
  outcome: string;
  endTick: number;
  runId: string;
  verifiedAt: number;
}
interface Page {
  board: string;
  season: number | null;
  difficulty: string;
  period: string | null;
  rows: Row[];
  you: Row | null;
  players: number;
}

/** Insert a verified run directly, with full control over sort columns and id. */
function put(
  h: Harness,
  r: { id: string; player: string; total: number; endTick: number; verifiedAt: number; status?: string; hidden?: number; week?: string; daily?: string | null; difficulty?: string; season?: number },
): void {
  h.db.sqlite
    .prepare(
      `INSERT INTO runs (id, player_id, name, season, game_version, difficulty, scenario, seed, log_hash, status, total,
         end_tick, outcome, breakdown, week, daily, created_at, verified_at, hidden)
       VALUES (?, ?, ?, ?, '1.0.0', ?, 'garage-1978', 1, ?, ?, ?, ?, 'victory:marketCap', '{}', ?, ?, ?, ?, ?)`,
    )
    .run(
      r.id, r.player, `N ${r.player}`, r.season ?? 1, r.difficulty ?? 'hard', `hash-${r.id}`, r.status ?? 'verified', r.total,
      r.endTick, r.week ?? '2026-W49', r.daily ?? null, r.verifiedAt - 1, r.verifiedAt, r.hidden ?? 0,
    );
}

async function board(h: Harness, q: string): Promise<Page> {
  const res = await h.fetch(get(`/boards/${q}`));
  expect(res.status, q).toBe(200);
  return body<Page>(res);
}

describe('ordering and tie-breaks', () => {
  it('total desc, then end_tick asc, then verified_at asc, then id asc', async () => {
    const h = makeHarness();
    put(h, { id: 'R05', player: 'p5', total: 900, endTick: 10, verifiedAt: 1 }); // lowest total
    put(h, { id: 'R04', player: 'p4', total: 1000, endTick: 60, verifiedAt: 1 }); // later finish
    put(h, { id: 'R03', player: 'p3', total: 1000, endTick: 50, verifiedAt: 9 }); // verified later
    put(h, { id: 'R02', player: 'p2', total: 1000, endTick: 50, verifiedAt: 5 }); // same as R01 but higher id
    put(h, { id: 'R01', player: 'p1', total: 1000, endTick: 50, verifiedAt: 5 });
    put(h, { id: 'R00', player: 'p0', total: 2000, endTick: 99, verifiedAt: 99 }); // best total
    const page = await board(h, 'alltime?difficulty=hard');
    expect(page.rows.map((r) => r.runId)).toEqual(['R00', 'R01', 'R02', 'R03', 'R04', 'R05']);
    expect(page.rows.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(page.players).toBe(6);
    expect(page.rows[0]).toEqual({
      rank: 1, playerId: 'p0', name: 'N p0', total: 2000, outcome: 'victory:marketCap', endTick: 99, runId: 'R00', verifiedAt: 99,
    });
  });

  it("one row per player: their best run; rejected, unverified and hidden runs don't count", async () => {
    const h = makeHarness();
    put(h, { id: 'A1', player: 'pa', total: 500, endTick: 10, verifiedAt: 1 });
    put(h, { id: 'A2', player: 'pa', total: 800, endTick: 10, verifiedAt: 2 });
    put(h, { id: 'A3', player: 'pa', total: 800, endTick: 20, verifiedAt: 3 }); // same total, slower
    put(h, { id: 'B1', player: 'pb', total: 9999, endTick: 1, verifiedAt: 1, status: 'rejected' });
    put(h, { id: 'B2', player: 'pb', total: 600, endTick: 1, verifiedAt: 1 });
    put(h, { id: 'C1', player: 'pc', total: 99999, endTick: 1, verifiedAt: 1, hidden: 1 });
    put(h, { id: 'D1', player: 'pd', total: 700, endTick: 1, verifiedAt: 1, difficulty: 'brutal' });
    const page = await board(h, 'alltime?difficulty=hard');
    expect(page.rows.map((r) => [r.playerId, r.runId])).toEqual([
      ['pa', 'A2'],
      ['pb', 'B2'],
    ]);
    expect(page.players).toBe(2);
  });

  it(`returns at most ${CONFIG.boardPageSize} rows, plus the caller's own row as \`you\``, async () => {
    const h = makeHarness();
    for (let i = 0; i < CONFIG.boardPageSize + 5; i++) {
      put(h, { id: `R${String(i).padStart(4, '0')}`, player: `p${i}`, total: 10_000 - i, endTick: 1, verifiedAt: 1 });
    }
    const page = await board(h, `alltime?difficulty=hard&player=${'x'.repeat(22)}`);
    expect(page.rows).toHaveLength(CONFIG.boardPageSize);
    expect(page.players).toBe(CONFIG.boardPageSize + 5);
    expect(page.you).toBeNull();

    // A real player: ties p104's total (rank 105) but finished sooner, so takes rank 105 ahead of p104.
    const secret = newSecret();
    const pid = await playerIdFromSecret(secret);
    put(h, { id: 'ZME', player: pid, total: 10_000 - 103 - 1, endTick: 0, verifiedAt: 1 });
    const mine = await board(h, `alltime?difficulty=hard&player=${pid}`);
    expect(mine.you).toMatchObject({ rank: 105, runId: 'ZME', playerId: pid });
  });

  it('seasons are separate boards; season defaults to the current one', async () => {
    const h = makeHarness();
    h.db.sqlite.exec(`INSERT INTO seasons VALUES (2, 'fedcba9876543210', ${T0 - 1000}, NULL)`);
    put(h, { id: 'S1', player: 'p1', total: 100, endTick: 1, verifiedAt: 1, season: 1 });
    put(h, { id: 'S2', player: 'p2', total: 50, endTick: 1, verifiedAt: 1, season: 2 });
    expect((await board(h, 'alltime?difficulty=hard')).rows.map((r) => r.runId)).toEqual(['S2']);
    expect((await board(h, 'alltime?difficulty=hard')).season).toBe(2);
    expect((await board(h, 'alltime?difficulty=hard&season=1')).rows.map((r) => r.runId)).toEqual(['S1']);
  });
});

describe('weekly boundary (UTC, receive time)', () => {
  it('Sunday 23:59:59.999 lands in week N, Monday 00:00:00 in N+1', async () => {
    const h = makeHarness();
    const sunday = Date.UTC(2026, 11, 6, 23, 59, 59, 999);
    const monday = Date.UTC(2026, 11, 7, 0, 0, 0, 0);
    h.clock.now = sunday;
    const a = await submitAndVerify(h, submission({ seed: 11, name: 'Sunday' }));
    h.clock.now = monday;
    const b = await submitAndVerify(h, submission({ seed: 12, name: 'Monday' }));
    const weeks = h.db.sqlite.prepare('SELECT id, week FROM runs ORDER BY created_at').all() as { id: string; week: string }[];
    expect(weeks).toEqual([
      { id: a, week: '2026-W49' },
      { id: b, week: '2026-W50' },
    ]);
    const w49 = await board(h, 'weekly?difficulty=hard&period=2026-W49');
    expect(w49.rows.map((r) => r.name)).toEqual(['Sunday']);
    expect(w49.period).toBe('2026-W49');
    // Default period is the current week (clock is on Monday).
    const current = await board(h, 'weekly?difficulty=hard');
    expect(current.period).toBe('2026-W50');
    expect(current.rows.map((r) => r.name)).toEqual(['Monday']);
    // Both are on the all-time board.
    expect((await board(h, 'alltime?difficulty=hard')).players).toBe(2);
  });

  it('queue lag does not move a run across the boundary (week is fixed at receive time)', async () => {
    const h = makeHarness();
    h.clock.now = Date.UTC(2026, 11, 6, 23, 59, 59, 0);
    const res = await h.fetch(await (await import('./harness')).postRun(submission({ seed: 77 })));
    expect(res.status).toBe(202);
    h.clock.now = Date.UTC(2026, 11, 7, 0, 5, 0); // verified after midnight Monday
    await h.drain();
    expect((await board(h, 'weekly?difficulty=hard&period=2026-W49')).rows).toHaveLength(1);
    expect((await board(h, 'weekly?difficulty=hard&period=2026-W50')).rows).toHaveLength(0);
  });
});

describe('daily board', () => {
  it("a run on today's seed lands on today's daily board; other seeds don't", async () => {
    const h = makeHarness();
    const seed = await dailySeed(SECRET, '2026-12-05');
    const daily = await body<{ date: string; seed: number }>(await h.fetch(get('/daily')));
    expect(daily.seed).toBe(seed);
    await submitAndVerify(h, submission({ seed, name: 'Daily' }));
    await submitAndVerify(h, submission({ seed: seed === 5 ? 6 : 5, name: 'Other' }));
    const page = await board(h, 'daily?difficulty=hard');
    expect(page).toMatchObject({ board: 'daily', period: '2026-12-05', season: null });
    expect(page.rows.map((r) => r.name)).toEqual(['Daily']);
    expect((await board(h, 'daily?difficulty=hard&period=2026-12-04')).rows).toHaveLength(0);
  });

  it("yesterday's seed counts until D + 48 h, and not at D+2 00:00:01", async () => {
    const h = makeHarness();
    const d = '2026-12-05';
    const seed = await dailySeed(SECRET, d);
    h.clock.now = Date.UTC(2026, 11, 6, 23, 59, 59); // D+1, within the window
    await submitAndVerify(h, submission({ seed, name: 'InTime' }));
    h.clock.now = Date.UTC(2026, 11, 7, 0, 0, 1); // D+2 00:00:01
    await submitAndVerify(h, submission({ seed, name: 'TooLate', total: 99_999, actions: [[0, { type: 'noop' }]] }));
    const page = await board(h, `daily?difficulty=hard&period=${d}`);
    expect(page.rows.map((r) => r.name)).toEqual(['InTime']);
    const rows = h.db.sqlite.prepare('SELECT name, daily FROM runs ORDER BY created_at').all();
    expect(rows).toEqual([
      { name: 'InTime', daily: d },
      { name: 'TooLate', daily: null },
    ]);
  });
});

describe('query validation', () => {
  const bad = [
    'nope?difficulty=hard',
    'alltime',
    'alltime?difficulty=story',
    'alltime?difficulty=hard&season=abc',
    'alltime?difficulty=hard&player=short',
    'weekly?difficulty=hard&period=2026-49',
    'weekly?difficulty=hard&period=2026-W60',
    'daily?difficulty=hard&period=2026-13-40',
  ];
  for (const q of bad) {
    it(`400 bad_query: ${q}`, async () => {
      const h = makeHarness();
      const res = await h.fetch(get(`/boards/${q}`));
      expect(res.status).toBe(400);
      expect((await body<{ error: { code: string } }>(res)).error.code).toBe('bad_query');
    });
  }

  it('404 unknown_season', async () => {
    const h = makeHarness();
    const res = await h.fetch(get('/boards/alltime?difficulty=hard&season=9'));
    expect(res.status).toBe(404);
    expect((await body<{ error: { code: string } }>(res)).error.code).toBe('unknown_season');
    const none = makeHarness({ seasons: false });
    expect((await none.fetch(get('/boards/weekly?difficulty=hard'))).status).toBe(404);
  });
});

describe('GET /runs/:id ranks', () => {
  it('ranks reflect the board position; a non-best run has a null rank', async () => {
    const h = makeHarness();
    const secret = newSecret();
    put(h, { id: 'TOP', player: 'leader', total: 1e6, endTick: 1, verifiedAt: 1 });
    const best = await submitAndVerify(h, submission({ secret, seed: 1, total: 900 }));
    const worse = await submitAndVerify(h, submission({ secret, seed: 2, total: 100 }));
    expect((await body<{ ranks: unknown }>(await h.fetch(get(`/runs/${best}`)))).ranks).toEqual({ alltime: 2, weekly: 2, daily: null });
    expect((await body<{ ranks: unknown }>(await h.fetch(get(`/runs/${worse}`)))).ranks).toEqual({ alltime: null, weekly: null, daily: null });
  });
});
