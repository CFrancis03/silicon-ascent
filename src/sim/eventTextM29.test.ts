// M29 L6 / D10 / E8: the numbers an event's text shows are the numbers the effect applies, at Hard.
// For every token of every choice of every event, apply the effect it stands for and compare the state change with the text.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyEventEffect } from './events';
import { fillTokens, tokenMatches, tokensIn } from './eventText';
import { createGame, makeContext, pendingEventPreviews, pendingOffers } from './index';
import type { EventEffect, EventParams, GameState } from './index';
import { fmtMoney } from './figures';
import { makeEmployee } from './test-utils';

const PARAMS: EventParams = { rivalId: null, employeeId: 'e1', productId: null, amount: 1_000_000 };

function hardGame(): GameState {
  const g = createGame({ seed: 11, difficulty: 'hard' });
  const staff = [makeEmployee({ id: 'e1', morale: 50, burnout: 50, loyalty: 50 }), makeEmployee({ id: 'e2', morale: 50, burnout: 50, loyalty: 50 })];
  return {
    ...g,
    company: { ...g.company, cash: 5e6, winsLosses: 0, reputation: { consumer: 50, enterprise: 50, investor: 50 }, staff: [...g.company.staff, ...staff] },
    finance: { ...g.finance, boardPressure: 50, founderEquity: 0.8, rounds: [{} as never] },
  };
}

function applied(state: GameState, e: EventEffect, kind: string): number {
  const ctx = makeContext(state);
  const next = applyEventEffect(state, e, { eventId: 'x', params: PARAMS, ctx, modTick: state.tick });
  const mate = (s: GameState) => s.company.staff.find((x) => x.id === 'e1');
  switch (kind) {
    case 'board':
      return next.finance.boardPressure - state.finance.boardPressure;
    case 'morale':
      return e.kind === 'morale' ? next.company.winsLosses - state.company.winsLosses : (mate(next)?.morale ?? 0) - (mate(state)?.morale ?? 0);
    case 'burnout':
      return (mate(next)?.burnout ?? 0) - (mate(state)?.burnout ?? 0);
    case 'rep': {
      const sum = (r: GameState['company']['reputation']): number => r.consumer + r.enterprise + r.investor;
      return sum(next.company.reputation) - sum(state.company.reputation);
    }
    default:
      return next.company.cash - state.company.cash;
  }
}

describe('event text numbers equal what the effect applies, at Hard (M29 L6, D10)', () => {
  const g = hardGame();
  const ctx = makeContext(g);
  let checked = 0;
  let scaled = 0;

  for (const ev of gameData.events) {
    ev.choices.forEach((c, ci) => {
      for (const tok of tokensIn(c.tooltip)) {
        if (!['board', 'morale', 'burnout', 'rep', 'param'].includes(tok.kind)) continue;
        it(`${ev.id} choice ${String(ci)} ${tok.raw}`, () => {
          const e = tokenMatches(tok.kind, tok.value, c.effects)[0];
          expect(e).toBeDefined();
          if (!e) return;
          const text = fillTokens(tok.raw, c.effects, g, PARAMS, ctx);
          const delta = applied(g, e, tok.kind);
          const shown = tok.kind === 'param' ? text.replace('-', '').replace('+', '') : text;
          if (tok.kind === 'param') expect(shown).toBe(fmtMoney(Math.abs(delta)));
          else expect(Number(text.replace('+', ''))).toBeCloseTo(delta, 1);
          checked++;
          if (tok.kind !== 'param' && Math.abs(Number(text.replace('+', '')) - tok.value) > 0.05) scaled++;
        });
      }
    });
  }

  it('covered many tokens, and Hard really scales some of them away from the written number', () => {
    expect(checked).toBeGreaterThan(60);
    expect(scaled).toBeGreaterThan(20);
  });

  it('the report cases at Hard: "Board pressure +10", "Morale -4", "Burnout +6" print the applied values', () => {
    const t = fillTokens('{board:10} {morale:-4} {burnout:6}', [{ kind: 'boardPressure', delta: 10 }, { kind: 'morale', delta: -4 }, { kind: 'staff', who: 'all', field: 'burnout', delta: 6 }], g, PARAMS, ctx);
    expect(t).toBe('+14.4 -4.8 +7.2');
  });
});

describe('roll losses and unit-cost choices get a $ line (M29 E8)', () => {
  const g = { ...hardGame(), company: { ...hardGame().company, revenueLastWeek: 40_000 } };
  const withEffects = (effects: EventEffect[]): string[] => {
    const base = gameData.events[0];
    if (!base) throw new Error('no events');
    const data = { ...gameData, events: [{ ...base, id: 't', choices: [{ label: 'x', tooltip: 'x', requires: [], effects }] }] };
    const state: GameState = { ...g, events: { ...g.events, pending: { id: 'p', eventId: 't', params: PARAMS, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false } } };
    return pendingEventPreviews(state, { data, balance: BALANCE, diff: DIFFICULTY.hard })[0] ?? [];
  };

  it('the losing branch of a roll shows its dollars, scaled by Hard', () => {
    const lines = withEffects([{ kind: 'chance', p: 0.5, bonus: null, then: [], else: [{ kind: 'cash', base: 'weeklyRevenue', value: -8 }] }]);
    const sev = DIFFICULTY.hard.eventSeverityMult;
    expect(lines.join('\n')).toContain(`otherwise: Cash -${fmtMoney(8 * 40_000 * sev)}`);
  });

  it('a unit-cost multiplier shows dollars per week at current volume', () => {
    const product = makeEmployee; // placeholder to keep imports used
    expect(product).toBeDefined();
    const live = { ...g.products[0], stage: 'live', last: { ...(g.products[0]?.last ?? {}), cogs: 10_000 } } as never;
    const state: GameState = { ...g, products: [live] };
    const base = gameData.events[0];
    if (!base) throw new Error('no events');
    const data = { ...gameData, events: [{ ...base, id: 't', choices: [{ label: 'x', tooltip: 'x', requires: [], effects: [{ kind: 'modifier', key: 'unitCost', op: 'mul', value: 1.3, weeks: 13 } as EventEffect] }] }] };
    const s2: GameState = { ...state, events: { ...state.events, pending: { id: 'p', eventId: 't', params: PARAMS, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false } } };
    const lines = pendingEventPreviews(s2, { data, balance: BALANCE, diff: DIFFICULTY.hard })[0] ?? [];
    expect(lines.some((l) => /About \+\$[\d.]+k?\/wk on your \$10/.test(l))).toBe(true);
  });
});

describe('the patent suit settle text and bracket agree (M29 D9)', () => {
  it('Settle shows the severity-scaled amount in the text, equal to the bracket hint', () => {
    const g = hardGame();
    const rival = g.rivals[0];
    expect(rival).toBeDefined();
    if (!rival) return;
    const state: GameState = {
      ...g,
      events: { ...g.events, pending: { id: 'p', eventId: 'patent_suit', params: { rivalId: rival.id, employeeId: null, productId: null, amount: 25_684_174 }, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false } },
    };
    const o = pendingOffers(state).find((x) => x.eventId === 'patent_suit');
    expect(o).toBeDefined();
    const settle = o?.choices[0];
    expect(settle?.tooltip).toBe(`Cash -${fmtMoney(25_684_174 * DIFFICULTY.hard.eventSeverityMult)}.`);
    expect(-(settle?.cashHint ?? 0)).toBeCloseTo(25_684_174 * DIFFICULTY.hard.eventSeverityMult, 0);
  });
});

describe('flavour text fits the company it fires for (M29 E13)', () => {
  it('an event that talks about a garage is limited to the first two eras', () => {
    for (const ev of gameData.events) {
      const words = [ev.title, ev.text, ...ev.choices.flatMap((c) => [c.label, c.tooltip])].join(' ');
      if (!/garage/i.test(words)) continue;
      const eras = ev.trigger.conditions.flatMap((c) => (c.kind === 'era' ? [c.max] : c.kind === 'eraStarted' ? [c.era] : []));
      expect(eras.length, ev.id).toBeGreaterThan(0);
      for (const max of eras) expect(max, ev.id).toBeLessThanOrEqual(2);
    }
  });

  it('the analyst downgrade does not claim three years of coverage', () => {
    const ev = gameData.events.find((e) => e.id === 'analyst_downgrade');
    expect(ev?.text).not.toMatch(/three years/);
  });

  it('a network-effects event names the platform products it touches, or says it touches none', () => {
    const base = gameData.events[0];
    if (!base) throw new Error('no events');
    const data = { ...gameData, events: [{ ...base, id: 't', choices: [{ label: 'x', tooltip: 'x', requires: [], effects: [{ kind: 'modifier', key: 'networkEffect', op: 'mul', value: 0.9, weeks: 52 } as EventEffect] }] }] };
    const g = hardGame();
    const state: GameState = { ...g, events: { ...g.events, pending: { id: 'p', eventId: 't', params: PARAMS, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false } } };
    const lines = pendingEventPreviews(state, { data, balance: BALANCE, diff: DIFFICULTY.hard })[0] ?? [];
    expect(lines.some((l) => /platform products only, and you have none live/.test(l))).toBe(true);
  });
});
