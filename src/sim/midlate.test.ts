// M27 chunk 3, the mid-game race (docs/specs/midlate-game.md §8 tests 5, 8 and 9; stakes and startup prices, tests
// 6–7, are in mna.test.ts): era milestones and the bank (victoryBars), front-runner pressure, save migration and
// determinism with no new RNG draws.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
import { applyAction, createGame, deserialize, makeContext, serialize, step } from './index';
import { claimPreview, milestoneCards, newlyMetMilestones, pressureView } from './milestones';
import { nodeCost } from './research';
import { createRng } from './rng';
import type { Rng } from './rng';
import { rivalAggression, rivalsSystem } from './systems/rivals';
import { frontRunnerPressure, milestoneMetrics, referenceRp, victoryBars, victoryMetrics, victorySystem, wonPath } from './systems/victory';
import { PIPELINE } from './tick';
import { victoryPaths, victoryProgress } from './victorySelectors';
import { PERF_TEST_TIMEOUT_MS, makeRival } from './test-utils';
import type { Balance, GameState, TickContext, VictoryPath } from './types';

const MS = BALANCE.victory.milestones;
const F = BALANCE.rivals.frontRunner;

function game(over: Partial<GameState> = {}): { s: GameState; ctx: TickContext } {
  const g = createGame({ seed: 9, difficulty: 'normal' }, gameData, BALANCE);
  const s: GameState = { ...g, events: { ...g.events, queue: [], pending: null }, ...over };
  return { s, ctx: makeContext(s, gameData, BALANCE) };
}

/** Era `era` at half its progress, with a research rate of `rpMult` × the reference strong rival's (moonshot metric). */
function inEra(s: GameState, era: number, rpMult = 10): GameState {
  const w = { ...s, world: { ...s.world, era, eraProgress: 0.5 } };
  const ref = referenceRp(w, BALANCE);
  return { ...w, company: { ...w.company, rpRate: { hardware: rpMult * ref, software: 0, networking: 0, data: 0, design: 0 } } };
}

/** Runs only the victory step `n` times, advancing the clock. */
function runVictory(s0: GameState, ctx: TickContext, n: number): GameState {
  let s = s0;
  for (let i = 0; i < n && s.status === 'running'; i++) s = { ...victorySystem(s, ctx), tick: s.tick + 1 };
  return s;
}

const statusOf = (s: GameState, path: VictoryPath, era: number): string | undefined => s.victory.milestones.status[path][era - MS.fromEra];

describe('M27 §8.5 era milestones', () => {
  it('the metric at the target for 12 weeks → not met; 13 → met and logged; an era change resets the counters', () => {
    const { s: s0, ctx } = game();
    const s = inEra(s0, 2);
    expect(milestoneMetrics(s, s.victory, victoryMetrics(s, ctx), BALANCE).moonshot).toBeCloseTo(10, 9);
    const w12 = runVictory(s, ctx, MS.holdWeeks - 1);
    expect(w12.victory.milestones.weeks.moonshot).toBe(MS.holdWeeks - 1);
    expect(statusOf(w12, 'moonshot', 2)).toBe('open');
    const w13 = runVictory(w12, ctx, 1);
    expect(statusOf(w13, 'moonshot', 2)).toBe('met');
    expect(w13.log.some((l) => l.kind === 'good' && /Milestone met: Moonshot, era 2/.test(l.text))).toBe(true);
    expect(newlyMetMilestones(w12, w13)).toEqual([{ path: 'moonshot', era: 2 }]);
    // Other paths are untouched (private company, no dominated segment, no platform).
    expect(statusOf(w13, 'marketCap', 3)).toBe('open');
    // A null target (no Market Cap milestone in era 2: no company is public yet) is skipped from the start.
    expect(MS.targets.marketCap[0]).toBeNull();
    expect(statusOf(w13, 'marketCap', 2)).toBe('skipped');
    expect(w13.victory.milestones.weeks.dominance).toBe(0);
    // Era change: counters restart from 0 (this week counts as the first of the new era).
    const e3 = runVictory(inEra({ ...w13, world: { ...w13.world } }, 3), ctx, 1);
    expect(e3.victory.milestones.era).toBe(3);
    expect(e3.victory.milestones.weeks.moonshot).toBe(1);
    // Below the era-3 target the counter stays at 0.
    const low = runVictory(inEra(w13, 3, 1.1), ctx, 3);
    expect(low.victory.milestones.weeks.moonshot).toBe(0);
    // A met milestone of a past era stays claimable.
    expect(statusOf(low, 'moonshot', 2)).toBe('met');
  });

  it('claim → bank and +10 grudge on every active rival (capped); a claim after era 5 begins errors with the state unchanged', () => {
    const { s: s0, ctx } = game();
    const r = (id: string, grudge: number, status: 'active' | 'dead' = 'active') => makeRival(id, [], { grudge, status });
    const met = runVictory(inEra({ ...s0, rivals: [r('a', 30), r('b', 95), r('c', 10, 'dead')] }, 2), ctx, MS.holdWeeks);
    const out = applyAction(met, { type: 'claimMilestone', path: 'moonshot', era: 2 }, ctx);
    expect(out.error).toBeNull();
    expect(statusOf(out.state, 'moonshot', 2)).toBe('claimed');
    expect(out.state.victory.milestones.bank.moonshot).toBeCloseTo(MS.bankPerClaim.moonshot, 12);
    expect(out.state.rivals.map((x) => x.grudge)).toEqual([30 + MS.claimGrudge, BALANCE.rivals.grudgeMax, 10]);
    // Twice, or an open one: errors.
    expect(applyAction(out.state, { type: 'claimMilestone', path: 'moonshot', era: 2 }, ctx).error).toMatch(/already claimed/);
    expect(applyAction(met, { type: 'claimMilestone', path: 'dominance', era: 2 }, ctx).error).toMatch(/not been met/);
    expect(applyAction(met, { type: 'claimMilestone', path: 'dominance', era: 7 }, ctx).error).toMatch(/eras 2 to 4/);
    // Era 5: unchanged state and an error.
    const late = { ...met, world: { ...met.world, era: MS.toEra + 1 } };
    const res = applyAction(late, { type: 'claimMilestone', path: 'moonshot', era: 2 }, ctx);
    expect(res.error).toMatch(/era 5 has begun/);
    expect(res.state).toBe(late);
    // Shadow mode (calibration pass 0): met but never claimable.
    const shadow: Balance = { ...BALANCE, victory: { ...BALANCE.victory, milestones: { ...MS, shadow: true } } };
    expect(applyAction(met, { type: 'claimMilestone', path: 'moonshot', era: 2 }, makeContext(met, gameData, shadow)).error).toMatch(/shadow/);
  });

  it('holdEff, thresholdEff and the moonshot cost factor come from victoryBars; progress, blockers and the win use them', () => {
    const { s: s0, ctx } = game();
    const V = BALANCE.victory;
    const bank = { marketCap: 0.09, dominance: 0.21, moonshot: 0.12, legacy: 0.21 };
    const s = { ...s0, victory: { ...s0.victory, milestones: { ...s0.victory.milestones, bank } } };
    const bars = victoryBars(s, BALANCE);
    expect(bars.dominanceHold).toBe(Math.ceil(V.dominance.holdWeeks * 0.79));
    expect(bars.dominanceHold).toBe(83);
    expect(bars.legacyHold).toBe(124);
    expect(bars.marketCapThreshold).toBeCloseTo(V.marketCap.threshold * 0.91, 0);
    expect(bars.moonshot.costMult).toBeCloseTo(V.moonshot.costMult * 0.88, 12);
    // An empty bank changes nothing.
    const none = victoryBars(s0, BALANCE);
    expect([none.dominanceHold, none.legacyHold, none.marketCapThreshold]).toEqual([V.dominance.holdWeeks, V.legacy.holdWeeks, V.marketCap.threshold]);
    expect(none.moonshot).toBe(V.moonshot);
    // M28 chunk D round 2: the difficulty's marketCapBarMult scales the Market Cap bar before the bank; absent → 1.
    const scaled = victoryBars(s, BALANCE, { marketCapBarMult: 1.25 });
    expect(scaled.marketCapBase).toBeCloseTo(V.marketCap.threshold * 1.25, 0);
    expect(scaled.marketCapThreshold).toBeCloseTo(V.marketCap.threshold * 1.25 * 0.91, 0);
    expect(victoryBars(s, BALANCE, {}).marketCapThreshold).toBe(bars.marketCapThreshold);
    expect([scaled.dominanceHold, scaled.legacyHold]).toEqual([bars.dominanceHold, bars.legacyHold]);
    const view = victoryPaths(s, { data: gameData, balance: BALANCE, diff: { ...ctx.diff, marketCapBarMult: 1.25 } }).find((p) => p.path === 'marketCap');
    expect(view?.bar.base).toBeCloseTo(V.marketCap.threshold * 1.25, 0);
    expect(view?.bar.effective).toBeCloseTo(scaled.marketCapThreshold, 0);
    // Research cost of a victory moonshot.
    const shot = gameData.techTree.find((n) => n.moonshot?.victory);
    if (!shot) throw new Error('no victory moonshot in the data');
    const base = nodeCost(shot, s.research, s.world.era, BALANCE.research, ctx.diff, V.moonshot);
    expect(nodeCost(shot, s.research, s.world.era, BALANCE.research, ctx.diff, bars.moonshot)).toBeCloseTo(base * 0.88, 6);
    // Blockers and the panel read the effective holds.
    const late = { ...s, world: { ...s.world, era: 5 }, victory: { ...s.victory, dominanceWeeks: 82 } };
    const dom = victoryPaths(late, ctx).find((p) => p.path === 'dominance');
    expect(dom?.holdWeeks).toBe(83);
    expect(dom?.bar).toEqual({ base: V.dominance.holdWeeks, effective: 83, bank: 0.21 });
    // Progress reads holdEff: 82 of 83 weeks is closer to done than 82 of 104.
    const unbanked = { ...late, victory: { ...late.victory, milestones: s0.victory.milestones } };
    expect(victoryProgress(late, ctx).dominance).toBeGreaterThan(victoryProgress(unbanked, ctx).dominance);
    // The win: 83 weeks is enough with the bank, not without it.
    const won = { ...late, victory: { ...late.victory, dominanceWeeks: 83 } };
    expect(wonPath(won, BALANCE)).toBe('dominance');
    expect(wonPath({ ...won, victory: { ...won.victory, milestones: s0.victory.milestones } }, BALANCE)).toBeNull();
  });

  it('the claim preview quotes the bar change and the grudge; scenario starts skip earlier eras', () => {
    const { s } = game();
    const p = claimPreview(s, 'dominance', BALANCE);
    expect(p.barText).toBe('Dominance hold 104 → 97 weeks');
    expect(p.grudge).toBe(10);
    expect(p.aggression).toBeCloseTo(1.2, 9);
    expect(p.halfLifeWeeks).toBe(69);
    const cards = milestoneCards(s);
    expect(cards.map((c) => c.path)).toEqual(BALANCE.victory.order);
    const scenario = gameData.scenarios.find((sc) => sc.era === 3);
    if (scenario) {
      const g = createGame({ seed: 3, difficulty: 'normal', scenarioId: scenario.id });
      expect(g.victory.milestones.status.legacy).toEqual(['skipped', 'open', 'open']);
    }
    const e5 = gameData.scenarios.find((sc) => sc.era >= 5);
    if (e5) {
      const g = createGame({ seed: 3, difficulty: 'normal', scenarioId: e5.id });
      expect(g.victory.milestones.status.marketCap.every((x) => x === 'skipped')).toBe(true);
    }
  });
});

describe('M27 §8.8 front-runner pressure', () => {
  const metricsWith = (s: GameState, ctx: TickContext) => victoryMetrics(s, ctx);

  it('era 4 → 0; era 5 Legacy hold 25% → 0, 100% → aggr × 1.75; a moonshot at 60% → 0.75 × (0.6 − 0.25) / 0.75', () => {
    const { s: s0, ctx } = game();
    const hold = victoryBars(s0, BALANCE, ctx.diff).legacyHold;
    const at = (era: number, legacyWeeks: number): GameState => ({ ...s0, world: { ...s0.world, era }, victory: { ...s0.victory, legacyWeeks } });
    const p = (s: GameState): number => frontRunnerPressure(s, s.victory, metricsWith(s, ctx), BALANCE);
    expect(p(at(4, hold))).toBe(0);
    expect(p(at(5, hold * 0.25))).toBe(0);
    expect(p(at(5, hold))).toBeCloseTo(F.max, 12);
    const r = makeRival('r', [], { grudge: 0 });
    const full = { ...s0, victory: { ...s0.victory, pressure: F.max } };
    expect(rivalAggression(r, full, ctx)).toBeCloseTo(ctx.diff.rivalAggressionMult * 1.75, 12);
    // Moonshot lead: an active victory moonshot at 60% of its cost.
    const lead = frontRunnerPressure(s0, { dominanceWeeks: 0, legacyWeeks: 0, marketCapWeeks: 0 }, { bars: victoryBars(s0, BALANCE), activeMoonshotMetric: 0.6 }, BALANCE);
    expect(lead).toBe(0); // era 1
    const e5 = { ...s0, world: { ...s0.world, era: 5 } };
    const m = frontRunnerPressure(e5, { dominanceWeeks: 0, legacyWeeks: 0, marketCapWeeks: 0 }, { bars: victoryBars(e5, BALANCE), activeMoonshotMetric: 0.6 }, BALANCE);
    expect(m).toBeCloseTo((0.75 * (0.6 - 0.25)) / 0.75, 12);
    // A banked Legacy hold is "further along" at the same weeks.
    const banked = { ...at(5, 62), victory: { ...at(5, 62).victory, milestones: { ...s0.victory.milestones, bank: { marketCap: 0, dominance: 0, moonshot: 0, legacy: 0.21 } } } };
    expect(p(banked)).toBeGreaterThan(p(at(5, 62)));
  });

  it('the victory step writes it; the rivals read last tick’s value (rivals run before victory in the pipeline)', () => {
    const names = PIPELINE.map((x) => x.name);
    expect(names.indexOf('rivals')).toBeLessThan(names.indexOf('victory'));
    const { s: s0, ctx } = game();
    const hold = victoryBars(s0, BALANCE, ctx.diff).legacyHold;
    const s = { ...s0, world: { ...s0.world, era: 5 }, victory: { ...s0.victory, legacyWeeks: hold / 2 } };
    // The victory step resets legacyWeeks (the condition does not hold here) and writes the pressure of that week.
    const after = victorySystem(s, ctx);
    expect(after.victory.pressure).toBe(0);
    const pre = { ...s, victory: { ...s.victory, pressure: 0.3 } };
    const r = makeRival('r', [], { grudge: 50 });
    expect(rivalAggression(r, pre, ctx)).toBeCloseTo(ctx.diff.rivalAggressionMult * 2 * 1.3, 12);
    const view = pressureView(pre, ctx);
    expect(view?.mult).toBeCloseTo(1.3, 12);
    expect(view?.leadPath).toBe('legacy');
    expect(view?.text).toMatch(/Rivals x1\.30 aggressive: you are 50% through the Legacy hold/);
    expect(pressureView(s0, ctx)).toBeNull();
  });
});

describe('M27 §1.2 board seat after a claim (review fix)', () => {
  it('a seated rival at grudge 15 takes the +10 claim grudge, and the next rivals step clamps it to the seat cap', () => {
    const { s: s0, ctx } = game();
    const r0 = s0.rivals.find((r) => r.status === 'active');
    if (!r0) throw new Error('no active rival');
    const ms = s0.victory.milestones;
    const status = { ...ms.status, marketCap: ms.status.marketCap.map((x, i) => (MS.fromEra + i === 3 ? ('met' as const) : x)) };
    const s: GameState = {
      ...s0,
      world: { ...s0.world, era: 3 },
      victory: { ...s0.victory, milestones: { ...ms, status, era: 3 } },
      rivals: s0.rivals.map((r) => (r.id === r0.id ? { ...r, grudge: 15 } : r)),
      finance: { ...s0.finance, stakes: [{ rivalId: r0.id, frac: BALANCE.finance.mna.stakes.seatAt, cost: 1, tick: 0 }] },
    };
    const claimed = applyAction(s, { type: 'claimMilestone', path: 'marketCap', era: 3 }, ctx);
    expect(claimed.error).toBeNull();
    const grudgeOf = (g: GameState): number => g.rivals.find((r) => r.id === r0.id)?.grudge ?? NaN;
    expect(grudgeOf(claimed.state)).toBe(15 + MS.claimGrudge);
    const after = rivalsSystem(claimed.state, ctx);
    expect(grudgeOf(after)).toBeLessThanOrEqual(BALANCE.finance.mna.stakes.seatGrudgeCap);
  });
});

describe('M27 §1.4 pressure in the rivals step (review fix)', () => {
  it('the rivals system scales its aggression-driven chances by (1 + victory.pressure)', () => {
    const { s: s0, ctx } = game();
    // A star on the player's staff, so every poaching rival asks for its (aggression-scaled) poach chance.
    const founder = s0.company.staff[0];
    if (!founder) throw new Error('no founder');
    const star = { ...founder, id: 'emp-star', isFounder: false, skill: BALANCE.economy.scaleMax };
    const s: GameState = { ...s0, company: { ...s0.company, staff: [...s0.company.staff, star] } };
    /** Every chance asked of the RNG in one rivals step; chances never fire, so both runs take the same path. */
    const chancesAt = (pressure: number): number[] => {
      const ps: number[] = [];
      const inner = createRng(s.rng);
      // createRng returns a class instance (its methods live on the prototype), so wrap it rather than spread it.
      const rng: Rng = Object.assign(Object.create(inner) as Rng, { chance: (p: number) => (ps.push(p), false) });
      rivalsSystem({ ...s, victory: { ...s.victory, pressure } }, { ...ctx, rng });
      return ps;
    };
    const calm = chancesAt(0);
    const hot = chancesAt(F.max);
    expect(hot.length).toBe(calm.length);
    const scaled = calm.filter((p, i) => p > 0 && Math.abs((hot[i] ?? 0) - p * (1 + F.max)) < 1e-12 * Math.max(1, p));
    expect(scaled.length).toBeGreaterThan(0);
    for (let i = 0; i < calm.length; i++) expect(hot[i] ?? 0).toBeGreaterThanOrEqual((calm[i] ?? 0) - 1e-15);
  });
});

/** An Rng that counts the calls per method (no draws of its own). */
function countingRng(inner: Rng, counts: Record<string, number>): Rng {
  const bump = (k: string): void => {
    counts[k] = (counts[k] ?? 0) + 1;
  };
  return {
    next: () => (bump('next'), inner.next()),
    int: (lo, hi) => (bump('int'), inner.int(lo, hi)),
    chance: (p) => (bump('chance'), inner.chance(p)),
    pick: (items) => (bump('pick'), inner.pick(items)),
    weighted: (items, fn) => (bump('weighted'), inner.weighted(items, fn)),
    normal: (mean, sd) => (bump('normal'), inner.normal(mean, sd)),
    shuffle: (items) => (bump('shuffle'), inner.shuffle(items)),
    getState: () => inner.getState(),
  };
}

/** Runs `ticks` weeks with no actions, recording each tick's draw counts and the RNG state. */
function drawTrace(balance: Balance, ticks: number): { trace: string[]; era: number } {
  let s = createGame({ seed: 41, difficulty: 'hard' }, gameData, balance);
  const ctx = makeContext(s, gameData, balance);
  const out: string[] = [];
  for (let t = 0; t < ticks && s.status === 'running'; t++) {
    const counts: Record<string, number> = {};
    const rng = countingRng(createRng(s.rng), counts);
    const tickCtx: TickContext = { ...ctx, rng };
    for (const stage of PIPELINE) s = stage.run(s, tickCtx);
    s = { ...s, tick: s.tick + 1, rng: rng.getState() };
    out.push(`${String(t)}:${JSON.stringify(counts)}:${s.rng.join(',')}`);
  }
  return { trace: out, era: s.world.era };
}

describe('M27 §8.9 migration and determinism', () => {
  it('a pre-chunk-3 save loads with the defaults (no retroactive milestones, empty bank, no pressure, no stakes)', () => {
    const { s: s0 } = game();
    const s = { ...s0, world: { ...s0.world, era: 3 } };
    const raw = JSON.parse(serialize(s)) as { victory: Record<string, unknown>; finance: Record<string, unknown> };
    delete raw.victory.milestones;
    delete raw.victory.pressure;
    delete raw.finance.stakes;
    const loaded = deserialize(JSON.stringify(raw));
    expect(loaded.victory.pressure).toBe(0);
    expect(loaded.finance.stakes).toEqual([]);
    expect(loaded.victory.milestones.bank).toEqual({ marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 });
    expect(loaded.victory.milestones.weeks).toEqual({ marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 });
    expect(loaded.victory.milestones.status.dominance).toEqual(['skipped', 'open', 'open']);
    expect(loaded.victory.milestones.era).toBe(3);
    // It plays on.
    const ctx = makeContext(loaded);
    expect(() => step(loaded, [], ctx)).not.toThrow();
  });

  it('the same actions give the same results twice', () => {
    const { s: s0, ctx } = game();
    const s = inEra({ ...s0, rivals: s0.rivals }, 2);
    const run = (): GameState => {
      let cur = s;
      for (let t = 0; t < MS.holdWeeks + 2; t++) {
        const acts = t === MS.holdWeeks ? [{ type: 'claimMilestone' as const, path: 'moonshot' as const, era: 2 }] : [];
        cur = step(cur, acts, ctx);
      }
      return cur;
    };
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
  });

  it('no new RNG draws: per-tick draw counts and RNG states match a run with every chunk-3 rule switched off', () => {
    // A rich garage that never runs out of money, so the run reaches the milestone eras and era 5+.
    const rich: Balance = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e12 } };
    const off: Balance = {
      ...rich,
      rivals: { ...BALANCE.rivals, frontRunner: { ...F, max: 0 } },
      victory: { ...BALANCE.victory, milestones: { ...MS, fromEra: 99, toEra: 98 } },
      finance: { ...BALANCE.finance, mna: { ...BALANCE.finance.mna, startups: { ...BALANCE.finance.mna.startups, valueFrac: 0 } } },
    };
    const ticks = BALANCE.time.endTick;
    const on = drawTrace(rich, ticks);
    expect(on.trace.length).toBeGreaterThan(2500);
    expect(on.era).toBeGreaterThanOrEqual(5);
    expect(on.trace).toEqual(drawTrace(off, ticks).trace);
  }, PERF_TEST_TIMEOUT_MS);
});
