// Event choice heuristic (docs/specs/bots.md §2.7): scores each choice as Σ value(effect) in weeks of burn and
// resolves in the same week. Works on rival offers today (`respondToOffer`) and on M5 pending events
// (`resolveEvent`) as soon as the sim accepts that action. Overrides: never sell, M&A test for acquisitions.
import { NO_PARAMS, cashEffectAmount, pendingOffers, unitUsersCash } from '../../../src/sim';
import type { Action, EventChoice, EventDef, EventEffect, EventInstance, EventParams, GameState, TickContext } from '../../../src/sim';
import { GOOD_DIRECTION } from '../../validate/modifierMeta';
import type { RunwayTier } from './common';
import { moneyOf, runwayOf } from './common';
import { annualRevenueOf, financeOf, hasAction, looseAction, pendingEventOf } from './m5';
import { queueNeeds } from './research';
import type { PolicyRow } from './policy';

/** Everything the scorer needs about the situation. */
export interface ScoreSituation {
  state: GameState;
  ctx: TickContext;
  P: Pick<PolicyRow, 'repW' | 'careKeys' | 'riskAversion'>;
  tier: RunwayTier;
  /** The event's `amount` parameter ($). */
  amount: number;
  /** The event instance's parameters (subject product for product-scoped revenue, M29 L5); NO_PARAMS if unknown. */
  params?: Readonly<EventParams>;
  /** The subject employee (skill, salary), if any. */
  subject: { skill: number; salary: number } | null;
  /** Data-heavy strategies value data more (PL/AI 8, others 2). */
  dataWeight: number;
  /** Board pressure weight multiplier (×3 for a board ultimatum / pressure ≥ 75). */
  pressureMult: number;
  /** Does the M&A test pass for an `acquireRival` effect here? */
  acquisitionOk: boolean;
  /** Event tone of scheduled follow-ups (for `schedule` effects). */
  toneOf: (eventId: string) => 'good' | 'bad' | 'mixed' | null;
}

/** The parts of a situation that don't depend on the event. */
export type SituationBase = Pick<ScoreSituation, 'P' | 'tier' | 'dataWeight'>;

/** Immediate $ of a cash effect. */
export function cashOf(e: Extract<EventEffect, { kind: 'cash' }>, sit: ScoreSituation): number {
  const co = sit.state.company;
  switch (e.base) {
    case 'flat':
    case 'weeklyRevenue':
    case 'weeklyBurn': {
      // The sim's own amount (era scale, the late-era floor with its per-event cap, the subject product's revenue,
      // the event burn base and the funding floor: M29), then severity on a cost.
      const v = cashEffectAmount(sit.state, e, sit.params ?? NO_PARAMS, sit.ctx);
      return v < 0 ? v * sit.ctx.diff.eventSeverityMult : v;
    }
    case 'cash':
      return e.value * Math.max(0, co.cash);
    case 'param':
      return e.value * sit.amount;
    case 'valuation':
      // M30 D8: a share of the company value (equity-for-cash choices).
      return cashEffectAmount(sit.state, e, sit.params ?? NO_PARAMS, sit.ctx);
  }
}

function burnW(sit: ScoreSituation): number {
  return Math.max(1, sit.state.company.burn.total);
}

function staffSkill(sit: ScoreSituation, who: 'subject' | 'best' | 'random'): number {
  const staff = sit.state.company.staff.filter((e) => !e.isFounder);
  if (who === 'subject' && sit.subject !== null) return sit.subject.skill;
  if (staff.length === 0) return 50;
  if (who === 'best') return Math.max(...staff.map((e) => e.skill));
  return staff.reduce((a, e) => a + e.skill, 0) / staff.length;
}

function modifierValue(e: Extract<EventEffect, { kind: 'modifier' }>, sit: ScoreSituation): number {
  const dir = GOOD_DIRECTION[e.key];
  const delta = e.op === 'mul' ? e.value - 1 : e.value;
  if (Math.abs(delta) < 1e-12) return 0;
  const good = (delta > 0) === (dir > 0);
  const weight = sit.P.careKeys.includes(e.key) ? 8 : 2;
  const size = e.op === 'mul' ? Math.min(2, Math.abs(Math.log(Math.max(1e-6, e.value))) / 0.2) : Math.min(2, Math.abs(e.value) / 0.1);
  return (good ? 1 : -1) * (e.weeks / 52) * weight * size;
}

/** Value of one effect in weeks of burn (§2.7 table). `-Infinity` for choices the bot never takes. */
export function effectValue(e: EventEffect, sit: ScoreSituation): number {
  const W = burnW(sit);
  const fin = financeOf(sit.state);
  switch (e.kind) {
    case 'cash':
      return cashOf(e, sit) / W;
    case 'reputation':
      return e.delta * sit.P.repW[e.track];
    case 'morale':
      return 0.8 * e.delta;
    case 'staff':
      return (e.field === 'burnout' ? -0.1 : 0.1) * e.delta;
    case 'salary': {
      const co = sit.state.company;
      const current = e.who === 'all' ? co.burn.salaries : (sit.subject?.salary ?? 0);
      const next = e.base === 'param' ? sit.amount * e.mult : current * e.mult;
      return (-(next - current) * 26) / W;
    }
    case 'loseStaff':
      return -6 * (staffSkill(sit, e.who) / 50) ** 1.5 * e.count;
    case 'layoff':
      return sit.tier === 'cut' || sit.tier === 'critical' ? 20 * e.frac : -40 * e.frac;
    case 'techDebt':
      return -15 * e.capacityFrac * (1 + sit.state.company.debtRatio);
    case 'rp': {
      if (e.discipline === 'all') return 0.6 * e.weeks;
      const needs = queueNeeds(sit.state, sit.ctx);
      const total = Object.values(needs).reduce((a, b) => a + b, 0);
      return 0.6 * e.weeks * (total > 0 ? needs[e.discipline] / total : 0.2);
    }
    case 'researchProgress':
      return 10 * e.frac;
    case 'product': {
      const rev = sit.state.products.reduce((a, p) => Math.max(a, p.last.revenue), 0);
      // Unit-sale products turn `users` into cash (M28 B6): the sim helper prices it; user-stock products keep the weekly proxy.
      const unit = unitUsersCash(sit.state, e.who === 'subject' ? { ...e, who: 'best' } : e, NO_PARAMS, sit.ctx);
      return (13 * e.usersFrac * rev) / W + unit / Math.max(1, burnW(sit)) + 8 * e.awarenessFrac + 5 * e.freshness + 0.3 * e.quality;
    }
    case 'data':
      return e.amountFrac * sit.dataWeight - 0.2 * e.liability;
    case 'boardPressure': {
      if (fin.rounds === 0 && !fin.isPublic) return 0;
      return -0.3 * e.delta * (fin.founderEquity < 0.5 ? 2.5 : 1) * sit.pressureMult;
    }
    case 'equity': {
      const near = Math.abs(fin.founderEquity - 0.5) < 0.05 ? 2 : 1;
      // M30 D8: equity is worth at least its share of the company value (in weeks of burn), so a bot does not sell a
      // stake below its value just because the cash is large.
      const fair = (e.delta * Math.max(0, sit.state.finance.valuation)) / W;
      return Math.min(400 * e.delta, fair) * near;
    }
    case 'modifier':
      return modifierValue(e, sit);
    case 'sentiment':
      return fin.isPublic ? (e.mult - 1) * 100 : 0;
    case 'guidance':
      return 0;
    case 'investorTarget': {
      const ann = annualRevenueOf(sit.state);
      const proj = ann * 1.2;
      const t = e.revenueMult * ann;
      return t <= 0.9 * proj ? 2 : -25 * ((t - 0.9 * proj) / Math.max(1, 0.9 * proj));
    }
    case 'rival':
      return -5 * e.cashFrac - 0.15 * e.grudge - 3 * e.giveTech;
    case 'rivalAbsorbed':
      return -5;
    case 'rivalFollow':
      // M39 D2: bots let fast followers come (choice 0) until bots.md adds a rule.
      return e.mode === 'allow' ? 0 : Number.NEGATIVE_INFINITY;
    case 'acquireRival':
      return sit.acquisitionOk ? 5 : Number.NEGATIVE_INFINITY;
    case 'sellCompany':
      return Number.NEGATIVE_INFINITY;
    case 'schedule':
      return sit.toneOf(e.eventId) === 'bad' ? -5 : 0;
    case 'chance': {
      const a = effectsValue(e.then, sit);
      const b = effectsValue(e.else, sit);
      const p = Math.min(1, Math.max(0, e.p));
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        // A chance of an unacceptable outcome: unacceptable unless it can't happen.
        if ((a === Number.NEGATIVE_INFINITY && p > 0) || (b === Number.NEGATIVE_INFINITY && p < 1)) return Number.NEGATIVE_INFINITY;
        return p * (Number.isFinite(a) ? a : 0) + (1 - p) * (Number.isFinite(b) ? b : 0);
      }
      return p * a + (1 - p) * b - sit.P.riskAversion * Math.abs(a - b) * Math.sqrt(p * (1 - p));
    }
  }
}

export function effectsValue(effects: readonly EventEffect[], sit: ScoreSituation): number {
  let v = 0;
  for (const e of effects) v += effectValue(e, sit);
  return v;
}

/** Immediate cash cost of a choice (direct cash effects only; chance branches excluded). */
export function immediateCash(choice: EventChoice, sit: ScoreSituation): number {
  let c = 0;
  for (const e of choice.effects) if (e.kind === 'cash') c += cashOf(e, sit);
  return c;
}

/**
 * Ranks the available choices by score (best first; ties → lowest index). Choices whose immediate cash cost would
 * leave runway < 6 weeks are dropped unless every choice does. Choices scoring −∞ (selling) are never returned.
 */
export function rankChoices(choices: readonly EventChoice[], available: readonly boolean[], sit: ScoreSituation): number[] {
  const m = moneyOf(sit.state);
  const scored = choices
    .map((ch, i) => ({ i, score: effectsValue(ch.effects, sit), cash: immediateCash(ch, sit) }))
    .filter((x) => available[x.i] !== false && x.score !== Number.NEGATIVE_INFINITY);
  const safe = scored.filter((x) => runwayOf({ ...m, cash: m.cash + x.cash }) >= 6 || m.net >= 0 && m.cash + x.cash > 0);
  const pool = safe.length > 0 ? safe : scored;
  return pool.sort((a, b) => b.score - a.score || a.i - b.i).map((x) => x.i);
}

/** Resolves rival offers and the pending M5 event (§2.1 step 1). */
export function eventsModule(
  turn: { state: GameState; ctx: TickContext; push: (a: Action) => boolean },
  base: SituationBase,
  acquisitionTest: (rivalId: string | null, price: number) => boolean,
  /** §2.6 earnings-call rule: the choice index to take (null = use the scorer). */
  earningsCall: (() => number) | null = null,
): void {
  const ctx = turn.ctx;
  const toneOf = (id: string): 'good' | 'bad' | 'mixed' | null => eventDef(ctx, id)?.tone ?? null;
  // Rival offers (rivals.md §3.7–3.8).
  if (hasAction('respondToOffer')) {
    for (const o of pendingOffers(turn.state, ctx)) {
      const ev = eventDefByOffer(ctx, turn.state, o.id);
      if (!ev) continue;
      const sit = situation(turn, base, o.amount, subjectOf(turn.state, o.id), toneOf, false, offerInstance(turn.state, o.id)?.params ?? NO_PARAMS);
      const order = o.kind === 'buyout' || o.kind === 'follow' ? [0] : rankChoices(ev.choices, o.choices.map((c) => c.available), sit);
      for (const i of order) if (turn.push({ type: 'respondToOffer', offerId: o.id, choiceIndex: i })) break;
    }
  }
  // M5 pending event (events-eras.md §4 `resolveEvent`).
  const pending = pendingEventOf(turn.state);
  if (pending && hasAction('resolveEvent')) {
    const def = eventDef(ctx, pending.eventId);
    if (!def) return;
    let order: number[];
    if (pending.eventId === 'rival_acquisition_offer' || pending.eventId === 'rival_follow_announce') order = [0];
    else if (pending.eventId === 'earnings_call' && earningsCall) {
      // The generic scorer loves Hype's +6% sentiment and ignores that it raises the next quarter's bar, so every
      // listed bot hyped every call, missed every quarter and sat at board pressure 100 (M6 log).
      const first = earningsCall();
      order = [first, ...def.choices.map((_, i) => i).filter((i) => i !== first)];
    } else {
      const subject = pending.employeeId ? (turn.state.company.staff.find((e) => e.id === pending.employeeId) ?? null) : null;
      const acqOk = acquisitionTest(pending.rivalId, pending.amount ?? 0);
      const sit = situation(turn, base, pending.amount ?? 0, subject, toneOf, acqOk, turn.state.events.pending?.params ?? NO_PARAMS);
      if (pending.eventId === 'board_ultimatum' || financeOf(turn.state).boardPressure >= 75) sit.pressureMult = 3;
      // The sim validates `requires`; try in score order and keep the first it accepts.
      order = rankChoices(def.choices, def.choices.map(() => true), sit);
    }
    for (const i of order) if (turn.push(looseAction('resolveEvent', { choiceIndex: i }))) break;
  }
}

function situation(
  turn: { state: GameState; ctx: TickContext },
  base: SituationBase,
  amount: number,
  subject: ScoreSituation['subject'],
  toneOf: ScoreSituation['toneOf'],
  acquisitionOk: boolean,
  params: Readonly<EventParams> = NO_PARAMS,
): ScoreSituation {
  return { ...base, state: turn.state, ctx: turn.ctx, amount, subject, pressureMult: 1, acquisitionOk, toneOf, params };
}

export function eventDef(ctx: TickContext, id: string): EventDef | null {
  return ctx.data.events.find((e) => e.id === id) ?? null;
}

/** A waiting rival offer by instance id (offers are event instances: the pending event or one queued). */
function offerInstance(state: GameState, offerId: string): EventInstance | null {
  const ev = state.events;
  return ev.pending?.id === offerId ? ev.pending : (ev.queue.find((x) => x.id === offerId) ?? null);
}

function eventDefByOffer(ctx: TickContext, state: GameState, offerId: string): EventDef | null {
  const o = offerInstance(state, offerId);
  return o ? eventDef(ctx, o.eventId) : null;
}

function subjectOf(state: GameState, offerId: string): ScoreSituation['subject'] {
  const o = offerInstance(state, offerId);
  if (!o || o.params.employeeId === null) return null;
  return state.company.staff.find((e) => e.id === o.params.employeeId) ?? null;
}
