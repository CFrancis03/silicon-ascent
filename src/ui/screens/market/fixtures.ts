// Test fixtures for the Market screen: a late-game company played by the platform bot (era 5, ~150 products, rivals).
import { applyAction, createGame, createRng, makeContext, seedRngState, step } from '../../../sim';
import type { GameState } from '../../../sim';
import { botById } from '../../../../tools/balance/bots/registry';

let late: GameState | null = null;

/** A late-game state (built once per test file, about 2.5 s). */
export function lateGame(ticks = 2000): GameState {
  if (late) return late;
  const def = botById('platform');
  if (!def) throw new Error('platform bot missing');
  const bot = def.create();
  const seed = 7;
  let s = createGame({ seed, difficulty: 'normal' });
  const ctx = makeContext(s);
  const rng = createRng(seedRngState(seed * 7 + 1));
  while (s.status === 'running' && s.tick < ticks) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
    }
    s = step(s, [], ctx);
  }
  late = s;
  return s;
}

/** A new company after `weeks` ticks with no actions. */
export function earlyGame(weeks = 8): GameState {
  let s = createGame({ seed: 11, difficulty: 'normal' });
  const ctx = makeContext(s);
  for (let i = 0; i < weeks; i++) s = step(s, [], ctx);
  return s;
}
