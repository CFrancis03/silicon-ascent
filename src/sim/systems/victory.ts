// Pipeline step 10 — victory/defeat (docs/specs/victory.md §3) and the shared terminal transition `endRun`.
// Order: defeats first (bankruptcy, fired), then the path trackers (Market Cap, Dominance, Legacy, stats,
// progress), then victories in BALANCE.victory.order, then the 2045 timeout (a victory on the final tick
// still counts). One pass over segments and live products per tick.
import { annualRevenueOf, boardFiresFounder, companyValue, isPublicCompany } from '../financeLink';
import * as logModule from '../log';
import * as productsModule from '../products';
import * as researchModule from '../research';
import { moonshotsOwned, scoreRun } from '../score';
import type {
  Balance,
  DeepReadonly,
  GameData,
  GameState,
  LogKind,
  Outcome,
  System,
  TechNode,
  TickContext,
  VictoryPath,
  VictoryState,
  VictoryStats,
} from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { appendLog } = logModule;
const { PLAYER_ID, isLiveStage } = productsModule;
const { nodeCost, techIndex } = researchModule;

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
  /** Segments dominated this tick (share ≥ V.dominance.share in a segment ≥ minSegmentFrac of world spend). */
  dominated: string[];
  dominanceHeld: boolean;
  /** Σ over the top `segments` qualifying segments of min(1, share / V.dominance.share), ÷ segments. */
  dominanceMetric: number;
  legacyShare: number;
  /** This tick's raw third-party fraction of revenue hosted on the player's platforms, and hosted-category share of all revenue. */
  thirdPartyFrac: number;
  hostedFrac: number;
  /** This tick's third-party revenue on the player's platforms, $/week (the ecosystem the Legacy path measures). */
  thirdPartyRevenue: number;
  /** This tick's revenue of the player's own products hosted on its own live platforms, $/week. */
  firstPartyRevenue: number;
  /** The Legacy bars that apply to the player (Integrated Legacy with the integrated doctrine, victory.md §13). */
  legacyBars: LegacyBars;
  /** Segments where the player has the top share and at least score.leadMinShare. */
  segmentsLed: number;
  /** Best progress / cost over victory moonshots the player could still win with. */
  moonshotMetric: number;
}

/**
 * Legacy-path revenue fractions this tick (victory.md §3 step 2), from the market step's totals: revenue hosted
 * on the player's platforms (market.hostedRevenue) less the player's own products on them = third-party; all
 * hosted-category revenue (market.hostedTotal) over all live-product revenue (market.revenueAll).
 */
function legacyRevenue(state: GameState): { thirdPartyFrac: number; hostedFrac: number; thirdPartyRevenue: number; firstPartyRevenue: number } {
  const mkt = state.market;
  const onPlayer = mkt.hostedRevenue[PLAYER_ID] ?? 0;
  let own = 0;
  if (onPlayer > 0) {
    const ps = state.products;
    for (const p of ps) {
      if (p.platformId === null || !isLiveStage(p.stage)) continue;
      const host = ps.find((h) => h.id === p.platformId);
      if (host && isLiveStage(host.stage)) own += p.last.revenue;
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

/** The Legacy share bar and first-party ecosystem weight that apply to the player (victory.md §13). */
export interface LegacyBars {
  /** The player owns `legacy.integrated.doctrine` (Vertical Integration): Integrated Legacy applies. */
  integrated: boolean;
  /** legacyShare must reach this (legacy.integrated.share when integrated, else legacy.share). */
  share: number;
  /** thirdPartyEma must reach this (legacy.integrated.minThirdParty when integrated, else legacy.minThirdParty). */
  minThirdParty: number;
  /** Share of the player's own software on its own platforms that counts toward the ecosystem (0 unless integrated). */
  firstPartyWeight: number;
}

/** Integrated Legacy (victory.md §13): a player who owns the integrated doctrine gets its share bar and first-party credit. */
export function legacyBars(state: GameState, balance: DeepReadonly<Balance>): LegacyBars {
  const L = balance.victory.legacy;
  const integrated = state.research.owned[L.integrated.doctrine] !== undefined;
  return integrated
    ? { integrated, share: L.integrated.share, minThirdParty: L.integrated.minThirdParty, firstPartyWeight: L.integrated.firstPartyWeight }
    : { integrated, share: L.share, minThirdParty: L.minThirdParty, firstPartyWeight: 0 };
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

/** Victory moonshots a rival has not completed first: the best progress / current cost among those not owned. */
function moonshotMetricOf(state: GameState, ctx: ReadCtx): number {
  let best = 0;
  for (const n of victoryShots(ctx.data)) {
    const done = state.research.progress[n.id] ?? 0;
    if (done <= 0 || state.research.owned[n.id] !== undefined) continue;
    if (state.rivals.some((r) => r.owned[n.id] !== undefined)) continue;
    const cost = nodeCost(n, state.research, state.world.era, ctx.balance.research, ctx.diff, ctx.balance.victory.moonshot);
    if (cost > 0) best = Math.max(best, done / cost);
  }
  return best;
}

/** This tick's victory metrics (pure; the victory step and the selectors share it). */
export function victoryMetrics(state: GameState, ctx: ReadCtx): VictoryMetrics {
  const V = ctx.balance.victory;
  const S = V.score;
  const era = state.world.era;
  const valuation = companyValue(state, ctx.balance);
  const isPublic = isPublicCompany(state);
  const marketCapHeld = era >= V.marketCap.minEra && (!V.marketCap.requirePublic || isPublic) && valuation >= V.marketCap.threshold;

  let worldSize = 0;
  for (const id in state.market.segments) worldSize += state.market.segments[id]?.size ?? 0;
  const dominated: string[] = [];
  const ratios: number[] = [];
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
    ratios.push(Math.min(1, mine / V.dominance.share));
    if (mine >= V.dominance.share) dominated.push(id);
  }
  ratios.sort((a, b) => b - a);
  let sum = 0;
  for (let k = 0; k < Math.min(V.dominance.segments, ratios.length); k++) sum += ratios[k] ?? 0;
  const dominanceMetric = V.dominance.segments > 0 ? sum / V.dominance.segments : 0;
  const dominanceHeld = era >= V.dominance.minEra && dominated.length >= V.dominance.segments;

  const { thirdPartyFrac, hostedFrac, thirdPartyRevenue, firstPartyRevenue } = legacyRevenue(state);
  return {
    valuation,
    isPublic,
    marketCapHeld,
    dominated,
    dominanceHeld,
    dominanceMetric,
    legacyShare: state.market.legacyShare[PLAYER_ID] ?? 0,
    thirdPartyFrac,
    hostedFrac,
    thirdPartyRevenue,
    firstPartyRevenue,
    legacyBars: legacyBars(state, ctx.balance),
    segmentsLed,
    moonshotMetric: moonshotMetricOf(state, ctx),
  };
}

/** progress = w × min(1, metric) + (1 − w) × min(1, weeks / hold). */
function progressOf(metric: number, weeks: number, hold: number, w: number): number {
  const m = Math.min(1, Math.max(0, metric));
  const h = hold > 0 ? Math.min(1, Math.max(0, weeks / hold)) : 0;
  return w * m + (1 - w) * h;
}

/**
 * Legacy progress metric: the weaker of the platform share and the ecosystem size, each against its target
 * (min(legacyShare / share, ecosystem per year / minEcosystem); the ecosystem term is 1 when the knob is 0).
 * `shareBar` is the share target that applies (legacy.share, or legacy.integrated.share for Integrated Legacy).
 */
export function legacyMetric(legacyShare: number, ecosystemEma: number, balance: DeepReadonly<Balance>, shareBar: number = balance.victory.legacy.share): number {
  const L = balance.victory.legacy;
  const shareTerm = shareBar > 0 ? legacyShare / shareBar : 1;
  const ecoTerm = L.minEcosystem > 0 ? (ecosystemEma * balance.time.weeksPerYear) / L.minEcosystem : 1;
  return Math.min(shareTerm, ecoTerm);
}

/** Per-path progress 0..1 from a tracker state and this tick's metrics (victory.md §3 step 2 "Progress"). */
export function progressFrom(v: Readonly<VictoryState>, m: VictoryMetrics, balance: DeepReadonly<Balance>): Record<VictoryPath, number> {
  const V = balance.victory;
  const w = V.progressMetricWeight;
  const capMetric = (m.valuation / V.marketCap.threshold) * (V.marketCap.requirePublic && !m.isPublic ? V.marketCap.privateProgressMult : 1);
  return {
    marketCap: progressOf(capMetric, v.marketCapWeeks, V.marketCap.holdWeeks, w),
    dominance: progressOf(m.dominanceMetric, v.dominanceWeeks, V.dominance.holdWeeks, w),
    moonshot: progressOf(m.moonshotMetric, 0, 0, w),
    legacy: progressOf(legacyMetric(m.legacyShare, v.ecosystemEma, balance, m.legacyBars.share), v.legacyWeeks, V.legacy.holdWeeks, w),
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
  const legacyHeld =
    state.world.era >= V.legacy.minEra &&
    m.legacyShare >= m.legacyBars.share &&
    thirdPartyEma >= m.legacyBars.minThirdParty &&
    hostedFracEma >= V.legacy.minHostedFrac &&
    ecosystemEma * ctx.balance.time.weeksPerYear >= V.legacy.minEcosystem;
  const s0 = v.stats;
  const stats: VictoryStats = {
    peakValuation: Math.max(s0.peakValuation, m.valuation),
    peakAnnualRevenue: Math.max(s0.peakAnnualRevenue, annualRevenueOf(state, ctx.balance)),
    segmentWeeksLed: s0.segmentWeeksLed + m.segmentsLed,
    peakLegacyShare: Math.max(s0.peakLegacyShare, m.legacyShare),
    peakDominated: Math.max(s0.peakDominated, m.dominated.length),
    moonshotsCompleted: moonshotsOwned(state, ctx.data),
  };
  const next: VictoryState = {
    ...v,
    marketCapWeeks: m.marketCapHeld ? v.marketCapWeeks + 1 : 0,
    dominanceWeeks: m.dominanceHeld ? v.dominanceWeeks + 1 : 0,
    dominated: m.dominated,
    legacyWeeks: legacyHeld ? v.legacyWeeks + 1 : 0,
    thirdPartyEma,
    hostedFracEma,
    ecosystemEma,
    stats,
  };
  return { ...next, progress: progressFrom(next, m, ctx.balance) };
}

/** The first victory path satisfied now, in V.order (null = none). */
export function wonPath(state: GameState, balance: DeepReadonly<Balance>): VictoryPath | null {
  const V = balance.victory;
  const v = state.victory;
  for (const path of V.order) {
    switch (path) {
      case 'moonshot':
        if (state.research.victoryMoonshot !== null && state.world.era >= V.moonshot.minEra) return path;
        break;
      case 'marketCap':
        if (v.marketCapWeeks >= V.marketCap.holdWeeks) return path;
        break;
      case 'dominance':
        if (v.dominanceWeeks >= V.dominance.holdWeeks) return path;
        break;
      case 'legacy':
        if (v.legacyWeeks >= V.legacy.holdWeeks) return path;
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

  // 2. Trackers.
  const metrics = victoryMetrics(state, ctx);
  const s: GameState = { ...state, victory: trackVictory(state, metrics, ctx) };

  // 3. Victories, first satisfied in order.
  const path = wonPath(s, ctx.balance);
  if (path !== null) {
    const shot = path === 'moonshot' ? moonshotName(s, ctx.data) : null;
    const text = shot ? `${name} wins: ${shot} changed the world.` : `${name} ${VICTORY_TEXT[path]}`;
    return endRun(s, { kind: 'victory', path, tick }, ctx, null, text);
  }

  // 4. Timeout: reaching 2045-01-02 without a victory.
  if (tick + 1 < ctx.balance.time.endTick) return s;
  return endRun(s, { kind: 'defeat', reason: 'timeout', tick }, ctx, null, `The year is 2045. ${name} never quite conquered the world.`);
};
