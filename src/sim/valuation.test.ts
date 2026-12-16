// Company value growth term (docs/specs/finance.md §3 7d; M25 F11 in reports/playtest-m24.md): year-on-year growth
// phases in as quarter closes build up, and its base moves week by week, so the value never snaps ×2.5 in a week.
import { describe, expect, it } from 'vitest';
import { botById } from '../../tools/balance/bots/registry';
import { BALANCE } from '../data/balance';
import { gameData } from '../data';
import { applyAction } from './actions';
import { makeContext } from './context';
import { createGame } from './create';
import { createRng, seedRngState } from './rng';
import { step } from './tick';
import type { GameState } from './types';
import { quarterFracOf, valuationOf } from './valuation';
import type { ValuationInput } from './valuation';

const B = BALANCE.finance;
const Q = BALANCE.time.weeksPerQuarter;
const K = B.revQKept;

const input = (over: Partial<ValuationInput> = {}): ValuationInput => ({
  revenueEma: 100_000,
  revQ: [],
  quarterFrac: 0,
  investorRep: 50,
  netMargin: 0,
  cash: 0,
  debt: 0,
  techs: 0,
  liveProducts: 0,
  ...over,
});
const parts = (over: Partial<ValuationInput> = {}) => valuationOf(input(over), 1, 1, BALANCE);

/** The revQ / quarterFrac a company has `week` weeks into its life, given the revenueEma at every past week. */
function historyAt(emaByWeek: (w: number) => number, week: number): Pick<ValuationInput, 'revQ' | 'quarterFrac' | 'revenueEma'> {
  const revQ: number[] = [];
  for (let t = 0; t <= week; t++) if ((t + 1) % Q === 0) revQ.push(emaByWeek(t));
  return { revQ: revQ.slice(-K), quarterFrac: quarterFracOf(week, BALANCE), revenueEma: emaByWeek(week) };
}

describe('valuation growth term (M25 F11)', () => {
  it('with a full year of closes at the start of a quarter it is the old YoY formula', () => {
    const p = parts({ revQ: [50_000, 60_000, 70_000, 80_000, 90_000] });
    expect(p.growth).toBeCloseTo(1, 9);
    expect(p.growthPhase).toBe(1);
    expect(p.growthAdj).toBeCloseTo(1 + B.growthWeight, 9);
    // Hyper-growth from a near-zero year-ago quarter is still capped at growthAdjMax at full weight.
    expect(parts({ revQ: [1, 2, 3, 4, 5] }).growthAdj).toBe(B.growthAdjMax);
    expect(parts({ revQ: [400_000, 1, 1, 1, 1] }).growthAdj).toBe(B.growthAdjMin);
  });

  it('no weight before growthPhaseInQuarters of history are missing, full weight with a full year, linear between', () => {
    const start = K - 1 - B.growthPhaseInQuarters; // quarters of history at which the phase-in starts
    expect(parts({ revQ: [] }).growthPhase).toBe(0);
    expect(parts({ revQ: [] }).growthAdj).toBe(1);
    expect(parts({ revQ: [1] }).growthPhase).toBe(0);
    expect(parts({ revQ: [1] }).growth).toBe(0); // reported only while it counts
    const at = (n: number, qf: number) => parts({ revQ: Array.from({ length: n }, () => 1), quarterFrac: qf });
    expect(at(start + 1, 0).growthPhase).toBe(0);
    expect(at(start + 1, 0.5).growthPhase).toBeCloseTo(0.5 / B.growthPhaseInQuarters, 9);
    expect(at(K - 1, 0.5).growthPhase).toBeCloseTo((B.growthPhaseInQuarters - 0.5) / B.growthPhaseInQuarters, 9);
    expect(at(K, 0).growthPhase).toBe(1);
    expect(at(K, 0.9).growthPhase).toBe(1);
    // growthAdj = 1 + phase × (full adj − 1): halfway in, half the premium.
    const half = at(start + 1, B.growthPhaseInQuarters / 2);
    expect(half.growthAdj).toBeCloseTo(1 + 0.5 * (B.growthAdjMax - 1), 9);
  });

  it('the year-ago base moves week by week across a quarter close (no step when the oldest close drops)', () => {
    const before = parts({ revQ: [40_000, 44_000, 48_000, 52_000, 56_000], quarterFrac: (Q - 1) / Q, revenueEma: 60_000 });
    const after = parts({ revQ: [44_000, 48_000, 52_000, 56_000, 60_000], quarterFrac: 0, revenueEma: 60_000 });
    expect(before.growth).toBeCloseTo(60_000 / (40_000 + ((Q - 1) / Q) * 4_000) - 1, 9);
    expect(after.growth).toBeCloseTo(60_000 / 44_000 - 1, 9);
    // One week's slide of the base (1/13 of 40k → 44k), against 0.8 × (60/40 − 60/44) ≈ 0.11 when the base jumped.
    expect(Math.abs(after.growthAdj - before.growthAdj)).toBeLessThan(0.01);
  });

  it('quarterFracOf: 0 on a close tick (after the push), (Q − 1) / Q the week before', () => {
    expect(quarterFracOf(Q - 1, BALANCE)).toBe(0);
    expect(quarterFracOf(Q - 2, BALANCE)).toBeCloseTo((Q - 1) / Q, 12);
    expect(quarterFracOf(Q, BALANCE)).toBeCloseTo(1 / Q, 12);
  });

  // The play-test case: no revenue for a quarter, then a launch. The old formula held growthAdj at 1 for 5 closes
  // and then jumped to 2.5 (×2.5 in a week). Now the premium phases in over growthPhaseInQuarters quarters.
  const RAMP = (B.growthAdjMax - 1) / (B.growthPhaseInQuarters * Q);

  it(`a launch after a dead first quarter: while the premium phases in it rises by ≤ ${RAMP.toFixed(3)} a week, and reaches the cap`, () => {
    const ema = (w: number) => (w < Q ? 0 : Math.min(5_000, 100 * (w - Q)));
    let prev = 1;
    let maxRampStep = 0;
    let reached = 0;
    for (let w = 0; w < 6 * 52; w++) {
      const p = parts(historyAt(ema, w));
      if (p.growthPhase < 1 || prev < B.growthAdjMax) maxRampStep = Math.max(maxRampStep, p.growthAdj - prev);
      if (p.growthAdj === B.growthAdjMax && reached === 0) reached = w;
      prev = p.growthAdj;
    }
    expect(maxRampStep).toBeLessThanOrEqual(RAMP + 1e-12);
    expect(reached).toBeGreaterThanOrEqual((K - 1) * Q); // a full year of closes, as before; just not in one week
  });
});

/** Plays `botId` on a garage Normal game the way tools/balance/debug-run.ts does; calls `each` after every week. */
function playBot(botId: string, seed: number, ticks: number, each: (s: GameState) => void): GameState {
  const def = botById(botId);
  if (!def) throw new Error(`unknown bot ${botId}`);
  const bot = def.create();
  let s = createGame({ seed, difficulty: 'normal' }, gameData);
  const ctx = makeContext(s, gameData);
  const rng = createRng(seedRngState(seed * 7 + 1));
  while (s.status === 'running' && s.tick < ticks) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
    }
    s = step(s, [], ctx);
    each(s);
  }
  return s;
}

/** The pre-M25 growth term: 1 until revQ holds revQKept closes, then the full YoY premium (for comparison). */
function oldGrowthAdj(revenueEma: number, revQ: readonly number[]): number {
  const first = revQ[0];
  if (revQ.length < K || first === undefined) return 1;
  return Math.min(B.growthAdjMax, Math.max(B.growthAdjMin, 1 + B.growthWeight * (revenueEma / Math.max(1, first) - 1)));
}

describe('valuation growth term on the play-test seed (M25 F11)', () => {
  // Seed 2424 is play-test session S1. The old formula jumped growthAdj 1 → 2.5 at tick 65 for every bot here,
  // for the player and for the rivals founded at the start. Stated bound on |Δ growthAdj| per week: 0.25, i.e. the
  // growth term moves the value by at most about ×1.15 in a week (from 1.5 at 2.5 → 2.25), against ×2.5 before.
  // What remains is genuine: the phase-in ramp ((growthAdjMax − 1) / (growthPhaseInQuarters × 13) ≈ 0.058) and
  // YoY growth falling quickly while the year-ago base slides through a quarter in which revenue doubled.
  const BOUND = 0.25;
  const OLD_JUMP = 1;

  for (const botId of ['hardware', 'platform', 'saas']) {
    it(`${botId}: the player's and every rival's growthAdj move by ≤ ${BOUND} a week through the first 4 years`, () => {
      let prev: number | null = null;
      let prevOld = 1;
      let maxStep = 0;
      let maxOldStep = 0;
      let maxAdj = 1;
      const rivalPrev = new Map<string, number>();
      let rivalMax = 0;
      const end = playBot(botId, 2424, 4 * 52, (s) => {
        const ga = s.finance.valuationParts.growthAdj;
        if (prev !== null) maxStep = Math.max(maxStep, Math.abs(ga - prev));
        prev = ga;
        maxAdj = Math.max(maxAdj, ga);
        const old = oldGrowthAdj(s.finance.revenueEma, s.finance.revQ);
        maxOldStep = Math.max(maxOldStep, Math.abs(old - prevOld));
        prevOld = old;
        // Rivals store only the value: recompute their growth term from the same inputs valuationOf gets.
        // (The rivals step ran at tick s.tick − 1.)
        for (const r of s.rivals) {
          // An exited rival keeps a frozen revQ and is never valued again (rivals.ts), so it has no growth term to
          // track (M28 chunk D round 2: Normal demand 0.9 makes a seed-2424 rival exit inside the four years).
          if (r.status !== 'active') continue;
          const g = valuationOf(input({ revenueEma: r.revenueEma, revQ: r.revQ, quarterFrac: quarterFracOf(s.tick - 1, BALANCE) }), 1, 1, BALANCE).growthAdj;
          const p = rivalPrev.get(r.id);
          if (p !== undefined) rivalMax = Math.max(rivalMax, Math.abs(g - p));
          rivalPrev.set(r.id, g);
        }
      });
      expect(end.finance.revQ.length).toBe(K);
      expect(maxAdj).toBeGreaterThan(1.2); // the player did grow, and the premium did phase in
      expect(maxOldStep).toBeGreaterThan(OLD_JUMP); // the bug this guards against, on the same path
      expect(maxStep).toBeLessThanOrEqual(BOUND);
      expect(rivalMax).toBeLessThanOrEqual(BOUND);
    }, 60_000);
  }
});
