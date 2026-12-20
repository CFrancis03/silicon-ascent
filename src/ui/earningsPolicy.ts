// A standing answer to the quarterly earnings call (M26 M18 / L4). Remembered in localStorage, and display-side only: it
// sends the same `resolveEvent` action the player would, so the run's replay log stays valid. A call that beats or
// misses expectations by a lot still stops the game and asks. M39 E1: on by default (Talk long-term, which never counts
// as sandbagging), and it asks again from a 10% surprise (15% before), so only the big surprises stop the game.
import { create } from 'zustand';
import { gameData } from '../data';
import { applyAction, makeContext, pendingEvent } from '../sim';
import type { GameState } from '../sim';
import { readJson, writeJson } from './localSettings';

const KEY = 'silicon-ascent.earningsPolicy';
export const EARNINGS_EVENT_ID = 'earnings_call';
/** The dialog still appears when results differ from expectations by at least this many percent (either way). */
export const ASK_AGAIN_SURPRISE_PCT = 10;
/** The standing answer before the player picks one: Talk long-term (choice index 2 of `earnings_call`). */
export const DEFAULT_EARNINGS_CHOICE = 2;

interface PolicyStore {
  /** Choice index to give automatically, or null to be asked every quarter (stored as such; nothing stored = the default). */
  choice: number | null;
  set: (choice: number | null) => void;
}

export const useEarningsPolicy = create<PolicyStore>((set) => ({
  choice: readJson<{ choice: number | null }>(KEY, { choice: DEFAULT_EARNINGS_CHOICE }).choice,
  set: (choice) => {
    writeJson(KEY, { choice });
    set({ choice });
  },
}));

/** "Results are in (-20% versus expectations)": the surprise the event text states, in percent; null if absent. */
export function surprisePct(text: string): number | null {
  const m = /\((-?\d+(?:\.\d+)?)% versus expectations\)/.exec(text);
  return m ? Number(m[1]) : null;
}

/** Label of the choice a standing answer stands for. */
export function earningsChoiceLabel(index: number | null): string | null {
  if (index === null) return null;
  return gameData.events.find((e) => e.id === EARNINGS_EVENT_ID)?.choices[index]?.label ?? null;
}

/** The index to answer with now, or null when the player should be asked. */
export function standingAnswerFor(g: GameState, policy: number | null): number | null {
  if (policy === null) return null;
  const ev = pendingEvent(g);
  if (!ev || ev.eventId !== EARNINGS_EVENT_ID) return null;
  const s = surprisePct(ev.text);
  if (s !== null && Math.abs(s) >= ASK_AGAIN_SURPRISE_PCT) return null;
  const choice = ev.choices[policy];
  return choice?.available ? policy : null;
}

/** Answers a pending earnings call with the standing choice. `note` is the line to tell the player, if it applied. */
export function applyStandingAnswer(g: GameState, policy: number | null): { state: GameState; note: string | null } {
  const idx = standingAnswerFor(g, policy);
  if (idx === null) return { state: g, note: null };
  const r = applyAction(g, { type: 'resolveEvent', choiceIndex: idx }, makeContext(g));
  if (r.error !== null) return { state: g, note: null };
  return { state: r.state, note: `Earnings call answered with your standing choice: ${earningsChoiceLabel(idx) ?? 'your answer'}. Change it on the Finance screen.` };
}
