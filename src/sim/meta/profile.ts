// Meta profile actions (docs/specs/progression.md §3.3, §4.3, §5, §8). Pure functions on the profile, not
// sim `Action`s: the profile lives outside GameState and the tick pipeline never reads it. Every function
// returns a new profile (or the same one when nothing changes) and never mutates its input.
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import type {
  Balance,
  DeepReadonly,
  Difficulty,
  DifficultyMods,
  GameData,
  GameState,
  Loadout,
  MetaProfile,
  ProfileAchievement,
  RunSummary,
  VictoryPath,
  WeeklyChallenge,
  WeeklyRecord,
  WeeklySprint,
} from '../types';
import { achievementEligible, achievementIndex, holdingAchievements, makeEnv } from './achievements';
import type { ProfileStats } from './achievements';
import { creditBests } from './bests';
import { founderIndex } from './bonuses';
import { challengeSprint, weeklyChallenge } from './weekly';

export const PROFILE_KIND = 'silicon-ascent-profile';
/** Current profile format (migrations in profileSave.ts). */
export const PROFILE_VERSION = 6;

type Result = { profile: MetaProfile; error: string | null };
const ok = (profile: MetaProfile): Result => ({ profile, error: null });
const fail = (profile: MetaProfile, error: string): Result => ({ profile, error });

const VICTORY_PATHS: readonly VictoryPath[] = ['marketCap', 'dominance', 'moonshot', 'legacy'];

/** A fresh profile: the free root trait owned, the default scenario unlocked, no LP. `id` comes from the UI. */
export function newProfile(id: string, balance: DeepReadonly<Balance> = BALANCE): MetaProfile {
  const M = balance.meta;
  return {
    kind: PROFILE_KIND,
    version: PROFILE_VERSION,
    id,
    lp: 0,
    lifetimeLp: 0,
    owned: [M.defaultTraitId],
    spent: {},
    loadout: { traitId: M.defaultTraitId, passiveIds: [] },
    scenarios: [M.defaultScenarioId],
    achievements: {},
    nextRunId: 1,
    openRuns: [],
    ironman: {},
    totals: { finished: 0, wins: 0, byPath: { marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 }, scenarioWins: [], bestScore: 0 },
    history: [],
    weekly: {},
    bests: {},
  };
}

// --- founder tree ----------------------------------------------------------------------------------------

/** Passive slots: baseSlots + owned slot nodes (that still exist), at most maxPassiveSlots. */
export function passiveSlots(p: MetaProfile, data: Pick<GameData, 'founderTree'>, balance: DeepReadonly<Balance> = BALANCE): number {
  const index = founderIndex(data);
  let n = balance.meta.baseSlots;
  for (const id of p.owned) if (index.get(id)?.kind === 'slot') n += 1;
  return Math.min(balance.meta.maxPassiveSlots, n);
}

function ownedPassives(p: MetaProfile, data: Pick<GameData, 'founderTree'>): number {
  const index = founderIndex(data);
  let n = 0;
  for (const id of p.owned) if (index.get(id)?.kind === 'passive') n += 1;
  return n;
}

/** Why `nodeId` can't be bought now (null = it can). */
export function buyNodeError(p: MetaProfile, nodeId: string, data: Pick<GameData, 'founderTree'>): string | null {
  const node = founderIndex(data).get(nodeId);
  if (!node) return 'No such founder node.';
  if (p.owned.includes(nodeId)) return 'Already owned.';
  const missing = node.prereqs.all.filter((id) => !p.owned.includes(id));
  if (missing.length > 0) return `Requires ${missing.join(', ')}.`;
  if (node.prereqs.any.length > 0 && !node.prereqs.any.some((id) => p.owned.includes(id))) return `Requires one of ${node.prereqs.any.join(', ')}.`;
  if (ownedPassives(p, data) < node.prereqs.minPassives) return `Requires ${node.prereqs.minPassives} passives.`;
  if (p.lp < node.cost) return `Needs ${node.cost} LP (you have ${p.lp}).`;
  return null;
}

/** buyNode (§3.3): lp −= cost; owned += id; spent[id] = cost. */
export function buyNode(p: MetaProfile, nodeId: string, data: Pick<GameData, 'founderTree'>): Result {
  const err = buyNodeError(p, nodeId, data);
  if (err !== null) return fail(p, err);
  const cost = founderIndex(data).get(nodeId)?.cost ?? 0;
  return ok({ ...p, lp: p.lp - cost, owned: [...p.owned, nodeId], spent: { ...p.spent, [nodeId]: cost } });
}

/** buyScenario (§3.3): only scenarios with an LP price; lp −= lpCost; unlocked. */
export function buyScenario(p: MetaProfile, scenarioId: string, data: Pick<GameData, 'scenarios'>): Result {
  const sc = data.scenarios.find((s) => s.id === scenarioId);
  if (!sc) return fail(p, 'No such scenario.');
  const cost = sc.unlock.lpCost;
  if (cost === null) return fail(p, 'This scenario is unlocked by an achievement, not with LP.');
  if (p.scenarios.includes(scenarioId)) return fail(p, 'Already unlocked.');
  if (p.lp < cost) return fail(p, `Needs ${cost} LP (you have ${p.lp}).`);
  return ok({ ...p, lp: p.lp - cost, scenarios: [...p.scenarios, scenarioId], spent: { ...p.spent, [`scenario:${scenarioId}`]: cost } });
}

/** Why `loadout` can't be used by this profile (null = fine): trait owned; passives owned, distinct, ≤ slots. */
export function validateLoadout(
  p: MetaProfile,
  loadout: Loadout,
  data: Pick<GameData, 'founderTree'>,
  balance: DeepReadonly<Balance> = BALANCE,
): string | null {
  const index = founderIndex(data);
  const trait = index.get(loadout.traitId);
  if (!trait || trait.kind !== 'trait') return 'Unknown trait.';
  if (!p.owned.includes(trait.id)) return `You don't own ${trait.name}.`;
  const seen = new Set<string>();
  for (const id of loadout.passiveIds) {
    const n = index.get(id);
    if (!n || n.kind !== 'passive') return 'Unknown passive.';
    if (!p.owned.includes(id)) return `You don't own ${n.name}.`;
    if (seen.has(id)) return `${n.name} is listed twice.`;
    seen.add(id);
  }
  const slots = passiveSlots(p, data, balance);
  if (loadout.passiveIds.length > slots) return `You have ${slots} passive slot(s).`;
  return null;
}

/** setLoadout (§3.3): stores the loadout after validateLoadout. */
export function setLoadout(p: MetaProfile, loadout: Loadout, data: Pick<GameData, 'founderTree'>, balance: DeepReadonly<Balance> = BALANCE): Result {
  const err = validateLoadout(p, loadout, data, balance);
  if (err !== null) return fail(p, err);
  return ok({ ...p, loadout: { traitId: loadout.traitId, passiveIds: [...loadout.passiveIds] } });
}

/**
 * The stored loadout made usable with the current content (§8): an unknown or unowned trait falls back to
 * the default trait; unknown, unowned or duplicate passives are dropped and the rest trimmed to the slots.
 */
export function sanitizeLoadout(p: MetaProfile, data: Pick<GameData, 'founderTree'>, balance: DeepReadonly<Balance> = BALANCE): Loadout {
  const index = founderIndex(data);
  const t = index.get(p.loadout.traitId);
  const traitId = t && t.kind === 'trait' && p.owned.includes(t.id) ? t.id : balance.meta.defaultTraitId;
  const passiveIds: string[] = [];
  for (const id of p.loadout.passiveIds) {
    if (index.get(id)?.kind === 'passive' && p.owned.includes(id) && !passiveIds.includes(id)) passiveIds.push(id);
  }
  return { traitId, passiveIds: passiveIds.slice(0, passiveSlots(p, data, balance)) };
}

// --- runs ------------------------------------------------------------------------------------------------

/**
 * beginRun (§3.3): hands out `nextRunId`, opens it (oldest open runs beyond openRunsMax are dropped, with their
 * ironman marks) and, on Brutal, a ranked run (leaderboard.md §2.3) or a weekly challenge (weekly-m36.md §6), starts
 * its ironman mark at 0. A weekly challenge also creates the week's record if missing (a copy of the challenge,
 * keeping the newest BALANCE.weekly.recordsMax) and counts the attempt. Pass the id to createGame as `runId`.
 */
export function beginRun(
  p: MetaProfile,
  difficulty: Difficulty,
  ranked = false,
  balance: DeepReadonly<Balance> = BALANCE,
  weekly?: WeeklyChallenge,
): { profile: MetaProfile; runId: number } {
  const runId = p.nextRunId;
  const open = [...p.openRuns, runId];
  const dropped = open.slice(0, Math.max(0, open.length - balance.meta.openRunsMax));
  const openRuns = open.slice(dropped.length);
  const ironman: Record<string, number> = {};
  for (const k in p.ironman) if (!dropped.includes(Number(k))) ironman[k] = p.ironman[k] as number;
  if (difficulty === 'brutal' || ranked || weekly !== undefined) ironman[String(runId)] = 0;
  const out: MetaProfile = { ...p, nextRunId: runId + 1, openRuns, ironman };
  if (weekly === undefined) return { profile: out, runId };
  const key = String(weekly.weekIndex);
  const sprint = challengeSprint(weekly, gameData, balance);
  const old = p.weekly[key];
  const fresh: WeeklyRecord = {
    scenarioId: weekly.scenarioId,
    mutatorIds: [...weekly.mutatorIds],
    difficulty: weekly.difficulty,
    attempts: 0,
    finished: 0,
    best: null,
    bonusPaid: false,
    sprint,
  };
  // M39 G: a record of another shape for this week (an M36 record, or a rotation changed by a new season) starts over;
  // its attempts and the one-time bonus carry (the bonus is paid once per week index).
  const prev: WeeklyRecord =
    old === undefined ? fresh : sameWeeklyShape(old, weekly.mutatorIds, sprint) ? old : { ...fresh, attempts: old.attempts, bonusPaid: old.bonusPaid };
  return { profile: { ...out, weekly: trimWeeklyRecords({ ...p.weekly, [key]: { ...prev, attempts: prev.attempts + 1 } }, balance) }, runId };
}

/** Same sprint (both null, or equal deadline and target). */
export function sameSprint(a: WeeklySprint | null | undefined, b: WeeklySprint | null | undefined): boolean {
  const x = a ?? null;
  const y = b ?? null;
  if (x === null || y === null) return x === y;
  return x.endTick === y.endTick && x.target === y.target;
}

/** M39 G: a record holds the same challenge shape: the same mutators in order and the same sprint. */
export function sameWeeklyShape(rec: Pick<WeeklyRecord, 'mutatorIds' | 'sprint'>, mutatorIds: readonly string[], sprint: WeeklySprint | null): boolean {
  return rec.mutatorIds.length === mutatorIds.length && rec.mutatorIds.every((id, i) => id === mutatorIds[i]) && sameSprint(rec.sprint, sprint);
}

/** The newest `BALANCE.weekly.recordsMax` weekly records (by weekIndex); the same object when nothing is dropped. */
export function trimWeeklyRecords(records: Record<string, WeeklyRecord>, balance: DeepReadonly<Balance> = BALANCE): Record<string, WeeklyRecord> {
  const keys = Object.keys(records);
  const max = balance.weekly.recordsMax;
  if (keys.length <= max) return records;
  const keep = new Set(keys.sort((a, b) => Number(b) - Number(a)).slice(0, max));
  const out: Record<string, WeeklyRecord> = {};
  for (const k of Object.keys(records)) if (keep.has(k)) out[k] = records[k] as WeeklyRecord;
  return out;
}

/**
 * The weekly part of a run's credit (weekly-m36.md §6): for a weekly run whose record exists and whose seed is the
 * week's, finished + 1; unless the ironman is broken, a better best (higher score, or equal score earlier) and the
 * one-time bonus on a victory or ≥ bonusMinWeeks played (M39 G: a sprint on reaching its deadline). The run must
 * have the record's mutators and sprint. Null when the run gets no weekly credit.
 */
function weeklyCredit(
  p: MetaProfile,
  s: GameState,
  runId: number,
  score: number,
  data: GameData,
  balance: DeepReadonly<Balance>,
): { record: WeeklyRecord; key: string; bonus: number } | null {
  const w = s.meta.weekly;
  if (w === null || s.outcome === null) return null;
  const key = String(w.weekIndex);
  const rec = p.weekly[key];
  if (rec === undefined) return null;
  let seed: number;
  try {
    seed = weeklyChallenge(w.weekIndex, data, balance).seed;
  } catch {
    return null;
  }
  if (s.seed !== seed) return null;
  // M39 G: only a run of the record's own shape (its mutators and sprint) counts for the week.
  if (!sameWeeklyShape(rec, w.mutatorIds, w.sprint ?? null)) return null;
  const W = balance.weekly;
  const outcome = s.outcome;
  const broken = s.meta.ironmanBroken;
  let best = rec.best;
  if (!broken && (best === null || score > best.score || (score === best.score && outcome.tick < best.outcome.tick))) {
    best = { score, outcome, runId };
  }
  // M39 G: a sprint qualifies on finishing it (reaching the deadline); an M36 weekly on a victory or bonusMinWeeks.
  const qualifies =
    (w.sprint ?? null) !== null
      ? outcome.kind === 'defeat' && outcome.reason === 'timeout'
      : outcome.kind === 'victory' || outcome.tick - s.meta.startTick >= W.bonusMinWeeks;
  const bonus = !rec.bonusPaid && !broken && qualifies ? W.bonusLp : 0;
  return { key, bonus, record: { ...rec, finished: rec.finished + 1, best, bonusPaid: rec.bonusPaid || bonus > 0 } };
}

function bound(p: MetaProfile, s: GameState): boolean {
  return s.meta.profileId === p.id && s.meta.runId !== null && p.openRuns.includes(s.meta.runId);
}

/** Brutal autosave (§5): profile.ironman[runId] = max(previous, tick). No-op for other runs. */
export function recordIronmanSave(p: MetaProfile, s: GameState): MetaProfile {
  if (!s.meta.ironman || !bound(p, s)) return p;
  const key = String(s.meta.runId);
  const prev = p.ironman[key] ?? 0;
  return s.tick > prev ? { ...p, ironman: { ...p.ironman, [key]: s.tick } } : p;
}

/**
 * Brutal load check (§5): loading an ironman save of this profile whose tick is behind the autosave mark, or
 * whose run is no longer open, breaks the ironman (the run stays playable; LP at Hard's rate, no Brutal-gated
 * achievements). Saves of other profiles are untouched (they are never credited anyway), except a ranked run's,
 * which is broken (it can't be submitted).
 */
export function checkIronmanLoad(p: MetaProfile, s: GameState): GameState {
  const m = s.meta;
  if (!m.ironman || m.ironmanBroken) return s;
  // A ranked run's save of another profile (or none) can't be verified as an unbroken ironman (leaderboard.md §2.3).
  if (m.ranked && (m.profileId !== p.id || m.runId === null)) return { ...s, meta: { ...m, ironmanBroken: true } };
  if (m.profileId !== p.id || m.runId === null) return s;
  const mark = p.ironman[String(m.runId)];
  const broken = !p.openRuns.includes(m.runId) || mark === undefined || s.tick < mark;
  return broken ? { ...s, meta: { ...m, ironmanBroken: true } } : s;
}

/** How a finished run's score turns into LP (§4.3 step 3); the end screen shows these steps. */
export interface LpBreakdown {
  /** Score before the difficulty multiplier. */
  subtotal: number;
  /** The run's difficulty scoreMult, or ironmanBrokenAs' when the ironman was broken. */
  difficultyMult: number;
  ironmanBroken: boolean;
  /** The difficulty whose rate applies to a broken ironman (BALANCE.meta.ironmanBrokenAs); null otherwise. */
  brokenAs: Difficulty | null;
  /** Score total at `difficultyMult` (the run's own `score.total` unless the ironman was broken). */
  total: number;
  /** Scenario lpMult. */
  lpMult: number;
  scorePerLegacyPoint: number;
  /** total × lpMult / scorePerLegacyPoint before rounding down. */
  raw: number;
  /** LP from the score (floor of `raw`; equals score.legacyPoints for an intact run). */
  lp: number;
}

/** The full LP-from-score breakdown of a scored run (null before the score exists). */
export function lpBreakdownOf(
  s: GameState,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: Readonly<Record<Difficulty, DifficultyMods>> = DIFFICULTY,
): LpBreakdown | null {
  const score = s.victory.score;
  if (score === null) return null;
  const S = balance.victory.score;
  const broken = s.meta.ironmanBroken;
  // A broken ironman is paid at ironmanBrokenAs' rate, but never above the run's own (a broken ranked Normal run keeps Normal's).
  const brokenAs = broken && difficulty[balance.meta.ironmanBrokenAs].scoreMult < score.difficultyMult ? balance.meta.ironmanBrokenAs : null;
  const difficultyMult = brokenAs !== null ? difficulty[brokenAs].scoreMult : score.difficultyMult;
  const total = brokenAs !== null ? Math.round(score.subtotal * difficultyMult) : score.total;
  const raw = (total * s.meta.lpMult) / S.scorePerLegacyPoint;
  const lp = brokenAs !== null ? Math.floor(raw) : score.legacyPoints;
  return { subtotal: score.subtotal, difficultyMult, ironmanBroken: broken, brokenAs, total, lpMult: s.meta.lpMult, scorePerLegacyPoint: S.scorePerLegacyPoint, raw, lp };
}

/** LP from the run's score (§4.3 step 3): legacyPoints, or recomputed at ironmanBrokenAs' scoreMult for a broken ironman. */
export function lpFromScoreOf(
  s: GameState,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: Readonly<Record<Difficulty, DifficultyMods>> = DIFFICULTY,
): number {
  return lpBreakdownOf(s, balance, difficulty)?.lp ?? 0;
}

function profileStats(p: MetaProfile): ProfileStats {
  let distinct = 0;
  for (const path of VICTORY_PATHS) if (p.totals.byPath[path] > 0) distinct += 1;
  return { finished: p.totals.finished, distinctPaths: distinct, scenarioWins: p.totals.scenarioWins.length, lifetimeLp: p.lifetimeLp };
}

/**
 * applyRunToProfile (§4.3): credits a finished, bound, still-open run exactly once (otherwise returns `p`
 * unchanged): achievements (tick ones re-evaluated on the final state, end ones, then profile ones after the
 * totals), LP from the score (× scenario lpMult, × difficulty scoreMult via the score) plus new achievements'
 * rewards, scenario unlocks, totals and history. A profile from a newer build (read-only) is never written.
 */
export function applyRunToProfile(
  p: MetaProfile,
  s: GameState,
  data: GameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: Readonly<Record<Difficulty, DifficultyMods>> = DIFFICULTY,
): MetaProfile {
  const score = s.victory.score;
  if (s.status === 'running' || s.outcome === null || score === null || p.version > PROFILE_VERSION || !bound(p, s)) return p;
  const runId = s.meta.runId as number;
  const ctx = { data, balance, diff: difficulty[s.difficulty] };
  const index = achievementIndex(data);
  const outcome = s.outcome;

  // 1–2. Tick (re-evaluated on the final state) and end achievements, eligible only; never the ones the
  // start handed the run (meta.preSatisfied, §4.2).
  const env = makeEnv(s, ctx);
  const pre = new Set(s.meta.preSatisfied);
  const earnedAt = new Map<string, number>();
  for (const e of s.meta.earned) {
    const def = index.byId.get(e.id);
    if (def && !pre.has(e.id) && achievementEligible(def, s) && !earnedAt.has(e.id)) earnedAt.set(e.id, e.tick);
  }
  const skip = new Set([...earnedAt.keys(), ...pre]);
  for (const id of holdingAchievements(index.tick, env, skip)) earnedAt.set(id, outcome.tick);
  for (const id of holdingAchievements(index.end, env, skip)) earnedAt.set(id, outcome.tick);

  // 3. LP from the score.
  const lpFromScore = lpFromScoreOf(s, balance, difficulty);

  // 4. Totals, then profile achievements (lifetimeLp counts this run's LP so far).
  const won = outcome.kind === 'victory';
  const byPath = { ...p.totals.byPath };
  if (won) byPath[outcome.path] += 1;
  const totals: MetaProfile['totals'] = {
    finished: p.totals.finished + 1,
    wins: p.totals.wins + (won ? 1 : 0),
    byPath,
    scenarioWins: won && !p.totals.scenarioWins.includes(s.meta.scenarioId) ? [...p.totals.scenarioWins, s.meta.scenarioId] : p.totals.scenarioWins,
    bestScore: Math.max(p.totals.bestScore, score.total),
  };
  const isNew = (id: string): boolean => p.achievements[id] === undefined;
  let lpSoFar = lpFromScore;
  for (const [id] of earnedAt) if (isNew(id)) lpSoFar += index.byId.get(id)?.lpReward ?? 0;
  const statsAfter = profileStats({ ...p, totals, lifetimeLp: p.lifetimeLp + lpSoFar });
  const profileEnv = { ...env, profile: statsAfter };
  for (const id of holdingAchievements(index.profile, profileEnv, skip)) earnedAt.set(id, outcome.tick);

  // 5. New achievements (content order), their LP and scenario unlocks.
  const newAchievements: string[] = [];
  let lpFromAchievements = 0;
  const achievements: Record<string, ProfileAchievement> = { ...p.achievements };
  const scenarios = [...p.scenarios];
  for (const def of data.achievements) {
    const tick = earnedAt.get(def.id);
    if (tick === undefined || !isNew(def.id)) continue;
    newAchievements.push(def.id);
    lpFromAchievements += def.lpReward;
    achievements[def.id] = { runId, tick, difficulty: s.difficulty };
    if (def.unlocksScenario !== null && !scenarios.includes(def.unlocksScenario)) scenarios.push(def.unlocksScenario);
  }

  // 6a. Weekly challenge (weekly-m36.md §6, after the steps above): record, best and the one-time bonus.
  const wk = weeklyCredit(p, s, runId, score.total, data, balance);
  const lpFromWeekly = wk?.bonus ?? 0;

  // 6b. Personal bests (hooks-m37.md §4.2): the bucket's records before this run, then each one improved; M39 A:
  // only runs of at least meta.bestMinWeeks played count.
  const bests = creditBests(p, s, runId, balance.meta.bestMinWeeks);

  // 6. LP, run bookkeeping, history.
  const gained = lpFromScore + lpFromAchievements + lpFromWeekly;
  const ironman: Record<string, number> = { ...p.ironman };
  delete ironman[String(runId)];
  const summary: RunSummary = {
    runId,
    scenarioId: s.meta.scenarioId,
    difficulty: s.difficulty,
    traitId: s.meta.traitId,
    outcome,
    score: score.total,
    lpFromScore,
    lpFromAchievements,
    newAchievements,
    weekIndex: s.meta.weekly?.weekIndex ?? null,
    lpFromWeekly,
    bestBefore: bests.bestBefore,
  };
  const history = [...p.history, summary];
  return {
    ...p,
    lp: p.lp + gained,
    lifetimeLp: p.lifetimeLp + gained,
    achievements,
    scenarios,
    openRuns: p.openRuns.filter((id) => id !== runId),
    ironman,
    totals,
    history: history.slice(Math.max(0, history.length - balance.meta.historySize)),
    weekly: wk === null ? p.weekly : { ...p.weekly, [wk.key]: wk.record },
    bests: bests.best === null ? p.bests : { ...p.bests, [bests.key]: bests.best },
  };
}

/**
 * Refunds (§8): LP spent on founder nodes or scenarios that no longer exist in the content is returned once
 * (the `spent` entry is removed; the owned id stays and is ignored). `lifetimeLp` is unchanged.
 */
export function refundRemovedContent(p: MetaProfile, data: Pick<GameData, 'founderTree' | 'scenarios'>): MetaProfile {
  const nodes = founderIndex(data);
  let refund = 0;
  const spent: Record<string, number> = {};
  for (const key in p.spent) {
    const v = p.spent[key] ?? 0;
    const gone = key.startsWith('scenario:') ? !data.scenarios.some((s) => `scenario:${s.id}` === key) : !nodes.has(key);
    if (gone) refund += v;
    else spent[key] = v;
  }
  return refund === 0 ? p : { ...p, lp: p.lp + refund, spent };
}
