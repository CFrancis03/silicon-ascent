// M39 G weekly sprint (docs/specs/m39-living-market.md §G): the run's own end, the sprint's state and the weekly
// run bans it adds. Pure, no imports beyond types, so every system (victory, events, hooks, replay, actions) can read
// them without import cycles.
import type { Balance, Channel, DeepReadonly, GameState, WeeklySprint } from './types';

/** The run's sprint (meta.weekly.sprint), or null for every other run (and saves from before). */
export function sprintOf(state: Pick<GameState, 'meta'>): WeeklySprint | null {
  const meta = state.meta as GameState['meta'] | undefined;
  return meta?.weekly?.sprint ?? null;
}

/** The tick the run ends at: the sprint's endTick, else time.endTick (2045). The timeout check reads this. */
export function runEndTick(state: Pick<GameState, 'meta'>, balance: DeepReadonly<Pick<Balance, 'time'>>): number {
  return sprintOf(state)?.endTick ?? balance.time.endTick;
}

/** Message of an action a sprint rules out (a sale, retiring). */
export const SPRINT_NO_SALE = 'Weekly sprint: the company is not for sale.';
export const SPRINT_NO_RETIRE = 'Weekly sprint: the run ends at the sprint deadline, so there is no retiring early.';

/** M39 G: why `ch` fulfilment contracts are banned in this run (meta.weekly.bans.contracts, a weekly twist), else null. */
export function contractBanned(state: Pick<GameState, 'meta'>, ch: Channel): string | null {
  const meta = state.meta as GameState['meta'] | undefined;
  const banned = meta?.weekly?.bans.contracts ?? [];
  return banned.includes(ch) ? `Weekly twist: no ${ch} contracts.` : null;
}
