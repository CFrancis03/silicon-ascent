// replayRun (docs/specs/leaderboard.md §4): rebuilds a run from its options and action log. Pure.
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { applyAction } from '../actions';
import { makeContext } from '../context';
import { createGame } from '../create';
import { step } from '../tick';
import { CodecError, INITIAL_CURSOR, Reader, readBody, readHeader } from './codec';
import { canonicalJson, rulesHash } from './rules';
import type {
  Action,
  Balance,
  DeepReadonly,
  Difficulty,
  DifficultyMods,
  GameData,
  GameState,
  Outcome,
  ReplayCursor,
  ReplayError,
  ReplayErrorCode,
  ReplayLog,
  ReplayOpts,
} from '../types';

export type ReplayResult = { ok: true; state: GameState } | { ok: false; error: ReplayError };

export interface ReplayRunOptions {
  balance?: DeepReadonly<Balance>;
  difficulty?: Readonly<Record<Difficulty, DifficultyMods>>;
  /**
   * Stop at this tick (the run may still be going). Absent: play on until the game ends, which is what a
   * finished, submitted run uses. Either way the replay errors (`endTick`) if the game ends before it.
   */
  endTick?: number;
  /** Called with every decoded action just before it is applied (debugging, tamper tests). */
  onAction?: (tick: number, action: Action, index: number) => void;
}

function err(code: ReplayErrorCode, message: string, index: number | null = null): ReplayResult {
  return { ok: false, error: { code, index, message } };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);

/** Structural check of an untrusted log. */
export function isReplayLog(v: unknown): v is ReplayLog {
  if (!isRecord(v)) return false;
  const c = v.cursor;
  return (
    isInt(v.version) &&
    typeof v.gameVersion === 'string' &&
    typeof v.rulesHash === 'string' &&
    isRecord(v.opts) &&
    isInt(v.count) &&
    v.count >= 0 &&
    typeof v.actions === 'string' &&
    isRecord(c) &&
    isInt(c.tick) &&
    isInt(c.type) &&
    isInt(c.emp) &&
    isInt(c.sal)
  );
}

/**
 * Creates the game from `log.opts` (which must equal `opts`), applies every logged action at its tick in order
 * and steps the tick pipeline between them, then plays on to `endTick` (or to the end of the game). Never
 * throws for a bad log: it returns a typed error. A replayed run re-records its own log, which must come out
 * identical to the input (so a log has exactly one valid encoding).
 */
export function replayRun(opts: ReplayOpts, log: unknown, data: GameData = gameData, options: ReplayRunOptions = {}): ReplayResult {
  const balance = options.balance ?? BALANCE;
  const difficulty = options.difficulty ?? DIFFICULTY;
  if (!isReplayLog(log)) return err('malformed', 'Not a replay log.');
  if (log.version !== balance.replay.logVersion) return err('version', `Log version ${log.version} is not ${balance.replay.logVersion}.`);
  if (log.rulesHash !== rulesHash(data, balance, difficulty)) return err('version', 'The log was recorded under different rules (another season).');
  if (log.count > balance.replay.maxActions) return err('malformed', `The log claims ${log.count} actions, over the limit of ${balance.replay.maxActions}.`);
  if (canonicalJson(opts) !== canonicalJson(log.opts)) return err('opts', 'The options do not match the log.');

  let state: GameState;
  try {
    state = createGame(log.opts, data, balance, difficulty);
  } catch (e) {
    return err('ineligible', e instanceof Error ? e.message : 'createGame failed.');
  }
  if (state.replay === null) return err('malformed', 'The run does not record.');
  const ctx = makeContext(state, data, balance, difficulty);
  const lastTick = balance.time.endTick;
  const reader = new Reader(log.actions);
  const cursor: ReplayCursor = { ...INITIAL_CURSOR, tick: state.tick };
  let index = 0;

  while (!reader.done) {
    // Bound the work by the claimed count: never decode (or step towards) more actions than the log says it holds.
    if (index >= log.count) return err('malformed', `The stream holds more than the ${log.count} actions the log claims.`, index);
    let tick: number;
    let code: number;
    try {
      ({ tick, code } = readHeader(reader, cursor));
    } catch (e) {
      return codecError(e, index);
    }
    if (tick < state.tick) return err('order', `Action ${index} is at tick ${tick}, before tick ${state.tick}.`, index);
    while (state.tick < tick && state.status === 'running') {
      if (state.tick > lastTick) return err('runaway', 'The run did not end.', index);
      state = step(state, [], ctx);
    }
    if (state.status !== 'running') return err('trailing', `Action ${index} comes after the game ended.`, index);
    cursor.tick = tick;
    cursor.type = code;
    let action: Action;
    try {
      action = readBody(reader, code, state, cursor, ctx);
    } catch (e) {
      return codecError(e, index);
    }
    options.onAction?.(tick, action, index);
    const r = applyAction(state, action, ctx);
    if (r.error !== null) return err('action', `Action ${index} (${String(action.type)}) at tick ${tick} was rejected: ${r.error}`, index);
    state = r.state;
    index += 1;
  }

  const target = options.endTick;
  if (target !== undefined) {
    if (target < state.tick) return err('endTick', `End tick ${target} is before the last action (tick ${state.tick}).`);
    while (state.tick < target && state.status === 'running') state = step(state, [], ctx);
    if (state.tick !== target) return err('endTick', `The game ended at tick ${state.tick}, before end tick ${target}.`);
  } else {
    while (state.status === 'running') {
      if (state.tick > lastTick) return err('runaway', 'The run did not end.');
      state = step(state, [], ctx);
    }
  }

  const again = state.replay;
  if (index !== log.count || again === null || again.count !== log.count || again.actions !== log.actions) {
    return err('malformed', 'The log does not re-encode identically (count or stream differs).');
  }
  return { ok: true, state };
}

function codecError(e: unknown, index: number): ReplayResult {
  if (e instanceof CodecError) return err('malformed', e.message, index);
  throw e;
}

/** `victory:<path>` or `defeat:<reason>` (leaderboard.md §4). */
export function outcomeKey(outcome: Outcome): string {
  return outcome.kind === 'victory' ? `victory:${outcome.path}` : `defeat:${outcome.reason}`;
}

/** What a client claims for a finished run: the score total, the outcome key and the end tick. Null while running. */
export interface ScoreClaim {
  total: number;
  outcome: string;
  endTick: number;
}

export function scoreClaimOf(state: GameState): ScoreClaim | null {
  const score = state.victory.score;
  if (state.status === 'running' || state.outcome === null || score === null) return null;
  return { total: score.total, outcome: outcomeKey(state.outcome), endTick: state.outcome.tick };
}

/** "The score matches" (leaderboard.md §4): same total, outcome and end tick as the replayed run. */
export function claimMatches(replayed: GameState, claim: ScoreClaim): boolean {
  const mine = scoreClaimOf(replayed);
  return mine !== null && mine.total === claim.total && mine.outcome === claim.outcome && mine.endTick === claim.endTick;
}
