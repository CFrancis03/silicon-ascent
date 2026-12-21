// M26 L1 / M3: company-team managers coordinate sales, marketing, support and ops; moving them has a revenue cost,
// and putting people on a product has a research cost. Both are previewed from the sim's own rules.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../data/balance';
import { createGame, makeContext, step } from './index';
import type { GameState } from './index';
import { companyTeamImpact, isCompanyCoordinator, teamTakeCost } from './staffImpact';
import { makeEmployee, makeProduct } from './test-utils';
import { coordMultOf, skillCurve } from './economy';

const B = BALANCE.economy;

/** 30 ops and 3 managers on the company team, one hardware product filling the ops channel. */
function opsCompany(): GameState {
  const g = createGame({ seed: 9, difficulty: 'normal' });
  const ops = Array.from({ length: 30 }, (_, i) => makeEmployee({ id: `ops-${String(i)}`, role: 'ops', assignment: { kind: 'company' } }));
  const mgrs = ['m1', 'm2', 'm3'].map((id) => makeEmployee({ id, role: 'manager', assignment: { kind: 'company' } }));
  const product = makeProduct({
    id: 'pc',
    name: 'PC',
    categoryId: 'kit_computer',
    stage: 'growth',
    last: { units: 0, revenue: 300_000, feeRevenue: 0, feesPaid: 0, cogs: 0, demand: 300_000, fill: 1, shareBySegment: {}, computeDemand: 0, dataGained: 0, targetSegmentId: null, targetShare: 0, featureRel: 0 },
  });
  const capOps = (BALANCE.market.founderCap + 30) * (BALANCE.market.capPerOut[0] as number);
  return {
    ...g,
    products: [product],
    company: { ...g.company, staff: [...g.company.staff, ...ops, ...mgrs], functions: { ...g.company.functions, ops: 30 } },
    market: { ...g.market, capacity: { ...g.market.capacity, ops: { cap: capOps, inHouse: capOps, contract: 0, limit: 0, fee: 0, load: 300_000, fill: 1 } } },
  };
}

describe('company team impact (M26 L1)', () => {
  it('managers on the company team are coordinators, not idle', () => {
    expect(isCompanyCoordinator({ role: 'manager', assignment: { kind: 'company' } })).toBe(true);
    expect(isCompanyCoordinator({ role: 'manager', assignment: { kind: 'research', discipline: 'hardware' } })).toBe(false);
    expect(isCompanyCoordinator({ role: 'engineer', assignment: { kind: 'company' } })).toBe(false);
  });

  it('moving the managers off cuts coordination, ops fulfillment and puts revenue at risk', () => {
    const s = opsCompany();
    const imp = companyTeamImpact(s, ['m1', 'm2', 'm3']);
    expect(imp.managers).toBe(3);
    const span = B.managerSpan * skillCurve(50, B);
    expect(imp.coordBefore).toBeCloseTo(coordMultOf(B.freeSpan + 3 * span, 30, B), 9);
    expect(imp.coordAfter).toBeCloseTo(coordMultOf(B.freeSpan, 30, B), 9);
    const ops = imp.channels.find((c) => c.channel === 'ops');
    expect(ops?.fillBefore).toBe(1);
    expect(ops?.fillAfter).toBeLessThan(0.75);
    expect(imp.revenueAtRisk).toBeCloseTo(300_000 * (1 - (ops?.fillAfter ?? 1)), 3);
    // Nobody moved: nothing at risk.
    expect(companyTeamImpact(s, []).revenueAtRisk).toBe(0);
  });

  it('a team that takes company managers reports the revenue at risk', () => {
    const t = teamTakeCost(opsCompany(), ['m1', 'm2']);
    expect(t.coordinators).toBe(2);
    expect(t.revenueAtRisk).toBeGreaterThan(0);
  });
});

describe('team take cost (M26 M3)', () => {
  it('shows the RP a team pulled off research takes away', () => {
    const g = createGame({ seed: 3, difficulty: 'normal' });
    const ctx = makeContext(g);
    let s = g;
    for (let i = 0; i < 3; i++) s = step(s, [], ctx);
    const onResearch = s.company.staff.filter((e) => e.assignment.kind === 'research');
    expect(onResearch.length).toBeGreaterThan(0);
    const t = teamTakeCost(s, onResearch.map((e) => e.id));
    expect(t.fromResearch).toBe(onResearch.length);
    expect(t.rpNow).toBeGreaterThan(0);
    expect(t.rpAfter).toBeLessThan(t.rpNow);
    expect(t.rampWeeks).toBe(B.refocusRampWeeks);
    // An empty team costs nothing.
    const none = teamTakeCost(s, []);
    expect(none.rpAfter).toBeCloseTo(none.rpNow, 9);
    expect(none.moving).toBe(0);
  });
});
