// Replay log (docs/specs/leaderboard.md §3): everything needed to re-run a game from scratch and check its score.
import type { Loadout } from './meta';
import type { Difficulty, Role } from './state';

/** Exactly what createGame needs to rebuild the run, without the profile binding (runId / profileId). */
export interface ReplayOpts {
  seed: number;
  difficulty: Difficulty;
  ranked?: boolean;
  founderRole?: Role;
  founderName?: string;
  /**
   * Ranked runs only (required there): the leaderboard player id the run is bound to,
   * base64url(SHA-256(playerSecret)[0..16]) (leaderboard.md §7). The server rejects a submission whose id differs
   * from the one derived from the submitter's secret, so a shared log can't be submitted by someone else. It also
   * keys the run's RNG stream after the start (createGame, leaderboard.md §2.2), so a log re-bound to another id
   * replays to a different game.
   */
  playerId?: string;
  /** Present only on unranked runs. */
  scenarioId?: string;
  loadout?: Loadout;
  /** Weekly challenge runs only (weekly-m36.md §8): the week index. The server still rejects it (not ranked). */
  weekly?: number;
}

/**
 * Codec position after the last recorded action (src/sim/replay/codec.ts): the next action is coded relative to it.
 * `tick`: tick of the last action; `type`: its type code; `emp`: the last staff index referenced; `sal`: the last
 * setSalary ratio code.
 */
export interface ReplayCursor {
  tick: number;
  type: number;
  emp: number;
  sal: number;
}

/**
 * `GameState.replay`. Recorded by `applyAction` / `step` for every successful non-noop action, in dispatch order,
 * as `[tick, action]` pairs packed into `actions` (a compact, state-relative text stream; see codec.ts). Decode it
 * by replaying (`replayRun` with `onAction`). Saved with the state, so loading an earlier save restores the log of
 * that moment.
 */
export interface ReplayLog {
  /** BALANCE.replay.logVersion when the run was created. */
  version: number;
  /** GAME_VERSION (package.json) when the run was created; informational. */
  gameVersion: string;
  /** rulesHash(data, balance, difficulty) when the run was created; selects the season / server bundle. */
  rulesHash: string;
  opts: ReplayOpts;
  /** Actions recorded so far. */
  count: number;
  cursor: ReplayCursor;
  /** The encoded action stream. */
  actions: string;
}

/** Typed replay rejection codes (leaderboard.md §4 plus `malformed` and `endTick`). */
export type ReplayErrorCode =
  /** Log version or rules hash differ from this sim bundle. */
  | 'version'
  /** The given opts differ from the log's opts. */
  | 'opts'
  /** createGame refused the opts (e.g. a ranked rule). */
  | 'ineligible'
  /** The log is not a well-formed replay log, or its stream does not decode (or does not re-encode identically). */
  | 'malformed'
  /** An action's tick is before the current tick (ticks out of order). */
  | 'order'
  /** An action was rejected by the sim at its tick. */
  | 'action'
  /** Actions remain after the game ended. */
  | 'trailing'
  /** The requested end tick could not be reached (the game ended earlier, or it is before the last action). */
  | 'endTick'
  /** The run did not end within the calendar (should never happen). */
  | 'runaway';

export interface ReplayError {
  code: ReplayErrorCode;
  /** Index of the offending action (0-based), or null. */
  index: number | null;
  message: string;
}
