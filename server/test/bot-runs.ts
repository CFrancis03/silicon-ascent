// Real ranked games played by the balance bots, for end-to-end verification tests.
import { createHash } from 'node:crypto';
import { botById } from '../../tools/balance/bots/registry';
import { applyAction, createGame, createRng, makeContext, replayRun, scoreClaimOf, seedRngState, step } from '../../src/sim';
import type { Action, Difficulty, GameState, ReplayLog, ScoreClaim } from '../../src/sim';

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

/**
 * The copied-log attack (security review 2): the victim's decoded actions, plus `extra` appended at the tick of the
 * last one (a harmless recorded action changes the dedupe hash), re-recorded through the live path and then
 * re-bound to `playerId`. Returns the forged log and the claim the attacker would send: the one a local replay of
 * the forged log gives, or the victim's own claim when that replay fails (`localReplay` says which).
 */
export function forgedCopy(run: FinishedRun, playerId: string, extra: Action | null): { log: ReplayLog; claim: ScoreClaim; localReplay: string } {
  const entries: [number, Action][] = [];
  const decoded = replayRun(run.log.opts, run.log, undefined, { onAction: (t, a) => entries.push([t, a]) });
  if (!decoded.ok) throw new Error(`victim log does not replay: ${decoded.error.code}`);
  let log = run.log;
  if (extra !== null) {
    let state = createGame(run.log.opts);
    const ctx = makeContext(state);
    const last = entries[entries.length - 1]![0];
    for (const [t, a] of [...entries, [last, extra] as [number, Action]]) {
      while (state.tick < t && state.status === 'running') state = step(state, [], ctx);
      const r = applyAction(state, a, ctx);
      if (r.error !== null) throw new Error(`re-recording failed at tick ${t}: ${r.error}`);
      state = r.state;
    }
    while (state.status === 'running') state = step(state, [], ctx);
    if (state.replay === null) throw new Error('re-recorded game has no log');
    log = state.replay;
  }
  const forged: ReplayLog = { ...log, opts: { ...log.opts, playerId } };
  const local = replayRun(forged.opts, forged);
  const claim = local.ok ? scoreClaimOf(local.state) : null;
  return { log: forged, claim: claim ?? run.claim, localReplay: local.ok ? 'ok' : local.error.code };
}
