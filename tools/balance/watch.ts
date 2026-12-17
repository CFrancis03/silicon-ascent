// Degenerate-play watch, weak-bot alarm and doctrine lift (docs/specs/bots.md §7). Pure functions of run records
// and per-bot rates, so they are unit-testable on synthetic data.
import { PROBE_PARENT_MARGIN } from './requirements';
import { BALANCE } from '../../src/data/balance';
import type { BotKind } from './bots/types';
import { doctrineCarrier } from './bots/policy';
import type { RunRecord } from './types';

/** Thresholds from bots.md §7 (detection rules, not tuning knobs). */
export const WATCH = {
  /** WARN when at least this share of a bot's wins is flagged for one pattern. */
  flaggedWinShare: 0.1,
  /** FAIL "no dominant strategy" when a probe wins at least this often on Hard. */
  probeWinMax: 0.05,
  /** Weak-bot alarm: Normal win rate below this, or not this far above Hard. */
  weakNormalMin: 0.35,
  weakNormalOverHard: 0.1,
  /**
   * Single-product spam: products whose median life is under this many weeks are churned junk (probe-spam ≈ 18;
   * strategy bots ≥ 27 even at their cap) ...
   */
  spamMaxMedianLifeWeeks: 26,
  /** ... and the run either held this many at once ... */
  spamMinLiveProducts: 15,
  /**
   * ... or launched at least this many a game year (probe-spam ≈ 6; platform wins ≤ 6.5 but with 27-week lives).
   * A rate, not a total: a 60-year game legitimately ships 100–270 products (M8: the old `> 60` total flagged every
   * hardware and platform win).
   */
  spamMinLaunchesPerYear: 5,
  /**
   * "Research everything": more purchases than this. An absolute count (tech-tree-v2.md §5), frozen at 0.6 x the M14
   * tree's 202 nodes: with `cost ∝ 1 + k·purchasedCount` a run's buy count is set by its RP budget, not by tree size,
   * so a threshold relative to the node count would silently loosen to 180 on the 300-node tree.
   */
  everythingMinPurchased: 121,
} as const;

/** Products launched per game year (at least one year of denominator, so a short run can't spike the rate). */
export function launchesPerYear(r: Pick<RunRecord, 'productsLaunched' | 'endTick'>): number {
  return r.productsLaunched / Math.max(1, r.endTick / BALANCE.time.weeksPerYear);
}

export interface PatternContext {
  /** Non-starting tech nodes in the game (informational: "research everything" is now an absolute count). */
  nodeCount: number;
}

export interface DegeneratePattern {
  id: string;
  name: string;
  /** The probe bot built to exercise the pattern (null = none). */
  probe: string | null;
  rule: string;
  flag: (r: RunRecord, c: PatternContext) => boolean;
}

export const PATTERNS: readonly DegeneratePattern[] = [
  {
    id: 'garage',
    name: 'Never-hire / garage forever',
    probe: 'probe-garage',
    rule: 'peakStaff ≤ 4 or peakFulfillmentStaff = 0',
    flag: (r) => r.peakStaff <= 4 || r.peakFulfillmentStaff === 0,
  },
  {
    id: 'notree',
    name: 'Ignore the tree',
    probe: 'probe-notree',
    rule: 'purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount',
    flag: (r) => r.purchasedCount < 25 || r.acquiredNodes > 0.5 * r.purchasedCount,
  },
  {
    id: 'everything',
    name: 'Research everything',
    probe: 'naive',
    rule: `purchasedCount > ${WATCH.everythingMinPurchased}`,
    flag: (r) => r.purchasedCount > WATCH.everythingMinPurchased,
  },
  {
    id: 'spam',
    name: 'Single-product spam',
    probe: 'probe-spam',
    rule: `medianProductLifeWeeks < ${WATCH.spamMaxMedianLifeWeeks} ∧ (maxLiveProducts ≥ ${WATCH.spamMinLiveProducts} or launches/year ≥ ${WATCH.spamMinLaunchesPerYear})`,
    flag: (r) =>
      (r.medianProductLifeWeeks ?? Number.POSITIVE_INFINITY) < WATCH.spamMaxMedianLifeWeeks &&
      (r.maxLiveProducts >= WATCH.spamMinLiveProducts || launchesPerYear(r) >= WATCH.spamMinLaunchesPerYear),
  },
  {
    id: 'money',
    name: 'Infinite money loops',
    probe: 'probe-money',
    rule: 'financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13',
    flag: (r) => r.financingInflow > 5 * Math.max(1, r.operatingProfitCum) || r.loansTaken > 20 || r.termSheetRequests > r.endTick / 13,
  },
  {
    id: 'churn',
    name: 'Pumping / churn',
    probe: null,
    rule: 'marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5',
    flag: (r) =>
      (r.reason === 'marketCap' && (r.valuationToRevenueAtWin ?? 0) > 30) || r.priceChangesMaxPerYear > 26 || (r.hires > 0 && r.fires / r.hires > 0.5),
  },
];

export interface PatternCell {
  flagged: number;
  /** flagged / wins (0 without wins). */
  share: number;
  warn: boolean;
}

export interface WatchRow {
  bot: string;
  kind: BotKind;
  wins: number;
  /** pattern id → flagged winning runs. */
  patterns: Record<string, PatternCell>;
}

export interface ProbeResult {
  bot: string;
  runs: number;
  wins: number;
  winRate: number;
  /** The strategy bot the probe is built on and its win rate in this run (null when none or not in the run). */
  parent: string | null;
  parentWinRate: number | null;
  /** < probeWinMax, or ≥ PROBE_PARENT_MARGIN below the parent (requirements.ts probeVerdict). */
  ok: boolean;
}

export interface DegenerateWatch {
  rows: WatchRow[];
  probes: ProbeResult[];
  /** Probes winning ≥ 5% and not ≥ 15 pp below their parent bot (fails "no dominant strategy" on Hard). */
  probeFails: string[];
  warnings: string[];
}

export function degenerateWatch(
  records: readonly RunRecord[],
  bots: readonly { id: string; kind: BotKind; parent?: string }[],
  context: PatternContext,
): DegenerateWatch {
  const rows: WatchRow[] = [];
  const probes: ProbeResult[] = [];
  const warnings: string[] = [];
  for (const b of bots) {
    const mine = records.filter((r) => r.bot === b.id && (r.outcome === 'won' || r.outcome === 'lost'));
    const wins = mine.filter((r) => r.outcome === 'won');
    const patterns: Record<string, PatternCell> = {};
    for (const p of PATTERNS) {
      const flagged = wins.filter((r) => p.flag(r, context)).length;
      const share = wins.length > 0 ? flagged / wins.length : 0;
      const warn = wins.length > 0 && share >= WATCH.flaggedWinShare;
      patterns[p.id] = { flagged, share, warn };
      if (warn) warnings.push(`${b.id}: ${Math.round(share * 100)}% of wins flagged "${p.name}"`);
    }
    rows.push({ bot: b.id, kind: b.kind, wins: wins.length, patterns });
    if (b.kind === 'probe') {
      const winRate = mine.length > 0 ? wins.length / mine.length : 0;
      const pr = b.parent !== undefined ? records.filter((r) => r.bot === b.parent && (r.outcome === 'won' || r.outcome === 'lost')) : [];
      const parentWinRate = pr.length > 0 ? pr.filter((r) => r.outcome === 'won').length / pr.length : null;
      const ok = winRate < WATCH.probeWinMax || (parentWinRate !== null && parentWinRate - winRate + 1e-9 >= PROBE_PARENT_MARGIN);
      probes.push({ bot: b.id, runs: mine.length, wins: wins.length, winRate, parent: parentWinRate !== null ? (b.parent ?? null) : null, parentWinRate, ok });
    }
  }
  const probeFails = probes.filter((p) => p.runs > 0 && !p.ok).map((p) => p.bot);
  return { rows, probes, probeFails, warnings };
}

// --- weak-bot alarm ------------------------------------------------------------------------------------------------

/** Per-bot win rates saved by a run at one difficulty (reports/balance-<difficulty>.json). */
export interface DifficultyRates {
  difficulty: string;
  fingerprint: string;
  runsPerBot: number;
  rates: Record<string, { kind: BotKind; runs: number; wins: number; winRate: number }>;
}

export interface WeakBotRow {
  bot: string;
  normal: number | null;
  hard: number | null;
  status: 'OK' | 'WARN' | 'NO DATA';
  note: string;
}

export function weakBotAlarm(normal: DifficultyRates | null, hard: DifficultyRates | null): WeakBotRow[] {
  const ids = new Set<string>();
  for (const src of [normal, hard]) if (src) for (const [id, r] of Object.entries(src.rates)) if (r.kind === 'strategy') ids.add(id);
  return [...ids].sort().map((bot) => {
    const n = normal?.rates[bot];
    const h = hard?.rates[bot];
    const nr = n && n.runs > 0 ? n.winRate : null;
    const hr = h && h.runs > 0 ? h.winRate : null;
    if (nr === null) return { bot, normal: nr, hard: hr, status: 'NO DATA' as const, note: 'no Normal run saved' };
    const notes: string[] = [];
    if (nr < WATCH.weakNormalMin) notes.push(`Normal < ${WATCH.weakNormalMin * 100}%`);
    if (hr !== null && nr < hr + WATCH.weakNormalOverHard) notes.push(`Normal not ≥ Hard + ${WATCH.weakNormalOverHard * 100} pp`);
    if (hr === null) notes.push('no Hard run saved');
    const warn = nr < WATCH.weakNormalMin || (hr !== null && nr < hr + WATCH.weakNormalOverHard);
    return { bot, normal: nr, hard: hr, status: warn ? ('WARN' as const) : ('OK' as const), note: warn ? `${notes.join('; ')}: inspect the bot before tuning BALANCE` : notes.join('; ') };
  });
}

// --- doctrine lift ---------------------------------------------------------------------------------------------------

export interface DoctrineLiftRow {
  doctrine: string;
  carrier: string | null;
  /** Carrier's draw probability (bots.md §4). */
  drawP: number | null;
  /** Share of the carrier's finished runs that own the doctrine. */
  runShare: number | null;
  /** Share of the carrier's wins that own it (null without wins). */
  winShare: number | null;
  /** winShare / runShare (null when either is missing or runShare = 0). */
  lift: number | null;
}

export function doctrineLift(records: readonly RunRecord[], doctrines: readonly string[]): DoctrineLiftRow[] {
  return doctrines.map((doctrine) => {
    const c = doctrineCarrier(doctrine);
    if (!c) return { doctrine, carrier: null, drawP: null, runShare: null, winShare: null, lift: null };
    const mine = records.filter((r) => r.bot === c.bot && (r.outcome === 'won' || r.outcome === 'lost'));
    const wins = mine.filter((r) => r.outcome === 'won');
    const runShare = mine.length > 0 ? mine.filter((r) => r.doctrines.includes(doctrine)).length / mine.length : null;
    const winShare = wins.length > 0 ? wins.filter((r) => r.doctrines.includes(doctrine)).length / wins.length : null;
    const lift = runShare !== null && winShare !== null && runShare > 0 ? winShare / runShare : null;
    return { doctrine, carrier: c.bot, drawP: c.p, runShare, winShare, lift };
  });
}

/** What a run saves for the next run's weak-bot comparison. */
export function difficultyRates(
  difficulty: string,
  fingerprint: string,
  runsPerBot: number,
  bots: readonly { id: string; kind: BotKind; finished: number; wins: number }[],
): DifficultyRates {
  const rates: DifficultyRates['rates'] = {};
  for (const b of bots) rates[b.id] = { kind: b.kind, runs: b.finished, wins: b.wins, winRate: b.finished > 0 ? b.wins / b.finished : 0 };
  return { difficulty, fingerprint, runsPerBot, rates };
}
