// Tip state (docs/specs/tutorial.md §5). `enabled` and `seen` live in localStorage for the browser; the queue
// lives only in memory. Tips never touch game saves.
import { create } from 'zustand';
import type { GameState } from '../../sim';
import { readJson, removeKey, writeJson } from '../localSettings';
import { getRunNonce, useGameStore } from '../store';
import { TIPS, TIP_K, fillTip, tipById } from './tips';
import { runKeyOf } from './tutorialStore';

export const TIPS_KEY = 'silicon-ascent.tips';

export interface QueuedTip {
  id: string;
  text: string;
  /** Game tick when it was queued (edge tips expire after TIP_K.expiryWeeks). */
  tick: number;
}

interface TipsPersisted {
  v: 1;
  enabled: boolean;
  seen: string[];
}

function load(): TipsPersisted {
  const v = readJson<Partial<TipsPersisted>>(TIPS_KEY, {});
  const seen = Array.isArray(v.seen) ? v.seen.filter((x): x is string => typeof x === 'string') : [];
  return { v: 1, enabled: typeof v.enabled === 'boolean' ? v.enabled : true, seen };
}

interface TipsStore extends TipsPersisted {
  queue: QueuedTip[];
  /** Look at a state change and queue the tips it triggers. `prev` is null on the first state after a load or new game. */
  observe: (prev: GameState | null, next: GameState) => void;
  /** Got it, Show me and Don't show tips all mark the tip seen. */
  markSeen: (id: string) => void;
  setEnabled: (on: boolean) => void;
  resetSeen: () => void;
  reload: () => void;
  /** Clear everything, including the stored key (tests). */
  reset: () => void;
}

export const useTipsStore = create<TipsStore>((set, get) => {
  /** The UI run nonce at the last observe: a change means a new game or a load happened since. */
  let lastNonce = getRunNonce();
  const persist = (p: Partial<TipsPersisted>): void => {
    const cur = get();
    const next: TipsPersisted = { v: 1, enabled: p.enabled ?? cur.enabled, seen: p.seen ?? cur.seen };
    writeJson(TIPS_KEY, next);
    set(next);
  };
  return {
    ...load(),
    queue: [],
    observe: (prev, next) => {
      const { enabled, seen } = get();
      if (!enabled) {
        if (get().queue.length > 0) set({ queue: [] });
        return;
      }
      const sameRun = prev !== null && runKeyOf(prev) === runKeyOf(next) && lastNonce === getRunNonce();
      lastNonce = getRunNonce();
      // Level tips need a prior observe in the same run too, so a freshly loaded save never opens with one.
      // Edge triggers need a real one-tick step inside the same run, not a load or a new game.
      const stepped = sameRun && prev !== null && next.tick >= prev.tick && next.tick - prev.tick <= 1;
      let queue = sameRun ? get().queue : [];
      // Drop expired edge tips and level tips whose condition no longer holds.
      queue = queue.filter((q) => {
        const def = tipById(q.id);
        if (!def || seen.includes(q.id)) return false;
        if (def.kind === 'edge') return next.tick - q.tick <= TIP_K.expiryWeeks && next.tick >= q.tick;
        return (def.level?.(next) ?? null) !== null;
      });
      for (const def of TIPS) {
        if (seen.includes(def.id) || queue.some((q) => q.id === def.id)) continue;
        const params = def.kind === 'edge' ? (stepped && prev ? (def.edge?.(prev, next) ?? null) : null) : sameRun ? (def.level?.(next) ?? null) : null;
        if (!params) continue;
        queue = [...queue, { id: def.id, text: fillTip(def.copy, params), tick: next.tick }].slice(-TIP_K.queueMax);
      }
      const old = get().queue;
      if (queue.length !== old.length || queue.some((q, i) => q.id !== old[i]?.id)) set({ queue });
    },
    markSeen: (id) => {
      persist({ seen: get().seen.includes(id) ? get().seen : [...get().seen, id] });
      set({ queue: get().queue.filter((q) => q.id !== id) });
    },
    setEnabled: (enabled) => {
      persist({ enabled });
      if (!enabled) set({ queue: [] });
    },
    resetSeen: () => persist({ seen: [] }),
    reload: () => {
      lastNonce = getRunNonce();
      set({ ...load(), queue: [] });
    },
    reset: () => {
      removeKey(TIPS_KEY);
      lastNonce = getRunNonce();
      set({ v: 1, enabled: true, seen: [], queue: [] });
    },
  };
});

// Evaluate after every tick and every successful action (both replace `game`). Registered once, at import.
useGameStore.subscribe((s, prev) => {
  if (s.game === prev.game || !s.game) return;
  useTipsStore.getState().observe(prev.game, s.game);
});
