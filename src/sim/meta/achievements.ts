// Achievement evaluation (docs/specs/progression.md §4). Conditions reuse the events' `conditionHolds` and
// `statValue` (with one shared StatMemo per pass). Pure; per-tick hot path imports are bound once at load
// (see the note in src/sim/tick.ts).
import * as calendarModule from '../calendar';
import * as eventsModule from '../events';
import type { StatMemo } from '../events';
import * as typesModule from '../types';
import type {
  AchCondition,
  AchievementDef,
  AchievementTiming,
  Difficulty,
  GameData,
  GameState,
  ProfileStatKey,
  RunStatKey,
  TickContext,
} from '../types';
const { yearOfTick } = calendarModule;
const { NO_PARAMS, conditionHolds } = eventsModule;
const { DIFFICULTY_LEVELS } = typesModule;

export type AchCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

/** Profile stats a `profile` condition reads (after the run's totals are updated). */
export type ProfileStats = Readonly<Record<ProfileStatKey, number>>;

function walk(c: AchCondition, visit: (leaf: AchCondition) => void): void {
  if (c.kind === 'all' || c.kind === 'any') for (const x of c.of) walk(x, visit);
  else visit(c);
}

/** tick: only state/runStat/difficulty/scenario leaves; profile: any profile leaf; end: otherwise (outcome/endStat). */
export function achievementTiming(c: AchCondition): AchievementTiming {
  let profile = false;
  let end = false;
  walk(c, (leaf) => {
    if (leaf.kind === 'profile') profile = true;
    else if (leaf.kind === 'outcome' || leaf.kind === 'endStat') end = true;
  });
  return profile ? 'profile' : end ? 'end' : 'tick';
}

/** Whether the condition is gated on Brutal (a `difficulty` leaf with min 'brutal'). */
export function isBrutalGated(c: AchCondition): boolean {
  let gated = false;
  walk(c, (leaf) => {
    if (leaf.kind === 'difficulty' && leaf.min === 'brutal') gated = true;
  });
  return gated;
}

export interface AchievementIndex {
  byId: ReadonlyMap<string, AchievementDef>;
  tick: readonly AchievementDef[];
  end: readonly AchievementDef[];
  profile: readonly AchievementDef[];
}

const INDEX = new WeakMap<object, AchievementIndex>();

/** Achievements split by timing (built once per content set). */
export function achievementIndex(data: Pick<GameData, 'achievements'>): AchievementIndex {
  const hit = INDEX.get(data.achievements);
  if (hit) return hit;
  const byId = new Map<string, AchievementDef>();
  const tick: AchievementDef[] = [];
  const end: AchievementDef[] = [];
  const profile: AchievementDef[] = [];
  for (const a of data.achievements) {
    byId.set(a.id, a);
    const t = achievementTiming(a.condition);
    (t === 'tick' ? tick : t === 'end' ? end : profile).push(a);
  }
  const out: AchievementIndex = { byId, tick, end, profile };
  INDEX.set(data.achievements, out);
  return out;
}

/** The run's tick for achievements: the outcome tick once the run is over (step advances the clock after endRun). */
function runTick(state: GameState): number {
  return state.outcome?.tick ?? state.tick;
}

/** RunStatKey values (§4.1). */
export function runStat(state: GameState, key: RunStatKey, ctx: AchCtx): number {
  const meta = state.meta;
  const epoch = ctx.balance.time.epoch;
  switch (key) {
    case 'peakValuation':
    case 'peakAnnualRevenue':
    case 'segmentWeeksLed':
    case 'peakLegacyShare':
    case 'peakDominated':
    case 'moonshotsCompleted':
    case 'peakLead':
    case 'peakProgress':
      return state.victory.stats[key];
    case 'purchasedCount':
      return state.research.purchasedCount;
    case 'doctrines': {
      let n = 0;
      for (const g in state.research.doctrines) if (state.research.doctrines[g] !== undefined) n += 1;
      return n;
    }
    case 'techDebt':
      return state.company.techDebt;
    case 'startYear':
      return yearOfTick(meta.startTick, epoch);
    case 'year':
      return yearOfTick(runTick(state), epoch);
    case 'minCashTracked':
      return meta.track.minCash;
    case 'maxTechDebtTracked':
      return meta.track.maxTechDebt;
    case 'peakStaffTracked':
      return meta.track.peakStaff;
    case 'tick':
      return runTick(state);
    case 'weeksPlayed':
      return runTick(state) - meta.startTick;
  }
}

function difficultyRank(d: Difficulty): number {
  return DIFFICULTY_LEVELS.indexOf(d);
}

export interface EvalEnv {
  state: GameState;
  ctx: AchCtx;
  memo: StatMemo;
  /** Calendar year of the evaluated tick (shared by `year` conditions). */
  year: number;
  /** null outside the run-end credit (profile leaves are then false). */
  profile: ProfileStats | null;
}

export function makeEnv(state: GameState, ctx: AchCtx, profile: ProfileStats | null = null): EvalEnv {
  return { state, ctx, memo: new Map(), year: yearOfTick(state.tick, ctx.balance.time.epoch), profile };
}

const cmp = (v: number, op: '>=' | '<=', x: number): boolean => (op === '>=' ? v >= x : v <= x);

/** Whether `c` holds for the run in `env`. */
export function achConditionHolds(c: AchCondition, env: EvalEnv): boolean {
  const s = env.state;
  switch (c.kind) {
    case 'state':
      return conditionHolds(s, c.cond, env.ctx, NO_PARAMS, env.memo, env.year);
    case 'runStat':
      return cmp(runStat(s, c.stat, env.ctx), c.op, c.value);
    case 'outcome': {
      const o = s.outcome;
      if (o === null) return false;
      if (c.victory === null && c.defeat === null) return true;
      const won = c.victory !== null && o.kind === 'victory' && (c.victory === 'any' || o.path === c.victory);
      const lost = c.defeat !== null && o.kind === 'defeat' && o.reason === c.defeat;
      return won || lost;
    }
    case 'endStat': {
      const score = s.victory.score;
      if (score === null) return false;
      return cmp(c.stat === 'score' ? score.total : score.founderWealth, c.op, c.value);
    }
    case 'difficulty':
      return difficultyRank(s.difficulty) >= difficultyRank(c.min);
    case 'scenario':
      return s.meta.scenarioId === c.id;
    case 'profile':
      return env.profile !== null && env.profile[c.stat] >= c.value;
    case 'all':
      return c.of.every((x) => achConditionHolds(x, env));
    case 'any':
      return c.of.some((x) => achConditionHolds(x, env));
  }
}

/**
 * Whether `a` can count for this run (§4.3 step 2): Story → storyOk only; a broken ironman drops Brutal-gated
 * ones; a `scenarios` list limits it to those starts.
 */
export function achievementEligible(a: AchievementDef, state: GameState): boolean {
  if (state.difficulty === 'story' && !a.storyOk) return false;
  if (a.scenarios !== null && !a.scenarios.includes(state.meta.scenarioId)) return false;
  if (state.meta.ironmanBroken && isBrutalGated(a.condition)) return false;
  return true;
}

/** Ids of the eligible achievements of `list` that hold now, skipping `skip`. */
export function holdingAchievements(list: readonly AchievementDef[], env: EvalEnv, skip: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const a of list) {
    if (skip.has(a.id) || !achievementEligible(a, env.state)) continue;
    if (achConditionHolds(a.condition, env)) out.push(a.id);
  }
  return out;
}
