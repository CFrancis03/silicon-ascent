// M37 hooks (docs/specs/hooks-m37.md §9 cases 1–7): the goal bar (candidates, pace, pick) and the year report.
import { describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { gameData } from '../data';
import { makeContext } from './context';
import { createGame } from './create';
import {
  goalCandidates,
  gradeYear,
  letterOf,
  nextGoal,
  paceEta,
  pickGoal,
  rankGoals,
  rankOf,
  windowShares,
  yearFigures,
  yearReport,
} from './hooks';
import type { GoalCandidate, GoalSamples, NextGoal } from './hooks';
import { emptyMarketHistory, recordMarketHistory } from './marketHistory';
import { PLAYER_ID } from './products';
import { legacyMetric, pathMetrics, progressFrom, victoryMetrics } from './systems/victory';
import type { VictoryMetrics } from './systems/victory';
import { deepFreeze, makeProduct } from './test-utils';
import { step } from './tick';
import type { Balance, DeepReadonly, GameState, QuarterRecord, VictoryPath, VictoryState } from './types';

const K = ALERTS.hooks.goal;
const Y = ALERTS.hooks.year;
const words = (s: string): number => s.trim().split(/\s+/).length;
const base = (opts: { seed?: number; scenarioId?: string } = {}): GameState =>
  createGame({ seed: opts.seed ?? 7, difficulty: 'normal', ...(opts.scenarioId ? { scenarioId: opts.scenarioId } : {}) });
const ctxOf = (s: GameState) => makeContext(s);

function cand(over: Partial<GoalCandidate> & { key: string }): GoalCandidate {
  return {
    source: 'victory',
    label: over.key,
    meter: 0.5,
    paced: 0.5,
    holdLeft: 0,
    exactEta: null,
    stalled: false,
    path: null,
    eraWindow: null,
    screen: 'dashboard',
    focus: null,
    ...over,
  };
}
const goal = (over: Partial<NextGoal> & { key: string; eta: NextGoal['eta'] }): NextGoal => ({ ...cand(over), eta: over.eta });

function play(s: GameState, weeks: number): GameState {
  const ctx = ctxOf(s);
  let g = s;
  for (let i = 0; i < weeks && g.status === 'running'; i++) g = step(g, [], ctx);
  return g;
}

// --- pathMetrics (§2.1, §9.1) ------------------------------------------------------------------------------------

/** progressFrom exactly as it was before the M37 extract (the reference the extract must reproduce). */
function progressBefore(v: Readonly<VictoryState>, m: VictoryMetrics, balance: DeepReadonly<Balance>): Record<VictoryPath, number> {
  const progressOf = (metric: number, weeks: number, hold: number, w: number): number => {
    const mm = Math.min(1, Math.max(0, metric));
    const h = hold > 0 ? Math.min(1, Math.max(0, weeks / hold)) : 0;
    return w * mm + (1 - w) * h;
  };
  const V = balance.victory;
  const w = V.progressMetricWeight;
  const b = m.bars;
  const capMetric = (m.valuation / b.marketCapThreshold) * (V.marketCap.requirePublic && !m.isPublic ? V.marketCap.privateProgressMult : 1);
  return {
    marketCap: progressOf(capMetric, v.marketCapWeeks, V.marketCap.holdWeeks, w),
    dominance: progressOf(m.dominanceMetric, v.dominanceWeeks, b.dominanceHold, w),
    moonshot: progressOf(m.moonshotMetric, 0, 0, w),
    legacy: progressOf(legacyMetric(m.legacyShare, v.ecosystemEma, balance, m.legacyBars, v.deviceShareEma), v.legacyWeeks, b.legacyHold, w),
  };
}

describe('pathMetrics extract', () => {
  it('progressFrom gives identical numbers to the pre-extract formula, and pathMetrics is its clamped metric part', () => {
    const scenarios = ['garage-1978', 'web-1995', 'pocket-2007', 'cloud-2016', 'frontier-2026'];
    let checked = 0;
    for (const scenarioId of scenarios) {
      let s = base({ seed: 3, scenarioId });
      for (let i = 0; i < 4; i++) {
        const ctx = ctxOf(s);
        const m = victoryMetrics(s, ctx);
        const now = progressFrom(s.victory, m, ctx.balance);
        expect(now).toEqual(progressBefore(s.victory, m, ctx.balance));
        const pm = pathMetrics(s.victory, m, ctx.balance);
        for (const p of Object.keys(pm) as VictoryPath[]) {
          expect(pm[p]).toBeGreaterThanOrEqual(0);
          expect(pm[p]).toBeLessThanOrEqual(1);
        }
        // Synthetic extremes: over-the-bar and negative metrics clamp the same way in both.
        const hot: VictoryMetrics = { ...m, valuation: m.valuation * 1e6 + 1, dominanceMetric: 3, moonshotMetric: -2, legacyShare: 5 };
        const v2 = { ...s.victory, marketCapWeeks: 40, dominanceWeeks: 12.5, legacyWeeks: 7 };
        expect(progressFrom(v2, hot, ctx.balance)).toEqual(progressBefore(v2, hot, ctx.balance));
        const hp = pathMetrics(v2, hot, ctx.balance);
        expect([hp.dominance, hp.moonshot]).toEqual([1, 0]);
        expect(hp.marketCap).toBeLessThanOrEqual(1);
        checked += 1;
        s = play(s, 20);
      }
    }
    expect(checked).toBe(20);
  });
});

// --- goal candidates (§2.1, §9.2) ------------------------------------------------------------------------------

describe('goal candidates', () => {
  it('garage overrides: week 30 with hire latched returns garage:research; with all six latched it does not return garage', () => {
    const s = { ...base(), tick: 30 };
    const g = nextGoal(s, ctxOf(s), {}, ['hire']);
    expect(g?.key).toBe('garage:research');
    expect(g?.source).toBe('garage');
    expect(g?.screen).toBe('tech');
    const all = nextGoal(s, ctxOf(s), {}, ['hire', 'research', 'ship', 'sell', 'break-even', 'fund']);
    expect(all === null || all.source !== 'garage').toBe(true);
    expect(goalCandidates(s, ctxOf(s), ['hire', 'research', 'ship', 'sell', 'break-even', 'fund']).some((c) => c.source === 'garage')).toBe(false);
  });

  it('garage meter: done / 6, and sell meters revenue against sellWeekly', () => {
    const s = { ...base(), tick: 30 };
    const [c] = goalCandidates(s, ctxOf(s), ['hire', 'research']);
    expect(c?.key).toBe('garage:ship');
    expect(c?.meter).toBeCloseTo(2 / 6, 10);
    const sell = { ...s, company: { ...s.company, revenueLastWeek: ALERTS.checklist.sellWeekly / 4 } };
    const [d] = goalCandidates(sell, ctxOf(sell), ['hire', 'research', 'ship']);
    expect(d?.key).toBe('garage:sell');
    expect(d?.meter).toBeCloseTo(0.25, 10);
    expect(d?.paced).toBeCloseTo(0.25, 10);
  });

  it('a non-garage scenario never returns a garage goal', () => {
    for (const scenarioId of ['beige-box-1986', 'web-1995', 'cloud-2016']) {
      const s = play(base({ scenarioId }), 3);
      expect(goalCandidates(s, ctxOf(s)).some((c) => c.source === 'garage')).toBe(false);
    }
  });

  it('milestones: only this era\'s open ones are candidates (met, claimed, skipped never)', () => {
    const s0 = play(base({ scenarioId: 'web-1995' }), 2);
    const era = s0.world.era;
    const M = BALANCE.victory.milestones;
    expect(era).toBeGreaterThanOrEqual(M.fromEra);
    expect(era).toBeLessThanOrEqual(M.toEra);
    const keys = goalCandidates(s0, ctxOf(s0)).map((c) => c.key);
    const i = era - M.fromEra;
    for (const p of BALANCE.victory.order) {
      const open = s0.victory.milestones.status[p][i] === 'open' && M.targets[p][i] !== null;
      expect(keys.includes(`milestone:${p}:${String(era)}`), p).toBe(open);
    }
    for (const st of ['met', 'claimed'] as const) {
      const status = { ...s0.victory.milestones.status, dominance: s0.victory.milestones.status.dominance.map((x, j) => (j === i ? st : x)) };
      const s = { ...s0, victory: { ...s0.victory, milestones: { ...s0.victory.milestones, status } } };
      expect(goalCandidates(s, ctxOf(s)).some((c) => c.key === `milestone:dominance:${String(era)}`)).toBe(false);
    }
  });

  it('a reached milestone carries its hold clock as the exact eta', () => {
    const s0 = play(base({ scenarioId: 'web-1995' }), 2);
    const era = s0.world.era;
    const i = era - BALANCE.victory.milestones.fromEra;
    const target = BALANCE.victory.milestones.targets.dominance[i] as number;
    const ms = s0.victory.milestones;
    const s = { ...s0, victory: { ...s0.victory, milestones: { ...ms, metric: { ...ms.metric, dominance: target }, weeks: { ...ms.weeks, dominance: 5 } } } };
    const c = goalCandidates(s, ctxOf(s)).find((x) => x.key === `milestone:dominance:${String(era)}`);
    expect(c?.meter).toBe(1);
    expect(c?.exactEta).toBe(BALANCE.victory.milestones.holdWeeks - 5);
    expect(c?.label).toMatch(/^Hold Era \d+ Dominance milestone: 5 of 13 weeks$/);
  });

  it('dominance with credit and a rate ≤ 0 is stalled; with rate > 0 its eta is ceil((hold − credit) / rate)', () => {
    const s0 = play(base({ scenarioId: 'cloud-2016' }), 2);
    const s = { ...s0, victory: { ...s0.victory, dominanceWeeks: 20 } };
    const c = goalCandidates(s, ctxOf(s)).find((x) => x.key === 'victory:dominance');
    expect(c?.label).toBe('Hold Dominance: 20 of 104 weeks');
    if (c) {
      // No share in any segment: the clock drains.
      expect(c.stalled).toBe(true);
      expect(paceEta(c, {}, s.tick, 1000)).toBe('stalled');
    }
    const running = cand({ key: 'victory:dominance', exactEta: Math.ceil((156 - 20) / 1.5), holdLeft: 0 });
    expect(paceEta(running, {}, 100, 1000)).toBe(91);
  });

  it('every label stays within maxLabelWords across scenarios and weeks', () => {
    for (const scenarioId of ['garage-1978', 'beige-box-1986', 'web-1995', 'crash-2001', 'pocket-2007', 'cloud-2016', 'frontier-2026']) {
      let s = base({ scenarioId });
      for (let w = 0; w < 3; w++) {
        for (const c of goalCandidates(s, ctxOf(s))) expect(words(c.label), c.label).toBeLessThanOrEqual(K.maxLabelWords);
        s = play(s, 30);
      }
    }
  });
});

// --- pace (§2.2, §9.3) -----------------------------------------------------------------------------------------

describe('pace estimate', () => {
  const t = 200;
  const left = 1000;
  const S = (pts: [number, number][]): GoalSamples => ({ k: pts.map(([tick, v]) => ({ tick, v })) });

  it('0.40 at t−10 and 0.50 now, hold 13: eta = ceil(0.5 / 0.01) + 13 = 63', () => {
    const c = cand({ key: 'k', paced: 0.5, holdLeft: 13 });
    expect(paceEta(c, S([[t - 10, 0.4], [t - 5, 0.45], [t, 0.5]]), t, left)).toBe(63);
  });

  it('uses the oldest sample within paceWeeks', () => {
    const c = cand({ key: 'k', paced: 0.5 });
    // t−20 is outside the 13-week window; t−10 is the oldest inside.
    expect(paceEta(c, S([[t - 20, 0], [t - 10, 0.4], [t, 0.5]]), t, left)).toBe(50);
  });

  it('under minPaceWeeks of samples: null', () => {
    const c = cand({ key: 'k', paced: 0.5 });
    expect(paceEta(c, S([[t - 3, 0.4], [t, 0.5]]), t, left)).toBeNull();
    expect(paceEta(c, {}, t, left)).toBeNull();
  });

  it('a falling or flat value: stalled', () => {
    expect(paceEta(cand({ key: 'k', paced: 0.3 }), S([[t - 10, 0.4]]), t, left)).toBe('stalled');
    expect(paceEta(cand({ key: 'k', paced: 0.4 }), S([[t - 10, 0.4]]), t, left)).toBe('stalled');
  });

  it('eta past the weeks left: too-slow (also for an exact clock)', () => {
    const c = cand({ key: 'k', paced: 0.5 });
    expect(paceEta(c, S([[t - 10, 0.49]]), t, 100)).toBe('too-slow');
    expect(paceEta(cand({ key: 'k', exactEta: 30 }), {}, t, 20)).toBe('too-slow');
  });

  it('an exact clock wins over the pace', () => {
    expect(paceEta(cand({ key: 'k', exactEta: 7, paced: 0.1 }), S([[t - 10, 0.0]]), t, left)).toBe(7);
  });

  it('era: eta clamped to [weeksToEarliest, weeksToLatest]; stalled tech still arrives by the window end', () => {
    const era = (paced: number): GoalCandidate => cand({ key: 'k', source: 'era', paced, eraWindow: { earliest: 40, latest: 300 } });
    expect(paceEta(era(0.9), S([[t - 10, 0.8]]), t, left)).toBe(40); // pace says 10 weeks, window opens in 40
    expect(paceEta(era(0.1), S([[t - 10, 0.09]]), t, left)).toBe(300); // pace says 900 weeks
    expect(paceEta(era(0.5), S([[t - 10, 0.4]]), t, left)).toBe(50);
    expect(paceEta(era(0.5), S([[t - 10, 0.6]]), t, left)).toBe(300);
    expect(paceEta(era(0.5), {}, t, left)).toBeNull();
  });
});

// --- pick order (§2.3, §9.4) -----------------------------------------------------------------------------------

describe('picking the one goal', () => {
  const ms = goal({ key: 'milestone:dominance:3', source: 'milestone', path: 'dominance', eta: 20 });
  const vic = goal({ key: 'victory:marketCap', source: 'victory', path: 'marketCap', eta: 15 });

  it('era eta 10 inside the horizon wins; era eta 60 drops and victory wins', () => {
    expect(pickGoal([ms, vic, goal({ key: 'era:4', source: 'era', eta: 10 })])?.key).toBe('era:4');
    expect(pickGoal([ms, vic, goal({ key: 'era:4', source: 'era', eta: 60 })])?.key).toBe('victory:marketCap');
  });

  it('equal etas go to the milestone first, then victory, then by BALANCE.victory.order', () => {
    expect(pickGoal([{ ...vic, eta: 20 }, ms])?.key).toBe('milestone:dominance:3');
    const a = goal({ key: 'victory:legacy', path: 'legacy', eta: 9 });
    const b = goal({ key: 'victory:marketCap', path: 'marketCap', eta: 9 });
    expect(pickGoal([a, b])?.key).toBe('victory:marketCap'); // marketCap comes before legacy in victory.order
  });

  it('numeric before unknown, stalled and too-slow; inside a group the fuller meter first', () => {
    const r = rankGoals([
      goal({ key: 'slow', eta: 'too-slow', meter: 0.9 }),
      goal({ key: 'stall', eta: 'stalled', meter: 0.9 }),
      goal({ key: 'nul-lo', eta: null, meter: 0.2 }),
      goal({ key: 'nul-hi', eta: null, meter: 0.6 }),
      goal({ key: 'num', eta: 400, meter: 0.1 }),
    ]);
    expect(r.map((x) => x.key)).toEqual(['num', 'nul-hi', 'nul-lo', 'stall', 'slow']);
  });

  it('drops goals with nothing in motion; keeps an era goal when it is the only one left; null when none', () => {
    expect(pickGoal([goal({ key: 'x', meter: 0, eta: null })])).toBeNull();
    expect(pickGoal([goal({ key: 'x', meter: 0, eta: 5, exactEta: 5 })])?.key).toBe('x');
    expect(pickGoal([goal({ key: 'x', meter: 0, eta: null }), goal({ key: 'era:6', source: 'era', eta: 500 })])?.key).toBe('era:6');
    expect(pickGoal([])).toBeNull();
  });

  it('a garage goal is always returned', () => {
    expect(pickGoal([vic, goal({ key: 'garage:hire', source: 'garage', meter: 0, eta: null })])?.key).toBe('garage:hire');
  });
});

// --- year report (§3, §9.5–9.7) --------------------------------------------------------------------------------

const H = BALANCE.history.market;

interface Week {
  size: Record<string, number>;
  shares: Record<string, Record<string, number>>;
}

/** A state at `tick` whose market history has one sample per week 0..tick−1 from `week(t)`. */
function withHistory(s0: GameState, tick: number, week: (t: number) => Week): GameState {
  let s: GameState = { ...s0, history: { ...s0.history, market: emptyMarketHistory() } };
  for (let t = 0; t < tick; t++) {
    const w = week(t);
    const segments: Record<string, { size: number }> = {};
    for (const id in w.size) segments[id] = { size: w.size[id] as number };
    const market = { ...s.market, segments, segmentShares: w.shares, playerSegmentRevenue: {} } as unknown as GameState['market'];
    s = { ...s, tick: t, market };
    s = { ...s, history: { ...s.history, market: recordMarketHistory(s, H) } };
  }
  return { ...s, tick, market: s0.market };
}

function quarter(endTick: number, revenue: number, netIncome: number): QuarterRecord {
  return { endTick, weeks: 13, revenue, cogs: 0, opex: 0, interest: 0, netIncome, surprise: null };
}

describe('year report window', () => {
  const g0 = base();
  const [r1, r2] = g0.rivals;
  const flat = (): Week => ({ size: { a: 1e6 }, shares: { a: { [PLAYER_ID]: 0.2, [r1!.id]: 0.3 } } });

  it('tick 520 from start 0 with 8 quarters: yearNo 10, sums of this year and last year', () => {
    const qs = [428, 441, 454, 467, 480, 493, 506, 519].map((e, i) => quarter(e, 100 * (i + 1), 10 * (i + 1)));
    const s = { ...withHistory(g0, 520, flat), finance: { ...g0.finance, quarters: qs } };
    const r = yearFigures(s, ctxOf(s));
    expect(r?.endTick).toBe(520);
    expect(r?.yearNo).toBe(10);
    expect(r?.weeks).toBe(52);
    expect(r?.revenue).toEqual({ now: 500 + 600 + 700 + 800, prev: 100 + 200 + 300 + 400 });
    expect(r?.profit).toEqual({ now: 50 + 60 + 70 + 80, prev: 10 + 20 + 30 + 40 });
    expect(r?.grade).not.toBeNull();
    // Mid-year it is still the year that closed at 520.
    expect(yearFigures({ ...s, tick: 540 }, ctxOf(s))?.endTick).toBe(520);
  });

  it('a missing quarter of last year makes prev null (and the year ungraded)', () => {
    const qs = [441, 454, 467, 480, 493, 506, 519].map((e) => quarter(e, 100, 10));
    const s = { ...withHistory(g0, 520, flat), finance: { ...g0.finance, quarters: qs } };
    const r = yearFigures(s, ctxOf(s));
    expect(r?.revenue.prev).toBeNull();
    expect(r?.grade).toBeNull();
  });

  it('first year: null at 26, ungraded with no prev at 52', () => {
    const s26 = withHistory(g0, 26, flat);
    expect(yearReport(s26, ctxOf(s26))).toBeNull();
    const s52 = { ...withHistory(g0, 52, flat), finance: { ...g0.finance, quarters: [12, 25, 38, 51].map((e) => quarter(e, 50, -5)) } };
    const r = yearReport(s52, ctxOf(s52));
    expect(r?.yearNo).toBe(1);
    expect(r?.grade).toBeNull();
    expect(r?.revenue).toEqual({ now: 200, prev: null });
    expect(r?.share.prev).toBeNull();
    expect(r?.rank.prev).toBeNull();
  });

  it('a start at tick 30: no card at 52 (22 weeks), an ungraded 74-week card at 104', () => {
    const start = { ...g0, meta: { ...g0.meta, startTick: 30 } };
    const s52 = withHistory(start, 52, flat);
    expect(yearFigures(s52, ctxOf(s52))).toBeNull();
    const s104 = withHistory(start, 104, flat);
    const r = yearFigures(s104, ctxOf(s104));
    expect(r?.yearNo).toBe(2);
    expect(r?.weeks).toBe(52);
    expect(r?.grade).toBeNull();
    expect(r?.revenue.prev).toBeNull();
  });

  it('bankrupt mid-year: the last closed year still reads, with no advice', () => {
    const qs = [428, 441, 454, 467, 480, 493, 506, 519].map((e) => quarter(e, 100, -50));
    const s = { ...withHistory(g0, 540, flat), finance: { ...g0.finance, quarters: qs }, status: 'lost' as const };
    const r = yearReport(s, ctxOf(s));
    expect(r?.endTick).toBe(520);
    expect(r?.advice).toBeNull();
    expect(r?.grade?.parts.profit).toBe(-1);
  });

  it('best and weakest earner now: weekly contribution, worst only with ≥ 2 live products, new within the year', () => {
    const mk = (id: string, revenue: number, cogs: number, mkt: number, launchedTick: number) =>
      makeProduct({ id, name: id.toUpperCase(), stage: 'maturity', launchedTick, marketingBudget: mkt, last: { ...g0.products[0]?.last, ...EMPTY_LAST, revenue, cogs } });
    const s1 = { ...withHistory(g0, 104, flat), products: [mk('a', 1000, 200, 100, 10)] };
    const one = yearFigures(s1, ctxOf(s1));
    expect(one?.best).toEqual({ id: 'a', name: 'A', perWeek: 700, isNew: false });
    expect(one?.worst).toBeNull();
    const s2 = { ...s1, products: [mk('a', 1000, 200, 100, 10), mk('b', 100, 50, 300, 60), { ...mk('c', 9999, 0, 0, 20), stage: 'retired' as const }] };
    const two = yearFigures(s2, ctxOf(s2));
    expect(two?.best?.id).toBe('a');
    expect(two?.worst).toEqual({ id: 'b', name: 'B', perWeek: -250, isNew: true });
  });

  it('purity: the state (frozen) is untouched and the rng unchanged', () => {
    const qs = [428, 441, 454, 467, 480, 493, 506, 519].map((e) => quarter(e, 100, 10));
    const s = deepFreeze({ ...withHistory(g0, 520, flat), finance: { ...g0.finance, quarters: qs } });
    const rng = JSON.stringify(s.rng);
    const before = JSON.stringify(s);
    yearReport(s, ctxOf(s));
    nextGoal(s, ctxOf(s), {}, []);
    expect(JSON.stringify(s)).toBe(before);
    expect(JSON.stringify(s.rng)).toBe(rng);
    void r2;
  });
});

const EMPTY_LAST = {
  units: 0,
  revenue: 0,
  feeRevenue: 0,
  feesPaid: 0,
  cogs: 0,
  demand: 0,
  fill: 1,
  shareBySegment: {},
  computeDemand: 0,
  dataGained: 0,
  targetSegmentId: null,
  targetShare: 0,
  featureRel: 0,
};

describe('share and rank (§3.2, §9.6)', () => {
  const g0 = base();
  const r1 = g0.rivals[0]!;
  const r2 = g0.rivals[1]!;

  it('two segments, three owners: S_o matches the hand calculation; rank and ahead', () => {
    const s = withHistory(g0, 104, () => ({
      size: { a: 100e6, b: 300e6 },
      shares: { a: { [PLAYER_ID]: 0.5, [r1.id]: 0.3, [r2.id]: 0.2 }, b: { [PLAYER_ID]: 0.1, [r1.id]: 0.6, [r2.id]: 0.1 } },
    }));
    const S = windowShares(s, 52, 103);
    expect(S[PLAYER_ID]).toBeCloseTo((50 + 30) / 400, 3);
    expect(S[r1.id]).toBeCloseTo((30 + 180) / 400, 3);
    expect(S[r2.id]).toBeCloseTo((20 + 30) / 400, 3);
    const r = yearFigures(s, ctxOf(s));
    expect(r?.rank).toMatchObject({ now: 2, of: 3, ahead: r1.name });
  });

  it('a rival that died mid-year counts until its shares hit 0', () => {
    const s = withHistory(g0, 104, (t) => ({
      size: { a: 100e6 },
      shares: { a: t < 78 ? { [PLAYER_ID]: 0.2, [r2.id]: 0.4 } : { [PLAYER_ID]: 0.2 } },
    }));
    const S = windowShares(s, 52, 103);
    expect(S[r2.id]).toBeCloseTo((0.4 * 26) / 52, 3);
    expect(yearFigures(s, ctxOf(s))?.rank).toMatchObject({ now: 1, of: 2, ahead: null });
  });

  it('a tie does not push the player down; ahead names the owner one place above', () => {
    expect(rankOf({ [PLAYER_ID]: 0.2, x: 0.2, y: 0.1 }, (id) => id)).toEqual({ rank: 1, of: 3, ahead: null });
    expect(rankOf({ [PLAYER_ID]: 0.1, x: 0.5, y: 0.2, z: 0 }, (id) => id.toUpperCase())).toEqual({ rank: 3, of: 3, ahead: 'Y' });
  });
});

describe('grade (§3.4, §9.7)', () => {
  // The spec's knobs, pinned so the worked cases check the formula even after the shipped bands are retuned.
  const SPEC_K: typeof Y = {
    minWeeks: 26,
    growthRef: 0.3,
    marginRef: 0.15,
    shareRef: 0.25,
    weights: { revenue: 0.35, profit: 0.35, share: 0.2, rank: 0.1 },
    bands: { A: 0.55, B: 0.25, C: -0.05, D: -0.4 },
  };
  const g = (rev: number, revPrev: number, margin: number, share: number, sharePrev: number, rank: number, rankPrev: number) =>
    gradeYear({ rev, revPrev, profit: rev * margin, share, sharePrev, rank, rankPrev }, SPEC_K);

  it('shipped knobs: weights sum to 1, bands strictly ordered, refs positive', () => {
    const w = Y.weights;
    expect(w.revenue + w.profit + w.share + w.rank).toBeCloseTo(1, 9);
    expect(Y.bands.A > Y.bands.B && Y.bands.B > Y.bands.C && Y.bands.C > Y.bands.D).toBe(true);
    expect(Y.growthRef > 0 && Y.marginRef > 0 && Y.shareRef > 0).toBe(true);
  });

  it('the four worked cases give A, B, C and F', () => {
    const a = g(150, 100, 0.1, 0.12, 0.1, 3, 3);
    expect(a.score).toBeCloseTo(0.743, 3);
    expect(a.letter).toBe('A');
    const b = g(200, 100, -0.5, 0.15, 0.1, 2, 3);
    expect(b.score).toBeCloseTo(0.3, 6);
    expect(b.letter).toBe('B');
    const c = g(100, 100, 0.05, 0.095, 0.1, 3, 3);
    expect(c.score).toBeCloseTo(0.077, 3);
    expect(c.letter).toBe('C');
    const f = g(80, 100, -0.1, 0.08, 0.1, 4, 3);
    expect(f.score).toBeCloseTo(-0.727, 3);
    expect(f.letter).toBe('F');
  });

  it('shipped knobs (#12): a profitable flat year is a C at any margin up to the usual bot range; a slide is not', () => {
    const at = (rev: number, margin: number, share: number) => gradeYear({ rev, revPrev: 100, profit: rev * margin, share, sharePrev: 0.1, rank: 3, rankPrev: 3 }).letter;
    for (const margin of [0.001, 0.05, 0.2, 0.4, 0.8]) expect(at(100, margin, 0.1)).toBe('C');
    expect(at(97, 0.05, 0.097)).toBe('C');
    expect(at(90, 0.2, 0.09)).toBe('D');
    expect(at(100, -0.1, 0.1)).toBe('D');
    expect(at(70, -0.2, 0.07)).toBe('F');
  });

  it('zero denominators: revPrev 0, rev 0, Sprev 0; rank 1 scores a full part', () => {
    expect(gradeYear({ rev: 10, revPrev: 0, profit: 1, share: 0, sharePrev: 0, rank: 2, rankPrev: 2 }, SPEC_K).parts).toEqual({ revenue: 1, profit: expect.any(Number) as number, share: 0, rank: 0 });
    expect(gradeYear({ rev: 0, revPrev: 0, profit: 0, share: 0.1, sharePrev: 0, rank: 2, rankPrev: 2 }, SPEC_K).parts).toEqual({ revenue: 0, profit: 0, share: 1, rank: 0 });
    expect(gradeYear({ rev: 0, revPrev: 5, profit: -3, share: 0, sharePrev: 0, rank: 1, rankPrev: 4 }, SPEC_K).parts).toEqual({ revenue: -1, profit: -1, share: 0, rank: 1 });
  });

  it('bands: A ≥ 0.55, B ≥ 0.25, C ≥ −0.05, D ≥ −0.4, else F', () => {
    expect([0.55, 0.549, 0.25, 0.249, -0.05, -0.051, -0.4, -0.401].map((x) => letterOf(x, SPEC_K))).toEqual(['A', 'B', 'B', 'C', 'C', 'D', 'D', 'F']);
    const b = Y.bands;
    expect([b.A, b.A - 1e-6, b.B, b.B - 1e-6, b.C, b.C - 1e-6, b.D, b.D - 1e-6].map((x) => letterOf(x))).toEqual(['A', 'B', 'B', 'C', 'C', 'D', 'D', 'F']);
  });
});

describe('the real game', () => {
  it('a garage run reaches a graded year 2 card with figures from its own quarters', () => {
    const s = play(base({ seed: 5 }), 104);
    expect(s.tick).toBe(104);
    const r = yearReport(s, ctxOf(s));
    expect(r).not.toBeNull();
    expect(r?.yearNo).toBe(2);
    const sumRev = s.finance.quarters.filter((q) => q.endTick >= 52 && q.endTick < 104).reduce((t, q) => t + q.revenue, 0);
    expect(r?.revenue.now).toBe(sumRev);
    const grade = r?.grade ?? null;
    expect(grade === null || ['A', 'B', 'C', 'D', 'F'].includes(grade.letter)).toBe(true);
    void gameData;
  });
});
