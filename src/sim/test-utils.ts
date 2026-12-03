// Shared helpers for sim tests. Not imported by game code.
import type { Action, GameState, TickContext } from './types';
import { step } from './tick';

/** Recursively freezes a value in place and returns it (typed as deeply readonly at runtime only). */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

/**
 * Throws if `value` is not plain JSON per the state rules in docs/specs/architecture.md:
 * no undefined, NaN, Infinity, functions, class instances, Maps or Sets.
 */
export function assertPlainJson(value: unknown, path = '$'): void {
  if (value === null) return;
  switch (typeof value) {
    case 'string':
    case 'boolean':
      return;
    case 'number':
      if (!Number.isFinite(value)) throw new Error(`${path}: non-finite number ${String(value)}`);
      return;
    case 'object': {
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          if (!(i in value)) throw new Error(`${path}[${i}]: sparse array hole`);
          assertPlainJson(value[i], `${path}[${i}]`);
        }
        return;
      }
      const proto: unknown = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) throw new Error(`${path}: not a plain object`);
      for (const [k, v] of Object.entries(value)) assertPlainJson(v, `${path}.${k}`);
      return;
    }
    default:
      throw new Error(`${path}: ${typeof value} is not allowed in game state`);
  }
}

/**
 * Runs `ticks` steps. `actionsAt(state)` supplies the actions for each tick (default: none).
 * `ctx` is reused across ticks, as the UI and harness do.
 */
export function runTicks(
  state: GameState,
  ticks: number,
  ctx: TickContext,
  actionsAt: (state: GameState) => Action[] = () => [],
): GameState {
  let s = state;
  for (let i = 0; i < ticks; i++) s = step(s, actionsAt(s), ctx);
  return s;
}
