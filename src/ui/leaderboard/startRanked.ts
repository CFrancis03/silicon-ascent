import type { Difficulty } from '../../sim';
import { useProfileStore } from '../profile/profileStore';
import { useGameStore } from '../store';
import { useTutorialStore } from '../tutorial/tutorialStore';
import { ensurePlayerId } from './identity';

/** A random ranked seed in [1, 2^31 - 1] from crypto.getRandomValues (ranked runs never use a typed seed). */
export function rankedSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return ((buf[0] ?? 0) % 2_147_483_647) + 1;
}

/**
 * Starts a ranked run (garage start, default trait, no passives, Ironman) bound to the profile and to the player's
 * leaderboard id (created on first use; the server only accepts the run from the same identity).
 * Resolves to an error message, or null when the game started.
 */
export async function startRankedRun(difficulty: Difficulty, seed: number = rankedSeed()): Promise<string | null> {
  let playerId: string;
  try {
    playerId = await ensurePlayerId();
  } catch {
    return 'Could not create your leaderboard identity in this browser.';
  }
  const err = useProfileStore
    .getState()
    .startRun(difficulty, ({ runId, profileId }) => useGameStore.getState().newGame({ seed, difficulty, ranked: true, playerId, runId, profileId }), true);
  if (err === null) useTutorialStore.getState().detach();
  return err;
}
