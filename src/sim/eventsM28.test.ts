// M28 chunk B (docs/specs/held-fixes.md B6-B10): users effects on unit products, event money at scale and the text
// tokens, garage gate, quiet last weeks, era text.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { garageEvents } from '../data/events/garage';
import { makeContext } from './context';
import { createGame } from './create';
import { applyEventEffect, cashBaseAmount, choiceCashHint, eventEligible, unitUsersCash } from './events';
import { eraScale } from './scale';
import { fillTokens } from './eventText';
import { pendingEventPreviews } from './eventExplain';
import { eventsSystem } from './systems/events';
import { makeEmployee, makeProduct } from './test-utils';
import type { EventDef, EventEffect, EventParams, GameState } from './types';

const NO_PARAMS: EventParams = { rivalId: null, employeeId: null, productId: null, amount: null };
const g0 = createGame({ seed: 5, difficulty: 'normal' });

function env(g: GameState, params: Partial<EventParams> = {}) {
  const ctx = makeContext(g, gameData);
  return { ctx, e: { eventId: 't', params: { ...NO_PARAMS, ...params }, ctx, modTick: g.tick } };
}

describe('B6: users effects on unit-sale products are cash', () => {
  const unit = makeProduct({ id: 'p1', stage: 'growth', businessModel: 'oneTime', users: 500, last: { ...makeProduct({ id: 'x' }).last, revenue: 100_000, cogs: 60_000 } });
  const sub = makeProduct({ id: 'p2', stage: 'growth', businessModel: 'subscription', users: 1000 });
  const g: GameState = { ...g0, products: [unit, sub], company: { ...g0.company, cash: 1_000_000 } };
  const eff = (usersFrac: number, who: 'subject' | 'all' = 'subject'): EventEffect => ({ kind: 'product', who, quality: 0, usersFrac, awarenessFrac: 0, freshness: 0 });

  it('costs usersFrac x 26 weeks of gross profit, with severity on harm', () => {
    for (const d of ['normal', 'hard'] as const) {
      const gd: GameState = { ...g, difficulty: d };
      const { e } = env(gd, { productId: 'p1' });
      const sev = DIFFICULTY[d].eventSeverityMult;
      const after = applyEventEffect(gd, eff(-0.1), e);
      expect(after.company.cash - gd.company.cash).toBeCloseTo(-0.1 * BALANCE.events.unitUsersWeeks * 40_000 * sev, 6);
      expect(after.products[0]?.users).toBe(500);
    }
  });

  it('pays out a gain unscaled and leaves user-stock products to the old rule', () => {
    const { e, ctx } = env(g, { productId: 'p1' });
    expect(applyEventEffect(g, eff(0.1), e).company.cash - g.company.cash).toBeCloseTo(0.1 * 26 * 40_000, 6);
    const sube = env(g, { productId: 'p2' });
    const after = applyEventEffect(g, eff(-0.1), sube.e);
    expect(after.company.cash).toBe(g.company.cash);
    expect(after.products[1]?.users).toBeCloseTo(900, 6);
    expect(unitUsersCash(g, { kind: 'product', who: 'all', quality: 0, usersFrac: -0.1, awarenessFrac: 0, freshness: 0 }, NO_PARAMS, ctx)).toBeCloseTo(-0.1 * 26 * 40_000, 6);
  });

  it('the preview and the cash hint state the same amount', () => {
    const base = gameData.events[0] as EventDef;
    const def: EventDef = { ...base, id: 'b6_test', choices: [{ label: 'Do it', tooltip: 'x', requires: [], effects: [eff(-0.1)] }] };
    const data = { ...gameData, events: [...gameData.events, def] };
    const state: GameState = { ...g, events: { ...g.events, pending: { id: 'ev-t', eventId: 'b6_test', params: { ...NO_PARAMS, productId: 'p1' }, queuedTick: 0, expiresTick: null, firedTick: 0, autoResolveTick: 4, major: false } } };
    const ctx = { data, balance: BALANCE, diff: DIFFICULTY.normal };
    const hint = choiceCashHint(state, def.choices[0]!, { ...NO_PARAMS, productId: 'p1' }, ctx);
    expect(hint).toBeCloseTo(-104_000, 6);
    expect(pendingEventPreviews(state, ctx)[0]?.[0]).toContain('-$104k');
  });
});

describe('B7: event money at scale and text tokens', () => {
  const at = (era: number, revenue: number): GameState => ({ ...g0, world: { ...g0.world, era }, company: { ...g0.company, revenueLastWeek: revenue } });
  const ctx = makeContext(g0, gameData);

  it('late-era flat costs have a floor of weeks of revenue; gains and early eras are unchanged', () => {
    expect(cashBaseAmount(at(6, 50e9), 'flat', -40_000, NO_PARAMS, ctx)).toBeCloseTo(-100e9, 0);
    const s4 = at(4, 50e9);
    expect(cashBaseAmount(s4, 'flat', -40_000, NO_PARAMS, ctx)).toBeCloseTo(-40_000 * eraScale(4, BALANCE), 6);
    expect(cashBaseAmount(at(6, 50e9), 'flat', 40_000, NO_PARAMS, ctx)).toBeCloseTo(40_000 * eraScale(6, BALANCE), 6);
    // Applied cost is the floor x severity.
    const hard = { ...at(6, 50e9), difficulty: 'hard' as const };
    const { e } = env(hard);
    const after = applyEventEffect(hard, { kind: 'cash', base: 'flat', value: -40_000 }, e);
    expect(after.company.cash - hard.company.cash).toBeCloseTo(-100e9 * DIFFICULTY.hard.eventSeverityMult, -3);
  });

  it('tokens render the amount that will be applied', () => {
    const eff: EventEffect[] = [{ kind: 'cash', base: 'flat', value: -40_000 }];
    expect(fillTokens('Cash {cash:-40000}.', eff, at(6, 50e9), NO_PARAMS, ctx)).toBe('Cash -$100B.');
    const p: EventEffect[] = [{ kind: 'product', who: 'subject', quality: 0, usersFrac: -0.1, awarenessFrac: 0.12, freshness: 0 }];
    const hard = { data: gameData, balance: BALANCE, diff: DIFFICULTY.hard };
    const sev = DIFFICULTY.hard.eventSeverityMult;
    expect(fillTokens('users {users:-0.1}, awareness {awareness:0.12}', p, g0, NO_PARAMS, hard)).toBe(`users -${String(Math.round(10 * sev))}%, awareness ×1.12`);
  });

  it('every tooltip token resolves (validator) and no content tooltip keeps a literal amount', () => {
    for (const ev of gameData.events) for (const c of ev.choices) expect(c.tooltip).not.toMatch(/\d[kM]\b/);
  });

  it('Hard era text reads the multiplier addModifier applies', () => {
    const dawn = gameData.events.find((x) => x.id === 'era3_dawn') as EventDef;
    const hard = { data: gameData, balance: BALANCE, diff: DIFFICULTY.hard };
    const text = fillTokens(dawn.choices[0]!.tooltip, dawn.choices[0]!.effects, g0, NO_PARAMS, hard);
    expect(text).toContain('obsolescence ×1.18');
    expect(fillTokens(dawn.choices[0]!.tooltip, dawn.choices[0]!.effects, g0, NO_PARAMS)).toContain('obsolescence ×1.15');
  });
});

describe('B8: garage events need a garage', () => {
  const ids = new Set(garageEvents.map((e) => e.id));
  const garage = gameData.events.filter((e) => ids.has(e.id));
  it('covers the whole garage file', () => {
    expect(garage.length).toBeGreaterThanOrEqual(11);
  });
  it('a public company or one with 26 staff never gets one (60 seeds)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = createGame({ seed, difficulty: 'normal' });
      const ctx = makeContext(g, gameData);
      const founders = g.company.staff.filter((e) => e.isFounder);
      const filler = Array.from({ length: 26 }, (_, i) => ({ ...(founders[0] as (typeof founders)[number]), id: `s${String(i)}`, isFounder: false }));
      const big: GameState = { ...g, company: { ...g.company, staff: [...founders, ...filler] } };
      const pub: GameState = { ...g, finance: { ...g.finance, public: { shares: 1 } as never } };
      for (const def of garage) {
        expect(eventEligible(big, def, ctx, null, 1980), `${def.id} with 26 staff`).toBe(false);
        expect(eventEligible(pub, def, ctx, null, 1980), `${def.id} public`).toBe(false);
      }
    }
  });
});

describe('B9: quiet last weeks', () => {
  const end = BALANCE.time.endTick;
  const quiet = BALANCE.events.quietEndWeeks;
  it('draws nothing and opens nothing in the window', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let g = createGame({ seed, difficulty: 'normal' });
      g = { ...g, tick: end - quiet, events: { ...g.events, queue: [{ id: 'q1', eventId: 'earnings_call', params: NO_PARAMS, queuedTick: end - 10, expiresTick: end + 5 }] } };
      const ctx = makeContext(g, gameData);
      const before = ctx.rng.getState();
      for (let t = end - quiet; t < end; t++) {
        const r = eventsSystem({ ...g, tick: t }, ctx);
        expect(r.events.pending).toBeNull();
        expect(r.events.queue).toHaveLength(1);
      }
      expect(ctx.rng.getState()).toEqual(before);
    }
  });
  it('a pending event opened before the window resolves before the end', () => {
    const g0b = createGame({ seed: 3, difficulty: 'normal' });
    const opened = end - quiet - 1;
    const g: GameState = { ...g0b, tick: opened, events: { ...g0b.events, pending: { id: 'ev-p', eventId: 'viral_hit', params: NO_PARAMS, queuedTick: opened, expiresTick: null, firedTick: opened, autoResolveTick: opened + BALANCE.events.autoResolveWeeks, major: false } } };
    const ctx = makeContext(g, gameData);
    let s = g;
    for (let t = opened; t < end; t++) s = eventsSystem({ ...s, tick: t }, ctx);
    expect(s.events.pending).toBeNull();
  });
});

describe('M28 merge: event quits feed auto-rehire (A5 x B)', () => {
  it('loseStaff appends a vacancy only with the rehire policy on', () => {
    const quit: EventEffect = { kind: 'loseStaff', who: 'best', role: null, count: 1, toRival: false };
    for (const rehire of [false, true]) {
      const staff = [...g0.company.staff, makeEmployee({ id: 'q1', role: 'engineer', skill: 60 })];
      const g: GameState = { ...g0, company: { ...g0.company, staff, policies: { payFloor: null, rehire }, vacancies: [] } };
      const before = g.company.staff.filter((x) => !x.isFounder).length;
      expect(before).toBeGreaterThan(0);
      const after = applyEventEffect(g, quit, env(g).e);
      expect(after.company.staff.length).toBe(g.company.staff.length - 1);
      expect(after.company.vacancies.length).toBe(rehire ? 1 : 0);
    }
  });
});
