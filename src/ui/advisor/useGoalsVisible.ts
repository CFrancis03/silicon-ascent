import { ALERTS } from '../../data/balance';
import type { GameState } from '../../sim';
import { usePrefs } from '../prefs';
import { useProfileStore } from '../profile/profileStore';
import { tutorialMatches, useTutorialStore } from '../tutorial/tutorialStore';

/** Whether the card shows: garage era, then the player's setting, else new profiles and tutorial runs. */
export function useGoalsVisible(g: GameState | null): boolean {
  const pref = usePrefs((s) => s.showGoals);
  const finished = useProfileStore((s) => s.profile.totals.finished);
  const tutorialOn = useTutorialStore((s) => s.mode === 'active' && tutorialMatches(s.runKey, g));
  if (!g) return false;
  return pref ?? (finished < ALERTS.checklist.showUntilRuns || tutorialOn);
}
