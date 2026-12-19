// Read-only views for the UI and bots: victory progress per path (victory.md §3 "Progress") and the pending
// event with its choices (events-eras.md §4). Pure; `ctx` defaults to the shipped content and balance.
import { runDifficulty } from './easeIn';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { scaleTextFigures } from './eventExplain';
import { choiceCashHint, choiceStatus, eventById, renderEventText, waitingEvents } from './events';
import type { ReadCtx } from './events';
import { fmtMoney, fmtNum, fmtPct } from './figures';
import { moonshotChance, nodeCost, victoryMoonshotKnobs } from './research';
import { modOf } from './modifiers';
import { retireBlocked, victoryReach as reachOf } from './retire';
import type { VictoryReach } from './retire';
import { progressFrom, victoryMetrics } from './systems/victory';
import { scoreRun } from './score';
import { bestsTooShort } from './meta/bests';
import type { Balance, DeepReadonly, DefeatReason, GameState, ScoreBreakdown, VictoryPath } from './types';

function ctxOf(state: GameState, ctx?: ReadCtx): ReadCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

/** Progress 0..1 per victory path now: 0.8 × min(1, metric) + 0.2 × min(1, weeks held / hold weeks). */
export function victoryProgress(state: GameState, ctx?: ReadCtx): Record<VictoryPath, number> {
  const c = ctxOf(state, ctx);
  return progressFrom(state.victory, victoryMetrics(state, c), c.balance);
}

/** Which victory paths can still finish before the end (M28 C12, retire.ts victoryReach). */
export function victoryReach(state: GameState, ctx?: ReadCtx): VictoryReach {
  return reachOf(state, ctxOf(state, ctx));
}

/** The Retire now button (M28 C12): shown from victory.retire.minEra; `blocked` = why it is disabled (null = allowed). */
export interface RetireView {
  shown: boolean;
  blocked: string | null;
  reach: VictoryReach;
  /** The score retiring now would give (null while not shown). */
  preview: ScoreBreakdown | null;
}

export function retireView(state: GameState, ctx?: ReadCtx): RetireView {
  const c = ctxOf(state, ctx);
  const shown = state.status === 'running' && state.world.era >= c.balance.victory.retire.minEra;
  return {
    shown,
    blocked: retireBlocked(state, c),
    reach: reachOf(state, c),
    preview: shown ? scoreRun(state, { kind: 'defeat', reason: 'retired', tick: state.tick }, c, null) : null,
  };
}

/** Whole number with thousands separators (display; no locale lookup). */
function fmtInt(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** A growth factor: "89", "1.2", "0.4", "12,345". */
function fmtGrowth(x: number): string {
  if (!Number.isFinite(x)) return '-';
  return x >= 10 ? fmtInt(x) : x.toFixed(1).replace(/\.0$/, '');
}

/**
 * M39 A (m39-living-market.md §A UI): the line explaining a sale's or firing's outcome points, e.g. "Exit points: 650
 * of 1,000. You grew the company 89x in real terms (1,000x for full points)." Null when the breakdown has no exit
 * multiplier (other endings, older breakdowns).
 */
export function exitPointsText(score: ScoreBreakdown, reason: DefeatReason, balance: DeepReadonly<Balance> = BALANCE): string | null {
  if (score.exitMult === undefined || score.exitGrowth === undefined) return null;
  const S = balance.victory.score;
  const full = S.outcomeBase[reason];
  const x = score.exitGrowth;
  const growth =
    x >= 1 ? `You grew the company ${fmtGrowth(x)}x in real terms` : `The company is worth less in real terms than at the start (${fmtGrowth(x)}x)`;
  return `Exit points: ${fmtInt(score.outcome)} of ${fmtInt(full)}. ${growth} (${fmtInt(10 ** S.exit.decades)}x for full points).`;
}

/** What accepting a sale at `price` now would score (M39 A): the breakdown, its exit line and the bests rule. */
export interface SaleView {
  preview: ScoreBreakdown;
  /** exitPointsText of the preview (null when sales are not scaled). */
  exitLine: string | null;
  /** The run is shorter than meta.bestMinWeeks: a sale now is not counted for bests. */
  tooShortForBests: boolean;
}

export function saleView(state: GameState, price: number, ctx?: ReadCtx): SaleView {
  const c = ctxOf(state, ctx);
  const preview = scoreRun(state, { kind: 'defeat', reason: 'sold', tick: state.tick }, c, price);
  return { preview, exitLine: exitPointsText(preview, 'sold', c.balance), tooShortForBests: bestsTooShort(state, c.balance.meta.bestMinWeeks) };
}

/** A victory moonshot in flight (research points are the sim's own `research.progress`). */
export interface MoonshotView {
  nodeId: string;
  name: string;
  /** Research points banked into it / its current cost, and their ratio (0..1). */
  done: number;
  cost: number;
  fraction: number;
  /** Success chance when it completes (moonshotChance). */
  chance: number;
  /** It is being researched now (in an active slot), not just paused with progress kept. */
  active: boolean;
  /** Compute (CU) it requests per week while active (0 before the compute era), against compute owned + rented. */
  computeNeed: number;
  computeHave: number;
  /** Weeks until a failed attempt can be retried (0 = none). */
  cooldownWeeks: number;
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
  /**
   * The path's bar before and after the milestone bank (M27 §1.1 victoryBars): hold weeks (Dominance, Legacy), the
   * company value to hold (Market Cap) or the victory-moonshot cost multiplier (Moonshot), and the bank (0..1).
   */
  bar: { base: number; effective: number; bank: number };
  /**
   * The first thing in the way, with current and target figures ("Company value $1.2T of $72T"); while the
   * condition holds, the hold count ("Held 40 of 156 weeks"). Null only when nothing stands in the way.
   */
  blocker: string | null;
  /** Dominance only: the share bar that applies (dominance.share × the difficulty's dominanceBarMult, M30 L12). */
  dominanceShare?: number;
  /**
   * Dominance only (M35): the hold clock. margin = the 5th-best qualifying share ÷ the bar, rate = weeks of credit this
   * week (negative = draining), credit = the hold credit in weeks (fractional; `weeks` is it rounded down).
   */
  dominanceClock?: { margin: number; rate: number; credit: number };
  /** Legacy only: third-party revenue on the player's platforms, $/year (EMA), against legacy.minEcosystem. */
  ecosystem?: { perYear: number; target: number };
  /**
   * Legacy only: Integrated Legacy (victory.md §13) when the player owns Vertical Integration: the share and
   * third-party targets that apply and the weight of its own software on its own platforms in the ecosystem; null otherwise.
   */
  integrated?: { share: number; minThirdParty: number; firstPartyWeight: number } | null;
  /**
   * Legacy only: Closed Legacy (victory.md §14) when the player owns Vertical Integration and Walled Garden: the
   * device-share target and the player's current device share (EMA), the ecosystem target and own-app weight; null otherwise.
   */
  closed?: { deviceShare: number; current: number; minEcosystem: number; firstPartyWeight: number } | null;
  /** Moonshot only: the victory moonshot furthest along (null = none started). */
  moonshot?: MoonshotView | null;
}

type Check = readonly [fails: boolean, text: string];

/** One decimal with a real minus sign ("−0.5"), no "−0.0". */
function signed1(x: number): string {
  const r = Math.round(x * 10) / 10;
  return `${r < 0 ? '−' : ''}${Math.abs(r).toFixed(1)}`;
}

/** 1st, 2nd, 3rd, 4th, ... (small counts). */
function ordinal(n: number): string {
  const r100 = n % 100;
  const r10 = n % 10;
  const suffix = r100 >= 11 && r100 <= 13 ? 'th' : r10 === 1 ? 'st' : r10 === 2 ? 'nd' : r10 === 3 ? 'rd' : 'th';
  return `${String(n)}${suffix}`;
}

/** First failing check's text, else the hold count (or null when there is nothing to hold). */
function firstBlocker(checks: readonly Check[], weeks: number, holdWeeks: number): string | null {
  for (const [fails, text] of checks) if (fails) return text;
  return holdWeeks > 0 ? `Held ${String(weeks)} of ${String(holdWeeks)} weeks` : null;
}

/** The victory moonshot furthest along, as moonshotMetricOf picks it (not owned, no rival has it first). */
function moonshotView(state: GameState, c: ReadCtx): MoonshotView | null {
  let best: MoonshotView | null = null;
  const r = state.research;
  for (const n of c.data.techTree) {
    if (!n.moonshot || n.moonshot.victory === null || r.owned[n.id] !== undefined) continue;
    if (state.rivals.some((x) => x.owned[n.id] !== undefined)) continue;
    const done = r.progress[n.id] ?? 0;
    const active = r.active.includes(n.id);
    if (done <= 0 && !active) continue;
    const cost = nodeCost(n, r, state.world.era, c.balance.research, runDifficulty(state, c.diff), victoryMoonshotKnobs(state, c.balance));
    const fraction = cost > 0 ? Math.min(1, done / cost) : 0;
    if (best && (fraction < best.fraction || (fraction === best.fraction && !active))) continue;
    const cd = r.moonshots[n.id]?.cooldownUntil ?? 0;
    const co = state.company.compute;
    best = {
      nodeId: n.id,
      name: n.name,
      done,
      cost,
      fraction,
      chance: moonshotChance(n, r, victoryMoonshotKnobs(state, c.balance)),
      active,
      computeNeed: active && state.world.era >= c.balance.economy.computeEraGate ? n.moonshot.computePerWeek * state.company.unitSize * modOf(r.modifiers, 'computeNeed') : 0,
      computeHave: co.owned + co.rented,
      cooldownWeeks: Math.max(0, cd - state.tick),
    };
  }
  return best;
}

/** Per-path detail in BALANCE.victory.order (the order victories are checked in). */
export function victoryPaths(state: GameState, ctx?: ReadCtx): VictoryPathView[] {
  const c = ctxOf(state, ctx);
  const V = c.balance.victory;
  const v = state.victory;
  const m = victoryMetrics(state, c);
  const progress = progressFrom(v, m, c.balance);
  const era = state.world.era;
  const wpy = c.balance.time.weeksPerYear;
  const opens = (minEra: number): Check => [era < minEra, `Opens in era ${String(minEra)} (now ${String(era)})`];
  const view = (path: VictoryPath): VictoryPathView => {
    switch (path) {
      case 'marketCap': {
        // M27 §2: sentiment multiplies only the operating value, so the bar reads as what operating × sentiment must reach at today's cash.
        const p = state.finance.valuationParts;
        const threshold = m.bars.marketCapThreshold;
        const opNeeded = threshold - p.cashValue - p.stakeValue + p.debt;
        const value =
          `Company value ${fmtMoney(m.valuation)} of ${fmtMoney(threshold)}` +
          (m.isPublic ? ` (operating value x sentiment needed at today's cash: ${fmtMoney(Math.max(0, opNeeded))}, now ${fmtMoney(p.operating * p.sentiment)})` : '');
        return {
          path,
          progress: progress.marketCap,
          holding: m.marketCapHeld,
          weeks: v.marketCapWeeks,
          holdWeeks: V.marketCap.holdWeeks,
          minEra: V.marketCap.minEra,
          bar: { base: m.bars.marketCapBase, effective: threshold, bank: m.bars.bank.marketCap },
          blocker: firstBlocker(
            [
              opens(V.marketCap.minEra),
              [V.marketCap.requirePublic && !m.isPublic, `Not public yet (value ${fmtMoney(m.valuation)} of ${fmtMoney(threshold)})`],
              [m.valuation < threshold, value],
            ],
            v.marketCapWeeks,
            V.marketCap.holdWeeks,
          ),
        };
      }
      case 'dominance': {
        // M35: the hold is credit (fractional weeks); the view shows whole weeks and the clock's rate.
        const held = Math.floor(v.dominanceWeeks);
        const D = V.dominance;
        const clock =
          era >= D.minEra && D.segments > 0
            ? ` (${ordinal(D.segments)} segment ${fmtPct(m.dominanceMargin * m.bars.dominanceShare)} vs ${fmtPct(m.bars.dominanceShare)} bar: clock ×${signed1(m.dominanceRate)})`
            : '';
        const blocker = firstBlocker(
          [opens(D.minEra), [m.dominated.length < D.segments, `${String(m.dominated.length)} of ${String(D.segments)} segments at ${fmtPct(m.bars.dominanceShare)}+`]],
          held,
          m.bars.dominanceHold,
        );
        return {
          path,
          progress: progress.dominance,
          holding: m.dominanceHeld,
          weeks: held,
          holdWeeks: m.bars.dominanceHold,
          minEra: D.minEra,
          bar: { base: D.holdWeeks, effective: m.bars.dominanceHold, bank: m.bars.bank.dominance },
          dominanceShare: m.bars.dominanceShare,
          dominanceClock: { margin: m.dominanceMargin, rate: m.dominanceRate, credit: v.dominanceWeeks },
          blocker: blocker === null ? null : blocker + clock,
        };
      }
      case 'legacy': {
        const L = V.legacy;
        const bars = m.legacyBars;
        const perYear = v.ecosystemEma * wpy;
        // One row per Legacy bar, in the order the sim checks them; a new variant is one more row (or different `bars`).
        const checks: Check[] = [
          opens(L.minEra),
          // Closed Legacy (§14) drops the share and third-party bars (both 0) and adds the device-share bar.
          ...(bars.closed
            ? []
            : ([
                [m.legacyShare < bars.share, `Platform share ${fmtPct(m.legacyShare)} of ${fmtPct(bars.share)}`],
                [v.thirdPartyEma < bars.minThirdParty, `Third-party revenue ${fmtPct(v.thirdPartyEma)} of ${fmtPct(bars.minThirdParty)}`],
              ] as Check[])),
          ...(bars.deviceShare > 0
            ? ([[v.deviceShareEma < bars.deviceShare, `Device share ${fmtPct(v.deviceShareEma)} of ${fmtPct(bars.deviceShare)}`]] as Check[])
            : []),
          [v.hostedFracEma < L.minHostedFrac, `Hosted software ${fmtPct(v.hostedFracEma)} of ${fmtPct(L.minHostedFrac)} of the market`],
          [perYear < bars.minEcosystem, `Ecosystem ${fmtMoney(perYear)}/yr of ${fmtMoney(bars.minEcosystem)}/yr`],
        ];
        return {
          path,
          progress: progress.legacy,
          holding: v.legacyWeeks > 0,
          weeks: v.legacyWeeks,
          holdWeeks: m.bars.legacyHold,
          minEra: L.minEra,
          bar: { base: m.bars.legacyHoldBase, effective: m.bars.legacyHold, bank: m.bars.bank.legacy },
          ecosystem: { perYear, target: bars.minEcosystem },
          integrated:
            bars.integrated && !bars.closed ? { share: bars.share, minThirdParty: bars.minThirdParty, firstPartyWeight: bars.firstPartyWeight } : null,
          closed: bars.closed ? { deviceShare: bars.deviceShare, current: v.deviceShareEma, minEcosystem: bars.minEcosystem, firstPartyWeight: bars.firstPartyWeight } : null,
          blocker: firstBlocker(checks, v.legacyWeeks, m.bars.legacyHold),
        };
      }
      case 'moonshot': {
        const shot = moonshotView(state, c);
        let blocker: string;
        if (era < V.moonshot.minEra) blocker = `Opens in era ${String(V.moonshot.minEra)} (now ${String(era)})`;
        else if (!shot) blocker = 'No victory moonshot started';
        else {
          const rp = `${shot.name} ${fmtNum(shot.done)} of ${fmtNum(shot.cost)} RP`;
          if (shot.cooldownWeeks > 0) blocker = `${rp}, retry in ${String(shot.cooldownWeeks)} wk`;
          else if (!shot.active) blocker = `${rp}, not queued`;
          else if (shot.computeNeed > shot.computeHave) blocker = `${rp}, ${fmtPct(shot.chance)} chance, compute ${fmtNum(shot.computeHave)} of ${fmtNum(shot.computeNeed)} CU`;
          else blocker = `${rp}, ${fmtPct(shot.chance)} chance`;
        }
        return {
          path,
          progress: progress.moonshot,
          holding: state.research.victoryMoonshot !== null,
          weeks: 0,
          holdWeeks: 0,
          minEra: V.moonshot.minEra,
          bar: { base: V.moonshot.costMult, effective: m.bars.moonshot.costMult, bank: m.bars.bank.moonshot },
          blocker,
          moonshot: shot,
        };
      }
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
        label: scaleTextFigures(renderEventText(ch.label, state, p.params), ch.effects, state, p.params, c),
        tooltip: scaleTextFigures(renderEventText(ch.tooltip, state, p.params), ch.effects, state, p.params, c),
        available: st.available,
        reason: st.reason,
        cashHint: choiceCashHint(state, ch, p.params, c),
      };
    }),
  };
}

export interface EventHistoryView {
  tick: number;
  eventId: string;
  /** Rendered title (the event id when the event is no longer in the content). */
  title: string;
  /** null when the event is no longer in the content. */
  tone: 'good' | 'bad' | 'mixed' | null;
  /** −1 = dropped unanswered. */
  choiceIndex: number;
  /** Rendered choice label; null = dropped unanswered. */
  choiceLabel: string | null;
  auto: boolean;
}

/**
 * Past events, newest first, with title and choice label rendered from the params stored at resolution.
 * Entries without params (older saves) show the raw text; unknown events fall back to the id and "Choice N".
 * Placeholders resolve against the current state (a subject that no longer exists renders generically).
 */
export function eventHistory(state: GameState, ctx?: ReadCtx): EventHistoryView[] {
  const c = ctxOf(state, ctx);
  const out: EventHistoryView[] = [];
  for (let i = state.events.history.length - 1; i >= 0; i--) {
    const h = state.events.history[i];
    if (!h) continue;
    const def = eventById(c.data, h.eventId);
    const params = h.params ?? null;
    const render = (text: string): string => (params ? renderEventText(text, state, params) : text);
    let choiceLabel: string | null = null;
    if (h.choiceIndex >= 0) {
      const ch = def?.choices[h.choiceIndex];
      choiceLabel = ch ? render(ch.label) : `Choice ${String(h.choiceIndex + 1)}`;
    }
    out.push({
      tick: h.tick,
      eventId: h.eventId,
      title: def ? render(def.title) : h.eventId,
      tone: def?.tone ?? null,
      choiceIndex: h.choiceIndex,
      choiceLabel,
      auto: h.auto,
    });
  }
  return out;
}
