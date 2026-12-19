// Aggregates RunRecords into per-bot statistics for the report and the requirement check.
import { median, quantile, wilson } from './stats';
import type { Interval } from './stats';
import type { BotDef } from './bots/types';
import type { BotResultSet } from './requirements';
import type { RunRecord } from './types';

export interface MilestoneStat {
  /** Runs that reached it. */
  reached: number;
  /** Median tick among those runs. */
  medianTick: number | null;
}

export interface TagStat {
  runs: number;
  wins: number;
}

export interface EventStat {
  id: string;
  count: number;
  /** Share of all the bot's events. */
  share: number;
  /** Per game year, pooled over runs. */
  perYear: number;
}

export interface EventSummary {
  /** All events (scheduled ones included) per game year, pooled over runs. */
  allPerYear: number;
  /** Scheduled finance events (SCHEDULED_EVENTS) per game year, pooled. */
  scheduledPerYear: number;
  /** The remaining stats exclude SCHEDULED_EVENTS. Events per game year, pooled over runs (Σ events / Σ years). */
  perYear: number;
  /** Median of per-run events per year (runs that lasted at least a year). */
  medianPerYear: number | null;
  /** Median over runs with ≥ EVENT_SHARE_MIN events of the largest single-event share of that run. */
  medianMaxShare: number | null;
  /** Largest single-event share in any such run. */
  worstMaxShare: number | null;
  /** Top events by count. */
  top: EventStat[];
  /** Pooled per-year rates of the two rival-triggered nuisances (events-eras.md §9). */
  patentSuitPerYear: number;
  poachPerYear: number;
}

/**
 * Events the finance system queues on a fixed calendar (earnings_call: every quarter while public). They are a
 * ritual rather than a random/rival event, so the frequency stats below are computed without them and they are
 * shown in their own column.
 */
export const SCHEDULED_EVENTS: ReadonlySet<string> = new Set(['earnings_call']);

/** Runs with fewer events than this are left out of the single-event share stats (too few to mean anything). */
export const EVENT_SHARE_MIN = 20;
const WEEKS_PER_YEAR = 52;

export function summarizeEvents(runs: readonly RunRecord[], topN = 5): EventSummary {
  const playable = runs.filter((r) => r.outcome !== 'error');
  let all = 0;
  let scheduled = 0;
  let total = 0;
  let years = 0;
  const byId: Record<string, number> = {};
  const perRun: number[] = [];
  const maxShares: number[] = [];
  for (const r of playable) {
    const y = r.endTick / WEEKS_PER_YEAR;
    all += r.events.total;
    years += y;
    let runTotal = 0;
    let runMax = 0;
    for (const [k, n] of Object.entries(r.events.byId)) {
      if (SCHEDULED_EVENTS.has(k)) {
        scheduled += n;
        continue;
      }
      byId[k] = (byId[k] ?? 0) + n;
      runTotal += n;
      runMax = Math.max(runMax, n);
    }
    total += runTotal;
    if (y >= 1) perRun.push(runTotal / y);
    if (runTotal >= EVENT_SHARE_MIN) maxShares.push(runMax / runTotal);
  }
  const rate = (n: number): number => (years > 0 ? n / years : 0);
  const top = Object.entries(byId)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, topN)
    .map(([id, count]) => ({ id, count, share: total > 0 ? count / total : 0, perYear: rate(count) }));
  return {
    allPerYear: rate(all),
    scheduledPerYear: rate(scheduled),
    perYear: rate(total),
    medianPerYear: median(perRun),
    medianMaxShare: median(maxShares),
    worstMaxShare: maxShares.length > 0 ? Math.max(...maxShares) : null,
    top,
    patentSuitPerYear: rate(byId['patent_suit'] ?? 0),
    poachPerYear: rate(byId['star_poached'] ?? 0),
  };
}

export interface BotSummary {
  id: string;
  name: string;
  kind: BotDef['kind'];
  status: BotDef['status'];
  description: string;
  /** BotDef.parent (probes built on a strategy bot), else null. */
  parent: string | null;
  runs: number;
  /** won + lost (rates are over finished runs). */
  finished: number;
  wins: number;
  losses: number;
  unfinished: number;
  errors: number;
  winRate: number;
  winCI: Interval;
  /** victory path → wins */
  victories: Record<string, number>;
  /** defeat reason → losses */
  defeats: Record<string, number>;
  /** Bankruptcies before EARLY_BANKRUPTCY_TICK (the early cash crunch), and their median tick. */
  earlyBankruptcies: number;
  medianEarlyBankruptcyTick: number | null;
  /** Early bankruptcies with a hosted product below 0.5 fill in their last 26 weeks (held-fixes.md item 16). */
  earlyBankruptLowFill: number;
  /** M31: top post-mortem cause → bankrupt runs (first-hour-m31.md §5). */
  bankruptcyCauses: Record<string, number>;
  medianEndTick: number | null;
  medianWinTick: number | null;
  winTicks: number[];
  /** doctrine id → winning runs that chose it */
  doctrineWins: Record<string, number>;
  /** doctrine id → runs (any outcome) that chose it */
  doctrineRuns: Record<string, number>;
  /** tag key → value → runs/wins (e.g. archetype variant) */
  tags: Record<string, Record<string, TagStat>>;
  milestones: {
    firstHire: MilestoneStat;
    firstProduct: MilestoneStat;
    firstMillionRevenue: MilestoneStat;
    era: Record<string, MilestoneStat>;
  };
  medianPeakStaff: number | null;
  medianPeakAnnualRevenue: number | null;
  medianPeakValuation: number | null;
  medianFinalCash: number | null;
  actions: { dispatched: number; rejected: number; rejectedByType: Record<string, number> };
  timing: { totalMs: number; meanMs: number | null; medianMs: number | null; p95Ms: number | null; ticks: number };
  events: EventSummary;
  /** First few error messages (errors are bugs, not balance results). */
  errorSamples: string[];
}

/** Top post-mortem cause of each bankrupt run, counted (keys sorted). */
function tallyCauses(lost: readonly RunRecord[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of lost) if (r.reason === 'bankruptcy' && typeof r.bankruptcyCause === 'string') out[r.bankruptcyCause] = (out[r.bankruptcyCause] ?? 0) + 1;
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)));
}

/** A bankruptcy before this tick counts as early (M22 difficulty curve: the early cash crunch). */
export const EARLY_BANKRUPTCY_TICK = 1000;

function inc(rec: Record<string, number>, key: string, by = 1): void {
  rec[key] = (rec[key] ?? 0) + by;
}

function milestone(values: readonly (number | null)[]): MilestoneStat {
  const reached = values.filter((v): v is number => v !== null);
  return { reached: reached.length, medianTick: median(reached) };
}

export function summarizeBot(def: Pick<BotDef, 'id' | 'name' | 'kind' | 'status' | 'description' | 'parent'>, runs: readonly RunRecord[]): BotSummary {
  const mine = runs.filter((r) => r.bot === def.id);
  const won = mine.filter((r) => r.outcome === 'won');
  const lost = mine.filter((r) => r.outcome === 'lost');
  const finished = won.length + lost.length;
  const victories: Record<string, number> = {};
  const defeats: Record<string, number> = {};
  for (const r of won) inc(victories, r.reason);
  for (const r of lost) inc(defeats, r.reason);
  const doctrineWins: Record<string, number> = {};
  const doctrineRuns: Record<string, number> = {};
  for (const r of mine) {
    if (r.outcome === 'error') continue;
    for (const d of r.doctrines) {
      inc(doctrineRuns, d);
      if (r.outcome === 'won') inc(doctrineWins, d);
    }
  }
  const tags: Record<string, Record<string, TagStat>> = {};
  for (const r of mine) {
    for (const [k, v] of Object.entries(r.tags)) {
      const byValue = (tags[k] ??= {});
      const t = (byValue[v] ??= { runs: 0, wins: 0 });
      t.runs += 1;
      if (r.outcome === 'won') t.wins += 1;
    }
  }
  const eraKeys = [...new Set(mine.flatMap((r) => Object.keys(r.milestones.era)))].sort();
  const era: Record<string, MilestoneStat> = {};
  for (const k of eraKeys) era[k] = milestone(mine.map((r) => r.milestones.era[k] ?? null));
  const rejectedByType: Record<string, number> = {};
  let dispatched = 0;
  let rejected = 0;
  for (const r of mine) {
    dispatched += r.actions.dispatched;
    rejected += r.actions.rejected;
    for (const [t, n] of Object.entries(r.actions.rejectedByType)) inc(rejectedByType, t, n);
  }
  const playable = mine.filter((r) => r.outcome !== 'error');
  const wall = mine.map((r) => r.wallMs);
  const valuations = playable.map((r) => r.peakValuation).filter((v): v is number => v !== null);
  const winTicks = won.map((r) => r.endTick);
  const earlyBkRuns = lost.filter((r) => r.reason === 'bankruptcy' && r.endTick < EARLY_BANKRUPTCY_TICK);
  const earlyBk = earlyBkRuns.map((r) => r.endTick);
  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    status: def.status,
    description: def.description,
    parent: def.parent ?? null,
    runs: mine.length,
    finished,
    wins: won.length,
    losses: lost.length,
    unfinished: mine.filter((r) => r.outcome === 'unfinished').length,
    errors: mine.filter((r) => r.outcome === 'error').length,
    winRate: finished > 0 ? won.length / finished : 0,
    winCI: wilson(won.length, finished),
    victories,
    defeats,
    earlyBankruptcies: earlyBk.length,
    medianEarlyBankruptcyTick: median(earlyBk),
    earlyBankruptLowFill: earlyBkRuns.filter((r) => r.lowHostedFillLate === true).length,
    bankruptcyCauses: tallyCauses(lost),
    medianEndTick: median(playable.map((r) => r.endTick)),
    medianWinTick: median(winTicks),
    winTicks,
    doctrineWins,
    doctrineRuns,
    tags,
    milestones: {
      firstHire: milestone(playable.map((r) => r.milestones.firstHire)),
      firstProduct: milestone(playable.map((r) => r.milestones.firstProduct)),
      firstMillionRevenue: milestone(playable.map((r) => r.milestones.firstMillionRevenue)),
      era,
    },
    medianPeakStaff: median(playable.map((r) => r.peakStaff)),
    medianPeakAnnualRevenue: median(playable.map((r) => r.peakAnnualRevenue)),
    medianPeakValuation: median(valuations),
    medianFinalCash: median(playable.map((r) => r.finalCash)),
    actions: { dispatched, rejected, rejectedByType },
    timing: {
      totalMs: wall.reduce((a, b) => a + b, 0),
      meanMs: wall.length > 0 ? wall.reduce((a, b) => a + b, 0) / wall.length : null,
      medianMs: median(wall),
      p95Ms: quantile(wall, 0.95),
      ticks: mine.reduce((a, r) => a + r.endTick, 0),
    },
    events: summarizeEvents(mine),
    errorSamples: mine.filter((r) => r.outcome === 'error').slice(0, 3).map((r) => `run ${r.run} (seed ${r.seed}): ${r.reason}`),
  };
}

export function toResultSet(s: BotSummary): BotResultSet {
  return { id: s.id, kind: s.kind, runs: s.finished, wins: s.wins, winTicks: s.winTicks, doctrineWins: s.doctrineWins, parent: s.parent };
}
