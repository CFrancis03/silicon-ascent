// M29 part A (docs/specs/held-fixes.md "M29 rules fixes"): sim rules bugs from the full-game play-test
// (reports/playtest-m29.md): D1 compute handoff, L1 Retire reach, L4/L5 event cost floor, D5/E14 burn-priced events,
// E1/E6 research slots and the researcher default.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { makeContext } from './context';
import { createGame } from './create';
import { computeHandoffQuote, researchFocus } from './economy';
import { applyEventEffect, cashBaseAmount, choiceCashHint, eventBurn, eventById, NO_PARAMS } from './events';
import { choicePreview } from './eventExplain';
import { fmtMoney } from './figures';
import { victoryReach } from './retire';
import { researchQueueWhy } from './researchExplain';
import { eraScale } from './scale';
import { researchSystem } from './systems/research';
import { MARKET_DATA, liveProduct, makeProduct, marketGame, productById, runTicks, useNeutralNormalDifficulty, withCompany } from './test-utils';
import type { Balance, EventDef, EventParams, GameData, GameState, TechNode, TickContext } from './types';

useNeutralNormalDifficulty();

const E = BALANCE.economy;
const END = BALANCE.time.endTick;

// --- D1 compute handoff ----------------------------------------------------------------------------------------

const svc = () =>
  liveProduct({ id: 'svc', name: 'Svc', categoryId: 'svc', componentIds: ['core1'], price: 20, businessModel: 'subscription', targetSegmentId: 'home' });

const cloud: TechNode = {
  id: 'cloud', name: 'Cloud', discipline: 'networking', era: 1, type: 'tech', baseCost: 1, prereqs: { all: [], any: [], era: 1 },
  doctrineGroup: null, effects: [{ kind: 'unlockFeature', feature: 'rentCompute' }], moonshot: null, starting: false, flavor: '',
};
const CLOUD_DATA: GameData = { ...MARKET_DATA, techTree: [cloud] };

function era4(s: GameState): GameState {
  return { ...s, world: { ...s.world, era: 4 }, research: { ...s.research, unlocked: { ...s.research.unlocked, features: [] } } };
}

const steps = (s: GameState, n: number, b: Balance): GameState => runTicks(s, n, makeContext(s, CLOUD_DATA, b));

/** A hosted service in era 4 starved (or not) by founder capacity, two weeks in, cloud fully paid for. */
function starved(founderCap: number): { s: GameState; b: Balance } {
  // M39 C: support starvation needs the support gate (service.enabled false).
  const b: Balance = { ...BALANCE, market: { ...BALANCE.market, founderCap, service: { ...BALANCE.market.service, enabled: false } } };
  let s = withCompany(era4(marketGame(CLOUD_DATA, [svc()])), { functions: { ops: 0, sales: 0, support: 0, marketing: 0 } });
  s = steps(s, 2, b);
  s = { ...s, research: { ...s.research, queue: ['cloud'], progress: { cloud: 1e9 } } };
  return { s, b };
}

describe('M29 D1: the compute handoff does not raise the weekly bill', () => {
  it('a capacity-starved company keeps its bill (it doubled under M28) and its served users keep their compute', () => {
    const { s, b } = starved(0.1);
    const c = s.company.compute;
    const fill = productById(s, 'svc').last.fill;
    expect(fill).toBeCloseTo(0.21, 1); // the play-test's S5 platform ran at 0.21
    const bundledBill = c.bundled * 1_200 * E.computeBundledMult; // era-4 rent price
    expect(s.company.burn.compute).toBeGreaterThan(0);
    // The unlock tick: rented = what the bundle's money buys (1.5 × served), not every desired user.
    const q = computeHandoffQuote(s, E);
    expect(q?.weeklyCost).toBeLessThanOrEqual((q?.bundledCost ?? 0) + 1_200);
    const r = researchSystem(s, makeContext(s, CLOUD_DATA, b));
    expect(r.research.owned.cloud).toBe(s.tick);
    expect(r.company.compute.rented).toBe(q?.rented);
    expect(computeHandoffQuote(r, E)).toBeNull();
    expect(r.company.compute.rented).toBe(Math.ceil(c.bundled * E.computeBundledMult));
    expect(r.company.compute.rented).toBeLessThan(c.demand);
    expect(r.company.compute.bundled).toBe(0);
    // Through the pipeline: the first rented week's bill is no higher than the last bundled week's (+1 CU of rounding).
    const unlock = steps(s, 1, b);
    const after = steps(unlock, 1, b);
    expect(after.company.burn.compute).toBeLessThanOrEqual(bundledBill + 1_200);
    expect(after.company.burn.compute).toBeLessThan(1.05 * bundledBill);
    // Users that were served keep being served: the compute cap (rented / demand) sits above the starved fill.
    expect(productById(after, 'svc').last.fill).toBeGreaterThan(0.95 * productById(unlock, 'svc').last.fill);
  });

  it('a well-served company (fill ≥ 1/1.5) still gets its full desired demand, and the bill falls', () => {
    const { s, b } = starved(1e9);
    const c = s.company.compute;
    expect(productById(s, 'svc').last.fill).toBeCloseTo(1, 6);
    const r = researchSystem(s, makeContext(s, CLOUD_DATA, b));
    expect(r.company.compute.rented).toBe(Math.ceil(Math.max(c.demand, c.bundled)));
    const after = steps(steps(s, 1, b), 1, b);
    expect(after.company.compute.shortfall).toBe(0);
    expect(after.company.burn.compute).toBeLessThan(s.company.burn.compute);
  });

  it('nothing served (bundled 0) still rents computeHandoffMinFrac of demand, so sales can restart', () => {
    const { s, b } = starved(0.1);
    const zero = { ...s, company: { ...s.company, compute: { ...s.company.compute, bundled: 0 } } };
    const r = researchSystem(zero, makeContext(zero, CLOUD_DATA, b));
    expect(r.company.compute.rented).toBe(Math.ceil(s.company.compute.demand * E.computeHandoffMinFrac));
    expect(r.company.compute.rented).toBeGreaterThan(0);
  });
});

// --- L1 Retire reach -------------------------------------------------------------------------------------------

/** A late era-6 company `weeksLeft` before the end, no holds and no research (a hopeless timeout run). */
function late(weeksLeft: number, over: (s: GameState) => GameState = (s) => s): { s: GameState; ctx: TickContext } {
  const s0 = createGame({ seed: 8, difficulty: 'hard' }, gameData, BALANCE);
  const s = over({
    ...s0,
    tick: END - weeksLeft,
    world: { ...s0.world, era: 6 },
    company: { ...s0.company, rpRate: { hardware: 0, software: 0, networking: 0, data: 0, design: 0 } },
  });
  return { s, ctx: makeContext(s, gameData, BALANCE) };
}

/** Sets the player's share in the `n` largest segments to `share`. */
function withShares(s: GameState, n: number, share: number): GameState {
  const ids = Object.keys(s.market.segments).sort((a, b) => (s.market.segments[b]?.size ?? 0) - (s.market.segments[a]?.size ?? 0));
  const segmentShares = { ...s.market.segmentShares };
  for (const id of ids.slice(0, n)) segmentShares[id] = { ...segmentShares[id], player: share };
  return { ...s, market: { ...s.market, segmentShares } };
}

describe('M29 L1: Retire reach counts the segments and share still to win', () => {
  const V = BALANCE.victory;
  // The runs below are on Hard: its Dominance bar is share × dominanceBarMult (M30 L12).
  const bar = Math.min(1, V.dominance.share * DIFFICULTY.hard.dominanceBarMult);
  // M35: the climb is to where the hold clock stops draining ((1 − band) × bar), then the hold at the fastest clock.
  const climb0 = Math.ceil(((1 - V.dominance.band) * bar) / (V.retire.shareGainPerYear / BALANCE.time.weeksPerYear));
  const fastHold = Math.ceil(V.dominance.holdWeeks / V.dominance.maxRate);

  it('at 0 of 5 segments Dominance is closed while the hold alone would fit (M28 counted it open)', () => {
    // M29 used 115 weeks left; M35's fastest clock halves the hold, so the time left is just short of climb + hold.
    const { s, ctx } = late(fastHold + climb0 - 1);
    expect(climb0).toBeGreaterThan(1); // so the hold alone (fastHold weeks) fits in the time left
    const reach = victoryReach(s, ctx);
    expect(reach.paths.dominance.open).toBe(false);
    expect(reach.paths.dominance.why).toMatch(new RegExp(`^Dominance: 0 of 5 segments at ${String(Math.round(bar * 100))}%\\+; about \\d+ weeks to get the weakest of the top 5 to`));
    expect(reach.paths.legacy.open).toBe(false);
    expect(reach.anyOpen).toBe(false);
  });

  it('a hopeless run opens Retire about a share climb earlier than the bare hold', () => {
    const { s, ctx } = late(fastHold + climb0 - 1);
    expect(victoryReach(s, ctx).paths.dominance.open).toBe(false);
    const { s: s2, ctx: c2 } = late(fastHold + climb0);
    expect(victoryReach(s2, c2).paths.dominance.open).toBe(true);
  });

  it('5 large segments near the bar keep Dominance open; 4 do not with the 5th at 0 and too little time', () => {
    const near = late(fastHold + 10, (x) => withShares(x, 5, V.dominance.share - 0.05));
    expect(victoryReach(near.s, near.ctx).paths.dominance.open).toBe(true);
    const four = late(fastHold + 10, (x) => withShares(x, 4, V.dominance.share));
    expect(victoryReach(four.s, four.ctx).paths.dominance.open).toBe(false);
  });

  it('a hold under way needs its missing credit at the fastest clock (M35), with the segments within reach of the bar', () => {
    const holding = late(10, (x) => ({ ...withShares(x, 5, bar), victory: { ...x.victory, dominanceWeeks: V.dominance.holdWeeks - 4 } }));
    expect(victoryReach(holding.s, holding.ctx).paths.dominance.open).toBe(true);
    // The same credit with the segments lost drains: the climb back counts first.
    const lost = late(10, (x) => ({ ...x, victory: { ...x.victory, dominanceWeeks: V.dominance.holdWeeks - 4 } }));
    expect(victoryReach(lost.s, lost.ctx).paths.dominance.open).toBe(false);
  });

  it('Legacy: the platform share still to climb counts too', () => {
    const lb = victoryReach(late(400).s, late(400).ctx);
    expect(lb.paths.legacy.open).toBe(true);
    const { s, ctx } = late(170);
    expect(victoryReach(s, ctx).paths.legacy.open).toBe(false); // the hold alone (156) fits; the climb does not
    const shared = late(170, (x) => ({ ...x, market: { ...x.market, legacyShare: { ...x.market.legacyShare, player: 0.7 } } }));
    expect(victoryReach(shared.s, shared.ctx).paths.legacy.open).toBe(true);
  });
});

// --- L4 / L5 / D5 / E14 event money ------------------------------------------------------------------------------

const g0 = createGame({ seed: 5, difficulty: 'normal' });
const ctx0 = makeContext(g0, gameData);
const ev = (id: string): EventDef => eventById(gameData, id) as EventDef;
const hint = (s: GameState, id: string, i: number, params: Partial<EventParams> = {}): number =>
  choiceCashHint(s, ev(id).choices[i] as EventDef['choices'][number], { ...NO_PARAMS, ...params }, ctx0);

/** An era-6 giant: $50B/wk revenue, $0.4B/wk people burn and $2B/wk compute. */
function giant(): GameState {
  const burn = { salaries: 3e8, rent: 5e7, other: 5e7, compute: 2e9, contracts: 1e8, total: 0 };
  burn.total = burn.salaries + burn.rent + burn.other + burn.compute + burn.contracts;
  return { ...g0, world: { ...g0.world, era: 6 }, company: { ...g0.company, revenueLastWeek: 50e9, burn, cash: 1e13 } };
}

describe('M29 L4: the late-era flat floor keeps each event’s choices in order', () => {
  it('Campus Recruiting: one recruiter costs less than a full booth (was $9.9B against $1.2B)', () => {
    const s = giant();
    const recruiter = -hint(s, 'hiring_fair', 0);
    const booth = -hint(s, 'hiring_fair', 1);
    expect(booth).toBeCloseTo(3 * eventBurn(s.company), 0);
    expect(recruiter).toBeGreaterThan(8_000 * eraScale(6, BALANCE)); // the floor still lifts it
    expect(recruiter).toBeLessThanOrEqual(BALANCE.events.flatFloor.dearerFrac * booth + 1);
  });

  it('a rival patent suit: the Fight fees cost less than the Settle demand', () => {
    const s = giant();
    const amount = 5e9;
    const settle = -hint(s, 'patent_suit', 0, { amount });
    const fight = -hint(s, 'patent_suit', 1, { amount });
    expect(settle).toBeCloseTo(amount, 0);
    expect(fight).toBeLessThan(settle);
  });

  it('Frontier Model Safety Act: lobbying costs less than the full program', () => {
    const s = giant();
    expect(-hint(s, 'ai_safety_act', 2)).toBeLessThan(-hint(s, 'ai_safety_act', 1));
  });

  it('applied cash equals the hint, and an event of flat costs only keeps the full floor', () => {
    const s = giant();
    const def = ev('hiring_fair');
    const env = { eventId: def.id, params: NO_PARAMS, ctx: ctx0, modTick: s.tick };
    let after = s;
    for (const e of (def.choices[0] as EventDef['choices'][number]).effects) after = applyEventEffect(after, e, env);
    expect(after.company.cash - s.company.cash).toBeCloseTo(hint(s, 'hiring_fair', 0), 0);
    // A Stranger Found a Hole: both paid choices are flat, so both get the full B7 floor (order kept by the floor).
    const F = BALANCE.events.flatFloor;
    expect(-hint(s, 'bug_bounty_report', 1)).toBeCloseTo((10_000 / F.ref) * 50e9, -3);
    expect(-hint(s, 'bug_bounty_report', 2)).toBeCloseTo((25_000 / F.ref) * 50e9, -3);
  });
});

describe('M29 L5: product-scoped events price weeks of revenue on that product', () => {
  it('The Platform Changes Its Rules: Comply costs 4 weeks of the product’s revenue, not the company’s', () => {
    const p = makeProduct({ id: 'p1', stage: 'growth', last: { ...makeProduct({ id: 'x' }).last, revenue: 199e6, feeRevenue: 1e6 } });
    const s: GameState = { ...giant(), products: [p] };
    expect(-hint(s, 'platform_policy_change', 0, { productId: 'p1' })).toBeCloseTo(4 * 200e6, 0);
    // Without a subject product the company's revenue is used.
    expect(cashBaseAmount(s, 'weeklyRevenue', -4, NO_PARAMS, ctx0)).toBeCloseTo(-4 * 50e9, 0);
  });
});

describe('M29 merge: the choice preview prices the same base the event applies', () => {
  it('product-scoped weeks of revenue and weeks of burn without compute', () => {
    const p = makeProduct({ id: 'p1', stage: 'growth', last: { ...makeProduct({ id: 'x' }).last, revenue: 199e6, feeRevenue: 1e6 } });
    const s: GameState = { ...giant(), products: [p] };
    const comply = choicePreview(s, ev('platform_policy_change').choices[0]!.effects, { ...NO_PARAMS, productId: 'p1' }, ctx0).join(' | ');
    expect(comply).toContain(`weeks of revenue, ${fmtMoney(200e6)}/wk`);
    expect(comply).toContain(fmtMoney(4 * 200e6));
    const offsite = choicePreview(s, ev('offsite_request').choices[1]!.effects, NO_PARAMS, ctx0).join(' | ');
    expect(offsite).toContain(`weeks of burn, ${fmtMoney(4e8)}/wk`);
  });
});

describe('M29 D5 / E14: weeks of burn leave out compute; funding has a floor', () => {
  it('an offsite costs 3 weeks of salaries, rent and other opex, not of the compute bill', () => {
    const s = giant();
    expect(eventBurn(s.company)).toBeCloseTo(4e8, 0);
    expect(-hint(s, 'offsite_request', 1)).toBeCloseTo(3 * 4e8, 0);
  });

  it('funding in weeks of burn: a frugal garage is offered at least fundingBurnFloor a week', () => {
    const burn = { salaries: 700, rent: 0, other: 120, compute: 0, contracts: 0, total: 820 };
    const s: GameState = { ...g0, company: { ...g0.company, burn } };
    const floor = BALANCE.events.fundingBurnFloor * eraScale(1, BALANCE);
    expect(cashBaseAmount(s, 'weeklyBurn', 10, NO_PARAMS, ctx0)).toBeCloseTo(10 * floor, 6); // M28: 10 × $820
    // A company burning more than the floor is offered its own burn; costs never use the floor.
    const big: GameState = { ...s, company: { ...s.company, burn: { ...burn, salaries: 9_880, total: 10_000 } } };
    expect(cashBaseAmount(big, 'weeklyBurn', 10, NO_PARAMS, ctx0)).toBeCloseTo(10 * 10_000, 6);
    // M30 D8: the angel no longer pays weeks of burn; its check is a share of the company value.
    expect(hint(s, 'angel_cold_call', 0)).toBeCloseTo(0.06 * s.finance.valuation, 6);
    expect(cashBaseAmount(s, 'weeklyBurn', -3, NO_PARAMS, ctx0)).toBeCloseTo(-3 * 820, 6);
    expect(DIFFICULTY.normal.eventSeverityMult).toBeGreaterThan(0);
  });
});

// --- E1 / E6 research slots -------------------------------------------------------------------------------------

const node = (id: string, discipline: TechNode['discipline'], era: TechNode['era'] = 1, all: string[] = []): TechNode => ({
  id, name: id, discipline, era, type: 'tech', baseCost: 30, prereqs: { all, any: [], era },
  doctrineGroup: null, effects: [], moonshot: null, starting: false, flavor: '',
});

describe('M29 E1: a research slot never goes to an item that cannot progress', () => {
  const data: GameData = { ...MARKET_DATA, techTree: [node('net1', 'networking'), node('sw1', 'software')] };

  it('a 0-RP Networking item first in the queue leaves the only slot to the Software item behind it', () => {
    const s0 = marketGame(data);
    const s: GameState = {
      ...s0,
      company: { ...s0.company, staff: [], rpRate: { hardware: 0, software: 5, networking: 0, data: 0, design: 0 } },
      research: { ...s0.research, queue: ['net1', 'sw1'], banks: { hardware: 0, software: 100, networking: 0, data: 0, design: 0 } },
    };
    const out = researchSystem(s, makeContext(s, data));
    expect(out.research.active).toEqual(['sw1']);
    expect(out.research.progress.sw1).toBeGreaterThan(0);
    // The ETA replay agrees: Software finishes, Networking waits for RP.
    const why = researchQueueWhy(s, data, BALANCE);
    expect(why.find((w) => w.nodeId === 'sw1')?.etaWeeks).not.toBeNull();
    expect(why.find((w) => w.nodeId === 'net1')?.kind).toBe('noRp');
  });

  it('a 0-RP item with RP still banked keeps its slot (it can progress)', () => {
    const s0 = marketGame(data);
    const s: GameState = {
      ...s0,
      company: { ...s0.company, staff: [], rpRate: { hardware: 0, software: 5, networking: 0, data: 0, design: 0 } },
      research: { ...s0.research, queue: ['net1', 'sw1'], banks: { hardware: 0, software: 100, networking: 10, data: 0, design: 0 } },
    };
    expect(researchSystem(s, makeContext(s, data)).research.active).toEqual(['net1']);
  });
});

describe('M29 E6: the researcher default counts only work that can start', () => {
  const data: GameData = {
    ...MARKET_DATA,
    techTree: [node('h2a', 'hardware', 2), node('h2b', 'hardware', 2), node('h1x', 'hardware', 1, ['nope']), node('s1', 'software'), node('nope', 'hardware', 3)],
  };
  const fc = (s: GameState) => ({ state: s, data, balance: BALANCE, diff: makeContext(s, data).diff });

  it('era-locked and prerequisite-locked Hardware work does not pull researchers from startable Software work', () => {
    const s0 = marketGame(data);
    const s: GameState = {
      ...s0,
      company: { ...s0.company, rpRate: { hardware: 0, software: 5, networking: 0, data: 0, design: 0 } },
      research: { ...s0.research, queue: ['h2a', 'h2b', 'h1x', 's1'] },
    };
    expect(s.world.era).toBe(1);
    expect(researchFocus(fc(s))).toMatchObject({ discipline: 'software', reason: 'queue' });
    // Once era 2 arrives, the Hardware work can start and counts.
    const e2: GameState = { ...s, world: { ...s.world, era: 2 } };
    expect(researchFocus(fc(e2)).discipline).toBe('hardware');
  });
});
