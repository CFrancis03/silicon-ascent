// Real ranked games played by the balance bots, for end-to-end verification tests.
import { createHash } from 'node:crypto';
import { botById } from '../../tools/balance/bots/registry';
import { applyAction, createGame, createRng, makeContext, scoreClaimOf, seedRngState, step } from '../../src/sim';
import type { Difficulty, GameState, ReplayLog, ScoreClaim } from '../../src/sim';

/** The player secret the bot games are bound to, and its §7 player id. */
export const BOT_SECRET = createHash('sha256').update('silicon-ascent server bot').digest().toString('base64url');
export const BOT_PLAYER_ID = createHash('sha256').update(BOT_SECRET).digest().subarray(0, 16).toString('base64url');

/** Play a ranked game the way the balance harness does (bot.act → applyAction each → step) until it ends. */
export function playRanked(botId: string, seed: number, difficulty: Difficulty = 'hard'): GameState {
  const def = botById(botId);
  if (!def) throw new Error(`unknown bot ${botId}`);
  const bot = def.create();
  let state = createGame({ seed, difficulty, ranked: true, playerId: BOT_PLAYER_ID });
  const ctx = makeContext(state);
  const rng = createRng(seedRngState(seed * 7 + 1));
  while (state.status === 'running') {
    for (const action of bot.act(state, ctx, rng)) {
      const r = applyAction(state, action, ctx);
      if (r.error === null) state = r.state;
      if (state.status !== 'running') break;
    }
    state = step(state, [], ctx);
  }
  return state;
}

export interface FinishedRun {
  state: GameState;
  log: ReplayLog;
  claim: ScoreClaim;
}

export function finishedRun(botId: string, seed: number, difficulty: Difficulty = 'hard'): FinishedRun {
  const state = playRanked(botId, seed, difficulty);
  const claim = scoreClaimOf(state);
  if (state.replay === null || claim === null) throw new Error(`${botId}#${seed} did not finish with a log`);
  return { state, log: state.replay, claim };
}
