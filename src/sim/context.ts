import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { createRng } from './rng';
import type { Balance, DifficultyMods, GameData, GameState, TickContext } from './types';
import type { DeepReadonly } from './types';

/**
 * Builds the context systems read from. `difficulty` overrides the DIFFICULTY table (tests/harness).
 * `rng` is built from `state.rng`; `step`/`applyAction` rebuild it themselves each call, so a ctx may
 * be reused for a whole run as long as balance/data/difficulty don't change.
 */
export function makeContext(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
  difficulty: Readonly<Record<GameState['difficulty'], DifficultyMods>> = DIFFICULTY,
): TickContext {
  return { rng: createRng(state.rng), data, balance, diff: difficulty[state.difficulty] };
}
