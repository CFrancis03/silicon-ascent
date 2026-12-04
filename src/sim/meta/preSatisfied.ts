// Tick achievements a run's start already satisfies (docs/specs/progression.md §4.2). createGame stores them in
// `meta.preSatisfied`; the tick step and the run-end credit skip them, so an achievement has to be earned during
// the run (a 2016 start that is already public never pays out Ring the Bell). Pure and deterministic: the probe
// steps a copy of the created state with no actions, and the created state keeps its own RNG state.
import { makeContext } from '../context';
import { step } from '../tick';
import type { Balance, DeepReadonly, Difficulty, DifficultyMods, GameData, GameState } from '../types';
import { achConditionHolds, achievementIndex, makeEnv } from './achievements';

/**
 * Ids (content order) of the tick achievements whose condition holds on the created state or at either of the
 * first two checks of an idle run (ticks startTick and startTick + achievementCheckWeeks). The idle window
 * covers stats that only settle once the start has been simulated: the weekly net behind `runwayWeeks` and the
 * share EMAs behind `legacyShare`/`topSegmentShare`. Without player actions nothing in the garage holds there,
 * so the default start (and the balance harness) gets an empty set.
 */
export function preSatisfiedAchievements(
  state: GameState,
  data: GameData,
  balance: DeepReadonly<Balance>,
  difficulty: Readonly<Record<Difficulty, DifficultyMods>>,
): string[] {
  const list = achievementIndex(data).tick;
  if (list.length === 0) return [];
  const ctx = makeContext(state, data, balance, difficulty);
  const env = makeEnv(state, ctx);
  const held = new Set<string>();
  for (const a of list) if (achConditionHolds(a.condition, env)) held.add(a.id);
  let s: GameState = { ...state, meta: { ...state.meta, preSatisfied: [] } };
  for (let i = 0; i <= balance.meta.achievementCheckWeeks && s.status === 'running'; i++) s = step(s, [], ctx);
  for (const e of s.meta.earned) held.add(e.id);
  return list.filter((a) => held.has(a.id)).map((a) => a.id);
}
