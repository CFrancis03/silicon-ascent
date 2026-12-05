// Second security review (M13): stuck queued/verifying rows, internal rejects releasing their dedupe hash, the
// atomic cap check at insert, the day-keyed source key, and the generic public 503.
import { describe, expect, it, vi } from 'vitest';
import { CONFIG, DAY_MS, HOUR_MS } from '../src/config';
import { insertRun } from '../src/db';
import { ipRateKey } from '../src/periods';
import { body, get, makeHarness, newIp, postRun, submission, T0, type Harness } from './harness';

interface Err {
  error: { code: string; message: string };
}

const row = (h: Harness, id: string) =>
  h.db.sqlite.prepare('SELECT status, reject_code, src_key FROM runs WHERE id = ?').get(id) as
    | { status: string; reject_code: string | null; src_key: string | null }
    | undefined;
const hashCount = (h: Harness) => (h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM log_hashes').get() as { n: number }).n;
const runCount = (h: Harness) => (h.db.sqlite.prepare('SELECT COUNT(*) AS n FROM runs').get() as { n: number }).n;

describe('stuck queued/verifying runs', () => {
  it(`the prune rejects runs still queued or verifying after ${CONFIG.stuckRunHours} h as internal, clearing src_key and the hash`, async () => {
    const h = makeHarness({ postPerIp: 1_000, maxQueuedPerIp: 2 });
    const ip = newIp();
    const a = await body<{ id: string }>(await h.fetch(await postRun(submission({ seed: 1 }), ip)));
    const b = await body<{ id: string }>(await h.fetch(await postRun(submission({ seed: 2 }), ip)));
    h.db.sqlite.prepare("UPDATE runs SET status = 'verifying' WHERE id = ?").run(b.id);
    h.queue.pending.length = 0; // the messages were lost
    // The source is at its cap.
    expect((await h.fetch(await postRun(submission({ seed: 3 }), ip))).status).toBe(429);

    // Not yet stuck: the prune leaves them alone.
    h.clock.now = T0 + (CONFIG.stuckRunHours - 1) * HOUR_MS;
    await h.app.scheduled({}, h.env);
    expect(row(h, a.id)?.status).toBe('queued');
    expect(row(h, b.id)?.status).toBe('verifying');

    h.clock.now = T0 + (CONFIG.stuckRunHours + 1) * HOUR_MS;
    const fresh = await body<{ id: string }>(await h.fetch(await postRun(submission({ seed: 4 }), newIp())));
    await h.app.scheduled({}, h.env);
    expect(row(h, a.id)).toEqual({ status: 'rejected', reject_code: 'internal', src_key: null });
    expect(row(h, b.id)).toEqual({ status: 'rejected', reject_code: 'internal', src_key: null });
    expect(row(h, fresh.id)?.status).toBe('queued'); // a recent run is not stuck
    expect(hashCount(h)).toBe(1); // only the fresh run's hash is left
    // The source's slots are free again (the per-IP limiter window has moved on too).
    expect((await h.fetch(await postRun(submission({ seed: 5 }), ip))).status).toBe(202);
  });

  it('a late message for a run the prune already rejected is skipped', async () => {
    const h = makeHarness();
    const { id } = await body<{ id: string }>(await h.fetch(await postRun(submission())));
    h.clock.now = T0 + (CONFIG.stuckRunHours + 1) * HOUR_MS;
    await h.app.scheduled({}, h.env);
    let calls = 0;
    h.verify.fn = () => {
      calls++;
      return Promise.reject(new Error('not reached'));
    };
    await h.drain();
    expect(calls).toBe(0);
    expect(row(h, id)?.reject_code).toBe('internal');
  });
});

describe('internal rejects release the dedupe hash', () => {
  it('after a dead-letter reject the player can submit the same log again, and it verifies', async () => {
    const h = makeHarness();
    const s = submission();
    const first = await body<{ id: string }>(await h.fetch(await postRun(s, newIp())));
    const msg = h.queue.pending.pop()!;
    await h.app.queue({ queue: 'silicon-ascent-runs-dlq', messages: [{ ...msg, ack: () => undefined, retry: () => undefined }] }, h.env);
    expect(row(h, first.id)?.reject_code).toBe('internal');
    expect(hashCount(h)).toBe(0);

    const again = await h.fetch(await postRun(s, newIp()));
    expect(again.status).toBe(202);
    const second = await body<{ id: string }>(again);
    expect(second.id).not.toBe(first.id);
    expect(row(h, first.id)).toBeUndefined(); // the internal-rejected row made way for the resubmission
    await h.drain();
    expect(row(h, second.id)?.status).toBe('verified');
    expect(hashCount(h)).toBe(1);
  });

  it('after an infrastructure error past maxRetries (rejected internal by the consumer) the hash is released too', async () => {
    const h = makeHarness();
    const s = submission();
    const { id } = await body<{ id: string }>(await h.fetch(await postRun(s, newIp())));
    const db = h.env.DB as unknown as { prepare: (sql: string) => unknown };
    const real = db.prepare.bind(db);
    db.prepare = (sql: string) => {
      if (sql.includes("SET status = 'verified'")) throw new Error('D1_ERROR: down');
      return real(sql);
    };
    const msg = h.queue.pending.pop()!;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await h.app.queue(
      { queue: 'silicon-ascent-runs', messages: [{ body: msg.body, attempts: CONFIG.maxRetries + 1, ack: () => undefined, retry: () => undefined }] },
      h.env,
    );
    vi.restoreAllMocks();
    db.prepare = real;
    expect(row(h, id)?.reject_code).toBe('internal');
    expect(hashCount(h)).toBe(0);
    expect((await h.fetch(await postRun(s, newIp()))).status).toBe(202);
  });

  it('a non-internal reject keeps its hash: the same log is still a duplicate', async () => {
    const h = makeHarness();
    const s = submission();
    h.verify.fn = () => Promise.resolve({ ok: false, code: 'replay_action' });
    await h.fetch(await postRun(s, newIp()));
    await h.drain();
    expect(hashCount(h)).toBe(1);
    const again = await h.fetch(await postRun(s, newIp()));
    expect(again.status).toBe(200);
    expect(await body(again)).toMatchObject({ status: 'rejected', duplicate: true });
  });
});

describe('atomic caps at insert', () => {
  it('a concurrent burst from one source never queues more than the per-source cap', async () => {
    const cap = 3;
    const h = makeHarness({ postPerIp: 1_000, maxQueuedPerIp: cap });
    const reqs = await Promise.all(Array.from({ length: 12 }, (_, i) => postRun(submission({ seed: 500 + i }), '198.51.100.7')));
    const statuses = (await Promise.all(reqs.map((r) => h.fetch(r)))).map((r) => r.status);
    expect(statuses.filter((s) => s === 202)).toHaveLength(cap);
    expect(statuses.filter((s) => s === 429)).toHaveLength(12 - cap);
    expect(runCount(h)).toBe(cap);
    expect(hashCount(h)).toBe(cap); // refused inserts leave no hash behind
  });

  it('insertRun itself refuses (writing nothing) when any cap is full', async () => {
    const h = makeHarness();
    const base = {
      player_id: 'AAAAAAAAAAAAAAAAAAAAAA', name: 'n', season: 1, game_version: 'v', difficulty: 'hard', scenario: 's', seed: 1,
      week: '2026-W49', daily: null, created_at: T0, src_key: 'k1',
    };
    const roomy = { perPlayerPerDay: 10, playerSince: T0 - DAY_MS, perSourceQueued: 10, backlog: 10 };
    expect(await insertRun(h.env.DB, { ...base, id: 'R1', log_hash: 'h1' }, roomy)).toBe(true);
    expect(await insertRun(h.env.DB, { ...base, id: 'R2', log_hash: 'h2' }, { ...roomy, perPlayerPerDay: 1 })).toBe(false);
    expect(await insertRun(h.env.DB, { ...base, id: 'R3', log_hash: 'h3', player_id: 'B'.repeat(22) }, { ...roomy, perSourceQueued: 1 })).toBe(false);
    expect(await insertRun(h.env.DB, { ...base, id: 'R4', log_hash: 'h4', player_id: 'C'.repeat(22), src_key: 'k2' }, { ...roomy, backlog: 1 })).toBe(false);
    expect(runCount(h)).toBe(1);
    expect(hashCount(h)).toBe(1);
  });
});

describe('source key', () => {
  it('is keyed by a per-day key derived from DAILY_SECRET: stable within a day, unlinkable across days', async () => {
    const s = 'k'.repeat(40);
    const day1 = await ipRateKey(s, '192.0.2.1', T0);
    expect(await ipRateKey(s, '192.0.2.1', T0 + HOUR_MS)).toBe(day1);
    expect(await ipRateKey(s, '192.0.2.1', T0 + DAY_MS)).not.toBe(day1);
    expect(await ipRateKey(s, '192.0.2.2', T0)).not.toBe(day1);
    expect(await ipRateKey(`${s}x`, '192.0.2.1', T0)).not.toBe(day1);
    expect(day1).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe('public 503 on a misconfigured secret', () => {
  it('says nothing about the configuration (the detail is only logged)', async () => {
    const h = makeHarness();
    h.env.DAILY_SECRET = 'short';
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await h.fetch(get('/seasons'));
    spy.mockRestore();
    expect(res.status).toBe(503);
    const e = await body<Err>(res);
    expect(e.error.message).toBe('Service unavailable');
    expect(JSON.stringify(e)).not.toMatch(/secret|config/i);
  });
});
