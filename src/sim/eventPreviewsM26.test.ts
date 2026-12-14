// M26 M6 / M23 / L17: event choices that sell equity, set targets, move board pressure, give tech away or lay off
// staff are previewed (they used to read as free), and flat cash figures in the text match the amount applied.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { createGame, pendingEvent, pendingEventPreviews, scaleTextFigures } from './index';
import type { EventEffect, EventParams, GameData, GameState } from './index';
import { makeEmployee, makeProduct } from './test-utils';

const NO_PARAMS: EventParams = { rivalId: null, employeeId: null, productId: null, amount: null };

function withTestEvent(
  g: GameState,
  effects: EventEffect[],
  params: Partial<EventParams> = {},
  tooltip = 'Test choice.',
): { state: GameState; ctx: { data: GameData; balance: typeof BALANCE; diff: (typeof DIFFICULTY)['normal'] } } {
  const base = gameData.events[0];
  if (!base) throw new Error('no events');
  const data: GameData = { ...gameData, events: [...gameData.events, { ...base, id: 'm26_test', title: 'Test', choices: [{ label: 'Do it', tooltip, requires: [], effects }] }] };
  const state: GameState = {
    ...g,
    events: {
      ...g.events,
      pending: {
        id: 'ev-t',
        eventId: 'm26_test',
        params: { ...NO_PARAMS, ...params },
        queuedTick: g.tick,
        expiresTick: null,
        firedTick: g.tick,
        autoResolveTick: g.tick + 4,
        major: false,
      },
    },
  };
  return { state, ctx: { data, balance: BALANCE, diff: DIFFICULTY.normal } };
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('event previews for finance, rival and layoff effects (M26 M6)', () => {
  const g0 = createGame({ seed: 4, difficulty: 'normal' });

  it('equity: the share sold and its value at today\'s valuation', () => {
    const g: GameState = { ...g0, finance: { ...g0.finance, founderEquity: 0.784, valuation: 4.7e9 } };
    const { state, ctx } = withTestEvent(g, [{ kind: 'equity', delta: -0.05 }]);
    expect(pendingEventPreviews(state, ctx)[0]).toEqual(["Founder equity 78.4% -> 73.4% (5.0% sold, worth about $235M at today's $4.7B valuation)"]);
  });

  it('equity: says when the sale drops you under the control line', () => {
    const g: GameState = { ...g0, finance: { ...g0.finance, founderEquity: 0.52, valuation: 1e8 } };
    const { state, ctx } = withTestEvent(g, [{ kind: 'equity', delta: -0.05 }]);
    expect(pendingEventPreviews(state, ctx)[0]?.[0]).toMatch(/52\.0% -> 47\.0% .*below 50% the board can fire you/);
  });

  it('investorTarget: the target in $/yr, the due date and the cost of missing it', () => {
    const g: GameState = { ...g0, finance: { ...g0.finance, revenueEma: 10_000 } };
    const { state, ctx } = withTestEvent(g, [{ kind: 'investorTarget', revenueMult: 2.5, weeks: 104 }]);
    expect(pendingEventPreviews(state, ctx)[0]?.[0]).toMatch(
      /^New investor target: \$1\.3M\/yr revenue by \w{3} \d{4} \(104 weeks; now \$520k\/yr, x2\.5\)\. Missing it adds up to 25 board pressure/,
    );
  });

  it('boardPressure: before -> after with a board, and "none" without one', () => {
    const none = withTestEvent(g0, [{ kind: 'boardPressure', delta: 15 }]);
    expect(pendingEventPreviews(none.state, none.ctx)[0]?.[0]).toMatch(/^Board pressure: none, you have no board yet/);
    const boarded: GameState = { ...g0, finance: { ...g0.finance, boardPressure: 30, public: null, rounds: [{ roundId: 'seed' } as never] } };
    const up = withTestEvent(boarded, [{ kind: 'boardPressure', delta: 15 }]);
    expect(pendingEventPreviews(up.state, up.ctx)[0]?.[0]).toMatch(/^Board pressure 30 -> 45 of 100/);
    const down = withTestEvent(boarded, [{ kind: 'boardPressure', delta: -25 }]);
    expect(pendingEventPreviews(down.state, down.ctx)[0]?.[0]).toMatch(/^Board pressure 30 -> 5 of 100/);
    // At 0 a cut changes nothing: say so instead of "0 -> 0".
    const calm = withTestEvent({ ...boarded, finance: { ...boarded.finance, boardPressure: 0 } }, [{ kind: 'boardPressure', delta: -15 }]);
    expect(pendingEventPreviews(calm.state, calm.ctx)[0]?.[0]).toBe('Board pressure stays at 0 of 100 (already at the floor)');
  });

  it('event text shows equity sold at the severity-scaled amount, matching the preview (L17, Hard)', () => {
    const effects: EventEffect[] = [{ kind: 'equity', delta: -0.02 }];
    const hard = { ...g0, difficulty: 'hard' as const };
    const sev = DIFFICULTY.hard.eventSeverityMult;
    expect(sev).not.toBe(1);
    const text = scaleTextFigures('Founder equity -2%, cash -50k; board pressure -30.', effects, hard, NO_PARAMS, { data: gameData, balance: BALANCE, diff: DIFFICULTY.hard });
    expect(text.startsWith(`Founder equity -${(2 * sev).toFixed(1).replace(/\.0$/, '')}%, `)).toBe(true);
    // Normal severity is 1: the text stays as written.
    expect(scaleTextFigures('Founder equity -2%.', effects, g0, NO_PARAMS)).toBe('Founder equity -2%.');
  });

  it('rival giveTech: names the technology, the rival and your products built on it', () => {
    const rival = g0.rivals.find((r) => r.status === 'active');
    const node = gameData.techTree.find(
      (n) =>
        n.type === 'tech' &&
        !n.starting &&
        rival?.owned[n.id] === undefined &&
        n.effects.some((x) => x.kind === 'unlockCategory'),
    );
    const catEffect = node?.effects.find((x) => x.kind === 'unlockCategory');
    const categoryId = catEffect?.kind === 'unlockCategory' ? catEffect.categoryId : '';
    expect(rival).toBeDefined();
    expect(node).toBeDefined();
    if (!rival || !node) return;
    const g: GameState = {
      ...g0,
      research: { ...g0.research, owned: { [node.id]: 5 } },
      products: [makeProduct({ id: 'p1', name: 'Garage Kit', categoryId, stage: 'growth' })],
    };
    const { state, ctx } = withTestEvent(g, [{ kind: 'rival', who: 'subject', cashFrac: 0, grudge: 0, giveTech: 1 }], { rivalId: rival.id });
    const lines = pendingEventPreviews(state, ctx)[0] ?? [];
    expect(lines).toEqual([`${rival.name} gains your technology "${node.name}" (1 live product of yours is built on it: Garage Kit)`]);
    expect(lines[0]).toMatch(new RegExp(`^${escape(rival.name)} gains`));
  });

  it('layoff: who goes (lowest skill first), severance and the hit to everyone else', () => {
    const staff = [
      makeEmployee({ id: 'a', name: 'Ann', role: 'ops', skill: 10, salary: 1000 }),
      makeEmployee({ id: 'b', name: 'Bob', role: 'engineer', skill: 80, salary: 2000 }),
      makeEmployee({ id: 'c', name: 'Cy', role: 'researcher', skill: 50, salary: 1500 }),
      makeEmployee({ id: 'd', name: 'Di', role: 'ops', skill: 20, salary: 1000 }),
    ];
    const g: GameState = { ...g0, company: { ...g0.company, staff: [...g0.company.staff.filter((e) => e.isFounder), ...staff] } };
    const { state, ctx } = withTestEvent(g, [{ kind: 'layoff', frac: 0.5 }]);
    const E = BALANCE.economy;
    expect(pendingEventPreviews(state, ctx)[0]).toEqual([
      `Lays off 2 of 4 staff, lowest skill first: Ann (ops), Di (ops). Severance $${String((E.severanceWeeks * 2000) / 1000)}k now; saves $2k/wk in salaries; everyone left: morale -${String(E.fireMoraleHit)}, loyalty -${String(E.fireLoyaltyHit)}`,
    ]);
  });

  it('event text shows flat cash at the amount really applied, matching the [bracket] (M23, L17)', () => {
    const era4: GameState = { ...g0, world: { ...g0.world, era: 4 } };
    const effects: EventEffect[] = [{ kind: 'cash', base: 'flat', value: -40_000 }];
    const text = scaleTextFigures('Cash -40k, investor reputation -2; not the 3k here.', effects, era4, NO_PARAMS);
    expect(text).toMatch(/^Cash -\$[\d.]+[kM], investor reputation -2; not the 3k here\.$/);
    expect(text).not.toContain('-40k');
    const { state, ctx } = withTestEvent(era4, effects, {}, 'Cash -40k on lawyers.');
    const ch = pendingEvent(state, ctx)?.choices[0];
    const shown = /-\$([\d.]+)([kM])/.exec(ch?.tooltip ?? '');
    expect(shown).not.toBeNull();
    const amount = Number(shown?.[1]) * (shown?.[2] === 'M' ? 1e6 : 1e3);
    expect(Math.abs(amount + (ch?.cashHint ?? 0)) / Math.abs(ch?.cashHint ?? 1)).toBeLessThan(0.05);
    // In garage-era money the figure is already right and stays as written.
    expect(scaleTextFigures('Cash -40k.', effects, { ...g0, world: { ...g0.world, era: 1 } }, NO_PARAMS)).toBe('Cash -40k.');
  });
});
