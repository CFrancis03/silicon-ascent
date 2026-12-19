// M37 personal bests and the next founder perk (docs/specs/hooks-m37.md §4). Pure functions on the profile and a
// finished run: records per `${difficulty}:${scenarioId}` bucket, so an easy start never inflates a hard one.
import { BALANCE } from '../../data/balance';
import type { BestBefore, Difficulty, FounderNodeDef, GameData, GameState, MetaProfile, PersonalBest, RunSummary } from '../types';

/** The bucket a run's records go in. */
export function bestKey(difficulty: Difficulty, scenarioId: string): string {
  return `${difficulty}:${scenarioId}`;
}

export function emptyBest(): PersonalBest {
  return { score: null, fastestWin: null, peakValue: null };
}

/** The bucket's records, or null when no run of it was credited yet. */
export function bestsFor(p: Pick<MetaProfile, 'bests'>, difficulty: Difficulty, scenarioId: string): PersonalBest | null {
  return p.bests[bestKey(difficulty, scenarioId)] ?? null;
}

/** Weeks the run was played: outcome.tick (or the current tick while running) − meta.startTick. */
export function weeksPlayed(s: Pick<GameState, 'tick' | 'outcome' | 'meta'>): number {
  return (s.outcome?.tick ?? s.tick) - s.meta.startTick;
}

/**
 * A run counts toward personal bests unless it is a weekly run or a broken ironman (§4.2, lead decision 5), or
 * (M39 A) it ended before `minWeeks` played (BALANCE.meta.bestMinWeeks).
 */
export function bestsEligible(s: GameState, minWeeks: number = BALANCE.meta.bestMinWeeks): boolean {
  return s.meta.weekly === null && !s.meta.ironmanBroken && weeksPlayed(s) >= minWeeks;
}

/** M39 A: the run was too short to count for bests (and only that: weekly and broken-ironman runs say so themselves). */
export function bestsTooShort(s: GameState, minWeeks: number = BALANCE.meta.bestMinWeeks): boolean {
  return weeksPlayed(s) < minWeeks;
}

export function bestBeforeOf(b: PersonalBest | null): BestBefore {
  return { score: b?.score?.value ?? null, winWeeks: b?.fastestWin?.weeks ?? null, peakValue: b?.peakValue?.value ?? null };
}

/**
 * Step 6b of applyRunToProfile: the records before the run (null when not eligible) and the bucket after it, each
 * field replaced on improvement (a higher score, fewer weeks to a victory, a higher peak value). Null bucket = no change.
 */
export function creditBests(
  p: Pick<MetaProfile, 'bests'>,
  s: GameState,
  runId: number,
  minWeeks: number = BALANCE.meta.bestMinWeeks,
): { bestBefore: BestBefore | null; key: string; best: PersonalBest | null } {
  const key = bestKey(s.difficulty, s.meta.scenarioId);
  const score = s.victory.score;
  if (!bestsEligible(s, minWeeks) || s.outcome === null || score === null) return { bestBefore: null, key, best: null };
  const prev = p.bests[key] ?? null;
  const before = bestBeforeOf(prev);
  const next: PersonalBest = prev ? { ...prev } : emptyBest();
  if (next.score === null || score.total > next.score.value) next.score = { value: score.total, runId };
  const o = s.outcome;
  if (o.kind === 'victory') {
    const weeks = o.tick - s.meta.startTick;
    if (next.fastestWin === null || weeks < next.fastestWin.weeks) next.fastestWin = { weeks, runId, path: o.path };
  }
  const peak = s.victory.stats.peakValuation;
  if (next.peakValue === null || peak > next.peakValue.value) next.peakValue = { value: peak, runId };
  return { bestBefore: before, key, best: next };
}

/**
 * v3 → v4 seed (§4.2): the best score per bucket from the run history (non-weekly entries). Win times and peak
 * values start null: the history has neither start ticks nor values.
 */
export function seedBestsFromHistory(history: readonly Pick<RunSummary, 'runId' | 'difficulty' | 'scenarioId' | 'score' | 'weekIndex'>[]): Record<string, PersonalBest> {
  const out: Record<string, PersonalBest> = {};
  for (const h of history) {
    if (h.weekIndex !== null) continue;
    const key = bestKey(h.difficulty, h.scenarioId);
    const cur = out[key] ?? emptyBest();
    if (cur.score === null || h.score > cur.score.value) cur.score = { value: h.score, runId: h.runId };
    out[key] = cur;
  }
  return out;
}

type HistoryEntry = Pick<RunSummary, 'runId' | 'difficulty' | 'scenarioId' | 'score' | 'weekIndex' | 'outcome'>;

/**
 * v4 → v5 (M39 A, m39-living-market.md §A): bests from runs shorter than `minWeeks` are removed. A run's length is
 * outcome.tick − its scenario's startTick (`startTickOf`; null = unknown scenario, not judged). Per bucket:
 *   score: a record from a short run is re-derived as the best non-weekly history entry of at least minWeeks (the
 *     M37 seeding rule; null if none). A record whose run is no longer in the history (trimmed to meta.historySize)
 *     cannot be judged and is kept;
 *   fastestWin: cleared when its weeks < minWeeks;  peakValue: cleared when its run is in the history and short.
 * A bucket left with no record is removed. Returns `bests` itself when nothing changes.
 */
export function dropShortBests(
  bests: Readonly<Record<string, PersonalBest>>,
  history: readonly HistoryEntry[],
  startTickOf: (scenarioId: string) => number | null,
  minWeeks: number,
): Record<string, PersonalBest> {
  const weeksOf = (h: HistoryEntry): number | null => {
    const start = startTickOf(h.scenarioId);
    return start === null ? null : h.outcome.tick - start;
  };
  const byRun = new Map<number, HistoryEntry>();
  for (const h of history) byRun.set(h.runId, h);
  /** True only when the history shows the run was short. */
  const short = (runId: number): boolean => {
    const h = byRun.get(runId);
    const w = h === undefined ? null : weeksOf(h);
    return w !== null && w < minWeeks;
  };
  const derived: Record<string, { value: number; runId: number }> = {};
  for (const h of history) {
    if (h.weekIndex !== null) continue;
    const w = weeksOf(h);
    if (w !== null && w < minWeeks) continue;
    const key = bestKey(h.difficulty, h.scenarioId);
    const cur = derived[key];
    if (cur === undefined || h.score > cur.value) derived[key] = { value: h.score, runId: h.runId };
  }
  const out: Record<string, PersonalBest> = {};
  let changed = false;
  for (const key of Object.keys(bests)) {
    const b = bests[key] as PersonalBest;
    const d = derived[key] ?? null;
    const score = b.score !== null && short(b.score.runId) ? d : b.score;
    const fastestWin = b.fastestWin !== null && b.fastestWin.weeks >= minWeeks ? b.fastestWin : null;
    const peakValue = b.peakValue !== null && !short(b.peakValue.runId) ? b.peakValue : null;
    const same = score === b.score && fastestWin === b.fastestWin && peakValue === b.peakValue;
    if (!same) changed = true;
    if (score === null && fastestWin === null && peakValue === null) continue;
    out[key] = same ? b : { score, fastestWin, peakValue };
  }
  return changed ? out : bests;
}

export interface BestDelta {
  now: number | null;
  /** The record before the run; null = a first record. */
  best: number | null;
  /** > 0: the run beat the record (win time: best − now). Null when either side is missing. */
  delta: number | null;
}

export interface BestDeltas {
  score: BestDelta;
  winWeeks: BestDelta;
  peakValue: BestDelta;
}

const pair = (now: number | null, best: number | null, lowerIsBetter = false): BestDelta => ({
  now,
  best,
  delta: now === null || best === null ? null : lowerIsBetter ? best - now : now - best,
});

/** The run's figures against the records it found (§4.3). Null when the run was not eligible (no bestBefore). */
export function bestDeltas(summary: Pick<RunSummary, 'bestBefore'>, s: GameState): BestDeltas | null {
  const b = summary.bestBefore;
  if (b === null) return null;
  const o = s.outcome;
  const winWeeks = o !== null && o.kind === 'victory' ? o.tick - s.meta.startTick : null;
  return {
    score: pair(s.victory.score?.total ?? null, b.score),
    winWeeks: pair(winWeeks, b.winWeeks, true),
    peakValue: pair(s.victory.stats.peakValuation, b.peakValue),
  };
}

/** The end screen's line for one delta: "Beat your best by 1,204", "2,310 short of your best", or null for a first record. */
export function deltaText(d: BestDelta, fmt: (n: number) => string): string | null {
  if (d.delta === null) return null;
  if (d.delta > 0) return `Beat your best by ${fmt(d.delta)}`;
  if (d.delta === 0) return 'Matched your best';
  return `${fmt(-d.delta)} short of your best`;
}

export interface NextPerk {
  nodeId: string;
  name: string;
  cost: number;
  /** LP still needed: max(0, cost − lp). */
  need: number;
}

function prereqsMet(n: FounderNodeDef, owned: ReadonlySet<string>, passives: number): boolean {
  if (n.prereqs.all.some((id) => !owned.has(id))) return false;
  if (n.prereqs.any.length > 0 && !n.prereqs.any.some((id) => owned.has(id))) return false;
  return passives >= n.prereqs.minPassives;
}

/**
 * The cheapest unowned founder node whose prerequisites are met (ties in content order), and the LP still needed.
 * Null once every node is owned or none is reachable. Scenarios are not perks.
 */
export function nextPerk(p: Pick<MetaProfile, 'owned' | 'lp'>, data: Pick<GameData, 'founderTree'>): NextPerk | null {
  const owned = new Set(p.owned);
  let passives = 0;
  for (const n of data.founderTree) if (n.kind === 'passive' && owned.has(n.id)) passives += 1;
  let best: FounderNodeDef | null = null;
  for (const n of data.founderTree) {
    if (owned.has(n.id) || !prereqsMet(n, owned, passives)) continue;
    if (best === null || n.cost < best.cost) best = n;
  }
  return best === null ? null : { nodeId: best.id, name: best.name, cost: best.cost, need: Math.max(0, best.cost - p.lp) };
}

/** "6 LP to Talent Scout" or "Talent Scout is ready (25 LP)". */
export function nextPerkText(n: NextPerk): string {
  return n.need > 0 ? `${String(n.need)} LP to ${n.name}` : `${n.name} is ready (${String(n.cost)} LP)`;
}
