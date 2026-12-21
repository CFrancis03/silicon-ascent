// M31 novice bot (docs/specs/first-hour-m31.md §5, §11 case 11).
import { describe, expect, it } from 'vitest';
import { advise, applyAction, createGame, createRng, makeContext, moneyView, seedRngState, step } from '../../../src/sim';
import type { Action, Candidate, Employee, GameState } from '../../../src/sim';
import { makeEmployee, makeProduct, withCompany } from '../../../src/sim/test-utils';
import { digest } from '../seeds';
import { createNaiveBot } from './naive';
import { createNoviceBot } from './novice';
import { botById, resolveBots } from './registry';
import type { Bot } from './types';

/** Digest of every action list the bot returns over a game (to `ticks`), applied as the harness does. */
function actionDigest(make: () => Bot, seed: number, ticks: number): string {
  let s = createGame({ seed, difficulty: 'normal' });
  const ctx = makeContext(s);
  const bot = make();
  const rng = createRng(seedRngState(seed));
  const log: Action[][] = [];
  while (s.status === 'running' && s.tick < ticks) {
    const acts = bot.act(s, ctx, rng);
    log.push(acts);
    for (const a of acts) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
    }
    s = step(s, [], ctx);
  }
  return `${digest(JSON.stringify(log))}@${String(s.tick)}`;
}

/** Payroll at 3× revenue with a live product and 14 weeks of runway, and a cheap engineer to hire. */
function payrollState(): GameState {
  let s = createGame({ seed: 11, difficulty: 'normal' });
  s = { ...s, tick: 60 };
  const staff: Employee[] = [s.company.staff.find((e) => e.isFounder) as Employee];
  for (let i = 0; i < 12; i++) staff.push(makeEmployee({ id: `e${String(i).padStart(2, '0')}`, role: 'engineer', salary: 400, assignment: { kind: 'product', productId: 'p1' } }));
  const revenue = 1_600;
  const product = makeProduct({ id: 'p1', categoryId: 'kit_computer', stage: 'growth', launchedTick: 40, last: { ...makeProduct({ id: 'x' }).last, revenue } });
  const cand: Candidate = { id: 'cand-x', name: 'Cand X', role: 'engineer', skill: 50, specialty: 'hardware', askSalary: 300, expiresTick: 70 };
  s = { ...s, products: [product], history: { ...s.history, revenue: Array.from({ length: 8 }, () => revenue) } };
  s = withCompany(s, { staff, officeTier: 1, revenueLastWeek: revenue, cogsLastWeek: 0, candidates: [cand] });
  return withCompany(s, { cash: 14 * -moneyView(s).committed.net });
}

describe('novice bot', () => {
  it('the naive bot without `skip` is unchanged (action fingerprint from before M31), and an empty skip changes nothing', () => {
    // Re-recorded for SIM_RULES_REV 19 (playtest M38: the opening pool now always has an engineer, so the bot hires one
    // in week 0). Was '9eed2c15d4a99d43@362'.
    // Re-recorded for SIM_RULES_REV 21 (M39 E/F: a full bank runs its own research lane, so seed 1's naive run lasts
    // longer and acts more in its first 400 weeks). Was 'a5c41b938ad54c6d@174'.
    // Re-recorded for SIM_RULES_REV 29 (M39 D: fast followers and per-archetype rival ceilings change the market the
    // naive run sells into). Was 'aaec41d77739ae64@366'.
    // Re-recorded for SIM_RULES_REV 30 (M39 B/C: with products.stage and market.frontier off the old value returns). Was 'c5a8a1e0003f8dea@400'.
    expect(actionDigest(() => createNaiveBot(), 1, 400)).toBe('f5d4b7c1e6a679ca@368');
    expect(actionDigest(() => createNaiveBot({ skip: () => false }), 1, 400)).toBe('f5d4b7c1e6a679ca@368');
  }, 60_000);

  it('is deterministic per seed', () => {
    const a = actionDigest(() => createNoviceBot(), 3, 300);
    expect(actionDigest(() => createNoviceBot(), 3, 300)).toBe(a);
  }, 60_000);

  it('holds drop the naive hire while payroll shows, and the top fix is applied', () => {
    const s = payrollState();
    const ctx = makeContext(s);
    const items = advise(s, ctx);
    expect(items[0]?.cause).toBe('payroll');
    const naive = createNaiveBot().act(s, ctx, createRng(seedRngState(1)));
    expect(naive.some((a) => a.type === 'hire')).toBe(true);
    const novice = createNoviceBot().act(s, ctx, createRng(seedRngState(1)));
    expect(novice.some((a) => a.type === 'hire')).toBe(false);
    expect(novice.filter((a) => a.type === 'fire')).toEqual(items[0]?.fix);
  });

  it('is registered as a baseline (`--bots novice`)', () => {
    expect(botById('novice')?.kind).toBe('baseline');
    expect(resolveBots(['novice']).map((b) => b.id)).toEqual(['novice']);
    expect(resolveBots(['baselines']).map((b) => b.id)).toEqual(['random', 'naive', 'novice']);
  });
});
