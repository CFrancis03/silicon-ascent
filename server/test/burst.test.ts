// Load: 50 distinct submissions from 50 player ids in one burst all process with no errors (§14).
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { body, get, makeHarness, newSecret, postRun, submission } from './harness';

describe('50-submission burst', () => {
  it('all get 202, all reach verified at the configured consumer concurrency, zero 5xx, zero internal', async () => {
    // Same IP for all 50, as in the loadtest env (per-IP limit raised).
    const h = makeHarness({
      postPerIp: CONFIG.loadtestPostPerIpPerMin,
      getPerIp: CONFIG.loadtestGetPerIpPerMin,
      maxQueuedPerIp: CONFIG.loadtestMaxQueuedPerIp,
    });
    const subs = Array.from({ length: 50 }, (_, i) =>
      submission({ secret: newSecret(), name: `Bot ${i}`, seed: 10_000 + i, total: 1000 + i, endTick: 2000 + (i % 7) }),
    );
    const responses = await Promise.all(subs.map(async (s) => h.fetch(await postRun(s, '198.51.100.1'))));
    expect(responses.map((r) => r.status)).toEqual(Array(50).fill(202));
    const ids = await Promise.all(responses.map(async (r) => (await body<{ id: string }>(r)).id));
    expect(new Set(ids).size).toBe(50);
    expect(h.queue.pending).toHaveLength(50);

    // Some runs are still queued while others verify.
    await h.drain(CONFIG.consumerConcurrency);
    expect(h.queue.pending).toHaveLength(0);

    const polled = await Promise.all(ids.map((id) => h.fetch(get(`/runs/${id}`, '198.51.100.1'))));
    expect(polled.every((r) => r.status === 200)).toBe(true);
    const runs = await Promise.all(polled.map((r) => body<{ status: string; rejectCode: string | null; endTick: number }>(r)));
    expect(runs.filter((r) => r.status === 'verified')).toHaveLength(50);
    expect(runs.filter((r) => r.rejectCode === 'internal')).toHaveLength(0);

    const page = await body<{ players: number; rows: { total: number }[] }>(
      await h.fetch(get('/boards/alltime?difficulty=hard', '198.51.100.1')),
    );
    expect(page.players).toBe(50);
    expect(page.rows[0]!.total).toBe(1049);
  });
});
