// M30 part B (docs/specs/design-m30-b.md): D15 contract research, E2 the pay level ramps in after an era change,
// L12 the Dominance difficulty knob, L13 the era 5 and 6 tech targets. Each block fails on the M29 rules.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyAction } from './actions';
import { cashFlow } from './cashFlow';
import { makeContext } from './context';
import { contractResearchQuote, contractResearchRp, contractRpPrice } from './contractResearch';
import { createGame } from './create';
import { rampWageIndex } from './economy';
import { eraChangeNote, eraCostOutlook, eraCostRamp, runwayThroughRamp } from './eraCosts';
import { moneyView } from './moneyView';
import { victoryReach } from './retire';
import { staffSystem } from './systems/staff';
import { victoryBars, victoryMetrics } from './systems/victory';
import { eraProgressOf } from './systems/world';
import { tickOfYear } from './calendar';
import { step } from './tick';
import { makeEmployee, useNeutralNormalDifficulty, withCompany } from './test-utils';
import { DISCIPLINES } from './types';
import type { Employee, GameState, SegmentState, TickContext } from './types';
import { victoryPaths } from './victorySelectors';

useNeutralNormalDifficulty();

const E = BALANCE.economy;
const W = (era: number): number => E.wageIndex[era - 1] as number;
const money = (n: number): string => `$${String(Math.round(n))}`;

function game(seed = 3): { s: GameState; ctx: TickContext } {
  const s = createGame({ seed, difficulty: 'normal' });
  return { s, ctx: makeContext(s) };
}

/** `n` skill-50 researchers in hardware at today's market salary. */
function researchers(s: GameState, n: number): Employee[] {
  const salary = E.roleBaseSalary.researcher * s.company.wageIndex * s.company.unitSize;
  return Array.from({ length: n }, (_, i) => makeEmployee({ id: `r${String(i)}`, salary, hiredTick: -100, morale: 70 }));
}

/** A company in `era` at that era's full pay level and seat size, with `n` researchers and `cash`. */
function lab(era: number, n: number, cash = 1e9): { s: GameState; ctx: TickContext } {
  const { s: g, ctx } = game();
  const unitSize = E.unitSizeByEra[era - 1] as number;
  const at: GameState = { ...g, world: { ...g.world, era, eraStartTick: g.tick - 500 } };
  const s0 = withCompany(at, { wageIndex: W(era), unitSize, wageScale: W(era) * unitSize, cash, candidates: [] });
  return { s: withCompany(s0, { staff: [...s0.company.staff, ...researchers(s0, n)] }), ctx };
}

// --- D15 contract research -------------------------------------------------------------------------------------

describe('D15: contract research turns cash into RP with diminishing returns', () => {
  const C = BALANCE.research.contract;

  it('RP = m R (1 − exp(−S / (m R p0))): the first dollar buys at p0, then each dollar buys less, never past m R', () => {
    const R = 100;
    const p0 = 1000;
    const m = C.maxMult;
    expect(contractResearchRp(0, R, p0, m)).toBe(0);
    // Marginal price at S → 0 is p0.
    expect(contractResearchRp(1, R, p0, m)).toBeCloseTo(1 / p0, 6);
    // Half of what the labs can add costs m R p0 ln 2 (1.39 p0 a point); three quarters m R p0 ln 4 (1.85 p0 a point).
    const half = m * R * p0 * Math.LN2;
    expect(contractResearchRp(half, R, p0, m)).toBeCloseTo((m * R) / 2, 9);
    const most = m * R * p0 * Math.log(4);
    expect(contractResearchRp(most, R, p0, m)).toBeCloseTo(0.75 * m * R, 9);
    expect(most / contractResearchRp(most, R, p0, m)).toBeGreaterThan(half / contractResearchRp(half, R, p0, m));
    // However much is spent, never more than m × the in-house RP.
    expect(contractResearchRp(1e15, R, p0, m)).toBeLessThanOrEqual(m * R);
    expect(contractResearchRp(1e15, R, p0, m)).toBeCloseTo(m * R, 6);
    // No in-house research: nothing.
    expect(contractResearchRp(most, 0, p0, m)).toBe(0);
  });

  it('p0 is the premium over what a skill-50 researcher costs per RP (unit size cancels)', () => {
    const { s } = lab(4, 3);
    const p0 = contractRpPrice(s, BALANCE, DIFFICULTY.normal);
    expect(p0).toBeCloseTo((C.premium * E.roleBaseSalary.researcher * W(4)) / (E.eraProd[3] as number), 6);
  });

  it('the staff step adds it to the chosen discipline and the finance step pays it (M29: no such lever)', () => {
    const { s: s0, ctx } = lab(C.minEra, 4);
    const base = step(s0, [], ctx);
    const r = applyAction(s0, { type: 'setContractResearch', budget: 50_000, discipline: 'software' }, ctx);
    expect(r.error).toBeNull();
    const s1 = step(r.state, [], ctx);
    const c = s1.company.contractResearch;
    expect(c.spend).toBe(50_000);
    const inHouse = DISCIPLINES.reduce((a, d) => a + base.company.rpRate[d], 0);
    expect(inHouse).toBeGreaterThan(0);
    expect(c.rp).toBeCloseTo(contractResearchRp(50_000, inHouse, contractRpPrice(s1, BALANCE, ctx.diff), C.maxMult), 6);
    expect(s1.company.rpRate.software).toBeCloseTo(base.company.rpRate.software + c.rp, 6);
    expect(s1.company.rpBreakdown.software.contract).toBeCloseTo(c.rp, 9);
    expect(s1.company.rpRate.hardware).toBeCloseTo(base.company.rpRate.hardware, 9);
    // The spend is the only difference in cash this week.
    expect(base.company.cash - s1.company.cash).toBeCloseTo(50_000, 3);
    // The money views agree with what was booked.
    expect(moneyView(s1).booked.lines.contractResearch).toBe(50_000);
    expect(moneyView(s1).booked.net).toBeCloseTo(cashFlow(s1).net, 6);
    expect(cashFlow(s1).outflows.find((o) => o.id === 'contractResearch')?.perWeek).toBe(50_000);
    // The quote for the same budget reads the same RP next week.
    const q = contractResearchQuote(s1, 50_000, 'software', ctx);
    expect(q.open).toBe(true);
    expect(q.rp).toBeCloseTo(c.rp, 0);
  });

  it('buys nothing and pays nothing with no in-house research or no cash', () => {
    const { s: none, ctx } = lab(C.minEra, 0);
    const noLab = withCompany(none, { staff: none.company.staff.map((e) => ({ ...e, assignment: { kind: 'company' } as const })) });
    const a = step(applyAction(noLab, { type: 'setContractResearch', budget: 50_000, discipline: 'data' }, ctx).state, [], ctx);
    expect(a.company.contractResearch.spend).toBe(0);
    expect(a.company.contractResearch.rp).toBe(0);
    const { s: broke } = lab(C.minEra, 4, -10);
    const b = step(applyAction(broke, { type: 'setContractResearch', budget: 50_000, discipline: 'data' }, ctx).state, [], ctx);
    expect(b.company.contractResearch.spend).toBe(0);
  });

  it(`opens in era ${String(C.minEra)}: a positive budget before is rejected, 0 always accepted`, () => {
    const { s, ctx } = lab(C.minEra - 1, 2);
    expect(applyAction(s, { type: 'setContractResearch', budget: 1000, discipline: 'design' }, ctx).error).toMatch(/era/);
    expect(applyAction(s, { type: 'setContractResearch', budget: 0, discipline: 'design' }, ctx).error).toBeNull();
    expect(applyAction(s, { type: 'setContractResearch', budget: -1, discipline: 'design' }, ctx).error).not.toBeNull();
    expect(contractResearchQuote(s, 1000, 'design', ctx).open).toBe(false);
  });
});

// --- E2 the pay level ramps in ---------------------------------------------------------------------------------

describe('E2: pay, rent and overhead ramp in over wageRampWeeks after an era change', () => {
  /** Era 1 → 2 has seat size 1 → 1, so salaries move only with the pay level. */
  function enteringEra2(): { s: GameState; ctx: TickContext } {
    const { s: g, ctx } = game();
    const hired = withCompany(g, { staff: [...g.company.staff, ...researchers(g, 2)] });
    return { s: { ...hired, world: { ...hired.world, era: 2, eraStartTick: hired.tick } }, ctx };
  }

  it('the first week of era 2 moves salaries 1/52 of the way (M29: x1.6 at once)', () => {
    const { s, ctx } = enteringEra2();
    const before = s.company.staff.find((e) => e.id === 'r0')?.salary as number;
    const next = staffSystem(s, ctx);
    const step1 = (W(2) - W(1)) / E.wageRampWeeks;
    expect(next.company.wageIndex).toBeCloseTo(W(1) + step1, 12);
    const after = next.company.staff.find((e) => e.id === 'r0')?.salary as number;
    expect(after / before).toBeCloseTo(1 + step1, 9);
    expect(after / before).toBeLessThan(W(2) / W(1));
  });

  it(`reaches the era level after exactly ${String(E.wageRampWeeks)} weeks and stays there`, () => {
    const { s: s0, ctx } = enteringEra2();
    let s = s0;
    for (let k = 0; k < E.wageRampWeeks - 1; k++) s = staffSystem(s, ctx);
    expect(s.company.wageIndex).toBeLessThan(W(2));
    s = staffSystem(s, ctx);
    expect(s.company.wageIndex).toBe(W(2));
    expect(staffSystem(s, ctx).company.wageIndex).toBe(W(2));
    expect(s.company.wageScale).toBe(W(2) * s.company.unitSize);
  });

  it('a run that starts in a later era starts at its full level; the ramp keeps climbing through a second change', () => {
    const later = createGame({ seed: 4, difficulty: 'normal', scenarioId: 'web-1995' });
    expect(later.world.era).toBe(3);
    expect(later.company.wageIndex).toBe(W(3));
    // Mid-ramp into era 3 (halfway from era 1's level to era 2's), the step is era 3's.
    const mid = (W(1) + W(2)) / 2;
    expect(rampWageIndex(mid, 3, E)).toBeCloseTo(mid + (W(3) - W(2)) / E.wageRampWeeks, 12);
    // Above the target (a save from a richer era): snaps down at once.
    expect(rampWageIndex(W(4), 3, E)).toBe(W(3));
  });

  it('the era-change note and eraCostRamp describe the ramp, not a step', () => {
    const { s: g } = game();
    const prev: GameState = withCompany({ ...g, world: { ...g.world, era: 2 } }, { wageIndex: W(2), wageScale: W(2), staff: [...g.company.staff, ...researchers(g, 3)] });
    const next: GameState = { ...prev, world: { ...prev.world, era: 3 } };
    const ramp = eraCostRamp(next);
    expect(ramp.step).toBeCloseTo(W(3) / W(2), 12);
    expect(ramp.rampWeeks).toBe(E.wageRampWeeks);
    expect(ramp.ratio).toBeCloseTo((W(3) * (E.unitSizeByEra[2] as number)) / W(2), 12);
    const note = eraChangeNote(prev, next, money);
    expect(note).toMatch(/^Era 3 costs: pay, rent and overhead rise x3 in all over about a year: the pay level x1\.5 over 52 weeks, and each staff seat/);
    expect(note).not.toMatch(/at once/);
    expect(eraChangeNote(prev, prev, money)).toBeNull();
  });

  it('the runway after the next era phases the extra cost in over the ramp (longer than the M29 step)', () => {
    // 100 cash, deficit 1/wk, +1/wk extra over 10 weeks: 10 weeks cost 10 + 5 = 15, then 2/wk: 10 + 85 / 2.
    expect(runwayThroughRamp(100, 1, 1, 10)).toBeCloseTo(52.5, 9);
    // Runs out during the ramp: 0.05 t² + 1 t = 10 → t = 7.32.
    expect(runwayThroughRamp(10, 1, 1, 10)).toBeCloseTo((-1 + Math.sqrt(1 + 4 * 0.05 * 10)) / (2 * 0.05), 9);
    expect(runwayThroughRamp(100, -3, 1, 10)).toBeNull();
    expect(runwayThroughRamp(100, 1, 1, 0)).toBe(50);
    const { s: g } = game();
    const losing: GameState = withCompany({ ...g, world: { ...g.world, era: 2 }, tick: 0 }, {
      wageIndex: W(2), wageScale: W(2), cash: 1_100_000, revenueLastWeek: 0, cogsLastWeek: 0, staff: [...g.company.staff, ...researchers(g, 3)],
    });
    const o = eraCostOutlook(losing);
    expect(o?.runwayAfter).not.toBeNull();
    const mv = moneyView(losing).committed;
    const cashThen = losing.company.cash + mv.net * (o?.weeksToEarliest ?? 0);
    const stepProjection = (o?.weeksToEarliest ?? 0) + cashThen / (-mv.net + (o?.extraPerWeek ?? 0));
    expect(o?.runwayAfter as number).toBeGreaterThan(stepProjection);
    expect(o?.runwayAfter as number).toBeLessThan(o?.runwayNow as number);
  });
});

// --- L12 Dominance difficulty knob ----------------------------------------------------------------------------

describe('L12: dominanceBarMult scales the Dominance share bar', () => {
  const D = BALANCE.victory.dominance;

  /** Era 5, six big segments where the player holds `share` (the first five) and a rival the rest. */
  function shares(share: number): { s: GameState; ctx: TickContext } {
    const { s: g, ctx } = game();
    const seg0 = Object.values(g.market.segments)[0] as SegmentState;
    const segments: Record<string, SegmentState> = {};
    const segmentShares: Record<string, Record<string, number>> = {};
    for (let i = 0; i < 6; i++) {
      segments[`big${String(i)}`] = { ...seg0, size: 1e9 };
      segmentShares[`big${String(i)}`] = { player: i < 5 ? share : 0.1, r1: 0.1 };
    }
    return { s: { ...g, world: { ...g.world, era: D.minEra }, market: { ...g.market, segments, segmentShares } }, ctx };
  }

  it('is a modest multiplier on every difficulty (the balance pass tunes it; M30 round 1: Hard 1.04)', () => {
    // M39 B/C (m39/bc): Hard 1.16 → 1.24 (served users lift every bot's segment shares), so the cap is 1.3 (share bar ≤ 0.65).
    for (const d of ['story', 'normal', 'hard', 'brutal'] as const) {
      expect(DIFFICULTY[d].dominanceBarMult).toBeGreaterThan(0.8);
      expect(DIFFICULTY[d].dominanceBarMult).toBeLessThan(1.3);
    }
  });

  it('a value other than 1 moves the bar: 55% in five segments dominates at 1.0 but not at 1.2 (bar 60%)', () => {
    const { s, ctx } = shares(0.55);
    const at1 = victoryMetrics(s, ctx);
    expect(at1.dominated).toHaveLength(5);
    expect(at1.dominanceHeld).toBe(true);
    const hard: TickContext = { ...ctx, diff: { ...ctx.diff, dominanceBarMult: 1.2 } };
    expect(victoryBars(s, BALANCE, hard.diff).dominanceShare).toBeCloseTo(0.6, 12);
    const at12 = victoryMetrics(s, hard);
    expect(at12.dominated).toHaveLength(0);
    expect(at12.dominanceHeld).toBe(false);
    expect(at12.dominanceMetric).toBeCloseTo(0.55 / 0.6, 12);
    // Retire reach and the Victory panel name the same bar.
    expect(victoryReach(s, hard).paths.dominance.why).toMatch(/0 of 5 segments at 60%\+/);
    const view = victoryPaths(s, hard).find((p) => p.path === 'dominance');
    expect(view?.blocker).toMatch(/0 of 5 segments at 60(\.0)?%\+/);
    expect(view?.dominanceShare).toBeCloseTo(0.6, 12);
    // A softer bar (0.9 → 45%) counts 44% as short and 46% as held.
    const easy: TickContext = { ...ctx, diff: { ...ctx.diff, dominanceBarMult: 0.9 } };
    expect(victoryMetrics(shares(0.46).s, easy).dominated).toHaveLength(5);
    expect(victoryMetrics(shares(0.44).s, easy).dominated).toHaveLength(0);
  });

  it('the bar is capped at 100%', () => {
    const { s } = shares(0.5);
    expect(victoryBars(s, BALANCE, { dominanceBarMult: 5 }).dominanceShare).toBe(1);
    expect(victoryBars(s, BALANCE).dominanceShare).toBe(D.share);
  });
});

// --- L13 era 5 and 6 tech targets ------------------------------------------------------------------------------

describe('L13: eras 5 and 6 arrive before their window caps when the field researches', () => {
  const Wd = BALANCE.world;

  /** World in `era` since `startYear`, with `found` counting nodes of that era discovered (none of the next). */
  function worldAt(era: number, startYear: number, found: number, year: number): ReturnType<typeof eraProgressOf> {
    const { s } = game();
    const discoveredByEra = [0, 0, 0, 0, 0, 0];
    discoveredByEra[era - 1] = found;
    const world = { ...s.world, era, eraStartTick: tickOfYear(startYear, BALANCE.time.epoch), eraProgress: 0, discoveredByEra };
    return eraProgressOf(world, tickOfYear(year, BALANCE.time.epoch), gameData, BALANCE);
  }

  it('14 era-5 nodes found by 2025 start era 6 (M29 needed 19 and era 6 waited for its 2028 cap)', () => {
    expect(worldAt(5, 2017, 14, 2025).transition).toBe(true);
    expect(worldAt(5, 2017, 13, 2025).transition).toBe(false);
    expect(worldAt(5, 2017, 14, 2021).transition).toBe(false); // the window opens in 2022
    expect(tickOfYear(2025, BALANCE.time.epoch)).toBeLessThan(tickOfYear((Wd.eraWindow[4] as [number, number])[1], BALANCE.time.epoch));
  });

  it('era 5 keeps its M29 target (contract research brings it forward): 19 era-4 nodes, not 18', () => {
    expect(worldAt(4, 2005, 19, 2015).transition).toBe(true);
    expect(worldAt(4, 2005, 18, 2015).transition).toBe(false);
  });
});
