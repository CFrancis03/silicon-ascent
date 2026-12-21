// Victory, defeat & score (docs/specs/victory.md §8 test cases 1–10).
import { describe, expect, it } from 'vitest';
import { gameData } from '../../data';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { applyAction, createGame, makeContext, step } from '../index';
import { scoreRun } from '../score';
import { deepFreeze, liveProduct, makeRival, makeRivalProduct } from '../test-utils';
import { victoryPaths, victoryProgress } from '../victorySelectors';
import { legacyBars, legacyMetric, victoryBars, victorySystem } from './victory';
import type { Action, Balance, GameState, Outcome, PublicState, SegmentState, TickContext } from '../types';

// Mechanics fixture: the victory.md §5 reference thresholds (the test names quote them). M6 tunes the live
// BALANCE.victory numbers; these tests check the rules, not the tuning.
const SPEC: Balance = {
  ...BALANCE,
  victory: {
    ...BALANCE.victory,
    marketCap: { ...BALANCE.victory.marketCap, threshold: 2e12, holdWeeks: 13, requirePublic: true, minEra: 1 },
    // M39 D4: the arm is off here (arm.weeks 0: the clock from minEra, as victory.md specifies it).
    dominance: { ...BALANCE.victory.dominance, share: 0.6, segments: 5, holdWeeks: 104, minSegmentFrac: 0.04, minEra: 4, arm: { margin: 0.8, weeks: 0 } },
    moonshot: { minEra: 1, costMult: 1, chanceAdd: 0 },
    legacy: {
      share: 0.5, holdWeeks: 52, minThirdParty: 0.3, minHostedFrac: 0.15, minEra: 4, minEcosystem: 0,
      integrated: { doctrine: 'hw_vertical_integration', share: 0.4, minThirdParty: 0.25, firstPartyWeight: 0.5 },
      closed: { doctrine: 'sw_walled_garden', deviceShare: 0.3, minEcosystem: 2000 },
    },
  },
};
const V = SPEC.victory;
/** The Normal Market Cap bar (game() defaults to Normal; DIFFICULTY marketCapBarMult, M28 chunk D round 2). */
const CAP_BAR = V.marketCap.threshold * DIFFICULTY.normal.marketCapBarMult;
/** The Normal Legacy hold (DIFFICULTY legacyBarMult, M28 chunk D round 3). */
const LEG_HOLD = Math.round(V.legacy.holdWeeks * DIFFICULTY.normal.legacyBarMult);
const RICH: Balance = { ...SPEC, economy: { ...SPEC.economy, startCash: 1e10 } };

function game(difficulty: GameState['difficulty'] = 'normal'): { s: GameState; ctx: TickContext } {
  const s = createGame({ seed: 9, difficulty }, gameData, SPEC);
  return { s, ctx: makeContext(s, gameData, SPEC) };
}

const PUBLIC: PublicState = {
  ipoTick: 0,
  shares: 1e9,
  marketCap: 0,
  sentiment: 1,
  trendRevenue: 0,
  trendMargin: 0,
  expectedRevenue: 0,
  expectedNetIncome: 0,
  buybackThisQuarter: 0,
  splits: 0,
};

const valued = (s: GameState, valuation: number, isPublic = true): GameState => ({
  ...s,
  finance: { ...s.finance, valuation, public: isPublic ? { ...PUBLIC, marketCap: valuation } : null },
});

/** Runs only the victory step for `n` ticks (stops early once the run ended). */
function runVictory(s0: GameState, ctx: TickContext, n: number, each: (s: GameState) => GameState = (s) => s): GameState {
  let s = s0;
  for (let i = 0; i < n && s.status === 'running'; i++) {
    const out = victorySystem(each(s), ctx);
    s = out.status === 'running' ? { ...out, tick: out.tick + 1 } : out;
  }
  return s;
}

describe('victory §8.1 bankruptcy', () => {
  it('negativeCashWeeks 3 → running; 4 → lost/bankruptcy, even with a same-tick victory moonshot', () => {
    const { s, ctx } = game();
    const at = (w: number): GameState => ({ ...s, company: { ...s.company, negativeCashWeeks: w } });
    expect(victorySystem(at(BALANCE.economy.bankruptWeeks - 1), ctx).status).toBe('running');
    const out = victorySystem({ ...at(BALANCE.economy.bankruptWeeks), research: { ...s.research, victoryMoonshot: 'agi' } }, ctx);
    expect(out.status).toBe('lost');
    expect(out.outcome).toEqual({ kind: 'defeat', reason: 'bankruptcy', tick: s.tick });
    expect(out.victory.score?.wealth).toBe(0);
  });
});

describe('victory §8.2 fired', () => {
  it('pressure 100 with equity 0.49 → lost/fired; equity 0.50 or pressure 99.9 → running', () => {
    const { s, ctx } = game();
    const at = (boardPressure: number, founderEquity: number): GameState => ({ ...s, finance: { ...s.finance, boardPressure, founderEquity } });
    const out = victorySystem(at(100, 0.49), ctx);
    expect(out.outcome).toEqual({ kind: 'defeat', reason: 'fired', tick: s.tick });
    expect(victorySystem(at(100, 0.5), ctx).status).toBe('running');
    expect(victorySystem(at(99.9, 0.49), ctx).status).toBe('running');
  });
});

describe('victory §8.3 timeout', () => {
  it('running at the last tick → lost/timeout at that tick; a victory met the same tick wins', () => {
    const { s, ctx } = game();
    const last = { ...s, tick: BALANCE.time.endTick - 1 };
    expect(victorySystem(last, ctx).outcome).toEqual({ kind: 'defeat', reason: 'timeout', tick: 3495 });
    const won = victorySystem({ ...last, research: { ...last.research, victoryMoonshot: 'agi' } }, ctx);
    expect(won.status).toBe('won');
    expect(won.outcome).toEqual({ kind: 'victory', path: 'moonshot', tick: 3495 });
  });
});

describe('victory §8.4 market cap', () => {
  it('12 weeks above then one below resets; 13 consecutive wins on the 13th; a private company never wins', () => {
    const { s, ctx } = game();
    const hi = valued(s, CAP_BAR);
    const twelve = runVictory(hi, ctx, V.marketCap.holdWeeks - 1);
    expect(twelve.status).toBe('running');
    expect(twelve.victory.marketCapWeeks).toBe(12);
    const dip = victorySystem(valued(twelve, CAP_BAR * 0.99), ctx);
    expect(dip.victory.marketCapWeeks).toBe(0);
    const start = s.tick;
    const won = runVictory(hi, ctx, 20);
    expect(won.outcome).toEqual({ kind: 'victory', path: 'marketCap', tick: start + V.marketCap.holdWeeks - 1 });
    const priv = runVictory(valued(s, 3e12, false), ctx, 60);
    expect(priv.status).toBe('running');
    expect(priv.victory.marketCapWeeks).toBe(0);
    // Progress: a private company's metric counts at privateProgressMult.
    expect(priv.victory.progress.marketCap).toBeCloseTo(V.progressMetricWeight * Math.min(1, (3e12 / CAP_BAR) * V.marketCap.privateProgressMult), 9);
  });
});

describe('victory §8.5 dominance', () => {
  // M35: dominated segments sit exactly at the run's bar (x = 1: the clock runs a week a week, as the old count did).
  const domBar = (s: GameState): number => victoryBars(s, SPEC, DIFFICULTY[s.difficulty]).dominanceShare;
  function dominating(s: GameState, era: number, bigDominated: number, tinyDominated: boolean): GameState {
    const seg0 = Object.values(s.market.segments)[0] as SegmentState;
    const segments: Record<string, SegmentState> = {};
    const segmentShares: Record<string, Record<string, number>> = {};
    for (let i = 0; i < 6; i++) {
      segments[`big${i}`] = { ...seg0, size: 1e9 };
      segmentShares[`big${i}`] = { player: i < bigDominated ? domBar(s) : 0.2, r1: 0.1 };
    }
    segments.tiny = { ...seg0, size: 1e7 }; // < 4% of world size
    segmentShares.tiny = { player: tinyDominated ? 0.9 : 0.1 };
    return { ...s, world: { ...s.world, era }, market: { ...s.market, segments, segmentShares } };
  }

  it('5 qualifying segments: 103 weeks running, 104th wins', () => {
    const { s, ctx } = game();
    const d = dominating(s, 4, 5, false);
    const almost = runVictory(d, ctx, V.dominance.holdWeeks - 1);
    expect(almost.status).toBe('running');
    expect(almost.victory.dominanceWeeks).toBe(103);
    expect(almost.victory.dominated).toHaveLength(5);
    const won = victorySystem(almost, ctx);
    expect(won.outcome).toMatchObject({ kind: 'victory', path: 'dominance' });
  });

  it('a dominated segment under 4% of world size does not count; in era 3 the counter stays 0', () => {
    const { s, ctx } = game();
    const four = victorySystem(dominating(s, 4, 4, true), ctx);
    expect(four.victory.dominated).not.toContain('tiny');
    expect(four.victory.dominanceWeeks).toBe(0);
    const early = runVictory(dominating(s, 3, 5, false), ctx, 10);
    expect(early.victory.dominanceWeeks).toBe(0);
    expect(early.victory.progress.dominance).toBeCloseTo(V.progressMetricWeight, 9); // metric full, no hold
  });
});

describe('victory §8.6 legacy', () => {
  /** Player platform p0 (kit computer, revenue 1000), player app pa and rival app ra hosted on it. */
  function legacy(s: GameState, era: number, playerApp: number, rivalApp: number, emas: { tp: number; hosted: number; eco?: number }): GameState {
    const last = (revenue: number) => ({ ...liveProduct({ id: 'x' }).last, revenue });
    const p0 = liveProduct({ id: 'p0', categoryId: 'kit_computer', last: last(1000) });
    const pa = liveProduct({ id: 'pa', categoryId: 'hobby_software', platformId: 'p0', componentIds: ['sw_tiny_interp'], last: last(playerApp) });
    const ra = makeRivalProduct({ id: 'ra', categoryId: 'hobby_software', platformId: 'p0', status: 'live', last: last(rivalApp) });
    return {
      ...s,
      world: { ...s.world, era },
      products: [p0, pa],
      rivals: [makeRival('r1', [ra])],
      // As the market step reports them: hosted on the player's platform, all hosted, all live revenue.
      market: { ...s.market, legacyShare: { player: 0.55 }, hostedRevenue: { player: playerApp + rivalApp }, hostedTotal: playerApp + rivalApp, revenueAll: 1000 + playerApp + rivalApp },
      victory: { ...s.victory, thirdPartyEma: emas.tp, hostedFracEma: emas.hosted, ecosystemEma: emas.eco ?? 0 },
    };
  }

  it('EMA math on a 2-product fixture', () => {
    const { s, ctx } = game();
    const a = BALANCE.market.shareEma;
    const out = victorySystem(legacy(s, 4, 130, 70, { tp: 0, hosted: 0 }), ctx);
    // On the player's platform: 130 + 70 = 200, third party 70 → 0.35; hosted 200 of 1,200 total.
    expect(out.victory.thirdPartyEma).toBeCloseTo(a * 0.35, 12);
    expect(out.victory.hostedFracEma).toBeCloseTo(a * (200 / 1200), 12);
    // Ecosystem: the rival's 70/week on the player's platform (the player's own app does not count).
    expect(out.victory.ecosystemEma).toBeCloseTo(a * 70, 12);
  });

  it('third-party share 0.2 never wins; 0.35 with hosted ≥ 0.15 for 52 weeks wins', () => {
    const { s, ctx } = game();
    const never = runVictory(legacy(s, 4, 160, 40, { tp: 0.2, hosted: 200 / 1200 }), ctx, 80);
    expect(never.status).toBe('running');
    expect(never.victory.legacyWeeks).toBe(0);
    const start = s.tick;
    const won = runVictory(legacy(s, 4, 130, 70, { tp: 0.35, hosted: 200 / 1200 }), ctx, 80);
    expect(won.outcome).toEqual({ kind: 'victory', path: 'legacy', tick: start + LEG_HOLD - 1 });
  });

  it('legacyBarMult scales the Legacy hold before the bank: the win, the panel and the progress read it; absent → 1', () => {
    // M28 chunk D round 3: DIFFICULTY[*].legacyBarMult (Brutal > 1) lengthens every Legacy variant's hold.
    const { s, ctx } = game();
    const hold = Math.round(V.legacy.holdWeeks * 1.5);
    const longer: TickContext = { ...ctx, diff: { ...ctx.diff, legacyBarMult: 1.5 } };
    const held = legacy(s, 4, 130, 70, { tp: 0.35, hosted: 200 / 1200 });
    const won = runVictory(held, longer, hold + 10);
    expect(won.outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s.tick + hold - 1 });
    const mid = runVictory(held, longer, hold - 2);
    expect(mid.status).toBe('running');
    const view = victoryPaths(mid, { data: gameData, balance: SPEC, diff: longer.diff }).find((p) => p.path === 'legacy');
    expect(view?.bar.base).toBe(hold);
    expect(view?.holdWeeks).toBe(hold);
    expect(view?.blocker).toBe(`Held ${String(hold - 2)} of ${String(hold)} weeks`);
    // A difficulty row without the field (an older save's row) keeps the BALANCE hold.
    const { legacyBarMult: _drop, ...rest } = ctx.diff;
    void _drop;
    const BASE_HOLD = V.legacy.holdWeeks;
    const plain = runVictory(held, { ...ctx, diff: rest as TickContext['diff'] }, BASE_HOLD + 10);
    expect(plain.outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s.tick + BASE_HOLD - 1 });
  });

  it('legacyThirdPartyMult scales the open and integrated third-party bars (not Closed); the win, blockers and panel read it', () => {
    // M28 chunk D round 4: DIFFICULTY[*].legacyThirdPartyMult (Normal < 1). SPEC minThirdParty 0.3; the fixture holds 0.35.
    const { s, ctx } = game();
    const strict: TickContext = { ...ctx, diff: { ...ctx.diff, legacyThirdPartyMult: 1.25 } };
    const held = legacy(s, 4, 130, 70, { tp: 0.35, hosted: 200 / 1200 });
    expect(legacyBars(held, SPEC, strict.diff).minThirdParty).toBeCloseTo(0.375, 12);
    expect(legacyBars(held, SPEC, {}).minThirdParty).toBe(0.3);
    const never = runVictory(held, strict, 80);
    expect(never.status).toBe('running');
    const view = victoryPaths(never, { data: gameData, balance: SPEC, diff: strict.diff }).find((p) => p.path === 'legacy');
    expect(view?.blocker).toMatch(/^Third-party revenue 35% of 38%$/);
    const eased: TickContext = { ...ctx, diff: { ...ctx.diff, legacyThirdPartyMult: 0.9 } };
    const low = legacy(s, 4, 145, 55, { tp: 0.275, hosted: 200 / 1200 });
    expect(runVictory(low, ctx, 80).status).toBe('running');
    expect(runVictory(low, eased, 80).outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s.tick + LEG_HOLD - 1 });
  });

  it('minEcosystem: shares that hold do not count until third parties earn enough on the platform each year', () => {
    const W = BALANCE.time.weeksPerYear;
    // Rival app 70/week → 3,640/year. Threshold 5,000/year: never; 3,000/year: wins as before.
    const ECO = (minEcosystem: number): Balance => ({ ...SPEC, victory: { ...SPEC.victory, legacy: { ...SPEC.victory.legacy, minEcosystem } } });
    const high = ECO(5000);
    const s0 = createGame({ seed: 9, difficulty: 'normal' }, gameData, high);
    const never = runVictory(legacy(s0, 4, 130, 70, { tp: 0.35, hosted: 200 / 1200, eco: 70 }), makeContext(s0, gameData, high), 80);
    expect(never.status).toBe('running');
    expect(never.victory.legacyWeeks).toBe(0);
    expect(never.victory.ecosystemEma * W).toBeLessThan(5000);
    // Progress: share term 0.55 / 0.5 caps at 1, so the ecosystem term (3,640 / 5,000) sets the metric.
    expect(never.victory.progress.legacy).toBeCloseTo(V.progressMetricWeight * ((70 * W) / 5000), 6);
    const low = ECO(3000);
    const s1 = createGame({ seed: 9, difficulty: 'normal' }, gameData, low);
    const won = runVictory(legacy(s1, 4, 130, 70, { tp: 0.35, hosted: 200 / 1200, eco: 70 }), makeContext(s1, gameData, low), 80);
    expect(won.outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s1.tick + LEG_HOLD - 1 });
  });

  it('legacyEcosystemMult scales the ecosystem floor: the bars, the win and the panel read it; Normal and Hard keep the BALANCE floors', () => {
    // M39 chunk 3: DIFFICULTY[*].legacyEcosystemMult (the floors are dollars a year; Brutal's market is smaller).
    // Rival app 70/week → 3,640/year against a 5,000/year floor: never at × 1, wins at × 0.7 (3,500/year).
    const high: Balance = { ...SPEC, victory: { ...SPEC.victory, legacy: { ...SPEC.victory.legacy, minEcosystem: 5000 } } };
    const s0 = createGame({ seed: 9, difficulty: 'normal' }, gameData, high);
    const ctx0 = makeContext(s0, gameData, high);
    const held = legacy(s0, 4, 130, 70, { tp: 0.35, hosted: 200 / 1200, eco: 70 });
    const eased: TickContext = { ...ctx0, diff: { ...ctx0.diff, legacyEcosystemMult: 0.7 } };
    expect(legacyBars(held, high, {}).minEcosystem).toBe(5000);
    expect(legacyBars(held, high, eased.diff).minEcosystem).toBeCloseTo(3500, 9);
    expect(victoryBars(held, high, eased.diff).legacy.minEcosystem).toBeCloseTo(3500, 9);
    expect(runVictory(held, { ...ctx0, diff: { ...ctx0.diff, legacyEcosystemMult: 1 } }, 80).status).toBe('running');
    expect(runVictory(held, eased, 80).outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s0.tick + LEG_HOLD - 1 });
    const view = victoryPaths(held, { data: gameData, balance: high, diff: eased.diff }).find((x) => x.path === 'legacy');
    expect(view?.ecosystem?.target).toBeCloseTo(3500, 9);
    // The live rows: Normal and Hard play on the BALANCE floors exactly; Brutal on its own multiple of both.
    const L = BALANCE.victory.legacy;
    for (const d of ['normal', 'hard'] as const) {
      expect(DIFFICULTY[d].legacyEcosystemMult).toBe(1);
      expect(legacyBars(held, BALANCE, DIFFICULTY[d]).minEcosystem).toBe(L.minEcosystem);
    }
    expect(legacyBars(held, BALANCE, DIFFICULTY.brutal).minEcosystem).toBe(L.minEcosystem * DIFFICULTY.brutal.legacyEcosystemMult);
    expect(DIFFICULTY.brutal.legacyEcosystemMult).toBeGreaterThan(0);
  });

  it('legacyMetric: the weaker term sets it; a 0 knob drops its term', () => {
    const W = BALANCE.time.weeksPerYear;
    const with_ = (share: number, minEcosystem: number): Balance => ({ ...SPEC, victory: { ...SPEC.victory, legacy: { ...SPEC.victory.legacy, share, minEcosystem } } });
    expect(legacyMetric(0.4, 1e9, with_(0.5, 0))).toBeCloseTo(0.8, 12);
    expect(legacyMetric(0.4, 1000 / W, with_(0.5, 4000))).toBeCloseTo(0.25, 12);
    expect(legacyMetric(0.4, 1000 / W, with_(0, 0))).toBe(1);
  });

  it('minEcosystem: one week of a shrunken ecosystem does not reset the hold (the EMA smooths it), a lasting drop does', () => {
    const high: Balance = { ...SPEC, victory: { ...SPEC.victory, legacy: { ...SPEC.victory.legacy, minEcosystem: 3000 } } };
    const s0 = createGame({ seed: 9, difficulty: 'normal' }, gameData, high);
    const ctx = makeContext(s0, gameData, high);
    // Third-party share 0.5, well over Normal's bar (minThirdParty × legacyThirdPartyMult, 1.06 since M39 B/C), so a
    // one-week dip tests the ecosystem term alone.
    const base = legacy(s0, 4, 100, 100, { tp: 0.5, hosted: 200 / 1200, eco: 100 });
    // The rival app leaves the platform: no third-party revenue (shares and fractions are re-set every week).
    const away = (s: GameState): GameState => ({ ...s, rivals: [makeRival('r1', [])], market: { ...s.market, hostedRevenue: { player: 100 } } });
    const back = (s: GameState): GameState => ({ ...s, rivals: base.rivals, market: base.market });
    const dip = runVictory(base, ctx, 20, (s) => (s.tick === s0.tick + 10 ? away(s) : back(s)));
    expect(dip.victory.legacyWeeks).toBe(20);
    const gone = runVictory(base, ctx, 30, (s) => (s.tick >= s0.tick + 10 ? away(s) : back(s)));
    expect(gone.victory.legacyWeeks).toBeLessThan(20);
  });
});

describe('victory §13 Integrated Legacy (Vertical Integration)', () => {
  /** As the §8.6 fixture, with the player's platform share set and Vertical Integration owned or not. */
  function integrated(s: GameState, opts: { vi: boolean; share: number; playerApp: number; rivalApp: number; tp: number; eco?: number }): GameState {
    const last = (revenue: number) => ({ ...liveProduct({ id: 'x' }).last, revenue });
    const p0 = liveProduct({ id: 'p0', categoryId: 'kit_computer', last: last(1000) });
    const pa = liveProduct({ id: 'pa', categoryId: 'hobby_software', platformId: 'p0', componentIds: ['sw_tiny_interp'], last: last(opts.playerApp) });
    const ra = makeRivalProduct({ id: 'ra', categoryId: 'hobby_software', platformId: 'p0', status: 'live', last: last(opts.rivalApp) });
    const hosted = opts.playerApp + opts.rivalApp;
    const owned = { ...s.research.owned };
    if (opts.vi) owned.hw_vertical_integration = 0;
    else delete owned.hw_vertical_integration;
    return {
      ...s,
      world: { ...s.world, era: 4 },
      research: { ...s.research, owned },
      products: [p0, pa],
      rivals: [makeRival('r1', opts.rivalApp > 0 ? [ra] : [])],
      market: { ...s.market, legacyShare: { player: opts.share }, hostedRevenue: { player: hosted }, hostedTotal: hosted, revenueAll: 1000 + hosted },
      victory: { ...s.victory, thirdPartyEma: opts.tp, hostedFracEma: hosted / (1000 + hosted), ecosystemEma: opts.eco ?? 0 },
    };
  }

  it('legacyBars: the integrated share bar and first-party weight apply only with the doctrine', () => {
    const { s } = game();
    expect(legacyBars(integrated(s, { vi: false, share: 0.45, playerApp: 130, rivalApp: 70, tp: 0.35 }), SPEC)).toEqual({ integrated: false, closed: false, share: 0.5, minThirdParty: 0.3, firstPartyWeight: 0, deviceShare: 0, minEcosystem: 0 });
    expect(legacyBars(integrated(s, { vi: true, share: 0.45, playerApp: 130, rivalApp: 70, tp: 0.35 }), SPEC)).toEqual({ integrated: true, closed: false, share: 0.4, minThirdParty: 0.25, firstPartyWeight: 0.5, deviceShare: 0, minEcosystem: 0 });
    // M28 chunk D round 4: legacyThirdPartyMult scales the integrated third-party bar too.
    expect(legacyBars(integrated(s, { vi: true, share: 0.45, playerApp: 130, rivalApp: 70, tp: 0.35 }), SPEC, { legacyThirdPartyMult: 0.9 }).minThirdParty).toBeCloseTo(0.225, 12);
  });

  it('share 0.45 holds Legacy under the integrated bar 0.4 and never under the standard bar 0.5', () => {
    const { s, ctx } = game();
    const without = runVictory(integrated(s, { vi: false, share: 0.45, playerApp: 130, rivalApp: 70, tp: 0.35 }), ctx, 80);
    expect(without.status).toBe('running');
    expect(without.victory.legacyWeeks).toBe(0);
    const withVi = runVictory(integrated(s, { vi: true, share: 0.45, playerApp: 130, rivalApp: 70, tp: 0.35 }), ctx, 80);
    expect(withVi.outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s.tick + LEG_HOLD - 1 });
  });

  it('the ecosystem EMA adds firstPartyWeight × own software on own platforms only with the doctrine', () => {
    const { s, ctx } = game();
    const a = BALANCE.market.shareEma;
    const plain = victorySystem(integrated(s, { vi: false, share: 0.55, playerApp: 130, rivalApp: 70, tp: 0 }), ctx);
    expect(plain.victory.ecosystemEma).toBeCloseTo(a * 70, 12);
    const vi = victorySystem(integrated(s, { vi: true, share: 0.55, playerApp: 130, rivalApp: 70, tp: 0 }), ctx);
    expect(vi.victory.ecosystemEma).toBeCloseTo(a * (70 + 0.5 * 130), 12);
    // The third-party fraction still counts rivals only.
    expect(vi.victory.thirdPartyEma).toBeCloseTo(plain.victory.thirdPartyEma, 12);
  });

  it('a third-party share between the integrated bar (0.25) and the standard bar (0.3) holds Legacy only with the doctrine', () => {
    const { s, ctx } = game();
    // Both bars × the run's legacyThirdPartyMult (M39 D: Normal 0.925 puts 0.3 at 0.2775, so the old fixed 0.28 sat above
    // both); the share sits midway between them.
    const mult = ctx.diff.legacyThirdPartyMult;
    const tp = ((SPEC.victory.legacy.minThirdParty + SPEC.victory.legacy.integrated.minThirdParty) / 2) * mult;
    // 200 of hosted revenue, the rival's part at that share (the EMA tracks it).
    const rivalApp = 200 * tp;
    const without = runVictory(integrated(s, { vi: false, share: 0.55, playerApp: 200 - rivalApp, rivalApp, tp }), ctx, 80);
    expect(without.victory.legacyWeeks).toBe(0);
    const withVi = runVictory(integrated(s, { vi: true, share: 0.55, playerApp: 200 - rivalApp, rivalApp, tp }), ctx, 80);
    expect(withVi.outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s.tick + LEG_HOLD - 1 });
  });

  it('first-party software alone never meets the third-party fraction, however large', () => {
    const { s, ctx } = game();
    const out = runVictory(integrated(s, { vi: true, share: 1, playerApp: 1e6, rivalApp: 0, tp: 0 }), ctx, 80);
    expect(out.status).toBe('running');
    expect(out.victory.legacyWeeks).toBe(0);
    expect(out.victory.ecosystemEma).toBeGreaterThan(0);
  });

  it('progress and the selector blocker use the bar that applies', () => {
    const { s, ctx } = game();
    const st = integrated(s, { vi: true, share: 0.3, playerApp: 130, rivalApp: 70, tp: 0.35 });
    const out = victorySystem(st, ctx);
    expect(out.victory.progress.legacy).toBeCloseTo(V.progressMetricWeight * (0.3 / 0.4), 6);
    expect(legacyMetric(0.3, 0, SPEC, { share: 0.4, minEcosystem: 0, deviceShare: 0 })).toBeCloseTo(0.75, 12);
    const view = victoryPaths(st, ctx).find((p) => p.path === 'legacy');
    expect(view?.integrated).toEqual({ share: 0.4, minThirdParty: 0.25 * DIFFICULTY.normal.legacyThirdPartyMult, firstPartyWeight: 0.5 });
    expect(view?.blocker).toBe('Platform share 30% of 40%');
    const plainView = victoryPaths(integrated(s, { vi: false, share: 0.45, playerApp: 130, rivalApp: 70, tp: 0.35 }), ctx).find((p) => p.path === 'legacy');
    expect(plainView?.integrated).toBeNull();
    const viView = victoryPaths(integrated(s, { vi: true, share: 0.45, playerApp: 130, rivalApp: 70, tp: 0.35 }), ctx).find((p) => p.path === 'legacy');
    expect(viView?.blocker).not.toMatch(/^Platform share/);
  });

  it('the live integrated doctrine is a real Integration doctrine', () => {
    const g = gameData.doctrineGroups.find((d) => d.id === 'integration');
    expect(g?.options).toContain(BALANCE.victory.legacy.integrated.doctrine);
    expect(BALANCE.victory.legacy.integrated.share).toBeLessThanOrEqual(BALANCE.victory.legacy.share);
  });
});

describe('victory §14 Closed Legacy (Vertical Integration × Walled Garden)', () => {
  const W = BALANCE.time.weeksPerYear;
  const last = (revenue: number) => ({ ...liveProduct({ id: 'x' }).last, revenue });
  /** A kit-computer platform with the player's own app on it, plus smartphones: the player's and a rival's. */
  function closed(
    s: GameState,
    opts: { vi: boolean; wg: boolean; share: number; myPhone: number; rivalPhone: number; devEma: number; eco: number; ownApp?: number },
  ): GameState {
    const ownApp = opts.ownApp ?? 130;
    const p0 = liveProduct({ id: 'p0', categoryId: 'kit_computer', last: last(1000) });
    const pa = liveProduct({ id: 'pa', categoryId: 'hobby_software', platformId: 'p0', componentIds: ['sw_tiny_interp'], last: last(ownApp) });
    const ph = liveProduct({ id: 'ph', categoryId: 'smartphone', last: last(opts.myPhone) });
    const rph = makeRivalProduct({ id: 'rph', categoryId: 'smartphone', status: 'live', last: last(opts.rivalPhone) });
    const rdev = makeRivalProduct({ id: 'rdev', categoryId: 'smartphone', status: 'development', last: last(1e6) });
    const owned = { ...s.research.owned };
    delete owned.hw_vertical_integration;
    delete owned.sw_walled_garden;
    if (opts.vi) owned.hw_vertical_integration = 0;
    if (opts.wg) owned.sw_walled_garden = 0;
    const all = 1000 + ownApp + opts.myPhone + opts.rivalPhone;
    return {
      ...s,
      world: { ...s.world, era: 4 },
      research: { ...s.research, owned },
      products: [p0, pa, ph],
      rivals: [makeRival('r1', [rph, rdev])],
      market: { ...s.market, legacyShare: { player: opts.share }, hostedRevenue: { player: ownApp }, hostedTotal: ownApp, revenueAll: all },
      victory: { ...s.victory, thirdPartyEma: 0, hostedFracEma: 0.2, ecosystemEma: opts.eco, deviceShareEma: opts.devEma },
    };
  }
  const HOST = { ...SPEC, victory: { ...SPEC.victory, legacy: { ...SPEC.victory.legacy, minHostedFrac: 0.05 } } };
  const ctxOf = (s: GameState): TickContext => makeContext(s, gameData, HOST);

  it('legacyBars: closed bars only with both doctrines (VI alone → integrated, Walled Garden alone → standard)', () => {
    const { s } = game();
    const o = { share: 0.1, myPhone: 400, rivalPhone: 600, devEma: 0.4, eco: 65 };
    expect(legacyBars(closed(s, { ...o, vi: true, wg: true }), SPEC)).toEqual({
      integrated: true, closed: true, share: 0, minThirdParty: 0, firstPartyWeight: 0.5, deviceShare: 0.3, minEcosystem: 2000,
    });
    expect(legacyBars(closed(s, { ...o, vi: true, wg: false }), SPEC)).toMatchObject({ integrated: true, closed: false, share: 0.4, deviceShare: 0 });
    expect(legacyBars(closed(s, { ...o, vi: false, wg: true }), SPEC)).toMatchObject({ integrated: false, closed: false, share: 0.5, deviceShare: 0 });
    // M28 chunk D round 4: the Closed variant has no third-party bar, so legacyThirdPartyMult leaves it at 0.
    expect(legacyBars(closed(s, { ...o, vi: true, wg: true }), SPEC, { legacyThirdPartyMult: 0.9 }).minThirdParty).toBe(0);
  });

  it('legacyEcosystemMult scales the closed ecosystem floor too: the same closed run holds or not by the row', () => {
    const { s } = game();
    // Own app 130/week × w 0.5 × 52 = 3,380 a year: over the 2,000 floor and 2,000 × 1.5, under 2,000 × 2.
    const st = closed(s, { share: 0.1, myPhone: 400, rivalPhone: 600, devEma: 0.4, eco: 65, vi: true, wg: true });
    const ctx = ctxOf(st);
    const row = (legacyEcosystemMult: number): TickContext => ({ ...ctx, diff: { ...ctx.diff, legacyEcosystemMult } });
    expect(legacyBars(st, SPEC, { legacyEcosystemMult: 1.5 }).minEcosystem).toBeCloseTo(3000, 9);
    expect(legacyBars(st, SPEC, { legacyEcosystemMult: 1.5 }).deviceShare).toBe(0.3);
    expect(runVictory(st, row(1.5), 80).outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s.tick + LEG_HOLD - 1 });
    const never = runVictory(st, row(2), 80);
    expect(never.status).toBe('running');
    expect(never.victory.legacyWeeks).toBe(0);
    const L = BALANCE.victory.legacy;
    expect(legacyBars(st, BALANCE, DIFFICULTY.hard).minEcosystem).toBe(L.closed.minEcosystem);
    expect(legacyBars(st, BALANCE, DIFFICULTY.brutal).minEcosystem).toBe(L.closed.minEcosystem * DIFFICULTY.brutal.legacyEcosystemMult);
  });

  it('platform share 0.1 and no third party: holds with device share and ecosystem at their bars, never without both doctrines', () => {
    const { s } = game();
    const o = { share: 0.1, myPhone: 400, rivalPhone: 600, devEma: 0.4, eco: 65 };
    const st = closed(s, { ...o, vi: true, wg: true });
    const won = runVictory(st, ctxOf(st), 80);
    expect(won.outcome).toEqual({ kind: 'victory', path: 'legacy', tick: s.tick + LEG_HOLD - 1 });
    for (const [vi, wg] of [[true, false], [false, true], [false, false]] as const) {
      const other = closed(s, { ...o, vi, wg });
      const out = runVictory(other, ctxOf(other), 80);
      expect(out.status).toBe('running');
      expect(out.victory.legacyWeeks).toBe(0);
    }
  });

  it('never holds below the device bar or below the closed ecosystem bar', () => {
    const { s } = game();
    const lowDevice = closed(s, { vi: true, wg: true, share: 1, myPhone: 200, rivalPhone: 800, devEma: 0.2, eco: 65 });
    expect(runVictory(lowDevice, ctxOf(lowDevice), 80).victory.legacyWeeks).toBe(0);
    // Own app 30/week × w 0.5 × 52 = 780 a year < 2,000.
    const lowEco = closed(s, { vi: true, wg: true, share: 1, myPhone: 400, rivalPhone: 600, devEma: 0.4, eco: 15, ownApp: 30 });
    const out = runVictory(lowEco, ctxOf(lowEco), 80);
    expect(out.victory.legacyWeeks).toBe(0);
    expect(out.victory.ecosystemEma * W).toBeLessThan(2000);
  });

  it('deviceShareEma tracks the player share of live device revenue (non-device and unreleased products excluded), for every player', () => {
    const { s, ctx } = game();
    const a = BALANCE.market.shareEma;
    for (const [vi, wg] of [[true, true], [false, false]] as const) {
      const out = victorySystem(closed(s, { vi, wg, share: 0.1, myPhone: 400, rivalPhone: 600, devEma: 0, eco: 0 }), ctx);
      expect(out.victory.deviceShareEma).toBeCloseTo(a * 0.4, 12);
    }
  });

  it('progress uses the closed terms: the weaker of device share and ecosystem against their bars', () => {
    const { s } = game();
    const st = closed(s, { vi: true, wg: true, share: 0, myPhone: 150, rivalPhone: 850, devEma: 0.15, eco: 0, ownApp: 0 });
    const out = victorySystem(st, ctxOf(st));
    const dev = out.victory.deviceShareEma;
    const eco = (out.victory.ecosystemEma * W) / 2000;
    expect(out.victory.progress.legacy).toBeCloseTo(V.progressMetricWeight * Math.min(1, dev / 0.3, eco), 6);
    expect(legacyMetric(0, 1000 / W, SPEC, { share: 0, minEcosystem: 2000, deviceShare: 0.3 }, 0.15)).toBeCloseTo(0.5, 12);
    expect(legacyMetric(0, 4000 / W, SPEC, { share: 0, minEcosystem: 2000, deviceShare: 0.3 }, 0.6)).toBe(1);
  });

  it('the live closed doctrine is a Platform Governance doctrine', () => {
    const g = gameData.doctrineGroups.find((d) => d.id === 'governance');
    expect(g?.options).toContain(BALANCE.victory.legacy.closed.doctrine);
    expect(BALANCE.victory.legacy.closed.deviceShare).toBeGreaterThan(0);
    expect(BALANCE.victory.legacy.closed.deviceShare).toBeLessThanOrEqual(1);
  });
});

describe('victory §8.7 moonshot & order', () => {
  it('victoryMoonshot wins the same tick and beats a simultaneous Market Cap win', () => {
    const { s, ctx } = game();
    const shot = { ...s, research: { ...s.research, victoryMoonshot: 'agi' as const } };
    expect(victorySystem(shot, ctx).outcome).toEqual({ kind: 'victory', path: 'moonshot', tick: s.tick });
    const both = { ...valued(shot, CAP_BAR), victory: { ...s.victory, marketCapWeeks: V.marketCap.holdWeeks - 1 } };
    expect(victorySystem(both, ctx).outcome).toMatchObject({ kind: 'victory', path: 'moonshot' });
    const capOnly = { ...valued(s, CAP_BAR), victory: { ...s.victory, marketCapWeeks: V.marketCap.holdWeeks - 1 } };
    expect(victorySystem(capOnly, ctx).outcome).toMatchObject({ kind: 'victory', path: 'marketCap' });
  });
});

describe('victory §8.8 score', () => {
  const ctxFor = (d: GameState['difficulty']): Pick<TickContext, 'data' | 'balance' | 'diff'> => ({ data: gameData, balance: SPEC, diff: DIFFICULTY[d] });
  function fixture(equity: number, valuation: number, purchased: number, segmentWeeksLed: number): GameState {
    const { s } = game('hard');
    return {
      ...s,
      finance: { ...s.finance, founderEquity: equity, valuation },
      research: { ...s.research, purchasedCount: purchased },
      victory: { ...s.victory, stats: { ...s.victory.stats, segmentWeeksLed, peakLegacyShare: 0, moonshotsCompleted: 0 } },
    };
  }

  // M28 C11: outcome 15,000 and 500 a year early (was 5,000 and 100: ≈ 23,974, 47 LP).
  it('reproduces the Hard Market Cap example (≈ 49,611, 99 LP)', () => {
    const st = fixture(0.3, 2e12, 70, 52 * 1000);
    const sc = scoreRun(st, { kind: 'victory', path: 'marketCap', tick: 2713 }, ctxFor('hard'), null);
    expect(Math.abs(sc.total - 49_611)).toBeLessThanOrEqual(1);
    expect(sc.market).toBe(V.score.marketCap);
    expect(sc.legacyPoints).toBe(Math.floor(sc.total / V.score.scorePerLegacyPoint));
    expect(sc.legacyPoints).toBe(99);
  });

  // M28 C11: a loss counts its company terms at half (was ≈ 10,235).
  it('a sale uses salePrice × founderEquity (≈ 5,918 for $50B at 25% on Hard); bankruptcy wealth is 0; story halves', () => {
    const st = fixture(0.25, 1e6, 50, 52 * 32);
    const sold: Outcome = { kind: 'defeat', reason: 'sold', tick: 2000 };
    const sale = scoreRun(st, sold, ctxFor('hard'), 50e9);
    expect(sale.founderWealth).toBeCloseTo(12.5e9, 3);
    expect(Math.abs(sale.total - 5_918)).toBeLessThanOrEqual(1);
    const broke = scoreRun(st, { kind: 'defeat', reason: 'bankruptcy', tick: 2000 }, ctxFor('hard'), null);
    expect(broke.wealth).toBe(0);
    expect(broke.founderWealth).toBe(0);
    const normal = scoreRun(st, sold, ctxFor('normal'), 50e9);
    const story = scoreRun(st, sold, ctxFor('story'), 50e9);
    expect(story.total).toBe(Math.round(normal.subtotal * 0.5));
  });
});

describe('victory §8.9 endRun from an action', () => {
  it('acceptBuyout in step 1 ends the run without advancing the tick', () => {
    const s0 = createGame({ seed: 4, difficulty: 'normal' }, gameData, RICH);
    const ctx = makeContext(s0, gameData, RICH);
    const asked = applyAction(s0, { type: 'solicitBuyout' }, ctx);
    expect(asked.error).toBeNull();
    const end = step(asked.state, [{ type: 'acceptBuyout' }], ctx);
    expect(end.status).toBe('lost');
    expect(end.outcome).toEqual({ kind: 'defeat', reason: 'sold', tick: s0.tick });
    expect(end.victory.score).not.toBeNull();
    // M39 A: a week-0 sale earns outcomeBase.sold × m, m from the (tiny) real growth since the start.
    expect(end.victory.score?.exitMult).toBeLessThan(0.05);
    expect(end.victory.score?.outcome).toBeCloseTo(V.score.outcomeBase.sold * (end.victory.score?.exitMult ?? NaN), 9);
    expect(end.events.pending).toBeNull();
    expect(end.tick).toBe(s0.tick);
  });
});

describe('victory §8.10 progress & determinism', () => {
  const play = (): { end: GameState; progress: number[][] } => {
    let s = createGame({ seed: 17, difficulty: 'normal' }, gameData, RICH);
    const ctx = makeContext(s, gameData, RICH);
    const progress: number[][] = [];
    for (let t = 0; t < 3500 && s.status === 'running'; t++) {
      const a: Action[] = [];
      const c = s.company.candidates[0];
      if (c && t % 12 === 0) a.push({ type: 'hire', candidateId: c.id, salary: c.askSalary });
      if (s.events.pending) a.push({ type: 'resolveEvent', choiceIndex: 0 });
      s = step(s, a, ctx);
      progress.push(Object.values(s.victory.progress));
    }
    return { end: s, progress };
  };

  it('progress stays in [0, 1] for every path and is identical across two runs', () => {
    const a = play();
    const b = play();
    expect(a.progress).toEqual(b.progress);
    for (const row of a.progress) {
      for (const p of row) {
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(1);
      }
    }
    expect(a.end.status).not.toBe('running');
    expect(a.end.victory.score).not.toBeNull();
  }, 60_000);

  it('victoryProgress / victoryPaths selectors agree with the step and never mutate a frozen state', () => {
    const { s, ctx } = game();
    const st = deepFreeze(valued(s, CAP_BAR / 2));
    const p = victoryProgress(st, ctx);
    const next = victorySystem(st, ctx);
    expect(p.marketCap).toBeCloseTo(V.progressMetricWeight * 0.5, 9);
    expect(next.victory.progress.marketCap).toBeCloseTo(p.marketCap, 9);
    const paths = victoryPaths(st, ctx);
    expect(paths.map((x) => x.path)).toEqual([...V.order]);
    expect(paths.find((x) => x.path === 'marketCap')?.holdWeeks).toBe(V.marketCap.holdWeeks);
  });
});
