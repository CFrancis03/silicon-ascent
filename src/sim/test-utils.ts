// Shared helpers for sim tests. Not imported by game code.
import type { Action, Employee, GameData, GameState, TickContext } from './types';
import { step } from './tick';

/**
 * Minimal content for sim unit tests, so they don't depend on the real (evolving) content in src/data.
 * Research tests build their own small tech trees on top of it.
 */
export const TEST_DATA = {
  meta: { defaultCompanyName: 'Test Garage Inc' },
  scenarios: [],
  techTree: [],
  doctrineGroups: [],
  categories: [],
  components: [],
  segments: [],
  archetypes: [],
  names: { first: ['Ada', 'Alan', 'Grace', 'Linus'], last: ['Lovelace', 'Turing', 'Hopper', 'Torvalds'] },
  events: [],
  rivalArchetypes: [],
  eras: [],
  macroEpisodes: [],
  // Asserted (not annotated) so the fixture compiles while GameData gains content collections.
} as GameData;

/** A plain employee for tests (skill-50 hardware researcher at the era-1 market salary by default). */
export function makeEmployee(over: Partial<Employee> & { id: string }): Employee {
  return {
    name: over.id,
    role: 'researcher',
    isFounder: false,
    skill: 50,
    specialty: null,
    salary: 360,
    morale: 62,
    burnout: 0,
    loyalty: 30,
    crunch: false,
    hiredTick: 0,
    rampWeeksLeft: 0,
    leaveWeeksLeft: 0,
    assignment: { kind: 'research', discipline: 'hardware' },
    lastSalaryChangeTick: null,
    ...over,
  };
}

/** Replaces the roster (and optionally other company fields) without touching anything else. */
export function withCompany(state: GameState, patch: Partial<GameState['company']>): GameState {
  return { ...state, company: { ...state.company, ...patch } };
}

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
