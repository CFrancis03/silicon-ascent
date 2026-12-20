// docs/specs/m39-living-market.md §E (earnings calls and sandbagging, moonshot grant, claim research burst) and §F
// (recruiting drive, overflow research lanes, idle-cash advice): the spec's test cases, plus save v7 and the codec.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { ALERTS, BALANCE } from '../data/balance';
import { advise } from './advisor';
import { generateCandidates, marketSalary } from './economy';
import { applyFinanceEffect } from './financeEffects';
import { claimGoal } from './hooks';
import { applyAction, createGame, makeContext, step } from './index';
import { grantQuote } from './moonshotGrant';
import { driveCost } from './recruiting';
import { contractRpPrice } from './contractResearch';
import { ACTION_CODE_ORDER, INITIAL_CURSOR, RAW_CODE, Reader, encodeAction, readBody, readHeader } from './replay/codec';
import { bankCap, nodeCost } from './research';
import { createRng } from './rng';
import { SAVE_VERSION, deserialize, migrate, serialize } from './save';
import { eraScale } from './scale';
import { callDue, financeSystem, sandbagBeatMult } from './systems/finance';
import { researchSystem } from './systems/research';
import { staffSystem } from './systems/staff';
import { TEST_DATA, makeProduct, useNeutralNormalDifficulty, withCompany } from './test-utils';
import type { Action, Balance, Candidate, Discipline, GameData, GameState, PublicState, Rng, TechNode, TickContext } from './types';

useNeutralNormalDifficulty();

const F = BALANCE.finance;
const E = F.earnings;
const ZERO_BURN = { salaries: 0, rent: 0, compute: 0, other: 0, contracts: 0, total: 0 };
/** No listing cost and a frozen sentiment walk, so earnings reactions are exact. */
const EXACT: Balance = { ...BALANCE, finance: { ...F, stockVol: 0, sentimentRevert: 0, ipo: { ...F.ipo, publicCost: 0 } } };
const FIN_DATA: GameData = { ...TEST_DATA, events: gameData.events };

function pub(over: Partial<PublicState> = {}): PublicState {
  return { ipoTick: 0, shares: 1e6, marketCap: 1e8, sentiment: 1, trendRevenue: 100, trendMargin: 0.1, expectedRevenue: 100, expectedNetIncome: 10, buybackThisQuarter: 0, splits: 0, ...over };
}

/** A quiet public company (no flows) at `tick` with the running quarter already booked. */
function closing(tick: number, revenue: number, netIncome: number, sandbag = 0): GameState {
  const s0 = createGame({ seed: 3, difficulty: 'normal' }, FIN_DATA, EXACT);
  const s = { ...s0, tick, company: { ...s0.company, burn: ZERO_BURN, cash: 1e6 }, events: { ...s0.events, queue: [] } };
  return { ...s, finance: { ...s.finance, stage: 'public', public: pub(), sandbag, quarter: { weeks: 12, revenue, cogs: 0, opex: 0, interest: 0, netIncome }, quarters: [] } };
}
const calls = (s: GameState): number => s.events.queue.filter((q) => q.eventId === 'earnings_call').length;

// --- E1 ---------------------------------------------------------------------------------------------------------

describe('M39 E1: earnings calls yearly or on a surprise; sandbagging costs credibility', () => {
  // The spec's cases use callMinSurprise 0.1; the shipped value is tuned (balance.ts), so revenues are set relative to it.
  const under = 100 * (1 + E.callMinSurprise / 2);
  const over = 100 * (1 + E.callMinSurprise * 1.2);

  it('(1) 40 public quarters with |s| under callMinSurprise queue exactly 10 calls (the fiscal-year closes)', () => {
    let n = 0;
    const at: number[] = [];
    for (let q = 0; q < 40; q++) {
      const tick = 13 * (q + 1) - 1;
      const s = closing(tick, under, 10);
      const out = financeSystem(s, makeContext(s, FIN_DATA, EXACT));
      expect(out.finance.quarters.at(-1)?.surprise).toBeCloseTo(E.callMinSurprise / 2, 12);
      if (calls(out) > 0) {
        n += 1;
        at.push(q + 1);
      }
    }
    expect(n).toBe(10);
    expect(at).toEqual([4, 8, 12, 16, 20, 24, 28, 32, 36, 40]);
  });

  it('(2) |s| = 1.2 × callMinSurprise off-cycle queues one call; the street reaction runs every quarter either way', () => {
    const big = closing(12, over, 10);
    const out = financeSystem(big, makeContext(big, FIN_DATA, EXACT));
    expect(calls(out)).toBe(1);
    const small = closing(12, under, 10);
    const quiet = financeSystem(small, makeContext(small, FIN_DATA, EXACT));
    expect(calls(quiet)).toBe(0);
    expect(quiet.finance.public?.sentiment).toBeCloseTo(Math.exp((F.surpriseKBeat * E.callMinSurprise) / 2), 12);
    expect(quiet.company.reputation.investor).toBe(small.company.reputation.investor + F.earningsBeatRep);
    // Without a call the street's default bar stands.
    expect(quiet.finance.public?.expectedRevenue).toBeGreaterThan(0);
    const SPEC = { ...E, callMinSurprise: 0.1 };
    expect(callDue(12, 0.12, 13, SPEC)).toBe(true);
    expect(callDue(12, -0.1, 13, SPEC)).toBe(true);
    expect(callDue(12, 0.0999, 13, SPEC)).toBe(false);
    expect(callDue(51, 0, 13, SPEC)).toBe(true);
    // Off: callEveryQuarters 1 = every quarter.
    expect(callDue(12, 0, 13, { ...E, callEveryQuarters: 1 })).toBe(true);
  });

  it('(3) third Conservative in a row: beat effect × 0.7 and investor rep −1; Hype resets', () => {
    // The data: choice 0 guides under trend (Conservative), 1 over (Hype), 2 at trend (Long-term).
    const call = gameData.events.find((e) => e.id === 'earnings_call');
    const mults = call?.choices.map((c) => c.effects.find((x) => x.kind === 'guidance')).map((g) => (g && g.kind === 'guidance' ? g.revenueMult : null));
    expect(mults?.[0]).toBeLessThan(1);
    expect(mults?.[1]).toBeGreaterThan(1);
    expect(mults?.[2]).toBe(1);

    let s = closing(12, 100, 10);
    const ctx = makeContext(s, FIN_DATA, EXACT);
    const rep0 = s.company.reputation.investor;
    const conservative = { kind: 'guidance', revenueMult: 0.95, marginDelta: 0 } as const;
    s = applyFinanceEffect(s, conservative, ctx);
    s = applyFinanceEffect(s, conservative, ctx);
    expect(s.finance.sandbag).toBe(2);
    expect(s.company.reputation.investor).toBe(rep0);
    s = applyFinanceEffect(s, conservative, ctx);
    expect(s.finance.sandbag).toBe(3);
    expect(s.company.reputation.investor).toBe(rep0 - E.sandbagRep);
    expect(sandbagBeatMult(3, E)).toBeCloseTo(0.7, 12);
    expect(sandbagBeatMult(2, E)).toBe(1);

    // A 10% beat after three Conservative answers moves sentiment by exp(K × 0.1 × 0.7).
    const beat = closing(12, 110, 10, 3);
    const out = financeSystem(beat, makeContext(beat, FIN_DATA, EXACT));
    expect(out.finance.public?.sentiment).toBeCloseTo(Math.exp(F.surpriseKBeat * 0.1 * 0.7), 12);
    // Misses are unchanged by sandbagging.
    const miss = closing(12, 90, 10, 3);
    expect(financeSystem(miss, makeContext(miss, FIN_DATA, EXACT)).finance.public?.sentiment).toBeCloseTo(Math.exp(-F.surpriseK * 0.1), 12);

    const hyped = applyFinanceEffect(s, { kind: 'guidance', revenueMult: 1.1, marginDelta: 0.02 }, ctx);
    expect(hyped.finance.sandbag).toBe(0);
    expect(applyFinanceEffect(s, { kind: 'guidance', revenueMult: 1, marginDelta: -0.05 }, ctx).finance.sandbag).toBe(0);
  });
});

// --- E2 ---------------------------------------------------------------------------------------------------------

function tech(id: string, over: Partial<TechNode> = {}): TechNode {
  return { id, name: id.toUpperCase(), discipline: 'hardware', era: 1, type: 'tech', baseCost: 30, prereqs: { all: [], any: [], era: 1 }, doctrineGroup: null, effects: [], moonshot: null, starting: false, flavor: '', ...over };
}
const SHOT = tech('shot', {
  type: 'moonshot',
  discipline: 'data',
  era: 5,
  baseCost: 300,
  prereqs: { all: [], any: [], era: 5 },
  moonshot: { successBase: 0.25, related: [], maxChance: 0.85, computePerWeek: 0, failure: { keepFrac: 0.4, cooldownWeeks: 26, investorRepHit: 10, consumerRepHit: 3 }, victory: null },
});
const GRANT_DATA: GameData = { ...TEST_DATA, techTree: [SHOT, tech('plain', { era: 5, prereqs: { all: [], any: [], era: 5 } })] };

function grantGame(era = 5, valuation = 1e6): GameState {
  const s0 = createGame({ seed: 4, difficulty: 'normal' }, GRANT_DATA);
  const s = withCompany({ ...s0, world: { ...s0.world, era } }, { cash: 1e15 });
  return { ...s, research: { ...s.research, queue: ['shot', 'plain'] }, finance: { ...s.finance, valuation } };
}

describe('M39 E2: moonshot grant', () => {
  const G = BALANCE.research.grant;

  it('(4) price = max(premium × pay price, valueFrac × value / cost); a grant buys amount / price RP', () => {
    for (const valuation of [1, 1e15]) {
      const s = grantGame(5, valuation);
      const ctx = makeContext(s, GRANT_DATA);
      const q = grantQuote(s, 'shot', ctx);
      const cost = nodeCost(SHOT, s.research, 5, BALANCE.research, ctx.diff);
      const payTerm = G.premium * contractRpPrice(s, BALANCE, ctx.diff);
      const valueTerm = (G.valueFrac * valuation) / cost;
      expect(q.reason).toBeNull();
      expect(q.cost).toBeCloseTo(cost, 9);
      expect(q.pricePerRp).toBeCloseTo(Math.max(payTerm, valueTerm), 6);
      expect(q.pricePerRp).toBe(valuation === 1 ? q.payTerm : q.valueTerm);
      const amount = 0.1 * cost * q.pricePerRp;
      const r = applyAction(s, { type: 'fundMoonshot', nodeId: 'shot', amount }, ctx);
      expect(r.error).toBeNull();
      expect(r.state.research.progress.shot).toBeCloseTo(0.1 * cost, 6);
      expect(r.state.research.grants.shot).toBeCloseTo(0.1 * cost, 6);
      expect(r.state.company.cash).toBeCloseTo(s.company.cash - amount, 0);
    }
    // 30% of a moonshot at the value term costs 15% of the company value.
    const rich = grantGame(5, 1e15);
    const q = grantQuote(rich, 'shot', makeContext(rich, GRANT_DATA));
    expect(q.maxAmount / 1e15).toBeCloseTo(G.maxFrac * G.valueFrac, 9);
  });

  it('(4) refused over 30% of the cost, below era 5, for a non-moonshot or an unqueued node; state and rng unchanged', () => {
    const s = grantGame(5, 1e15);
    const ctx = makeContext(s, GRANT_DATA);
    const q = grantQuote(s, 'shot', ctx);
    const over = applyAction(s, { type: 'fundMoonshot', nodeId: 'shot', amount: q.maxAmount * 1.01 }, ctx);
    expect(over.error).toMatch(/at most/i);
    expect(over.state).toBe(s);
    expect(over.state.rng).toEqual(s.rng);
    // Up to the cap in two steps, then nothing more.
    const a = applyAction(s, { type: 'fundMoonshot', nodeId: 'shot', amount: q.maxAmount / 2 }, ctx).state;
    const b = applyAction(a, { type: 'fundMoonshot', nodeId: 'shot', amount: q.maxAmount / 2 }, ctx);
    expect(b.error).toBeNull();
    expect(b.state.research.grants.shot).toBeCloseTo(G.maxFrac * q.cost, 6);
    const c = applyAction(b.state, { type: 'fundMoonshot', nodeId: 'shot', amount: 1 }, ctx);
    expect(c.error).not.toBeNull();
    expect(c.state).toBe(b.state);

    const era4 = grantGame(4, 1e15);
    const r4 = applyAction(era4, { type: 'fundMoonshot', nodeId: 'shot', amount: 1 }, makeContext(era4, GRANT_DATA));
    expect(r4.error).toMatch(/era 5/);
    expect(r4.state).toBe(era4);
    expect(applyAction(s, { type: 'fundMoonshot', nodeId: 'plain', amount: 1 }, ctx).error).toMatch(/not a moonshot/);
    const unq = { ...s, research: { ...s.research, queue: [] } };
    expect(applyAction(unq, { type: 'fundMoonshot', nodeId: 'shot', amount: 1 }, ctx).error).toMatch(/Queue/);
    expect(applyAction(s, { type: 'fundMoonshot', nodeId: 'shot', amount: -1 }, ctx).error).not.toBeNull();
    const poor = withCompany(s, { cash: 0 });
    expect(applyAction(poor, { type: 'fundMoonshot', nodeId: 'shot', amount: 1 }, ctx).error).toMatch(/cash/);
  });
});

// --- E3 ---------------------------------------------------------------------------------------------------------

const M = BALANCE.victory.milestones;
/** The UI's alert copy budget (src/ui/copyBudget.test.ts). */
const COPY_WORDS = 20;

function claimable(rate = 10, bank = 0): GameState {
  const s0 = createGame({ seed: 7, difficulty: 'normal' });
  const ms = s0.victory.milestones;
  const status = { ...ms.status, moonshot: ms.status.moonshot.map((x, i) => (M.fromEra + i === 3 ? ('met' as const) : x)) };
  const rates = { hardware: rate, software: rate, networking: rate, data: rate, design: rate };
  const banks = { hardware: bank, software: bank, networking: bank, data: bank, design: bank };
  return {
    ...s0,
    world: { ...s0.world, era: 3 },
    company: { ...s0.company, rpRate: rates },
    research: { ...s0.research, banks, queue: [] },
    victory: { ...s0.victory, milestones: { ...ms, status } },
  };
}

describe('M39 E3: claims pay a research burst and lead the goal bar', () => {
  it('(5) a claim adds claimRpWeeks × rate to each bank, and that week the cap is skipped', () => {
    const cap = bankCap(10, BALANCE.research);
    const s = claimable(10, cap);
    const ctx = makeContext(s);
    const r = applyAction(s, { type: 'claimMilestone', path: 'moonshot', era: 3 }, ctx);
    expect(r.error).toBeNull();
    for (const d of Object.keys(s.research.banks) as Discipline[]) expect(r.state.research.banks[d]).toBeCloseTo(cap + M.claimRpWeeks * 10, 9);
    expect(r.state.research.capFreeTick).toBe(s.tick);
    const week = researchSystem(r.state, { ...ctx, rng: createRng(r.state.rng) });
    expect(week.research.banks.hardware).toBeCloseTo(cap + (M.claimRpWeeks + 1) * 10, 9);
    const next = researchSystem({ ...week, tick: week.tick + 1 }, { ...ctx, rng: createRng(week.rng) });
    expect(next.research.banks.hardware).toBeCloseTo(cap, 9);
    // Off: claimRpWeeks 0 leaves the banks alone.
    const OFF: Balance = { ...BALANCE, victory: { ...BALANCE.victory, milestones: { ...M, claimRpWeeks: 0 } } };
    const off = applyAction(s, { type: 'claimMilestone', path: 'moonshot', era: 3 }, makeContext(s, gameData, OFF));
    expect(off.state.research).toBe(s.research);
  });

  it('(6) the goal bar picks the claimable milestone over a nearer goal, labelled with its effect', () => {
    const s = claimable();
    const ctx = makeContext(s);
    const g = claimGoal(s, ctx);
    expect(g).toMatchObject({ path: 'moonshot', era: 3 });
    expect(g?.label).toMatch(/^Claim: Moonshot era 3 → cost −\d+%, \+8 weeks of research \(rivals angry\)$/);
    expect(g?.label.split(/\s+/).length).toBeLessThanOrEqual(COPY_WORDS);
    expect(claimGoal(createGame({ seed: 7, difficulty: 'normal' }), ctx)).toBeNull();
  });
});

// --- F1 ---------------------------------------------------------------------------------------------------------

const D = BALANCE.economy.drive;

function hiringGame(): GameState {
  const s0 = createGame({ seed: 11, difficulty: 'normal' });
  return withCompany(s0, { cash: 1e7, candidates: [], nextCandidateRefreshTick: s0.tick + 100 });
}

/** Runs the staff step only, `n` weeks, returning the new candidates per week. */
function staffWeeks(s: GameState, n: number): { state: GameState; fresh: Candidate[][] } {
  const ctx = makeContext(s);
  let cur = s;
  const fresh: Candidate[][] = [];
  for (let i = 0; i < n; i++) {
    const before = new Set(cur.company.candidates.map((c) => c.id));
    const rng = createRng(cur.rng);
    cur = staffSystem(cur, { ...ctx, rng });
    fresh.push(cur.company.candidates.filter((c) => !before.has(c.id)));
    cur = { ...cur, tick: cur.tick + 1, rng: rng.getState() };
  }
  return { state: cur, fresh };
}

describe('M39 F1: recruiting drive', () => {
  it('(1) stars: cash − cost; 4 refreshes in 8 weeks, each with +3 stars; refused while active or cooling down', () => {
    const s = hiringGame();
    const ctx = makeContext(s);
    const cost = driveCost(s, 'stars');
    expect(cost).toBeCloseTo(D.cost.stars * eraScale(s.world.era, BALANCE), 9);
    const r = applyAction(s, { type: 'startRecruitingDrive', kind: 'stars' }, ctx);
    expect(r.error).toBeNull();
    expect(r.state.company.cash).toBeCloseTo(s.company.cash - cost, 6);
    expect(r.state.company.recruiting).toEqual({ kind: 'stars', untilTick: s.tick + D.weeks });
    expect(r.state.company.recruitCooldownUntil).toBe(s.tick + D.weeks + D.cooldownWeeks);
    expect(applyAction(r.state, { type: 'startRecruitingDrive', kind: 'bootcamp' }, ctx).error).toMatch(/already running/);

    const pool = BALANCE.economy.poolSize[0] ?? 0;
    const run = staffWeeks(r.state, D.weeks + 1);
    const counts = run.fresh.map((c) => c.length);
    expect(counts).toEqual([pool + 3, 0, pool + 3, 0, pool + 3, 0, pool + 3, 0, 0]);
    for (const week of run.fresh.filter((w) => w.length > 0)) {
      const extra = week.slice(pool);
      expect(extra.every((c) => (D.stars.roles ?? []).includes(c.role))).toBe(true);
    }
    expect(run.state.company.recruiting).toBeNull();
    const cooling = applyAction(run.state, { type: 'startRecruitingDrive', kind: 'stars' }, makeContext(run.state));
    expect(cooling.error).toMatch(/next drive can start/);
    const later = { ...run.state, tick: r.state.company.recruitCooldownUntil };
    expect(applyAction(later, { type: 'startRecruitingDrive', kind: 'stars' }, makeContext(later)).error).toBeNull();
    const poor = withCompany(s, { cash: cost * 0.99 });
    expect(applyAction(poor, { type: 'startRecruitingDrive', kind: 'stars' }, ctx).state).toBe(poor);
  });

  it('(1) stars skill mean +15 (± sampling) and asks × 1.3; bootcamp skill −10, asks × 0.85', () => {
    const s = hiringGame();
    const co = s.company;
    const input = { era: 1, tick: 0, unitSize: co.unitSize, wageIndex: co.wageIndex, repAvg: 30, mods: s.research.modifiers, diff: makeContext(s).diff, nextId: 1, names: gameData.names };
    const B = BALANCE.economy;
    const sample = (drive?: (typeof input & { drive: NonNullable<Parameters<typeof generateCandidates>[1]['drive']> })['drive']) => {
      const out = generateCandidates(4000, { ...input, ...(drive ? { drive } : {}) }, B, createRng([1, 2, 3, 4])).candidates;
      const skill = out.reduce((t, c) => t + c.skill, 0) / out.length;
      const ask = out.reduce((t, c) => t + c.askSalary / marketSalary(c.role, c.skill, input, B, input.mods, input.diff), 0) / out.length;
      return { skill, ask, out };
    };
    const base = sample();
    const stars = sample({ ...D.stars, roles: D.stars.roles });
    const boot = sample({ ...D.bootcamp, roles: D.bootcamp.roles });
    expect(stars.skill - base.skill).toBeGreaterThan(D.stars.skillAdd - 1.5);
    expect(stars.skill - base.skill).toBeLessThan(D.stars.skillAdd + 1.5);
    expect(boot.skill - base.skill).toBeGreaterThan(D.bootcamp.skillAdd - 1.5);
    expect(boot.skill - base.skill).toBeLessThan(D.bootcamp.skillAdd + 1.5);
    expect(stars.ask / base.ask).toBeCloseTo(D.stars.askMult, 2);
    expect(boot.ask / base.ask).toBeCloseTo(D.bootcamp.askMult, 2);
    expect(boot.out.every((c) => c.rampAdd === D.bootcamp.rampAdd)).toBe(true);
    expect(stars.out.every((c) => c.rampAdd === undefined)).toBe(true);
  });

  it('(1) a bootcamp hire ramps rampWeeks + 4', () => {
    const s = hiringGame();
    const r = applyAction(s, { type: 'startRecruitingDrive', kind: 'bootcamp' }, makeContext(s));
    const run = staffWeeks(r.state, 1);
    const pool = BALANCE.economy.poolSize[0] ?? 0;
    expect(run.fresh[0]).toHaveLength(pool + D.bootcamp.extra);
    const cand = run.fresh[0]?.[pool];
    if (!cand) throw new Error('no bootcamp candidate');
    const hired = applyAction(run.state, { type: 'hire', candidateId: cand.id, salary: cand.askSalary * 2 }, makeContext(run.state));
    expect(hired.error).toBeNull();
    expect(hired.state.company.staff.at(-1)?.rampWeeksLeft).toBe(BALANCE.economy.rampWeeks + D.bootcamp.rampAdd);
  });
});

// --- F2 ---------------------------------------------------------------------------------------------------------

const RB = BALANCE.research;
const LANE_DATA: GameData = {
  ...TEST_DATA,
  techTree: [tech('hw1', { baseCost: 1e6 }), tech('sw1', { discipline: 'software', baseCost: 1e6 }), tech('sw2', { discipline: 'software', baseCost: 30 })],
};
/** No breakthroughs, so spending is exact; the spec's lane threshold 0.75 (the shipped openFrac is tuned in balance.ts). */
const NO_BT: Balance = { ...BALANCE, research: { ...RB, btBase: 0, lanes: { openFrac: 0.75, max: 5 } } };
const laneOff = (openFrac: number): Balance => ({ ...NO_BT, research: { ...NO_BT.research, lanes: { ...RB.lanes, openFrac } } });

/** One slot (no researchers), hw1 first in the queue, software bank at `frac` of its cap after this week's banking. */
function laneGame(frac: number, queue = ['hw1', 'sw1']): GameState {
  const s0 = createGame({ seed: 5, difficulty: 'normal' }, LANE_DATA, NO_BT);
  return laneState(s0, frac, queue);
}
function laneState(s0: GameState, frac: number, queue: string[]): GameState {
  const rate = 10;
  const cap = bankCap(rate, RB);
  const rates = { hardware: rate, software: rate, networking: 0, data: 0, design: 0 };
  const banks = { hardware: 100, software: frac * cap - rate, networking: 0, data: 0, design: 0 };
  return { ...s0, company: { ...s0.company, staff: [], rpRate: rates }, research: { ...s0.research, banks, queue } };
}
function researchWeeks(s: GameState, n: number, balance: Balance = NO_BT, rng?: Rng): GameState {
  const ctx: TickContext = makeContext(s, LANE_DATA, balance);
  let cur = s;
  for (let i = 0; i < n; i++) {
    const r = rng ?? createRng(cur.rng);
    cur = researchSystem(cur, { ...ctx, rng: r });
    cur = { ...cur, tick: cur.tick + 1, rng: rng ? cur.rng : r.getState() };
  }
  return cur;
}

describe('M39 F2: overflow research lanes', () => {
  it('(2) a lane opens at 0.75 of the cap, not at 0.74, and stays until its node completes even if the bank drains', () => {
    const under = researchWeeks(laneGame(0.74), 1);
    expect(under.research.lanes.software).toBeNull();
    expect(under.research.progress.sw1 ?? 0).toBe(0);
    const at = researchWeeks(laneGame(0.75), 1);
    expect(at.research.active).toEqual(['hw1']);
    expect(at.research.lanes.software).toBe('sw1');
    expect(at.research.progress.sw1).toBeGreaterThan(0);
    // Drain the bank: the lane holds (no flicker) and spends what comes in.
    const drained = { ...at, research: { ...at.research, banks: { ...at.research.banks, software: 0 } } };
    const later = researchWeeks(drained, 3);
    expect(later.research.lanes.software).toBe('sw1');
    // A cheap node completes in its lane, which then closes.
    const cheap = researchWeeks(laneGame(0.75, ['hw1', 'sw2']), RB.minWeeks + 1);
    expect(cheap.research.owned.sw2).toBeDefined();
    expect(cheap.research.lanes.software).toBeNull();
    // Leaving the queue closes it too.
    const left = researchWeeks({ ...at, research: { ...at.research, queue: ['hw1'] } }, 1);
    expect(left.research.lanes.software).toBeNull();
  });

  it('(3) no lane for a discipline that already has an active slot', () => {
    // hw1 holds the slot; the hardware bank is full too, but hardware is busy, so only software opens.
    const s = laneGame(0.75, ['hw1', 'sw1']);
    const full = { ...s, research: { ...s.research, banks: { ...s.research.banks, hardware: bankCap(10, RB) } } };
    const out = researchWeeks(full, 1);
    expect(out.research.lanes.hardware).toBeNull();
    expect(out.research.lanes.software).toBe('sw1');
    // With sw1 on top, software holds the slot and hw1 runs in the hardware lane instead.
    const flipped = researchWeeks({ ...full, research: { ...full.research, queue: ['sw1', 'hw1'] } }, 1);
    expect(flipped.research.active).toEqual(['sw1']);
    expect(flipped.research.lanes.software).toBeNull();
    expect(flipped.research.lanes.hardware).toBe('hw1');
  });

  it('(4) openFrac 1.01 → no lane ever, the research slice as without lanes', () => {
    const s = laneGame(1);
    const off = researchWeeks(s, 6, laneOff(1.01));
    const none = researchWeeks(s, 6, { ...NO_BT, research: { ...NO_BT.research, lanes: { openFrac: 0.75, max: 0 } } });
    expect(Object.values(off.research.lanes).every((x) => x === null)).toBe(true);
    expect(off.research).toEqual(none.research);
    expect(off.research.progress.sw1 ?? 0).toBe(0);
  });

  it('(5) one breakthrough draw per active slot or lane', () => {
    const B75: Balance = { ...BALANCE, research: { ...RB, lanes: { openFrac: 0.75, max: 5 } } };
    const draws = (s: GameState): number => {
      let n = 0;
      const base = createRng(s.rng);
      const rng: Rng = { ...base, next: () => base.next(), int: (a, b) => base.int(a, b), pick: (x) => base.pick(x), weighted: (x, w) => base.weighted(x, w), normal: (m, sd) => base.normal(m, sd), shuffle: (x) => base.shuffle(x), getState: () => base.getState(), chance: (p) => ((n += 1), base.chance(p)) };
      researchWeeks(s, 1, B75, rng);
      return n;
    };
    expect(draws(laneGame(0.5))).toBe(1);
    expect(draws(laneGame(0.75))).toBe(2);
  });

  it('the shipped openFrac opens a lane only at its threshold', () => {
    const OPEN = RB.lanes.openFrac;
    expect(OPEN).toBeLessThanOrEqual(1);
    const SHIP: Balance = { ...BALANCE, research: { ...RB, btBase: 0 } };
    expect(researchWeeks(laneGame(OPEN), 1, SHIP).research.lanes.software).toBe('sw1');
    expect(researchWeeks(laneGame(OPEN - 0.01), 1, SHIP).research.lanes.software).toBeNull();
  });

  it('lanes are capped at lanes.max', () => {
    const s = laneGame(0.75);
    const one: Balance = { ...NO_BT, research: { ...NO_BT.research, lanes: { openFrac: 0.75, max: 0 } } };
    expect(researchWeeks(s, 1, one).research.lanes.software).toBeNull();
  });
});

// --- F3 ---------------------------------------------------------------------------------------------------------

describe('M39 F3: idle-cash advice', () => {
  const k = ALERTS.advisor;
  const idle = (yearsOfBurn: number, era = 1, launched = true): GameState => {
    const s0 = createGame({ seed: 2, difficulty: 'normal' });
    const burn = 1000;
    const products = launched ? [makeProduct({ id: 'p1', launchedTick: 0 })] : [];
    return { ...s0, products, world: { ...s0.world, era }, company: { ...s0.company, burn: { ...ZERO_BURN, salaries: burn, total: burn }, cash: yearsOfBurn * 52 * burn } };
  };
  const item = (s: GameState) => advise(s, makeContext(s), { ...k, maxItems: 99 }).find((a) => a.cause === 'idle-cash');

  it('a Soon item at ≥ 5 years of burn in eras ≤ 3, naming the years and the pool refresh', () => {
    const a = item(idle(6.2));
    expect(a).toMatchObject({ severity: 'warn', screen: 'people', focus: 'recruiting-drive', fix: [] });
    expect(a?.text).toBe('Invest: 6 years of costs in the bank.');
    expect(a?.fixText).toBe(`Hire researchers (pool refreshes every ${String(BALANCE.economy.refreshWeeks[0])} weeks) or run a recruiting drive.`);
    expect(item(idle(4.9))).toBeUndefined();
    expect(item(idle(9, 4))).toBeUndefined();
    expect(item(idle(9, 3))).toBeDefined();
  });

  it('not before a product has launched (a fresh garage is not a hoard)', () => {
    expect(item(idle(9, 1, false))).toBeUndefined();
    const g = createGame({ seed: 1, difficulty: 'normal' });
    expect(g.company.cash).toBeGreaterThanOrEqual(k.idleCashYears * 52 * g.company.burn.total);
    expect(item(g)).toBeUndefined();
  });
});

// --- save v7, codec ---------------------------------------------------------------------------------------------

describe('M39 E/F state: save v7 and the replay codec', () => {
  it('a v6 save migrates with the neutral defaults', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(7); // M39 G: v8 adds the sprint fields
    const s = createGame({ seed: 1, difficulty: 'normal' });
    const raw = JSON.parse(serialize(s)) as Record<string, Record<string, unknown>>;
    delete raw.finance?.sandbag;
    delete raw.research?.lanes;
    delete raw.research?.grants;
    delete raw.research?.capFreeTick;
    delete raw.company?.recruiting;
    delete raw.company?.recruitCooldownUntil;
    const v6 = { ...raw, version: 6 };
    const out = migrate(v6) as unknown as GameState;
    expect(out.finance.sandbag).toBe(0);
    expect(out.research.lanes).toEqual({ hardware: null, software: null, networking: null, data: null, design: null });
    expect(out.research.grants).toEqual({});
    expect(out.research.capFreeTick).toBe(-1);
    expect(out.company.recruiting).toBeNull();
    expect(out.company.recruitCooldownUntil).toBe(0);
    const back = deserialize(JSON.stringify(v6));
    expect(back.finance.sandbag).toBe(0);
    expect(back.company.recruiting).toBeNull();
  });

  it('the codec packs both new actions by schema (not raw) and decodes them back', () => {
    const cases: [GameState, Action, GameData][] = [
      [hiringGame(), { type: 'startRecruitingDrive', kind: 'bootcamp' }, gameData],
      [grantGame(5, 1e15), { type: 'fundMoonshot', nodeId: 'shot', amount: 123_456 }, GRANT_DATA],
    ];
    for (const [s, action, data] of cases) {
      const ctx = makeContext(s, data);
      const enc = encodeAction(s, action, INITIAL_CURSOR, ctx);
      expect(enc.action).toEqual(action);
      const r = new Reader(enc.text);
      const head = readHeader(r, { ...INITIAL_CURSOR });
      expect(head.code).toBe(ACTION_CODE_ORDER.indexOf(action.type));
      expect(head.code).not.toBe(RAW_CODE);
      expect(readBody(r, head.code, s, { ...INITIAL_CURSOR }, ctx)).toEqual(action);
    }
  });

  it('a drive replays identically through step', () => {
    const s = hiringGame();
    const ctx = makeContext(s);
    const a = step(s, [{ type: 'startRecruitingDrive', kind: 'stars' }], ctx);
    const b = step(s, [{ type: 'startRecruitingDrive', kind: 'stars' }], ctx);
    expect(serialize(a)).toBe(serialize(b));
    expect(a.company.candidates.length).toBeGreaterThan(s.company.candidates.length);
  });
});
