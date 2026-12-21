// Pipeline step 10 — victory/defeat (docs/specs/victory.md §3) and the shared terminal transition `endRun`.
// Order: defeats first (bankruptcy, fired), then the path trackers (Market Cap, Dominance, Legacy, stats,
// progress), then victories in BALANCE.victory.order, then the 2045 timeout (a victory on the final tick
// still counts). One pass over segments and live products per tick. M39 G: a weekly sprint has no victories and
// times out at its own deadline (runEndTick).
import { annualRevenueOf, boardFiresFounder, companyValue, isPublicCompany } from '../financeLink';
import * as logModule from '../log';
import * as mathModule from '../math';
import * as productsModule from '../products';
import * as researchModule from '../research';
import { moonshotsOwned, scoreRun } from '../score';
import * as sprintModule from '../sprint';
import * as typesModule from '../types';
import type {
  Balance,
  DeepReadonly,
  DifficultyMods,
  GameData,
  GameState,
  LogEntry,
  LogKind,
  MilestoneStatus,
  MilestonesState,
  Outcome,
  System,
  TechNode,
  TickContext,
  VictoryPath,
  VictoryState,
  VictoryStats,
} from '../types';
import type { VictoryMoonshotKnobs } from '../research';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { appendLog } = logModule;
const { clamp } = mathModule;
const { PLAYER_ID, channelOf, eraAt, isLiveStage } = productsModule;
const { nodeCost, techIndex, victoryMoonshotKnobs } = researchModule;
const { DISCIPLINES, VICTORY_PATHS } = typesModule;
const { runEndTick, sprintOf } = sprintModule;

type ReadCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

/**
 * Ends the run (victory.md `endRun`, the one terminal transition for every system): status, outcome, the
 * score, any pending event cleared, a log line. `salePrice` is the price of a sale (reason 'sold').
 */
export function endRun(state: GameState, outcome: Outcome, ctx: ReadCtx, salePrice: number | null = null, text: string | null = null): GameState {
  if (state.status !== 'running') return state;
  const won = outcome.kind === 'victory';
  const kind: LogKind = won ? 'good' : 'bad';
  const s = text !== null ? appendLog(state, kind, text) : state;
  const score = scoreRun(s, outcome, ctx, salePrice);
  return {
    ...s,
    status: won ? 'won' : 'lost',
    outcome,
    events: { ...s.events, pending: null },
    victory: { ...s.victory, score },
  };
}

// --- trackers --------------------------------------------------------------------------------------------------

export interface VictoryMetrics {
  /** Company value and the Market Cap condition this tick. */
  valuation: number;
  isPublic: boolean;
  marketCapHeld: boolean;
  /** Segments dominated this tick (share ≥ bars.dominanceShare in a segment ≥ minSegmentFrac of world spend). */
  dominated: string[];
  dominanceHeld: boolean;
  /** Σ over the top `segments` qualifying segments of min(1, share / bars.dominanceShare), ÷ segments. */
  dominanceMetric: number;
  /**
   * M35: x = the `segments`-th highest player share among qualifying segments ÷ bars.dominanceShare (0 when fewer
   * than `segments` qualify). dominanceHeld ⇔ x ≥ 1 from minEra.
   */
  dominanceMargin: number;
  /**
   * M35: weeks of hold credit this week: dominanceRateOf(dominanceMargin) from dominance.minEra, else 0. M39 D4: until
   * the clock is armed (dominanceArmWeeks ≥ dominance.arm.weeks) the credit may drain but not grow (min(0, rate)).
   */
  dominanceRate: number;
  /**
   * M39 D4: the arming count after this week: from dominance.minEra, min(arm.weeks, previous + 1) while
   * dominanceMargin ≥ arm.margin, else 0 (always arm.weeks, i.e. armed, when arm.weeks is 0).
   */
  dominanceArmWeeks: number;
  legacyShare: number;
  /** This tick's raw third-party fraction of revenue hosted on the player's platforms, and hosted-category share of all revenue. */
  thirdPartyFrac: number;
  hostedFrac: number;
  /** This tick's third-party revenue on the player's platforms, $/week (the ecosystem the Legacy path measures). */
  thirdPartyRevenue: number;
  /** This tick's revenue of the player's own products hosted on its own live platforms, $/week. */
  firstPartyRevenue: number;
  /** This tick's player share of world device revenue (console + smartphone; Closed Legacy, victory.md §14). */
  deviceShare: number;
  /** The Legacy bars that apply to the player (Integrated Legacy §13, Closed Legacy §14). */
  legacyBars: LegacyBars;
  /** Segments where the player has the top share and at least score.leadMinShare. */
  segmentsLed: number;
  /** Best progress / cost over victory moonshots the player could still win with. */
  moonshotMetric: number;
  /** The same over victory moonshots in an active research slot (front-runner lead, M27 §1.4). */
  activeMoonshotMetric: number;
  /** The bars that apply now, after the milestone bank (victoryBars). */
  bars: VictoryBars;
  /** Σ segment size, $ a year (milestone Market Cap metric). */
  worldSpend: number;
}

/**
 * Legacy-path revenue fractions this tick (victory.md §3 step 2), from the market step's totals: revenue hosted
 * on the player's platforms (market.hostedRevenue) less the player's own products on them = third-party; all
 * hosted-category revenue (market.hostedTotal) over all live-product revenue (market.revenueAll).
 */
function legacyRevenue(
  state: GameState,
  data: GameData,
  balance: DeepReadonly<Balance>,
): { thirdPartyFrac: number; hostedFrac: number; thirdPartyRevenue: number; firstPartyRevenue: number } {
  const mkt = state.market;
  const onPlayer = mkt.hostedRevenue[PLAYER_ID] ?? 0;
  // M39 C (service.shareInHouse): hosted revenue counts the in-house-served share of support products, as the market
  // step booked it (its own share × its host's).
  const S = balance.market.service;
  const inHouse = S.enabled && S.shareInHouse ? 1 - (mkt.capacity.support.outsourced ?? 0) : 1;
  const w = (p: GameState['products'][number]): number => {
    if (inHouse === 1) return 1;
    const cat = data.categories.find((c) => c.id === p.categoryId);
    return cat && channelOf(cat, p.businessModel) === 'support' ? inHouse : 1;
  };
  let own = 0;
  if (onPlayer > 0) {
    const ps = state.products;
    for (const p of ps) {
      if (p.platformId === null || !isLiveStage(p.stage)) continue;
      const host = ps.find((h) => h.id === p.platformId);
      if (host && isLiveStage(host.stage)) own += p.last.revenue * w(p) * w(host);
    }
  }
  const thirdParty = Math.max(0, onPlayer - own);
  return {
    thirdPartyFrac: thirdParty / Math.max(1, onPlayer),
    hostedFrac: mkt.hostedTotal / Math.max(1, mkt.revenueAll),
    thirdPartyRevenue: thirdParty,
    firstPartyRevenue: Math.min(own, onPlayer),
  };
}

/** The Legacy bars that apply to the player (victory.md §13–14). A bar of 0 means the condition does not apply. */
export interface LegacyBars {
  /** The player owns `legacy.integrated.doctrine` (Vertical Integration): Integrated (or Closed) Legacy applies. */
  integrated: boolean;
  /** The player also owns `legacy.closed.doctrine` (Walled Garden): Closed Legacy applies (§14). */
  closed: boolean;
  /** legacyShare must reach this (legacy.share; legacy.integrated.share when integrated; 0 when closed). */
  share: number;
  /** thirdPartyEma must reach this (legacy.minThirdParty; legacy.integrated.minThirdParty when integrated; 0 when closed). */
  minThirdParty: number;
  /** Share of the player's own software on its own platforms that counts toward the ecosystem (0 unless integrated). */
  firstPartyWeight: number;
  /** deviceShareEma must reach this (legacy.closed.deviceShare when closed; 0 otherwise). */
  deviceShare: number;
  /**
   * ecosystemEma × weeksPerYear must reach this (legacy.closed.minEcosystem when closed; legacy.minEcosystem otherwise),
   * × the difficulty's legacyEcosystemMult.
   */
  minEcosystem: number;
}

/**
 * Integrated Legacy (§13): the integrated doctrine gives its share/third-party bars and first-party credit. Closed
 * Legacy (§14): with the closed doctrine too, the share and third-party bars drop for a device share and its own
 * ecosystem bar. `diff` is the run's difficulty row: its legacyThirdPartyMult scales the third-party bar and its
 * legacyEcosystemMult both ecosystem floors (each absent → 1).
 */
export function legacyBars(
  state: GameState,
  balance: DeepReadonly<Balance>,
  diff?: Readonly<Partial<Pick<DifficultyMods, 'legacyThirdPartyMult' | 'legacyEcosystemMult'>>>,
): LegacyBars {
  const L = balance.victory.legacy;
  const owned = state.research.owned;
  const integrated = owned[L.integrated.doctrine] !== undefined;
  const tpMult = diff?.legacyThirdPartyMult ?? 1;
  const ecoMult = diff?.legacyEcosystemMult ?? 1;
  if (!integrated) {
    return { integrated, closed: false, share: L.share, minThirdParty: L.minThirdParty * tpMult, firstPartyWeight: 0, deviceShare: 0, minEcosystem: L.minEcosystem * ecoMult };
  }
  const w = L.integrated.firstPartyWeight;
  if (owned[L.closed.doctrine] !== undefined) {
    return { integrated, closed: true, share: 0, minThirdParty: 0, firstPartyWeight: w, deviceShare: L.closed.deviceShare, minEcosystem: L.closed.minEcosystem * ecoMult };
  }
  return { integrated, closed: false, share: L.integrated.share, minThirdParty: L.integrated.minThirdParty * tpMult, firstPartyWeight: w, deviceShare: 0, minEcosystem: L.minEcosystem * ecoMult };
}

/**
 * The victory bars that apply to the player now (M27 §1.1, midlate-game.md): the Legacy bars plus the effective
 * holds, Market Cap threshold and victory-moonshot cost after the milestone bank. Conditions, progress, blockers,
 * research's moonshot cost and the harness all read these; with an empty bank they equal BALANCE.victory.
 */
export interface VictoryBars {
  legacy: LegacyBars;
  /** Banked fraction per path (0..1). */
  bank: Record<VictoryPath, number>;
  /** holdEff(dominance) = ceil(dominance.holdWeeks × (1 − bank.dominance)). */
  dominanceHold: number;
  /** The Dominance share bar: min(1, dominance.share × the difficulty's dominanceBarMult) (M30 L12). */
  dominanceShare: number;
  /** The run's Legacy hold before banking: round(legacy.holdWeeks × the difficulty's legacyBarMult). */
  legacyHoldBase: number;
  /** holdEff(legacy) = ceil(legacyHoldBase × (1 − bank.legacy)), every Legacy variant. */
  legacyHold: number;
  /** The run's Market Cap bar before banking: marketCap.threshold × the difficulty's marketCapBarMult. */
  marketCapBase: number;
  /** thresholdEff = marketCapBase × (1 − bank.marketCap). */
  marketCapThreshold: number;
  /** Victory-moonshot research knobs: costMult × (1 − bank.moonshot), chanceAdd unchanged. */
  moonshot: VictoryMoonshotKnobs;
}

/** The bank of a state (an old save without the slice counts as empty). */
function bankOf(state: Pick<GameState, 'victory'>): Record<VictoryPath, number> | null {
  return state.victory.milestones?.bank ?? null;
}

const bankFrac = (bank: Record<VictoryPath, number> | null, p: VictoryPath): number => clamp(bank?.[p] ?? 0, 0, 1);

/**
 * victoryBars (M27 §1.1): legacyBars plus the banked holds, threshold and moonshot cost. `diff` is the run's difficulty
 * row (ctx.diff); the Market Cap bar scales by its marketCapBarMult, the Legacy hold by its legacyBarMult, the
 * Legacy third-party bars by its legacyThirdPartyMult, the Legacy ecosystem floors by its legacyEcosystemMult and the
 * Dominance share bar by its dominanceBarMult (each absent → 1).
 */
export function victoryBars(
  state: GameState,
  balance: DeepReadonly<Balance>,
  diff?: Readonly<Partial<Pick<DifficultyMods, 'marketCapBarMult' | 'legacyBarMult' | 'legacyThirdPartyMult' | 'legacyEcosystemMult' | 'dominanceBarMult'>>>,
): VictoryBars {
  const V = balance.victory;
  const capMult = diff?.marketCapBarMult ?? 1;
  const capBase = V.marketCap.threshold * capMult;
  const legacyBase = Math.round(V.legacy.holdWeeks * (diff?.legacyBarMult ?? 1));
  const bank = bankOf(state);
  const b = {
    marketCap: bankFrac(bank, 'marketCap'),
    dominance: bankFrac(bank, 'dominance'),
    moonshot: bankFrac(bank, 'moonshot'),
    legacy: bankFrac(bank, 'legacy'),
  };
  return {
    legacy: legacyBars(state, balance, diff),
    bank: b,
    dominanceHold: Math.ceil(V.dominance.holdWeeks * (1 - b.dominance)),
    dominanceShare: Math.min(1, V.dominance.share * (diff?.dominanceBarMult ?? 1)),
    legacyHoldBase: legacyBase,
    legacyHold: Math.ceil(legacyBase * (1 - b.legacy)),
    marketCapBase: capBase,
    marketCapThreshold: capBase * (1 - b.marketCap),
    moonshot: victoryMoonshotKnobs(state, balance),
  };
}

const DEVICE_CATS = new WeakMap<object, ReadonlySet<string>>();

/** Device categories (Closed Legacy, §14): hardware platforms (Game Console, Smartphone). Built once per GameData. */
function deviceCategories(data: GameData): ReadonlySet<string> {
  const cached = DEVICE_CATS.get(data.categories);
  if (cached) return cached;
  const set = new Set(data.categories.filter((c) => c.isPlatform && c.kind === 'hardware').map((c) => c.id));
  DEVICE_CATS.set(data.categories, set);
  return set;
}

/** The player's share of this tick's revenue of live device products (player + rivals); 0 when nobody sells one. */
export function deviceShareOf(state: GameState, data: GameData): number {
  const cats = deviceCategories(data);
  let mine = 0;
  for (const p of state.products) {
    if (!isLiveStage(p.stage) || !cats.has(p.categoryId)) continue;
    mine += p.last.revenue;
  }
  let all = mine;
  for (const r of state.rivals) for (const p of r.products) if (p.status === 'live' && cats.has(p.categoryId)) all += p.last.revenue;
  return all > 0 ? mine / all : 0;
}

const VICTORY_SHOTS = new WeakMap<object, readonly TechNode[]>();

/** Tech nodes that are victory moonshots (built once per GameData). */
function victoryShots(data: GameData): readonly TechNode[] {
  const cached = VICTORY_SHOTS.get(data.techTree);
  if (cached) return cached;
  const list = data.techTree.filter((n) => n.moonshot !== null && n.moonshot.victory !== null);
  VICTORY_SHOTS.set(data.techTree, list);
  return list;
}

/**
 * Victory moonshots a rival has not completed first: the best progress / current cost among those not owned
 * (`activeOnly`: only those in an active research slot, the front-runner lead of M27 §1.4).
 */
function moonshotMetricOf(state: GameState, ctx: ReadCtx, knobs: VictoryMoonshotKnobs, activeOnly = false): number {
  let best = 0;
  for (const n of victoryShots(ctx.data)) {
    const done = state.research.progress[n.id] ?? 0;
    if (done <= 0 || state.research.owned[n.id] !== undefined) continue;
    if (activeOnly && !state.research.active.includes(n.id)) continue;
    if (state.rivals.some((r) => r.owned[n.id] !== undefined)) continue;
    const cost = nodeCost(n, state.research, state.world.era, ctx.balance.research, ctx.diff, knobs);
    if (cost > 0) best = Math.max(best, done / cost);
  }
  return best;
}

/**
 * M35 (m35-leftovers.md part B): weeks of Dominance hold credit a week at margin x (the 5th-best share ÷ the bar):
 * clamp(1 + (x − 1) / band, −maxFade, maxRate). x = 1 → +1, 1 + band → +maxRate, 1 − band → 0 (paused), lower drains.
 */
export function dominanceRateOf(x: number, D: Readonly<{ band: number; maxRate: number; maxFade: number }>): number {
  if (!(D.band > 0)) return x >= 1 ? D.maxRate : -D.maxFade;
  return clamp(1 + (x - 1) / D.band, -D.maxFade, D.maxRate);
}

/**
 * M39 D4 (m39-living-market.md §D4): the next arming count: min(arm.weeks, weeks + 1) from minEra while the margin is at
 * least arm.margin, else 0. arm.weeks 0 = off (always armed, the M35 clock from minEra).
 */
export function nextDominanceArm(weeks: number, x: number, era: number, D: Readonly<{ minEra: number; arm: { margin: number; weeks: number } }>): number {
  if (D.arm.weeks <= 0) return 0;
  return era >= D.minEra && x >= D.arm.margin ? Math.min(D.arm.weeks, weeks + 1) : 0;
}

/** M39 D4: the Dominance clock runs (may gain credit) once the arming count reaches arm.weeks (always when it is 0). */
export function dominanceArmed(armWeeks: number, D: Readonly<{ arm: { weeks: number } }>): boolean {
  return armWeeks >= D.arm.weeks;
}

/** M35: the next Dominance hold credit: max(0, H + rate) from minEra, 0 before (an old integer count carries on as credit). */
export function nextDominanceWeeks(weeks: number, rate: number, era: number, minEra: number): number {
  return era >= minEra ? Math.max(0, weeks + rate) : 0;
}

/** This tick's victory metrics (pure; the victory step and the selectors share it). */
export function victoryMetrics(state: GameState, ctx: ReadCtx): VictoryMetrics {
  const V = ctx.balance.victory;
  const S = V.score;
  const era = state.world.era;
  const valuation = companyValue(state, ctx.balance);
  const isPublic = isPublicCompany(state);
  const bars = victoryBars(state, ctx.balance, ctx.diff);
  const marketCapHeld = era >= V.marketCap.minEra && (!V.marketCap.requirePublic || isPublic) && valuation >= bars.marketCapThreshold;

  let worldSize = 0;
  for (const id in state.market.segments) worldSize += state.market.segments[id]?.size ?? 0;
  const dominated: string[] = [];
  const ratios: number[] = [];
  const qualifying: number[] = [];
  let segmentsLed = 0;
  for (const id in state.market.segments) {
    const shares = state.market.segmentShares[id];
    const mine = shares?.[PLAYER_ID] ?? 0;
    if (shares && mine >= S.leadMinShare) {
      let top = true;
      for (const o in shares) if (o !== PLAYER_ID && (shares[o] ?? 0) > mine) top = false;
      if (top) segmentsLed += 1;
    }
    if ((state.market.segments[id]?.size ?? 0) < V.dominance.minSegmentFrac * worldSize) continue;
    ratios.push(Math.min(1, mine / bars.dominanceShare));
    qualifying.push(mine);
    if (mine >= bars.dominanceShare) dominated.push(id);
  }
  ratios.sort((a, b) => b - a);
  let sum = 0;
  for (let k = 0; k < Math.min(V.dominance.segments, ratios.length); k++) sum += ratios[k] ?? 0;
  const dominanceMetric = V.dominance.segments > 0 ? sum / V.dominance.segments : 0;
  const dominanceHeld = era >= V.dominance.minEra && dominated.length >= V.dominance.segments;
  // M35: the margin of the weakest of the top `segments` qualifying segments, and the hold clock's rate.
  qualifying.sort((a, b) => b - a);
  const s5 = V.dominance.segments > 0 ? (qualifying[V.dominance.segments - 1] ?? 0) : 0;
  const dominanceMargin = bars.dominanceShare > 0 ? s5 / bars.dominanceShare : 0;
  const dominanceArmWeeks = nextDominanceArm(state.victory.dominanceArmWeeks, dominanceMargin, era, V.dominance);
  const rate0 = era >= V.dominance.minEra ? dominanceRateOf(dominanceMargin, V.dominance) : 0;
  const dominanceRate = dominanceArmed(dominanceArmWeeks, V.dominance) ? rate0 : Math.min(0, rate0);

  const { thirdPartyFrac, hostedFrac, thirdPartyRevenue, firstPartyRevenue } = legacyRevenue(state, ctx.data, ctx.balance);
  return {
    valuation,
    isPublic,
    marketCapHeld,
    dominated,
    dominanceHeld,
    dominanceMetric,
    dominanceMargin,
    dominanceRate,
    dominanceArmWeeks,
    legacyShare: state.market.legacyShare[PLAYER_ID] ?? 0,
    thirdPartyFrac,
    hostedFrac,
    thirdPartyRevenue,
    firstPartyRevenue,
    deviceShare: deviceShareOf(state, ctx.data),
    legacyBars: bars.legacy,
    segmentsLed,
    moonshotMetric: moonshotMetricOf(state, ctx, bars.moonshot),
    activeMoonshotMetric: moonshotMetricOf(state, ctx, bars.moonshot, true),
    bars,
    worldSpend: worldSize,
  };
}

/** progress = w × min(1, metric) + (1 − w) × min(1, weeks / hold). */
function progressOf(metric: number, weeks: number, hold: number, w: number): number {
  const m = Math.min(1, Math.max(0, metric));
  const h = hold > 0 ? Math.min(1, Math.max(0, weeks / hold)) : 0;
  return w * m + (1 - w) * h;
}

/** The bars `legacyMetric` reads (a LegacyBars, or a subset in tests). */
export type LegacyMetricBars = Pick<LegacyBars, 'share' | 'minEcosystem' | 'deviceShare'>;

/**
 * Legacy progress metric: the weakest of the platform share, the ecosystem size and (Closed Legacy) the device
 * share, each against the bar that applies: min(legacyShare / share, ecosystem per year / minEcosystem,
 * deviceShareEma / deviceShare); a term whose bar is 0 counts as 1. `bars` defaults to the standard bars.
 */
export function legacyMetric(
  legacyShare: number,
  ecosystemEma: number,
  balance: DeepReadonly<Balance>,
  bars: LegacyMetricBars = { share: balance.victory.legacy.share, minEcosystem: balance.victory.legacy.minEcosystem, deviceShare: 0 },
  deviceShareEma = 0,
): number {
  const shareTerm = bars.share > 0 ? legacyShare / bars.share : 1;
  const ecoTerm = bars.minEcosystem > 0 ? (ecosystemEma * balance.time.weeksPerYear) / bars.minEcosystem : 1;
  const deviceTerm = bars.deviceShare > 0 ? deviceShareEma / bars.deviceShare : 1;
  return Math.min(shareTerm, ecoTerm, deviceTerm);
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * M37 (hooks-m37.md §2.1): the metric part of each path's progress, clamped to 0..1 (the first argument progressFrom
 * hands progressOf). The goal bar paces on it; progressFrom reads it, so both give identical numbers.
 */
export function pathMetrics(v: Readonly<VictoryState>, m: VictoryMetrics, balance: DeepReadonly<Balance>): Record<VictoryPath, number> {
  const V = balance.victory;
  const capMetric = (m.valuation / m.bars.marketCapThreshold) * (V.marketCap.requirePublic && !m.isPublic ? V.marketCap.privateProgressMult : 1);
  return {
    marketCap: clamp01(capMetric),
    dominance: clamp01(m.dominanceMetric),
    moonshot: clamp01(m.moonshotMetric),
    legacy: clamp01(legacyMetric(m.legacyShare, v.ecosystemEma, balance, m.legacyBars, v.deviceShareEma)),
  };
}

/** Per-path progress 0..1 from a tracker state and this tick's metrics (victory.md §3 step 2 "Progress"). */
export function progressFrom(v: Readonly<VictoryState>, m: VictoryMetrics, balance: DeepReadonly<Balance>): Record<VictoryPath, number> {
  const V = balance.victory;
  const w = V.progressMetricWeight;
  const b = m.bars;
  const pm = pathMetrics(v, m, balance);
  return {
    marketCap: progressOf(pm.marketCap, v.marketCapWeeks, V.marketCap.holdWeeks, w),
    dominance: progressOf(pm.dominance, v.dominanceWeeks, b.dominanceHold, w),
    moonshot: progressOf(pm.moonshot, 0, 0, w),
    legacy: progressOf(pm.legacy, v.legacyWeeks, b.legacyHold, w),
  };
}

/** Advances the trackers by one tick. */
export function trackVictory(state: GameState, m: VictoryMetrics, ctx: ReadCtx): VictoryState {
  const V = ctx.balance.victory;
  const v = state.victory;
  const alpha = ctx.balance.market.shareEma;
  const thirdPartyEma = v.thirdPartyEma + alpha * (m.thirdPartyFrac - v.thirdPartyEma);
  const hostedFracEma = v.hostedFracEma + alpha * (m.hostedFrac - v.hostedFracEma);
  // Integrated Legacy (§13): first-party software on the player's own platforms counts at firstPartyWeight (0 otherwise).
  const ecosystem = m.thirdPartyRevenue + m.legacyBars.firstPartyWeight * m.firstPartyRevenue;
  const ecosystemEma = v.ecosystemEma + alpha * (ecosystem - v.ecosystemEma);
  // Closed Legacy (§14): device share, tracked for every player; its bar is 0 (no condition) unless closed.
  const deviceShareEma = v.deviceShareEma + alpha * (m.deviceShare - v.deviceShareEma);
  const bars = m.legacyBars;
  const legacyHeld =
    state.world.era >= V.legacy.minEra &&
    m.legacyShare >= bars.share &&
    thirdPartyEma >= bars.minThirdParty &&
    deviceShareEma >= bars.deviceShare &&
    hostedFracEma >= V.legacy.minHostedFrac &&
    ecosystemEma * ctx.balance.time.weeksPerYear >= bars.minEcosystem;
  const s0 = v.stats;
  const stats: VictoryStats = {
    peakValuation: Math.max(s0.peakValuation, m.valuation),
    peakAnnualRevenue: Math.max(s0.peakAnnualRevenue, annualRevenueOf(state, ctx.balance)),
    segmentWeeksLed: s0.segmentWeeksLed + m.segmentsLed,
    peakLegacyShare: Math.max(s0.peakLegacyShare, m.legacyShare),
    peakDominated: Math.max(s0.peakDominated, m.dominated.length),
    moonshotsCompleted: moonshotsOwned(state, ctx.data),
    peakLead: s0.peakLead,
    peakProgress: s0.peakProgress,
  };
  const next: VictoryState = {
    ...v,
    marketCapWeeks: m.marketCapHeld ? v.marketCapWeeks + 1 : 0,
    dominanceWeeks: nextDominanceWeeks(v.dominanceWeeks, m.dominanceRate, state.world.era, V.dominance.minEra),
    dominanceArmWeeks: m.dominanceArmWeeks,
    dominated: m.dominated,
    legacyWeeks: legacyHeld ? v.legacyWeeks + 1 : 0,
    thirdPartyEma,
    hostedFracEma,
    ecosystemEma,
    deviceShareEma,
    stats,
  };
  // M28 C12: the best front-runner lead reached (the holds after this week's update), monotone.
  const lead = frontRunnerLead(next, m, ctx.balance);
  if (lead > stats.peakLead) stats.peakLead = lead;
  const progress = progressFrom(next, m, ctx.balance);
  // M30 L2: the near miss reads the best path's progress reached, monotone.
  stats.peakProgress = Math.max(stats.peakProgress, nearMissProgress(progress, m, state.world.era, ctx.balance));
  return { ...next, progress };
}

/**
 * M30 L2 (design-m30-a.md §1): the best victory path's progress now, for the near miss. Market Cap, Dominance and Legacy
 * count their Victory panel bar (progressFrom: 80% metric, 20% weeks held); a victory moonshot counts its research
 * fraction (progress / cost, the moonshot metric), since it has no hold. A path counts only from its minEra.
 */
export function nearMissProgress(progress: Readonly<Record<VictoryPath, number>>, m: Pick<VictoryMetrics, 'moonshotMetric'>, era: number, balance: DeepReadonly<Balance>): number {
  const V = balance.victory;
  let best = 0;
  if (era >= V.marketCap.minEra) best = Math.max(best, progress.marketCap);
  if (era >= V.dominance.minEra) best = Math.max(best, progress.dominance);
  if (era >= V.legacy.minEra) best = Math.max(best, progress.legacy);
  if (era >= V.moonshot.minEra) best = Math.max(best, Math.min(1, Math.max(0, m.moonshotMetric)));
  return Math.min(1, Math.max(0, best));
}

// --- era milestones and front-runner pressure (M27 §1.1, §1.4, midlate-game.md) -------------------------------

export const MILESTONE_LABEL: Readonly<Record<VictoryPath, string>> = {
  marketCap: 'Market cap',
  dominance: 'Dominance',
  moonshot: 'Moonshot',
  legacy: 'Legacy',
};

/** Fresh milestone state for a run starting in `startEra`: eras before it are skipped (scenario starts, §1.7). */
export function initialMilestones(balance: DeepReadonly<Balance>, startEra: number): MilestonesState {
  const M = balance.victory.milestones;
  // An era before the start era, or one whose target is null (no milestone that era), is skipped.
  const row = (path: VictoryPath): MilestoneStatus[] => {
    const out: MilestoneStatus[] = [];
    for (let e = M.fromEra; e <= M.toEra; e++) out.push(e < startEra || (M.targets[path][e - M.fromEra] ?? null) === null ? 'skipped' : 'open');
    return out;
  };
  const zero = (): Record<VictoryPath, number> => ({ marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 });
  return { status: { marketCap: row('marketCap'), dominance: row('dominance'), moonshot: row('moonshot'), legacy: row('legacy') }, weeks: zero(), bank: zero(), metric: zero(), era: startEra };
}

/** The player's research rate: Σ company.rpRate + Σ integration RP (RP/week). */
export function playerRpRate(state: Pick<GameState, 'company' | 'finance'>): number {
  let rp = 0;
  for (const d of DISCIPLINES) rp += state.company.rpRate[d];
  for (const it of state.finance.integrations) for (const d of DISCIPLINES) rp += it.rpRate[d];
  return rp;
}

/** The reference strong rival's RP now: refRp[E] × (refStartFrac + (1 − refStartFrac) × eraProgress). */
export function referenceRp(state: Pick<GameState, 'world'>, balance: DeepReadonly<Balance>): number {
  const R = balance.rivals;
  return eraAt(R.refRp, state.world.era) * (R.refStartFrac + (1 - R.refStartFrac) * state.world.eraProgress);
}

/**
 * The milestone metric per path (§1.1): Market Cap = value / world spend while public (else 0); Dominance =
 * segments dominated; Legacy = min(platform share / share bar, third party / its bar), or device share / its bar
 * for Closed Legacy (a bar of 0 counts as 1); Moonshot = the player's RP / the reference strong rival's.
 */
export function milestoneMetrics(state: GameState, v: Pick<VictoryState, 'thirdPartyEma' | 'deviceShareEma'>, m: VictoryMetrics, balance: DeepReadonly<Balance>): Record<VictoryPath, number> {
  const bars = m.legacyBars;
  const term = (x: number, bar: number): number => (bar > 0 ? x / bar : 1);
  const legacy = bars.closed ? term(v.deviceShareEma, bars.deviceShare) : Math.min(term(m.legacyShare, bars.share), term(v.thirdPartyEma, bars.minThirdParty));
  const ref = referenceRp(state, balance);
  return {
    marketCap: m.isPublic && m.worldSpend > 0 ? m.valuation / m.worldSpend : 0,
    dominance: m.dominated.length,
    moonshot: ref > 0 ? playerRpRate(state) / ref : 0,
    legacy,
  };
}

/** The milestone target of `path` in `era`, or null outside fromEra..toEra. */
export function milestoneTarget(balance: DeepReadonly<Balance>, path: VictoryPath, era: number): number | null {
  const M = balance.victory.milestones;
  if (era < M.fromEra || era > M.toEra) return null;
  return M.targets[path][era - M.fromEra] ?? null;
}

/**
 * Advances the milestone counters one week (§1.1 weekly logic): an era change resets every counter; in eras
 * fromEra..toEra each open path counts weeks at or above its target and turns `met` at holdWeeks. Returns the
 * new slice and the paths met this week.
 */
export function trackMilestones(state: GameState, v: VictoryState, m: VictoryMetrics, balance: DeepReadonly<Balance>): { milestones: MilestonesState; met: VictoryPath[] } {
  const M = balance.victory.milestones;
  const ms = v.milestones;
  const era = state.world.era;
  const metric = milestoneMetrics(state, v, m, balance);
  const fresh = ms.era !== era;
  const weeks: Record<VictoryPath, number> = { marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 };
  const idx = era - M.fromEra;
  let status = ms.status;
  const met: VictoryPath[] = [];
  for (const p of VICTORY_PATHS) {
    const target = milestoneTarget(balance, p, era);
    const st = status[p][idx];
    if (target === null || st === undefined || st === 'skipped') continue;
    const held = metric[p] >= target ? (fresh ? 0 : ms.weeks[p]) + 1 : 0;
    weeks[p] = held;
    if (held >= M.holdWeeks && st === 'open') {
      const row = status[p].slice();
      row[idx] = 'met';
      status = { ...status, [p]: row };
      met.push(p);
    }
  }
  return { milestones: { status, weeks, bank: ms.bank, metric, era }, met };
}

/**
 * Front-runner pressure (§1.4): from era frontRunner.minEra, max × clamp((lead − from) / (1 − from), 0, 1), where
 * lead is the best of the Dominance and Legacy holds against their banked lengths, the Market Cap hold, and a
 * victory moonshot in an active slot (progress / cost). 0 with no hold under way.
 */
export function frontRunnerPressure(state: GameState, v: Pick<VictoryState, 'dominanceWeeks' | 'legacyWeeks' | 'marketCapWeeks'>, m: Pick<VictoryMetrics, 'bars' | 'activeMoonshotMetric'>, balance: DeepReadonly<Balance>): number {
  const F = balance.rivals.frontRunner;
  if (state.world.era < F.minEra) return 0;
  const lead = frontRunnerLead(v, m, balance);
  const span = 1 - F.from;
  return span > 0 ? F.max * clamp((lead - F.from) / span, 0, 1) : lead >= F.from ? F.max : 0;
}

/** The lead front-runner pressure reads (§1.4), 0..1: the furthest hold or active victory moonshot. */
export function frontRunnerLead(v: Pick<VictoryState, 'dominanceWeeks' | 'legacyWeeks' | 'marketCapWeeks'>, m: Pick<VictoryMetrics, 'bars' | 'activeMoonshotMetric'>, balance: DeepReadonly<Balance>): number {
  const b = m.bars;
  const frac = (weeks: number, hold: number): number => (hold > 0 ? weeks / hold : 0);
  return Math.max(
    frac(v.dominanceWeeks, b.dominanceHold),
    frac(v.legacyWeeks, b.legacyHold),
    frac(v.marketCapWeeks, balance.victory.marketCap.holdWeeks),
    m.activeMoonshotMetric,
  );
}

/** The first victory path satisfied now, in V.order (null = none). `diff` is the run's row (legacyBarMult; absent → 1). */
export function wonPath(state: GameState, balance: DeepReadonly<Balance>, diff?: Readonly<Partial<Pick<DifficultyMods, 'legacyBarMult'>>>): VictoryPath | null {
  const V = balance.victory;
  const v = state.victory;
  const bars = victoryBars(state, balance, diff);
  for (const path of V.order) {
    switch (path) {
      case 'moonshot':
        if (state.research.victoryMoonshot !== null && state.world.era >= V.moonshot.minEra) return path;
        break;
      case 'marketCap':
        if (v.marketCapWeeks >= V.marketCap.holdWeeks) return path;
        break;
      case 'dominance':
        if (v.dominanceWeeks >= bars.dominanceHold) return path;
        break;
      case 'legacy':
        if (v.legacyWeeks >= bars.legacyHold) return path;
        break;
    }
  }
  return null;
}

const VICTORY_TEXT: Record<VictoryPath, string> = {
  moonshot: 'wins: the moonshot changed the world.',
  marketCap: 'wins: the most valuable company on Earth.',
  dominance: 'wins: it owns the markets it serves.',
  legacy: 'wins: the world builds on its platform.',
};

/** The tech-tree name of the victory moonshot the player achieved (log text). */
function moonshotName(state: GameState, data: GameData): string | null {
  const id = state.research.victoryMoonshot;
  if (id === null) return null;
  for (const n of techIndex(data).byId.values()) if (n.moonshot?.victory === id && state.research.owned[n.id] !== undefined) return n.name;
  return null;
}

/** One `good` log line per milestone met this week (the UI pauses on it). */
function logMilestonesMet(state: GameState, met: readonly VictoryPath[], balance: DeepReadonly<Balance>): GameState {
  const era = state.world.era;
  const M = balance.victory.milestones;
  const extra: LogEntry[] = met.map((p) => ({
    tick: state.tick,
    kind: 'good',
    text: `Milestone met: ${MILESTONE_LABEL[p]}, era ${String(era)} (held ${String(M.holdWeeks)} weeks).${M.shadow ? '' : ' Claim it to bank progress toward the path; every rival will hold a grudge.'}`,
  }));
  return { ...state, log: state.log.concat(extra) };
}

export const victorySystem: System = (state, ctx) => {
  if (state.status !== 'running') return state;
  const name = state.company.name;
  const tick = state.tick;

  // 1. Defeats first: you must be solvent and in charge to win.
  if (state.company.negativeCashWeeks >= ctx.balance.economy.bankruptWeeks) {
    return endRun(state, { kind: 'defeat', reason: 'bankruptcy', tick }, ctx, null, `${name} has run out of money and is bankrupt.`);
  }
  if (boardFiresFounder(state, ctx.balance)) {
    return endRun(state, { kind: 'defeat', reason: 'fired', tick }, ctx, null, `The board has fired you from ${name}.`);
  }

  // 2. Trackers, then the era milestones and front-runner pressure (M27 §1.1, §1.4).
  const metrics = victoryMetrics(state, ctx);
  const tracked = trackVictory(state, metrics, ctx);
  const ms = trackMilestones(state, tracked, metrics, ctx.balance);
  const pressure = frontRunnerPressure(state, tracked, metrics, ctx.balance);
  let s: GameState = { ...state, victory: { ...tracked, milestones: ms.milestones, pressure } };
  if (ms.met.length > 0) s = logMilestonesMet(s, ms.met, ctx.balance);

  // 3. Victories, first satisfied in order (M39 G: none in a weekly sprint, which ends at its deadline).
  const sprint = sprintOf(s) !== null;
  const path = sprint ? null : wonPath(s, ctx.balance, ctx.diff);
  if (path !== null) {
    const shot = path === 'moonshot' ? moonshotName(s, ctx.data) : null;
    const text = shot ? `${name} wins: ${shot} changed the world.` : `${name} ${VICTORY_TEXT[path]}`;
    return endRun(s, { kind: 'victory', path, tick }, ctx, null, text);
  }

  // 4. Timeout: reaching 2045-01-02 without a victory (M39 G: a sprint's deadline, runEndTick).
  if (tick + 1 < runEndTick(s, ctx.balance)) return s;
  const text = sprint ? `The sprint is over. ${name} is scored on its founder value.` : `The year is 2045. ${name} never quite conquered the world.`;
  return endRun(s, { kind: 'defeat', reason: 'timeout', tick }, ctx, null, text);
};
