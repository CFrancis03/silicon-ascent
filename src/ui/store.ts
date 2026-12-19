// UI state. The GameState lives here but is only ever replaced via sim functions (step / applyAction / createGame).
import { eraChangeText } from './eraRamp';
import { create } from 'zustand';
import { gameData } from '../data';
import { advise, applyAction, computeStartNote, createGame, makeContext, newMoneyTrouble, productMarkers, ROLL_LOG_PREFIX, runwayChange, step } from '../sim';
import { milestoneNotice } from './milestoneNotice';
import type { Action, ActionResult, Advice, GameState, NewGameOptions, ProductMarker, TickContext } from '../sim';
import { saveToSlot } from './persistence';
import { fmtMoney } from './format';
import { victoryNotices } from './portfolioAlerts';
import { idlePauseDue, nextIdleWeeks, researchIdleText } from './researchIdle';
import { moneyTroubleText, runwayNoteText } from './moneyText';
import { applyStandingAnswer, useEarningsPolicy } from './earningsPolicy';
import { moonshotFailures } from './moonshotNotice';
import type { MoonshotNotice } from './moonshotNotice';
import { usePrefs } from './prefs';
import { useProfileStore } from './profile/profileStore';
import { usePeopleUi } from './screens/people/peopleStore';
import { useTreeUi } from './screens/techTree/uiStore';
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

/** Screens that can be browsed read-only once the run has ended; any other nav button shows the end-of-run screen. */
export const END_REVIEW_SCREENS: readonly ScreenId[] = ['dashboard', 'finance', 'products', 'market', 'rivals', 'events'];

/** In-game quarter = 13 weeks. */
export const AUTOSAVE_TICKS = 13;
/** Real milliseconds per tick at each speed (1x ~ 2 ticks/s). */
export const TICK_MS: Record<Exclude<Speed, 0>, number> = { 1: 500, 2: 250, 4: 125 };

/** UI-side weekly history per product (the sim keeps only last-week figures). Display only. */
export interface ProductHistory {
  revenue: number[];
  share: number[];
  /** Tick of the newest value (older values are one tick apart each). */
  lastTick: number;
  /** What changed around this product, newest last (rival launches and price cuts, own price/update, events). */
  marks: ProductMarker[];
}
const HISTORY_WEEKS = 52;

export interface Toast {
  id: number;
  kind: 'error' | 'info' | 'achievement';
  text: string;
  /** Toasts with the same group replace each other. */
  group?: string;
  /** How many identical toasts this one stands for (shown as "x3"). */
  count?: number;
  /** M31: the advisor item behind a money-trouble toast; the toast gets a Go button. */
  advice?: Advice;
}

interface UiStore {
  game: GameState | null;
  speed: Speed;
  screen: ScreenId;
  /** After the run ends: browsing a read-only screen instead of the post-mortem (see `END_REVIEW_SCREENS`). */
  endReview: boolean;
  /** Back from the read-only browse to the end-of-run screen. */
  backToPostMortem: () => void;
  toasts: Toast[];
  /** One-time notes that stay on the Dashboard alert list for a while (a lost dominated segment), newest last. */
  notices: { id: string; text: string; tick: number }[];
  /** A failed moonshot roll waiting to be acknowledged (L5). The clock stays stopped while it is open. */
  moonshotNotice: MoonshotNotice | null;
  dismissMoonshotNotice: () => void;
  helpOpen: boolean;
  /** Tick of the last successful quarterly autosave (null = none yet this session). */
  lastAutosaveTick: number | null;
  setHelp: (open: boolean) => void;
  /** Advance exactly one week while paused. */
  stepWeek: () => void;
  productHistory: Record<string, ProductHistory>;
  newGame: (opts: NewGameOptions) => string | null;
  loadGame: (state: GameState) => void;
  quitToMenu: () => void;
  setSpeed: (speed: Speed) => void;
  togglePause: () => void;
  setScreen: (screen: ScreenId) => void;
  dispatch: (action: Action) => boolean;
  /** Like `dispatch` but shows no error toast and returns the full result (bulk actions summarise it themselves). */
  dispatchQuiet: (action: Action) => ActionResult | null;
  /** Applies several actions in order with a single store update; returns one result per action (null when no game). */
  dispatchBatch: (actions: readonly Action[]) => (ActionResult | null)[];
  tick: () => void;
  saveSlot: (slot: SlotId) => void;
  /** `group`: a new toast replaces the group's previous one (a run of hires leaves one runway note, not four). */
  pushToast: (kind: Toast['kind'], text: string, group?: string) => void;
  dismissToast: (id: number) => void;
}

/** Observers of successful player actions (the tutorial advances on these). */
export type ActionListener = (action: Action, before: GameState, after: GameState) => void;
const actionListeners = new Set<ActionListener>();
export function onPlayerAction(fn: ActionListener): () => void {
  actionListeners.add(fn);
  return () => actionListeners.delete(fn);
}

/**
 * Unique per game the UI opens (new game or load). A run with no profile run id (read-only profile, old saves) is
 * told apart by this, so two games on the same seed never share tutorial or tip state. UI only: Date.now and
 * Math.random are fine here, never in src/sim.
 */
let runNonce = 'init';
let nonceCount = 0;
function freshNonce(): void {
  runNonce = `${Date.now().toString(36)}${(++nonceCount).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
export function getRunNonce(): string {
  return runNonce;
}

let ctx: TickContext | null = null;
let lastSpeed: Exclude<Speed, 0> = 1;
let toastId = 0;

/** M29 E10: the outcome of an event's chance roll is toasted, with the line that says what it did ("Ana left for Rival"). */
function announceRolls(g: GameState | null, from: number, push: (kind: 'info' | 'error', text: string) => void): void {
  if (!g) return;
  for (let i = from; i < g.log.length; i++) {
    const line = g.log[i];
    if (!line?.text.startsWith(ROLL_LOG_PREFIX)) continue;
    const after = g.log[i + 1];
    const follow = after && !after.text.startsWith(ROLL_LOG_PREFIX) ? ` ${after.text}` : '';
    push(line.kind === 'bad' ? 'error' : 'info', `${line.text.slice(ROLL_LOG_PREFIX.length)}${follow}`);
  }
}
/** Consecutive weeks research has sat idle with items queued (D14). Reset with each game. */
let researchIdleWeeks = 0;
const MAX_TOASTS = 4;

function ctxFor(state: GameState): TickContext {
  ctx ??= makeContext(state);
  return ctx;
}

/** The shared sim context (for read-only previews that call pure sim functions). */
export function simContext(state: GameState): TickContext {
  return ctxFor(state);
}

/** Decisions that change what the company pays each week: a brief "runway X -> Y" note follows them (M24 F2). */
const RUNWAY_NOTE_ACTIONS: ReadonlySet<string> = new Set(['hire', 'fire', 'setSalary', 'moveOffice', 'setMarketing', 'setRentedCompute', 'buyCompute', 'takeLoan', 'repayLoan', 'setStaffPolicy']);

function noteRunway(before: GameState, after: GameState): void {
  const text = runwayNoteText(runwayChange(before, after));
  if (text) useGameStore.getState().pushToast('info', text, 'runway');
}

/** Whether the sim needs the player's attention (pending event or game over). */
function needsPause(g: GameState): boolean {
  return g.status !== 'running' || g.events.pending !== null;
}

/** When a run ends, credit it to the profile. applyRunToProfile credits an open run once, so repeats are no-ops. */
function creditIfEnded(before: GameState, after: GameState): void {
  if (before.status === 'running' && after.status !== 'running') useProfileStore.getState().creditRun(after);
}

function appendHistory(prev: Record<string, ProductHistory>, g: GameState, before: GameState | null): Record<string, ProductHistory> {
  const out: Record<string, ProductHistory> = {};
  for (const p of g.products) {
    if (p.stage === 'development' || p.stage === 'retired') continue;
    const h = prev[p.id];
    const share = p.last.targetShare;
    out[p.id] = {
      revenue: [...(h?.revenue ?? []), p.last.revenue + p.last.feeRevenue].slice(-HISTORY_WEEKS),
      share: [...(h?.share ?? []), share].slice(-HISTORY_WEEKS),
      lastTick: g.tick,
      marks: [...(h?.marks ?? []), ...(before ? productMarkers(before, g, p.id) : [])].filter((m) => m.tick > g.tick - HISTORY_WEEKS),
    };
  }
  return out;
}

export const useGameStore = create<UiStore>((set, get) => ({
  game: null,
  speed: 0,
  screen: 'dashboard',
  endReview: false,
  backToPostMortem: () => set({ endReview: false }),
  toasts: [],
  notices: [],
  moonshotNotice: null,
  dismissMoonshotNotice: () => set({ moonshotNotice: null }),
  helpOpen: false,
  lastAutosaveTick: null,
  setHelp: (helpOpen) => set({ helpOpen }),
  stepWeek: () => {
    const { game, speed } = get();
    if (game && speed === 0 && !needsPause(game) && get().moonshotNotice === null) get().tick();
  },
  productHistory: {},

  newGame: (opts) => {
    try {
      const game = createGame(opts);
      ctx = makeContext(game);
      researchIdleWeeks = 0;
      freshNonce();
      set({ game, speed: 0, screen: 'dashboard', endReview: false, toasts: [], notices: [], moonshotNotice: null, productHistory: {}, lastAutosaveTick: null });
      usePeopleUi.getState().reset();
      useTreeUi.getState().reset();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Could not start a new game.';
    }
  },

  loadGame: (loaded) => {
    // Brutal and ranked runs are ironman (spec §5): a save behind the autosave mark marks the run (Hard LP, no Brutal achievements).
    const { state: game, broken } = useProfileStore.getState().checkLoad(loaded);
    ctx = makeContext(game);
    researchIdleWeeks = 0;
    freshNonce();
    set({ game, speed: 0, screen: 'dashboard', endReview: false, toasts: [], notices: [], moonshotNotice: null, productHistory: {}, lastAutosaveTick: null });
    usePeopleUi.getState().reset();
    useTreeUi.getState().reset();
    if (broken) {
      get().pushToast('error', 'Ironman broken: this save is older than your last autosave. This run now earns reduced LP, no Brutal-only achievements, and cannot be ranked.');
    }
  },

  quitToMenu: () => {
    const g = get().game;
    // Every running game is written to the autosave slot on quit, so the weeks since the last quarterly autosave survive.
    if (g && g.status === 'running') {
      if (saveToSlot('auto', g) === null && g.meta.ironman) useProfileStore.getState().noteAutosave(g);
    }
    set({ game: null, speed: 0 });
  },

  setSpeed: (speed) => {
    const g = get().game;
    if (speed !== 0) {
      lastSpeed = speed;
      if (g && (needsPause(g) || get().moonshotNotice !== null)) {
        get().pushToast('info', g.status !== 'running' ? 'The game is over.' : get().moonshotNotice !== null && !needsPause(g) ? 'Close the moonshot report first.' : 'Resolve the pending event or offer first.');
        return;
      }
    }
    set({ speed });
  },

  togglePause: () => {
    const { speed, setSpeed } = get();
    setSpeed(speed === 0 ? lastSpeed : 0);
  },

  setScreen: (screen) => {
    // L27: a bulk-action result ("Push reverted...") belongs to the screen it was made on; it must not follow the player.
    if (get().screen !== screen) usePeopleUi.getState().setMessage(null);
    const g = get().game;
    set({ screen, endReview: g !== null && g.status !== 'running' && END_REVIEW_SCREENS.includes(screen) });
  },

  dispatchQuiet: (action) => {
    const g = get().game;
    if (!g) return null;
    const result = applyAction(g, action, ctxFor(g));
    if (result.error !== null) return result;
    set({ game: result.state });
    creditIfEnded(g, result.state);
    if (RUNWAY_NOTE_ACTIONS.has(action.type)) noteRunway(g, result.state);
    actionListeners.forEach((fn) => fn(action, g, result.state));
    return result;
  },

  dispatchBatch: (actions) => {
    const start = get().game;
    if (!start) return actions.map(() => null);
    let cur = start;
    const results: ActionResult[] = [];
    const applied: [Action, GameState, GameState][] = [];
    for (const action of actions) {
      const result = applyAction(cur, action, ctxFor(cur));
      results.push(result);
      if (result.error === null) {
        applied.push([action, cur, result.state]);
        cur = result.state;
      }
    }
    if (cur !== start) {
      set({ game: cur });
      creditIfEnded(start, cur);
      for (const [a, b, c] of applied) {
        actionListeners.forEach((fn) => fn(a, b, c));
      }
    }
    return results;
  },

  dispatch: (action) => {
    const before = get().game?.log.length ?? 0;
    const result = get().dispatchQuiet(action);
    if (!result) return false;
    if (result.error !== null) {
      get().pushToast('error', result.error);
      return false;
    }
    if (action.type === 'resolveEvent' || action.type === 'respondToOffer') announceRolls(get().game, before, get().pushToast);
    return true;
  },

  tick: () => {
    const g = get().game;
    if (!g) return;
    const stepped = step(g, [], ctxFor(g));
    // M18: an opted-in standing answer takes the routine earnings call without stopping the clock.
    const standing = applyStandingAnswer(stepped, useEarningsPolicy.getState().choice);
    const next = standing.state;
    const patch: Partial<UiStore> = { game: next, productHistory: appendHistory(get().productHistory, next, g) };
    if (needsPause(next)) patch.speed = 0;
    // L5: a failed moonshot roll stops the clock and opens a report (what failed, its chance, what raises it).
    const failed = next.status === 'running' ? moonshotFailures(g, next, gameData)[0] : undefined;
    if (failed) {
      patch.speed = 0;
      patch.moonshotNotice = failed;
    }
    // M24 F1: stop the clock the first week money gets tight (once per crossing) and say why.
    const trouble = next.status === 'running' && usePrefs.getState().pauseOnMoney ? newMoneyTrouble(g, next) : null;
    if (trouble) {
      patch.speed = 0;
      // M31: with the advisor on, the toast says what its item says, plus a Go button.
      // The cash item says why the clock stopped; without one the top item does.
      const items = usePrefs.getState().showAdvisor ? advise(next, ctxFor(next)) : [];
      const top = items.find((i) => i.cause === 'cash-out') ?? items[0];
      patch.toasts = [...get().toasts, { id: ++toastId, kind: 'error' as const, text: top ? `Paused: ${top.text}` : moneyTroubleText(trouble, next), advice: top }].slice(-MAX_TOASTS);
    }
    // D14: research idle with items queued for N weeks stops the clock once (same opt-out as the money pauses).
    researchIdleWeeks = next.status === 'running' ? nextIdleWeeks(researchIdleWeeks, next) : 0;
    const idleText = next.status === 'running' && usePrefs.getState().pauseOnMoney && idlePauseDue(researchIdleWeeks) ? researchIdleText(next, researchIdleWeeks) : null;
    if (idleText) {
      patch.speed = 0;
      patch.toasts = [...(patch.toasts ?? get().toasts), { id: ++toastId, kind: 'error' as const, text: idleText }].slice(-MAX_TOASTS);
    }
    // M27 §1.1: a milestone just met stops the clock so the player can decide whether to claim it.
    const met = milestoneNotice(g, next);
    if (met?.pause) patch.speed = 0;
    set(patch);
    if (met) get().pushToast('info', met.text, 'milestone');
    // E2 / D3: one-time notes at an era change (pay, rent and overhead) and when compute first starts to be bought for you.
    const eraNote = next.status === 'running' ? eraChangeText(g, next, fmtMoney) : null;
    if (eraNote) get().pushToast('info', eraNote, 'era-costs');
    const computeNote = next.status === 'running' ? computeStartNote(g, next, fmtMoney) : null;
    if (computeNote) get().pushToast('info', computeNote, 'compute-start');
    // L9 / L10: a hold starting and a dominated segment lost are announced once; the loss also stays on the Dashboard a while.
    for (const n of victoryNotices(g, next)) {
      get().pushToast('info', n.text, n.id);
      if (n.id === 'dominance-lost') set((st) => ({ notices: [...st.notices.filter((x) => x.id !== n.id), { id: n.id, text: n.text, tick: next.tick }] }));
    }
    if (standing.note) get().pushToast('info', standing.note, 'earnings');
    creditIfEnded(g, next);
    if (next.tick % AUTOSAVE_TICKS === 0 && next.status === 'running') {
      const err = saveToSlot('auto', next);
      if (err) get().pushToast('error', `Autosave failed. ${err}`);
      else {
        set({ lastAutosaveTick: next.tick });
        if (next.meta.ironman) useProfileStore.getState().noteAutosave(next);
      }
    }
  },

  saveSlot: (slot) => {
    const g = get().game;
    if (!g) return;
    if (g.meta.ironman && slot !== 'auto') {
      get().pushToast('error', 'Ironman: manual saves are disabled. The game autosaves every quarter.');
      return;
    }
    const err = saveToSlot(slot, g);
    get().pushToast(err ? 'error' : 'info', err ?? `Saved to ${slot === 'auto' ? 'autosave' : `slot ${String(slot)}`}.`);
  },

  pushToast: (kind, text, group) =>
    set((s) => {
      // Identical toasts collapse into one with a count; a grouped toast replaces the group's earlier one.
      const same = s.toasts.find((t) => t.kind === kind && t.text === text);
      const kept = s.toasts.filter((t) => t !== same && !(group !== undefined && t.group === group));
      const count = same ? (same.count ?? 1) + 1 : 1;
      return { toasts: [...kept, { id: ++toastId, kind, text, group, count }].slice(-MAX_TOASTS) };
    }),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
