// Garage goals latch (M31 spec §4): completion is kept in localStorage (`silicon-ascent.goals` v1), never in saves,
// so a goal never un-ticks. `allDoneTick` (week the sixth goal was met) lets the panel say "Garage done." for 13 weeks.
import { create } from 'zustand';
import type { GoalId } from '../../sim';
import { readJson, writeJson } from '../localSettings';

export const GOALS_KEY = 'silicon-ascent.goals';
export const GOALS_DONE_WEEKS = 13;

export interface GoalsPersisted {
  v: 1;
  runKey: string | null;
  done: GoalId[];
  /** The player folded the card. */
  hidden: boolean;
  allDoneTick: number | null;
}

const EMPTY: GoalsPersisted = { v: 1, runKey: null, done: [], hidden: false, allDoneTick: null };

function load(): GoalsPersisted {
  const r = readJson<Partial<GoalsPersisted>>(GOALS_KEY, {});
  if (r.v !== 1) return EMPTY;
  return {
    v: 1,
    runKey: typeof r.runKey === 'string' ? r.runKey : null,
    done: Array.isArray(r.done) ? r.done : [],
    hidden: r.hidden === true,
    allDoneTick: typeof r.allDoneTick === 'number' ? r.allDoneTick : null,
  };
}

interface GoalsStore extends GoalsPersisted {
  /** Latch newly met goals for `runKey` (another run's latch is replaced). */
  latch: (runKey: string, met: readonly GoalId[], total: number, tick: number) => void;
  setHidden: (hidden: boolean) => void;
  reload: () => void;
}

export const useGoalsStore = create<GoalsStore>((set, get) => {
  const commit = (p: GoalsPersisted): void => {
    writeJson(GOALS_KEY, p);
    set(p);
  };
  const cur = (): GoalsPersisted => {
    const s = get();
    return { v: 1, runKey: s.runKey, done: s.done, hidden: s.hidden, allDoneTick: s.allDoneTick };
  };
  return {
    ...load(),
    latch: (runKey, met, total, tick) => {
      const base = cur().runKey === runKey ? cur() : { ...EMPTY, runKey };
      const done = [...new Set([...base.done, ...met])];
      if (done.length === base.done.length && base.runKey === get().runKey) return;
      commit({ ...base, done, allDoneTick: base.allDoneTick ?? (done.length >= total ? tick : null) });
    },
    setHidden: (hidden) => commit({ ...cur(), hidden }),
    reload: () => set(load()),
  };
});
