// Shared rules for the tutorial layer: when it is covered by something else, and when a chapter is offered.
import { useEffect, useState } from 'react';
import type { GameState } from '../../sim';
import { useGameStore } from '../store';
import type { ChapterId } from './steps';
import { doctrineTipReady, hasAvailableDoctrine } from './tips';
import { tutorialMatches } from './tutorialStore';
import type { TutorialPersisted } from './tutorialStore';

const POLL_MS = 300;

/** Whether a modal (event, offer, Help or any dialog marked aria-modal) covers the screen. */
export function useCovered(): boolean {
  const game = useGameStore((s) => s.game);
  const helpOpen = useGameStore((s) => s.helpOpen);
  const [modal, setModal] = useState(false);
  useEffect(() => {
    const check = (): void => setModal(document.querySelector('[aria-modal="true"]') !== null);
    check();
    const id = setInterval(check, POLL_MS);
    return () => clearInterval(id);
  }, []);
  return game === null || game.status !== 'running' || game.events.pending !== null || helpOpen || modal;
}

/** Chapter 2 and 3 offer conditions (spec §3), read from the game and the run's tutorial progress. */
export function offerFor(g: GameState | null, t: TutorialPersisted): ChapterId | null {
  if (!g || !tutorialMatches(t.runKey, g) || t.mode !== 'off') return null;
  if (t.ranInRun.includes(1) && !t.offered.includes(2)) {
    const team = g.company.staff.filter((e) => !e.isFounder).length;
    const launches = g.products.map((p) => p.launchedTick).filter((x): x is number => x !== null);
    const first = launches.length > 0 ? Math.min(...launches) : null;
    if (team >= 5 || (first !== null && g.tick - first >= 26)) return 2;
    return null;
  }
  if (t.ranInRun.includes(2) && !t.offered.includes(3)) {
    if (g.world.era >= 2 || (t.startTick !== null && g.tick - t.startTick >= 156) || (hasAvailableDoctrine(g) && doctrineTipReady(g))) return 3;
  }
  return null;
}

