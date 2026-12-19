// The advisor's items for the open game, computed once per game state and shared by the Dashboard panel, the top bar
// chip and the alert list. Empty when the player hid the advisor (Help -> Tutorial -> Settings).
import { useMemo } from 'react';
import { advise, replacedByAdvice } from '../../sim';
import type { Advice, GameState } from '../../sim';
import { usePrefs } from '../prefs';
import { returnToResearchOffer } from '../returnToResearch';
import { simContext, useGameStore } from '../store';

const NONE: Advice[] = [];
const cache = new WeakMap<GameState, Advice[]>();

/** "Queued, but nobody does research" has no sim fix; the UI offers the existing Return-the-team action. */
function withResearchFix(g: GameState, a: Advice): Advice {
  if (a.cause !== 'research' || a.fix.length > 0 || !a.text.includes('nobody does research')) return a;
  const offer = returnToResearchOffer(g);
  if (!offer) return a;
  const n = offer.ids.length;
  return { ...a, fix: [offer.action], fixText: `Return ${String(n)} ${n === 1 ? 'person' : 'people'} to research (${offer.discipline}).` };
}

export function adviceOf(g: GameState): Advice[] {
  let a = cache.get(g);
  if (!a) {
    a = advise(g, simContext(g)).map((x) => withResearchFix(g, x));
    cache.set(g, a);
  }
  return a;
}

export function useAdvice(): Advice[] {
  const g = useGameStore((s) => s.game);
  const on = usePrefs((s) => s.showAdvisor);
  return useMemo(() => (on && g ? adviceOf(g) : NONE), [g, on]);
}

const NO_IDS: ReadonlySet<string> = new Set();
/** Alert ids and money-panel hints hidden while an advice item covers them. */
export function useReplaced(): ReadonlySet<string> {
  const items = useAdvice();
  return useMemo(() => (items.length === 0 ? NO_IDS : replacedByAdvice(items)), [items]);
}

/** Bad and warn items (the top bar chip's count). */
export const urgentCount = (items: readonly Advice[]): number => items.filter((i) => i.severity !== 'info').length;
