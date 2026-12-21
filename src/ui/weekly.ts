// Weekly challenge display helpers (docs/specs/weekly-m36.md §6). Pure: the caller passes the clock reading, and the
// sim decides the rules. Everything here is formatting or selection, no game logic.
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { challengeSprint, formatMonthYear, weekIndexAt, weekStartMs, weeklyChallenge, weeklyMutatorIdOf } from '../sim';
import type { GameState, MetaProfile, ScenarioDef, ScoreBreakdown, SprintStatus, WeeklyChallenge, WeeklyRecord, WeeklySprint } from '../sim';
import { fmtMoney, pluralize } from './format';
import { outcomeLabel, scenarioById } from './profile/metaFormat';
import { modifierName } from './screens/techTree/effects';

const WEEK_MS = BALANCE.weekly.weekMs;

/** "3d 4h 12m", "4h 12m" or "12m" until `targetMs`; "now" at or past it. */
export function formatCountdown(ms: number): string {
  if (!(ms > 0)) return 'now';
  const mins = Math.floor(ms / 60_000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${String(d)}d ${String(h)}h ${String(m)}m`;
  if (h > 0) return `${String(h)}h ${String(m)}m`;
  return `${String(Math.max(1, m))}m`;
}

export interface Twist {
  id: string;
  name: string;
  text: string;
}

/** Twist names and one-line effects, in the given order; an id missing from today's content shows as itself. */
export function twistsOf(ids: readonly string[]): Twist[] {
  const known = new Map(gameData.weeklyMutators.map((m) => [m.id, m]));
  return ids.map((id) => ({ id, name: known.get(id)?.name ?? id, text: known.get(id)?.description ?? 'This twist is no longer in the game.' }));
}

/** The Active effects title of an event id when it is a weekly twist ("Weekly twist: Stagflation"), else null. */
export function weeklyEffectTitle(eventId: string): string | null {
  const id = weeklyMutatorIdOf(eventId);
  return id === null ? null : `Weekly twist: ${twistsOf([id])[0]?.name ?? id}`;
}

/**
 * Weeks-left text for an Active effects entry: a weekly twist that lasts past ten years (or, M39 G, past the run's
 * end, `runWeeksLeft`) reads "for the whole run".
 */
export function effectWeeksLeftText(eventId: string, weeksLeft: number, runWeeksLeft?: number): string {
  const whole = weeksLeft > 520 || (runWeeksLeft !== undefined && weeksLeft >= runWeeksLeft);
  return weeklyMutatorIdOf(eventId) !== null && whole ? 'for the whole run' : `${pluralize(weeksLeft, 'week')} left`;
}

export type BanKind = 'rounds' | 'loans' | 'ipo' | 'sale';

/** Tooltip reason for a banned finance action in a weekly run ("Bootstrapped: no venture rounds this week"), else null. */
export function weeklyBanReason(g: Pick<GameState, 'meta' | 'world'>, kind: BanKind): string | null {
  const w = g.meta.weekly;
  if (!w) return null;
  // Tolerant lookup: a twist removed by a later content update must not crash the Finance screen of an old weekly save.
  const muts = gameData.weeklyMutators.filter((m) => w.mutatorIds.includes(m.id));
  if (kind === 'rounds' && w.bans.rounds) {
    const m = muts.find((x) => x.bans.rounds === true);
    return `${m?.name ?? 'Weekly twist'}: no venture rounds this week`;
  }
  if (kind === 'loans' && w.bans.loans) {
    const m = muts.find((x) => x.bans.loans === true);
    return `${m?.name ?? 'Weekly twist'}: no loans this week`;
  }
  if (kind === 'sale' && w.bans.sale === true) return 'Weekly sprint: the company is not for sale';
  if (kind === 'ipo' && g.world.era < w.bans.ipoBeforeEra) {
    const m = muts.find((x) => x.bans.ipoEraOffset !== undefined);
    return `${m?.name ?? 'Weekly twist'}: no listing before era ${String(w.bans.ipoBeforeEra)}`;
  }
  return null;
}

/** The current week index and the time to the next one, for a clock reading. */
export function weekClock(nowMs: number): { w: number; nextMs: number; untilMs: number } {
  const w = weekIndexAt(nowMs);
  const nextMs = weekStartMs(w + 1);
  return { w, nextMs, untilMs: nextMs - nowMs };
}

export function launchDateText(): string {
  return new Date(BALANCE.weekly.epochMs).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** "14 Dec to 20 Dec 2026" (UTC) for week `w`. */
export function weekRangeText(w: number): string {
  const f = (ms: number, year: boolean): string =>
    new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  const start = weekStartMs(w);
  return `${f(start, false)} to ${f(start + WEEK_MS - 1, true)}`;
}

export const fmtScore = (n: number): string => Math.round(n).toLocaleString('en-US');

/**
 * "18,234 · Won: Market cap" or "Not played" / "Not finished"; a sprint record (M39 G) reads "1,234 · Sprint finished"
 * (or the defeat that ended it).
 */
export function bestText(rec: WeeklyRecord | undefined): string {
  if (!rec) return 'Not played';
  if (!rec.best) return 'Not finished';
  const o = rec.best.outcome;
  const how = (rec.sprint ?? null) !== null && o.kind === 'defeat' && o.reason === 'timeout' ? 'Sprint finished' : outcomeLabel(o);
  return `${fmtScore(rec.best.score)} · ${how}`;
}

// --- M39 G weekly sprint (docs/specs/m39-living-market.md §G) ---------------------------------------------------

/** Years of a sprint (rounded). */
export function sprintYears(sp: Pick<WeeklySprint, 'endTick'>, startTick: number): number {
  return Math.max(1, Math.round((sp.endTick - startTick) / BALANCE.time.weeksPerYear));
}

/** The week's sprint, or null when sprints are off (or the challenge can't be resolved). */
export function sprintOfChallenge(c: WeeklyChallenge): WeeklySprint | null {
  try {
    return challengeSprint(c);
  } catch {
    return null;
  }
}

/** Card line: "Sprint · 10 years · Beat $2.1B founder value by Jan 2011". */
export function sprintCardText(sp: WeeklySprint, startTick: number): string {
  return `Sprint · ${pluralize(sprintYears(sp, startTick), 'year')} · Beat ${fmtMoney(sp.target)} founder value by ${formatMonthYear(sp.endTick)}`;
}

/** One thing a sprint's start changes: a plain line and the rows that explain it. */
export interface SprintStartChange {
  id: string;
  text: string;
  rows: [label: string, value: string][];
  total?: [string, string];
}

type SprintRule = NonNullable<NonNullable<ScenarioDef['sprintStart']>['rules']>[number];

function ruleChange(r: SprintRule): string {
  if (r.op === 'add') return `${r.value >= 0 ? '+' : ''}${String(r.value)}`;
  if (r.value === 2) return 'doubled';
  if (r.value === 0.5) return 'halved';
  const pct = Math.round((r.value - 1) * 100);
  return pct >= 0 ? `raised ${String(pct)}%` : `cut ${String(-pct)}%`;
}

/**
 * What the sprint start of a scenario changes (`sprintStart` in the data): the extra technologies and the rules.
 * Empty outside a sprint and for scenarios without start changes.
 */
export function sprintStartChanges(scenarioId: string, sprint: Pick<WeeklySprint, 'endTick'> | null): SprintStartChange[] {
  const scenario = scenarioById(scenarioId);
  const start = scenario?.sprintStart;
  if (!sprint || !scenario || !start) return [];
  const out: SprintStartChange[] = [];
  const n = start.ownedTechs.length;
  if (n > 0) {
    const names = new Map(gameData.techTree.map((t) => [t.id, t.name]));
    out.push({
      id: 'techs',
      text: `Starts with ${String(n)} extra ${n === 1 ? 'technology' : 'technologies'} already researched.`,
      rows: start.ownedTechs.map((id) => [names.get(id) ?? id, 'researched']),
      total: ['Extra in a sprint', String(n)],
    });
  }
  for (const r of start.rules ?? []) {
    const name = modifierName(r.key);
    const whole = r.weeks >= sprint.endTick - scenario.startTick;
    const change = ruleChange(r);
    out.push({
      id: r.key,
      text: `${name} ${change} ${whole ? 'for the whole sprint' : `for the first ${pluralize(r.weeks, 'week')}`}.`,
      rows: [
        [name, r.op === 'mul' ? `x${String(r.value)}` : change],
        ['Lasts', pluralize(r.weeks, 'week')],
        ['Applies to', 'weekly sprints only, not normal runs'],
      ],
    });
  }
  return out;
}

/** The Active effects title of a scenario's start rule (the sim tags these `scenario:<id>`), else null. */
export function startEffectTitle(eventId: string, key: string, sprint: boolean): string | null {
  if (!eventId.startsWith('scenario:')) return null;
  const scenario = scenarioById(eventId.slice('scenario:'.length));
  if (sprint && scenario?.sprintStart?.rules?.some((r) => r.key === key)) return 'Weekly sprint start';
  return `${scenario?.name ?? 'Scenario'} start`;
}

/** Header chip (short, the header is tight at 1280 px): "Sprint · yr 4/10". */
export function sprintChipText(st: Pick<SprintStatus, 'year' | 'years'>): string {
  return `Sprint · yr ${String(st.year)}/${String(st.years)}`;
}

/** The year card's sprint line: "Sprint: year 4 of 10". */
export function sprintYearText(st: Pick<SprintStatus, 'year' | 'years'>): string {
  return `Sprint: year ${String(st.year)} of ${String(st.years)}`;
}

export interface SprintResultView {
  /** "Target beaten", "Target missed", "Bankrupt" or "Fired". */
  headline: string;
  /** One sentence on what happened. */
  text: string;
  wealth: number;
  target: number;
  /** wealth / target. */
  progress: number;
  beaten: boolean;
  score: number;
}

/** The end screen's sprint result from a sprint score breakdown (null when the run was not a sprint). */
export function sprintResult(score: ScoreBreakdown | null, outcome: GameState['outcome']): SprintResultView | null {
  const sp = score?.sprint;
  if (!score || !sp || !outcome) return null;
  const progress = sp.target > 0 ? sp.wealth / sp.target : 0;
  const beaten = progress >= 1;
  const reason = outcome.kind === 'defeat' ? outcome.reason : null;
  const pts = BALANCE.victory.score.sprint.pts;
  if (reason === 'bankruptcy') {
    return { headline: 'Bankrupt', text: 'The company ran out of money before the deadline: a bankrupt sprint scores 0.', wealth: 0, target: sp.target, progress: 0, beaten: false, score: 0 };
  }
  const value = `${fmtMoney(sp.wealth)} founder value of the ${fmtMoney(sp.target)} target`;
  const fired = reason === 'fired' ? ` The board fired you, so the score is halved (x${String(sp.firedMult)}).` : '';
  return {
    headline: reason === 'fired' ? 'Fired' : beaten ? 'Target beaten' : 'Target missed',
    text: `${value} at calm markets. The target scores ${fmtScore(pts)}; three times it, ${fmtScore(2 * pts)}.${fired}`,
    wealth: sp.wealth,
    target: sp.target,
    progress,
    beaten,
    score: score.total,
  };
}

export type WeeklyVerdict =
  | { kind: 'none' }
  | { kind: 'new-best'; best: number }
  | { kind: 'below'; best: number; score: number };

/**
 * A finished weekly run against its week's record. The sim stores only the best, so a run whose id is the record's
 * best run is the new best (the first finish counts); otherwise it fell short of the stored best.
 */
export function weeklyVerdict(rec: WeeklyRecord | undefined, runId: number | null, score: number): WeeklyVerdict {
  if (!rec || !rec.best) return { kind: 'none' };
  if (runId !== null && rec.best.runId === runId) return { kind: 'new-best', best: rec.best.score };
  return { kind: 'below', best: rec.best.score, score };
}

export interface PastWeekRow {
  w: number;
  range: string;
  scenario: string;
  /** M39 G: "Sprint to $2.1B" for a sprint week, else null (an M36 weekly to 2045). */
  sprint: string | null;
  twists: string[];
  difficulty: string;
  best: string;
  played: boolean;
  attempts: number;
}

/**
 * Past weeks, newest first: every stored record (up to 26), plus "not played" rows for the weeks before `currentW`
 * inside the last `unplayedMax` that have no record. Weeks before the epoch never appear. The challenge of an
 * unplayed week is re-derived from the rotation.
 */
export function pastWeekRows(profile: Pick<MetaProfile, 'weekly'>, currentW: number, unplayedMax = 8, recordsMax = 26): PastWeekRow[] {
  const rows: PastWeekRow[] = [];
  const row = (w: number, rec: WeeklyRecord | undefined, c: WeeklyChallenge | null): PastWeekRow => {
    const sid = rec?.scenarioId ?? c?.scenarioId ?? '';
    const sp = rec ? (rec.sprint ?? null) : c ? sprintOfChallenge(c) : null;
    return {
      w,
      range: weekRangeText(w),
      scenario: scenarioById(sid)?.name ?? sid,
      sprint: sp === null ? null : `Sprint to ${fmtMoney(sp.target)}`,
      twists: twistsOf(rec?.mutatorIds ?? c?.mutatorIds ?? []).map((t) => t.name),
      difficulty: rec?.difficulty ?? c?.difficulty ?? '',
      best: rec ? bestText(rec) : 'Not played',
      played: rec !== undefined,
      attempts: rec?.attempts ?? 0,
    };
  };
  const recorded = Object.keys(profile.weekly)
    .map(Number)
    .filter((w) => Number.isSafeInteger(w) && w >= 0 && w < currentW)
    .sort((a, b) => b - a)
    .slice(0, recordsMax);
  const seen = new Set(recorded);
  const all = new Set<number>(recorded);
  for (let w = currentW - 1; w >= Math.max(0, currentW - unplayedMax); w -= 1) all.add(w);
  for (const w of [...all].sort((a, b) => b - a)) {
    const rec = seen.has(w) ? profile.weekly[String(w)] : undefined;
    rows.push(row(w, rec, rec ? null : weeklyChallenge(w)));
  }
  return rows;
}

/** Weekly challenges are numbered from 0 in the sim; players see them from 1. */
export function weeklyNumber(weekIndex: number): number {
  return weekIndex + 1;
}
