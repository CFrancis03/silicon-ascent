// M28 C13 (held-fixes.md): the founder's equity history in state. Every change to finance.founderEquity goes through
// withFounderEquity, which writes the new stake and appends one row to finance.equityLog. Pure.
import type { EquityChangeKind, EquityLogEntry, GameState } from './types';

/** Changes smaller than this are not logged (float noise). */
export const EQUITY_LOG_EPS = 1e-12;

/**
 * `state` with founderEquity = `after` and, when it moved by at least EQUITY_LOG_EPS, one equityLog row
 * { tick, kind, ref, before, after }. `ref` is the round id, rival id or event id (null when unknown).
 */
export function withFounderEquity(state: GameState, after: number, kind: EquityChangeKind, ref: string | null): GameState {
  const f = state.finance;
  const before = f.founderEquity;
  if (Math.abs(after - before) < EQUITY_LOG_EPS) return after === before ? state : { ...state, finance: { ...f, founderEquity: after } };
  const row: EquityLogEntry = { tick: state.tick, kind, ref, before, after };
  return { ...state, finance: { ...f, founderEquity: after, equityLog: [...f.equityLog, row] } };
}
