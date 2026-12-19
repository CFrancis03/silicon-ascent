// M37 goal pace sampler (hooks-m37.md §2.3): after each played week, one sample of every goal candidate's paced value
// (newest samplesMax kept). Cleared on a new seed, a load or any tick jump; a key is dropped once it is no longer a
// candidate (an era change gives milestones new keys). Display memory only: never saved. The bar's goal is computed
// here once per game state and shared.
import { useEffect } from 'react';
import { create } from 'zustand';
import { ALERTS } from '../../data/balance';
import { goalCandidates, pickGoal, withEtas } from '../../sim';
import type { GameState, GoalCandidate, GoalId, GoalSamples, NextGoal } from '../../sim';
import { useGoalsStore } from '../advisor/goalsStore';
import { usePrefs } from '../prefs';
import { simContext, useGameStore } from '../store';
import { runKeyOf } from '../tutorial/tutorialStore';

type Samples = Record<string, { tick: number; v: number }[]>;

interface GoalPaceStore {
  samples: Samples;
  /** The bar's goal for the current game state (null = nothing in motion, or no game). */
  goal: NextGoal | null;
}

export const useGoalPace = create<GoalPaceStore>(() => ({ samples: {}, goal: null }));

/** The next samples after a played week at `tick`: one per candidate, ring of `max`, other keys dropped. */
export function pushSamples(samples: GoalSamples, cands: readonly GoalCandidate[], tick: number, max = ALERTS.hooks.goal.samplesMax): Samples {
  const out: Samples = {};
  for (const c of cands) {
    const prev = (samples[c.key] ?? []).filter((s) => s.tick < tick);
    out[c.key] = [...prev, { tick, v: c.paced }].slice(-max);
  }
  return out;
}

/** A step from `prev` to `next` that is one played week of the same game. */
export function isPlayedWeek(prev: GameState | null, next: GameState): boolean {
  return prev !== null && prev.seed === next.seed && prev.meta.runId === next.meta.runId && next.tick === prev.tick + 1;
}

function garageDoneOf(g: GameState): GoalId[] {
  const st = useGoalsStore.getState();
  return st.runKey === runKeyOf(g) ? st.done : [];
}

/** Keeps the samples and the bar's goal in step with the game. Mount once (App). */
export function useGoalPaceSampler(): void {
  useEffect(() => {
    let prev: GameState | null = useGameStore.getState().game;
    const update = (g: GameState | null, played: boolean, sameGame: boolean): void => {
      if (!g || g.status !== 'running' || !usePrefs.getState().showGoalBar) {
        useGoalPace.setState({ samples: sameGame ? useGoalPace.getState().samples : {}, goal: null });
        return;
      }
      const ctx = simContext(g);
      const cands = goalCandidates(g, ctx, garageDoneOf(g));
      let samples: Samples = sameGame ? useGoalPace.getState().samples : {};
      if (played) samples = pushSamples(samples, cands, g.tick);
      useGoalPace.setState({ samples, goal: pickGoal(withEtas(g, ctx, cands, samples)) });
    };
    update(prev, false, false);
    const offGame = useGameStore.subscribe((st) => {
      const next = st.game;
      if (next === prev) return;
      const before = prev;
      prev = next;
      if (!next) {
        update(null, false, false);
        return;
      }
      const played = isPlayedWeek(before, next);
      // An action inside the same week keeps the samples; a load, a new game or a jump clears them.
      const sameWeek = before !== null && before.seed === next.seed && before.meta.runId === next.meta.runId && before.tick === next.tick;
      update(next, played, played || sameWeek);
    });
    const offPrefs = usePrefs.subscribe((p, old) => {
      if (p.showGoalBar !== old.showGoalBar) update(useGameStore.getState().game, false, false);
    });
    const offGoals = useGoalsStore.subscribe(() => update(useGameStore.getState().game, false, true));
    return () => {
      offGame();
      offPrefs();
      offGoals();
    };
  }, []);
}
