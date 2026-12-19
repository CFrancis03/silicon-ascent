// Building and appending to GameState.replay (docs/specs/leaderboard.md §3).
import { GAME_VERSION } from '../version';
import { INITIAL_CURSOR, encodeAction } from './codec';
import type { Encoded } from './codec';
import { rulesHash } from './rules';
import type { Action, Balance, DeepReadonly, Difficulty, DifficultyMods, GameData, GameState, Loadout, ReplayLog, ReplayOpts, Role, TickContext } from '../types';

/** The createGame options a replay needs (what NewGameOptions has minus the profile binding). */
export interface ReplayOptsInput {
  seed: number;
  difficulty: Difficulty;
  ranked?: boolean;
  founderRole?: Role;
  founderName?: string;
  playerId?: string;
  scenarioId?: string;
  loadout?: Loadout;
  weekly?: number;
}

/** Plain-JSON copy of the replay-relevant options (absent keys stay absent; runId / profileId are dropped). */
export function replayOptsOf(opts: ReplayOptsInput): ReplayOpts {
  const out: ReplayOpts = { seed: opts.seed, difficulty: opts.difficulty };
  if (opts.ranked !== undefined) out.ranked = opts.ranked;
  if (opts.founderRole !== undefined) out.founderRole = opts.founderRole;
  if (opts.founderName !== undefined) out.founderName = opts.founderName;
  if (opts.playerId !== undefined) out.playerId = opts.playerId;
  if (opts.scenarioId !== undefined) out.scenarioId = opts.scenarioId;
  if (opts.loadout !== undefined) out.loadout = { traitId: opts.loadout.traitId, passiveIds: [...opts.loadout.passiveIds] };
  if (opts.weekly !== undefined) out.weekly = opts.weekly;
  return out;
}

/** An empty log for a run created from `opts` with these rules. */
export function newReplayLog(
  opts: ReplayOptsInput,
  startTick: number,
  data: GameData,
  balance: DeepReadonly<Balance>,
  difficulty: Readonly<Record<Difficulty, DifficultyMods>>,
): ReplayLog {
  return {
    version: balance.replay.logVersion,
    gameVersion: GAME_VERSION,
    rulesHash: rulesHash(data, balance, difficulty),
    opts: replayOptsOf(opts),
    count: 0,
    cursor: { ...INITIAL_CURSOR, tick: startTick },
    actions: '',
  };
}

/**
 * Prepares recording `action` on `state` (null when the state does not record: no log, or noop). The caller
 * applies `encoded.action` and, on success, stores `appendRecorded(...)`.
 */
export function prepareRecord(state: GameState, action: Action, ctx: Pick<TickContext, 'data' | 'balance' | 'diff'>): Encoded | null {
  if (state.replay === null || action.type === 'noop') return null;
  const plain = JSON.parse(JSON.stringify(action)) as Action;
  return encodeAction(state, plain, state.replay.cursor, ctx);
}

/** `after` with the encoded action appended to its log (or the log dropped past BALANCE.replay.maxActions). */
export function appendRecorded(after: GameState, log: ReplayLog, encoded: Encoded, balance: DeepReadonly<Balance>): GameState {
  if (log.count >= balance.replay.maxActions) return { ...after, replay: null };
  return { ...after, replay: { ...log, count: log.count + 1, cursor: encoded.cursor, actions: log.actions + encoded.text } };
}
