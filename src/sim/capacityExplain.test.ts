// M26 M13 / M2 / L16: capacity advice the rules allow, the $ the cap turns away, and compute alarms only when
// something is actually throttled.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { capacityFixText, channelShortfalls, computeThrottle, computeThrottleText, createGame } from './index';
import type { GameState } from './index';
import { makeProduct } from './test-utils';

function overOps(): GameState {
  const g = createGame({ seed: 6, difficulty: 'normal' });
  const pc = makeProduct({ id: 'pc', name: 'PC', categoryId: 'kit_computer', stage: 'growth' });
  return {
    ...g,
    products: [{ ...pc, last: { ...pc.last, demand: 1_000_000, fill: 0.25 } }],
    market: { ...g.market, capacity: { ...g.market.capacity, ops: { cap: 250_000, inHouse: 250_000, contract: 0, limit: 0, fee: 0, load: 1_000_000, fill: 0.25 } } },
  };
}

describe('capacity shortfalls (M26 M13)', () => {
  it('reports utilization, the demand turned away and the techs that raise capacity', () => {
    const [s] = channelShortfalls(overOps(), 1);
    expect(s?.channel).toBe('ops');
    expect(s?.utilization).toBeCloseTo(4, 9);
    expect(s?.lostDemand).toBeCloseTo(750_000, 6);
    expect(s?.role).toBe('ops');
    const capTech = gameData.techTree.filter((n) => n.effects.some((e) => e.kind === 'modifier' && e.key === 'opsCapacity'));
    expect(capTech.length).toBeGreaterThan(0);
    expect(s?.techs.length).toBeGreaterThan(0);
    for (const t of s?.techs ?? []) expect(capTech.map((n) => n.name)).toContain(t);
    expect(channelShortfalls(overOps(), 5)).toEqual([]);
  });

  it('never advises moving research or engineering staff (only the channel role adds capacity)', () => {
    const [s] = channelShortfalls(overOps(), 1);
    if (!s) throw new Error('no shortfall');
    expect(capacityFixText(s)).toMatch(/^Only ops staff add ops capacity: hire ops staff \(or poach them from a rival\)\. Capacity technologies help too: /);
    const full = capacityFixText({ ...s, officeFull: true, nextOffice: { name: 'Campus', cap: 400 } });
    expect(full).toMatch(/^Only ops staff add ops capacity, and the office is full: move to the Campus \(room for 400\) or let someone go to make room for ops hires\./);
    expect(capacityFixText({ ...s, officeFull: true, nextOffice: null })).toMatch(/let someone in another role go/);
    for (const t of [capacityFixText(s), full]) expect(t).not.toMatch(/research or engineering/);
  });
});

describe('compute throttle (M26 L16)', () => {
  const short = (g: GameState): GameState => ({ ...g, company: { ...g.company, compute: { ...g.company.compute, demand: 100, shortfall: 100 } } });

  it('a shortfall with no hosted service and before the compute era throttles nothing: no alarm', () => {
    const g = short(createGame({ seed: 6, difficulty: 'normal' }));
    const t = computeThrottle({ ...g, world: { ...g.world, era: 4 }, products: [makeProduct({ id: 'game', categoryId: 'kit_computer', stage: 'growth' })] });
    expect(t.shortfall).toBe(1);
    expect(t.throttled).toEqual([]);
    expect(t.researchThrottled).toBe(false);
    expect(computeThrottleText(t)).toBeNull();
  });

  it('names the hosted services it throttles, and from the compute era the research it slows', () => {
    const cloudCat = gameData.categories.find((c) => c.computePerKUser > 0 && c.businessModels.includes('subscription'));
    expect(cloudCat).toBeDefined();
    const g = short(createGame({ seed: 6, difficulty: 'normal' }));
    const svc = makeProduct({ id: 'svc', name: 'cloud 1', categoryId: cloudCat?.id ?? '', businessModel: 'subscription', stage: 'growth' });
    const t = computeThrottle({ ...g, products: [svc] });
    expect(t.throttled).toEqual(['cloud 1']);
    expect(computeThrottleText(t)).toMatch(/^Compute is 100% short, throttling cloud 1 \(sales capped\)\. Compute cannot be bought yet/);
    const late = computeThrottle({ ...g, world: { ...g.world, era: 6 } });
    expect(late.researchThrottled).toBe(true);
    expect(computeThrottleText(late)).toMatch(/throttling data research and moonshots/);
  });
});
