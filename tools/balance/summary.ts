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

export interface BotSummary {
  id: string;
  name: string;
  kind: BotDef['kind'];
  status: BotDef['status'];
  description: string;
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
  /** First few error messages (errors are bugs, not balance results). */
  errorSamples: string[];
}

function inc(rec: Record<string, number>, key: string, by = 1): void {
  rec[key] = (rec[key] ?? 0) + by;
}

function milestone(values: readonly (number | null)[]): MilestoneStat {
  const reached = values.filter((v): v is number => v !== null);
  return { reached: reached.length, medianTick: median(reached) };
}

export function summarizeBot(def: Pick<BotDef, 'id' | 'name' | 'kind' | 'status' | 'description'>, runs: readonly RunRecord[]): BotSummary {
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
  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    status: def.status,
    description: def.description,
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
    errorSamples: mine.filter((r) => r.outcome === 'error').slice(0, 3).map((r) => `run ${r.run} (seed ${r.seed}): ${r.reason}`),
  };
}

export function toResultSet(s: BotSummary): BotResultSet {
  return { id: s.id, kind: s.kind, runs: s.finished, wins: s.wins, winTicks: s.winTicks, doctrineWins: s.doctrineWins };
}
