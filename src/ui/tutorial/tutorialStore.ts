// Tutorial progress. Persisted in localStorage under its own key, never in game saves.
import { create } from 'zustand';
import { readJson, writeJson } from '../localSettings';
import { onPlayerAction, useGameStore } from '../store';
import type { GameState } from '../../sim';
import { TUTORIAL_STEPS } from './steps';

export type TutorialStatus = 'off' | 'active' | 'done' | 'skipped';
export const TUTORIAL_KEY = 'silicon-ascent.tutorial';

interface Persisted {
  status: TutorialStatus;
  step: number;
  /** The game this progress belongs to (see runKeyOf); null = none, so it matches no game. */
  runKey: string | null;
}

/** Identifies a run: its seed plus the profile run id, so loading another save never shows this progress. */
export function runKeyOf(g: GameState): string {
  return `${String(g.seed)}:${g.meta.runId === null ? 'x' : String(g.meta.runId)}`;
}

/** Whether the stored tutorial progress belongs to this game. */
export function tutorialMatches(runKey: string | null, g: GameState | null): boolean {
  return g !== null && runKey !== null && runKey === runKeyOf(g);
}

function load(): Persisted {
  const v = readJson<Partial<Persisted>>(TUTORIAL_KEY, {});
  const status: TutorialStatus = v.status === 'active' || v.status === 'done' || v.status === 'skipped' ? v.status : 'off';
  const step = typeof v.step === 'number' && v.step >= 0 && v.step < TUTORIAL_STEPS.length ? Math.floor(v.step) : 0;
  return { status, step, runKey: typeof v.runKey === 'string' ? v.runKey : null };
}

interface TutorialStore extends Persisted {
  /** Begin from the first step (new game with tutorial, or replay). */
  begin: () => void;
  /** Move to the next step (Next, Skip step, or the player did the thing). Finishing the last step completes it. */
  advance: () => void;
  /** Dismiss for good (until replayed). */
  skip: () => void;
  /** Re-read persisted state (used by tests to simulate a reload). */
  reload: () => void;
}

export const useTutorialStore = create<TutorialStore>((set, get) => {
  const commit = (p: Persisted): void => {
    writeJson(TUTORIAL_KEY, p);
    set(p);
  };
  return {
    ...load(),
    begin: () => {
      const g = useGameStore.getState().game;
      commit({ status: 'active', step: 0, runKey: g ? runKeyOf(g) : null });
    },
    advance: () => {
      const { status, step, runKey } = get();
      if (status !== 'active') return;
      if (step + 1 >= TUTORIAL_STEPS.length) commit({ status: 'done', step, runKey });
      else commit({ status: 'active', step: step + 1, runKey });
    },
    skip: () => commit({ status: 'skipped', step: get().step, runKey: get().runKey }),
    reload: () => set(load()),
  };
});

// Advance on the player's actions and on game-state conditions. Registered once, at import.
onPlayerAction((action) => {
  const { status, step, advance, runKey } = useTutorialStore.getState();
  if (status !== 'active' || !tutorialMatches(runKey, useGameStore.getState().game)) return;
  if (TUTORIAL_STEPS[step]?.onAction?.(action)) advance();
});

useGameStore.subscribe((s, prev) => {
  if (s.game === prev.game || !s.game) return;
  const { status, step, advance, runKey } = useTutorialStore.getState();
  if (status !== 'active' || !tutorialMatches(runKey, s.game)) return;
  if (TUTORIAL_STEPS[step]?.check?.(s.game)) advance();
});
