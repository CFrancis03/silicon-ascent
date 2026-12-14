// moneyView (M24 F2/F1): one net/runway everywhere, a committed projection, money-trouble edges, the post-mortem.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { applyAction, cashFlow, createGame, createRng, makeContext, seedRngState, step } from './index';
import { displayNet, displayRunway, displayRunwayTone, moneyView, newMoneyTrouble, postMortem, runwayChange } from './moneyView';
import type { Candidate, GameState } from './types';
import { makeProduct, withCompany } from './test-utils';
import { botById } from '../../tools/balance/bots/registry';

const fmt = (n: number): string => `$${String(Math.round(n))}`;

describe('moneyView', () => {
  it('booked net equals cashFlow net (loans and all) along a bot game, and committed matches on quiet weeks', () => {
    const seed = 7;
    let s = createGame({ seed, difficulty: 'normal' });
    const ctx = makeContext(s);
    const bot = botById('platform')!.create();
    const rng = createRng(seedRngState(seed * 7 + 1));
    while (s.status === 'running' && s.tick < 700) {
      for (const a of bot.act(s, ctx, rng)) {
        const r = applyAction(s, a, ctx);
        if (r.error === null) s = r.state;
      }
      s = step(s, [], ctx);
      if (s.tick % 5 !== 0) continue;
      const mv = moneyView(s);
      expect(mv.booked.net).toBeCloseTo(cashFlow(s).net, 4);
      expect(mv.booked.runway === null).toBe(cashFlow(s).runwayWeeks === null);
    }
   }, 60_000); // plays a bot game: seconds of CPU, more under load

  it('includes loan interest and principal, like the Money panel', () => {
    let s = createGame({ seed: 5, difficulty: 'normal' });
    const ctx = makeContext(s);
    s = step(s, [], ctx);
    const r = applyAction(s, { type: 'takeLoan', amount: 10_000, termWeeks: 52 }, ctx);
    expect(r.error).toBeNull();
    const mv = moneyView(r.state);
    expect(mv.booked.lines.interest).toBeGreaterThan(0);
    expect(mv.booked.lines.principal).toBeGreaterThan(0);
    expect(mv.booked.net).toBeCloseTo(cashFlow(r.state).net, 6);
    expect(mv.booked.net).toBeLessThan(moneyView(s).booked.net);
  });

  it('a hire moves the committed net and runway at once; the booked figures wait for the tick', () => {
    const cand: Candidate = { id: 'c1', name: 'Grace Hopper', role: 'researcher', skill: 50, specialty: null, askSalary: 400, expiresTick: 100 };
    let s = withCompany(createGame({ seed: 3, difficulty: 'normal' }), { candidates: [cand], cash: 50_000, revenueLastWeek: 0 });
    const ctx = makeContext(s);
    s = step(s, [], ctx);
    s = withCompany(s, { candidates: [cand], cash: 50_000 });
    const before = moneyView(s);
    expect(before.decisionDelta).toBeCloseTo(0, 6);
    const hired = applyAction(s, { type: 'hire', candidateId: 'c1', salary: 400 }, ctx).state;
    const after = moneyView(hired);
    expect(after.booked.net).toBeCloseTo(before.booked.net, 6);
    expect(after.committed.net).toBeLessThan(before.committed.net - 399);
    expect(after.decisionDelta).toBeLessThan(-399);
    expect(displayNet(hired)).toBe(after.committed.net);
    const rc = runwayChange(s, hired);
    expect(rc).not.toBeNull();
    expect(rc!.after!).toBeLessThan(rc!.before!);
    // The what-if for the Hire tooltip agrees with the real hire.
    const fee = 4 * 400;
    const predicted = moneyView(s, BALANCE, { addSalary: 400, addHeads: 1, cashDelta: -fee }).committed;
    expect(predicted.net).toBeCloseTo(after.committed.net, 6);
    expect(predicted.runway).toBeCloseTo(after.committed.runway!, 6);
  });

  it('a marketing budget change shows in the committed net', () => {
    const s = createGame({ seed: 4, difficulty: 'normal' });
    const p2: GameState = { ...s, products: [makeProduct({ id: 'p', stage: 'growth', marketingBudget: 100 })] };
    const p3: GameState = { ...s, products: [makeProduct({ id: 'p', stage: 'growth', marketingBudget: 600 })] };
    expect(moneyView(p3).committed.net - moneyView(p2).committed.net).toBeCloseTo(-500, 6);
  });

  it('runway shows Profitable only when the committed pace does not lose money', () => {
    const s = withCompany(createGame({ seed: 5, difficulty: 'normal' }), { cash: 10_000, revenueLastWeek: 0 });
    expect(displayRunway(s)).not.toBeNull();
    const rich = withCompany(s, { revenueLastWeek: 1e9 });
    expect(displayRunway(rich)).toBeNull();
    expect(displayRunwayTone(rich)).toBe('ok');
    expect(displayRunwayTone(withCompany(s, { negativeCashWeeks: 1 }))).toBe('danger');
  });

  it('newMoneyTrouble fires once per crossing', () => {
    const base = withCompany(createGame({ seed: 5, difficulty: 'normal' }), { cash: 1_000_000, revenueLastWeek: 0 });
    const low = withCompany(base, { cash: 100 });
    const broke = withCompany(base, { cash: -5, negativeCashWeeks: 1 });
    expect(newMoneyTrouble(base, base)).toBeNull();
    expect(newMoneyTrouble(base, low)).toBe('lowRunway');
    expect(newMoneyTrouble(low, low)).toBeNull();
    expect(newMoneyTrouble(low, broke)).toBe('broke');
    expect(newMoneyTrouble(broke, broke)).toBeNull();
  });
});

describe('postMortem', () => {
  it('describes a cash decline with rising spending and falling revenue', () => {
    const weeks = 30;
    const cash: number[] = [];
    const revenue: number[] = [];
    let c = 20_000;
    for (let i = 0; i < weeks; i++) {
      const rev = 2600 - (i * 1100) / weeks;
      const spend = 1800 + (i * 1200) / weeks;
      c += rev - spend;
      revenue.push(rev);
      cash.push(c);
    }
    const base = createGame({ seed: 1, difficulty: 'normal' });
    const s: GameState = {
      ...base,
      history: { ...base.history, cash, revenue },
      outcome: { kind: 'defeat', reason: 'bankruptcy', tick: 100 } as never,
    };
    const pm = postMortem(s, fmt);
    expect(pm.lines.length).toBeGreaterThanOrEqual(2);
    expect(pm.lines.length).toBeLessThanOrEqual(3);
    expect(pm.lines[0]).toMatch(/^Cash ran out over \d+ weeks/);
    expect(pm.lines[1]).toMatch(/Spending rose from \$\d{4} to \$\d{4} a week; revenue fell from \$\d{4} to \$\d{4} a week/);
  });

  // M26 L13
  const profitable = (weeks: number, oneOffAt: number | null): { cash: number[]; revenue: number[] } => {
    const cash: number[] = [];
    const revenue: number[] = [];
    let c = 1e9;
    for (let i = 0; i < weeks; i++) {
      const rev = 12_000;
      const spend = 3_000 + (i === oneOffAt ? 190_000 : 0);
      c += rev - spend;
      revenue.push(rev);
      cash.push(c);
    }
    return { cash, revenue };
  };

  it('a time-out defeat of a profitable company tells how close each path got, not that costs grew (L13)', () => {
    const base = createGame({ seed: 1, difficulty: 'normal' });
    const s: GameState = { ...base, history: { ...base.history, ...profitable(30, null) }, outcome: { kind: 'defeat', reason: 'timeout', tick: 100 } as never };
    const lines = postMortem(s, fmt).lines;
    expect(lines[0]).toMatch(/^Time ran out before any victory path finished\. How close each got: /);
    for (const p of ['Market cap', 'Dominance', 'Moonshot', 'Legacy']) expect(lines[0]).toMatch(new RegExp(`${p} \\d+%`));
    expect(lines.join(' ')).not.toMatch(/Costs grew faster|Sales fell away/);
  });

  it('a one-off charge is not read as weekly spending (L13)', () => {
    const base = createGame({ seed: 1, difficulty: 'normal' });
    const s: GameState = { ...base, history: { ...base.history, ...profitable(30, 28) }, outcome: { kind: 'defeat', reason: 'timeout', tick: 100 } as never };
    const lines = postMortem(s, fmt).lines;
    expect(lines[1]).toBe('Spending held near $3000 a week; revenue held near $12000 a week.');
    expect(lines[2]).toBe('One-off charges of about $190000 (events, deals, severance) also hit in the last half-year; they are not counted as weekly spending.');
    expect(lines).toHaveLength(3);
  });

  it('says nothing without enough history', () => {
    expect(postMortem(createGame({ seed: 1, difficulty: 'normal' }), fmt).lines).toEqual([]);
  });
});
