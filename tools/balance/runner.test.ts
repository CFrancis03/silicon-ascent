import { describe, expect, it } from 'vitest';
import { BOTS } from './bots/registry';
import type { BotDef } from './bots/types';
import { buildJobs, fingerprint } from './harness';
import { runJobsInProcess } from './pool';
import { HeldMax, playGame } from './runner';
import type { RunJob, RunRecord } from './types';

const MAX_TICKS = 260;

function job(botId: string, runIndex = 0, maxTicks: number | null = MAX_TICKS): RunJob {
  return { botId, runIndex, baseSeed: 7, difficulty: 'hard', maxTicks };
}

function withoutWall(r: RunRecord): Omit<RunRecord, 'wallMs'> {
  const { wallMs: _wallMs, ...rest } = r;
  return rest;
}

describe('playGame', () => {
  it.each(BOTS.map((b) => b.id))('%s: is deterministic and only dispatches valid actions', (id) => {
    const a = playGame(job(id));
    const b = playGame(job(id));
    expect(withoutWall(a)).toEqual(withoutWall(b));
    expect(a.outcome).not.toBe('error');
    expect(a.actions.rejected).toBe(0);
    expect(a.endTick).toBeGreaterThan(0);
    expect(a.endTick).toBeLessThanOrEqual(MAX_TICKS);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a); // plain JSON (crosses worker boundaries)
  });

  it('different run indices play different games', () => {
    const a = playGame(job('random', 0));
    const b = playGame(job('random', 1));
    expect(a.seed).not.toBe(b.seed);
    expect(a.botSeed).not.toBe(b.botSeed);
  });

  it('records the end of the game, or marks a cut-off run unfinished', () => {
    // naive: a random bot may legitimately sell or fold within 5 weeks (it samples every action, incl. resolveEvent).
    const cut = playGame(job('naive', 0, 5));
    expect(cut).toMatchObject({ outcome: 'unfinished', reason: 'maxTicks', endTick: 5 });
    // probe-spam folds early on every seed (it ships rush-mode junk into every pool); the naive bot's fate is a
    // balance outcome, not a runner property.
    const full = playGame(job('probe-spam', 0, null));
    expect(full.outcome).toBe('lost');
    expect(full.reason).toBe('bankruptcy');
    expect(full.endTick).toBeLessThan(3495);
  });

  it('throws for an unknown bot id', () => {
    expect(() => playGame(job('nobody'))).toThrow(/Unknown bot/);
  });

  it('records a bot that throws mid-game as an error run instead of crashing the batch', () => {
    const crashing: BotDef = {
      id: 'crashy',
      name: 'Crashy',
      kind: 'baseline',
      status: 'ready',
      description: 'throws in week 3',
      create: () => ({
        id: 'crashy',
        name: 'Crashy',
        act: (state) => {
          if (state.tick === 3) throw new Error('boom');
          return [];
        },
      }),
    };
    const r = playGame(job('crashy'), (id) => (id === 'crashy' ? crashing : null));
    expect(r).toMatchObject({ outcome: 'error', reason: 'boom', endTick: 3 });
  });
});

describe('jobs', () => {
  it('orders jobs by bot then run and keeps that order in-process', () => {
    const bots = BOTS.filter((b) => b.id === 'random' || b.id === 'naive');
    const jobs = buildJobs({ runs: 3, seed: 7, difficulty: 'hard', maxTicks: 40 }, bots);
    expect(jobs.map((j) => `${j.botId}:${j.runIndex}`)).toEqual(['random:0', 'random:1', 'random:2', 'naive:0', 'naive:1', 'naive:2']);
    const records = runJobsInProcess(jobs);
    expect(records.map((r) => `${r.bot}:${r.run}`)).toEqual(jobs.map((j) => `${j.botId}:${j.runIndex}`));
    const again = runJobsInProcess(jobs);
    expect(fingerprint(again)).toBe(fingerprint(records));
    expect(fingerprint(records.map((r) => ({ ...r, wallMs: r.wallMs + 1000 })))).toBe(fingerprint(records));
    expect(fingerprint(records.map((r, i) => (i === 0 ? { ...r, endTick: r.endTick + 1 } : r)))).not.toBe(fingerprint(records));
  });
});

describe('HeldMax (marketCapHeld13, M27 §2 pass 0)', () => {
  const held = (hold: number, xs: (number | null)[]): number | null => {
    const h = new HeldMax(hold);
    for (const x of xs) h.push(x);
    return h.value;
  };
  it('is the best window minimum over runs of eligible weeks; an ineligible week breaks the run', () => {
    expect(held(3, [1, 2])).toBeNull();
    expect(held(3, [5, 9, 7])).toBe(5);
    expect(held(3, [5, 9, 7, 8, 1])).toBe(7);
    expect(held(3, [9, 9, null, 9, 1, 8])).toBe(1);
    expect(held(3, [9, 9, null, 9, 9])).toBeNull();
    expect(held(2, [4, 6, 6, 2, 10, 10])).toBe(10);
  });
});
