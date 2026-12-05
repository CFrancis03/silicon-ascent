import type { Difficulty } from '../../sim';
import { useProfileStore } from '../profile/profileStore';
import { useGameStore } from '../store';
import { useTutorialStore } from '../tutorial/tutorialStore';

/** A random ranked seed in [1, 2^31 - 1] from crypto.getRandomValues (ranked runs never use a typed seed). */
export function rankedSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return ((buf[0] ?? 0) % 2_147_483_647) + 1;
}

/**
 * Starts a ranked run (garage start, default trait, no passives, Ironman) bound to the profile.
 * Returns an error message, or null when the game started.
 */
export function startRankedRun(difficulty: Difficulty, seed: number = rankedSeed()): string | null {
  const err = useProfileStore
    .getState()
    .startRun(difficulty, ({ runId, profileId }) => useGameStore.getState().newGame({ seed, difficulty, ranked: true, runId, profileId }), true);
  if (err === null) useTutorialStore.getState().detach();
  return err;
}
