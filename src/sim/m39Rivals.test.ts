// M39 D (docs/specs/m39-living-market.md §D): rivals react. D1 fast-follow trigger, D2 the announcement (let them come,
// lock in the channel, pay them to stay out), D3 per-archetype capacity and scale ceilings, D4 the Dominance clock armed
// by market position. Spec tests (1)–(6) for D and (7)–(9) for D4, plus save v9 and determinism.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import type { RivalArchBalance } from '../data/balance';
import { createGame, makeContext, step } from './index';
import { awarenessDrivers, buildMarketView, constUtility, utilityParts } from './market';
import { techIndex } from './research';
import { RIVAL_ARCHETYPES, rivalIndex, withNodes } from './rivalCore';
import { resolveOffer, waitingOffers } from './rivalOffers';
import { followThreats, pendingOffers } from './rivalSelectors';
import { migrate, SAVE_VERSION } from './save';
import { eraScale } from './scale';
import { liveProduct, makeRival, makeRivalProduct, useNeutralNormalDifficulty } from './test-utils';
import { followAdmits, followWeight, rivalsSystem } from './systems/rivals';
import { dominanceArmed, nextDominanceArm, nextDominanceWeeks, victoryMetrics } from './systems/victory';
import type { Balance, GameState, ProductState, RivalArchetype, RivalState, TechNode, TickContext } from './types';

useNeutralNormalDifficulty();

type ArchOver = Partial<Record<RivalArchetype, Partial<RivalArchBalance>>>;
type FollowOver = Partial<Balance['rivals']['follow']>;

/** BALANCE with a rich player, fast follows on (weeks 26 unless overridden) and per-archetype overrides. */
function balanceWith(follow: FollowOver = {}, arch: ArchOver = {}, rivals: Partial<Balance['rivals']> = {}): Balance {
  const R = BALANCE.rivals;
  const archAll = { ...R.arch } as Record<RivalArchetype, RivalArchBalance>;
  for (const k of RIVAL_ARCHETYPES) archAll[k] = { ...R.arch[k], ...arch[k] };
  return {
    ...BALANCE,
    economy: { ...BALANCE.economy, startCash: 1e10 },
    rivals: { ...R, ...rivals, follow: { ...R.follow, weeks: 26, ...follow }, arch: archAll as Balance['rivals']['arch'] },
  };
}

const ON = balanceWith();
const F = ON.rivals.follow;
const STARTING = gameData.techTree.filter((n) => n.starting);
const nodeOf = (id: string): TechNode => techIndex(gameData).byId.get(id) as TechNode;

/** An inert rival (never plans, no reactions) owning the starting nodes, follow cooldown off. */
function rival(id: string, archetype: RivalArchetype, over: Partial<RivalState> = {}): RivalState {
  return withNodes(makeRival(id, [], { archetype, ...over }), STARTING, 0, gameData);
}

/** A live player kit computer earning `revenue` a week in the hobbyist pool. */
function hit(over: Partial<ProductState> = {}, revenue = 1e6): ProductState {
  return liveProduct({
    id: 'p1',
    name: 'Garage One',
    categoryId: 'kit_computer',
    componentIds: ['cpu_8bit', 'mem_sram_4k'],
    targetSegmentId: 'hobbyist',
    price: 600,
    launchedTick: -100,
    quality: 60,
    last: { ...liveProduct({ id: 'x' }).last, shareBySegment: { hobbyist: 0.05 }, revenue },
    ...over,
  });
}

function world(rivals: RivalState[], products: ProductState[], balance: Balance = ON): GameState {
  const s = createGame({ seed: 1, difficulty: 'normal' }, gameData, balance);
  return { ...s, rivals, products, company: { ...s.company, cash: 1e10 }, research: { ...s.research, observed: {} } };
}

/** Only the rivals step, `n` weeks (no market: products' `last` stays as given). */
function rivalWeeks(s: GameState, n: number, ctx: TickContext): GameState {
  let out = s;
  for (let k = 0; k < n; k++) out = { ...rivalsSystem(out, ctx), tick: out.tick + 1 };
  return out;
}

const rivalOf = (s: GameState, id: string): RivalState => s.rivals.find((r) => r.id === id) as RivalState;
const prodOf = (s: GameState, id = 'p1'): ProductState => s.products.find((p) => p.id === id) as ProductState;
const followsOf = (s: GameState) => s.rivals.flatMap((r) => r.products.filter((p) => p.followOf !== null).map((p) => ({ rival: r.id, p })));

// --- (1) D3 diagnosis: capacity ceilings by archetype ---------------------------------------------------------------

describe('M39 D3: per-archetype capacity and scale ceilings', () => {
  /** A Hard game played four years with no player actions (rivals on their own), with the given archetype knobs. */
  function at1982(arch: ArchOver): { s: GameState; balance: Balance } {
    // The default economy (a rich player changes which rivals survive to 1982).
    const balance: Balance = { ...balanceWith({ weeks: 0 }, arch), economy: BALANCE.economy };
    let s = createGame({ seed: 3, difficulty: 'hard' }, gameData, balance);
    const ctx = makeContext(s, gameData, balance);
    while (s.tick < 4 * BALANCE.time.weeksPerYear) s = step(s, [], ctx);
    return { s, balance };
  }
  const ceilingOf = (s: GameState, r: RivalState, balance: Balance): number => {
    let size = 0;
    for (const id in s.market.segments) size += s.market.segments[id]?.size ?? 0;
    return (balance.rivals.arch[r.archetype].capMaxShare * size) / balance.time.weeksPerYear;
  };
  const SAME: ArchOver = Object.fromEntries(RIVAL_ARCHETYPES.map((a) => [a, { capMaxShare: 0.15, scaleMax: 2.5 }]));
  const SPEC: ArchOver = {
    incumbent: { capMaxShare: 0.22, scaleMax: 3.0 },
    hardwareTitan: { capMaxShare: 0.18, scaleMax: 2.8 },
    blitzscaler: { capMaxShare: 0.15, scaleMax: 2.5 },
    fastFollower: { capMaxShare: 0.12, scaleMax: 2.2 },
    openCollective: { capMaxShare: 0.08, scaleMax: 2.0 },
  };

  it('(1) one shared ceiling (0.15): by 1982 at least 3 rivals sit within 1% of it; per-archetype ceilings differ', () => {
    const same = at1982(SAME);
    const pinned = same.s.rivals.filter((r) => r.status === 'active' && Math.abs(r.capacity / ceilingOf(same.s, r, same.balance) - 1) < 0.01);
    expect(pinned.length).toBeGreaterThanOrEqual(3);
    const spec = at1982(SPEC);
    const active = spec.s.rivals.filter((r) => r.status === 'active');
    for (const r of active) expect(r.capacity, r.id).toBeLessThanOrEqual(ceilingOf(spec.s, r, spec.balance) * (1 + 1e-9));
    const top = active.filter((r) => Math.abs(r.capacity / ceilingOf(spec.s, r, spec.balance) - 1) < 0.01);
    // Rivals at their ceiling now hold different capacities by archetype.
    const byArch = new Map(top.map((r) => [r.archetype, r.capacity]));
    expect(byArch.size).toBeGreaterThanOrEqual(2);
    const caps = [...byArch.values()].sort((a, b) => a - b);
    expect((caps[caps.length - 1] as number) / (caps[0] as number)).toBeGreaterThan(1.01);
  });

  it('scale clamps at the archetype scaleMax', () => {
    const balance = balanceWith({ weeks: 0 }, { incumbent: { scaleMax: 3 }, openCollective: { scaleMax: 2 } });
    const rich = { revenueEma: 1e15, cash: 1e15 };
    const s = world([rival('inc', 'incumbent', rich), rival('oc', 'openCollective', rich)], [], balance);
    const out = rivalWeeks(s, 1, makeContext(s, gameData, balance));
    expect(rivalOf(out, 'inc').scale).toBe(3);
    expect(rivalOf(out, 'oc').scale).toBe(2);
  });
});

// --- (2) D1 the trigger ------------------------------------------------------------------------------------------

describe('M39 D1: fast-follow trigger', () => {
  const rivals = (): RivalState[] => [rival('inc', 'incumbent'), rival('ff', 'fastFollower'), rival('bz', 'blitzscaler'), rival('oc', 'openCollective')];

  it('followOn admits by kind / b2b; weight = follow × max(catPref, prefFloor) × (1 + grudge / grudgeRef)', () => {
    const kit = gameData.categories.find((c) => c.id === 'kit_computer');
    if (!kit) throw new Error('kit_computer');
    expect(followAdmits('any', kit)).toBe(true);
    expect(followAdmits('hardware', kit)).toBe(kit.kind === 'hardware');
    expect(followAdmits('software', kit)).toBe(kit.kind === 'software');
    expect(followAdmits('b2b', kit)).toBe(kit.b2b);
    const B = ON.rivals;
    expect(followWeight({ archetype: 'fastFollower', grudge: 0 }, kit, 0.1, B)).toBeCloseTo(B.arch.fastFollower.follow * F.prefFloor, 12);
    expect(followWeight({ archetype: 'fastFollower', grudge: 50 }, kit, 0.8, B)).toBeCloseTo(B.arch.fastFollower.follow * 0.8 * (1 + 50 / B.grudgeRef), 12);
  });

  it('(2) revenue ≥ bar and no rival in the category: 25 weeks → none; the 26th → exactly one follower, the argmax', () => {
    const s = world(rivals(), [hit()]);
    const ctx = makeContext(s, gameData, ON);
    const w25 = rivalWeeks(s, 25, ctx);
    expect(prodOf(w25).uncontestedWeeks).toBe(25);
    expect(followsOf(w25)).toHaveLength(0);
    const w26 = rivalWeeks(w25, 1, ctx);
    const follows = followsOf(w26);
    expect(follows).toHaveLength(1);
    // The formula's argmax over the four (ties by array order).
    const kit = gameData.categories.find((c) => c.id === 'kit_computer');
    if (!kit) throw new Error('kit_computer');
    const defs = rivalIndex(gameData).defs;
    let best = '';
    let bestW = 0;
    for (const r of w25.rivals) {
      const wgt = followWeight(r, kit, defs.get(r.archetype)?.categoryPrefs.kit_computer ?? 0, ON.rivals);
      if (wgt > bestW) {
        best = r.id;
        bestW = wgt;
      }
    }
    expect(follows[0]?.rival).toBe(best);
    const entry = follows[0]?.p;
    expect(entry?.status).toBe('development');
    expect(entry?.categoryId).toBe('kit_computer');
    expect(entry?.targetSegmentId).toBe('hobbyist');
    expect(entry?.qualityTarget).toBe(ON.rivals.arch[rivalOf(w26, best).archetype].quality);
    expect(entry?.basePrice).toBeCloseTo(600 * ON.rivals.arch[rivalOf(w26, best).archetype].copyPriceMult, 9);
    expect(entry?.readyTick).toBe(w25.tick + Math.round(F.leadWeeks / ctx.diff.rivalCompetence));
    const p = prodOf(w26);
    expect(p.uncontestedWeeks).toBe(0);
    expect(p.followedBy).toBe(best);
    // The announcement is queued with the weeks to launch.
    const o = waitingOffers(w26.events).find((x) => x.eventId === 'rival_follow_announce');
    expect(o?.params.rivalId).toBe(best);
    expect(o?.params.productId).toBe('p1');
    expect(o?.params.amount).toBe((entry?.readyTick ?? 0) - w25.tick);
    // At most one pending follow: the category is contested now, the count stays 0.
    const later = rivalWeeks(w26, 40, ctx);
    expect(followsOf(later)).toHaveLength(1);
    expect(prodOf(later).uncontestedWeeks).toBe(0);
  });

  it('under the revenue bar, or with a rival product in the category, the count stays 0', () => {
    const bar = F.minRev * eraScale(1, ON);
    const low = world(rivals(), [hit({}, bar * 0.99)]);
    expect(prodOf(rivalWeeks(low, 30, makeContext(low, gameData, ON))).uncontestedWeeks).toBe(0);
    const theirs = makeRivalProduct({ id: 'rk', categoryId: 'kit_computer', targetSegmentId: 'home' });
    const busy = world([rival('ff', 'fastFollower', { products: [{ ...theirs, ownerId: 'ff' }] })], [hit()]);
    const out = rivalWeeks(busy, 30, makeContext(busy, gameData, ON));
    expect(prodOf(out).uncontestedWeeks).toBe(0);
    expect(followsOf(out)).toHaveLength(0);
  });

  it('follow.weeks 0 is off: no counting, no follows', () => {
    const off = balanceWith({ weeks: 0 });
    const s = world(rivals(), [hit()], off);
    const out = rivalWeeks(s, 60, makeContext(s, gameData, off));
    expect(prodOf(out).uncontestedWeeks).toBe(0);
    expect(followsOf(out)).toHaveLength(0);
  });

  it('(3) a full portfolio retires its weakest non-platform product; the count is unchanged', () => {
    const max = ON.rivals.arch.fastFollower.maxProducts;
    const own = Array.from({ length: max }, (_, k) =>
      makeRivalProduct({
        id: `rp${String(k)}`,
        ownerId: 'ff',
        categoryId: k === 0 ? 'game' : 'hobby_software',
        targetSegmentId: 'home',
        launchedTick: -500,
        last: { ...makeRivalProduct({ id: 'z' }).last, revenue: 1000 + k * 100 },
      }),
    );
    const s = world([rival('ff', 'fastFollower', { products: own })], [hit()]);
    const out = rivalWeeks(s, 26, makeContext(s, gameData, ON));
    const ff = rivalOf(out, 'ff');
    expect(ff.products).toHaveLength(max);
    expect(ff.products.some((p) => p.id === 'rp0')).toBe(false);
    expect(ff.products.some((p) => p.followOf === 'p1')).toBe(true);
  });
});

// --- (4)/(5) D2 the announcement ------------------------------------------------------------------------------------

describe('M39 D2: the announcement', () => {
  /** A follow announced by a lone rival of `archetype`; returns the state the week it is queued. */
  function announced(archetype: RivalArchetype = 'fastFollower', balance: Balance = ON, product: Partial<ProductState> = {}): { s: GameState; ctx: TickContext } {
    const s = world([rival('r1', archetype, { cash: 1e6 })], [hit(product)], balance);
    const ctx = makeContext(s, gameData, balance);
    return { s: rivalWeeks(s, 26, ctx), ctx };
  }
  const offerOf = (s: GameState) => {
    const o = waitingOffers(s.events).find((x) => x.eventId === 'rival_follow_announce');
    if (!o) throw new Error('no announcement');
    return o;
  };
  const productRev = (p: ProductState): number => p.last.revenue + p.last.feeRevenue;

  it('choice 0 (let them come) changes nothing; the entrant ships at readyTick with normal launch buzz', () => {
    const { s, ctx } = announced();
    const res = resolveOffer(s, offerOf(s).id, 0, ctx);
    expect(res.error).toBeNull();
    expect(res.state.company.cash).toBe(s.company.cash);
    expect(followsOf(res.state)[0]?.p.followLocked).toBe(false);
  });

  it('(4) lock: cash −6 × weekly revenue; the entrant launches at awarenessMin with no buzz; +0.3 utility for 52 weeks after', () => {
    const { s, ctx } = announced();
    const rev = productRev(prodOf(s));
    const view = pendingOffers(s, ctx).find((o) => o.kind === 'follow');
    expect(view?.choices[1]?.available).toBe(true);
    expect(view?.choices[1]?.cashHint).toBeCloseTo(-F.lockCostWeeks * rev, 6);
    const res = resolveOffer(s, offerOf(s).id, 1, ctx);
    expect(res.error).toBeNull();
    expect(res.state.company.cash).toBeCloseTo(s.company.cash - F.lockCostWeeks * rev, 6);
    const entry = followsOf(res.state)[0]?.p;
    expect(entry?.followLocked).toBe(true);
    // Give the entrant all the development it needs and advance to its launch.
    const fast: GameState = {
      ...res.state,
      rivals: res.state.rivals.map((r) => ({ ...r, products: r.products.map((p) => (p.id === entry?.id ? { ...p, devRequired: 0 } : p)) })),
    };
    let out = fast;
    while (followsOf(out)[0]?.p.status !== 'live' && out.tick < fast.tick + 200) out = rivalWeeks(out, 1, ctx);
    const launched = followsOf(out)[0]?.p;
    expect(launched?.status).toBe('live');
    expect(launched?.awareness).toBe(ON.market.awarenessMin);
    const launchTick = launched?.launchedTick ?? -1;
    expect(launchTick).toBeGreaterThanOrEqual(entry?.readyTick ?? 0);
    expect(prodOf(out).lockUntil).toBe(launchTick + F.lockWeeks);
    // Market view: the entrant has no launch buzz; the player product carries +lockUtility in its target pool only.
    const mv = buildMarketView({ ...out, tick: launchTick + 1 }, gameData, ON);
    const theirs = mv.byId.get(launched?.id ?? '');
    const mine = mv.byId.get('p1');
    if (!theirs || !mine) throw new Error('entries');
    expect(theirs.noBuzz).toBe(true);
    expect(awarenessDrivers(mv, theirs, ON).buzz).toBe(0);
    expect(mine.lockBonus).toBe(F.lockUtility);
    const seg = mv.segmentById.get('hobbyist');
    const other = mv.segments.find((x) => x.id !== 'hobbyist');
    if (!seg || !other) throw new Error('segments');
    const cu = constUtility(mv, mine, ON.market);
    const on = utilityParts(seg, mine, 1, cu, ON);
    const unlocked = utilityParts(seg, { ...mine, lockBonus: 0 }, 1, cu, ON);
    expect(on.total - unlocked.total).toBeCloseTo(F.lockUtility, 12);
    const off = utilityParts(other, mine, 1, cu, ON);
    const offUnlocked = utilityParts(other, { ...mine, lockBonus: 0 }, 1, cu, ON);
    expect(off.total).toBe(offUnlocked.total);
    // After lockWeeks the edge is gone.
    const late = buildMarketView({ ...out, tick: launchTick + F.lockWeeks }, gameData, ON);
    expect(late.byId.get('p1')?.lockBonus).toBe(0);
  });

  it('(5) pay-off: player −26 × rev, rival + the same, entry gone, no re-follow by it for 104 weeks', () => {
    const { s, ctx } = announced();
    const rev = productRev(prodOf(s));
    const cash0 = rivalOf(s, 'r1').cash;
    const res = resolveOffer(s, offerOf(s).id, 2, ctx);
    expect(res.error).toBeNull();
    expect(res.state.company.cash).toBeCloseTo(s.company.cash - F.payoffWeeks * rev, 6);
    expect(rivalOf(res.state, 'r1').cash).toBeCloseTo(cash0 + F.payoffWeeks * rev, 6);
    expect(followsOf(res.state)).toHaveLength(0);
    expect(rivalOf(res.state, 'r1').cooldownUntil.follow).toBe(s.tick + F.payoffCooldown);
    // The category is uncontested again: the count restarts, but r1 may not follow before the cooldown ends.
    const before = rivalWeeks(res.state, F.payoffCooldown, ctx);
    expect(followsOf(before)).toHaveLength(0);
    const after = rivalWeeks(before, 1, ctx);
    expect(followsOf(after)).toHaveLength(1);
  });

  it('an Open Collective will not be paid off (choice unavailable); lock still is', () => {
    const { s, ctx } = announced('openCollective', ON, { categoryId: 'game', componentIds: [] });
    const view = pendingOffers(s, ctx).find((o) => o.kind === 'follow');
    expect(view?.choices[2]?.available).toBe(false);
    expect(view?.choices[1]?.available).toBe(true);
    expect(resolveOffer(s, offerOf(s).id, 2, ctx).error).not.toBeNull();
  });

  it('if the follower dies before launch the entry and the event are dropped', () => {
    const { s } = announced();
    const dead: GameState = { ...s, rivals: s.rivals.map((r) => ({ ...r, status: 'dead' as const, products: [] })) };
    expect(followsOf(dead)).toHaveLength(0);
    const ctx = makeContext(dead, gameData, ON);
    const next = step(dead, [], ctx);
    expect(waitingOffers(next.events).some((x) => x.eventId === 'rival_follow_announce')).toBe(false);
  });

  it('followThreats lists the announced entry with its countdown (product card, designer RIVALS column)', () => {
    const { s } = announced();
    const list = followThreats(s).get('p1');
    expect(list).toHaveLength(1);
    const entry = followsOf(s)[0]?.p;
    expect(list?.[0]).toMatchObject({ rivalId: 'r1', entryId: entry?.id, live: false, locked: false, weeksLeft: (entry?.readyTick ?? 0) - s.tick });
  });

  it('the announcement text gives the weeks to launch, not money', () => {
    const { s, ctx } = announced();
    const view = pendingOffers(s, ctx).find((o) => o.kind === 'follow');
    const weeks = offerOf(s).params.amount ?? 0;
    expect(view?.text).toContain(`${String(weeks)} weeks`);
    expect(view?.text).not.toContain('$');
  });
});

// --- (6) determinism ---------------------------------------------------------------------------------------------

describe('M39 D: determinism', () => {
  it('(6) two runs are identical, and the follow draws nothing from the rng', () => {
    const run = (balance: Balance): GameState => {
      const s = world([rival('inc', 'incumbent'), rival('ff', 'fastFollower'), rival('bz', 'blitzscaler')], [hit()], balance);
      return rivalWeeks(s, 30, makeContext(s, gameData, balance));
    };
    const a = run(ON);
    const b = run(ON);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(followsOf(a)).toHaveLength(1);
    // Same weeks with follows off: the rng state is the same (argmax, ties by array order; no draw).
    expect(run(balanceWith({ weeks: 0 })).rng).toEqual(a.rng);
  });

  it('a full game is deterministic with every D rule on', () => {
    const balance = balanceWith({ weeks: 26 }, {}, {});
    const play = (): string => {
      let s = createGame({ seed: 5, difficulty: 'hard' }, gameData, balance);
      const ctx = makeContext(s, gameData, balance);
      for (let t = 0; t < 200; t++) s = step(s, [], ctx);
      return JSON.stringify(s);
    };
    expect(play()).toBe(play());
  });
});

// --- (7)–(9) D4 the Dominance clock armed by market position --------------------------------------------------------

describe('M39 D4: Dominance clock armed by position', () => {
  const D = { ...BALANCE.victory.dominance, minEra: 3, arm: { margin: 0.8, weeks: 26 } };

  it('(7) 25 weeks at x ≥ margin → not armed (no credit gain); the 26th → armed, credit at the M35 rate', () => {
    let arm = 0;
    for (let k = 0; k < 25; k++) arm = nextDominanceArm(arm, 0.95, 4, D);
    expect(arm).toBe(25);
    expect(dominanceArmed(arm, D)).toBe(false);
    arm = nextDominanceArm(arm, 0.95, 4, D);
    expect(arm).toBe(26);
    expect(dominanceArmed(arm, D)).toBe(true);
    // Capped at arm.weeks.
    expect(nextDominanceArm(arm, 1.2, 4, D)).toBe(26);
    // Before minEra nothing counts.
    expect(nextDominanceArm(10, 1.2, 2, D)).toBe(0);
  });

  it('(8) a week under the margin resets the count; unarmed, the credit only drains', () => {
    expect(nextDominanceArm(26, 0.79, 4, D)).toBe(0);
    expect(nextDominanceArm(12, 0.79, 4, D)).toBe(0);
    // victoryMetrics: an unarmed clock reports min(0, rate).
    const balance: Balance = { ...BALANCE, victory: { ...BALANCE.victory, dominance: { ...D, minEra: 1 } } };
    const s0 = createGame({ seed: 1, difficulty: 'normal' }, gameData, balance);
    const ids = Object.keys(s0.market.segments).slice(0, 5);
    const shares: GameState['market']['segmentShares'] = {};
    for (const id of Object.keys(s0.market.segments)) shares[id] = { player: ids.includes(id) ? 0.6 : 0 };
    const segments: GameState['market']['segments'] = {};
    for (const id of Object.keys(s0.market.segments)) segments[id] = { ...(s0.market.segments[id] as GameState['market']['segments'][string]), size: ids.includes(id) ? 1e6 : 1 };
    const s = { ...s0, market: { ...s0.market, segmentShares: shares, segments } };
    const ctx = makeContext(s, gameData, balance);
    const unarmed = victoryMetrics({ ...s, victory: { ...s.victory, dominanceArmWeeks: 0 } }, ctx);
    expect(unarmed.dominanceMargin).toBeGreaterThan(1);
    expect(unarmed.dominanceArmWeeks).toBe(1);
    expect(unarmed.dominanceRate).toBe(0);
    const armed = victoryMetrics({ ...s, victory: { ...s.victory, dominanceArmWeeks: 25 } }, ctx);
    expect(armed.dominanceArmWeeks).toBe(26);
    expect(armed.dominanceRate).toBeGreaterThan(0);
    // Drain while unarmed: a negative rate passes through.
    expect(nextDominanceWeeks(10, Math.min(0, -1.5), 4, 1)).toBe(8.5);
  });

  it('(9) arm.weeks 0 reproduces the M35 clock: always armed, the count stays 0', () => {
    const off = { ...D, arm: { margin: 0.8, weeks: 0 } };
    expect(nextDominanceArm(0, 0.95, 5, off)).toBe(0);
    expect(dominanceArmed(0, off)).toBe(true);
  });
});

// --- save v9 -----------------------------------------------------------------------------------------------------

describe('M39 D: save v9', () => {
  it('v8 → v9 adds the follow fields, the rival cooldown and the arming count (armed when the clock holds credit)', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(9);
    const s = createGame({ seed: 2, difficulty: 'normal' }, gameData, BALANCE);
    const strip = (o: Record<string, unknown>, keys: string[]): Record<string, unknown> => {
      const c = { ...o };
      for (const k of keys) delete c[k];
      return c;
    };
    const v8 = JSON.parse(JSON.stringify(s)) as Record<string, unknown> & GameState;
    const raw: Record<string, unknown> = {
      ...v8,
      version: 8,
      products: [strip(hit() as unknown as Record<string, unknown>, ['uncontestedWeeks', 'followedBy', 'lockUntil'])],
      rivals: v8.rivals.map((r) => ({
        ...r,
        cooldownUntil: strip(r.cooldownUntil as unknown as Record<string, unknown>, ['follow']),
        products: r.products.map((p) => strip(p as unknown as Record<string, unknown>, ['followOf', 'followLocked'])),
      })),
      victory: { ...strip(v8.victory as unknown as Record<string, unknown>, ['dominanceArmWeeks']), dominanceWeeks: 12 },
    };
    const out = migrate(raw) as unknown as GameState;
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.products[0]).toMatchObject({ uncontestedWeeks: 0, followedBy: null, lockUntil: 0 });
    for (const r of out.rivals) {
      expect(r.cooldownUntil.follow).toBe(0);
      for (const p of r.products) expect(p).toMatchObject({ followOf: null, followLocked: false });
    }
    expect(out.victory.dominanceArmWeeks).toBe(BALANCE.victory.dominance.arm.weeks);
    const idle = migrate({ ...raw, victory: { ...(raw.victory as Record<string, unknown>), dominanceWeeks: 0 } }) as unknown as GameState;
    expect(idle.victory.dominanceArmWeeks).toBe(0);
    expect(nodeOf(STARTING[0]?.id ?? '').starting).toBe(true);
  });

  it('v8 → v9 keeps fields that are already there (a played state relabelled v8 migrates to itself)', () => {
    let s = createGame({ seed: 5, difficulty: 'hard' }, gameData, BALANCE);
    s = { ...s, products: [{ ...hit(), uncontestedWeeks: 7, followedBy: 'rival-1', lockUntil: 90 }], victory: { ...s.victory, dominanceWeeks: 3, dominanceArmWeeks: 5 } };
    const v9 = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    const out = migrate({ ...v9, version: 8 }) as unknown as Record<string, unknown>;
    expect(out).toEqual(v9);
  });
});
