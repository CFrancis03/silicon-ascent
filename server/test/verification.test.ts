// Async verification (§8.2): status flow, score comparison, replay rejections, retries, DLQ, GET /runs/:id.
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import type { Submission } from '../src/schema';
import { verifyRun, type VerifyResult } from '../src/verify';
import { body, echoVerify, get, makeHarness, newIp, postRun, submission, submitAndVerify, T0, type Harness } from './harness';

function status(h: Harness, id: string): { status: string; reject_code: string | null } {
  return h.db.sqlite.prepare('SELECT status, reject_code FROM runs WHERE id = ?').get(id) as {
    status: string;
    reject_code: string | null;
  };
}

describe('status flow queued → verifying → verified', () => {
  it('passes through verifying while the replay runs, then stores the replayed breakdown', async () => {
    const h = makeHarness();
    const seen: string[] = [];
    let id = '';
    h.verify.fn = async (s) => {
      seen.push(status(h, id).status);
      return echoVerify(s);
    };
    const res = await h.fetch(await postRun(submission({ total: 18234 })));
    id = (await body<{ id: string }>(res)).id;
    expect(status(h, id).status).toBe('queued');
    h.clock.now = T0 + 5000;
    await h.drain();
    expect(seen).toEqual(['verifying']);
    const row = h.db.sqlite.prepare('SELECT * FROM runs WHERE id = ?').get(id) as Record<string, unknown>;
    expect(row).toMatchObject({ status: 'verified', total: 18234, end_tick: 2713, outcome: 'victory:marketCap', verified_at: T0 + 5000 });
    expect(JSON.parse(row.breakdown as string)).toMatchObject({ total: 18234, wealth: 2 });
  });

  it('stores the replayed score, never the claim', async () => {
    const h = makeHarness();
    // A verifier that agrees with the claim's headline numbers but has its own breakdown.
    h.verify.fn = async (s) => {
      const r = (await echoVerify(s)) as Extract<VerifyResult, { ok: true }>;
      return { ...r, breakdown: { ...r.breakdown, tech: 777 } };
    };
    const id = await submitAndVerify(h, submission());
    const run = await body<{ score: { tech: number } }>(await h.fetch(get(`/runs/${id}`)));
    expect(run.score.tech).toBe(777);
  });

  it('a redelivered message for a final run is skipped (idempotent)', async () => {
    const h = makeHarness();
    let calls = 0;
    h.verify.fn = (s) => {
      calls++;
      return echoVerify(s);
    };
    const res = await h.fetch(await postRun(submission()));
    const msg = h.queue.pending[0]!;
    await h.drain();
    h.queue.pending.push({ ...msg }); // redelivery
    await h.drain();
    expect(calls).toBe(1);
    expect(status(h, (await body<{ id: string }>(res)).id).status).toBe('verified');
  });
});

describe('rejections', () => {
  it('claim.total + 1 → score_mismatch', async () => {
    const h = makeHarness();
    h.verify.fn = async (s) => ({ ...((await echoVerify(s)) as Extract<VerifyResult, { ok: true }>), score: s.claim.total - 1 });
    const id = await submitAndVerify(h, submission({ total: 18235 }));
    expect(status(h, id)).toEqual({ status: 'rejected', reject_code: 'score_mismatch' });
  });

  it('a different outcome or end tick → score_mismatch', async () => {
    const h = makeHarness();
    h.verify.fn = async (s) => ({ ...((await echoVerify(s)) as Extract<VerifyResult, { ok: true }>), outcome: 'defeat:bankruptcy' });
    const a = await submitAndVerify(h, submission({ seed: 1 }));
    h.verify.fn = async (s) => ({ ...((await echoVerify(s)) as Extract<VerifyResult, { ok: true }>), endTick: s.claim.endTick + 1 });
    const b = await submitAndVerify(h, submission({ seed: 2 }));
    expect(status(h, a).reject_code).toBe('score_mismatch');
    expect(status(h, b).reject_code).toBe('score_mismatch');
  });

  it('a wrong log version / rulesHash inside the bundle → replay_version', async () => {
    const h = makeHarness();
    h.verify.fn = () => Promise.resolve({ ok: false, code: 'replay_version' });
    const id = await submitAndVerify(h, submission());
    expect(status(h, id)).toEqual({ status: 'rejected', reject_code: 'replay_version' });
    const run = await body<{ status: string; rejectCode: string; score: null; ranks: null }>(await h.fetch(get(`/runs/${id}`)));
    expect(run).toMatchObject({ status: 'rejected', rejectCode: 'replay_version', score: null, ranks: null });
  });

  it('a rulesHash the server does not serve is refused synchronously (422 unknown_version), never queued', async () => {
    const h = makeHarness();
    const res = await h.fetch(await postRun(submission({ rulesHash: 'aaaaaaaaaaaaaaaa' })));
    expect(res.status).toBe(422);
    expect(h.queue.pending).toHaveLength(0);
  });

  for (const code of ['replay_order', 'replay_action', 'replay_trailing', 'replay_ineligible', 'replay_opts'] as const) {
    it(`${code} is stored as the reject code`, async () => {
      const h = makeHarness();
      h.verify.fn = () => Promise.resolve({ ok: false, code });
      const id = await submitAndVerify(h, submission());
      expect(status(h, id)).toEqual({ status: 'rejected', reject_code: code });
    });
  }

  it(`a throwing verifier is retried, then rejected internal after ${CONFIG.maxRetries} retries`, async () => {
    const h = makeHarness();
    let calls = 0;
    h.verify.fn = () => {
      calls++;
      return Promise.reject(new Error('boom'));
    };
    const id = await submitAndVerify(h, submission());
    expect(calls).toBe(CONFIG.maxRetries + 1);
    expect(status(h, id)).toEqual({ status: 'rejected', reject_code: 'internal' });
  });

  it('a transient failure that recovers on retry still verifies', async () => {
    const h = makeHarness();
    let calls = 0;
    h.verify.fn = (s) => (++calls === 1 ? Promise.reject(new Error('flaky')) : echoVerify(s));
    const id = await submitAndVerify(h, submission());
    expect(status(h, id).status).toBe('verified');
  });

  it('messages on the dead-letter queue are rejected internal', async () => {
    const h = makeHarness();
    const res = await h.fetch(await postRun(submission()));
    const { id } = await body<{ id: string }>(res);
    const msg = h.queue.pending.pop()!;
    let acked = false;
    await h.app.queue(
      { queue: 'silicon-ascent-runs-dlq', messages: [{ ...msg, ack: () => (acked = true), retry: () => undefined }] },
      h.env,
    );
    expect(acked).toBe(true);
    expect(status(h, id)).toEqual({ status: 'rejected', reject_code: 'internal' });
  });
});

describe('GET /runs/:id', () => {
  it('returns the full spec shape with ranks once verified', async () => {
    const h = makeHarness();
    const id = await submitAndVerify(h, submission({ name: 'Grace', total: 500 }));
    const res = await h.fetch(get(`/runs/${id}`));
    expect(res.status).toBe(200);
    const run = await body(res);
    expect(Object.keys(run).sort()).toEqual(
      [
        'id', 'status', 'rejectCode', 'name', 'playerId', 'difficulty', 'scenario', 'seed', 'season', 'gameVersion',
        'createdAt', 'verifiedAt', 'outcome', 'endTick', 'score', 'ranks',
      ].sort(),
    );
    expect(run).toMatchObject({
      id,
      status: 'verified',
      rejectCode: null,
      name: 'Grace',
      difficulty: 'hard',
      scenario: 'garage-1978',
      seed: 42,
      season: 1,
      gameVersion: '1.0.0',
      createdAt: T0,
      verifiedAt: T0,
      outcome: 'victory:marketCap',
      endTick: 2713,
      ranks: { alltime: 1, weekly: 1, daily: null },
    });
    expect(run.playerId).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('queued runs have null score and ranks', async () => {
    const h = makeHarness();
    const { id } = await body<{ id: string }>(await h.fetch(await postRun(submission(), newIp())));
    expect(await body(await h.fetch(get(`/runs/${id}`)))).toMatchObject({ status: 'queued', score: null, ranks: null });
  });

  it('404 for unknown, malformed and hidden runs', async () => {
    const h = makeHarness();
    const id = await submitAndVerify(h, submission());
    expect((await h.fetch(get('/runs/01ARZ3NDEKTSV4RRFFQ69G5FAV'))).status).toBe(404);
    expect((await h.fetch(get('/runs/not-a-ulid'))).status).toBe(404);
    h.db.sqlite.exec(`UPDATE runs SET hidden = 1 WHERE id = '${id}'`);
    const res = await h.fetch(get(`/runs/${id}`));
    expect(res.status).toBe(404);
    expect((await body<{ error: { code: string } }>(res)).error.code).toBe('not_found');
  });
});

describe('verifyRun (real module, stub replay until the sim lands)', () => {
  const sub = (actions: unknown[]) => submission({ actions }) as unknown as Submission;

  it('refuses every well-formed run with replay_unavailable, so nothing is verified by accident', async () => {
    expect(await verifyRun(sub([[0, { type: 'setCompanyName', name: 'X' }]]))).toEqual({ ok: false, code: 'replay_unavailable' });
  });

  it('rejects out-of-order ticks with replay_order', async () => {
    expect(await verifyRun(sub([[5, { type: 'noop' }], [3, { type: 'noop' }]]))).toEqual({ ok: false, code: 'replay_order' });
  });

  it('rejects unknown action types with replay_action', async () => {
    expect(await verifyRun(sub([[0, { type: 'giveMeMoney' }]]))).toEqual({ ok: false, code: 'replay_action' });
  });

  it('end to end through the app: the run is rejected replay_unavailable', async () => {
    const h = makeHarness();
    h.verify.fn = verifyRun;
    const id = await submitAndVerify(h, submission());
    expect(status(h, id)).toEqual({ status: 'rejected', reject_code: 'replay_unavailable' });
  });
});
