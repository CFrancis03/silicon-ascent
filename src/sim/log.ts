import type { GameState, LogKind } from './types';

/** Appends a player-facing log line. The log is trimmed once per tick by the history system. */
export function appendLog(state: GameState, kind: LogKind, text: string): GameState {
  return { ...state, log: [...state.log, { tick: state.tick, kind, text }] };
}
