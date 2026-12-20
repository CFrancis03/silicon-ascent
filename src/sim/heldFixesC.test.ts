// M28 chunk C (docs/specs/held-fixes.md §6 tests 9–11): score weights, Retire now and near miss, equity history,
// stock splits and the market mood chip.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { ALERTS, BALANCE, DIFFICULTY } from '../data/balance';
import { resolveEventInstance } from './events';
import { applyFinanceEffect } from './financeEffects';
import { applyAction, createGame, deserialize, makeContext, serialize, step } from './index';
import { marketMood } from './marketMood';
import { retireBlocked, victoryReach } from './retire';
import { calmCompanyValue, rawScore, scoreRun } from './score';
import { applySplits } from './systems/finance';
import { frontRunnerLead, trackVictory, victoryMetrics } from './systems/victory';
import { TEST_DATA } from './test-utils';
import type { Action, Balance, Difficulty, EventDef, GameData, GameState, PublicState, TickContext } from './types';
import { marketCapOf } from './valuation';

const S = BALANCE.victory.score;
const END = BALANCE.time.endTick;
const W = BALANCE.time.weeksPerYear;
const mult = (d: Difficulty): number => DIFFICULTY[d].scoreMult;

const PUB: PublicState = {
  ipoTick: 0,
  shares: 1e6,
  marketCap: 1e8,
  sentiment: 1,
  trendRevenue: 0,
  trendMargin: 0,
  expectedRevenue: 0,
  expectedNetIncome: 0,
  buybackThisQuarter: 0,
  splits: 0,
};

describe('C11 score', () => {
  const win = (yearsEarly: number, base: number) => rawScore({ won: true, outcome: S.outcomeBase.victory, speed: S.perYearEarly * yearsEarly, nearMiss: 0, base }, S);

  it('the worked examples match', () => {
    expect(win(17, 11_000).raw).toBe(34_500);
    expect(win(7, 11_000).raw).toBe(29_500);
    expect(win(0.5, 9_000).raw).toBe(24_250);
    expect(Math.round(win(7, 11_000).raw * mult('hard'))).toBe(47_200);
    // Hard timeout, S5-like: base 11,523, lead 0.85 → min(9,000, 1,500 + 1,275 + 5,761.5) = 8,536.5 (the spec rounds it to 8,537).
    const timeout = rawScore({ won: false, outcome: S.outcomeBase.timeout, speed: 0, nearMiss: S.nearMissPts * 0.85, base: 11_523 }, S);
    expect(timeout.raw).toBeCloseTo(8_536.5, 9);
    expect(timeout.capped).toBe(0);
    expect(timeout.weight).toBe(S.lossWeight);
    expect(Math.abs(Math.round(timeout.raw * mult('hard')) - 13_659)).toBeLessThanOrEqual(1);
    // A loss past the cap keeps exactly lossCap.
    const big = rawScore({ won: false, outcome: S.outcomeBase.timeout, speed: 0, nearMiss: S.nearMissPts, base: 40_000 }, S);
    expect(big.raw).toBe(S.lossCap);
    expect(big.capped).toBeCloseTo(S.outcomeBase.timeout + S.nearMissPts + S.lossWeight * 40_000 - S.lossCap, 9);
  });

  /** A finished-looking state: equity × valuation = wealth, plus tech and market terms. */
  function rich(valuation: number, purchased: number, led: number, peakProgress = 0): GameState {
    const s = createGame({ seed: 5, difficulty: 'hard' }, gameData, BALANCE);
    return {
      ...s,
      finance: { ...s.finance, founderEquity: 1, valuation },
      research: { ...s.research, purchasedCount: purchased },
      victory: { ...s.victory, stats: { ...s.victory.stats, segmentWeeksLed: led, peakLegacyShare: 1, peakProgress } },
    };
  }
  const ctxFor = (d: Difficulty) => ({ data: gameData, balance: BALANCE, diff: DIFFICULTY[d] });

  it('for every difficulty pair in the guarantees, the best loss scores below the worst victory', () => {
    const best = rich(1e16, 400, W * 500, 1);
    const worst = rich(0, 0, 0);
    const maxLoss = (d: Difficulty): number =>
      Math.max(...(['timeout', 'retired', 'sold', 'fired', 'bankruptcy'] as const).map((reason) => scoreRun(best, { kind: 'defeat', reason, tick: END - 1 }, ctxFor(d), 1e16).total));
    const minWin = (d: Difficulty): number => scoreRun(worst, { kind: 'victory', path: 'dominance', tick: END }, ctxFor(d), null).total;
    for (const d of ['story', 'normal', 'hard', 'brutal'] as const) {
      expect(maxLoss(d)).toBeLessThanOrEqual(S.lossCap * mult(d) + 1);
      expect(minWin(d)).toBeGreaterThanOrEqual(S.outcomeBase.victory * mult(d) - 1);
      expect(maxLoss(d)).toBeLessThan(minWin(d));
    }
    expect(maxLoss('hard')).toBeLessThan(minWin('normal'));
    expect(maxLoss('brutal')).toBeLessThan(minWin('hard'));
  });

  it('speed: a 2028 win scores 5,000 × m more than a 2038 win with the same base', () => {
    const st = rich(1e10, 100, W * 20);
    for (const d of ['normal', 'hard'] as const) {
      const at = (year: number) => scoreRun(st, { kind: 'victory', path: 'marketCap', tick: END - (2045 - year) * W }, ctxFor(d), null);
      expect(at(2028).total - at(2038).total).toBe(Math.round(5_000 * mult(d)));
    }
  });

  it('the breakdown adds up: subtotal = outcome + speed + nearMiss + weight × base − capped', () => {
    const st = rich(1e12, 150, W * 30, 0.6);
    for (const o of [{ kind: 'victory', path: 'legacy', tick: 3000 }, { kind: 'defeat', reason: 'timeout', tick: END - 1 }, { kind: 'defeat', reason: 'fired', tick: 2000 }] as const) {
      const sc = scoreRun(st, o, ctxFor('hard'), null);
      const base = sc.wealth + sc.tech + sc.market;
      expect(sc.base).toBeCloseTo(base, 9);
      expect(sc.outcome + sc.speed + (sc.nearMiss ?? 0) + (sc.weight ?? 1) * base - (sc.capped ?? 0)).toBeCloseTo(sc.subtotal, 9);
      expect(sc.total).toBe(Math.round(sc.subtotal * mult('hard')));
    }
    expect(scoreRun(st, { kind: 'defeat', reason: 'fired', tick: 2000 }, ctxFor('hard'), null).nearMiss).toBe(0);
    // M30 L2: the near miss starts at nearMissFrom of the best path's progress.
    expect(scoreRun(st, { kind: 'defeat', reason: 'timeout', tick: END - 1 }, ctxFor('hard'), null).nearMiss).toBeCloseTo(S.nearMissPts * ((0.6 - S.nearMissFrom) / (1 - S.nearMissFrom)), 9);
  });
});

// --- C12 --------------------------------------------------------------------------------------------------------

/** An era-6 company `weeksLeft` before the end, no holds, little value and no research. */
function late(weeksLeft: number, over: (s: GameState) => GameState = (s) => s): { s: GameState; ctx: TickContext } {
  const s0 = createGame({ seed: 8, difficulty: 'hard' }, gameData, BALANCE);
  const s: GameState = over({
    ...s0,
    tick: END - weeksLeft,
    world: { ...s0.world, era: 6 },
    company: { ...s0.company, rpRate: { hardware: 0, software: 0, networking: 0, data: 0, design: 0 } },
  });
  return { s, ctx: makeContext(s, gameData, BALANCE) };
}

describe('C12 near miss, reach and Retire now', () => {
  it('peakLead is the best front-runner lead and never falls', () => {
    const { s, ctx } = late(400);
    const m = victoryMetrics(s, ctx);
    const up = trackVictory(s, { ...m, activeMoonshotMetric: 0.4 }, ctx);
    expect(up.stats.peakLead).toBeCloseTo(0.4, 12);
    const down = trackVictory({ ...s, victory: up }, { ...m, activeMoonshotMetric: 0.1 }, ctx);
    expect(down.stats.peakLead).toBeCloseTo(0.4, 12);
    expect(frontRunnerLead(down, { ...m, activeMoonshotMetric: 0.1 }, BALANCE)).toBeCloseTo(0.1, 12);
  });

  it('peakLead is monotone over a played run', () => {
    let s = createGame({ seed: 12, difficulty: 'normal' }, gameData, BALANCE);
    const ctx = makeContext(s, gameData, BALANCE);
    let prev = 0;
    for (let k = 0; k < 300 && s.status === 'running'; k++) {
      s = step(s, s.events.pending ? [{ type: 'resolveEvent', choiceIndex: 0 }] : [], ctx);
      expect(s.victory.stats.peakLead).toBeGreaterThanOrEqual(prev);
      prev = s.victory.stats.peakLead;
    }
  });

  it('retire is rejected before era 6 and while any path can still finish', () => {
    const early = late(10, (s) => ({ ...s, world: { ...s.world, era: 5 } }));
    expect(retireBlocked(early.s, early.ctx)).toMatch(/era 6/);
    expect(applyAction(early.s, { type: 'retire' }, early.ctx).error).not.toBeNull();
    const open = late(200);
    expect(victoryReach(open.s, open.ctx).paths.dominance.open).toBe(true);
    expect(applyAction(open.s, { type: 'retire' }, open.ctx).error).toMatch(/can still finish/);
    // A Dominance hold of 100 weeks needs 4 more (2 at the fastest clock, M35): open with 10 left while the segments hold.
    const atBar = (s: GameState): GameState => {
      const segmentShares: GameState['market']['segmentShares'] = {};
      for (const id in s.market.segments) segmentShares[id] = { ...s.market.segmentShares[id], player: 0.9 };
      return { ...s, market: { ...s.market, segmentShares } };
    };
    const holding = late(10, (s) => ({ ...atBar(s), victory: { ...s.victory, dominanceWeeks: 100 } }));
    expect(victoryReach(holding.s, holding.ctx).paths.dominance.open).toBe(true);
    expect(applyAction(holding.s, { type: 'retire' }, holding.ctx).error).not.toBeNull();
    // Market Cap: value grown 20% a year must reach the threshold.
    // At the run's bar (threshold × Hard marketCapBarMult; M39 B/C moved it above 1).
    const valued = late(30, (s) => ({ ...s, finance: { ...s.finance, valuation: BALANCE.victory.marketCap.threshold * DIFFICULTY.hard.marketCapBarMult } }));
    expect(victoryReach(valued.s, valued.ctx).paths.marketCap.open).toBe(true);
  });

  it('accepted: the outcome is retired, scored at calm markets with the near miss', () => {
    const { s: s0, ctx } = late(10);
    const parts = { ...s0.finance.valuationParts, macro: 1.5, operating: 3e11, cash: 1e9, annualRevenue: 1e11, stakeValue: 0, debt: 0 };
    const s: GameState = {
      ...s0,
      finance: { ...s0.finance, founderEquity: 0.3, valuation: 9e11, valuationParts: parts, public: { ...PUB, sentiment: 2, marketCap: 9e11 }, stage: 'public' },
      // M30 L2: a best path progress of 75% is half way from nearMissFrom (0.5) to 100%.
      victory: { ...s0.victory, stats: { ...s0.victory.stats, peakProgress: 0.75 } },
    };
    expect(victoryReach(s, ctx).anyOpen).toBe(false);
    const r = applyAction(s, { type: 'retire' }, ctx);
    expect(r.error).toBeNull();
    expect(r.state.status).toBe('lost');
    expect(r.state.outcome).toEqual({ kind: 'defeat', reason: 'retired', tick: s.tick });
    const calm = marketCapOf({ ...parts, operating: 3e11 / 1.5 }, 1, true, BALANCE);
    expect(calmCompanyValue(s, BALANCE)).toBeCloseTo(calm, 0);
    const sc = r.state.victory.score;
    expect(sc?.founderWealth).toBeCloseTo(0.3 * calm, 0);
    expect(sc?.nearMiss).toBeCloseTo(S.nearMissPts * 0.5, 9);
    expect(sc?.outcome).toBe(S.outcomeBase.retired);
    const base = (sc?.wealth ?? 0) + (sc?.tech ?? 0) + (sc?.market ?? 0);
    expect(sc?.subtotal).toBeCloseTo(Math.min(S.lossCap, S.outcomeBase.retired + S.nearMissPts * 0.5 + S.lossWeight * base), 9);
    // A bust is not "calmed" upward: macro 0.7 and sentiment 0.6 are kept.
    const bust: GameState = { ...s, finance: { ...s.finance, valuationParts: { ...parts, macro: 0.7 }, public: { ...PUB, sentiment: 0.6 } } };
    expect(calmCompanyValue(bust, BALANCE)).toBeCloseTo(marketCapOf(parts, 0.6, true, BALANCE), 0);
  });
});

// --- C13 equity history --------------------------------------------------------------------------------------------

const lastRow = (s: GameState) => s.finance.equityLog.at(-1);

function chains(s: GameState, start: number): void {
  let running = start;
  for (const row of s.finance.equityLog) {
    expect(row.before).toBeCloseTo(running, 12);
    running = row.after;
  }
  expect(running).toBeCloseTo(s.finance.founderEquity, 12);
}

describe('C13 equity history', () => {
  const EASY: Balance = {
    ...BALANCE,
    economy: { ...BALANCE.economy, startCash: 1e10 },
    finance: {
      ...BALANCE.finance,
      ipo: { ...BALANCE.finance.ipo, minEra: 1, minRevenue: 0, minRep: 0, split: { at: 25, ratio: 10 } },
      rounds: { ...BALANCE.finance.rounds, seed: { ...BALANCE.finance.rounds.seed, minRep: 0 } },
    },
  };
  /** Rounds, an IPO at tick 200 and buybacks (the finance determinism script). */
  function script(s: GameState): Action[] {
    const f = s.finance;
    const out: Action[] = [];
    if (f.termSheet) out.push({ type: 'acceptTermSheet', amount: f.termSheet.maxRaise });
    else if (s.tick % 30 === 1) out.push({ type: 'requestTermSheet', roundId: f.stage === 'bootstrap' ? 'angel' : 'seed' });
    if (s.tick === 200) out.push({ type: 'ipo', floatFrac: 0.1 });
    if (f.public && s.tick % 13 === 3) out.push({ type: 'buyback', amount: 0.01 * f.public.marketCap });
    return out;
  }
  function run(balance: Balance, ticks: number): GameState {
    let s = createGame({ seed: 21, difficulty: 'hard' }, TEST_DATA, balance);
    const ctx = makeContext(s, TEST_DATA, balance);
    for (let k = 0; k < ticks && s.status === 'running'; k++) s = step(s, script(s), ctx);
    return s;
  }

  it('rounds, the IPO and buybacks each append one row; rows chain from the start to founderEquity', () => {
    const s = run(EASY, 400);
    const kinds = s.finance.equityLog.map((r) => r.kind);
    expect(kinds.filter((k) => k === 'round').length).toBe(s.finance.rounds.length);
    expect(kinds.filter((k) => k === 'ipo').length).toBe(1);
    expect(kinds.filter((k) => k === 'buyback').length).toBeGreaterThan(0);
    expect(s.finance.equityLog.filter((r) => r.kind === 'round').map((r) => r.ref)).toEqual(s.finance.rounds.map((r) => r.roundId));
    chains(s, BALANCE.finance.startingFounderEquity);
  });

  it('an event equity effect logs the event id; a stock deal logs the rival id; a no-op logs nothing', () => {
    const base = createGame({ seed: 3, difficulty: 'normal' }, gameData, BALANCE);
    const def = gameData.events[0] as EventDef;
    const data: GameData = { ...gameData, events: [...gameData.events, { ...def, id: 'm28_equity', title: 'Test', choices: [{ label: 'Sell', tooltip: 'Sell.', requires: [], effects: [{ kind: 'equity', delta: -0.05 }] }] }] };
    const pending: GameState = {
      ...base,
      events: {
        ...base.events,
        pending: { id: 'ev-1', eventId: 'm28_equity', params: { rivalId: null, employeeId: null, productId: null, amount: null }, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false },
      },
    };
    const ctx = makeContext(pending, data, BALANCE);
    const r = applyAction(pending, { type: 'resolveEvent', choiceIndex: 0 }, ctx);
    expect(r.error).toBeNull();
    expect(r.state.finance.equityLog.length).toBe(1);
    expect(lastRow(r.state)).toMatchObject({ kind: 'event', ref: 'm28_equity', tick: base.tick });
    chains(r.state, 1);
    // A direct effect outside an event has no ref; a zero change logs nothing.
    expect(lastRow(applyFinanceEffect(base, { kind: 'equity', delta: -0.1 }, ctx))?.ref).toBeNull();
    expect(applyFinanceEffect(base, { kind: 'equity', delta: 0 }, ctx).finance.equityLog).toEqual([]);
    expect(applyFinanceEffect(base, { kind: 'equity', delta: 0.5 }, ctx).finance.equityLog).toEqual([]); // clamped at 1: no change
  });

  it('two events resolving in one tick each log their own id; a later non-event equity change on that tick has no ref', () => {
    const base = createGame({ seed: 3, difficulty: 'normal' }, gameData, BALANCE);
    const def = gameData.events[0] as EventDef;
    const mk = (id: string, delta: number): EventDef => ({ ...def, id, title: id, choices: [{ label: 'Sell', tooltip: 'Sell.', requires: [], effects: [{ kind: 'equity', delta }] }] });
    const data: GameData = { ...gameData, events: [...gameData.events, mk('m28_eq_a', -0.05), mk('m28_eq_b', -0.03)] };
    const params = { rivalId: null, employeeId: null, productId: null, amount: null };
    const inst = (id: string, eventId: string) => ({ id, eventId, params, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false });
    const s0: GameState = { ...base, events: { ...base.events, pending: inst('ev-a', 'm28_eq_a'), queue: [inst('ev-b', 'm28_eq_b')] } };
    const ctx = makeContext(s0, data, BALANCE);
    const s1 = resolveEventInstance(s0, 'ev-b', 0, ctx, 'action').state;
    const s2 = resolveEventInstance(s1, 'ev-a', 0, ctx, 'action').state;
    expect(s2.tick).toBe(s0.tick);
    expect(s2.finance.equityLog.map((r) => r.ref)).toEqual(['m28_eq_b', 'm28_eq_a']);
    // The history's newest entry is this tick's m28_eq_a, but a direct (non-event) change is not attributed to it.
    expect(lastRow(applyFinanceEffect(s2, { kind: 'equity', delta: -0.01 }, ctx))?.ref).toBeNull();
    chains(s2, 1);
  });
});

// --- C14 splits ----------------------------------------------------------------------------------------------------

describe('C14 stock splits', () => {
  const ctx = { balance: BALANCE };
  const listed = (marketCap: number, splits = 0): GameState => {
    const s = createGame({ seed: 3, difficulty: 'normal' }, TEST_DATA, BALANCE);
    return { ...s, finance: { ...s.finance, stage: 'public', public: { ...PUB, marketCap, shares: 1e6, splits } } };
  };

  it('splits 10-for-1 at $1,000 with a log line, and never splits back', () => {
    const s = applySplits(listed(1.24e9), ctx);
    expect(s.finance.public?.splits).toBe(1);
    expect(s.log.at(-1)?.text).toBe('10-for-1 stock split: $1,240 → $124 a share.');
    expect(applySplits(listed(9.99e8), ctx).finance.public?.splits).toBe(0);
    expect(applySplits(listed(1.5e11), ctx).finance.public?.splits).toBe(3); // $150,000 → $150 in three splits
    const fallen = applySplits(listed(1e7, 2), ctx);
    expect(fallen.finance.public?.splits).toBe(2);
  });

  it('guards bad knobs: at ≤ 0 or ratio ≤ 1 never splits, and one close splits at most 12 times', () => {
    const withSplit = (at: number, ratio: number) => ({ balance: { ...BALANCE, finance: { ...BALANCE.finance, ipo: { ...BALANCE.finance.ipo, split: { at, ratio } } } } });
    for (const [at, ratio] of [[0, 10], [-5, 10], [1000, 1], [1000, 0.5], [Number.NaN, 10]] as const) {
      const s = listed(1.24e9);
      expect(applySplits(s, withSplit(at, ratio))).toBe(s);
    }
    // A tiny threshold (or an absurd market cap) ends after 12 splits instead of looping on.
    const capped = applySplits(listed(1.24e9), withSplit(1e-300, 2));
    expect(capped.finance.public?.splits).toBe(12);
    expect(applySplits(listed(Infinity, 3), ctx).finance.public?.splits).toBe(15);
  });

  it('a run at at = Infinity is identical except splits and the log', () => {
    const LOW: Balance = {
      ...BALANCE,
      economy: { ...BALANCE.economy, startCash: 1e10 },
      finance: { ...BALANCE.finance, ipo: { ...BALANCE.finance.ipo, minEra: 1, minRevenue: 0, minRep: 0, split: { at: 5, ratio: 2 } } },
    };
    const OFF: Balance = { ...LOW, finance: { ...LOW.finance, ipo: { ...LOW.finance.ipo, split: { at: Infinity, ratio: 2 } } } };
    const play = (b: Balance): GameState => {
      let s = createGame({ seed: 31, difficulty: 'normal' }, TEST_DATA, b);
      const c = makeContext(s, TEST_DATA, b);
      let prev = 0;
      for (let k = 0; k < 400 && s.status === 'running'; k++) {
        s = step(s, s.tick === 20 ? [{ type: 'ipo', floatFrac: 0.2 }] : [], c);
        const n = s.finance.public?.splits ?? 0;
        expect(n).toBeGreaterThanOrEqual(prev);
        prev = n;
      }
      return s;
    };
    const a = play(LOW);
    const b = play(OFF);
    expect(a.finance.public).not.toBeNull();
    expect(a.finance.public?.splits ?? 0).toBeGreaterThan(0);
    expect(b.finance.public?.splits).toBe(0);
    const strip = (s: GameState) => ({ ...s, log: [], replay: null, finance: { ...s.finance, public: s.finance.public ? { ...s.finance.public, splits: 0 } : null } });
    expect(strip(a)).toEqual(strip(b));
  });
});

// --- C15 mood --------------------------------------------------------------------------------------------------------

describe('C15 market mood chip', () => {
  const s0 = createGame({ seed: 3, difficulty: 'normal' }, gameData, BALANCE);
  const withMacro = (m: Partial<GameState['world']['macro']>): GameState => ({ ...s0, world: { ...s0.world, macro: { ...s0.world.macro, ...m } } });

  it('shows ×1.9 at the dot-com peak, with the episode and weeks left', () => {
    const v = marketMood(withMacro({ phase: 'bubble', episodeId: 'dotcom', valuation: 1.9, weeksLeft: 30 }));
    expect(v.shown).toBe(true);
    expect(v.tone).toBe('boom');
    expect(v.label).toBe('Boom ×1.9');
    expect(v.text).toBe('Boom: valuations ×1.9. Rounds, IPOs and acquisitions price higher');
    expect(v.episode).toMatch(/dot/i);
    expect(v.weeksLeft).toBe(30);
  });

  it('a bust reads ×0.55; calm markets inside showAt are hidden', () => {
    const bust = marketMood(withMacro({ phase: 'recession', episodeId: null, valuation: 0.55, weeksLeft: 40 }));
    expect(bust.text).toBe('Bust: valuations ×0.55. Rounds, IPOs and acquisitions price lower');
    expect(marketMood(withMacro({ phase: 'normal', valuation: 1 + ALERTS.mood.showAt / 2 })).shown).toBe(false);
    expect(marketMood(withMacro({ phase: 'normal', valuation: 1 + ALERTS.mood.showAt })).shown).toBe(true);
  });
});

// --- migration ------------------------------------------------------------------------------------------------------

describe('C migration', () => {
  it('a save without equityLog, peakLead or public.splits loads with the defaults', () => {
    const s0 = createGame({ seed: 3, difficulty: 'normal' }, gameData, BALANCE);
    const listed: GameState = { ...s0, finance: { ...s0.finance, stage: 'public', public: { ...PUB } } };
    const raw = JSON.parse(serialize(listed)) as { finance: Record<string, unknown> & { public: Record<string, unknown> }; victory: { stats: Record<string, unknown> } };
    delete raw.finance.equityLog;
    delete raw.finance.public.splits;
    delete raw.victory.stats.peakLead;
    const back = deserialize(JSON.stringify(raw));
    expect(back.finance.equityLog).toEqual([]);
    expect(back.finance.public?.splits).toBe(0);
    expect(back.victory.stats.peakLead).toBe(0);
  });
});
