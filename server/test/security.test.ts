// Security review fixes (M13): rate-limit keys and ordering, per-source queue cap, response headers, board cache
// keys, request-shape hardening, DAILY_SECRET checks, privacy deletes and prune vs hidden runs.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dailySecretProblem } from '../src/app';
import { CONFIG, DAY_MS } from '../src/config';
import { applyPrivacy } from '../src/db';
import { PRIVACY_SQL, privacyCommand } from '../src/privacy';
import { derivePlayerId } from '../src/identity';
import { rateLimitSubject } from '../src/ip';
import { boardCacheKey } from '../src/reads';
import { validateSubmission } from '../src/schema';
import { body, get, makeHarness, newIp, playerIdOf, postRaw, postRun, randomBytes, submission, T0 } from './harness';

interface Err {
  error: { code: string; message: string };
}

describe('rate-limit subject (IPv6 /64)', () => {
  it('keeps IPv4 addresses and folds IPv6 addresses to their /64', () => {
    expect(rateLimitSubject('203.0.113.7')).toBe('203.0.113.7');
    const a = rateLimitSubject('2001:db8:1:2:aaaa:bbbb:cccc:dddd');
    expect(a).toBe('2001:db8:1:2::/64');
    for (const same of ['2001:db8:1:2::1', '2001:0db8:0001:0002:ffff::', '[2001:DB8:1:2::42]', '2001:db8:1:2::9%eth0']) {
      expect(rateLimitSubject(same), same).toBe(a);
    }
    expect(rateLimitSubject('2001:db8:1:3::1')).not.toBe(a);
    expect(rateLimitSubject('::1')).toBe('0:0:0:0::/64');
    expect(rateLimitSubject('::ffff:198.51.100.4')).toBe('198.51.100.4');
    expect(rateLimitSubject('64:ff9b::1.2.3.4')).toBe('64:ff9b:0:0::/64');
    expect(rateLimitSubject('not-an-ip')).toBe('not-an-ip');
    expect(rateLimitSubject('1:2:3:4:5:6:7:8:9')).toBe('1:2:3:4:5:6:7:8:9');
  });

  it('a sixth POST from another address in the same IPv6 /64 is rate limited', async () => {
    const h = makeHarness();
    for (let i = 0; i < CONFIG.postPerIpPerMin; i++) {
      expect((await h.fetch(await postRun(submission({ seed: 10 + i }), `2001:db8:77:1::${(i + 1).toString(16)}`))).status).toBe(202);
    }
    const res = await h.fetch(await postRun(submission({ seed: 20 }), '2001:db8:77:1:ffff:ffff:ffff:ffff'));
    expect(res.status).toBe(429);
    expect((await h.fetch(await postRun(submission({ seed: 21 }), '2001:db8:77:2::1'))).status).toBe(202);
  });
});

describe('POST /runs rate limit runs before the body is read', () => {
  it('a limited source gets 429 without its body being read or decompressed', async () => {
    const h = makeHarness();
    const ip = newIp();
    for (let i = 0; i < CONFIG.postPerIpPerMin; i++) await h.fetch(await postRun(submission({ seed: 30 + i }), ip));
    let pulled = false;
    const stream = new ReadableStream<Uint8Array>(
      {
        pull(c) {
          pulled = true;
          c.enqueue(randomBytes(1024));
          c.close();
        },
      },
      { highWaterMark: 0 },
    );
    const req = new Request('https://api.example/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'CF-Connecting-IP': ip },
      body: stream,
      duplex: 'half',
    } as RequestInit);
    const res = await h.fetch(req);
    expect(res.status).toBe(429);
    expect(pulled).toBe(false);
  });

  it('bad encodings count against the limit too', async () => {
    const h = makeHarness();
    const ip = newIp();
    for (let i = 0; i < CONFIG.postPerIpPerMin; i++) {
      expect((await h.fetch(postRaw(new Uint8Array([1, 2, 3]), {}, ip))).status).toBe(415);
    }
    expect((await h.fetch(postRaw(new Uint8Array([1, 2, 3]), {}, ip))).status).toBe(429);
  });
});

describe('per-source cap on queued runs', () => {
  it(`at most ${CONFIG.maxQueuedPerIp} runs from one source wait in the queue; verifying them frees the slots`, async () => {
    const h = makeHarness({ postPerIp: 1_000 });
    const ip = '2001:db8:aa::1';
    for (let i = 0; i < CONFIG.maxQueuedPerIp; i++) {
      expect((await h.fetch(await postRun(submission({ seed: 100 + i }), ip))).status).toBe(202);
    }
    const over = await h.fetch(await postRun(submission({ seed: 999 }), '2001:db8:aa::2')); // same /64
    expect(over.status).toBe(429);
    expect((await body<Err>(over)).error.code).toBe('rate_limited');
    // Other sources are not affected.
    expect((await h.fetch(await postRun(submission({ seed: 998 }), newIp()))).status).toBe(202);
    await h.drain();
    // Final runs no longer carry the source key, and no longer count.
    expect((h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM runs WHERE src_key IS NOT NULL').get() as { n: number }).n).toBe(0);
    expect((await h.fetch(await postRun(submission({ seed: 997 }), ip))).status).toBe(202);
  });

  it('the MAX_QUEUED_PER_IP var overrides the cap (loadtest env)', async () => {
    const h = makeHarness({ postPerIp: 1_000, maxQueuedPerIp: 2 });
    const ip = newIp();
    expect((await h.fetch(await postRun(submission({ seed: 1 }), ip))).status).toBe(202);
    expect((await h.fetch(await postRun(submission({ seed: 2 }), ip))).status).toBe(202);
    expect((await h.fetch(await postRun(submission({ seed: 3 }), ip))).status).toBe(429);
  });

  it('the source key stored is a salted hash, never the address', async () => {
    const h = makeHarness();
    await h.fetch(await postRun(submission(), '192.0.2.55'));
    const row = h.db.sqlite.prepare('SELECT * FROM runs').get() as Record<string, unknown>;
    expect(row.src_key).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(row)).not.toContain('192.0.2.55');
  });
});

describe('response headers', () => {
  it('every response carries nosniff, a deny-all CSP and no-referrer; CORS exposes Retry-After', async () => {
    const h = makeHarness();
    const responses = [
      await h.fetch(get('/seasons')),
      await h.fetch(get('/nope')),
      await h.fetch(await postRun(submission())),
      await h.fetch(new Request('https://api.example/runs', { method: 'OPTIONS', headers: { Origin: 'https://game.example' } })),
      await h.fetch(get('/seasons', newIp(), { Origin: 'https://evil.example' })),
    ];
    for (const r of responses) {
      expect(r.headers.get('X-Content-Type-Options'), String(r.status)).toBe('nosniff');
      expect(r.headers.get('Content-Security-Policy')).toBe("default-src 'none'");
      expect(r.headers.get('Referrer-Policy')).toBe('no-referrer');
    }
    expect(responses[3]!.headers.get('Access-Control-Allow-Headers')).toContain('Content-Encoding');
    expect(responses[0]!.headers.get('Access-Control-Expose-Headers')).toBe('Retry-After');
  });
});

describe('board cache key', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is built from board, difficulty, season and period only', () => {
    expect(boardCacheKey('https://api.example', 'weekly', 'hard', 1, '2026-W49')).toBe(
      'https://api.example/boards/weekly?difficulty=hard&season=1&period=2026-W49',
    );
    expect(boardCacheKey('https://api.example', 'daily', 'hard', null, '2026-12-05')).toBe(
      'https://api.example/boards/daily?difficulty=hard&season=&period=2026-12-05',
    );
  });

  it('extra query params, param order and `player` all hit the same cache entry', async () => {
    const store = new Map<string, Response>();
    const keys: string[] = [];
    const cache = {
      match: (k: string) => {
        keys.push(k);
        const r = store.get(k);
        return Promise.resolve(r?.clone());
      },
      put: (k: string, r: Response) => {
        store.set(k, r.clone());
        return Promise.resolve();
      },
    };
    vi.stubGlobal('caches', { default: cache });
    const h = makeHarness();
    const urls = [
      '/boards/alltime?difficulty=hard',
      '/boards/alltime?difficulty=hard&season=1',
      '/boards/alltime?season=1&difficulty=hard&x=1',
      '/boards/alltime?difficulty=hard&x=2&player=AAAAAAAAAAAAAAAAAAAAAA',
    ];
    for (const u of urls) expect((await h.fetch(get(u))).status).toBe(200);
    await Promise.all(h.waits);
    expect(new Set(keys).size).toBe(1);
    expect(store.size).toBe(1);
    expect([...store.keys()][0]).toBe('https://api.example/boards/alltime?difficulty=hard&season=1&period=');
  });
});

describe('request shape hardening', () => {
  it('gameVersion must match /^[0-9A-Za-z.+-]{1,32}$/', () => {
    const withVersion = (v: unknown) => {
      const s = submission();
      (s.log as Record<string, unknown>).gameVersion = v;
      return validateSubmission(s);
    };
    for (const ok of ['1.0.0', '1.2.3-beta.1+build.5', 'v2', 'x'.repeat(32)]) expect(withVersion(ok).ok, ok).toBe(true);
    for (const bad of ['', 'x'.repeat(33), '1.0 beta', '<script>', '1.0/../', 'é', 3]) {
      expect(withVersion(bad), String(bad)).toMatchObject({ ok: false, code: 'bad_shape' });
    }
  });

  it('opts.playerId must be 22 base64url characters', () => {
    const s = submission();
    (s.log as { opts: Record<string, unknown> }).opts.playerId = 'not/an+id';
    expect(validateSubmission(s)).toMatchObject({ ok: false, code: 'bad_shape' });
  });

  it('a claimed count over BALANCE.replay.maxActions is 413 before anything else', async () => {
    const h = makeHarness();
    const { REPLAY_RULES } = await import('../src/verify');
    const res = await h.fetch(await postRun(submission({ count: REPLAY_RULES.maxActions + 1 })));
    expect(res.status).toBe(413);
  });

  it('attacker-supplied key names are truncated to 64 characters in error messages', () => {
    const long = 'k'.repeat(5_000);
    for (const where of ['body', 'log', 'opts', 'claim', 'cursor'] as const) {
      const s = submission();
      const log = s.log as Record<string, Record<string, unknown>>;
      const target = where === 'body' ? s : where === 'log' ? log : where === 'opts' ? log.opts! : where === 'claim' ? (s.claim as Record<string, unknown>) : log.cursor!;
      target[long] = 1;
      const r = validateSubmission(s);
      expect(r.ok).toBe(false);
      if (r.ok) continue;
      expect(r.message.length, where).toBeLessThan(200);
      expect(r.message).toContain('k'.repeat(64));
      expect(r.message).not.toContain('k'.repeat(65));
    }
  });
});

describe('DAILY_SECRET', () => {
  it('must be set and at least 32 bytes', () => {
    expect(dailySecretProblem(undefined)).toMatch(/not set/);
    expect(dailySecretProblem('')).toMatch(/not set/);
    expect(dailySecretProblem('x'.repeat(31))).toMatch(/31 bytes/);
    expect(dailySecretProblem('é'.repeat(16))).toBeNull(); // 32 UTF-8 bytes
    expect(dailySecretProblem('x'.repeat(32))).toBeNull();
  });

  it('the Worker fails closed (503, nothing read or stored) and logs a clear line', async () => {
    const h = makeHarness();
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((m: unknown) => void errors.push(String(m)));
    try {
      for (const secret of [undefined, 'short']) {
        h.env.DAILY_SECRET = secret as unknown as string;
        const daily = await h.fetch(get('/daily'));
        expect(daily.status).toBe(503);
        const post = await h.fetch(await postRun(submission()));
        expect(post.status).toBe(503);
        expect((await body<Err>(post)).error.code).toBe('internal');
      }
    } finally {
      spy.mockRestore();
    }
    expect(h.queue.pending).toHaveLength(0);
    expect(errors.some((e) => /FATAL CONFIG: DAILY_SECRET/.test(e))).toBe(true);
  });
});

describe('privacy requests (admin SQL)', () => {
  it('hide takes a player off the boards and GET /runs; delete removes their rows; others are untouched', async () => {
    const h = makeHarness();
    const mine = submission({ seed: 501 });
    const theirs = submission({ seed: 502 });
    const me = playerIdOf(mine.playerSecret as string);
    expect(await derivePlayerId(mine.playerSecret as string)).toBe(me);
    const myRes = await body<{ id: string }>(await h.fetch(await postRun(mine, newIp())));
    await h.fetch(await postRun(theirs, newIp()));
    await h.drain();

    expect(await applyPrivacy(h.env.DB, 'hide', me)).toBe(1);
    expect((await h.fetch(get(`/runs/${myRes.id}`))).status).toBe(404);
    const board = await body<{ players: number; rows: { playerId: string }[] }>(await h.fetch(get('/boards/alltime?difficulty=hard')));
    expect(board.rows.map((r) => r.playerId)).not.toContain(me);
    expect(board.players).toBe(1);

    expect(await applyPrivacy(h.env.DB, 'delete', me)).toBe(1);
    expect((h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM runs WHERE player_id = ?').get(me) as { n: number }).n).toBe(0);
    expect((h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM runs').get() as { n: number }).n).toBe(1);
    expect(PRIVACY_SQL.delete).toMatch(/player_id = \?$/);
  });

  it('the admin script builds a wrangler command only for a well-formed id', () => {
    const id = 'Ab_-0123456789abcdefghi'.slice(0, 22);
    expect(privacyCommand('delete', id, { remote: true })).toBe(
      `npx wrangler d1 execute DB --remote --command "DELETE FROM runs WHERE player_id = '${id}'"`,
    );
    expect(privacyCommand('hide', id, { remote: false, env: 'dev' })).toBe(
      `npx wrangler d1 execute DB --local --env dev --command "UPDATE runs SET hidden = 1 WHERE player_id = '${id}'"`,
    );
    for (const bad of ["x' OR '1'='1", 'short', `${id}x`, `${id.slice(0, 21)}"`]) {
      expect(() => privacyCommand('delete', bad, { remote: true }), bad).toThrow();
    }
    expect(() => privacyCommand('hide', id, { remote: true, env: 'dev; rm -rf /' })).toThrow();
  });
});

describe('prune respects hidden runs', () => {
  it("a hidden best never causes the player's visible runs to be pruned", async () => {
    const h = makeHarness();
    const old = T0 - (CONFIG.pruneVerifiedDays + 1) * DAY_MS;
    const ins = h.db.sqlite.prepare(
      `INSERT INTO runs (id, player_id, name, season, game_version, difficulty, scenario, seed, log_hash, status,
         total, end_tick, week, created_at, verified_at, hidden)
       VALUES (?, ?, 'n', 1, 'v', 'hard', 's', 1, ?, 'verified', ?, 10, '2026-W40', ?, ?, ?)`,
    );
    ins.run('HIDDEN_BEST', 'a', 'h1', 900, old, old, 1);
    ins.run('VISIBLE', 'a', 'h2', 100, old, old, 0);
    ins.run('VISIBLE_WORSE', 'a', 'h3', 50, old, old, 0);
    await h.app.scheduled({}, h.env);
    const left = (h.db.sqlite.prepare('SELECT id FROM runs ORDER BY id').all() as { id: string }[]).map((r) => r.id);
    // VISIBLE is now the player's visible best and stays; VISIBLE_WORSE is beaten by it; the hidden run is still
    // its player's best overall, so it is kept (moderation can delete it explicitly).
    expect(left).toEqual(['HIDDEN_BEST', 'VISIBLE']);
    const board = await body<{ rows: { runId: string }[] }>(await h.fetch(get('/boards/alltime?difficulty=hard')));
    expect(board.rows.map((r) => r.runId)).toEqual(['VISIBLE']);
  });
});
