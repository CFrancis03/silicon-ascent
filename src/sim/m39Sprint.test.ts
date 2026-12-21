// docs/specs/m39-living-market.md §G (weekly sprint): a 10-year run to a fixed founder-value target, scored
// round(pts × log2(1 + calmFounderWealth / target)); victory paths, the sale and retiring are off; the sprint-only
// twists (dear outsourcing, crowded aisle, short shelf life); save v7, profile v6. Tests 1–6 of the spec plus the rules
// this build adds (closer-first draw, contract bans, the goal bar).
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyAction, makeContext, step } from './index';
import { contractQuote } from './capacityExplain';
import { createGame } from './create';
import { choiceStatus } from './events';
import { goalCandidates, pickGoal, sprintStatus, withEtas } from './hooks';
import { applyRunToProfile, beginRun, newProfile } from './meta/profile';
import { PROFILE_VERSION, importProfile } from './meta/profileSave';
import { challengeSprint, eligibleMutators, legalMutatorSets, weeklyChallenge, weeklySprintOf } from './meta/weekly';
import { sellBlocked, solicitBuyoutBlocked } from './mna';
import { retireBlocked } from './retire';
import { MIGRATIONS, SAVE_VERSION, deserialize, migrate, serialize } from './save';
import { eraScale } from './scale';
import { calmFounderWealth, scoreRun, sprintPoints } from './score';
import { SPRINT_NO_RETIRE, SPRINT_NO_SALE, runEndTick, sprintOf } from './sprint';
import { endRun, wonPath } from './systems/victory';
import type { Balance, DeepReadonly, EventChoice, GameState, Outcome, WeeklyChallenge } from './types';
import { MODIFIER_GOOD_DIRECTION } from './types/modifiers';

const S = BALANCE.victory.score;
const W = BALANCE.weekly;
/** Sprints off: the M36 weekly. */
const OFF: DeepReadonly<Balance> = { ...BALANCE, weekly: { ...W, sprint: { ...W.sprint, weeks: 0 } } };

/** The first week (from 0) whose challenge satisfies `pred`. */
function weekWhere(pred: (c: WeeklyChallenge) => boolean, balance: DeepReadonly<Balance> = BALANCE): number {
  for (let w = 0; w < 2000; w++) if (pred(weeklyChallenge(w, gameData, balance))) return w;
  throw new Error('no such week');
}

/** A sprint run of week `w` (its own mutators unless `mutatorIds` is given). */
function sprintGame(w: number, mutatorIds?: string[]): GameState {
  const c = weeklyChallenge(w);
  return createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w, ...(mutatorIds !== undefined ? { weeklyMutatorIds: mutatorIds } : {}) });
}

const ctxOf = (s: GameState, balance: DeepReadonly<Balance> = BALANCE) => makeContext(s, gameData, balance, DIFFICULTY);

describe('§G test 1: createGame sets the sprint; the run ends at endTick with the sprint score', () => {
  const w = weekWhere((c) => c.scenarioId === 'web-1995');
  const c = weeklyChallenge(w);
  const s = sprintGame(w);

  it('meta.weekly.sprint: endTick = start + weeks, target = sprintTarget × eraScale(era) × sprintTargetMult', () => {
    const scn = gameData.scenarios.find((x) => x.id === 'web-1995');
    if (!scn) throw new Error('web-1995');
    const sp = sprintOf(s);
    expect(sp).toEqual({ endTick: scn.startTick + W.sprint.weeks, target: (scn.sprintTarget ?? 0) * eraScale(scn.era, BALANCE) * DIFFICULTY[c.difficulty].sprintTargetMult });
    expect(sp).toEqual(challengeSprint(c));
    expect(runEndTick(s, BALANCE)).toBe(scn.startTick + 520);
    expect(s.meta.weekly?.bans.sale).toBe(true);
    // The company takes the scenario's sprint name.
    expect(s.company.name).toBe(scn.companyName);
    // Hard multiplies the target.
    expect(weeklySprintOf(scn, 'hard')?.target).toBeCloseTo((sp?.target ?? 0) * (DIFFICULTY.hard.sprintTargetMult / DIFFICULTY[c.difficulty].sprintTargetMult), 6);
  });

  it('the run ends at the deadline (outcome timeout on its last week) and scores pts × log2(1 + wealth / target)', () => {
    const sp = sprintOf(s);
    if (!sp) throw new Error('sprint');
    let g: GameState = { ...s, tick: sp.endTick - 2 };
    const ctx = ctxOf(g);
    g = step(g, [], ctx);
    expect(g.status).toBe('running');
    g = step(g, [], ctx);
    expect(g.status).toBe('lost');
    expect(g.outcome).toEqual({ kind: 'defeat', reason: 'timeout', tick: sp.endTick - 1 });
    const score = g.victory.score;
    expect(score?.sprint?.target).toBe(sp.target);
    expect(score?.sprint?.wealth).toBeCloseTo(calmFounderWealth(g, BALANCE), 6);
    expect(score?.total).toBe(Math.round(S.sprint.pts * Math.log2(1 + calmFounderWealth(g, BALANCE) / sp.target)));
    expect(score?.legacyPoints).toBe(0);
    expect(score?.difficultyMult).toBe(1);
  });

  it('the same opts give the same game; save → load → save is byte-identical', () => {
    expect(serialize(sprintGame(w))).toBe(serialize(s));
    const json = serialize(s);
    expect(serialize(deserialize(json))).toBe(json);
  });
});

describe('§G test 2: the score', () => {
  const s = sprintGame(weekWhere((c) => c.scenarioId === 'beige-box-1986'));
  const at = (state: GameState, target: number): GameState => ({ ...state, meta: { ...state.meta, weekly: state.meta.weekly && { ...state.meta.weekly, sprint: { endTick: 999_999, target } } } });
  const ctx = { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal };
  const wealth = calmFounderWealth(s, BALANCE);
  const scoreAt = (target: number, outcome: Outcome) => scoreRun(at(s, target), outcome, ctx, null);

  it('wealth = target → pts; 3 × target → 2 × pts', () => {
    expect(wealth).toBeGreaterThan(0);
    expect(scoreAt(wealth, { kind: 'defeat', reason: 'timeout', tick: 1 }).total).toBe(S.sprint.pts);
    expect(scoreAt(wealth / 3, { kind: 'defeat', reason: 'timeout', tick: 1 }).total).toBe(2 * S.sprint.pts);
    expect(sprintPoints(7, 1, 1, S)).toBeCloseTo(3 * S.sprint.pts, 9);
  });

  it('bankrupt → 0; fired → half', () => {
    expect(scoreAt(wealth, { kind: 'defeat', reason: 'bankruptcy', tick: 1 }).total).toBe(0);
    const fired = scoreAt(wealth, { kind: 'defeat', reason: 'fired', tick: 1 });
    expect(fired.total).toBe(Math.round(S.sprint.pts * S.sprint.firedMult));
    expect(fired.sprint?.firedMult).toBe(S.sprint.firedMult);
  });

  it('calm wealth: founderEquity × calm company value (a sentiment spike does not pay)', () => {
    const half = { ...s, finance: { ...s.finance, founderEquity: s.finance.founderEquity / 2 } };
    expect(calmFounderWealth(half, BALANCE)).toBeCloseTo(wealth / 2, 6);
  });
});

describe('§G test 3: the sale is banned, state unchanged', () => {
  const s = sprintGame(weekWhere((c) => c.scenarioId === 'web-1995'));

  it('solicitBuyout errors; acceptBuyout of an offer on the table errors; sellBlocked names the sprint', () => {
    expect(solicitBuyoutBlocked(s)).toBe(SPRINT_NO_SALE);
    const r = applyAction(s, { type: 'solicitBuyout' }, ctxOf(s));
    expect(r.error).toBe(SPRINT_NO_SALE);
    expect(r.state).toBe(s);
    const offered: GameState = { ...s, finance: { ...s.finance, buyoutOffer: { rivalId: null, price: 1e9, expiresTick: s.tick + 4 } } };
    const a = applyAction(offered, { type: 'acceptBuyout' }, ctxOf(offered));
    expect(a.error).toBe(SPRINT_NO_SALE);
    expect(a.state).toBe(offered);
    expect(sellBlocked(s, 1e9, null)).toBe(SPRINT_NO_SALE);
  });

  it('an event choice that sells the company is unavailable', () => {
    const choice: EventChoice = { id: 'accept', label: 'Sell', effects: [{ kind: 'sellCompany', priceMult: 1 }], requires: [] } as unknown as EventChoice;
    const st = choiceStatus(s, choice, { rivalId: null, employeeId: null, productId: null, amount: 1e9 }, ctxOf(s));
    expect(st).toEqual({ available: false, reason: SPRINT_NO_SALE });
  });

  it('retiring is blocked', () => {
    expect(retireBlocked(s, ctxOf(s))).toBe(SPRINT_NO_RETIRE);
    const r = applyAction(s, { type: 'retire' }, ctxOf(s));
    expect(r.error).toBe(SPRINT_NO_RETIRE);
    expect(r.state).toBe(s);
  });

  it('normal and M36 weekly runs can still solicit a buyout', () => {
    const normal = createGame({ seed: 3, difficulty: 'normal' });
    expect(solicitBuyoutBlocked(normal)).toBeNull();
    const w = weekWhere(() => true, OFF);
    const c = weeklyChallenge(w, gameData, OFF);
    const m36 = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w }, gameData, OFF);
    expect(m36.meta.weekly?.sprint).toBeNull();
    expect(m36.meta.weekly?.bans.sale).toBe(false);
    expect(solicitBuyoutBlocked(m36)).toBeNull();
  });
});

describe('§G test 4: no victory fires in a sprint', () => {
  it('a won moonshot ends a normal run as a victory but not a sprint', () => {
    const sprint = sprintGame(weekWhere((c) => c.scenarioId === 'web-1995'));
    const minEra = BALANCE.victory.moonshot.minEra;
    const shot = gameData.techTree.find((n) => n.moonshot?.victory)?.moonshot?.victory ?? null;
    expect(shot).not.toBeNull();
    const won = (g: GameState): GameState => ({ ...g, world: { ...g.world, era: Math.max(g.world.era, minEra) }, research: { ...g.research, victoryMoonshot: shot } });
    // The path's condition holds...
    expect(wonPath(won(sprint), BALANCE)).toBe('moonshot');
    // ...a normal run (meta.weekly null) wins on the step...
    const normal = won({ ...sprint, meta: { ...sprint.meta, weekly: null } });
    expect(step(normal, [], ctxOf(normal)).outcome).toMatchObject({ kind: 'victory', path: 'moonshot' });
    // ...the sprint plays on.
    const next = step(won(sprint), [], ctxOf(sprint));
    expect(next.outcome).toBeNull();
    expect(next.status).toBe('running');
  });
});

describe('§G test 5: the new twists', () => {
  it('crowded aisle: exactly one live rival copy per start product category, at the follower terms', () => {
    for (const scn of ['web-1995', 'pocket-2007', 'beige-box-1986', 'crash-2001']) {
      const w = weekWhere((c) => c.scenarioId === scn);
      const s = sprintGame(w, ['crowded-aisle']);
      const plain = sprintGame(w, []);
      const cats = [...new Set(s.products.map((p) => p.categoryId))];
      const copies = s.rivals.flatMap((r) => r.products.filter((p) => p.copyOf !== null && s.products.some((x) => x.id === p.copyOf)));
      expect(copies.map((p) => p.categoryId).sort(), scn).toEqual([...cats].sort());
      expect(plain.rivals.flatMap((r) => r.products.filter((p) => p.copyOf !== null))).toEqual([]);
      const F = W.sprint.follower;
      for (const copy of copies) {
        const orig = s.products.find((p) => p.id === copy.copyOf);
        if (!orig) throw new Error('copy');
        expect(copy.status).toBe('live');
        expect(copy.targetSegmentId).toBe(orig.targetSegmentId);
        expect(copy.componentIds).toEqual(orig.componentIds);
        expect(copy.quality).toBeCloseTo(Math.max(1, orig.qualityTarget * F.qualityMult), 9);
        expect(copy.price).toBeCloseTo(orig.price * F.priceMult, 6);
      }
      // No draws: the rest of the world is the plain start's.
      expect(s.rng).toEqual(plain.rng);
    }
  });

  it('dear outsourcing: ops and sales contracts banned, contract fees × serviceOverflowCost', () => {
    const w = weekWhere((c) => c.scenarioId === 'web-1995');
    const s = sprintGame(w, ['dear-outsourcing']);
    expect(s.meta.weekly?.bans.contracts).toEqual(['ops', 'sales']);
    const svc = gameData.weeklyMutators.find((m) => m.id === 'dear-outsourcing')?.rules.find((r) => r.key === 'serviceOverflowCost')?.value ?? NaN;
    expect(svc).toBeGreaterThan(1);
    expect(s.research.modifiers.serviceOverflowCost).toBeCloseTo(svc, 9);
    for (const ch of ['ops', 'sales'] as const) {
      const r = applyAction(s, { type: 'setContract', channel: ch, target: 1000 }, ctxOf(s));
      expect(r.error).toBe(`Weekly twist: no ${ch} contracts.`);
      expect(r.state).toBe(s);
      expect(contractQuote(s, ch).open).toBe(false);
      // Setting 0 is always allowed.
      expect(applyAction(s, { type: 'setContract', channel: ch, target: 0 }, ctxOf(s)).error).toBeNull();
    }
    // M39 C: support contracts are retired while market.service is on (outsourcing is automatic and priced by
    // serviceOverflowCost there: m39BC.test.ts); with it off, support stays contractable.
    const supportErr = BALANCE.market.service.enabled ? 'Support is outsourced automatically.' : null;
    expect(applyAction(s, { type: 'setContract', channel: 'support', target: 1000 }, ctxOf(s)).error).toBe(supportErr);
    const plain = sprintGame(w, []);
    expect(contractQuote(s, 'support', 1000).retainerRate).toBeCloseTo(contractQuote(plain, 'support', 1000).retainerRate * svc, 12);
  });

  it('dear outsourcing keeps only softwareRevenueShare of software revenue in sprints that start in era 1', () => {
    const rule = gameData.weeklyMutators.find((m) => m.id === 'dear-outsourcing')?.rules.find((r) => r.key === 'softwareRevenueShare');
    expect(rule?.eras).toEqual([1, 1]);
    const v = rule?.value ?? NaN;
    expect(v).toBeLessThan(1);
    const garage = sprintGame(weekWhere((c) => c.scenarioId === 'garage-1978'), ['dear-outsourcing']);
    expect(garage.research.modifiers.softwareRevenueShare).toBeCloseTo(v, 12);
    expect(sprintGame(weekWhere((c) => c.scenarioId === 'garage-1978'), []).research.modifiers.softwareRevenueShare).toBe(1);
    for (const scn of ['beige-box-1986', 'web-1995', 'crash-2001', 'pocket-2007']) {
      expect(sprintGame(weekWhere((c) => c.scenarioId === scn), ['dear-outsourcing']).research.modifiers.softwareRevenueShare, scn).toBe(1);
    }
  });

  it('short shelf life: faster aging, dearer updates and service, stretched support and sales, cheaper ads, and no upside', () => {
    const s = sprintGame(weekWhere((c) => c.scenarioId === 'web-1995'), ['short-shelf-life']);
    const plain = sprintGame(weekWhere((c) => c.scenarioId === 'web-1995'), []);
    for (const k of ['obsolescence', 'updateCost', 'serviceOverflowCost'] as const) expect(s.research.modifiers[k], k).toBeGreaterThan(plain.research.modifiers[k]);
    for (const k of ['supportCapacity', 'salesEff', 'adRevenue'] as const) expect(s.research.modifiers[k], k).toBeLessThan(plain.research.modifiers[k]);
    // After B/C/D (rules rev 30): no ops harm (the weak hardware routes live on ops capacity).
    expect(s.research.modifiers.opsCapacity).toBe(plain.research.modifiers.opsCapacity);
    // By start era: resales cut software revenue in the beige sprint only; the sales harm is lighter in the pocket.
    const mods = (scn: string, ids: string[]) => sprintGame(weekWhere((c) => c.scenarioId === scn), ids).research.modifiers;
    expect(mods('beige-box-1986', ['short-shelf-life']).softwareRevenueShare).toBeLessThan(1);
    for (const scn of ['web-1995', 'crash-2001', 'pocket-2007']) expect(mods(scn, ['short-shelf-life']).softwareRevenueShare, scn).toBe(1);
    const salesCut = (scn: string) => mods(scn, ['short-shelf-life']).salesEff / mods(scn, []).salesEff;
    expect(salesCut('pocket-2007')).toBeGreaterThan(salesCut('crash-2001'));
    expect(salesCut('pocket-2007')).toBeLessThan(1);
    // Rules rev 27: every rule is a harm (the old devSpeed × 1.05 was a buff in disguise).
    const def = gameData.weeklyMutators.find((m) => m.id === 'short-shelf-life');
    for (const r of def?.rules ?? []) expect(MODIFIER_GOOD_DIRECTION[r.key] * (r.op === 'mul' ? Math.log(r.value) : r.value), r.key).toBeLessThan(0);
  });

  it('dear outsourcing is not drawn on crash Hard sprints; it still is on crash Normal and elsewhere on Hard', () => {
    expect(eligibleMutators('crash-2001', 'hard').map((x) => x.id)).not.toContain('dear-outsourcing');
    expect(eligibleMutators('crash-2001', 'normal').map((x) => x.id)).toContain('dear-outsourcing');
    for (const scn of ['garage-1978', 'beige-box-1986', 'web-1995']) expect(eligibleMutators(scn, 'hard').map((x) => x.id), scn).toContain('dear-outsourcing');
    // Rules rev 28: not in pocket sprints at all (Normal or Hard).
    for (const d of ['normal', 'hard'] as const) expect(eligibleMutators('pocket-2007', d).map((x) => x.id), d).not.toContain('dear-outsourcing');
    expect(eligibleMutators('crash-2001', 'hard').filter((m) => m.sprintOnly === true).length).toBeGreaterThan(0);
  });

  it('crowded aisle: shoppers are more price-sensitive and ads work less', () => {
    const w = weekWhere((c) => c.scenarioId === 'web-1995');
    const s = sprintGame(w, ['crowded-aisle']);
    const plain = sprintGame(w, []);
    expect(s.research.modifiers.priceSensitivity).toBeGreaterThan(plain.research.modifiers.priceSensitivity);
    expect(s.research.modifiers.marketingEff).toBeLessThan(plain.research.modifiers.marketingEff);
  });

  it('sprint weeks draw a route-closing twist first; with sprints off none of them is ever drawn', () => {
    const closers = new Set(gameData.weeklyMutators.filter((m) => m.sprintOnly === true).map((m) => m.id));
    expect([...closers].sort()).toEqual(['crowded-aisle', 'dear-outsourcing', 'short-shelf-life']);
    for (let w = 0; w < 300; w++) {
      expect(weeklyChallenge(w).mutatorIds.some((id) => closers.has(id)), `week ${String(w)}`).toBe(true);
      expect(weeklyChallenge(w, gameData, OFF).mutatorIds.some((id) => closers.has(id)), `week ${String(w)} off`).toBe(false);
    }
  });

  it('Normal sprint weeks always draw a second (M36) twist; Hard keeps a coin flip; the M36 rotation is unchanged', () => {
    expect(W.sprint.twoTwistChance.normal).toBe(1);
    let hardPairs = 0;
    let hard = 0;
    for (let w = 0; w < 400; w++) {
      const c = weeklyChallenge(w);
      if (c.difficulty === 'normal') expect(c.mutatorIds, `week ${String(w)}`).toHaveLength(2);
      else {
        hard++;
        if (c.mutatorIds.length === 2) hardPairs++;
      }
      // Sprints off: the M36 draw, whatever the sprint knobs say.
      const off = weeklyChallenge(w, gameData, OFF);
      const offTwo = weeklyChallenge(w, gameData, { ...OFF, weekly: { ...OFF.weekly, sprint: { ...OFF.weekly.sprint, twoTwistChance: { normal: 0, hard: 0 } } } });
      expect(offTwo).toEqual(off);
    }
    expect(hardPairs / hard).toBeGreaterThan(0.3);
    expect(hardPairs / hard).toBeLessThan(0.7);
  });

  it('twists with nothing to touch in a sprint scenario are not drawn there in sprints (M36 still draws them)', () => {
    for (const id of ['hacker-season', 'privacy-crackdown', 'patient-capital', 'ad-winter']) {
      const m = gameData.weeklyMutators.find((x) => x.id === id);
      expect(m?.excludeSprintScenarios, id).toContain('garage-1978');
      for (const d of ['normal', 'hard'] as const) {
        expect(eligibleMutators('garage-1978', d).map((x) => x.id), `${id} ${d}`).not.toContain(id);
        expect(eligibleMutators('beige-box-1986', d).map((x) => x.id), `${id} ${d}`).not.toContain(id);
        if ((m?.severity ?? 9) <= W.severityBudget[d]) expect(eligibleMutators('garage-1978', d, gameData, OFF).map((x) => x.id), `${id} ${d} off`).toContain(id);
      }
    }
  });

  it('crowded aisle is not drawn in the garage, beige or pocket sprints; the other closers are', () => {
    for (const d of ['normal', 'hard'] as const) {
      for (const scn of ['garage-1978', 'beige-box-1986', 'pocket-2007']) expect(eligibleMutators(scn, d).map((x) => x.id), `${scn} ${d}`).not.toContain('crowded-aisle');
      for (const scn of ['web-1995', 'crash-2001']) expect(eligibleMutators(scn, d).map((x) => x.id), `${scn} ${d}`).toContain('crowded-aisle');
      expect(eligibleMutators('pocket-2007', d).map((x) => x.id)).toEqual(expect.arrayContaining(['short-shelf-life']));
    }
  });

  it('a sprint on web-1995 starts with the scenario sprintStart techs; normal runs and the M36 weekly do not', () => {
    const extra = gameData.scenarios.find((x) => x.id === 'web-1995')?.sprintStart?.ownedTechs ?? [];
    expect(extra).toContain('hw_32bit_cpu');
    const w = weekWhere((c) => c.scenarioId === 'web-1995');
    const c = weeklyChallenge(w);
    const sprint = sprintGame(w, []);
    for (const id of extra) expect(sprint.research.owned[id], id).toBeDefined();
    const normal = createGame({ seed: c.seed, difficulty: 'normal', scenarioId: 'web-1995' });
    expect(normal.research.owned.hw_32bit_cpu).toBeUndefined();
    const wOff = weekWhere((x) => x.scenarioId === 'web-1995', OFF);
    const cOff = weeklyChallenge(wOff, gameData, OFF);
    const m36 = createGame({ seed: cOff.seed, difficulty: cOff.difficulty, weekly: wOff }, gameData, OFF);
    expect(m36.research.owned.hw_32bit_cpu).toBeUndefined();
  });

  it('crash and pocket sprints start with their sprintStart techs and rules; normal runs do not', () => {
    const crash = gameData.scenarios.find((x) => x.id === 'crash-2001')?.sprintStart;
    expect(crash?.ownedTechs).toContain('hw_pc_platform');
    const wc = weekWhere((c) => c.scenarioId === 'crash-2001');
    const sc = sprintGame(wc, []);
    for (const id of crash?.ownedTechs ?? []) expect(sc.research.owned[id], id).toBeDefined();
    const nc = createGame({ seed: weeklyChallenge(wc).seed, difficulty: 'normal', scenarioId: 'crash-2001' });
    expect(nc.research.owned.hw_pc_platform).toBeUndefined();
    expect(sc.research.modifiers.opsCapacity).toBeGreaterThan(nc.research.modifiers.opsCapacity);
    // Pocket: mobile ad rates are young for the whole sprint (a sprintStart rule), in sprints only.
    const pocket = gameData.scenarios.find((x) => x.id === 'pocket-2007')?.sprintStart;
    expect(pocket?.rules?.map((r) => r.key)).toEqual(['adRevenue']);
    const wp = weekWhere((c) => c.scenarioId === 'pocket-2007');
    const sp = sprintGame(wp, []);
    const np = createGame({ seed: weeklyChallenge(wp).seed, difficulty: 'normal', scenarioId: 'pocket-2007' });
    expect(sp.research.modifiers.adRevenue).toBeLessThan(np.research.modifiers.adRevenue);
    const rule = sp.events.activeMods.find((m) => m.eventId === 'scenario:pocket-2007' && m.key === 'adRevenue');
    expect(rule?.untilTick).toBe(sp.tick + BALANCE.weekly.sprint.weeks);
  });

  it('the second twist of a sprint week is an M36 twist, and every M36 twist a pool week can draw does appear', () => {
    const closers = new Set(gameData.weeklyMutators.filter((m) => m.sprintOnly === true).map((m) => m.id));
    const seconds = new Set<string>();
    for (let w = 0; w < 2000; w++) {
      const ids = weeklyChallenge(w).mutatorIds;
      expect(ids.filter((id) => closers.has(id)), `week ${String(w)}`).toHaveLength(1);
      for (const id of ids) if (!closers.has(id)) seconds.add(id);
    }
    const drawable = new Set<string>();
    for (const id of BALANCE.weekly.scenarioPool)
      for (const d of ['normal', 'hard'] as const) for (const set of legalMutatorSets(id, d)) for (const m of set) if (m.sprintOnly !== true) drawable.add(m.id);
    expect(drawable.has('bootstrapped')).toBe(true);
    expect([...seconds].sort()).toEqual([...drawable].sort());
  });
});

describe('§G test 6 and "off": normal runs and M36 weeklies are unchanged', () => {
  it('a normal run has no sprint: runEndTick is 2045 and victories are on', () => {
    const s = createGame({ seed: 9, difficulty: 'hard' });
    expect(sprintOf(s)).toBeNull();
    expect(runEndTick(s, BALANCE)).toBe(BALANCE.time.endTick);
  });

  it('sprint.weeks 0: the weekly runs to 2045 under the week company name with M36 bans', () => {
    const w = weekWhere(() => true, OFF);
    const c = weeklyChallenge(w, gameData, OFF);
    const s = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w }, gameData, OFF);
    expect(sprintOf(s)).toBeNull();
    expect(runEndTick(s, OFF)).toBe(OFF.time.endTick);
    expect(s.company.name).toBe(`Week ${String(w + 1)} Challenger`);
    expect(challengeSprint(c, gameData, OFF)).toBeNull();
  });

  it('weeklyMutatorIds needs a weekly run and replaces the drawn twists', () => {
    expect(() => createGame({ seed: 1, difficulty: 'normal', weeklyMutatorIds: [] })).toThrow(/^Weekly: /);
    const w = weekWhere(() => true);
    expect(sprintGame(w, []).meta.weekly?.mutatorIds).toEqual([]);
    expect(sprintGame(w, []).events.activeMods.filter((m) => m.eventId.startsWith('weekly:'))).toEqual([]);
  });
});

describe('versions: save v8, profile v6', () => {
  it('a v7 weekly save gets sprint null and the new bans; a normal save is unchanged', () => {
    // M39 D moved the save to v9 (its own v8 → v9 step); this step is checked up to v8.
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(8);
    const w = weekWhere(() => true, OFF);
    const c = weeklyChallenge(w, gameData, OFF);
    const m36 = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w }, gameData, OFF);
    const old = JSON.parse(serialize(m36)) as Record<string, unknown> & { meta: { weekly: Record<string, unknown> & { bans: Record<string, unknown> } } };
    delete old.meta.weekly.sprint;
    delete old.meta.weekly.bans.sale;
    delete old.meta.weekly.bans.contracts;
    const migrated = migrate({ ...old, version: 7 }, MIGRATIONS, 8) as unknown as GameState;
    expect(migrated.version).toBe(8);
    expect(migrated.meta.weekly?.sprint).toBeNull();
    expect(migrated.meta.weekly?.bans).toEqual({ ...m36.meta.weekly?.bans, sale: false, contracts: [] });
    const normal = JSON.parse(serialize(createGame({ seed: 2, difficulty: 'normal' }))) as Record<string, unknown>;
    expect(migrate({ ...normal, version: 7 }, MIGRATIONS, 8)).toEqual({ ...normal, version: 8 });
  });

  it('profile v5 → v6: weekly records get sprint null and stay readable', () => {
    expect(PROFILE_VERSION).toBe(6);
    const rec = { scenarioId: 'web-1995', mutatorIds: ['stagflation'], difficulty: 'hard', attempts: 2, finished: 1, best: { score: 12345, outcome: { kind: 'defeat', reason: 'timeout', tick: 3499 }, runId: 4 }, bonusPaid: true };
    const v5 = { ...newProfile('p'), version: 5, weekly: { '3': rec } };
    const r = importProfile(JSON.stringify(v5));
    if (r.kind !== 'ok') throw new Error('corrupt');
    expect(r.warnings).toEqual([]);
    expect(r.profile.weekly['3']).toEqual({ ...rec, sprint: null });
  });
});

describe('profile credit for a sprint', () => {
  const w = weekWhere((c) => c.scenarioId === 'web-1995');
  const c = weeklyChallenge(w);

  function finish(reason: 'timeout' | 'fired' | 'bankruptcy', mutatorIds?: string[]) {
    const { profile, runId } = beginRun(newProfile('ps'), c.difficulty, false, BALANCE, c);
    const created = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: w, runId, profileId: 'ps', ...(mutatorIds ? { weeklyMutatorIds: mutatorIds } : {}) });
    const sp = sprintOf(created);
    if (!sp) throw new Error('sprint');
    const tick = reason === 'timeout' ? sp.endTick - 1 : created.tick + 300;
    const state = endRun({ ...created, tick }, { kind: 'defeat', reason, tick }, { data: gameData, balance: BALANCE, diff: DIFFICULTY[c.difficulty] });
    return { profile, state, runId };
  }

  it('beginRun copies the sprint into the record', () => {
    const rec = beginRun(newProfile('p1'), c.difficulty, false, BALANCE, c).profile.weekly[String(w)];
    expect(rec?.sprint).toEqual(challengeSprint(c));
  });

  it('finishing the sprint pays the bonus and sets best; being fired first does not pay the bonus', () => {
    const done = finish('timeout');
    const p = applyRunToProfile(done.profile, done.state, gameData);
    const rec = p.weekly[String(w)];
    expect(rec?.bonusPaid).toBe(true);
    expect(rec?.best?.runId).toBe(done.runId);
    expect(rec?.best?.score).toBe(done.state.victory.score?.total);
    // Sprint scores carry no legacy points from the score itself.
    expect(p.history[p.history.length - 1]?.lpFromScore).toBe(0);
    const fired = finish('fired');
    const pf = applyRunToProfile(fired.profile, fired.state, gameData);
    expect(pf.weekly[String(w)]?.bonusPaid).toBe(false);
    expect(pf.weekly[String(w)]?.finished).toBe(1);
  });

  it('a run with other twists (the harness baseline) is not credited to the week', () => {
    const r = finish('timeout', []);
    const p = applyRunToProfile(r.profile, r.state, gameData);
    expect(p.weekly[String(w)]?.finished).toBe(0);
    expect(p.weekly[String(w)]?.bonusPaid).toBe(false);
  });

  it('an M36 record of the same week starts over on a sprint attempt, keeping attempts and the bonus', () => {
    const old = { scenarioId: c.scenarioId, mutatorIds: ['stagflation'], difficulty: c.difficulty, attempts: 3, finished: 2, best: { score: 99_999, outcome: { kind: 'defeat' as const, reason: 'timeout' as const, tick: 3499 }, runId: 1 }, bonusPaid: true, sprint: null };
    const p = { ...newProfile('p2'), weekly: { [String(w)]: old } };
    const rec = beginRun(p, c.difficulty, false, BALANCE, c).profile.weekly[String(w)];
    expect(rec).toEqual({ scenarioId: c.scenarioId, mutatorIds: c.mutatorIds, difficulty: c.difficulty, attempts: 4, finished: 0, best: null, bonusPaid: true, sprint: challengeSprint(c) });
  });
});

describe('goal bar in a sprint', () => {
  const s = sprintGame(weekWhere((c) => c.scenarioId === 'web-1995'));
  const ctx = { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal };

  it('the sprint goal leads (no victory candidates) and is paced to the deadline', () => {
    const cands = goalCandidates(s, ctx);
    expect(cands[0]?.source).toBe('sprint');
    expect(cands.some((g) => g.source === 'victory')).toBe(false);
    const st = sprintStatus(s);
    if (!st) throw new Error('status');
    expect(cands[0]?.label).toMatch(/^Sprint: \$.+ of \$.+ founder value$/);
    expect(st.year).toBe(1);
    expect(st.years).toBe(10);
    expect(st.nextGoal).toBeGreaterThan(st.wealth);
    expect(st.nextPoints - st.points).toBeGreaterThan(0);
    // A pace that needs more weeks than the sprint has left reads too slow.
    const key = cands[0]?.key ?? '';
    const samples = { [key]: [{ tick: s.tick - 13, v: (cands[0]?.paced ?? 0) - 1e-6 }] };
    const goal = pickGoal(withEtas(s, ctx, cands, samples));
    expect(goal?.source).toBe('sprint');
    expect(goal?.eta).toBe('too-slow');
  });

  it('normal runs keep their candidates (no sprint goal)', () => {
    const n = createGame({ seed: 5, difficulty: 'hard' });
    expect(goalCandidates(n, ctx).some((g) => g.source === 'sprint')).toBe(false);
    expect(sprintStatus(n)).toBeNull();
  });
});
