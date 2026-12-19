// Tutorial progress (docs/specs/tutorial.md §2, §3, §4). Persisted in localStorage under its own key, never in
// game saves. Progress belongs to one run (`runKey`): another save shows no tutorial.
import { create } from 'zustand';
import { readJson, removeKey, writeJson } from '../localSettings';
import { getRunNonce, onPlayerAction, useGameStore } from '../store';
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
  /** Game tick when the tutorial began in this run (the "weeks since run start" offer rule). null = unknown (a v1 migration): the first matching observe fills it with the current tick. */
  startTick: number | null;
  /** Chapter 1 length when this was written (8 since M31); absent = the old 10-step chapter, so the step index is remapped. */
  ch1?: 8;
}

/** Identifies a run: its seed plus the profile run id, so loading another save never shows this progress. */
export function runKeyOf(g: GameState): string {
  // Without a profile run id, the per-game UI nonce keeps two games on one seed apart.
  return `${String(g.seed)}:${g.meta.runId === null ? `x${getRunNonce()}` : String(g.meta.runId)}`;
}

/** Whether the stored tutorial progress belongs to this game. */
export function tutorialMatches(runKey: string | null, g: GameState | null): boolean {
  return g !== null && runKey !== null && runKey === runKeyOf(g);
}

const DEFAULTS: TutorialPersisted = { v: 2, runKey: null, mode: 'off', chapter: null, step: 0, offered: [], completed: [], ranInRun: [], startTick: null };

/** Step ids of the v1 tutorial (one chapter). Ids were kept, so a stored index maps by id. */
const OLD_CH1_REMOVED = 2;
const V1_IDS = ['welcome', 'hire', 'research', 'design', 'launch', 'marketing', 'runway', 'funding', 'events', 'victory'];

/** M31: steps `runway` and `funding` left chapter 1 (the advisor and garage goals carry them); a stored one resumes at `events`. */
const REMOVED_CH1 = new Set(['runway', 'funding']);
function chapter1Index(id: string): number {
  return Math.max(0, chapterOf(1).steps.findIndex((s) => s.id === (REMOVED_CH1.has(id) ? 'events' : id)));
}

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
      const step = chapter1Index(id);
      return { ...base, mode: 'active', chapter: 1, step, startTick: null };
    }
    if (status === 'done') return { ...base, completed: [1], ranInRun: [1], startTick: null };
    if (status === 'skipped') return { ...base, mode: 'ended' };
    return DEFAULTS;
  }
  const mode: TutorialMode = raw['mode'] === 'active' || raw['mode'] === 'ended' ? raw['mode'] : 'off';
  const chapter = isChapter(raw['chapter']) ? raw['chapter'] : null;
  const len = chapter === null ? 0 : chapterOf(chapter).steps.length;
  let step = typeof raw['step'] === 'number' && raw['step'] >= 0 && raw['step'] < len + OLD_CH1_REMOVED ? Math.floor(raw['step']) : 0;
  // A v2 save from before M31 indexes the old 10-step chapter 1: 6 and 7 (runway, funding) resume at events, later steps shift by 2.
  if (chapter === 1 && raw['ch1'] !== 8) step = step >= 6 ? Math.max(6, step - OLD_CH1_REMOVED) : step;
  if (step >= len) step = 0;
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
    startTick: typeof raw['startTick'] === 'number' ? raw['startTick'] : null,
    ch1: 8,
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
  /** A plain new game: drop any tutorial progress tied to another run (completed chapters stay). */
  detach: () => void;
  /** An offer card's Start. */
  acceptOffer: (chapter: ChapterId) => void;
  /** An offer card's Not now. */
  dismissOffer: (chapter: ChapterId) => void;
  /** Fill in an unknown start tick (v1 migration). */
  markStart: (tick: number) => void;
  /** Re-read persisted state (used by tests to simulate a reload). */
  reload: () => void;
  /** Clear everything (tests). */
  reset: () => void;
}

const persistedOf = (s: TutorialPersisted): TutorialPersisted => ({
  v: 2, runKey: s.runKey, mode: s.mode, chapter: s.chapter, step: s.step, offered: s.offered, completed: s.completed, ranInRun: s.ranInRun, startTick: s.startTick, ch1: 8,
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
        startTick: same && s.startTick !== null ? s.startTick : (g?.tick ?? null),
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
      if (s.chapter === null || !tutorialMatches(s.runKey, useGameStore.getState().game)) return;
      commit({ ...persistedOf(s), mode: 'off', chapter: null, step: 0, ranInRun: add(s.ranInRun, s.chapter) });
    },
    end: () => {
      const s = get();
      if (!tutorialMatches(s.runKey, useGameStore.getState().game)) return;
      commit({ ...persistedOf(s), mode: 'ended', chapter: null, step: 0 });
    },
    detach: () => commit({ ...persistedOf(get()), runKey: null, mode: 'off', chapter: null, step: 0, offered: [], ranInRun: [], startTick: null }),
    acceptOffer: (chapter) => {
      commit({ ...persistedOf(get()), offered: add(get().offered, chapter) });
      get().begin(chapter);
    },
    dismissOffer: (chapter) => commit({ ...persistedOf(get()), offered: add(get().offered, chapter) }),
    markStart: (tick) => {
      if (get().startTick === null) commit({ ...persistedOf(get()), startTick: tick });
    },
    reload: () => set(load()),
    reset: () => {
      removeKey(TUTORIAL_KEY);
      lastAutoGame = null;
      set({ ...DEFAULTS });
    },
  };
});

/**
 * The game object an automatic advance last happened for. One game change (a tick, an action, or a whole
 * dispatchBatch) moves the tutorial at most one step, whichever of the state check or an action listener sees it first.
 */
let lastAutoGame: GameState | null = null;
function autoAdvance(): void {
  const g = useGameStore.getState().game;
  if (g !== null && g === lastAutoGame) return;
  lastAutoGame = g;
  useTutorialStore.getState().advance();
}

/** The step currently shown for this game, or undefined when no chapter runs here. */
export function currentStep(g: GameState | null) {
  const s = useTutorialStore.getState();
  if (s.mode !== 'active' || !tutorialMatches(s.runKey, g)) return undefined;
  return stepOf(s.chapter, s.step);
}

// Advance on the player's actions, on game-state conditions and on UI signals. Registered once, at import.
onPlayerAction((action, before, after) => {
  const st = currentStep(after);
  if (st?.onAction?.(action, before, after) && !(st.requires && !st.requires.test(before))) autoAdvance();
});

onTourSignal((name) => {
  const g = useGameStore.getState().game;
  const st = currentStep(g);
  if (st?.signal === name && !(st.requires && g && !st.requires.test(g))) useTutorialStore.getState().advance();
});

useGameStore.subscribe((s, prev) => {
  if (s.game === prev.game || !s.game) return;
  const t = useTutorialStore.getState();
  // A migrated run has no known start tick: take the current one on the first matching observe.
  if (t.startTick === null && tutorialMatches(t.runKey, s.game)) t.markStart(s.game.tick);
  const st = currentStep(s.game);
  if (st?.check?.(s.game)) autoAdvance();
});
