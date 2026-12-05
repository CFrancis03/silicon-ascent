// POST /runs: shapes, size limits, encoding, CORS, eligibility, seasons, rate limits, dedupe (§8.1, §13.8).
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { gzip } from '../src/body';
import { CONFIG } from '../src/config';
import { base64ToBytes } from '../src/crypto';
import { REPLAY_RULES } from '../src/verify';
import { body, get, makeHarness, newIp, newSecret, ORIGIN, playerIdOf, postRaw, postRun, randomBytes, RULES_HASH, submission, T0 } from './harness';

/** A copy of `s` submitted by someone else: their secret, and the log re-bound to their player id. */
function rebound(s: Record<string, unknown>, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const secret = newSecret();
  const log = s.log as { opts: Record<string, unknown> };
  return { ...s, playerSecret: secret, name: 'Thief', log: { ...log, opts: { ...log.opts, playerId: playerIdOf(secret) } }, ...extra };
}

interface Err {
  error: { code: string; message: string };
}

describe('POST /runs happy path', () => {
  it('returns 202 { id, status: queued, pollAfterMs } and enqueues { runId, playerId, job } without the secret', async () => {
    const h = makeHarness();
    const sub = submission();
    const res = await h.fetch(await postRun(sub));
    expect(res.status).toBe(202);
    const b = await body<{ id: string; status: string; pollAfterMs: number }>(res);
    expect(Object.keys(b).sort()).toEqual(['id', 'pollAfterMs', 'status']);
    expect(b.id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(b.status).toBe('queued');
    expect(b.pollAfterMs).toBe(CONFIG.pollAfterMs);
    expect(h.queue.pending).toHaveLength(1);
    const msg = h.queue.pending[0]!.body;
    expect(Object.keys(msg).sort()).toEqual(['job', 'playerId', 'runId']);
    expect(msg.runId).toBe(b.id);
    expect(msg.playerId).toBe(playerIdOf(sub.playerSecret as string));
    const job = JSON.parse(new TextDecoder().decode(gunzipSync(base64ToBytes(msg.job)))) as Record<string, unknown>;
    expect(job).toEqual({ claim: sub.claim, log: sub.log });
    // Neither the secret nor the display name enters the queue.
    expect(JSON.stringify(msg)).not.toContain(sub.playerSecret as string);
    expect(JSON.stringify(job)).not.toContain('playerSecret');

    const row = h.db.sqlite.prepare('SELECT * FROM runs WHERE id = ?').get(b.id) as Record<string, unknown>;
    expect(row).toMatchObject({
      status: 'queued',
      name: 'Ada',
      difficulty: 'hard',
      scenario: 'garage-1978',
      seed: 42,
      season: 1,
      game_version: '1.0.0',
      week: '2026-W49',
      created_at: T0,
      total: null,
    });
    expect(row.log_hash).toMatch(/^[0-9a-f]{64}$/);
    // The log itself is never written to D1.
    expect(JSON.stringify(row)).not.toContain('setCompanyName');
  });

  it('stores the normalised name', async () => {
    const h = makeHarness();
    const res = await h.fetch(await postRun(submission({ name: '  Ada   Lovelace ' })));
    const { id } = await body<{ id: string }>(res);
    expect((h.db.sqlite.prepare('SELECT name FROM runs WHERE id = ?').get(id) as { name: string }).name).toBe('Ada Lovelace');
  });
});

describe('encoding and size limits', () => {
  it('415 when not gzip', async () => {
    const h = makeHarness();
    const plain = postRaw(JSON.stringify(submission()), { 'Content-Encoding': 'identity' });
    expect(((await body<Err>(await h.fetch(plain))).error.code)).toBe('bad_encoding');
    const wrongType = postRaw(await gzip(JSON.stringify(submission())), { 'Content-Type': 'text/plain' });
    const r = await h.fetch(wrongType);
    expect(r.status).toBe(415);
  });

  it('415 when the gzip stream is corrupt', async () => {
    const h = makeHarness();
    const res = await h.fetch(postRaw(new Uint8Array([0x1f, 0x8b, 1, 2, 3, 4, 5])));
    expect(res.status).toBe(415);
    expect((await body<Err>(res)).error.code).toBe('bad_encoding');
  });

  it('413 for a 70 KB gzipped body (Content-Length)', async () => {
    const h = makeHarness();
    const noise = randomBytes(70 * 1024); // incompressible
    const res = await h.fetch(postRaw(noise));
    expect(res.status).toBe(413);
    expect((await body<Err>(res)).error.code).toBe('too_large');
  });

  it('413 for an oversized body with no Content-Length (enforced while streaming)', async () => {
    const h = makeHarness();
    const noise = randomBytes(70 * 1024); // incompressible
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < noise.length; i += 8192) c.enqueue(noise.subarray(i, i + 8192));
        c.close();
      },
    });
    const req = new Request('https://api.example/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', Origin: ORIGIN },
      body: stream,
      duplex: 'half',
    } as RequestInit);
    expect(req.headers.get('Content-Length')).toBeNull();
    const res = await h.fetch(req);
    expect(res.status).toBe(413);
  });

  it('413 for a body that decompresses past 256 KB (300 KB), even though it is tiny on the wire', async () => {
    const h = makeHarness();
    const sub = submission();
    (sub as { pad?: string }).pad = ' '.repeat(300 * 1024);
    const gz = await gzip(JSON.stringify(sub));
    expect(gz.byteLength).toBeLessThan(CONFIG.maxBodyGzBytes);
    const res = await h.fetch(postRaw(gz));
    expect(res.status).toBe(413);
    expect((await body<Err>(res)).error.code).toBe('too_large');
  });

  it('413 when log.count > maxActions (BALANCE.replay.maxActions)', async () => {
    const h = makeHarness();
    const res = await h.fetch(await postRun(submission({ count: REPLAY_RULES.maxActions + 1 })));
    expect(res.status).toBe(413);
    expect(h.queue.pending).toHaveLength(0);
  });
});

describe('shape validation', () => {
  const cases: [string, (s: Record<string, unknown>) => void, string][] = [
    ['schema 2', (s) => (s.schema = 2), 'bad_shape'],
    ['missing claim', (s) => delete s.claim, 'bad_shape'],
    ['extra top-level key', (s) => (s.extra = 1), 'bad_shape'],
    ['short secret', (s) => (s.playerSecret = 'abc'), 'bad_shape'],
    ['float total', (s) => ((s.claim as Record<string, unknown>).total = 1.5), 'bad_shape'],
    ['bad outcome', (s) => ((s.claim as Record<string, unknown>).outcome = 'win'), 'bad_shape'],
    ['bad rulesHash', (s) => ((s.log as Record<string, unknown>).rulesHash = 'XYZ'), 'bad_shape'],
    ['actions not a string (v1 array log)', (s) => ((s.log as Record<string, unknown>).actions = [[0, { type: 'noop' }]]), 'bad_shape'],
    ['negative count', (s) => ((s.log as Record<string, unknown>).count = -1), 'bad_shape'],
    ['float count', (s) => ((s.log as Record<string, unknown>).count = 1.5), 'bad_shape'],
    ['missing cursor', (s) => delete (s.log as Record<string, unknown>).cursor, 'bad_shape'],
    ['bad cursor', (s) => ((s.log as Record<string, unknown>).cursor = { tick: 0, type: 0, emp: 0 }), 'bad_shape'],
    ['extra log key', (s) => ((s.log as Record<string, unknown>).extra = 1), 'bad_shape'],
    ['huge loadout array', (s) => (((s.log as Record<string, unknown>).opts as Record<string, unknown>).loadout = { passiveIds: Array(401).fill('e') }), 'bad_shape'],
    ['long founderName', (s) => (((s.log as Record<string, unknown>).opts as Record<string, unknown>).founderName = 'x'.repeat(25)), 'bad_shape'],
  ];
  for (const [label, mutate, code] of cases) {
    it(`400 ${code}: ${label}`, async () => {
      const h = makeHarness();
      const s = submission();
      mutate(s);
      const res = await h.fetch(await postRun(s));
      expect(res.status).toBe(400);
      expect((await body<Err>(res)).error.code).toBe(code);
    });
  }

  it('400 bad_json for invalid JSON', async () => {
    const h = makeHarness();
    const res = await h.fetch(postRaw(await gzip('{"schema":1,')));
    expect(res.status).toBe(400);
    expect((await body<Err>(res)).error.code).toBe('bad_json');
  });

  it('rejects prototype-pollution keys', async () => {
    const h = makeHarness();
    const text = JSON.stringify(submission()).replace('"ranked":true', '"ranked":true,"__proto__":{"admin":true}');
    const res = await h.fetch(postRaw(await gzip(text)));
    expect(res.status).toBe(400);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe('name, season and eligibility (422)', () => {
  it('bad_name', async () => {
    const h = makeHarness();
    for (const name of ['a', 'Admin', 'N1gg3r', 'Ünïcode']) {
      const res = await h.fetch(await postRun(submission({ name }), newIp()));
      expect(res.status, name).toBe(422);
      expect((await body<Err>(res)).error.code).toBe('bad_name');
    }
  });

  it('unknown_version for an unserved rulesHash', async () => {
    const h = makeHarness();
    const res = await h.fetch(await postRun(submission({ rulesHash: 'ffffffffffffffff' })));
    expect(res.status).toBe(422);
    expect((await body<Err>(res)).error.code).toBe('unknown_version');
  });

  it('season_closed once the season is past its close time', async () => {
    const h = makeHarness();
    h.db.sqlite.exec(`UPDATE seasons SET closes_at = ${T0 - 1}`);
    const res = await h.fetch(await postRun(submission()));
    expect(res.status).toBe(422);
    expect((await body<Err>(res)).error.code).toBe('season_closed');
  });

  it('a superseded season still accepts runs during its grace period', async () => {
    const h = makeHarness();
    h.db.sqlite.exec(`UPDATE seasons SET closes_at = ${T0 + 1000}`);
    expect((await h.fetch(await postRun(submission()))).status).toBe(202);
  });

  const ineligible: [string, Record<string, unknown>][] = [
    ['not ranked', { seed: 42, difficulty: 'hard', ranked: false }],
    ['ranked missing', { seed: 42, difficulty: 'hard' }],
    ['story', { seed: 42, difficulty: 'story', ranked: true }],
    ['scenario', { seed: 42, difficulty: 'hard', ranked: true, scenarioId: 'dotcom-1995' }],
    ['loadout', { seed: 42, difficulty: 'hard', ranked: true, loadout: { traitId: 'x', passiveIds: [] } }],
    ['seed 0', { seed: 0, difficulty: 'hard', ranked: true }],
    ['seed > 2^31-1', { seed: 2 ** 31, difficulty: 'hard', ranked: true }],
  ];
  for (const [label, opts] of ineligible) {
    it(`ineligible: ${label}`, async () => {
      const h = makeHarness();
      const res = await h.fetch(await postRun(submission({ opts })));
      expect(res.status).toBe(422);
      expect((await body<Err>(res)).error.code).toBe('ineligible');
      expect(h.queue.pending).toHaveLength(0);
    });
  }
});

describe('CORS', () => {
  it('echoes an allowed origin on success and on errors', async () => {
    const h = makeHarness();
    const ok = await h.fetch(await postRun(submission()));
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(ok.headers.get('Vary')).toBe('Origin');
    const bad = await h.fetch(await postRun(submission({ rulesHash: 'ffffffffffffffff' })));
    expect(bad.status).toBe(422);
    expect(bad.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    for (const path of ['/seasons', '/daily', '/boards/alltime?difficulty=hard', '/runs/01ARZ3NDEKTSV4RRFFQ69G5FAV', '/nope']) {
      const r = await h.fetch(get(path));
      expect(r.headers.get('Access-Control-Allow-Origin'), path).toBe(ORIGIN);
      expect(r.headers.get('Access-Control-Allow-Credentials'), path).toBeNull();
    }
  });

  it('403 origin_forbidden for a foreign Origin, without an allow-origin header', async () => {
    const h = makeHarness();
    const res = await h.fetch(await postRun(submission(), '203.0.113.1', { Origin: 'https://evil.example' }));
    expect(res.status).toBe(403);
    expect((await body<Err>(res)).error.code).toBe('origin_forbidden');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(h.queue.pending).toHaveLength(0);
    const g = await h.fetch(get('/seasons', '1.1.1.1', { Origin: `${ORIGIN}.evil.example` }));
    expect(g.status).toBe(403);
  });

  it('no Origin header (scripts, curl) is allowed but gets no allow-origin', async () => {
    const h = makeHarness();
    const res = await h.fetch(new Request('https://api.example/seasons'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('OPTIONS preflight: 204 with methods, headers and max-age', async () => {
    const h = makeHarness();
    const res = await h.fetch(
      new Request('https://api.example/runs', {
        method: 'OPTIONS',
        headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' },
      }),
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173');
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST, OPTIONS');
    expect(res.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type, Content-Encoding');
    expect(res.headers.get('Access-Control-Max-Age')).toBe('86400');
  });
});

describe('rate limits', () => {
  it('a sixth POST from the same IP within a minute gives 429 with Retry-After', async () => {
    const h = makeHarness();
    for (let i = 0; i < CONFIG.postPerIpPerMin; i++) {
      expect((await h.fetch(await postRun(submission({ seed: 500 + i }), '192.0.2.7'))).status).toBe(202);
    }
    const res = await h.fetch(await postRun(submission(), '192.0.2.7'));
    expect(res.status).toBe(429);
    expect((await body<Err>(res)).error.code).toBe('rate_limited');
    expect(res.headers.get('Retry-After')).toBe(String(CONFIG.rateLimitRetryAfterSeconds));
    // Another IP is unaffected, and the same IP recovers in the next window.
    expect((await h.fetch(await postRun(submission(), '192.0.2.8'))).status).toBe(202);
    h.clock.now += 60_000;
    expect((await h.fetch(await postRun(submission({ seed: 700 }), '192.0.2.7'))).status).toBe(202);
  });

  it(`per player: at most ${CONFIG.postPerPlayerPerDay} runs in 24 h`, async () => {
    const h = makeHarness();
    const secret = newSecret();
    for (let i = 0; i < CONFIG.postPerPlayerPerDay; i++) {
      const r = await h.fetch(await postRun(submission({ secret, seed: 100 + i }), newIp()));
      expect(r.status).toBe(202);
    }
    const res = await h.fetch(await postRun(submission({ secret, seed: 999 }), newIp()));
    expect(res.status).toBe(429);
    h.clock.now += 24 * 3_600_000 + 1;
    expect((await h.fetch(await postRun(submission({ secret, seed: 999 }), newIp()))).status).toBe(202);
  });

  it(`GETs are limited to ${CONFIG.getPerIpPerMin}/min per IP`, async () => {
    const h = makeHarness();
    for (let i = 0; i < CONFIG.getPerIpPerMin; i++) expect((await h.fetch(get('/seasons', '192.0.2.50'))).status).toBe(200);
    const res = await h.fetch(get('/seasons', '192.0.2.50'));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).not.toBeNull();
  });

  it('503 queue_full with Retry-After: 60 past maxBacklog', async () => {
    const h = makeHarness();
    const insert = h.db.sqlite.prepare(
      `INSERT INTO runs (id, player_id, name, season, game_version, difficulty, scenario, seed, log_hash, status, week, created_at)
       VALUES (?, 'p', 'n', 1, 'v', 'hard', 's', 1, ?, 'queued', 'w', 0)`,
    );
    for (let i = 0; i < CONFIG.maxBacklog; i++) insert.run(`R${i}`, `h${i}`);
    const res = await h.fetch(await postRun(submission()));
    expect(res.status).toBe(503);
    expect((await body<Err>(res)).error.code).toBe('queue_full');
    expect(res.headers.get('Retry-After')).toBe('60');
  });
});

describe('duplicate detection (log hash)', () => {
  it('same player resubmitting the same log: idempotent 200 duplicate:true', async () => {
    const h = makeHarness();
    const s = submission();
    const first = await body<{ id: string }>(await h.fetch(await postRun(s, newIp())));
    const again = await h.fetch(await postRun(s, newIp()));
    expect(again.status).toBe(200);
    expect(await body(again)).toEqual({ id: first.id, status: 'queued', duplicate: true });
    expect(h.queue.pending).toHaveLength(1);
  });

  it('a shared log submitted under another secret: 403 player_mismatch (before any dedupe or queueing)', async () => {
    const h = makeHarness();
    const s = submission();
    const stolen = { ...s, playerSecret: newSecret(), name: 'Thief' };
    const res = await h.fetch(await postRun(stolen, newIp()));
    expect(res.status).toBe(403);
    expect((await body<Err>(res)).error.code).toBe('player_mismatch');
    expect(h.queue.pending).toHaveLength(0);
    // Also when the original was submitted first.
    await h.fetch(await postRun(s, newIp()));
    expect((await body<Err>(await h.fetch(await postRun(stolen, newIp())))).error.code).toBe('player_mismatch');
  });

  it('a ranked log with no player id is ineligible', async () => {
    const h = makeHarness();
    const s = submission({ opts: { seed: 42, difficulty: 'hard', ranked: true } });
    const res = await h.fetch(await postRun(s, newIp()));
    expect(res.status).toBe(422);
    expect((await body<Err>(res)).error.code).toBe('ineligible');
  });

  it('the same log re-bound to another player id is a different log (the id decides the game) and never blocks the owner', async () => {
    const h = makeHarness();
    const s = submission();
    // The copy goes first: it is queued as its own log (its replay then fails, see golden.test.ts)...
    expect((await h.fetch(await postRun(rebound(s), newIp()))).status).toBe(202);
    // ...and the owner's honest submission is still accepted, not a 409.
    expect((await h.fetch(await postRun(s, newIp()))).status).toBe(202);
    expect(h.queue.pending).toHaveLength(2);
  });

  it('editing free-text fields does not dodge dedupe: gameVersion, founderName, founderRole, cursor', async () => {
    const h = makeHarness();
    const s = submission();
    await h.fetch(await postRun(s, newIp()));
    const log = s.log as Record<string, unknown> & { opts: Record<string, unknown> };
    const edits: { gameVersion?: string; opts?: Record<string, unknown>; cursor?: unknown }[] = [
      { gameVersion: '9.9.9-x' },
      { opts: { founderName: 'Somebody Else' } },
      { opts: { founderRole: 'researcher' } },
      { cursor: { tick: 9, type: 1, emp: 2, sal: 3 } },
    ];
    // (Another player can't submit them at all: 403 player_mismatch, or a re-bound id makes a different log.)
    for (const edit of edits) {
      const res = await h.fetch(await postRun({ ...s, log: { ...log, ...edit, opts: { ...log.opts, ...edit.opts } } }, newIp()));
      expect(res.status, JSON.stringify(edit)).toBe(200);
      expect(await body(res), JSON.stringify(edit)).toMatchObject({ duplicate: true });
    }
    // A different action stream is a different log.
    expect((await h.fetch(await postRun({ ...s, log: { ...log, actions: 'other-stream' } }, newIp()))).status).toBe(202);
  });

  it("log hashes outlive pruned runs: a pruned run's log is still a duplicate", async () => {
    const h = makeHarness();
    const s = submission();
    const { id } = await body<{ id: string }>(await h.fetch(await postRun(s, newIp())));
    h.db.sqlite.prepare("UPDATE runs SET status = 'rejected', reject_code = 'score_mismatch' WHERE id = ?").run(id);
    h.clock.now += (CONFIG.pruneRejectedDays + 1) * 86_400_000;
    await h.app.scheduled({}, h.env);
    expect(h.db.sqlite.prepare('SELECT id FROM runs WHERE id = ?').get(id)).toBeUndefined();
    const res = await h.fetch(await postRun(s, newIp()));
    expect(res.status).toBe(409);
    expect((await body<Err>(res)).error.code).toBe('duplicate_log');
    // Hashes are kept longer than either prune window, and pruned only after their own retention.
    expect(CONFIG.logHashRetentionDays).toBeGreaterThan(Math.max(CONFIG.pruneVerifiedDays, CONFIG.pruneRejectedDays));
    h.clock.now += CONFIG.logHashRetentionDays * 86_400_000;
    await h.app.scheduled({}, h.env);
    expect((h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM log_hashes').get() as { n: number }).n).toBe(0);
  });

  it('the hash is canonical: key order in the log does not matter', async () => {
    const h = makeHarness();
    const s = submission();
    await h.fetch(await postRun(s, newIp()));
    const log = s.log as Record<string, unknown>;
    const reordered = { ...s, log: Object.fromEntries(Object.entries(log).reverse()) };
    const res = await h.fetch(await postRun(reordered, newIp()));
    expect(res.status).toBe(200);
    expect(await body(res)).toMatchObject({ duplicate: true });
  });

  it('a different claim with the same log is still a duplicate (the claim is not part of the hash)', async () => {
    const h = makeHarness();
    const s = submission();
    await h.fetch(await postRun(s, newIp()));
    const res = await h.fetch(await postRun({ ...s, claim: { total: 1, outcome: 'defeat:bankruptcy', endTick: 5 } }, newIp()));
    expect(res.status).toBe(200);
  });

  it('a queue send failure removes the row so a retry is not treated as a duplicate', async () => {
    const h = makeHarness();
    const s = submission();
    h.queue.failNext = true;
    const res = await h.fetch(await postRun(s, newIp()));
    expect(res.status).toBe(500);
    expect((h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM runs').get() as { n: number }).n).toBe(0);
    expect((h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM log_hashes').get() as { n: number }).n).toBe(0);
    expect((await h.fetch(await postRun(s, newIp()))).status).toBe(202);
  });
});

describe('routing', () => {
  it('405 for GET /runs and POST elsewhere, 404 for unknown paths', async () => {
    const h = makeHarness();
    expect((await h.fetch(get('/runs'))).status).toBe(405);
    expect((await h.fetch(new Request('https://api.example/seasons', { method: 'POST' }))).status).toBe(405);
    expect((await h.fetch(get('/nope'))).status).toBe(404);
  });

  it(`all seeded seasons use rules hash ${RULES_HASH}`, async () => {
    const h = makeHarness();
    expect(await body(await h.fetch(get('/seasons')))).toEqual([
      { number: 1, rulesHash: RULES_HASH, startedAt: T0 - 30 * 86_400_000, closesAt: null },
    ]);
  });
});
