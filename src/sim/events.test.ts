// Events engine (docs/specs/events-eras.md §8 test cases 2–7) plus the resolveEvent action.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyFinanceEffect } from './financeEffects';
import { applyAction, createGame, deserialize, makeContext, serialize, step } from './index';
import { applyEventEffect, eventById, eventChance, queueEvent } from './events';
import { mod, neutralModifiers } from './modifiers';
import { PIPELINE } from './tick';
import { createRng } from './rng';
import { deepFreeze, withCompany } from './test-utils';
import { eventsSystem } from './systems/events';
import type { Action, Balance, EventChoice, EventDef, GameData, GameState, TickContext } from './types';

const RICH: Balance = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e10 } };

const choice = (effects: EventChoice['effects'], label = 'Do it'): EventChoice => ({ label, tooltip: label, requires: [], effects });

function def(over: Partial<EventDef> & { id: string }, trigger: Partial<EventDef['trigger']> = {}): EventDef {
  return {
    title: over.id,
    text: 'Something happens.',
    category: 'ops',
    tone: 'mixed',
    major: false,
    priority: 0,
    subject: { employee: null, product: null, rival: null },
    reactiveParams: [],
    choices: [choice([{ kind: 'reputation', track: 'consumer', delta: -1 }]), choice([{ kind: 'reputation', track: 'consumer', delta: 1 }], 'Other')],
    ...over,
    trigger: {
      mode: 'random',
      conditions: [],
      chance: 0.01,
      scale: null,
      chanceMods: [],
      forceYear: null,
      cooldownWeeks: 0,
      once: false,
      ...trigger,
    },
  };
}

const withEvents = (events: EventDef[]): GameData => ({ ...gameData, events });

function game(data: GameData, difficulty: GameState['difficulty'] = 'normal', balance: Balance = RICH): { s: GameState; ctx: TickContext } {
  const s = createGame({ seed: 7, difficulty }, data, balance);
  return { s, ctx: makeContext(s, data, balance) };
}

/** Runs only the events step `n` times (advancing the clock), with a fresh rng from the state each tick. */
function runEvents(s0: GameState, ctx: TickContext, n: number): GameState {
  let s = s0;
  for (let i = 0; i < n; i++) {
    const rng = createRng(s.rng);
    s = eventsSystem(s, { ...ctx, rng });
    s = { ...s, tick: s.tick + 1, rng: rng.getState() };
  }
  return s;
}

describe('events §8.2 chance formula', () => {
  it('outage_major: 0.002 × (1 + 4·debtRatio) × outageChance × Hard bad-event mult', () => {
    const { s, ctx } = game(gameData, 'hard');
    const outage = eventById(gameData, 'outage_major') as EventDef;
    const mods = { ...neutralModifiers(), outageChance: 1.5 };
    const at = (debtRatio: number): GameState =>
      withCompany({ ...s, research: { ...s.research, modifiers: mods } }, { debtRatio });
    expect(eventChance(at(1), outage, ctx)).toBeCloseTo(0.002 * 5 * 1.5 * 1.15, 10);
    expect(eventChance(at(1), outage, ctx)).toBeCloseTo(0.01725, 10);
    expect(eventChance(at(3), outage, ctx)).toBeCloseTo(0.002 * 8 * 1.5 * 1.15, 10); // scale capped at 8
  });
});

describe('events §8.3 determinism & spacing', () => {
  const script = (s: GameState): Action[] => {
    const a: Action[] = [];
    const c = s.company.candidates[0];
    if (c && s.tick % 10 === 0) a.push({ type: 'hire', candidateId: c.id, salary: c.askSalary });
    if (s.events.pending && s.tick % 3 === 0) a.push({ type: 'resolveEvent', choiceIndex: 0 });
    return a;
  };
  const play = (): { end: GameState; randomFires: number[] } => {
    let s = createGame({ seed: 11, difficulty: 'hard' }, gameData, RICH);
    const ctx = makeContext(s, gameData, RICH);
    const randomFires: number[] = [];
    for (let t = 0; t < 3500 && s.status === 'running'; t++) {
      const before = s.events.lastRandomTick;
      s = step(s, script(s), ctx);
      if (s.events.lastRandomTick !== before) randomFires.push(s.events.lastRandomTick);
    }
    return { end: s, randomFires };
  };

  it('same seed and actions → identical history; random events at least minRandomGap apart; once-only fired once', () => {
    const a = play();
    const b = play();
    expect(a.end.events.history).toEqual(b.end.events.history);
    expect(a.end.events.fired).toEqual(b.end.events.fired);
    expect(a.end.rng).toEqual(b.end.rng);
    expect(a.end.outcome).toMatchObject({ reason: 'timeout' });
    expect(a.randomFires.length).toBeGreaterThan(10);
    for (let i = 1; i < a.randomFires.length; i++) {
      expect((a.randomFires[i] as number) - (a.randomFires[i - 1] as number)).toBeGreaterThanOrEqual(BALANCE.events.minRandomGap);
    }
    expect(new Set(a.end.events.fired).size).toBe(a.end.events.fired.length);
    // §8.10: the dot-com anchored events each fired exactly once.
    expect(a.end.events.fired.filter((id) => id === 'dotcom_mania')).toHaveLength(1);
    expect(a.end.events.fired.filter((id) => id === 'dotcom_crash')).toHaveLength(1);
  }, 60_000);

  it('the events step never mutates a frozen state', () => {
    const { s, ctx } = game(withEvents([def({ id: 'r' }, { chance: 1 })]), 'normal', { ...RICH, events: { ...RICH.events, maxWeeklyChance: 1 } });
    const frozen = deepFreeze(s);
    expect(() => runEvents(frozen, ctx, 30)).not.toThrow();
  });
});

describe('events §8.4 auto-resolve & queue', () => {
  const always: Balance = { ...RICH, events: { ...RICH.events, maxWeeklyChance: 1 } };

  it('an ignored pending event applies choices[0] exactly once at firedTick + autoResolveWeeks, and blocks random events', () => {
    const data = withEvents([def({ id: 'r' }, { chance: 1 })]);
    const { s, ctx } = game(data, 'normal', always);
    const rep0 = s.company.reputation.consumer;
    let cur = runEvents(s, ctx, 1);
    const pending = cur.events.pending;
    expect(pending?.eventId).toBe('r');
    const firedTick = pending?.firedTick as number;
    expect(pending?.autoResolveTick).toBe(firedTick + BALANCE.events.autoResolveWeeks);
    // While pending nothing else fires.
    cur = runEvents(cur, ctx, BALANCE.events.autoResolveWeeks - 1);
    expect(cur.events.pending?.id).toBe(pending?.id);
    expect(cur.events.history).toHaveLength(0);
    cur = runEvents(cur, ctx, 1);
    expect(cur.events.history).toEqual([{ tick: firedTick + BALANCE.events.autoResolveWeeks, eventId: 'r', choiceIndex: 0, auto: true, params: { rivalId: null, employeeId: null, productId: null, amount: null } }]);
    expect(cur.company.reputation.consumer).toBeCloseTo(rep0 - 1, 10);
    expect(cur.events.pending).toBeNull();
  });

  it('a queued reactive event becomes pending the next tick; expired queue items are dropped', () => {
    const data = withEvents([def({ id: 'q1', priority: 1 }, { mode: 'reactive', chance: 0 }), def({ id: 'q2' }, { mode: 'reactive', chance: 0 })]);
    const { s, ctx } = game(data);
    let cur = queueEvent(s, 'q1', {}, ctx);
    cur = queueEvent(cur, 'q2', {}, ctx);
    expect(cur.events.queue.map((x) => x.eventId)).toEqual(['q1', 'q2']);
    cur = runEvents(cur, ctx, 1);
    expect(cur.events.pending?.eventId).toBe('q1');
    expect(cur.events.queue.map((x) => x.eventId)).toEqual(['q2']);
    // q2 waits behind the pending q1 until it expires (queueLifeWeeks) — sooner than q1's auto-resolve here.
    const life = BALANCE.events.queueLifeWeeks;
    const exp = cur.events.queue[0]?.expiresTick as number;
    expect(exp).toBe(s.tick + life);
    const ctxSlow = { ...ctx, balance: { ...ctx.balance, events: { ...ctx.balance.events, autoResolveWeeks: life + 5 } } };
    cur = runEvents(cur, ctxSlow, life);
    expect(cur.events.queue).toHaveLength(0);
  });

  it('resolveEvent action applies the chosen effects; errors with nothing pending', () => {
    const data = withEvents([def({ id: 'r' }, { chance: 1 })]);
    const { s, ctx } = game(data, 'normal', always);
    expect(applyAction(s, { type: 'resolveEvent', choiceIndex: 0 }, ctx).error).toBe('No event is waiting for an answer.');
    const cur = runEvents(s, ctx, 1);
    const r = applyAction(cur, { type: 'resolveEvent', choiceIndex: 1 }, ctx);
    expect(r.error).toBeNull();
    expect(r.state.company.reputation.consumer).toBeCloseTo(cur.company.reputation.consumer + 1, 10);
    expect(r.state.events.history.at(-1)).toMatchObject({ eventId: 'r', choiceIndex: 1, auto: false });
    expect(applyAction(cur, { type: 'resolveEvent', choiceIndex: 5 }, ctx).error).toBe('No such choice.');
  });
});

describe('events §8.5 once & cooldown', () => {
  const always: Balance = { ...RICH, events: { ...RICH.events, maxWeeklyChance: 1, autoResolveWeeks: 1, minRandomGap: 1 } };

  it('once events never fire twice', () => {
    const data = withEvents([def({ id: 'one' }, { chance: 1, once: true })]);
    const { s, ctx } = game(data, 'normal', always);
    const end = runEvents(s, ctx, 40);
    expect(end.events.history.filter((h) => h.eventId === 'one')).toHaveLength(1);
  });

  it('a cooldown-26 event cannot refire within 26 ticks, even when forced', () => {
    const data = withEvents([def({ id: 'cd' }, { mode: 'anchored', chance: 1, cooldownWeeks: 26, forceYear: 1900, conditions: [{ kind: 'year', min: 1900, max: 2100 }] })]);
    const { s, ctx } = game(data, 'normal', always);
    const end = runEvents(s, ctx, 80);
    const ticks = end.events.history.filter((h) => h.eventId === 'cd').map((h) => h.tick);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < ticks.length; i++) expect((ticks[i] as number) - (ticks[i - 1] as number)).toBeGreaterThanOrEqual(26);
  });
});

describe('events §8.6 timed modifier', () => {
  const data = withEvents([def({ id: 'boost', choices: [choice([{ kind: 'modifier', key: 'marketingEff', op: 'mul', value: 1.2, weeks: 26 }]), choice([])] }, { mode: 'reactive', chance: 0 })]);

  /** mod('marketingEff') as the market stage sees it on each of the next `n` ticks. */
  function seenByMarket(s0: GameState, ctx: TickContext, n: number, actionsAt: (s: GameState) => Action[] = () => []): { seen: number[]; end: GameState } {
    let s = s0;
    const seen: number[] = [];
    for (let i = 0; i < n; i++) {
      const rng = createRng(s.rng);
      const tc = { ...ctx, rng };
      for (const a of actionsAt(s)) s = applyAction(s, a, tc).state;
      for (const st of PIPELINE) {
        if (st.name === 'market') seen.push(mod(s, 'marketingEff'));
        s = st.run(s, tc);
      }
      s = { ...s, tick: s.tick + 1, rng: rng.getState() };
    }
    return { seen, end: s };
  }

  it('×1.2 for exactly 26 ticks; re-resolving refreshes instead of stacking; survives save/load', () => {
    const { s, ctx } = game(data);
    const base = mod(s, 'marketingEff');
    let cur = runEvents(queueEvent(s, 'boost', {}, ctx), ctx, 1);
    expect(cur.events.pending?.eventId).toBe('boost');
    cur = applyAction(cur, { type: 'resolveEvent', choiceIndex: 0 }, ctx).state;
    const { seen, end } = seenByMarket(cur, ctx, 30);
    const boosted = seen.filter((v) => Math.abs(v - base * 1.2) < 1e-9).length;
    expect(boosted).toBe(26);
    expect(seen.slice(0, 26).every((v) => Math.abs(v - base * 1.2) < 1e-9)).toBe(true);
    expect(seen.slice(26).every((v) => Math.abs(v - base) < 1e-9)).toBe(true);
    expect(mod(end, 'marketingEff')).toBeCloseTo(base, 12);

    // Refresh: resolving again 10 ticks in gives ×1.2 (not ×1.44) for 26 more ticks.
    let again = runEvents(queueEvent(s, 'boost', {}, ctx), ctx, 1);
    again = applyAction(again, { type: 'resolveEvent', choiceIndex: 0 }, ctx).state;
    const mid = seenByMarket(again, ctx, 10).end;
    let re = runEvents(queueEvent(mid, 'boost', {}, ctx), ctx, 1);
    re = applyAction(re, { type: 'resolveEvent', choiceIndex: 0 }, ctx).state;
    expect(re.events.activeMods).toHaveLength(1);
    expect(mod(re, 'marketingEff')).toBeCloseTo(base * 1.2, 12);
    // Save/load keeps the modifier and its expiry.
    const loaded = deserialize(serialize(re), data);
    expect(loaded.events.activeMods).toEqual(re.events.activeMods);
    expect(mod(loaded, 'marketingEff')).toBeCloseTo(base * 1.2, 12);
    const after = seenByMarket(loaded, ctx, 30).seen;
    expect(after.filter((v) => Math.abs(v - base * 1.2) < 1e-9)).toHaveLength(26);
  });
});

describe('events §8.7 severity', () => {
  it('cash −10 weeklyBurn on Hard costs 12 weeks of burn; a reputation gain is not scaled', () => {
    const { s, ctx } = game(gameData, 'hard');
    const burn = s.company.burn.total;
    expect(burn).toBeGreaterThan(0);
    const env = { eventId: 'x', params: { rivalId: null, employeeId: null, productId: null, amount: null }, ctx, modTick: s.tick };
    const paid = applyEventEffect(s, { kind: 'cash', base: 'weeklyBurn', value: -10 }, env);
    expect(paid.company.cash - s.company.cash).toBeCloseTo(-12 * burn, 6);
    const rep = applyEventEffect(s, { kind: 'reputation', track: 'consumer', delta: 4 }, env);
    expect(rep.company.reputation.consumer - s.company.reputation.consumer).toBeCloseTo(4, 10);
  });

  it('finance effects get severity on harmful magnitudes before finance applies them; reliefs are unscaled', () => {
    const { s, ctx } = game(gameData, 'hard');
    // A listed company has a board, so pressure moves.
    const pub = {
      ipoTick: 0, shares: 1e6, marketCap: 1e8, sentiment: 1, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0,
    };
    const listed: GameState = { ...s, finance: { ...s.finance, boardPressure: 10, public: pub } };
    const env = { eventId: 'x', params: { rivalId: null, employeeId: null, productId: null, amount: null }, ctx, modTick: s.tick };
    const viaEvent = applyEventEffect(listed, { kind: 'boardPressure', delta: 10 }, env);
    const direct = applyFinanceEffect(listed, { kind: 'boardPressure', delta: 10 * DIFFICULTY.hard.eventSeverityMult }, ctx);
    expect(viaEvent.finance.boardPressure).toBeGreaterThan(10);
    expect(viaEvent.finance.boardPressure).toBeCloseTo(direct.finance.boardPressure, 9);
    const relief = applyEventEffect(listed, { kind: 'boardPressure', delta: -5 }, env);
    expect(relief.finance.boardPressure).toBeCloseTo(5, 9);
    const diluted = applyEventEffect(listed, { kind: 'equity', delta: -0.05 }, env);
    expect(listed.finance.founderEquity - diluted.finance.founderEquity).toBeCloseTo(0.05 * DIFFICULTY.hard.eventSeverityMult, 9);
  });
});
