// Read-only views for the UI and bots: victory progress per path (victory.md §3 "Progress") and the pending
// event with its choices (events-eras.md §4). Pure; `ctx` defaults to the shipped content and balance.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { choiceCashHint, choiceStatus, eventById, renderEventText, waitingEvents } from './events';
import type { ReadCtx } from './events';
import { progressFrom, victoryMetrics } from './systems/victory';
import type { GameState, VictoryPath } from './types';

function ctxOf(state: GameState, ctx?: ReadCtx): ReadCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: DIFFICULTY[state.difficulty] };
}

/** Progress 0..1 per victory path now: 0.8 × min(1, metric) + 0.2 × min(1, weeks held / hold weeks). */
export function victoryProgress(state: GameState, ctx?: ReadCtx): Record<VictoryPath, number> {
  const c = ctxOf(state, ctx);
  return progressFrom(state.victory, victoryMetrics(state, c), c.balance);
}

export interface VictoryPathView {
  path: VictoryPath;
  /** 0..1 (see victoryProgress). */
  progress: number;
  /** The path's condition holds this week. */
  holding: boolean;
  /** Consecutive weeks held / weeks needed (moonshot: 0 / 0, it wins on success). */
  weeks: number;
  holdWeeks: number;
  /** The era the path opens in (it cannot hold before). */
  minEra: number;
  /** What still stands in the way (null when nothing but time). */
  blocker: string | null;
}

/** Per-path detail in BALANCE.victory.order (the order victories are checked in). */
export function victoryPaths(state: GameState, ctx?: ReadCtx): VictoryPathView[] {
  const c = ctxOf(state, ctx);
  const V = c.balance.victory;
  const v = state.victory;
  const m = victoryMetrics(state, c);
  const progress = progressFrom(v, m, c.balance);
  const era = state.world.era;
  const view = (path: VictoryPath): VictoryPathView => {
    switch (path) {
      case 'marketCap':
        return {
          path,
          progress: progress.marketCap,
          holding: m.marketCapHeld,
          weeks: v.marketCapWeeks,
          holdWeeks: V.marketCap.holdWeeks,
          minEra: V.marketCap.minEra,
          blocker: V.marketCap.requirePublic && !m.isPublic ? 'The company must be public.' : m.valuation < V.marketCap.threshold ? 'Company value below the target.' : null,
        };
      case 'dominance':
        return {
          path,
          progress: progress.dominance,
          holding: m.dominanceHeld,
          weeks: v.dominanceWeeks,
          holdWeeks: V.dominance.holdWeeks,
          minEra: V.dominance.minEra,
          blocker: era < V.dominance.minEra ? `Opens in era ${V.dominance.minEra}.` : m.dominated.length < V.dominance.segments ? `${m.dominated.length} of ${V.dominance.segments} segments dominated.` : null,
        };
      case 'legacy':
        return {
          path,
          progress: progress.legacy,
          holding: v.legacyWeeks > 0,
          weeks: v.legacyWeeks,
          holdWeeks: V.legacy.holdWeeks,
          minEra: V.legacy.minEra,
          blocker:
            era < V.legacy.minEra
              ? `Opens in era ${V.legacy.minEra}.`
              : m.legacyShare < V.legacy.share
                ? 'Platform share of hosted revenue below the target.'
                : v.thirdPartyEma < V.legacy.minThirdParty
                  ? 'Too little third-party revenue on your platforms.'
                  : v.hostedFracEma < V.legacy.minHostedFrac
                    ? 'Hosted software is too small a part of the market.'
                    : null,
        };
      case 'moonshot':
        return {
          path,
          progress: progress.moonshot,
          holding: state.research.victoryMoonshot !== null,
          weeks: 0,
          holdWeeks: 0,
          minEra: V.moonshot.minEra,
          blocker: m.moonshotMetric > 0 ? null : 'No victory moonshot under way.',
        };
    }
  };
  return V.order.map(view);
}

export interface EventChoiceView {
  index: number;
  label: string;
  tooltip: string;
  available: boolean;
  /** Why not (null when available). */
  reason: string | null;
  /** Direct $ effect of the choice's cash effects (difficulty-scaled; chance branches excluded). */
  cashHint: number;
}

export interface PendingEventView {
  /** Instance id; answer with `resolveEvent` (rival offers also accept `respondToOffer`). */
  id: string;
  eventId: string;
  title: string;
  text: string;
  category: string;
  tone: 'good' | 'bad' | 'mixed';
  /** Major events should pause the game (UI). */
  major: boolean;
  /** Weeks until choice 0 is applied automatically. */
  weeksLeft: number;
  /** Events waiting behind this one. */
  queued: number;
  choices: EventChoiceView[];
}

/** The event waiting for the player's answer, or null. */
export function pendingEvent(state: GameState, ctx?: ReadCtx): PendingEventView | null {
  const p = state.events.pending;
  if (!p) return null;
  const c = ctxOf(state, ctx);
  const def = eventById(c.data, p.eventId);
  if (!def) return null;
  return {
    id: p.id,
    eventId: p.eventId,
    title: def.title,
    text: renderEventText(def.text, state, p.params),
    category: def.category,
    tone: def.tone,
    major: p.major,
    weeksLeft: Math.max(0, p.autoResolveTick - state.tick),
    queued: waitingEvents(state.events).length - 1,
    choices: def.choices.map((ch, index) => {
      const st = choiceStatus(state, ch, p.params, c);
      return {
        index,
        label: renderEventText(ch.label, state, p.params),
        tooltip: renderEventText(ch.tooltip, state, p.params),
        available: st.available,
        reason: st.reason,
        cashHint: choiceCashHint(state, ch, p.params, c),
      };
    }),
  };
}
