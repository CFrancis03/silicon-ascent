// Golden end to end (§13.8, §14): a real ranked bot game, submitted through the app and verified by
// the real verifier (verify.ts → src/sim replayRun). Then tampered log, forged claim, wrong version.
import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { replayRun, rulesHash } from '../../src/sim';
import type { ReplayLog } from '../../src/sim';
import { verifyRun } from '../src/verify';
import { BOT_PLAYER_ID, BOT_SECRET, finishedRun, forgedCopy, type FinishedRun } from './bot-runs';
import { body, get, makeHarness, newIp, newSecret, postRun, type Harness } from './harness';

/** The naive balance bot on ranked Hard, seed 1, goes bankrupt at tick ~126 with a non-zero score: a fast finished run. */
let run: FinishedRun;
beforeAll(() => {
  run = finishedRun('naive', 1);
});

function harness(): Harness {
  const h = makeHarness();
  h.db.sqlite.exec(`UPDATE seasons SET rules_hash = '${rulesHash()}'`);
  h.verify.fn = verifyRun; // the real verifier
  return h;
}

function payload(log: ReplayLog, claim = run.claim, secret = BOT_SECRET): Record<string, unknown> {
  return { schema: 1, playerSecret: secret, name: 'Naive Bot', claim, log };
}

async function submit(h: Harness, p: Record<string, unknown>): Promise<{ status: number; id?: string; code?: string }> {
  const res = await h.fetch(await postRun(p, newIp()));
  const b = await body<{ id?: string; error?: { code: string } }>(res);
  if (res.status === 202) await h.drain();
  return { status: res.status, id: b.id, code: b.error?.code };
}

function row(h: Harness, id: string): { status: string; reject_code: string | null; total: number | null; breakdown: string | null } {
  return h.db.sqlite.prepare('SELECT status, reject_code, total, breakdown FROM runs WHERE id = ?').get(id) as never;
}

describe('golden end-to-end verification with the real replay', () => {
  it('the bot run is finished, ranked and has a non-trivial log', () => {
    expect(run.state.status).not.toBe('running');
    expect(run.log.opts.ranked).toBe(true);
    expect(run.log.opts.playerId).toBe(BOT_PLAYER_ID);
    expect(run.log.count).toBeGreaterThan(10);
    expect(run.claim.total).toBeGreaterThan(0);
    expect(run.log.rulesHash).toBe(rulesHash());
  });

  it('is verified, storing the replayed score and breakdown, and appears on the boards', async () => {
    const h = harness();
    const r = await submit(h, payload(run.log));
    expect(r.status).toBe(202);
    const stored = row(h, r.id!);
    expect(stored.status).toBe('verified');
    expect(stored.reject_code).toBeNull();
    expect(stored.total).toBe(run.claim.total);
    expect(JSON.parse(stored.breakdown!)).toEqual(run.state.victory.score);

    const view = await body<{ outcome: string; endTick: number; score: unknown; ranks: unknown }>(await h.fetch(get(`/runs/${r.id}`)));
    expect(view).toMatchObject({ outcome: run.claim.outcome, endTick: run.claim.endTick, score: run.state.victory.score });
    expect(view.ranks).toEqual({ alltime: 1, weekly: 1, daily: null });
  });

  it('a tampered log (one character of the action stream changed) is rejected by the replay', async () => {
    const h = harness();
    // Flip one character, starting from the middle of the stream. Some flips decode to another legal log that
    // replays (its claim then fails score_mismatch, tested below); take the first flip the replay itself rejects.
    const flip = (i: number): ReplayLog => {
      const ch = run.log.actions[i]!;
      return { ...run.log, actions: run.log.actions.slice(0, i) + (ch === 'a' ? 'b' : 'a') + run.log.actions.slice(i + 1) };
    };
    let i = Math.floor(run.log.actions.length / 2);
    while (i < run.log.actions.length - 1 && replayRun(flip(i).opts, flip(i)).ok) i += 1;
    const tampered = flip(i);
    const direct = replayRun(tampered.opts, tampered);
    expect(direct.ok).toBe(false);
    const code = direct.ok ? '' : direct.error.code;
    const r = await submit(h, payload(tampered));
    expect(r.status).toBe(202);
    expect(row(h, r.id!)).toMatchObject({ status: 'rejected', reject_code: `replay_${code}`, total: null });
    // Depending on the rules and the bot's log, the flipped character breaks decoding ("Bad optional tag"), decodes
    // to a different action that ends the game early so later actions trail it (M18), or lands in a tick delta so an
    // action goes back in time (M25), or decodes to an action the sim refuses (M28). Each is a replay rejection; which one depends on where the middle character falls.
    expect(['replay_malformed', 'replay_trailing', 'replay_order', 'replay_action']).toContain(row(h, r.id!).reject_code);
  });

  it('a forged claim (total + 1) is rejected score_mismatch', async () => {
    const h = harness();
    const r = await submit(h, payload(run.log, { ...run.claim, total: run.claim.total + 1 }));
    expect(row(h, r.id!)).toMatchObject({ status: 'rejected', reject_code: 'score_mismatch', total: null });
  });

  it('a forged outcome or end tick is rejected score_mismatch', async () => {
    const h = harness();
    const a = await submit(h, payload(run.log, { ...run.claim, outcome: 'victory:marketCap' }));
    expect(row(h, a.id!).reject_code).toBe('score_mismatch');
    const h2 = harness();
    const b = await submit(h2, payload(run.log, { ...run.claim, endTick: run.claim.endTick + 1 }));
    expect(row(h2, b.id!).reject_code).toBe('score_mismatch');
  });

  it('a rulesHash the server does not serve: 422 unknown_version, never queued', async () => {
    const h = harness();
    const r = await submit(h, payload({ ...run.log, rulesHash: 'ffffffffffffffff' }));
    expect(r).toMatchObject({ status: 422, code: 'unknown_version' });
    expect(h.queue.pending).toHaveLength(0);
  });

  it('a served season whose rulesHash is not this bundle\'s: rejected replay_version', async () => {
    const h = harness();
    h.db.sqlite.exec("INSERT INTO seasons VALUES (2, 'eeeeeeeeeeeeeeee', 0, NULL)");
    const r = await submit(h, payload({ ...run.log, rulesHash: 'eeeeeeeeeeeeeeee' }));
    expect(r.status).toBe(202);
    expect(row(h, r.id!)).toMatchObject({ status: 'rejected', reject_code: 'replay_version' });
  });

  it('an old log version is rejected replay_version', async () => {
    const h = harness();
    const r = await submit(h, payload({ ...run.log, version: 1 }));
    expect(row(h, r.id!)).toMatchObject({ status: 'rejected', reject_code: 'replay_version' });
  });

  it('a different gameVersion is accepted: the spec makes it informational (seasons key on rulesHash)', async () => {
    const h = harness();
    const r = await submit(h, payload({ ...run.log, gameVersion: '9.9.9' }));
    const stored = h.db.sqlite.prepare('SELECT status, game_version FROM runs WHERE id = ?').get(r.id!);
    expect(stored).toEqual({ status: 'verified', game_version: '9.9.9' });
  });

  it('changed opts (another seed) no longer replay to the claimed score', async () => {
    const h = harness();
    const r = await submit(h, payload({ ...run.log, opts: { ...run.log.opts, seed: run.log.opts.seed + 1 } }));
    expect(row(h, r.id!).status).toBe('rejected');
    expect(row(h, r.id!).reject_code).toMatch(/^(replay_|score_mismatch$)/);
  });

  it('a wrong action count is rejected replay_malformed', async () => {
    const h = harness();
    const r = await submit(h, payload({ ...run.log, count: run.log.count + 1 }));
    expect(row(h, r.id!)).toMatchObject({ status: 'rejected', reject_code: 'replay_malformed' });
  });

  it('an unranked log is refused synchronously (422 ineligible), and by verifyRun too', async () => {
    const h = harness();
    const { ranked: _ranked, ...opts } = run.log.opts;
    const unranked = { ...run.log, opts };
    expect(await submit(h, payload(unranked))).toMatchObject({ status: 422, code: 'ineligible' });
    expect(await verifyRun(payload(unranked) as never)).toEqual({ ok: false, code: 'replay_ineligible' });
  });

  it('verifyRun rejects a non-log with replay_malformed', async () => {
    expect(await verifyRun(payload({ ...run.log, cursor: null } as never) as never)).toEqual({ ok: false, code: 'replay_malformed' });
  });

  it('the same player resubmitting the golden log is an idempotent duplicate', async () => {
    const h = harness();
    const first = await submit(h, payload(run.log, run.claim));
    const again = await h.fetch(await postRun(payload(run.log, run.claim), newIp()));
    expect(again.status).toBe(200);
    expect(await body(again)).toEqual({ id: first.id, status: 'verified', duplicate: true });
  });

  it('the golden log under another secret is refused (403 player_mismatch) and never queued', async () => {
    const h = harness();
    const r = await submit(h, payload(run.log, run.claim, newSecret()));
    expect(r).toMatchObject({ status: 403, code: 'player_mismatch' });
    expect(h.queue.pending).toHaveLength(0);
  });

  describe('copied-log theft (the player id keys the run\'s randomness, leaderboard.md §2.2)', () => {
    const thiefOf = () => {
      const secret = newSecret();
      return { secret, id: createHash('sha256').update(secret).digest().subarray(0, 16).toString('base64url') };
    };

    it('victim log + an appended setCompanyName, re-bound to the thief: rejected, and the owner still verifies', async () => {
      const thief = thiefOf();
      const forged = forgedCopy(run, thief.id, { type: 'setCompanyName', name: 'Thief Corp' });
      const h = harness();
      const r = await submit(h, payload(forged.log, forged.claim, thief.secret));
      expect(r.status).toBe(202); // a new hash, so it is queued; the replay is what refuses it
      expect(row(h, r.id!)).toMatchObject({ status: 'rejected', total: null });
      expect(row(h, r.id!).reject_code).toMatch(/^(replay_action|score_mismatch)$/);
      // Even with the claim the thief can compute locally (if the forged log replays at all), the victim's score
      // is never what gets credited.
      if (forged.localReplay === 'ok') expect(forged.claim.total).not.toBe(run.claim.total);
      const owner = await submit(h, payload(run.log));
      expect(row(h, owner.id!)).toMatchObject({ status: 'verified', total: run.claim.total });
    });

    it('victim log re-bound only (nothing appended), submitted before the owner: rejected, and the owner still verifies', async () => {
      const thief = thiefOf();
      const forged = forgedCopy(run, thief.id, null);
      const h = harness();
      const r = await submit(h, payload(forged.log, run.claim, thief.secret));
      expect(r.status).toBe(202); // the player id is in the dedupe hash: a different log, not the owner's 409
      expect(row(h, r.id!)).toMatchObject({ status: 'rejected', total: null });
      expect(row(h, r.id!).reject_code).toMatch(/^(replay_action|score_mismatch)$/);
      // With the locally recomputed claim it is still rejected or, at best, a different (not the victim's) score.
      const h2 = harness();
      const r2 = await submit(h2, payload(forged.log, forged.claim, thief.secret));
      if (forged.localReplay === 'ok') expect(row(h2, r2.id!).total).not.toBe(run.claim.total);
      else expect(row(h2, r2.id!).status).toBe('rejected');
      // The owner's honest run is unaffected by either copy.
      const owner = await submit(h, payload(run.log));
      expect(row(h, owner.id!)).toMatchObject({ status: 'verified', total: run.claim.total });
    });

    it('the honest run still verifies and re-binding it changes the replayed game', () => {
      const honest = replayRun(run.log.opts, run.log);
      expect(honest.ok && honest.state.victory.score?.total).toBe(run.claim.total);
      const forged = forgedCopy(run, thiefOf().id, null);
      expect(forged.localReplay === 'ok' ? forged.claim : forged.localReplay).not.toEqual(run.claim);
    });
  });
});
