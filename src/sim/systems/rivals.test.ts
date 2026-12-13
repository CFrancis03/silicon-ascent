// Rivals spec (docs/specs/rivals.md) §8 test cases, plus offers, the player's rival actions, selectors and
// save defaults. Integration cases use the real content; forced outcomes come from balance overrides
// (rng.chance(p ≥ 1) is always true), never from mocking the rng.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../data';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import type { RivalArchBalance } from '../../data/balance';
import { applyAction, createGame, deserialize, makeContext, seedRngState, serialize, step } from '../index';
import { buildMarketView } from '../market';
import { neutralModifiers } from '../modifiers';
import { techIndex } from '../research';
import { RIVAL_ARCHETYPES, rivalNodeCost, withNodes } from '../rivalCore';
import { resolveOffer, waitingOffers } from '../rivalOffers';
import { pendingOffers, poachQuote, rivalDetail, rivalList, rivalMoves } from '../rivalSelectors';
import { applySaveDefaults } from '../saveDefaults';
import { easedDifficulty } from '../easeIn';
import { deepFreeze, liveProduct, makeEmployee, makeRival, makeRivalProduct, withCompany, useNeutralNormalDifficulty } from '../test-utils';
import { marketSystem } from './market';
import { researchSystem } from './research';
import { eventsSystem } from './events';
import { austerity, copyDelay, nextCapacity, poachWeight, rivalsSystem } from './rivals';
import type { Balance, Difficulty, GameData, GameState, ProductState, RivalArchetype, RivalProduct, RivalState, TechNode, TickContext } from '../types';

// These formula tests were written for a Normal row of all 1s (economy.md §9: M22 retuned Normal).
useNeutralNormalDifficulty();

// --- fixtures ------------------------------------------------------------------------------------------

type ArchOver = Partial<Record<RivalArchetype, Partial<RivalArchBalance>>>;

/** BALANCE with a rich player (never bankrupt) and rival overrides. */
function balanceWith(over: Partial<Balance['rivals']> = {}, arch: ArchOver = {}): Balance {
  const R = BALANCE.rivals;
  const archAll: Record<RivalArchetype, RivalArchBalance> = { ...R.arch };
  for (const k of RIVAL_ARCHETYPES) archAll[k] = { ...R.arch[k], ...arch[k] };
  return { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e10 }, rivals: { ...R, ...over, arch: archAll as Balance['rivals']['arch'] } };
}

const RICH = balanceWith();
/** Rival R&D and development so fast that a node completes in B.minWeeks and a product in one week. */
const FAST = { refRp: [1e7, 1e7, 1e7, 1e7, 1e7, 1e7], refDp: [1e9, 1e9, 1e9, 1e9, 1e9, 1e9] };
const STARTING = gameData.techTree.filter((n) => n.starting);
const nodeOf = (id: string, data: GameData = gameData): TechNode => techIndex(data).byId.get(id) as TechNode;

/** A rival owning the starting nodes; inert by default (makeRival: rich, never plans, no reactions). */
function rival(id: string, archetype: RivalArchetype, over: Partial<RivalState> = {}, data: GameData = gameData): RivalState {
  return withNodes(makeRival(id, [], { archetype, ...over }), STARTING, 0, data);
}

/** A rival owning every non-moonshot, non-doctrine node up to `era` (plus the given extra nodes). */
function advancedRival(id: string, archetype: RivalArchetype, era: number, over: Partial<RivalState> = {}, data: GameData = gameData): RivalState {
  const nodes = data.techTree.filter((n) => n.era <= era && n.type !== 'moonshot' && n.type !== 'doctrine');
  return withNodes(makeRival(id, [], { archetype, ...over }), nodes, 0, data);
}

/** A fresh game with `rivals` instead of the generated ones and nothing observed yet. */
function world(rivals: RivalState[], opts: { difficulty?: Difficulty; balance?: Balance; data?: GameData; products?: ProductState[] } = {}): GameState {
  const data = opts.data ?? gameData;
  const s = createGame({ seed: 1, difficulty: opts.difficulty ?? 'normal' }, data, opts.balance ?? RICH);
  return { ...s, rivals, products: opts.products ?? [], research: { ...s.research, observed: {} } };
}

function ctxFor(s: GameState, balance: Balance = RICH, data: GameData = gameData): TickContext {
  return makeContext(s, data, balance);
}

/** Runs only the rivals step `n` times, advancing the clock (no market: products' `last` stays as given). */
function rivalWeeks(s: GameState, n: number, ctx: TickContext): GameState {
  let out = s;
  for (let k = 0; k < n; k++) out = { ...rivalsSystem(out, ctx), tick: out.tick + 1 };
  return out;
}

const rivalOf = (s: GameState, id: string): RivalState => s.rivals.find((r) => r.id === id) as RivalState;

/** A live player kit computer selling `share` of its target pool last week. */
function playerHit(over: Partial<ProductState> = {}, share = 0.25): ProductState {
  const target = over.targetSegmentId ?? 'hobbyist';
  return liveProduct({
    id: 'p1',
    name: 'Garage One',
    categoryId: 'kit_computer',
    componentIds: ['cpu_8bit', 'mem_sram_4k'],
    targetSegmentId: target,
    price: 600,
    launchedTick: -8,
    quality: 60,
    last: { ...liveProduct({ id: 'x' }).last, shareBySegment: { [target]: share }, revenue: 10_000 },
    ...over,
  });
}

/** Spec helper numbers are used where the spec gives them; they are re-derived from BALANCE where possible. */
const B = BALANCE.rivals;

// --- §8.9 austerity, §8.11 capacity, §8.5 copy delay, §8.7 poach weights, §8.4 cost (pure) -------------------

describe('pure formulas', () => {
  it('§8.9 austerity: runway 13 wk → 0.5^(1 − risk); profitable → 1', () => {
    expect(austerity(13, false, 0.2, B)).toBeCloseTo(0.5 ** 0.8, 6);
    expect(austerity(13, false, 0.2, B)).toBeCloseTo(0.574, 3);
    expect(austerity(13, false, B.arch.blitzscaler.risk, B)).toBeCloseTo(0.933, 3);
    expect(austerity(1, false, 0, B)).toBe(B.minAusterity);
    expect(austerity(1e6, false, 0.2, B)).toBe(1);
    expect(austerity(0, true, 0.2, B)).toBe(1);
  });

  it('§8.11 capacity chases demand × headroom at capGrowth × capSpeed, shrinks at capShrink, floored', () => {
    const big = 1e12;
    expect(nextCapacity(500_000, 1_000_000, 1, 1, 0, big, B)).toBeCloseTo(518_000, 6);
    expect(nextCapacity(500_000, 1_000_000, 1, B.arch.blitzscaler.capSpeed, 0, big, B)).toBeCloseTo(554_000, 6);
    expect(nextCapacity(500_000, 1_000_000, 1, B.arch.incumbent.capSpeed, 0, big, B)).toBeCloseTo(512_600, 6);
    expect(nextCapacity(2_000_000, 1_000_000, 1, 1, 0, big, B)).toBeCloseTo(1_991_000, 6);
    // Never below the floor, never above the ceiling (unless the floor is higher).
    expect(nextCapacity(10, 0, 1, 1, 1000, big, B)).toBe(1000);
    expect(nextCapacity(500_000, 1e9, 1, 3, 0, 510_000, B)).toBe(510_000);
    expect(nextCapacity(500_000, 1e9, 1, 3, 600_000, 510_000, B)).toBe(600_000);
  });

  it('§8.5 copy delay: 26 weeks, 19 with the Open Source ×1.4 copy speed, 23 on Hard (competence 1.15)', () => {
    expect(copyDelay(1, 1, B)).toBe(26);
    expect(copyDelay(1.4, 1, B)).toBe(19);
    expect(copyDelay(1, DIFFICULTY.hard.rivalCompetence, B)).toBe(23);
  });

  it('§8.7 poach weight: an underpaid disloyal star weighs ≥ 5× an overpaid loyal one', () => {
    const scaleMax = BALANCE.economy.scaleMax;
    const a = poachWeight({ skill: 85, loyalty: 10, salary: 900 }, 1000, B, scaleMax);
    const b = poachWeight({ skill: 85, loyalty: 90, salary: 1200 }, 1000, B, scaleMax);
    expect(a).toBeCloseTo(85 * 0.9 * 0.4, 6);
    expect(b).toBeCloseTo(85 * 0.1 * B.poachPayFloor, 6);
    expect(a / b).toBeGreaterThanOrEqual(5);
  });

  it('§8.4 rival cost: base 30, era 3, 10 owned, seen, Fast Follower → 403.2; a copy need → 134.4', () => {
    const R = { ...BALANCE.research, eraMult: [1, 4, 16, 64, 256, 1024], k: 0.04 };
    const arch = { ...B.arch.fastFollower, obsDiscount: 0.4 };
    const RB = { ...B, copyDiscount: 0.4 };
    const node: TechNode = { ...nodeOf('hw_dram_chips'), baseCost: 30, era: 3, type: 'tech' };
    const r = { purchasedCount: 10, modifiers: neutralModifiers() };
    expect(rivalNodeCost(node, r, true, false, 3, R, arch, RB)).toBeCloseTo(403.2, 6);
    expect(rivalNodeCost(node, r, true, true, 3, R, arch, RB)).toBeCloseTo(134.4, 6);
    expect(rivalNodeCost(node, r, false, false, 3, R, arch, RB)).toBeCloseTo(672, 6);
    // Moonshots also pay M_r('moonshotCost').
    const ms = { ...node, type: 'moonshot' as const };
    const mods = { ...neutralModifiers(), moonshotCost: 2 };
    expect(rivalNodeCost(ms, { purchasedCount: 10, modifiers: mods }, false, false, 3, R, arch, RB)).toBeCloseTo(1344, 6);
  });
});

// --- §8.1 / §8.2 rivals-only runs ----------------------------------------------------------------------------

describe('rivals-only runs with the real content', () => {
  it('§8.1 1,000 weeks, one rival per archetype, inert player: all ship, research grows, observed is consistent', () => {
    let s = createGame({ seed: 3, difficulty: 'hard' }, gameData, RICH);
    const ctx = ctxFor(s);
    expect(new Set(s.rivals.map((r) => r.archetype))).toEqual(new Set(RIVAL_ARCHETYPES));
    const owned0 = new Map(s.rivals.map((r) => [r.id, Object.keys(r.owned).length]));
    const categories = new Set<string>();
    for (let t = 0; t < 1000; t++) {
      s = step(s, [], ctx);
      for (const r of s.rivals) for (const p of r.products) if (p.status === 'live') categories.add(p.categoryId);
    }
    expect(s.status).toBe('running');
    for (const a of RIVAL_ARCHETYPES) {
      const launched = s.rivals.filter((r) => r.archetype === a).reduce((n, r) => n + r.stats.launched, 0);
      expect(launched, a).toBeGreaterThanOrEqual(1);
    }
    expect(categories.size).toBeGreaterThanOrEqual(3);
    for (const r of s.rivals) {
      if (r.status !== 'active') continue;
      expect(Object.keys(r.owned).length, r.id).toBeGreaterThan(owned0.get(r.id) ?? 0);
    }
    const observed = s.research.observed;
    expect(Object.keys(observed).length).toBeGreaterThan(0);
    for (const r of s.rivals) {
      for (const [id, t] of Object.entries(r.owned)) {
        if (nodeOf(id).starting) continue;
        expect(observed[id], id).toBeDefined();
        expect(observed[id] as number).toBeLessThanOrEqual(t);
      }
    }
    // Moves are recorded and bounded.
    expect(s.rivalActivity.moves.length).toBeGreaterThan(0);
    expect(s.rivalActivity.moves.length).toBeLessThanOrEqual(B.movesKept);
  });

  it('§8.2 determinism: the same seed gives identical rivals; another seed differs', () => {
    const run = (seed: number): GameState => {
      let s = createGame({ seed, difficulty: 'brutal' }, gameData, RICH);
      const ctx = ctxFor(s);
      for (let t = 0; t < 300; t++) s = step(s, [], ctx);
      return s;
    };
    const a = run(11);
    const b = run(11);
    expect(b.rivals).toEqual(a.rivals);
    expect(b.rivalActivity).toEqual(a.rivalActivity);
    expect(b.research.observed).toEqual(a.research.observed);
    expect(serialize(b)).toBe(serialize(a));
    expect(run(12).rivals).not.toEqual(a.rivals);
  });

  it('never mutates its input (deep-frozen state)', () => {
    let s = createGame({ seed: 4, difficulty: 'hard' }, gameData, RICH);
    const ctx = ctxFor(s);
    for (let t = 0; t < 60; t++) s = step(s, [], ctx);
    const frozen = deepFreeze(withCompany({ ...s, products: [playerHit()] }, {}));
    expect(() => rivalWeeks(frozen, 30, ctx)).not.toThrow();
  });
});

// --- §8.3 priority research ----------------------------------------------------------------------------------

describe('§8.3 research along the priority list', () => {
  const A = 'hw_keyboard_printer';
  const Bn = 'hw_dram_chips';
  const DOCTRINE = 'sw_proprietary_moat';
  const SIBLING = 'sw_open_source';
  const data: GameData = {
    ...gameData,
    rivalArchetypes: gameData.rivalArchetypes.map((a) => (a.id === 'incumbent' ? { ...a, nodePriority: [A, Bn, DOCTRINE] } : a)),
  };
  const fast = balanceWith(FAST);

  it('targets the first startable priority node per discipline (not the cheapest)', () => {
    // The cheapest hardware node is cheaper than A, so only the priority list can explain the choice.
    const cheapest = data.techTree
      .filter((n) => n.discipline === 'hardware' && n.era === 1 && !n.starting && n.prereqs.all.every((id) => nodeOf(id).starting))
      .sort((x, y) => x.baseCost - y.baseCost)[0] as TechNode;
    expect(cheapest.id).not.toBe(A);
    const s0 = world([rival('r1', 'incumbent', {}, data)], { data, balance: fast });
    const s1 = rivalWeeks(s0, 1, ctxFor(s0, fast, data));
    expect(rivalOf(s1, 'r1').targets.hardware).toBe(A);
    expect(rivalOf(s1, 'r1').targets.software).toBe(DOCTRINE);
  });

  it('completion sets owned and research.observed once; a later rival never overwrites it', () => {
    const s0 = world([rival('r1', 'incumbent', {}, data)], { data, balance: fast });
    const ctx = ctxFor(s0, fast, data);
    let s = s0;
    while (rivalOf(s, 'r1').owned[A] === undefined && s.tick < 20) s = rivalWeeks(s, 1, ctx);
    const r1 = rivalOf(s, 'r1');
    expect(r1.owned[A]).toBeDefined();
    expect(r1.owned[A]).toBeLessThanOrEqual(B.minWeeks);
    const first = s.research.observed[A];
    expect(first).toBe(r1.owned[A]);
    // The discipline's target is cleared on completion and the next priority entry picked next week.
    expect(r1.targets.hardware).toBeNull();
    s = rivalWeeks(s, 1, ctx);
    expect(rivalOf(s, 'r1').targets.hardware).toBe(Bn);
    // A second rival completes A later: observed keeps the first owner's tick.
    s = { ...s, rivals: [...s.rivals, rival('r2', 'incumbent', { foundedTick: s.tick }, data)] };
    while (rivalOf(s, 'r2').owned[A] === undefined && s.tick < 40) s = rivalWeeks(s, 1, ctx);
    expect(rivalOf(s, 'r2').owned[A]).toBeGreaterThan(first as number);
    expect(s.research.observed[A]).toBe(first);
  });

  it('a doctrine locks its siblings for that rival only; the player can still queue them', () => {
    const s0 = world([rival('r1', 'incumbent', {}, data)], { data, balance: fast });
    const ctx = ctxFor(s0, fast, data);
    const s = rivalWeeks(s0, 10, ctx);
    const r = rivalOf(s, 'r1');
    expect(r.owned[DOCTRINE]).toBeDefined();
    expect(r.doctrines.licensing).toBe(DOCTRINE);
    expect(r.locked[SIBLING]).toBe('licensing');
    expect(s.research.locked[SIBLING]).toBeUndefined();
    const queued = applyAction(s, { type: 'queueResearch', nodeId: SIBLING, index: null }, ctx);
    expect(queued.error).toBeNull();
    expect(queued.state.research.queue).toContain(SIBLING);
    expect(s.rivalActivity.moves.some((m) => m.kind === 'research' && m.rivalId === 'r1')).toBe(true);
  });

  it('a seen node is cheaper (the observed discount): it completes no later', () => {
    const s0 = world([rival('r1', 'incumbent', {}, data)], { data, balance: fast });
    const seen = { ...s0, research: { ...s0.research, owned: { ...s0.research.owned, [A]: 0 } } };
    const ctx = ctxFor(s0, fast, data);
    const progress = (s: GameState): number => rivalOf(rivalWeeks(s, 1, ctx), 'r1').progress[A] ?? 0;
    const cost = (s: GameState): number => B.minWeeks * progress(s);
    expect(cost(seen) / cost(s0)).toBeCloseTo(1 - B.arch.incumbent.obsDiscount, 6);
  });
});

// --- §8.5 copying a player hit -------------------------------------------------------------------------------

describe('§8.5 Fast Follower copies', () => {
  const forced = balanceWith(FAST, { fastFollower: { copy: 100 } });

  function copySetup(difficulty: Difficulty = 'normal', copySpeed = 1): { s: GameState; ctx: TickContext } {
    const ff = advancedRival('ff', 'fastFollower', 1, { cooldownUntil: { ...makeRival('x', []).cooldownUntil, copy: 0 } });
    let s = world([ff], { difficulty, balance: forced, products: [playerHit()] });
    if (copySpeed !== 1) s = { ...s, research: { ...s.research, modifiers: { ...s.research.modifiers, rivalCopySpeed: copySpeed } } };
    return { s, ctx: ctxFor(s, forced) };
  }

  it('starts a copy 26 weeks out at 0.8× the player price; never launches before readyTick', () => {
    const { s, ctx } = copySetup();
    const t0 = s.tick;
    let out = rivalWeeks(s, 1, ctx);
    const copy = rivalOf(out, 'ff').products.find((p) => p.copyOf === 'p1');
    expect(copy).toBeDefined();
    if (!copy) return;
    expect(copy.readyTick).toBe(t0 + 26);
    expect(copy.basePrice).toBeCloseTo(0.8 * 600, 6);
    expect(copy.status).toBe('development');
    expect(rivalOf(out, 'ff').copied).toEqual(['p1']);
    expect(rivalOf(out, 'ff').stats.copies).toBe(1);
    expect(out.log.some((l) => l.kind === 'warning' && l.text.includes('copying your Garage One'))).toBe(true);
    // Fully developed at once (FAST), but held until readyTick.
    while (out.tick < copy.readyTick) {
      out = rivalWeeks(out, 1, ctx);
      const p = rivalOf(out, 'ff').products.find((x) => x.id === copy.id);
      if (out.tick <= copy.readyTick) expect(p?.status, `tick ${out.tick - 1}`).toBe('development');
    }
    out = rivalWeeks(out, 1, ctx);
    const launched = rivalOf(out, 'ff').products.find((x) => x.id === copy.id);
    expect(launched?.status).toBe('live');
    expect(launched?.launchedTick).toBe(copy.readyTick);
    expect(launched?.awareness).toBe(BALANCE.market.awarenessMin);
    expect(rivalOf(out, 'ff').stats.copies).toBe(1);
  });

  it('Open Source copy speed (×1.4) → 19 weeks; Hard (competence 1.15) → 23 weeks', () => {
    const os = copySetup('normal', 1.4);
    const a = rivalOf(rivalWeeks(os.s, 1, os.ctx), 'ff').products.find((p) => p.copyOf === 'p1');
    expect(a?.readyTick).toBe(os.s.tick + 19);
    const hard = copySetup('hard');
    const b = rivalOf(rivalWeeks(hard.s, 1, hard.ctx), 'ff').products.find((p) => p.copyOf === 'p1');
    expect(b?.readyTick).toBe(hard.s.tick + 23);
  });

  it('no copy of a product younger than hitMinWeeks or below hitShare', () => {
    for (const p of [playerHit({ launchedTick: -2 }), playerHit({}, 0.1)]) {
      const { s, ctx } = copySetup();
      const out = rivalWeeks({ ...s, products: [p] }, 1, ctx);
      expect(rivalOf(out, 'ff').products.some((x) => x.copyOf !== null)).toBe(false);
    }
  });

  // Spec §8.11 says share < 0.1% in week one; the market updates awareness (launch buzz, brand) before
  // computing shares, so from the 0.001 floor a copy reaches ≈ 0.006 awareness and ≈ 0.4% of a two-product
  // pool. Asserted: < 1% and under a twentieth of the established product's share.
  it('a just-launched copy without marketing starts at the awareness floor and takes a tiny share its first week', () => {
    const { s, ctx } = copySetup();
    let out = rivalWeeks(s, 28, ctx);
    const copy = rivalOf(out, 'ff').products.find((p) => p.copyOf === 'p1');
    expect(copy?.status).toBe('live');
    out = { ...out, rivals: out.rivals.map((r) => ({ ...r, products: r.products.map((p) => ({ ...p, marketingBudget: 0 })) })) };
    const m = marketSystem(out, ctx);
    const after = rivalOf(m, 'ff').products.find((p) => p.id === copy?.id);
    const share = after?.last.shareBySegment.hobbyist ?? 0;
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(0.01);
    expect(share).toBeLessThan((m.products[0]?.last.shareBySegment.hobbyist ?? 0) / 20);
  });
});

// --- §8.6 price wars -----------------------------------------------------------------------------------------

describe('§8.6 price wars', () => {
  const forced = balanceWith({}, { incumbent: { priceWar: 100 } });

  function warSetup(over: Partial<RivalState> = {}): { s: GameState; ctx: TickContext } {
    const cd = { ...makeRival('x', []).cooldownUntil, priceWar: 0 };
    const product = makeRivalProduct({
      id: 'rp1',
      categoryId: 'kit_computer',
      targetSegmentId: 'hobbyist',
      componentIds: ['cpu_8bit', 'mem_sram_4k'],
      price: 600,
      unitCost: 100,
      last: { ...liveProduct({ id: 'x' }).last, shareBySegment: { hobbyist: 0.05 } },
    });
    const r = rival('inc', 'incumbent', { cooldownUntil: cd, products: [{ ...product, ownerId: 'inc' }], ...over });
    // The player out-sells it at a price ≥ 10% lower.
    const s = world([r], { balance: forced, products: [playerHit({ price: 500 }, 0.3)] });
    return { s, ctx: ctxFor(s, forced) };
  }

  it('cuts price by warCut for exactly warWeeks, then restores it; the cooldown blocks a second war', () => {
    const { s, ctx } = warSetup();
    const cut = 600 * (1 - B.arch.incumbent.warCut);
    const t0 = s.tick;
    let out = rivalWeeks(s, 1, ctx);
    const p0 = rivalOf(out, 'inc').products[0];
    expect(p0?.priceWarUntil).toBe(t0 + B.warWeeks);
    expect(p0?.price).toBeCloseTo(cut, 6);
    expect(rivalOf(out, 'inc').stats.priceWars).toBe(1);
    expect(rivalOf(out, 'inc').grudge).toBeGreaterThan(0);
    expect(out.log.some((l) => l.kind === 'warning' && l.text.includes('slashed the price'))).toBe(true);
    for (let k = 1; k < B.warWeeks; k++) {
      out = rivalWeeks(out, 1, ctx);
      expect(rivalOf(out, 'inc').products[0]?.price, `week ${k}`).toBeCloseTo(cut, 6);
    }
    out = rivalWeeks(out, 1, ctx);
    expect(rivalOf(out, 'inc').products[0]?.price).toBeCloseTo(600, 6);
    // No second war until the cooldown ends (52 weeks after the first started).
    out = rivalWeeks(out, B.warCooldown - B.warWeeks - 1, ctx);
    expect(out.tick).toBe(t0 + B.warCooldown);
    expect(rivalOf(out, 'inc').stats.priceWars).toBe(1);
    out = rivalWeeks(out, 1, ctx);
    expect(rivalOf(out, 'inc').stats.priceWars).toBe(2);
  });

  it('no war when the rival has less than warMinRunway weeks of cash', () => {
    const { s, ctx } = warSetup({ cash: 1 });
    const out = rivalWeeks(s, 3, ctx);
    expect(rivalOf(out, 'inc').stats.priceWars).toBe(0);
    expect(rivalOf(out, 'inc').products[0]?.priceWarUntil).toBe(-1);
  });

  it('no war while the player sells nothing in its pool', () => {
    const { s, ctx } = warSetup();
    const out = rivalWeeks({ ...s, products: [] }, 3, ctx);
    expect(rivalOf(out, 'inc').stats.priceWars).toBe(0);
  });
});

// --- §8.7 poaching -------------------------------------------------------------------------------------------

describe('§8.7 poaching the player’s stars', () => {
  const forced = balanceWith({ poachBase: 100 });
  const cd = { ...makeRival('x', []).cooldownUntil, poach: 0 };

  function poachSetup(staff: ReturnType<typeof makeEmployee>[]): { s: GameState; ctx: TickContext } {
    const s0 = world([rival('inc', 'incumbent', { cooldownUntil: cd })], { balance: forced });
    const founder = s0.company.staff[0] as GameState['company']['staff'][number];
    const s = withCompany(s0, { staff: [{ ...founder, skill: 95 }, ...staff] });
    return { s, ctx: ctxFor(s, forced) };
  }

  it('queues star_poached with rival, employee and amount = mkt × poachOffer; never the founder', () => {
    const star = makeEmployee({ id: 'e1', name: 'Ada', role: 'engineer', skill: 85, loyalty: 10, salary: 500 });
    const { s, ctx } = poachSetup([star]);
    const out = rivalWeeks(s, 1, ctx);
    const offers = waitingOffers(out.events);
    expect(offers).toHaveLength(1);
    const o = offers[0];
    expect(o).toMatchObject({ eventId: 'star_poached', params: { rivalId: 'inc', employeeId: 'e1', productId: null }, queuedTick: s.tick });
    expect(o?.params.amount).toBeGreaterThan(0);
    expect(rivalOf(out, 'inc').cooldownUntil.poach).toBe(s.tick + B.poachCooldown);
    // Only the founder is skilled enough: nothing happens.
    const lone = poachSetup([]);
    expect(waitingOffers(rivalWeeks(lone.s, 3, lone.ctx).events)).toHaveLength(0);
  });

  it('letting the star go: they leave, the rival gains a research boost and counts the poach', () => {
    const star = makeEmployee({ id: 'e1', name: 'Ada', role: 'engineer', skill: 85, loyalty: 10, salary: 500 });
    const { s, ctx } = poachSetup([star]);
    const out = rivalWeeks(s, 1, ctx);
    const o = waitingOffers(out.events)[0];
    if (!o) throw new Error('no offer');
    const res = applyAction(out, { type: 'respondToOffer', offerId: o.id, choiceIndex: 0 }, ctx);
    expect(res.error).toBeNull();
    expect(res.state.company.staff.some((e) => e.id === 'e1')).toBe(false);
    expect(waitingOffers(res.state.events)).toHaveLength(0);
    expect(rivalOf(res.state, 'inc').stats.poaches).toBe(1);
    expect(rivalOf(res.state, 'inc').rpBoost).toBeGreaterThan(rivalOf(out, 'inc').rpBoost);
    // Answering twice fails cleanly.
    expect(applyAction(res.state, { type: 'respondToOffer', offerId: o.id, choiceIndex: 0 }, ctx).error).not.toBeNull();
  });

  it('an ignored offer becomes the pending event, auto-resolves with choice 0 after autoResolveWeeks; a vanished subject drops it', () => {
    const star = makeEmployee({ id: 'e1', name: 'Ada', role: 'engineer', skill: 85, loyalty: 10, salary: 500 });
    const { s, ctx } = poachSetup([star]);
    const queued = rivalWeeks(s, 1, ctx);
    const o = waitingOffers(queued.events)[0];
    if (!o) throw new Error('no offer');
    // The events step makes it pending (queued behind nothing).
    const out = eventsSystem(queued, ctx);
    expect(out.events.pending?.id).toBe(o.id);
    const due = out.events.pending?.autoResolveTick ?? -1;
    expect(due).toBe(queued.tick + BALANCE.events.autoResolveWeeks);
    expect(eventsSystem({ ...out, tick: due - 1 }, ctx).events.pending?.id).toBe(o.id);
    const auto = eventsSystem({ ...out, tick: due }, ctx);
    expect(waitingOffers(auto.events)).toHaveLength(0);
    expect(auto.company.staff.some((e) => e.id === 'e1')).toBe(false);
    expect(auto.events.history.at(-1)).toMatchObject({ eventId: 'star_poached', choiceIndex: 0, auto: true });
    // The employee quit meanwhile: the offer is dropped, nothing else happens.
    const quit = withCompany(out, { staff: out.company.staff.filter((e) => e.id !== 'e1') });
    const dropped = eventsSystem(quit, ctx);
    expect(waitingOffers(dropped.events)).toHaveLength(0);
    expect(dropped.company.cash).toBe(quit.company.cash);
    // Unknown choices are rejected.
    expect(resolveOffer(out, o.id, 9, ctx).error).not.toBeNull();
  });
});

// --- §8.8 death and absorption -------------------------------------------------------------------------------

describe('§8.8 death and absorption', () => {
  const doomed = (): RivalState =>
    rival('blitz', 'blitzscaler', {
      cash: -1e6,
      negativeCashWeeks: B.bankruptWeeks - 1,
      valuation: 1000,
      products: [makeRivalProduct({ id: 'rpb', ownerId: 'blitz', categoryId: 'hobby_software', targetSegmentId: 'hobbyist', componentIds: [] })],
      owned: { ...rival('x', 'blitzscaler').owned, hw_dram_chips: 0 },
    });

  it('a bankrupt Blitzscaler is absorbed by a rich Incumbent (products move to the buyer)', () => {
    const bal = balanceWith({}, { blitzscaler: { raiseChance: 0, acquirable: true }, incumbent: { absorb: 1 } });
    const s = world([doomed(), rival('inc', 'incumbent')], { balance: bal });
    const out = rivalWeeks(s, 1, ctxFor(s, bal));
    const target = rivalOf(out, 'blitz');
    const buyer = rivalOf(out, 'inc');
    expect(target.status).toBe('acquired');
    expect(target.acquiredBy).toBe('inc');
    expect(target.endedTick).toBe(s.tick);
    expect(buyer.products.some((p) => p.id === 'rpb' && p.ownerId === 'inc')).toBe(true);
    expect(buyer.owned.hw_dram_chips).toBeDefined();
    expect(buyer.stats.acquisitions).toBe(1);
    expect(buyer.cash).toBeLessThan(1e9);
    expect(out.rivalActivity.moves.some((m) => m.kind === 'absorb')).toBe(true);
  });

  it('without a buyer it dies: products gone from the market next week, observed entries kept', () => {
    const bal = balanceWith({}, { blitzscaler: { raiseChance: 0 } });
    const s0 = world([doomed()], { balance: bal });
    const s = { ...s0, research: { ...s0.research, observed: { hw_dram_chips: 0 } } };
    const ctx = ctxFor(s, bal);
    expect(buildMarketView(s, gameData, bal).entries.some((e) => e.id === 'rpb')).toBe(true);
    const out = rivalWeeks(s, 1, ctx);
    const dead = rivalOf(out, 'blitz');
    expect(dead.status).toBe('dead');
    expect(dead.endedTick).toBe(s.tick);
    expect(dead.products).toEqual([]);
    expect(out.research.observed.hw_dram_chips).toBe(0);
    expect(buildMarketView(out, gameData, bal).entries.some((e) => e.owner.id === 'blitz')).toBe(false);
    expect(out.log.some((l) => l.text.includes('ran out of money'))).toBe(true);
    // A dead rival never acts again.
    const later = rivalWeeks(out, 5, ctx);
    expect(rivalOf(later, 'blitz')).toEqual(dead);
  });
});

// --- §8.10 entrants -------------------------------------------------------------------------------------------

describe('§8.10 entrants on an era change', () => {
  function eraChange(active: number): { before: GameState; after: GameState } {
    const s0 = createGame({ seed: 8, difficulty: 'normal' }, gameData, RICH);
    const keep = s0.rivals.slice(0, Math.min(active, s0.rivals.length));
    const extra = Array.from({ length: Math.max(0, active - keep.length) }, (_, k) => rival(`x${k}`, 'incumbent'));
    const before = { ...s0, rivals: [...keep, ...extra], world: { ...s0.world, era: 2 } };
    return { before, after: rivalsSystem(before, ctxFor(before)) };
  }

  it('Normal (count 5) with 2 active rivals → 2 entrants with valid tech, one live product, half awareness/capacity', () => {
    const { before, after } = eraChange(2);
    expect(DIFFICULTY.normal.rivalCount).toBe(5);
    const entrants = after.rivals.slice(2);
    expect(entrants).toHaveLength(2);
    expect(after.rivalActivity.lastEra).toBe(2);
    let size = 0;
    for (const id in before.market.segments) size += before.market.segments[id]?.size ?? 0;
    for (const r of entrants) {
      expect(r.foundedTick).toBe(before.tick);
      for (const id of Object.keys(r.owned)) {
        const n = nodeOf(id);
        for (const pre of n.prereqs.all) expect(r.owned[pre], `${id} needs ${pre}`).toBeDefined();
        if (n.prereqs.any.length > 0) expect(n.prereqs.any.some((x) => r.owned[x] !== undefined), id).toBe(true);
        if (!n.starting) expect(after.research.observed[id]).toBeDefined();
      }
      const live = r.products.filter((p) => p.status === 'live');
      expect(live).toHaveLength(1);
      const arch = B.arch[r.archetype];
      expect(live[0]?.awareness).toBeCloseTo(B.entrantFrac * arch.startAwareness, 9);
      expect(r.capacity).toBeCloseTo((B.entrantFrac * arch.startCapShare * size) / BALANCE.time.weeksPerYear, 6);
    }
    expect(after.rivalActivity.moves.filter((m) => m.kind === 'founded' && m.tick === before.tick).length).toBeGreaterThanOrEqual(2);
    // Same era again: nobody new.
    expect(rivalsSystem(after, ctxFor(after)).rivals).toHaveLength(4);
  });

  it('with 6 active rivals nobody enters', () => {
    const { after } = eraChange(6);
    expect(after.rivals).toHaveLength(6);
  });
});

// --- §8.11 capacity and spend ----------------------------------------------------------------------------------

describe('§8.11 capacity, spend and stockouts', () => {
  it('fulfillment spend rises with capacity; capacity never drops below the floor', () => {
    const s0 = world([rival('a', 'incumbent', { capacity: 1e5, demandEma: 1e5 }), rival('b', 'incumbent', { capacity: 1e6, demandEma: 1e6 }), rival('c', 'incumbent', { capacity: 0, demandEma: 0 })]);
    const out = rivalWeeks(s0, 1, ctxFor(s0));
    const [a, b, c] = ['a', 'b', 'c'].map((id) => rivalOf(out, id));
    expect((b as RivalState).spend.fulfillment).toBeGreaterThan((a as RivalState).spend.fulfillment);
    let size = 0;
    for (const id in s0.market.segments) size += s0.market.segments[id]?.size ?? 0;
    expect((c as RivalState).capacity).toBeCloseTo((B.capMinShare * size) / BALANCE.time.weeksPerYear, 6);
  });

  it('with demand above capacity, realized rival revenue ≤ capacity and its stockout EMA rises', () => {
    const p = makeRivalProduct({ id: 'rp1', categoryId: 'kit_computer', targetSegmentId: 'hobbyist', componentIds: ['cpu_8bit', 'mem_sram_4k'], price: 300, awareness: 1 });
    const s0 = world([rival('a', 'incumbent', { capacity: 1000, products: [{ ...p, ownerId: 'a' }] })]);
    const s = marketSystem(s0, ctxFor(s0));
    const r = rivalOf(s, 'a');
    const rev = r.products.reduce((n, x) => n + x.last.revenue, 0);
    expect(r.products[0]?.last.demand).toBeGreaterThan(1000);
    expect(rev).toBeLessThanOrEqual(1000 + 1e-6);
    expect(s.market.stockoutEma.a ?? 0).toBeGreaterThan(s0.market.stockoutEma.a ?? 0);
  });
});

// --- §8.12 the victory-moonshot lever --------------------------------------------------------------------------

describe('§8.12 victory moonshots (balance lever)', () => {
  const AGI = 'ai_agi';
  /** Content with a sure-fire AGI. */
  const sure: GameData = {
    ...gameData,
    techTree: gameData.techTree.map((n) => (n.id === AGI && n.moonshot ? { ...n, moonshot: { ...n.moonshot, successBase: 1, maxChance: 1 } } : n)),
  };
  const era6 = (s: GameState): GameState => ({ ...s, world: { ...s.world, era: 6 }, rivalActivity: { ...s.rivalActivity, lastEra: 6 } });
  const isVictoryMoonshot = (id: string | null): boolean => id !== null && (nodeOf(id).moonshot?.victory ?? null) !== null;

  it('off by default: 1,000 era-6 weeks, no rival targets or owns a victory moonshot', () => {
    const r = advancedRival('r1', 'blitzscaler', 6, { cash: 1e15, nextPlanTick: 0 });
    const s0 = era6(world([r]));
    const out = rivalWeeks(s0, 1000, ctxFor(s0));
    const after = rivalOf(out, 'r1');
    expect(after.status).toBe('active');
    expect(Object.keys(after.owned).some(isVictoryMoonshot)).toBe(false);
    expect(Object.values(after.targets).some(isVictoryMoonshot)).toBe(false);
  });

  it('on and sure: the rival achieves AGI; the player completing it later gets its effects but no victory', () => {
    const bal = balanceWith({ ...FAST, moonshotAttemptChance: 100 });
    const r = advancedRival('r1', 'incumbent', 6, { cash: 1e15, nextPlanTick: 0 }, sure);
    const s0 = era6(world([r], { data: sure, balance: bal }));
    const ctx = ctxFor(s0, bal, sure);
    let s = s0;
    while (rivalOf(s, 'r1').owned[AGI] === undefined && s.tick < 30) s = rivalWeeks(s, 1, ctx);
    expect(rivalOf(s, 'r1').owned[AGI]).toBeDefined();
    expect(s.research.observed[AGI]).toBe(rivalOf(s, 'r1').owned[AGI]);
    expect(s.log.some((l) => l.kind === 'warning' && l.text.includes('Artificial General Intelligence'))).toBe(true);

    // The player owns the prerequisites and finishes AGI this week (sure success).
    const node = nodeOf(AGI, sure);
    const owned: Record<string, number> = { ...s.research.owned };
    for (const n of sure.techTree) if (n.era <= 6 && n.type !== 'moonshot' && n.type !== 'doctrine') owned[n.id] = 0;
    const player: GameState = {
      ...s,
      research: { ...s.research, owned, queue: [AGI], progress: { [AGI]: 1e30 }, banks: { hardware: 1e30, software: 1e30, networking: 1e30, data: 1e30, design: 1e30 } },
    };
    const researcher = makeEmployee({ id: 'res', role: 'researcher', skill: 60, assignment: { kind: 'research', discipline: node.discipline } });
    const out = researchSystem(withCompany(player, { staff: [...player.company.staff, researcher] }), ctx);
    expect(out.research.owned[AGI]).toBeDefined();
    expect(out.research.victoryMoonshot).toBeNull();
    expect(out.log.some((l) => l.text.includes('a rival got there first'))).toBe(true);
  });
});

// --- player actions ------------------------------------------------------------------------------------------------

describe('§8.13 new-category rotation (M18)', () => {
  const era4 = (s: GameState): GameState => ({ ...s, world: { ...s.world, era: 4, eraProgress: 0 }, rivalActivity: { ...s.rivalActivity, lastEra: 4 } });
  const OFF = balanceWith({ rotate: { ...B.rotate, prefMin: 2 } });
  const plan = (r: RivalState, balance: Balance = RICH): RivalState => {
    const s = era4(world([r], { balance }));
    return rivalOf(rivalsSystem(s, ctxFor(s, balance)), 't');
  };
  /**
   * Gives every product the design the rival would build now (copied from the new versions planning proposes,
   * rotation off), so in the tests below planning neither re-versions nor updates: only rotation can act.
   */
  function settled(r: RivalState): RivalState {
    let cur = r;
    for (let k = 0; k < 2 * cur.products.length; k++) {
      const next = plan(cur, OFF).products.filter((p) => p.predecessorId !== null);
      if (next.length === 0) return cur;
      cur = { ...cur, products: cur.products.map((p) => next.find((n) => n.predecessorId === p.id) ? { ...p, componentIds: next.find((n) => n.predecessorId === p.id)?.componentIds ?? p.componentIds } : p) };
    }
    return cur;
  }
  /** A full Titan: 7 PCs (revenue 1,000…7,000/week) + one console (revenue 0, a platform). */
  function fullTitan(products?: RivalProduct[]): RivalState {
    const segs = ['home', 'gamers', 'students', 'creators', 'hobbyist', 'enterprise', 'smb'];
    const ps = products ?? [
      ...segs.map((seg, k) =>
        makeRivalProduct({ id: `pc${k}`, categoryId: 'pc', targetSegmentId: seg, shareSlow: 0.5, last: { ...makeRivalProduct({ id: 'x' }).last, revenue: 1000 * (k + 1) } }),
      ),
      makeRivalProduct({ id: 'con', categoryId: 'console', targetSegmentId: 'gamers', shareSlow: 0.5 }),
    ];
    return settled(advancedRival('t', 'hardwareTitan', 4, { nextPlanTick: 0, products: ps.map((p) => ({ ...p, ownerId: 't' })) }));
  }

  it('a full Titan owning hw_smartphone retires its weakest non-platform product and starts a smartphone', () => {
    const r0 = fullTitan();
    expect(r0.owned.hw_smartphone).toBeDefined();
    expect(r0.products).toHaveLength(B.arch.hardwareTitan.maxProducts);
    expect(plan(r0, OFF).products).toHaveLength(r0.products.length); // settled: rotation off → no change
    const r1 = plan(r0);
    expect(r1.products.find((p) => p.categoryId === 'smartphone')?.status).toBe('development');
    expect(r1.products.some((p) => p.id === 'pc0')).toBe(false); // lowest revenue (1,000/week)
    expect(r1.products.some((p) => p.id === 'con')).toBe(true); // revenue 0, but a platform
    expect(r1.products).toHaveLength(B.arch.hardwareTitan.maxProducts);
  });

  it('no rotation when the preference is below rotate.prefMin', () => {
    const r1 = plan(fullTitan(), OFF);
    expect(r1.products.some((p) => p.categoryId === 'smartphone')).toBe(false);
    expect(r1.products.some((p) => p.id === 'pc0')).toBe(true);
  });

  it('only listed kinds rotate: with rotate.kinds = [software, service] the Titan does not start a smartphone', () => {
    const r1 = plan(fullTitan(), balanceWith({ rotate: { ...B.rotate, kinds: ['software', 'service'] } }));
    expect(r1.products.some((p) => p.categoryId === 'smartphone')).toBe(false);
    expect(r1.products.some((p) => p.id === 'pc0')).toBe(true);
  });

  it('no victim (every non-platform product younger than retireMinWeeks) → nothing retired, no smartphone', () => {
    const r0 = fullTitan();
    const young = { ...r0, products: r0.products.map((p) => ({ ...p, launchedTick: -B.retireMinWeeks + 1 })) };
    const r1 = plan(young);
    expect(r1.products.some((p) => p.categoryId === 'smartphone')).toBe(false);
    expect(r1.products.map((p) => p.id)).toEqual(young.products.map((p) => p.id));
  });

  it('a Titan that already sells a smartphone does not rotate', () => {
    const r0 = fullTitan();
    const ps = r0.products.map((p) => (p.id === 'pc6' ? { ...p, categoryId: 'smartphone', targetSegmentId: 'home' } : p));
    const withPhone = settled({ ...r0, products: ps });
    expect(plan(withPhone).products.map((p) => p.id)).toEqual(withPhone.products.map((p) => p.id));
  });
});

describe('poachFromRival', () => {
  it('charges the fee, adds a short-lived candidate, costs the rival momentum and earns a grudge; then a cooldown', () => {
    const s0 = world([rival('inc', 'incumbent', { cooldownUntil: { ...makeRival('x', []).cooldownUntil, playerPoach: 0 } })]);
    const ctx = ctxFor(s0);
    const q = poachQuote(s0, 'inc', 'engineer', ctx);
    expect(q.blocked).toBeNull();
    expect(q.fee).toBeCloseTo(B.playerPoach.feeWeeks * q.askSalary, 6);
    const res = applyAction(s0, { type: 'poachFromRival', rivalId: 'inc', role: 'engineer' }, ctx);
    expect(res.error).toBeNull();
    const s = res.state;
    expect(s.company.cash).toBeCloseTo(s0.company.cash - q.fee, 6);
    const cand = s.company.candidates.at(-1);
    expect(cand?.role).toBe('engineer');
    expect(cand?.expiresTick).toBe(s0.tick + B.playerPoach.lifeWeeks);
    expect(cand?.specialty).not.toBeNull();
    const r = rivalOf(s, 'inc');
    expect(r.rpBoost).toBeCloseTo(-B.playerPoach.rpLoss, 9);
    expect(r.grudge).toBe(B.grudge.poach);
    expect(r.cooldownUntil.playerPoach).toBe(s0.tick + B.playerPoach.cooldown);
    const again = applyAction(s, { type: 'poachFromRival', rivalId: 'inc', role: 'engineer' }, ctx);
    expect(again.error).toMatch(/recently poached/);
    expect(applyAction(s0, { type: 'poachFromRival', rivalId: 'nobody', role: 'engineer' }, ctx).error).not.toBeNull();
  });
});

// --- selectors ------------------------------------------------------------------------------------------------------

describe('selectors', () => {
  it('rivalList: active rivals by threat, then ended ones; views carry labels, bands and moves', () => {
    let s = createGame({ seed: 9, difficulty: 'hard' }, gameData, RICH);
    const ctx = ctxFor(s);
    for (let t = 0; t < 120; t++) s = step(s, [], ctx);
    const dead = { ...(s.rivals[0] as RivalState), status: 'dead' as const, endedTick: s.tick, products: [] };
    s = { ...s, rivals: [dead, ...s.rivals.slice(1)] };
    const list = rivalList(s);
    expect(list).toHaveLength(s.rivals.length);
    expect(list.at(-1)?.id).toBe(dead.id);
    const active = list.filter((v) => v.status === 'active');
    for (let k = 1; k < active.length; k++) expect((active[k - 1] as (typeof active)[number]).threat.score).toBeGreaterThanOrEqual((active[k] as (typeof active)[number]).threat.score);
    for (const v of list) {
      expect(v.label.length).toBeGreaterThan(0);
      expect(['distressed', 'tight', 'healthy', 'rich']).toContain(v.cashBand);
      expect(['low', 'medium', 'high', 'severe']).toContain(v.threat.level);
      for (const m of v.recentMoves) expect(m.rivalId).toBe(v.id);
    }
    expect(list.at(-1)?.threat.score).toBe(0);
    const d = rivalDetail(s, active[0]?.id ?? '');
    expect(d?.products.length).toBe((s.rivals.find((r) => r.id === active[0]?.id) as RivalState).products.length);
    expect(rivalDetail(s, 'nope')).toBeNull();
    const feed = rivalMoves(s, 5);
    expect(feed.length).toBeLessThanOrEqual(5);
    for (let k = 1; k < feed.length; k++) expect((feed[k - 1] as (typeof feed)[number]).tick).toBeGreaterThanOrEqual((feed[k] as (typeof feed)[number]).tick);
    expect(rivalMoves(s, 50, ['founded']).every((m) => m.kind === 'founded' && m.rivalName.length > 0)).toBe(true);
  });

  it('cash bands: distressed when out of cash or under 13 weeks of runway, rich with lots of cash', () => {
    const burning = { spend: { rd: 0, dev: 0, marketing: 0, sales: 0, fulfillment: 0, overhead: 0, total: 1000 }, revenueEma: 0, cogsEma: 0 };
    const s = world([
      rival('broke', 'incumbent', { ...burning, cash: 5000 }),
      rival('tight', 'incumbent', { ...burning, cash: 20_000 }),
      rival('ok', 'incumbent', { ...burning, cash: 100_000 }),
      rival('rich', 'incumbent', { cash: 1e9 }),
    ]);
    const band = (id: string): string | undefined => rivalDetail(s, id)?.cashBand;
    expect(band('broke')).toBe('distressed');
    expect(band('tight')).toBe('tight');
    expect(band('ok')).toBe('healthy');
    expect(band('rich')).toBe('rich');
  });

  it('pendingOffers: text filled, choices with availability and a cash hint, weeks left', () => {
    const star = makeEmployee({ id: 'e1', name: 'Ada', role: 'engineer', skill: 85, loyalty: 10, salary: 500 });
    const bal = balanceWith({ poachBase: 100 });
    const s0 = world([rival('inc', 'incumbent', { name: 'Initech', cooldownUntil: { ...makeRival('x', []).cooldownUntil, poach: 0 } })], { balance: bal });
    const s1 = withCompany(s0, { staff: [...s0.company.staff, star] });
    const c1 = ctxFor(s1, bal);
    // Rivals queue the offer; the events step makes it pending; the clock advances.
    const s = { ...eventsSystem(rivalsSystem(s1, c1), c1), tick: s1.tick + 1 };
    const views = pendingOffers(s, { data: gameData, balance: bal, diff: DIFFICULTY.normal });
    expect(views).toHaveLength(1);
    const v = views[0];
    expect(v?.rivalName).toBe('Initech');
    expect(v?.text).toContain('Initech');
    expect(v?.text).toContain('Ada');
    expect(v?.text).not.toContain('{');
    expect(v?.pending).toBe(true);
    expect(v?.weeksLeft).toBe(BALANCE.events.autoResolveWeeks - 1);
    expect(v?.choices.length).toBe(3);
    expect(v?.choices[0]?.available).toBe(true);
  });
});

// --- saves -----------------------------------------------------------------------------------------------------------

describe('saves', () => {
  it('a save without rival fields loads with defaults; rival caches are rebuilt from owned', () => {
    let s = createGame({ seed: 2, difficulty: 'hard' }, gameData, RICH);
    const ctx = ctxFor(s);
    for (let t = 0; t < 30; t++) s = step(s, [], ctx);
    const raw = JSON.parse(serialize(s)) as Record<string, unknown> & { rivals: Record<string, unknown>[] };
    delete raw.rivalActivity;
    for (const r of raw.rivals) {
      delete r.cooldownUntil;
      delete r.stats;
      delete r.moonshotCooldown;
      delete r.modifiers;
      delete r.unlocked;
    }
    const filled = applySaveDefaults(raw) as unknown as GameState;
    expect(filled.rivalActivity).toEqual({ moves: [], lastEra: s.world.era });
    for (const r of filled.rivals) {
      expect(r.cooldownUntil.priceWar).toBe(0);
      expect(r.stats.launched).toBe(0);
      expect(r.moonshotCooldown).toEqual({});
    }
    const loaded = deserialize(JSON.stringify(raw), gameData);
    for (const [k, r] of loaded.rivals.entries()) {
      const orig = s.rivals[k] as RivalState;
      expect(r.unlocked).toEqual(orig.unlocked);
      expect(r.modifiers).toEqual(orig.modifiers);
    }
    // The loaded game keeps running.
    expect(() => step(loaded, [], ctxFor(loaded))).not.toThrow();
  });
});

// --- M4 review fixes ---------------------------------------------------------------------------------------------

describe('M4 review fixes', () => {
  it('rivalCount 0: no rivals at setup and no entrants when the era changes', () => {
    const none = { ...DIFFICULTY, normal: { ...DIFFICULTY.normal, rivalCount: 0 } };
    const s0 = createGame({ seed: 8, difficulty: 'normal' }, gameData, RICH, none);
    expect(s0.rivals).toHaveLength(0);
    const before = { ...s0, world: { ...s0.world, era: 2 } };
    const after = rivalsSystem(before, makeContext(before, gameData, RICH, none));
    expect(after.rivals).toHaveLength(0);
    expect(after.rivalActivity.lastEra).toBe(2);
  });

  it('the next-target memo respects a lock added without new owned nodes', () => {
    const r0 = rival('a', 'incumbent');
    const s0 = world([r0]);
    const ctx = ctxFor(s0);
    const first = rivalOf(rivalsSystem(s0, ctx), 'a').targets.hardware;
    if (first === null) throw new Error('no hardware target');
    // Same `owned` object (the memo key), but the target is now locked out (e.g. by a sibling doctrine).
    const r1: RivalState = { ...r0, locked: { ...r0.locked, [first]: 'other' } };
    const next = rivalOf(rivalsSystem({ ...s0, rivals: [r1] }, ctx), 'a').targets.hardware;
    expect(next).not.toBe(first);
  });

  it('contested picks rotate between rivals by tick instead of always favouring the first one', () => {
    const forced = balanceWith({ poachBase: 100 });
    const cd = { ...makeRival('x', []).cooldownUntil, poach: 0 };
    const s0 = world([rival('a', 'incumbent', { cooldownUntil: cd }), rival('b', 'incumbent', { cooldownUntil: cd })], { balance: forced });
    const star = makeEmployee({ id: 'e1', name: 'Ada', role: 'engineer', skill: 85, loyalty: 10, salary: 500 });
    const s = withCompany(s0, { staff: [...s0.company.staff, star] });
    const ctx = ctxFor(s, forced);
    const winners: string[] = [];
    for (let t = 0; t < 6; t++) {
      // One star and both rivals sure to poach: only the rival that acts first this week makes the offer.
      const offers = waitingOffers(rivalsSystem({ ...s, tick: t }, ctx).events);
      expect(offers).toHaveLength(1);
      winners.push(offers[0]?.params.rivalId ?? '');
    }
    expect(winners.filter((id) => id === 'a')).toHaveLength(3);
    expect(winners.filter((id) => id === 'b')).toHaveLength(3);
    // Deterministic: the same week gives the same winner.
    expect(waitingOffers(rivalsSystem({ ...s, tick: 4 }, ctx).events)[0]?.params.rivalId).toBe(winners[4]);
  });

  it('a lifecycle update is booked in spend.dev and spend.total; cash moves by exactly the booked spend', () => {
    const product = makeRivalProduct({
      id: 'rp1',
      categoryId: 'kit_computer',
      targetSegmentId: 'hobbyist',
      componentIds: ['cpu_8bit', 'mem_sram_4k'],
      price: 600,
      unitCost: 100,
      devRequired: 1e6,
      freshness: B.updateFresh / 2,
      launchedTick: 0,
      shareSlow: 1,
    });
    const r0 = rival('a', 'incumbent', { nextPlanTick: 0, products: [{ ...product, ownerId: 'a' }] });
    const s0 = world([r0]);
    const ctx = ctxFor(s0);
    const r1 = rivalOf(rivalsSystem(s0, ctx), 'a');
    expect(r1.products.find((p) => p.id === 'rp1')?.freshness).toBeGreaterThan(product.freshness);
    const sp = r1.spend;
    expect(sp.total).toBeCloseTo(sp.rd + sp.dev + sp.marketing + sp.sales + sp.fulfillment + sp.overhead, 3);
    const net = product.last.revenue + product.last.feeRevenue - product.last.cogs;
    expect(r1.cash).toBeCloseTo(r0.cash + net - sp.total, 3);
    // Without the update the same week books exactly the update cost less.
    const fresh = rivalOf(rivalsSystem({ ...s0, rivals: [{ ...r0, products: [{ ...product, ownerId: 'a', freshness: 1 }] }] }, ctx), 'a');
    expect(sp.dev).toBeGreaterThan(fresh.spend.dev);
    expect(sp.total - fresh.spend.total).toBeCloseTo(sp.dev - fresh.spend.dev, 3);
    expect(r0.cash - r1.cash - (r0.cash - fresh.cash)).toBeCloseTo(sp.dev - fresh.spend.dev, 3);
  });
});

describe('difficulty scaling of rivals (Story < Normal < Hard < Brutal)', () => {
  const LEVELS: Difficulty[] = ['story', 'normal', 'hard', 'brutal'];
  const increasing = (xs: number[]): boolean => xs.every((x, k) => k === 0 || x > (xs[k - 1] as number));

  it('the table: competence, cash and aggression strictly increase; rival count never decreases', () => {
    for (const key of ['rivalCompetence', 'rivalCashMult', 'rivalAggressionMult'] as const) {
      expect(increasing(LEVELS.map((d) => DIFFICULTY[d][key])), key).toBe(true);
    }
    const counts = LEVELS.map((d) => DIFFICULTY[d].rivalCount);
    expect(counts.every((c, k) => k === 0 || c >= (counts[k - 1] as number))).toBe(true);
    expect(counts[0]).toBeLessThan(counts[3] as number);
  });

  it('setup: rival count follows the level and the same archetype starts with more cash (Brutal eases in from Normal)', () => {
    const games = LEVELS.map((d) => createGame({ seed: 5, difficulty: d }, gameData, RICH));
    // economy.md §9: a row with easeInWeeks starts from the Normal row's rival count and cash.
    games.forEach((g, k) => expect(g.rivals).toHaveLength(easedDifficulty(DIFFICULTY[LEVELS[k] as Difficulty], 0).rivalCount));
    expect(DIFFICULTY.brutal.easeInWeeks).toBeGreaterThan(0);
    expect(games[3]?.rivals).toHaveLength(DIFFICULTY.normal.rivalCount);
    const cash = games.map((g) => g.rivals.find((r) => r.archetype === 'incumbent')?.cash ?? 0);
    expect(increasing(cash.slice(0, 3))).toBe(true);
    expect(cash[3]).toBeCloseTo(cash[1] as number, 6);
  });

  it('competence: the same rival researches and develops faster', () => {
    const r = rival('a', 'incumbent');
    const out = LEVELS.map((d) => {
      const s = world([r], { difficulty: d });
      return rivalOf(rivalsSystem(s, ctxFor(s)), 'a');
    });
    const rp = out.map((x) => Object.values(x.rpRate).reduce((n, v) => n + v, 0));
    expect(increasing(rp)).toBe(true);
    expect(increasing(out.map((x) => x.dpRate))).toBe(true);
  });

  it('aggression: over the same 300 rng streams, price wars start more often', () => {
    const tuned = balanceWith({}, { incumbent: { priceWar: 0.4 } });
    const cd = { ...makeRival('x', []).cooldownUntil, priceWar: 0 };
    const product = makeRivalProduct({
      id: 'rp1',
      categoryId: 'kit_computer',
      targetSegmentId: 'hobbyist',
      componentIds: ['cpu_8bit', 'mem_sram_4k'],
      price: 600,
      unitCost: 100,
      last: { ...liveProduct({ id: 'x' }).last, shareBySegment: { hobbyist: 0.05 } },
    });
    const r = rival('inc', 'incumbent', { cooldownUntil: cd, products: [{ ...product, ownerId: 'inc' }] });
    const wars = LEVELS.map((d) => {
      const s = world([r], { difficulty: d, balance: tuned, products: [playerHit({ price: 500 }, 0.3)] });
      const ctx = ctxFor(s, tuned);
      let n = 0;
      for (let k = 0; k < 300; k++) n += rivalOf(rivalsSystem({ ...s, rng: seedRngState(1000 + k) }, ctx), 'inc').stats.priceWars;
      return n;
    });
    expect(increasing(wars)).toBe(true);
  });
});
