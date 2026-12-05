// Tutorial progress (docs/specs/tutorial.md §2, §3, §4). Persisted in localStorage under its own key, never in
// game saves. Progress belongs to one run (`runKey`): another save shows no tutorial.
import { create } from 'zustand';
import { readJson, writeJson } from '../localSettings';
import { onPlayerAction, useGameStore } from '../store';
import type { GameState } from '../../sim';
import { chapterOf, stepOf } from './steps';
import type { ChapterId } from './steps';
import { onTourSignal } from './signals';

export type { ChapterId } from './steps';
export type TutorialMode = 'off' | 'active' | 'ended';
export const TUTORIAL_KEY = 'silicon-ascent.tutorial';

export interface TutorialPersisted {
  v: 2;
  /** runKeyOf(game) of the run the tutorial is running in; null matches no game. */
  runKey: string | null;
  /** 'active' = a chapter is running; 'ended' = End tutorial was pressed for this run (no more offers). */
  mode: TutorialMode;
  chapter: ChapterId | null;
  step: number;
  /** Chapter offers already shown in this run. */
  offered: ChapterId[];
  /** Chapters finished in any run (Help shows a tick). */
  completed: ChapterId[];
  /** Chapters finished or skipped in this run (they unlock the next offer). */
  ranInRun: ChapterId[];
  /** Game tick when the tutorial began in this run (the "weeks since run start" offer rule). */
  startTick: number;
}

/** Identifies a run: its seed plus the profile run id, so loading another save never shows this progress. */
export function runKeyOf(g: GameState): string {
  return `${String(g.seed)}:${g.meta.runId === null ? 'x' : String(g.meta.runId)}`;
}

/** Whether the stored tutorial progress belongs to this game. */
export function tutorialMatches(runKey: string | null, g: GameState | null): boolean {
  return g !== null && runKey !== null && runKey === runKeyOf(g);
}

const DEFAULTS: TutorialPersisted = { v: 2, runKey: null, mode: 'off', chapter: null, step: 0, offered: [], completed: [], ranInRun: [], startTick: 0 };

/** Step ids of the v1 tutorial (one chapter). Ids were kept, so a stored index maps by id. */
const V1_IDS = ['welcome', 'hire', 'research', 'design', 'launch', 'marketing', 'runway', 'funding', 'events', 'victory'];

const isChapter = (x: unknown): x is ChapterId => x === 1 || x === 2 || x === 3;
const chapterList = (x: unknown): ChapterId[] => (Array.isArray(x) ? [...new Set(x.filter(isChapter))] : []);

/** Reads either the v2 shape or the v1 `{ status, step, runKey }` shape. Corrupt values fall back to defaults. */
export function migrate(raw: Record<string, unknown>): TutorialPersisted {
  const runKey = typeof raw['runKey'] === 'string' ? raw['runKey'] : null;
  if (raw['v'] !== 2) {
    const status = raw['status'];
    const base: TutorialPersisted = { ...DEFAULTS, runKey };
    if (status === 'active') {
      const idx = typeof raw['step'] === 'number' ? Math.floor(raw['step']) : 0;
      const id = V1_IDS[idx] ?? 'welcome';
      const step = Math.max(0, chapterOf(1).steps.findIndex((s) => s.id === id));
      return { ...base, mode: 'active', chapter: 1, step };
    }
    if (status === 'done') return { ...base, completed: [1], ranInRun: [1] };
    if (status === 'skipped') return { ...base, mode: 'ended' };
    return DEFAULTS;
  }
  const mode: TutorialMode = raw['mode'] === 'active' || raw['mode'] === 'ended' ? raw['mode'] : 'off';
  const chapter = isChapter(raw['chapter']) ? raw['chapter'] : null;
  const len = chapter === null ? 0 : chapterOf(chapter).steps.length;
  const step = typeof raw['step'] === 'number' && raw['step'] >= 0 && raw['step'] < len ? Math.floor(raw['step']) : 0;
  const active = mode === 'active' && chapter !== null;
  return {
    v: 2,
    runKey,
    mode: active || mode === 'ended' ? mode : 'off',
    chapter: active ? chapter : null,
    step: active ? step : 0,
    offered: chapterList(raw['offered']),
    completed: chapterList(raw['completed']),
    ranInRun: chapterList(raw['ranInRun']),
    startTick: typeof raw['startTick'] === 'number' ? raw['startTick'] : 0,
  };
}

function load(): TutorialPersisted {
  return migrate(readJson<Record<string, unknown>>(TUTORIAL_KEY, {}));
}

const add = (list: readonly ChapterId[], c: ChapterId): ChapterId[] => (list.includes(c) ? [...list] : [...list, c]);

interface TutorialStore extends TutorialPersisted {
  /** Start a chapter in the current run (new game with tutorial, Help → Start, an accepted offer). Another run's progress is replaced. */
  begin: (chapter?: ChapterId) => void;
  /** Move to the next step (Next, Skip step, or the player did the thing). Finishing the last step completes the chapter. */
  advance: () => void;
  /** Leave the chapter: counts as done for the next offer but earns no tick. */
  skipChapter: () => void;
  /** Stop for this run: no more offers. */
  end: () => void;
  /** An offer card's Start. */
  acceptOffer: (chapter: ChapterId) => void;
  /** An offer card's Not now. */
  dismissOffer: (chapter: ChapterId) => void;
  /** Re-read persisted state (used by tests to simulate a reload). */
  reload: () => void;
  /** Clear everything (tests). */
  reset: () => void;
}

const persistedOf = (s: TutorialPersisted): TutorialPersisted => ({
  v: 2, runKey: s.runKey, mode: s.mode, chapter: s.chapter, step: s.step, offered: s.offered, completed: s.completed, ranInRun: s.ranInRun, startTick: s.startTick,
});

export const useTutorialStore = create<TutorialStore>((set, get) => {
  const commit = (p: TutorialPersisted): void => {
    writeJson(TUTORIAL_KEY, p);
    set(p);
  };
  /** Opening a step with `pauseOnEnter` pauses the game. */
  const enter = (): void => {
    const s = get();
    if (s.mode === 'active' && stepOf(s.chapter, s.step)?.pauseOnEnter) useGameStore.getState().setSpeed(0);
  };
  /** After moving to a step, a step whose `check` already holds is passed straight away. */
  const settle = (): void => {
    const g = useGameStore.getState().game;
    for (let guard = 0; guard < 30; guard++) {
      const s = get();
      if (s.mode !== 'active' || !tutorialMatches(s.runKey, g) || !g) return;
      if (stepOf(s.chapter, s.step)?.check?.(g)) step();
      else return;
    }
  };
  const step = (): void => {
    const s = get();
    if (s.mode !== 'active' || s.chapter === null) return;
    const ch = chapterOf(s.chapter);
    if (s.step + 1 >= ch.steps.length) {
      commit({ ...persistedOf(s), mode: 'off', chapter: null, step: 0, completed: add(s.completed, ch.id), ranInRun: add(s.ranInRun, ch.id) });
      return;
    }
    commit({ ...persistedOf(s), step: s.step + 1 });
    enter();
  };
  return {
    ...load(),
    begin: (chapter = 1) => {
      const g = useGameStore.getState().game;
      const key = g ? runKeyOf(g) : null;
      const s = get();
      const same = key !== null && s.runKey === key;
      commit({
        ...persistedOf(s),
        runKey: key,
        mode: 'active',
        chapter,
        step: 0,
        offered: same ? s.offered : [],
        ranInRun: same ? s.ranInRun : [],
        startTick: same ? s.startTick : (g?.tick ?? 0),
      });
      enter();
      settle();
    },
    advance: () => {
      step();
      settle();
    },
    skipChapter: () => {
      const s = get();
      if (s.chapter === null) return;
      commit({ ...persistedOf(s), mode: 'off', chapter: null, step: 0, ranInRun: add(s.ranInRun, s.chapter) });
    },
    end: () => commit({ ...persistedOf(get()), mode: 'ended', chapter: null, step: 0 }),
    acceptOffer: (chapter) => {
      commit({ ...persistedOf(get()), offered: add(get().offered, chapter) });
      get().begin(chapter);
    },
    dismissOffer: (chapter) => commit({ ...persistedOf(get()), offered: add(get().offered, chapter) }),
    reload: () => set(load()),
    reset: () => set({ ...DEFAULTS }),
  };
});

/** The step currently shown for this game, or undefined when no chapter runs here. */
export function currentStep(g: GameState | null) {
  const s = useTutorialStore.getState();
  if (s.mode !== 'active' || !tutorialMatches(s.runKey, g)) return undefined;
  return stepOf(s.chapter, s.step);
}

// Advance on the player's actions, on game-state conditions and on UI signals. Registered once, at import.
onPlayerAction((action, before, after) => {
  const st = currentStep(after);
  if (st?.onAction?.(action, before, after) && !(st.requires && !st.requires.test(before))) useTutorialStore.getState().advance();
});

onTourSignal((name) => {
  const g = useGameStore.getState().game;
  const st = currentStep(g);
  if (st?.signal === name && !(st.requires && g && !st.requires.test(g))) useTutorialStore.getState().advance();
});

useGameStore.subscribe((s, prev) => {
  if (s.game === prev.game || !s.game) return;
  const st = currentStep(s.game);
  if (st?.check?.(s.game)) useTutorialStore.getState().advance();
});
