// Novice bot (docs/specs/first-hour-m31.md §5): a stand-in for a new player who reads the advisor. Each week it reads
// `advise` on the start-of-week state, holds what the shown items say to hold (and keeps each hold for NOVICE.holdWeeks
// after it was last shown), plays the naive policy minus the held action types, then applies the fix of the
// highest-ranked item that has one, action by action on the post-naive state (a failing action is skipped). The naive
// bot itself is unchanged and stays the baseline.
import { advise } from '../../../src/sim';
import type { Action, ActionType, GameState } from '../../../src/sim';
import { tryAction } from './common';
import { createNaiveBot } from './naive';
import { NOVICE } from './policy';
import type { Bot, BotDef } from './types';

export function createNoviceBot(): Bot {
  /** Hold → the last tick the advisor showed it. */
  const shown = new Map<ActionType, number>();
  let holds = new Set<ActionType>();
  const naive = createNaiveBot({ skip: (type) => holds.has(type) });
  return {
    id: 'novice',
    name: 'Novice',
    act(state, ctx, rng) {
      const items = advise(state, ctx);
      for (const item of items) for (const h of item.hold) shown.set(h, state.tick);
      holds = new Set<ActionType>();
      for (const [h, t] of shown) if (state.tick - t < NOVICE.holdWeeks) holds.add(h);

      const out = naive.act(state, ctx, rng);
      let s: GameState = state;
      for (const a of out) s = tryAction(s, ctx, a) ?? s;

      const item = items.find((x) => x.fix.length > 0);
      if (item) {
        for (const a of item.fix) {
          const next = tryAction(s, ctx, a);
          if (next === null) continue;
          s = next;
          out.push(a satisfies Action);
        }
      }
      return out;
    },
  };
}

export const noviceBotDef: BotDef = {
  id: 'novice',
  name: 'Novice (naive + advisor)',
  kind: 'baseline',
  status: 'ready',
  description:
    'The naive bot that heeds the advisor: holds what the shown advice says to hold for a quarter, and applies the top item\'s fix each week.',
  create: createNoviceBot,
};
