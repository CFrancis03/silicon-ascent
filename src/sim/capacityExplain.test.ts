// M26 M13 / M2 / L16: capacity advice the rules allow, the $ the cap turns away, and compute alarms only when
// something is actually throttled.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { capacityFixText, channelShortfalls, computeThrottle, computeThrottleText, contractOfferText, contractQuote, createGame } from './index';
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
    expect(capacityFixText(s)).toMatch(/^Only ops staff add in-house ops capacity: hire ops staff \(or poach them from a rival\)\. Fulfilment contracts open in era 2\. Capacity technologies help too: /);
    const full = capacityFixText({ ...s, officeFull: true, nextOffice: { name: 'Campus', cap: 400 } });
    expect(full).toMatch(/^Only ops staff add in-house ops capacity, and the office is full: move to the Campus \(room for 400\) or let someone go to make room for ops hires\./);
    expect(capacityFixText({ ...s, officeFull: true, nextOffice: null })).toMatch(/let someone in another role go/);
    for (const t of [capacityFixText(s), full]) expect(t).not.toMatch(/research or engineering/);
  });
});

describe('fulfilment contract advice (M27, midlate-game.md §3 UI)', () => {
  const C = BALANCE.market.contracts;
  /** overOps in era 2: $250k/wk in-house, $1M/wk load, so $750k/wk beyond in-house; the limit is maxMult × 250k. */
  const era2 = (contract = 0, target = contract): GameState => {
    const g = overOps();
    const ops = { ...g.market.capacity.ops, cap: 250_000 + contract, contract, limit: C.maxMult * 250_000 };
    return {
      ...g,
      world: { ...g.world, era: 2 },
      company: { ...g.company, contracts: { ...g.company.contracts, ops: { target, cap: contract } } },
      market: { ...g.market, capacity: { ...g.market.capacity, ops } },
    };
  };
  const money = (n: number): string => `$${String(Math.round(n))}`;

  it('quotes the retainer on the capacity a target settles at and ≈ the fee on the load it would carry', () => {
    const limit = C.maxMult * 250_000;
    const t = Math.min(limit, 750_000) / 2;
    const q = contractQuote(era2(), 'ops', t);
    expect(q.open).toBe(true);
    expect(q.limit).toBe(limit);
    expect(q.unmetLoad).toBe(750_000);
    expect(q.settles).toBe(t);
    expect(q.retainer).toBeCloseTo(t * C.retainer, 9);
    expect(q.fee).toBeCloseTo(t * C.fee.ops, 9);
    expect(q.cost).toBeCloseTo(q.retainer + q.fee, 9);
    // Above the limit the capacity stops at the limit; the fee only counts the load it could carry.
    const big = contractQuote(era2(), 'ops', 10 * limit);
    expect(big.settles).toBe(limit);
    expect(big.retainer).toBeCloseTo(limit * C.retainer, 9);
    expect(big.fee).toBeCloseTo(Math.min(limit, 750_000) * C.fee.ops, 9);
    // The default (the alert's suggestion) covers the gap, capped at the limit.
    expect(contractQuote(era2(), 'ops').target).toBe(Math.min(limit, 750_000));
    // Era 1: closed, limit 0.
    const early = contractQuote(overOps(), 'ops', 1000);
    expect(early.open).toBe(false);
    expect(early.limit).toBe(0);
    expect(early.cost).toBe(0);
  });

  it('the alert offers "Contract $X/wk (≈ $Y/wk cost)", says when it is ramping, and when it is at the limit', () => {
    const [s] = channelShortfalls(era2(), 1);
    if (!s) throw new Error('no shortfall');
    const q = s.contract;
    expect(capacityFixText(s, money)).toContain(`Contract ${money(q.settles)}/wk of ops capacity (≈ ${money(q.cost)}/wk cost) on the Finance screen (Fulfilment contracts).`);
    expect(capacityFixText(s, money)).not.toMatch(/research or engineering/);
    const ramping = contractQuote(era2(100_000, 750_000), 'ops');
    expect(contractOfferText(ramping, money)).toBe(' Your ops contract is still ramping up.');
    const limit = C.maxMult * 250_000;
    const atLimit = contractQuote(era2(limit, 10 * limit), 'ops');
    expect(contractOfferText(atLimit, money)).toContain(`Contracts are at their limit (${String(C.maxMult)}x your in-house ops capacity)`);
    // In-house covers the load: nothing to offer.
    const g = era2();
    const fine = contractQuote({ ...g, market: { ...g.market, capacity: { ...g.market.capacity, ops: { ...g.market.capacity.ops, load: 100_000 } } } }, 'ops');
    expect(contractOfferText(fine, money)).toBe('');
  });

  it('at the office cap the advice is the office move or a layoff, plus the contract', () => {
    const [s] = channelShortfalls(era2(), 1);
    if (!s) throw new Error('no shortfall');
    const t = capacityFixText({ ...s, officeFull: true, nextOffice: { name: 'Campus', cap: 400 } }, money);
    expect(t).toMatch(/the office is full: move to the Campus \(room for 400\) or let someone go/);
    expect(t).toContain('Contract ');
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
