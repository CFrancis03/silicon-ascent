// UI state. The GameState lives here but is only ever replaced via sim functions (step / applyAction / createGame).
import { create } from 'zustand';
import { applyAction, createGame, makeContext, step } from '../sim';
import type { Action, GameState, NewGameOptions, TickContext } from '../sim';
import { saveToSlot } from './persistence';
import type { SlotId } from './persistence';

export type Speed = 0 | 1 | 2 | 4;
export const SCREENS = [
  { id: 'dashboard', label: 'Dashboard', key: 'd' },
  { id: 'people', label: 'Company / People', key: 'c' },
  { id: 'products', label: 'Products', key: 'p' },
  { id: 'tech', label: 'Tech Tree', key: 't' },
  { id: 'market', label: 'Market', key: 'm' },
  { id: 'rivals', label: 'Rivals', key: 'r' },
  { id: 'finance', label: 'Finance', key: 'f' },
  { id: 'events', label: 'Events', key: 'e' },
] as const;
export type ScreenId = (typeof SCREENS)[number]['id'];

/** In-game quarter = 13 weeks. */
export const AUTOSAVE_TICKS = 13;
/** Real milliseconds per tick at each speed (1x ~ 2 ticks/s). */
export const TICK_MS: Record<Exclude<Speed, 0>, number> = { 1: 500, 2: 250, 4: 125 };

export interface Toast {
  id: number;
  kind: 'error' | 'info';
  text: string;
}

interface UiStore {
  game: GameState | null;
  speed: Speed;
  screen: ScreenId;
  toasts: Toast[];
  newGame: (opts: NewGameOptions) => string | null;
  loadGame: (state: GameState) => void;
  quitToMenu: () => void;
  setSpeed: (speed: Speed) => void;
  togglePause: () => void;
  setScreen: (screen: ScreenId) => void;
  dispatch: (action: Action) => boolean;
  tick: () => void;
  saveSlot: (slot: SlotId) => void;
  pushToast: (kind: Toast['kind'], text: string) => void;
  dismissToast: (id: number) => void;
}

let ctx: TickContext | null = null;
let lastSpeed: Exclude<Speed, 0> = 1;
let toastId = 0;
const MAX_TOASTS = 4;

function ctxFor(state: GameState): TickContext {
  ctx ??= makeContext(state);
  return ctx;
}

/** Whether the sim needs the player's attention (pending event or game over). */
function needsPause(g: GameState): boolean {
  return g.status !== 'running' || g.events.pending !== null;
}

export const useGameStore = create<UiStore>((set, get) => ({
  game: null,
  speed: 0,
  screen: 'dashboard',
  toasts: [],

  newGame: (opts) => {
    try {
      const game = createGame(opts);
      ctx = makeContext(game);
      set({ game, speed: 0, screen: 'dashboard', toasts: [] });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Could not start a new game.';
    }
  },

  loadGame: (game) => {
    ctx = makeContext(game);
    set({ game, speed: 0, screen: 'dashboard', toasts: [] });
  },

  quitToMenu: () => set({ game: null, speed: 0 }),

  setSpeed: (speed) => {
    const g = get().game;
    if (speed !== 0) {
      lastSpeed = speed;
      if (g && needsPause(g)) {
        get().pushToast('info', g.status !== 'running' ? 'The game is over.' : 'Resolve the pending event first.');
        return;
      }
    }
    set({ speed });
  },

  togglePause: () => {
    const { speed, setSpeed } = get();
    setSpeed(speed === 0 ? lastSpeed : 0);
  },

  setScreen: (screen) => set({ screen }),

  dispatch: (action) => {
    const g = get().game;
    if (!g) return false;
    const result = applyAction(g, action, ctxFor(g));
    if (result.error !== null) {
      get().pushToast('error', result.error);
      return false;
    }
    set({ game: result.state });
    return true;
  },

  tick: () => {
    const g = get().game;
    if (!g) return;
    const next = step(g, [], ctxFor(g));
    const patch: Partial<UiStore> = { game: next };
    if (needsPause(next)) patch.speed = 0;
    set(patch);
    if (next.tick % AUTOSAVE_TICKS === 0 && next.status === 'running') saveToSlot('auto', next);
  },

  saveSlot: (slot) => {
    const g = get().game;
    if (!g) return;
    const err = saveToSlot(slot, g);
    get().pushToast(err ? 'error' : 'info', err ?? `Saved to ${slot === 'auto' ? 'autosave' : `slot ${String(slot)}`}.`);
  },

  pushToast: (kind, text) =>
    set((s) => ({ toasts: [...s.toasts, { id: ++toastId, kind, text }].slice(-MAX_TOASTS) })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
