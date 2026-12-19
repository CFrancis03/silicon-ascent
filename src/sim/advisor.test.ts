// M31 advisor and garage goals (docs/specs/first-hour-m31.md §2, §4, §11 cases 1–6, 9, 10).
import { describe, expect, it } from 'vitest';
import { ALERTS, BALANCE } from '../data/balance';
import { advise, firingOrder, garageGoals, replacedByAdvice, starterDesign, tryFix } from './advisor';
import type { Advice } from './advisor';
import { applyAction } from './actions';
import { makeContext } from './context';
import { createGame } from './create';
import { moneyView } from './moneyView';
import { createRng } from './rng';
import { nodeStatuses } from './selectors';
import { makeEmployee, makeProduct, withCompany } from './test-utils';
import type { Employee, GameState, TermSheet } from './types';

const base = (): GameState => createGame({ seed: 11, difficulty: 'normal' });
const ctx = makeContext(base());
const words = (s: string): number => s.trim().split(/\s+/).length;
const founderOf = (s: GameState): Employee => s.company.staff.find((e) => e.isFounder) as Employee;

/** Applies every action of `fix` in order through `applyAction`; throws on the first error. */
function applyFix(state: GameState, a: Advice): GameState {
  let s = state;
  for (const action of a.fix) {
    const r = applyAction(s, action, ctx);
    expect(r.error).toBeNull();
    s = r.state;
  }
  return s;
}

/**
 * A company selling one live product (20 weeks on sale), with `n` non-founder engineers at `salary` and revenue so that
 * payroll is `ratio` × revenue, and cash set for `runway` weeks at the committed pace.
 */
function payrollFixture(opts: { n?: number; salary?: number; ratio?: number; runway: number }): GameState {
  const n = opts.n ?? 12;
  const salary = opts.salary ?? 400;
  const ratio = opts.ratio ?? 3;
  let s = base();
  s = { ...s, tick: s.tick + 60 };
  const staff: Employee[] = [founderOf(s)];
  for (let i = 0; i < n; i++) {
    staff.push(makeEmployee({ id: `e${String(i).padStart(2, '0')}`, role: 'engineer', salary, skill: 40 + i, assignment: { kind: 'product', productId: 'p1' } }));
  }
  const revenue = (n * salary) / ratio;
  const product = makeProduct({ id: 'p1', categoryId: 'kit_computer', stage: 'growth', launchedTick: s.tick - 20, last: { ...makeProduct({ id: 'x' }).last, revenue } });
  s = { ...s, products: [product], history: { ...s.history, revenue: Array.from({ length: 8 }, () => revenue) } };
  s = withCompany(s, { staff, officeTier: 1, revenueLastWeek: revenue, cogsLastWeek: 0, candidates: [] });
  const net = moneyView(s).committed.net;
  return withCompany(s, { cash: opts.runway * -net });
}

describe('advise', () => {
  it('case 1: a garage with no product after 30 weeks gets no-product (warn) with a designProduct fix that applies', () => {
    let s = base();
    s = withCompany({ ...s, tick: s.meta.startTick + 30 }, { cash: 25_000 });
    expect(s.company.staff).toHaveLength(1);
    const items = advise(s, ctx);
    const np = items.find((a) => a.cause === 'no-product');
    expect(np).toBeDefined();
    expect(np?.severity).toBe('warn');
    expect(np?.fix.map((a) => a.type)).toEqual(['designProduct']);
    const after = applyFix(s, np as Advice);
    expect(after.products).toHaveLength(1);
    expect(after.products[0]?.stage).toBe('development');
    // The founder (an engineer on research) is the team.
    expect(after.company.staff.find((e) => e.isFounder)?.assignment).toEqual({ kind: 'product', productId: after.products[0]?.id });
    expect(np?.text).toContain('30 weeks');
  });

  it('no-product waits until noProductWeeks', () => {
    const s = withCompany({ ...base(), tick: ALERTS.advisor.noProductWeeks - 1 }, { cash: 25_000 });
    expect(advise(s, ctx).some((a) => a.cause === 'no-product')).toBe(false);
  });

  it('no-product with one in development puts idle engineers on it and rushes a far ETA', () => {
    let s = base();
    s = { ...s, tick: s.meta.startTick + 40, products: [makeProduct({ id: 'p1', categoryId: 'kit_computer', devRequired: 1000, devProgress: 0 })] };
    s = withCompany(s, { cash: 25_000 });
    const np = advise(s, ctx).find((a) => a.cause === 'no-product') as Advice;
    expect(np.fix.map((a) => a.type)).toEqual(['assignMany', 'setDevMode']);
    expect(np.focus).toBe('product-list');
    applyFix(s, np);
  });

  it('case 2: payroll 3× revenue with 14 weeks of runway → payroll first, fire actions, runway improves, hiring held', () => {
    const s = payrollFixture({ runway: 14 });
    const items = advise(s, ctx);
    const top = items[0] as Advice;
    expect(top.cause).toBe('payroll');
    // Severity follows §2.2: bad only under economy.alertRunwayWeeks (12) or when broke; 14 weeks is a warning.
    expect(top.severity).toBe('warn');
    expect(top.text).toContain('3.0×');
    expect(top.text).toContain('14 weeks');
    expect(top.fix.length).toBeGreaterThan(0);
    expect(top.fix.every((a) => a.type === 'fire')).toBe(true);
    expect(top.fix.length).toBeLessThanOrEqual(Math.max(1, Math.floor(ALERTS.advisor.maxFireFrac * 12)));
    expect(top.hold).toEqual(expect.arrayContaining(['hire', 'poachFromRival', 'moveOffice']));
    // Severance counted: the runway after the real layoff matches and beats the one before.
    const after = applyFix(s, top);
    const rw = moneyView(after).committed.runway;
    expect(top.runwayAfter).toBeCloseTo(rw ?? Infinity, 6);
    expect(top.runwayAfter as number).toBeGreaterThan(14);
    expect(after.company.cash).toBeLessThan(s.company.cash);
    expect(top.numbers.severance).toBeCloseTo(s.company.cash - after.company.cash, 6);
  });

  it('payroll is bad under the alert runway', () => {
    const top = advise(payrollFixture({ runway: 10 }), ctx)[0] as Advice;
    expect(top.cause).toBe('payroll');
    expect(top.severity).toBe('bad');
  });

  it('firing order: bench first, then research in an unqueued field, then lowest skill per $; never the last engineer on a build', () => {
    let s = base();
    const staff: Employee[] = [
      founderOf(s),
      makeEmployee({ id: 'a-res', role: 'researcher', skill: 90, salary: 300, assignment: { kind: 'research', discipline: 'software' } }),
      makeEmployee({ id: 'b-bench', role: 'engineer', skill: 90, salary: 300, assignment: { kind: 'company' } }),
      makeEmployee({ id: 'c-dev', role: 'engineer', skill: 10, salary: 900, assignment: { kind: 'product', productId: 'd1' } }),
      makeEmployee({ id: 'd-cheap', role: 'designer', skill: 20, salary: 400, assignment: { kind: 'product', productId: 'p1' } }),
      makeEmployee({ id: 'e-good', role: 'designer', skill: 80, salary: 400, assignment: { kind: 'product', productId: 'p1' } }),
    ];
    s = { ...s, products: [makeProduct({ id: 'd1', categoryId: 'kit_computer' })] };
    s = withCompany(s, { staff });
    expect(firingOrder(s, ctx).map((e) => e.id)).toEqual(['b-bench', 'a-res', 'd-cheap', 'e-good']);
  });

  it('case 3: a layoff that loses runway (severance > savings) is not offered; cash-out leads with a fix', () => {
    const s = payrollFixture({ runway: 3 });
    const items = advise(s, ctx);
    expect(items.some((a) => a.cause === 'payroll')).toBe(false);
    const top = items[0] as Advice;
    expect(top.cause).toBe('cash-out');
    expect(top.severity).toBe('bad');
    expect(top.fix.length).toBeGreaterThan(0);
    applyFix(s, top);
  });

  it('case 4: cash-out never proposes a raise that takes the founder under the control line + margin (0.53 equity)', () => {
    let s = payrollFixture({ runway: 3 });
    const sheet: TermSheet = { ...({} as TermSheet), roundId: 'seed', preMoney: 2_000_000, minRaise: 100_000, maxRaise: 500_000, expiresTick: s.tick + 4, down: false, targetWeeks: 52, stepUp: 1 };
    s = { ...s, finance: { ...s.finance, founderEquity: 0.53, stage: 'angel', termSheet: sheet, rounds: [{ roundId: 'angel', tick: 1, raised: 50_000, preMoney: 200_000, postMoney: 250_000, dilution: 0.2, down: false }] } };
    const co = advise(s, ctx).find((a) => a.cause === 'cash-out') as Advice;
    expect(co).toBeDefined();
    expect(co.fix.some((a) => a.type === 'acceptTermSheet' || a.type === 'requestTermSheet')).toBe(false);
    // At 0.9 equity the same sheet is advised, capped so the founder keeps the line.
    const free = { ...s, finance: { ...s.finance, founderEquity: 0.9 } };
    const co2 = advise(free, ctx).find((a) => a.cause === 'cash-out') as Advice;
    const accept = co2.fix.find((a) => a.type === 'acceptTermSheet');
    expect(accept).toBeDefined();
    const after = applyFix(free, co2);
    expect(after.finance.founderEquity).toBeGreaterThanOrEqual(BALANCE.finance.controlEquity + ALERTS.board.equityMargin - 1e-9);
  });

  it('case 5: 9 staff in the Office Floor while losing money → moveOffice(1); 16 staff → no office item', () => {
    const make = (n: number): GameState => {
      let s = base();
      const staff: Employee[] = [founderOf(s)];
      for (let i = 1; i < n; i++) staff.push(makeEmployee({ id: `r${String(i).padStart(2, '0')}`, salary: 300 }));
      s = withCompany(s, { staff, officeTier: 2, revenueLastWeek: 0 });
      const net = moneyView(s).committed.net;
      return withCompany(s, { cash: 30 * -net });
    };
    const office = advise(make(9), ctx).find((a) => a.cause === 'office');
    expect(office?.fix).toEqual([{ type: 'moveOffice', tier: 1 }]);
    expect(office?.hold).toEqual(['moveOffice']);
    expect(office?.runwayAfter as number).toBeGreaterThan(30);
    expect(advise(make(16), ctx).some((a) => a.cause === 'office')).toBe(false);
  });

  it('marketing over half the revenue is cut to a quarter of it', () => {
    let s = payrollFixture({ runway: 20, n: 2, ratio: 0.5 });
    const p = s.products[0];
    s = { ...s, products: [{ ...(p as GameState['products'][number]), marketingBudget: 5_000 }] };
    const m = advise(s, ctx).find((a) => a.cause === 'marketing') as Advice;
    expect(m).toBeDefined();
    const rev = s.products[0]?.last.revenue ?? 0;
    expect(m.fix).toEqual([{ type: 'setMarketing', productId: 'p1', budget: Math.round(ALERTS.advisor.marketingTargetFrac * rev) }]);
    expect(m.hold).toEqual(['setMarketing']);
  });

  it('debt: repays from spare cash, or says not to borrow more', () => {
    let s = payrollFixture({ runway: 100, n: 2, ratio: 0.5 });
    const loan = { id: 'loan-1', principal: 20_000, original: 20_000, rateAnnual: 0.12, termWeeks: 52, takenTick: s.tick - 4, calledDueTick: null };
    s = { ...s, finance: { ...s.finance, loans: [loan] }, history: { ...s.history, revenue: Array.from({ length: 8 }, () => 100) } };
    s = withCompany(s, { cash: 1_000_000 });
    const d = advise(s, ctx).find((a) => a.cause === 'debt') as Advice;
    expect(d.fix).toEqual([{ type: 'repayLoan', loanId: 'loan-1', amount: 20_000 }]);
    applyFix(s, d);
    const poor = withCompany(s, { cash: 1_000 });
    const d2 = advise(poor, ctx).find((a) => a.cause === 'debt') as Advice;
    expect(d2.fix).toEqual([]);
    expect(d2.fixText).toBe("No spare cash: don't borrow more.");
  });

  it('case 6 (sim side): cash-out replaces the runway alerts and the money hints', () => {
    const items = advise(payrollFixture({ runway: 3 }), ctx);
    const hidden = replacedByAdvice(items);
    for (const id of ['runway', 'runway-caution', 'bankrupt', 'era-costs', 'hint:runway']) expect(hidden.has(id)).toBe(true);
    expect(replacedByAdvice([]).size).toBe(0);
  });

  it('ranks by severity then table order, at most maxItems, one per cause; [] once the run is over', () => {
    const s = payrollFixture({ runway: 10 });
    const items = advise(s, ctx);
    expect(items.length).toBeLessThanOrEqual(ALERTS.advisor.maxItems);
    expect(new Set(items.map((a) => a.cause)).size).toBe(items.length);
    const rank = { bad: 0, warn: 1, info: 2 };
    for (let i = 1; i < items.length; i++) expect(rank[(items[i] as Advice).severity]).toBeGreaterThanOrEqual(rank[(items[i - 1] as Advice).severity]);
    expect(advise({ ...s, status: 'lost' }, ctx)).toEqual([]);
  });

  it('text and fixText stay within 14 words; every fix applies in order', () => {
    const states = [payrollFixture({ runway: 14 }), payrollFixture({ runway: 3 }), withCompany({ ...base(), tick: 30 }, { cash: 25_000 })];
    for (const s of states) {
      for (const a of advise(s, ctx)) {
        expect(words(a.text), a.text).toBeLessThanOrEqual(14);
        expect(words(a.fixText), a.fixText).toBeLessThanOrEqual(14);
        if (a.fix.length > 0) expect(tryFix(s, ctx, a.fix)).not.toBeNull();
      }
    }
  });

  it('case 10: pure — state deep-equal and rng unchanged; ctx.rng is never read', () => {
    const s = payrollFixture({ runway: 3 });
    const before = JSON.stringify(s);
    const rng = createRng(s.rng);
    const poisoned = { ...ctx, rng: new Proxy(rng, { get: () => { throw new Error('ctx.rng read'); } }) };
    advise(s, poisoned);
    expect(JSON.stringify(s)).toBe(before);
    expect(advise(s, ctx)).toEqual(advise(s, ctx));
  });

  it('fix texts read right: "an Angel round", whole dollars under $1k (regression)', () => {
    const s = payrollFixture({ runway: 3 });
    expect(advise(s, ctx).find((a) => a.cause === 'cash-out')?.fixText).toMatch(/^Pitch an Angel round \(\$[\d.]+k? fee\)\.$/);
    const broke = withCompany(s, { cash: -500, negativeCashWeeks: 2 });
    const co = advise(broke, ctx).find((a) => a.cause === 'cash-out') as Advice;
    expect(co.text).toBe('Out of cash: bankrupt in 2 weeks.');
    expect(co.fixText).toMatch(/^Borrow \$[\d.]+k: \$\d+\/wk interest\.$/);
  });

  it('thin research moves only people who may research the target field; none movable → no item (regression)', () => {
    let s = base();
    const statuses = nodeStatuses(s, ctx.data, ctx.balance);
    const hw = ctx.data.techTree.find((n) => n.discipline === 'hardware' && statuses[n.id] === 'available');
    expect(hw).toBeDefined();
    const staff: Employee[] = [
      founderOf(s),
      makeEmployee({ id: 'r-hw', role: 'researcher', assignment: { kind: 'research', discipline: 'hardware' } }),
      makeEmployee({ id: 'd-design', role: 'designer', assignment: { kind: 'research', discipline: 'design' } }),
      makeEmployee({ id: 'r-sw', role: 'researcher', assignment: { kind: 'research', discipline: 'software' } }),
      makeEmployee({ id: 'r-net', role: 'researcher', assignment: { kind: 'research', discipline: 'networking' } }),
    ];
    s = withCompany({ ...s, research: { ...s.research, queue: [hw?.id ?? ''] } }, { staff, cash: 1_000_000 });
    const thin = advise(s, ctx).find((a) => a.cause === 'research') as Advice;
    expect(thin.fix).toEqual([{ type: 'assignMany', employeeIds: ['r-net', 'r-sw'], assignment: { kind: 'research', discipline: 'hardware' } }]);
    expect(thin.severity).toBe('info');
    const designOnly = withCompany(s, {
      staff: [
        ...staff.filter((e) => e.id !== 'r-sw' && e.id !== 'r-net'),
        makeEmployee({ id: 'e-sw', role: 'engineer', specialty: 'software', assignment: { kind: 'research', discipline: 'software' } }),
      ],
    });
    // The software engineer can move to hardware research; the designer cannot, so only the engineer is proposed.
    const t = advise(designOnly, ctx).find((a) => a.cause === 'research');
    for (const a of t?.fix ?? []) if (a.type === 'assignMany') expect(a.employeeIds).not.toContain('d-design');
  });

  it('starterDesign uses the advisor quality and a category that is available now', () => {
    const d = starterDesign(base(), ctx);
    expect(d?.qualityTarget).toBe(ALERTS.advisor.starterQuality);
    expect(d?.categoryId).toBe('kit_computer');
  });
});

describe('garageGoals (case 9)', () => {
  const met = (s: GameState): Record<string, boolean> => Object.fromEntries(garageGoals(s).map((g) => [g.id, g.met]));

  it('starts with nothing met; labels ≤ 8 words', () => {
    const goals = garageGoals(base());
    expect(goals.map((g) => g.id)).toEqual(['hire', 'research', 'ship', 'sell', 'break-even', 'fund']);
    for (const g of goals) expect(words(g.label), g.label).toBeLessThanOrEqual(8);
    expect(Object.values(met(base())).some(Boolean)).toBe(false);
  });

  it('each goal flips on its exact condition', () => {
    const s = base();
    const K = ALERTS.checklist;
    expect(met(withCompany(s, { staff: [...s.company.staff, makeEmployee({ id: 'x', role: 'designer' })] })).hire).toBe(false);
    expect(met(withCompany(s, { staff: [...s.company.staff, makeEmployee({ id: 'x', role: 'engineer' })] })).hire).toBe(true);
    expect(met({ ...s, research: { ...s.research, purchasedCount: 1 } }).research).toBe(true);
    expect(met({ ...s, products: [makeProduct({ id: 'p', stage: 'development' })] }).ship).toBe(false);
    expect(met({ ...s, products: [makeProduct({ id: 'p', stage: 'launch', launchedTick: 5 })] }).ship).toBe(true);
    expect(met(withCompany(s, { revenueLastWeek: K.sellWeekly - 1 })).sell).toBe(false);
    expect(met(withCompany(s, { revenueLastWeek: K.sellWeekly })).sell).toBe(true);
    const q = { endTick: 13, weeks: 13, revenue: 0, cogs: 0, opex: 0, interest: 0, netIncome: 0, surprise: null };
    expect(met({ ...s, finance: { ...s.finance, quarters: [q] } })['break-even']).toBe(false);
    expect(met({ ...s, finance: { ...s.finance, quarters: [{ ...q, revenue: 10, netIncome: -1 }] } })['break-even']).toBe(false);
    expect(met({ ...s, finance: { ...s.finance, quarters: [{ ...q, revenue: 10, netIncome: 0 }] } })['break-even']).toBe(true);
  });

  it('fund is met by a round, or by banking fundWeeks of costs while not losing money', () => {
    const s = base();
    const round = { roundId: 'angel' as const, tick: 1, raised: 1, preMoney: 1, postMoney: 2, dilution: 0.1, down: false };
    expect(met({ ...s, finance: { ...s.finance, rounds: [round] } }).fund).toBe(true);
    // Profitable with plenty of cash: met. Same cash while losing money: not met.
    const staff = [...s.company.staff, makeEmployee({ id: 'x', salary: 500 })];
    const out = moneyView(withCompany(s, { staff, revenueLastWeek: 0 })).committed.outflow;
    const rich = withCompany(s, { staff, cash: ALERTS.checklist.fundWeeks * out * 2, revenueLastWeek: out * 2 });
    expect(met(rich).fund).toBe(true);
    expect(met(withCompany(rich, { revenueLastWeek: 0 })).fund).toBe(false);
  });

  it('hidden in era 2 and outside the garage scenario', () => {
    const s = base();
    expect(garageGoals({ ...s, world: { ...s.world, era: 2 } })).toEqual([]);
    expect(garageGoals({ ...s, meta: { ...s.meta, scenarioId: 'not-the-garage' } })).toEqual([]);
  });
});
