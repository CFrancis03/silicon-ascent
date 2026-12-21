// M31 bankruptcy post-mortem (docs/specs/first-hour-m31.md §3, §11 cases 7, 8, 10).
import { describe, expect, it } from 'vitest';
import { ALERTS } from '../data/balance';
import { applyAction } from './actions';
import { makeContext } from './context';
import { createGame } from './create';
import { formatMoney } from './format';
import { bankruptcyCauses } from './postMortem';
import type { DeathCause } from './postMortem';
import { createRng, seedRngState } from './rng';
import { makeEmployee, makeProduct, withCompany } from './test-utils';
import { step } from './tick';
import type { Difficulty, Employee, GameState } from './types';
import { botById } from '../../tools/balance/bots/registry';

const words = (s: string): number => s.trim().split(/\s+/).length;
const WINDOW_WEEKS = 260;

/**
 * Death at week 400 with steady revenue of $10k/wk: payroll is $6k/wk (hired at week 50) until week 300, when $6k/wk
 * more is hired, so payroll runs above revenue from 300 on. Cash falls by the weekly loss.
 */
function constructed(): GameState {
  let s = createGame({ seed: 4, difficulty: 'normal' });
  const founder = s.company.staff.find((e) => e.isFounder) as Employee;
  const staff: Employee[] = [founder];
  for (let i = 0; i < 10; i++) staff.push(makeEmployee({ id: `a${String(i)}`, salary: 600, hiredTick: 50 }));
  for (let i = 0; i < 10; i++) staff.push(makeEmployee({ id: `b${String(i)}`, salary: 600, hiredTick: 300 }));
  const death = 400;
  const rev: number[] = [];
  const cash: number[] = [];
  let c = 2_000_000;
  for (let t = death - WINDOW_WEEKS + 1; t <= death; t++) {
    const payroll = t >= 300 ? 12_000 : 6_000;
    rev.push(10_000);
    c += 10_000 - payroll - 1_000;
    cash.push(c);
  }
  s = {
    ...s,
    tick: death,
    status: 'lost',
    outcome: { kind: 'defeat', reason: 'bankruptcy', tick: death },
    products: [makeProduct({ id: 'p1', categoryId: 'kit_computer', stage: 'maturity', launchedTick: 10 })],
    history: { ...s.history, cash, revenue: rev },
  };
  return withCompany(s, { staff, cash: c });
}

describe('bankruptcyCauses', () => {
  it('case 7: payroll above revenue from week 300, death at 400 → payroll first, starting 300 ± 4', () => {
    const pm = bankruptcyCauses(constructed(), formatMoney);
    const top = pm.causes[0] as DeathCause;
    expect(top.cause).toBe('payroll');
    expect(Math.abs(top.startTick - 300)).toBeLessThanOrEqual(4);
    expect(top.clipped).toBe(false);
    expect(top.cost).toBeCloseTo(2_000 * 101, -2);
    expect(top.screen).toBe('people');
    expect(pm.headline).toMatch(/^Cash ran out over \d+ weeks?: from /);
  });

  it('drops causes under minShare of the total and ranks by cost', () => {
    const pm = bankruptcyCauses(constructed(), formatMoney, { ...ALERTS.postMortem, minShare: 0, maxCauses: 8 });
    for (let i = 1; i < pm.causes.length; i++) expect((pm.causes[i] as DeathCause).cost).toBeLessThanOrEqual((pm.causes[i - 1] as DeathCause).cost);
    const total = pm.causes.reduce((t, c) => t + c.cost, 0);
    const kept = bankruptcyCauses(constructed(), formatMoney).causes;
    for (const c of kept) expect(c.cost).toBeGreaterThanOrEqual(ALERTS.postMortem.minShare * total - 1e-6);
  });

  it('a first product after noProductWeeks is a cause from that week, costed up to the launch', () => {
    const s = constructed();
    const late = { ...s, products: [makeProduct({ id: 'p1', categoryId: 'kit_computer', stage: 'maturity', launchedTick: 250 })] };
    const np = bankruptcyCauses(late, formatMoney, { ...ALERTS.postMortem, minShare: 0, maxCauses: 8 }).causes.find((c) => c.cause === 'no-product');
    expect(np?.startTick).toBe(Math.max(late.meta.startTick + ALERTS.advisor.noProductWeeks, late.tick - WINDOW_WEEKS + 1));
    expect(np?.clipped).toBe(true);
  });

  it('case 10: pure (state deep-equal, rng unchanged)', () => {
    const s = constructed();
    const before = JSON.stringify(s);
    bankruptcyCauses(s, formatMoney);
    expect(JSON.stringify(s)).toBe(before);
  });
});

/** Plays the naive bot to the end (≤ maxTicks), recording each week's committed non-founder payroll (test-only trace). */
function naiveRun(seed: number, difficulty: Difficulty, maxTicks = 1000): { state: GameState; payroll: Map<number, number> } {
  let s = createGame({ seed, difficulty });
  const ctx = makeContext(s);
  const bot = botById('naive')!.create();
  const rng = createRng(seedRngState(seed));
  const payroll = new Map<number, number>();
  while (s.status === 'running' && s.tick < maxTicks) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
    }
    s = step(s, [], ctx);
    let p = 0;
    for (const e of s.company.staff) if (!e.isFounder) p += e.salary;
    payroll.set(s.tick, p);
  }
  return { state: s, payroll };
}

/** The true over-hire week from the trace (same rule as the cause) and that stretch's cost, or null. */
function truePayrollStart(s: GameState, payroll: Map<number, number>): { start: number; cost: number } | null {
  const rev = s.history.revenue;
  const n = rev.length;
  const p = (i: number): number => payroll.get(s.tick - (n - 1 - i)) ?? 0;
  const over = (i: number): boolean => p(i) > ALERTS.postMortem.payrollMult * (rev[i] ?? 0);
  let last = n - 1;
  while (last >= 0 && !over(last)) last -= 1;
  if (last < 0) return null;
  let first = last;
  while (first > 0 && over(first - 1)) first -= 1;
  let cost = 0;
  for (let i = first; i < n; i++) cost += Math.max(0, p(i) - ALERTS.postMortem.payrollMult * (rev[i] ?? 0));
  return { start: s.tick - (n - 1 - first), cost };
}

function checkPayrollStart(s: GameState, payroll: Map<number, number>): void {
  const all = bankruptcyCauses(s, formatMoney, { ...ALERTS.postMortem, minShare: 0, maxCauses: 8 }).causes;
  const total = all.reduce((t, c) => t + c.cost, 0);
  const truth = truePayrollStart(s, payroll);
  const shown = bankruptcyCauses(s, formatMoney).causes.find((c) => c.cause === 'payroll');
  if (truth && truth.cost >= ALERTS.postMortem.minShare * total) {
    expect(shown, 'payroll is a material cause').toBeDefined();
    expect(Math.abs((shown as DeathCause).startTick - truth.start)).toBeLessThanOrEqual(13);
  } else if (shown) {
    expect(truth).not.toBeNull();
    expect(Math.abs(shown.startTick - (truth as { start: number }).start)).toBeLessThanOrEqual(13);
  }
}

describe('bankruptcyCauses on naive-bot fixtures (case 8)', () => {
  it('Normal, 5 bankrupt seeds: 3 causes in the window, costs within the money spent, ≤ 24 words, payroll start within 13 weeks', () => {
    // Rules rev 19 (playtest M38: the opening pool's engineer moved the naive runs): from seed 2, as seed 1's naive run now
    // goes bankrupt in its first year on payroll and a one-off (2 causes). Seeds 4, 5, 7, 9 and 13 are the fixtures.
    // Rules rev 21 (M39 E/F: full banks run their own research lane, so the naive bot survives more Normal runs): of seeds
    // 1–40 the bankrupt ones are 1, 11, 12, 14, 15, 17, 18, 19, ...; 15 and 19 end on 2 causes, so the fixtures are listed.
    // Rules rev 29 (M39 D: fast followers and per-archetype rival ceilings moved the runs): of seeds 1–30 the bankrupt ones
    // are 6, 9, 13, 14, 15, 16, 18, 19, 22, 25, 26, 28, 30 (30 ends on 2 causes); the first five are the fixtures.
    // Rules rev 30 (M39 B/C): 13 and 14 → 16 and 20 (13 and 14 now survive to week 1000).
    for (const seed of [6, 9, 15, 16, 20]) {
      const { state: s, payroll } = naiveRun(seed, 'normal');
      expect(s.outcome?.kind === 'defeat' && s.outcome.reason === 'bankruptcy', `seed ${String(seed)} bankrupt`).toBe(true);
      const pm = bankruptcyCauses(s, formatMoney);
      expect(pm.causes).toHaveLength(3);
      const n = Math.min(s.history.cash.length, s.history.revenue.length);
      const first = s.tick - (n - 1);
      let spent = 0;
      for (let i = 1; i < n; i++) {
        const inflow = s.finance.rounds.filter((r) => r.tick === first + i).reduce((t, r) => t + r.raised, 0) + s.finance.loans.filter((l) => l.takenTick === first + i).reduce((t, l) => t + l.original, 0);
        spent += Math.max(0, (s.history.revenue[i] ?? 0) - ((s.history.cash[i] ?? 0) - (s.history.cash[i - 1] ?? 0)) + inflow);
      }
      expect(pm.causes.reduce((t, c) => t + c.cost, 0)).toBeLessThanOrEqual(spent);
      for (const c of pm.causes) {
        expect(c.startTick).toBeGreaterThanOrEqual(first);
        expect(c.startTick).toBeLessThanOrEqual(s.tick);
        expect(words(c.text), c.text).toBeLessThanOrEqual(24);
      }
      checkPayrollStart(s, payroll);
    }
  }, 120_000);

  it('Hard, where over-hiring is a material cause: the payroll start is within 13 weeks of the trace', () => {
    // Rules rev 19 (playtest M38): seeds 4, 13 → 13, 14 (seed 4's naive run now fails on the office and era costs instead).
    // Rules rev 29 (M39 D): 14 → 55 (14 now dies at week 142 of one-off charges and loses most of its staff before the end, whom
    // the payroll estimate does not count; of seeds 1–70 only 13, 55, 56 and 60 show payroll).
    for (const seed of [13, 55]) {
      const { state: s, payroll } = naiveRun(seed, 'hard');
      expect(s.outcome?.kind === 'defeat' && s.outcome.reason === 'bankruptcy').toBe(true);
      const shown = bankruptcyCauses(s, formatMoney).causes.find((c) => c.cause === 'payroll');
      expect(shown).toBeDefined();
      checkPayrollStart(s, payroll);
    }
  }, 60_000);
});
