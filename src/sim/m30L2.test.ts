// M30 part A L2 (docs/specs/design-m30-a.md §1): the near miss measures the best victory path's progress, from 50% of
// the way. Fails on the M29 rules (the near miss read only holds and active moonshots).
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame, makeContext } from './index';
import { scoreRun } from './score';
import { trackVictory, victoryMetrics } from './systems/victory';
import type { GameState, TickContext } from './types';

const S = BALANCE.victory.score;
const END = BALANCE.time.endTick;

function lateGame(era: number, over: (s: GameState) => GameState = (s) => s): { s: GameState; ctx: TickContext } {
  const s0 = createGame({ seed: 8, difficulty: 'hard' });
  const s = over({ ...s0, tick: END - 300, world: { ...s0.world, era } });
  return { s, ctx: makeContext(s) };
}

// --- L2 ----------------------------------------------------------------------------------------------------------

describe('L2 near miss: the best path progress, from 50% of the way', () => {
  it('a Dominance bar at 64% with no hold scores a near miss (M29: 0, no hold)', () => {
    const { s, ctx } = lateGame(6);
    const m = { ...victoryMetrics(s, ctx), dominanceMetric: 0.8 };
    const v = trackVictory(s, m, ctx);
    expect(v.dominanceWeeks).toBe(0);
    // Panel bar: 0.8 × 0.8 + 0.2 × 0 = 0.64.
    expect(v.stats.peakProgress).toBeCloseTo(0.64, 9);
    const done: GameState = { ...s, victory: v };
    const sc = scoreRun(done, { kind: 'defeat', reason: 'timeout', tick: END }, ctx, null);
    const from = S.nearMissFrom;
    expect(sc.nearMiss).toBeCloseTo(S.nearMissPts * ((0.64 - from) / (1 - from)), 6);
    expect(sc.nearMiss).toBeGreaterThan(0);
  });

  it('is 0 at or below nearMissFrom, the maximum at 100%, and never falls', () => {
    const { s, ctx } = lateGame(6);
    const at = (p: number): number =>
      scoreRun({ ...s, victory: { ...s.victory, stats: { ...s.victory.stats, peakProgress: p } } }, { kind: 'defeat', reason: 'retired', tick: END - 1 }, ctx, null).nearMiss ?? 0;
    expect(at(S.nearMissFrom)).toBe(0);
    expect(at(0.3)).toBe(0);
    expect(at(1)).toBeCloseTo(S.nearMissPts, 9);
    const m = victoryMetrics(s, ctx);
    const up = trackVictory(s, { ...m, dominanceMetric: 0.9 }, ctx);
    const down = trackVictory({ ...s, victory: up }, { ...m, dominanceMetric: 0.1 }, ctx);
    expect(down.stats.peakProgress).toBeCloseTo(up.stats.peakProgress, 12);
  });

  it('counts a path only from its minEra, and a victory moonshot by its research fraction', () => {
    const early = lateGame(BALANCE.victory.dominance.minEra - 1);
    const m = { ...victoryMetrics(early.s, early.ctx), dominanceMetric: 1 };
    expect(trackVictory(early.s, m, early.ctx).stats.peakProgress).toBe(0);
    const { s, ctx } = lateGame(6);
    const shot = trackVictory(s, { ...victoryMetrics(s, ctx), moonshotMetric: 0.95 }, ctx);
    expect(shot.stats.peakProgress).toBeCloseTo(0.95, 12);
  });
});

