// M37 hooks (docs/specs/hooks-m37.md §2, §3): the next goal bar and the year-end report card. Pure selectors over
// GameState (plus the UI's goal-pace samples): not tick systems, never change state, not in the rules hash. No new
// state: every figure is read from slices the sim already keeps. Display knobs live in ALERTS.hooks.
import { ALERTS, BALANCE } from '../data/balance';
import type { AlertKnobs, Balance } from '../data/balance';
import { advise, garageGoals, garageGoalsApply } from './advisor';
import type { AdviceScreen, AdvisorCtx, GoalId } from './advisor';
import { tickOfYear } from './calendar';
import { eraOutlook } from './eraExplain';
import { fmtMoney, fmtPct } from './figures';
import { claimPreview, milestoneCards, milestonesVisible } from './milestones';
import { PLAYER_ID, isLiveStage } from './products';
import { marketHistoryAll } from './selectors';
import { calmFounderWealth, sprintPoints } from './score';
import { runEndTick, sprintOf } from './sprint';
import { MILESTONE_LABEL, pathMetrics, victoryMetrics } from './systems/victory';
import { victoryPaths, victoryReach } from './victorySelectors';
import type { DeepReadonly, GameState, VictoryPath } from './types';

export type GoalKnobs = AlertKnobs['hooks']['goal'];
export type YearKnobs = AlertKnobs['hooks']['year'];

// --- next goal bar (§2) ------------------------------------------------------------------------------------------

export type GoalSource = 'garage' | 'sprint' | 'milestone' | 'victory' | 'era';

export interface GoalCandidate {
  /** 'garage:<goal>' | 'milestone:<path>:<era>' | 'victory:<path>' | 'era:<n>' (n = the era it leads to). */
  key: string;
  source: GoalSource;
  /** ≤ maxLabelWords words, numbers from the selector: "Era 3 Dominance milestone: 1 of 2 segments". */
  label: string;
  /** 0..1, what the bar fills to. */
  meter: number;
  /** 0..1, the value the pace is measured on (the "reach" part). */
  paced: number;
  /** Weeks of hold still needed after reaching (0 = none). */
  holdLeft: number;
  /** The state's own clock (holds, era window), when it has one. */
  exactEta: number | null;
  /** The state's own clock is not moving (Dominance credit with rate ≤ 0): the pace reads 'stalled'. */
  stalled: boolean;
  /** Milestone and victory goals: their path (the last tie-break, BALANCE.victory.order). */
  path: VictoryPath | null;
  /** Era goal only: weeks to the earliest and the latest start of the next era (§2.2 step 5). */
  eraWindow: { earliest: number; latest: number } | null;
  screen: AdviceScreen;
  focus: string | null;
}

/** Goal key → its samples, oldest first (the UI's ring buffer, display memory only). */
export type GoalSamples = Readonly<Record<string, readonly { tick: number; v: number }[]>>;
/** Weeks to go; null = pace unknown yet ("Judging your pace…"). */
export type GoalEta = number | 'stalled' | 'too-slow' | null;
export interface NextGoal extends GoalCandidate {
  eta: GoalEta;
}

const SOURCE_ORDER: Readonly<Record<GoalSource, number>> = { garage: 0, sprint: 1, milestone: 2, victory: 3, era: 4 };
/** Whole weeks up, ignoring float noise (0.1 / 0.01 is 10.000000000000002 in binary). */
const ceilWeeks = (x: number): number => Math.ceil(x - 1e-9);
const clamp01 = (x: number): number => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
const pctText = (x: number): string => fmtPct(clamp01(x));
const PATH_NAME: Readonly<Record<VictoryPath, string>> = { marketCap: 'Market Cap', dominance: 'Dominance', moonshot: 'Moonshot', legacy: 'Legacy' };

function garageCandidate(state: GameState, garageDone: readonly GoalId[]): GoalCandidate | null {
  if (!garageGoalsApply(state)) return null;
  const goals = garageGoals(state);
  if (goals.length === 0) return null;
  const latched = new Set(garageDone);
  const done = goals.filter((g) => g.met || latched.has(g.id)).length;
  const next = goals.find((g) => !g.met && !latched.has(g.id));
  if (!next) return null;
  const frac = done / goals.length;
  const sell = next.id === 'sell' ? clamp01(state.company.revenueLastWeek / ALERTS.checklist.sellWeekly) : frac;
  return {
    key: `garage:${next.id}`,
    source: 'garage',
    label: next.label,
    meter: sell,
    paced: sell,
    holdLeft: 0,
    exactEta: null,
    stalled: false,
    path: null,
    eraWindow: null,
    screen: next.screen,
    focus: next.focus,
  };
}

function milestoneCandidates(state: GameState, ctx: AdvisorCtx): GoalCandidate[] {
  if (!milestonesVisible(state, ctx.balance)) return [];
  const era = state.world.era;
  const out: GoalCandidate[] = [];
  for (const c of milestoneCards(state, ctx)) {
    const target = c.target;
    if (target === null || !(target > 0)) continue;
    if (c.eras.find((e) => e.era === era)?.status !== 'open') continue;
    const meter = clamp01(c.value / target);
    const reached = c.value >= target;
    const holdLeft = reached ? Math.max(0, c.holdWeeks - c.weeks) : c.holdWeeks;
    const name = `Era ${String(era)} ${MILESTONE_LABEL[c.path]} milestone`;
    const label = reached
      ? `Hold ${name}: ${String(c.weeks)} of ${String(c.holdWeeks)} weeks`
      : c.path === 'dominance'
        ? `${name}: ${String(Math.floor(c.value))} of ${String(target)} segments`
        : `${name}: ${pctText(meter)} of target`;
    out.push({
      key: `milestone:${c.path}:${String(era)}`,
      source: 'milestone',
      label,
      meter,
      paced: meter,
      holdLeft,
      exactEta: reached ? holdLeft : null,
      stalled: false,
      path: c.path,
      eraWindow: null,
      screen: 'dashboard',
      focus: 'next-goals',
    });
  }
  return out;
}

function victoryCandidates(state: GameState, ctx: AdvisorCtx): GoalCandidate[] {
  const era = state.world.era;
  const reach = victoryReach(state, ctx);
  const m = victoryMetrics(state, ctx);
  const pm = pathMetrics(state.victory, m, ctx.balance);
  const out: GoalCandidate[] = [];
  for (const view of victoryPaths(state, ctx)) {
    const path = view.path;
    if (era < view.minEra || !reach.paths[path].open) continue;
    const base = { key: `victory:${path}`, source: 'victory' as const, path, eraWindow: null, screen: 'dashboard' as const, focus: 'victory-panel' };
    const meter = clamp01(view.progress);
    const paced = pm[path];
    if (path === 'moonshot') {
      const shot = view.moonshot;
      if (!shot) continue;
      out.push({
        ...base,
        label: `${shot.name} moonshot ${pctText(shot.fraction)} (${pctText(shot.chance)} chance)`,
        meter: clamp01(shot.fraction),
        paced,
        holdLeft: 0,
        exactEta: null,
        stalled: false,
      });
      continue;
    }
    if (path === 'dominance') {
      const clock = view.dominanceClock ?? { margin: 0, rate: 0, credit: 0 };
      const left = Math.max(0, view.holdWeeks - clock.credit);
      const running = clock.credit > 0 || clock.rate > 0;
      out.push({
        ...base,
        label: running
          ? `Hold Dominance: ${String(view.weeks)} of ${String(view.holdWeeks)} weeks`
          : `Dominance: ${String(m.dominated.length)} of ${String(ctx.balance.victory.dominance.segments)} segments at ${fmtPct(m.bars.dominanceShare)}+`,
        meter,
        paced,
        holdLeft: running ? 0 : left,
        exactEta: running && clock.rate > 0 ? ceilWeeks(left / clock.rate) : null,
        stalled: running && !(clock.rate > 0),
      });
      continue;
    }
    // Market Cap and Legacy: a consecutive-weeks hold.
    const holding = view.holding && view.weeks > 0;
    const left = Math.max(0, view.holdWeeks - view.weeks);
    const label = holding
      ? `Hold ${PATH_NAME[path]}: ${String(view.weeks)} of ${String(view.holdWeeks)} weeks`
      : path === 'marketCap'
        ? `Market Cap: ${fmtMoney(m.valuation)} of ${fmtMoney(m.bars.marketCapThreshold)}`
        : `Legacy: ${pctText(paced)} of the way to the bars`;
    out.push({
      ...base,
      label,
      meter,
      paced,
      holdLeft: holding ? left : view.holdWeeks,
      exactEta: holding ? left : null,
      stalled: false,
    });
  }
  return out;
}

function eraCandidate(state: GameState, ctx: AdvisorCtx): GoalCandidate | null {
  const W = ctx.balance.world;
  const era = state.world.era;
  if (era >= W.eraCount) return null;
  const o = eraOutlook(state, ctx.data, ctx.balance);
  if (o.windowYears === null || o.nextName === null) return null;
  const latest = Math.max(0, tickOfYear(o.windowYears[1], ctx.balance.time.epoch) - state.tick);
  const paced = clamp01(o.techFrac);
  return {
    key: `era:${String(era + 1)}`,
    source: 'era',
    label: `${o.nextName}: ${pctText(paced)} of the tech target`,
    meter: clamp01(o.meter),
    paced,
    holdLeft: 0,
    exactEta: o.techFrac >= 1 ? o.weeksToEarliest : null,
    stalled: false,
    path: null,
    eraWindow: { earliest: o.weeksToEarliest, latest },
    screen: 'tech',
    focus: 'tech-graph',
  };
}

/** M39 G: a weekly sprint's standing (null outside a sprint). */
export interface SprintStatus {
  /** Calm founder wealth now (the score's measure), $. */
  wealth: number;
  target: number;
  /** wealth / target. */
  ratio: number;
  /** The score the run would get if it ended now (not fired): round(pts × log2(1 + ratio)). */
  points: number;
  /** The next founder-value step: target × (2^k − 1), the first above `wealth` (k ≥ 1; each step is +pts points). */
  nextGoal: number;
  nextPoints: number;
  endTick: number;
  weeksLeft: number;
  /** Sprint year now (1-based, capped at `years`) and the sprint's length in years. */
  year: number;
  years: number;
}

/** M39 G: where a weekly sprint stands now (wealth against the target, the next score step, the clock). */
export function sprintStatus(state: GameState, balance: DeepReadonly<Balance> = BALANCE): SprintStatus | null {
  const sp = sprintOf(state);
  if (sp === null) return null;
  const S = balance.victory.score;
  const wpy = balance.time.weeksPerYear;
  const wealth = calmFounderWealth(state, balance);
  const ratio = sp.target > 0 ? wealth / sp.target : 0;
  const k = Math.max(1, Math.floor(Math.log2(1 + Math.max(0, ratio))) + 1);
  const nextGoal = sp.target * (2 ** k - 1);
  const weeks = Math.max(1, sp.endTick - state.meta.startTick);
  const years = Math.max(1, Math.round(weeks / wpy));
  return {
    wealth,
    target: sp.target,
    ratio,
    points: Math.round(sprintPoints(wealth, sp.target, 1, S)),
    nextGoal,
    nextPoints: Math.round(sprintPoints(nextGoal, sp.target, 1, S)),
    endTick: sp.endTick,
    weeksLeft: Math.max(0, sp.endTick - state.tick),
    year: Math.min(years, Math.floor((state.tick - state.meta.startTick) / wpy) + 1),
    years,
  };
}

/** M39 G: the sprint goal (the bar's first candidate in a sprint): founder value against the next score step. */
function sprintCandidate(state: GameState, ctx: AdvisorCtx): GoalCandidate | null {
  const st = sprintStatus(state, ctx.balance);
  if (st === null) return null;
  const meter = clamp01(st.wealth / st.nextGoal);
  return {
    key: `sprint:${String(st.nextGoal)}`,
    source: 'sprint',
    label: `Sprint: ${fmtMoney(st.wealth)} of ${fmtMoney(st.nextGoal)} founder value`,
    meter,
    paced: meter,
    holdLeft: 0,
    exactEta: null,
    stalled: false,
    path: null,
    eraWindow: null,
    screen: 'finance',
    focus: null,
  };
}

/**
 * Every goal in reach now (§2.1): the first open garage goal (which overrides the rest), this era's open milestones,
 * the victory paths that can still finish and the next era. `garageDone` = the UI's latched garage goal ids. M39 G: a
 * weekly sprint leads with its sprint goal and has no victory paths.
 */
export function goalCandidates(state: GameState, ctx: AdvisorCtx, garageDone: readonly GoalId[] = []): GoalCandidate[] {
  if (state.status !== 'running') return [];
  const garage = garageCandidate(state, garageDone);
  if (garage) return [garage];
  const sprint = sprintCandidate(state, ctx);
  const out = sprint !== null ? [sprint, ...milestoneCandidates(state, ctx)] : [...milestoneCandidates(state, ctx), ...victoryCandidates(state, ctx)];
  const era = eraCandidate(state, ctx);
  if (era) out.push(era);
  return out;
}

/**
 * Weeks to go for one candidate at `tick` (§2.2): the exact clock if any; else the pace over the oldest sample within
 * paceWeeks (null while under minPaceWeeks of samples), plus the hold still needed; an era clamped to its window;
 * 'too-slow' past the run's end.
 */
export function paceEta(c: GoalCandidate, samples: GoalSamples, tick: number, weeksLeft: number, k: GoalKnobs = ALERTS.hooks.goal): GoalEta {
  let eta: GoalEta;
  if (c.exactEta !== null) eta = c.exactEta;
  else if (c.stalled) eta = 'stalled';
  else {
    const S = samples[c.key] ?? [];
    const first = S.find((s) => s.tick >= tick - k.paceWeeks && s.tick <= tick);
    if (!first || tick - first.tick < k.minPaceWeeks) eta = null;
    else {
      const rate = (c.paced - first.v) / (tick - first.tick);
      eta = rate > 0 ? ceilWeeks((1 - c.paced) / rate) + c.holdLeft : 'stalled';
    }
    // The next era comes by its window's end regardless of tech, and never before its start.
    if (c.eraWindow !== null && eta !== null) {
      const step4 = eta === 'stalled' ? Number.POSITIVE_INFINITY : eta;
      eta = Math.min(Math.max(c.eraWindow.earliest, step4), c.eraWindow.latest);
    }
  }
  if (typeof eta === 'number' && eta > weeksLeft) return 'too-slow';
  return eta;
}

const ETA_GROUP = (e: GoalEta): number => (typeof e === 'number' ? 0 : e === null ? 1 : e === 'stalled' ? 2 : 3);

/**
 * §2.3 steps 2–3: drops what is not in motion (meter 0 and no exact clock; the era goal unless within eraHorizonWeeks
 * or the only one left) and sorts: numeric eta ascending, then unknown, stalled, too slow (those by meter, highest
 * first); ties by source (milestone, victory, era), then BALANCE.victory.order.
 */
export function rankGoals(goals: readonly NextGoal[], k: GoalKnobs = ALERTS.hooks.goal, order: readonly VictoryPath[] = BALANCE.victory.order): NextGoal[] {
  const moving = goals.filter((g) => !(g.meter === 0 && g.exactEta === null));
  const others = moving.filter((g) => g.source !== 'era');
  const kept = moving.filter((g) => g.source !== 'era' || (typeof g.eta === 'number' && g.eta <= k.eraHorizonWeeks) || others.length === 0);
  const pathRank = (g: NextGoal): number => (g.path === null ? order.length : order.indexOf(g.path));
  return [...kept].sort((a, b) => {
    const ga = ETA_GROUP(a.eta);
    const gb = ETA_GROUP(b.eta);
    if (ga !== gb) return ga - gb;
    if (ga === 0) {
      const d = (a.eta as number) - (b.eta as number);
      if (d !== 0) return d;
    } else if (a.meter !== b.meter) return b.meter - a.meter;
    return SOURCE_ORDER[a.source] - SOURCE_ORDER[b.source] || pathRank(a) - pathRank(b);
  });
}

/** Etas for a candidate list at the state's tick (the UI computes the candidates once and shares them). */
export function withEtas(state: GameState, ctx: AdvisorCtx, cands: readonly GoalCandidate[], samples: GoalSamples, k: GoalKnobs = ALERTS.hooks.goal): NextGoal[] {
  const weeksLeft = runEndTick(state, ctx.balance) - state.tick;
  return cands.map((c) => ({ ...c, eta: paceEta(c, samples, state.tick, weeksLeft, k) }));
}

/**
 * The one goal the bar shows from a candidate list (§2.3): a garage goal first, then (M39 G) a sprint's goal, else the
 * best ranked; null = none.
 */
export function pickGoal(goals: readonly NextGoal[], k: GoalKnobs = ALERTS.hooks.goal): NextGoal | null {
  const garage = goals.find((g) => g.source === 'garage');
  if (garage) return garage;
  const sprint = goals.find((g) => g.source === 'sprint');
  if (sprint) return sprint;
  return rankGoals(goals, k)[0] ?? null;
}

export interface ClaimGoal {
  path: VictoryPath;
  era: number;
  /** "Claim: Moonshot era 3 → cost −4%, +8 weeks of research (rivals angry)". */
  label: string;
}

const CLAIM_WHAT: Readonly<Record<VictoryPath, string>> = { marketCap: 'bar', dominance: 'hold', legacy: 'hold', moonshot: 'cost' };

/** The claim line of `path`'s era-`era` milestone (M39 E3): what the bank lowers, the research burst, the grudge. */
export function claimLabel(state: GameState, path: VictoryPath, era: number, ctx: Pick<AdvisorCtx, 'balance' | 'diff'>): string {
  const p = claimPreview(state, path, ctx.balance, ctx.diff);
  const pct = p.barBefore > 0 ? Math.round(100 * (1 - p.barAfter / p.barBefore)) : 0;
  const weeks = ctx.balance.victory.milestones.claimRpWeeks;
  const burst = weeks > 0 ? `, +${String(weeks)} weeks of research` : '';
  return `Claim: ${PATH_NAME[path]} era ${String(era)} → ${CLAIM_WHAT[path]} −${String(pct)}%${burst} (rivals angry)`;
}

/**
 * M39 E3 (m39-living-market.md §E3): a met, unclaimed milestone outranks every other goal-bar candidate. The first
 * claimable one in BALANCE.victory.order, or null.
 */
export function claimGoal(state: GameState, ctx: AdvisorCtx): ClaimGoal | null {
  if (state.status !== 'running') return null;
  for (const c of milestoneCards(state, ctx)) {
    const era = c.claimable[0];
    if (era !== undefined) return { path: c.path, era, label: claimLabel(state, c.path, era, ctx) };
  }
  return null;
}

/** The nearest goal and its weeks to go (§2). Null = nothing in motion (the bar reads "Pick a path"). */
export function nextGoal(state: GameState, ctx: AdvisorCtx, samples: GoalSamples, garageDone: readonly GoalId[] = [], k: GoalKnobs = ALERTS.hooks.goal): NextGoal | null {
  return pickGoal(withEtas(state, ctx, goalCandidates(state, ctx, garageDone), samples, k), k);
}

// --- year-end report card (§3) -----------------------------------------------------------------------------------

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';
export interface YearProduct {
  id: string;
  name: string;
  /** This week's contribution: revenue + fees − COGS − marketing, $/week. */
  perWeek: number;
  /** Launched within the year. */
  isNew: boolean;
}
export interface YearGrade {
  letter: Grade;
  score: number;
  parts: Record<'revenue' | 'profit' | 'share' | 'rank', number>;
}
export interface YearReport {
  /** T: the first tick after the year (a multiple of weeksPerYear); the year is weeks T − 52 … T − 1. */
  endTick: number;
  /** ceil((T − startTick) / 52). */
  yearNo: number;
  /** Weeks of the year the run played (≤ 52; fewer for a first year off the grid). */
  weeks: number;
  revenue: { now: number; prev: number | null };
  profit: { now: number; prev: number | null };
  /** The player's size-weighted market share over the year. */
  share: { now: number; prev: number | null };
  /** Place by that share among the player and every rival with a share (`of`); `ahead` = the owner one place up. */
  rank: { now: number; prev: number | null; of: number; ahead: string | null };
  best: YearProduct | null;
  worst: YearProduct | null;
  advice: string | null;
  /** Null before the second full year (§3.3). */
  grade: YearGrade | null;
}

/** The latest year end T (≤ tick), or null while fewer than minWeeks of it were played. */
export function latestYearEnd(state: GameState, k: YearKnobs = ALERTS.hooks.year, balance: DeepReadonly<Balance> = BALANCE): number | null {
  const wpy = balance.time.weeksPerYear;
  const T = Math.floor(state.tick / wpy) * wpy;
  return T - state.meta.startTick < k.minWeeks ? null : T;
}

function quarterSums(state: GameState, from: number, to: number): { revenue: number; profit: number; count: number } {
  let revenue = 0;
  let profit = 0;
  let count = 0;
  for (const q of state.finance.quarters) {
    if (q.endTick < from || q.endTick > to) continue;
    revenue += q.revenue;
    profit += q.netIncome;
    count += 1;
  }
  return { revenue, profit, count };
}

/**
 * Size-weighted share per owner over the history samples with from ≤ tick ≤ to (§3.2):
 * S_o = Σ_t Σ_seg share × size / Σ_t Σ_seg size. Owners absent from a segment count 0 there.
 */
export function windowShares(state: GameState, from: number, to: number, balance: DeepReadonly<Balance> = BALANCE): Record<string, number> {
  const hist = marketHistoryAll(state, balance);
  const num: Record<string, number> = {};
  let den = 0;
  for (const id in hist) {
    const h = hist[id];
    if (!h) continue;
    for (let i = 0; i < h.ticks.length; i++) {
      const t = h.ticks[i] as number;
      if (t < from || t > to) continue;
      const size = h.size[i] ?? 0;
      den += size;
      for (const o in h.shares) num[o] = (num[o] ?? 0) + (h.shares[o]?.[i] ?? 0) * size;
    }
  }
  const out: Record<string, number> = {};
  for (const o in num) out[o] = den > 0 ? (num[o] as number) / den : 0;
  if (out[PLAYER_ID] === undefined) out[PLAYER_ID] = 0;
  return out;
}

/** Rank of the player among itself and every owner with a share; ties never push the player down (§3.2). */
export function rankOf(shares: Readonly<Record<string, number>>, nameOf: (id: string) => string): { rank: number; of: number; ahead: string | null } {
  const mine = shares[PLAYER_ID] ?? 0;
  const rivals = Object.keys(shares).filter((o) => o !== PLAYER_ID && (shares[o] ?? 0) > 0);
  const above = rivals.filter((o) => (shares[o] as number) > mine).sort((a, b) => (shares[b] as number) - (shares[a] as number) || (a < b ? -1 : a > b ? 1 : 0));
  const last = above[above.length - 1];
  return { rank: 1 + above.length, of: 1 + rivals.length, ahead: last === undefined ? null : nameOf(last) };
}

/** The four §3.4 parts, each clamped to −1..1, the weighted score and its letter. */
export function gradeYear(
  f: { rev: number; revPrev: number; profit: number; share: number; sharePrev: number; rank: number; rankPrev: number },
  k: YearKnobs = ALERTS.hooks.year,
): YearGrade {
  const c = (x: number): number => (Number.isFinite(x) ? Math.min(1, Math.max(-1, x)) : 0);
  const R = f.revPrev === 0 ? (f.rev > 0 ? 1 : 0) : c((f.rev / f.revPrev - 1) / k.growthRef);
  const P = f.rev === 0 ? (f.profit < 0 ? -1 : 0) : c(f.profit / f.rev / k.marginRef);
  const H = f.sharePrev === 0 ? (f.share > 0 ? 1 : 0) : c((f.share / f.sharePrev - 1) / k.shareRef);
  const K = f.rank === 1 ? 1 : c(f.rankPrev - f.rank);
  const w = k.weights;
  const score = w.revenue * R + w.profit * P + w.share * H + w.rank * K;
  return { letter: letterOf(score, k), score, parts: { revenue: R, profit: P, share: H, rank: K } };
}

export function letterOf(score: number, k: YearKnobs = ALERTS.hooks.year): Grade {
  const b = k.bands;
  return score >= b.A ? 'A' : score >= b.B ? 'B' : score >= b.C ? 'C' : score >= b.D ? 'D' : 'F';
}

function liveProducts(state: GameState, T: number, wpy: number): YearProduct[] {
  const out: YearProduct[] = [];
  for (const p of state.products) {
    if (p.launchedTick === null || !isLiveStage(p.stage)) continue;
    const l = p.last;
    out.push({ id: p.id, name: p.name, perWeek: l.revenue + l.feeRevenue - l.cogs - p.marketingBudget, isNew: p.launchedTick >= T - wpy });
  }
  return out;
}

/** The year report without the advice line (cheap: bots and the balance check grade every year with it). */
export function yearFigures(state: GameState, ctx: Pick<AdvisorCtx, 'balance'>, k: YearKnobs = ALERTS.hooks.year): Omit<YearReport, 'advice'> | null {
  const B = ctx.balance;
  const wpy = B.time.weeksPerYear;
  const T = Math.floor(state.tick / wpy) * wpy;
  const played = T - state.meta.startTick;
  if (played < k.minWeeks) return null;
  const full = played >= 2 * wpy;
  const now = quarterSums(state, T - wpy, T - 1);
  const before = quarterSums(state, T - 2 * wpy, T - wpy - 1);
  const quartersPerYear = Math.round(wpy / B.time.weeksPerQuarter);
  const prevOk = full && before.count >= quartersPerYear;
  const nameOf = (id: string): string => state.rivals.find((r) => r.id === id)?.name ?? id;
  const sNow = windowShares(state, T - wpy, T - 1, B);
  const rNow = rankOf(sNow, nameOf);
  const sPrev = full ? windowShares(state, T - 2 * wpy, T - wpy - 1, B) : null;
  const rPrev = sPrev ? rankOf(sPrev, nameOf) : null;
  const live = liveProducts(state, T, wpy);
  let best: YearProduct | null = null;
  let worst: YearProduct | null = null;
  for (const p of live) {
    if (best === null || p.perWeek > best.perWeek) best = p;
    if (worst === null || p.perWeek < worst.perWeek) worst = p;
  }
  const share = { now: sNow[PLAYER_ID] ?? 0, prev: sPrev ? (sPrev[PLAYER_ID] ?? 0) : null };
  const grade =
    prevOk && sPrev && rPrev
      ? gradeYear({ rev: now.revenue, revPrev: before.revenue, profit: now.profit, share: share.now, sharePrev: share.prev ?? 0, rank: rNow.rank, rankPrev: rPrev.rank }, k)
      : null;
  return {
    endTick: T,
    yearNo: Math.ceil(played / wpy),
    weeks: Math.min(wpy, played),
    revenue: { now: now.revenue, prev: prevOk ? before.revenue : null },
    profit: { now: now.profit, prev: prevOk ? before.profit : null },
    share,
    rank: { now: rNow.rank, prev: rPrev ? rPrev.rank : null, of: rNow.of, ahead: rNow.ahead },
    best,
    worst: live.length >= 2 ? worst : null,
    grade,
  };
}

/**
 * The report card of the latest closed year (§3): null while fewer than minWeeks of it were played. Advice is the
 * advisor's top item, else "Next: " and the goal bar's label, else null.
 */
export function yearReport(state: GameState, ctx: AdvisorCtx, k: YearKnobs = ALERTS.hooks.year, garageDone: readonly GoalId[] = []): YearReport | null {
  const f = yearFigures(state, ctx, k);
  if (!f) return null;
  const top = advise(state, ctx)[0]?.text ?? '';
  let advice: string | null = top.length > 0 ? top : null;
  if (advice === null) {
    const goal = nextGoal(state, ctx, {}, garageDone);
    advice = goal ? `Next: ${goal.label}` : null;
  }
  return { ...f, advice };
}
