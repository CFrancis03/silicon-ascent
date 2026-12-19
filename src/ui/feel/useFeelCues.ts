import { useEffect } from 'react';
import { dashboardAlerts } from '../alerts';
import { usePrefs, soundIsOn } from '../prefs';
import { useGameStore } from '../store';
import type { GameState } from '../../sim';
import { armAudioUnlock, audio } from './audio';
import { FEEL } from './config';
import { useFeelUi } from './feelStore';
import type { CueId } from './cues';
import { prefersReducedMotion } from './useReducedMotion';
import { yearCardDue } from '../hooks/yearCardFlow';
import { tutorialMatches, useTutorialStore } from '../tutorial/tutorialStore';

/** A tutorial step is open in this game (the year card waits; the Finance link still has it). */
function tutorialOpen(g: GameState): boolean {
  const t = useTutorialStore.getState();
  return t.mode === 'active' && tutorialMatches(t.runKey, g);
}

/** Player products that went live between two states. */
export function launchedProducts(prev: GameState, next: GameState): GameState['products'] {
  const was = new Map(prev.products.map((p) => [p.id, p.launchedTick]));
  return next.products.filter((p) => p.launchedTick !== null && p.launchedTick !== (was.get(p.id) ?? null));
}

/** Card text for a tick's launches (null when none): one card, "2 products launched" for several. */
export function launchCardText(launched: GameState['products']): { categoryId: string; title: string; sub: string } | null {
  const first = launched[0];
  if (!first) return null;
  if (launched.length > 1) return { categoryId: first.categoryId, title: `${String(launched.length)} products launched`, sub: launched.map((p) => p.name).join(', ') };
  return { categoryId: first.categoryId, title: first.name, sub: first.version.major > 1 ? `v${String(first.version.major)} launched` : 'Launched' };
}

/** Cues a played step from `prev` to `next` should raise (never for a load: ticks must advance by 1, or end by an action). */
export function detectCues(prev: GameState, next: GameState, lastMoney: Map<string, number>): { id: CueId; variant?: string }[] {
  const out: { id: CueId; variant?: string }[] = [];
  if (prev.seed !== next.seed || next.tick < prev.tick || next.tick - prev.tick > 1) return out;
  if (prev.outcome === null && next.outcome !== null) out.push({ id: next.outcome.kind === 'victory' ? 'win' : 'loss' });
  if (next.tick - prev.tick !== 1) return out;
  if (next.world.era > prev.world.era) out.push({ id: 'era' });
  if (next.research.purchasedCount > prev.research.purchasedCount) out.push({ id: 'research' });
  if (launchedProducts(prev, next).length > 0) out.push({ id: 'launch' });
  if (next.status === 'running') {
    const before = new Set(dashboardAlerts(prev).map((a) => a.id));
    for (const a of dashboardAlerts(next)) {
      if ((a.id !== 'runway' && a.id !== 'bankrupt') || before.has(a.id)) continue;
      const at = lastMoney.get(a.id);
      if (at !== undefined && next.tick - at < FEEL.moneyCueWeeks) continue;
      lastMoney.set(a.id, next.tick);
      out.push({ id: 'money', variant: a.id });
    }
  }
  return out;
}

/** Wires the sound engine: first-gesture unlock, settings sync, and cues from played ticks. Renders nothing. */
export function useFeelCues(): void {
  useEffect(() => {
    const sync = (): void => {
      const s = usePrefs.getState().sound;
      audio.configure({ on: soundIsOn(s, prefersReducedMotion()), volume: s.volume, clicks: s.clicks });
    };
    sync();
    const offPrefs = usePrefs.subscribe(sync);
    const offUnlock = armAudioUnlock();
    const lastMoney = new Map<string, number>();
    let prev = useGameStore.getState().game;
    const offGame = useGameStore.subscribe((st) => {
      const next = st.game;
      const before = prev;
      prev = next;
      // A year card belongs to its game: a new game, a load back in time or the menu drops it.
      if (useFeelUi.getState().yearCard !== null && (!next || (before && (next.seed !== before.seed || next.tick < before.tick)))) useFeelUi.setState({ yearCard: null });
      if (next !== before && before && next) {
        const cues = detectCues(before, next, lastMoney);
        if (cues.some((c) => c.id === 'era')) {
          // The era card pauses the clock until Continue (a major event).
          useFeelUi.getState().showEraCard({ era: next.world.era, resumeSpeed: st.speed });
          useGameStore.setState({ speed: 0 });
        }
        // M37: the year-end card pauses the same way, queued behind an era card fired on the same tick.
        const yearEnd = yearCardDue(before, next, usePrefs.getState().yearCard, tutorialOpen(next));
        if (yearEnd !== null) {
          useFeelUi.getState().showYearCard({ endTick: yearEnd, resumeSpeed: st.speed });
          useGameStore.setState({ speed: 0 });
        }
        if (cues.some((c) => c.id === 'launch')) {
          const card = launchCardText(launchedProducts(before, next));
          if (card) useFeelUi.getState().showLaunch(card);
        }
        if (cues.length > 0) audio.playBest(cues, next.world.era);
      }
    });
    const onClick = (e: MouseEvent): void => {
      const t = e.target;
      if (t instanceof Element && t.closest('button.primary')) audio.play('click', useGameStore.getState().game?.world.era ?? 1);
    };
    document.addEventListener('click', onClick, true);
    return () => {
      offPrefs();
      offUnlock();
      offGame();
      document.removeEventListener('click', onClick, true);
    };
  }, []);
}
