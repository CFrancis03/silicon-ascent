// M27 §1.1: when a milestone is met, say so and (by default) stop the clock so the player can decide to claim it.
import { ALERTS } from '../data/balance';
import { MILESTONE_LABEL, newlyMetMilestones } from '../sim';
import type { GameState } from '../sim';

/** The notice for milestones met this tick (null when none), and whether it stops the clock. */
export function milestoneNotice(prev: GameState, next: GameState): { pause: boolean; text: string } | null {
  if (next.status !== 'running') return null;
  const met = newlyMetMilestones(prev, next);
  if (met.length === 0) return null;
  const list = met.map((m) => `${MILESTONE_LABEL[m.path]}, era ${String(m.era)}`).join('; ');
  return { pause: ALERTS.race.pauseOnMilestone, text: `Milestone met: ${list}. Claim it on the Dashboard (Next goals), or leave it unclaimed.` };
}
