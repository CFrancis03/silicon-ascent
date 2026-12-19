import { pluralize } from './format';
// M29 fix C (D14): research that sits idle (items queued, none running) stops the clock once, like the money pauses.
// UI-side counter over sim state; display only.
import { ALERTS } from '../data/balance';
import { researchAlerts } from '../sim';
import type { GameState } from '../sim';

/** Items are queued but none is in a research slot. (Nothing queued is a different alert; no one researching is another.) */
export function researchIsIdle(g: GameState): boolean {
  return g.status === 'running' && g.research.queue.length > 0 && g.research.active.length === 0;
}

/** Next consecutive-idle-weeks counter (resets to 0 the first week research runs again). */
export function nextIdleWeeks(prev: number, g: GameState): number {
  return researchIsIdle(g) ? prev + 1 : 0;
}

/** True the week the counter reaches the pause threshold (once per idle spell). */
export function idlePauseDue(weeks: number): boolean {
  return weeks === ALERTS.m29.idleResearchPauseWeeks;
}

export function researchIdleText(g: GameState, weeks: number): string {
  const why = researchAlerts(g).find((a) => a.id === 'research-stalled');
  const lead = `Paused: research has been idle for ${pluralize(weeks, 'week')} (nothing in your queue can start).`;
  return why ? `${lead} ${why.text}` : `${lead} Open the Tech Tree and queue something that can start.`;
}
