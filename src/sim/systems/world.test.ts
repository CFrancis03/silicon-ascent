// World step (docs/specs/events-eras.md §8 test cases 8–10): era windows, pulling the world forward, macro cycle.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../data';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { tickOfYear, yearOfTick } from '../calendar';
import { createGame, designOptions, makeContext, previewProduct, step } from '../index';
import { createRng } from '../rng';
import { deepFreeze } from '../test-utils';
import { eventsSystem } from './events';
import { countDiscovered, discoveryIndex, eraProgressOf, macroTarget, stepMacro, worldSystem } from './world';
import type { Balance, GameState, MacroState, ProductDesign, TickContext } from '../types';

const EPOCH = BALANCE.time.epoch;
const W = BALANCE.world;
const NODES_E1 = discoveryIndex(gameData, W.eraCount).nodesInEra[0] as number;
const TARGET_E1 = (W.eraTechTarget[0] as number) * NODES_E1;

function base(): { s: GameState; ctx: TickContext } {
  const s = createGame({ seed: 3, difficulty: 'normal' }, gameData);
  return { s, ctx: makeContext(s, gameData) };
}

/** A world whose discovery counts are pinned (the signature matches, so the world step does not recount). */
function pinned(s: GameState, discovered: number[], tick: number): GameState {
  const sig = Object.keys(s.research.owned).length + Object.keys(s.research.observed).length;
  return { ...s, tick, world: { ...s.world, discoveredByEra: discovered, discoveredSig: sig } };
}

/** Runs only the world step until the era changes (or `maxTick`); returns the tick whose step transitioned. */
function runUntilTransition(s0: GameState, ctx: TickContext, maxTick: number): { at: number | null; s: GameState; progress: number[] } {
  let s = s0;
  const progress: number[] = [];
  while (s.tick <= maxTick) {
    const rng = createRng(s.rng);
    const next = worldSystem(s, { ...ctx, rng });
    progress.push(next.world.eraProgress);
    if (next.world.era !== s.world.era) return { at: s.tick, s: { ...next, tick: s.tick + 1, rng: rng.getState() }, progress };
    s = { ...next, tick: s.tick + 1, rng: rng.getState() };
  }
  return { at: null, s, progress };
}

describe('world §8.8 era window', () => {
  it('tech target met in 1981 → the transition waits for the window opening in 1983', () => {
    const { s, ctx } = base();
    const met = pinned(s, [Math.ceil(TARGET_E1), 0, 0, 0, 0, 0], tickOfYear(1981, EPOCH));
    const r = runUntilTransition(met, ctx, tickOfYear(1990, EPOCH));
    expect(r.at).toBe(tickOfYear(1983, EPOCH));
    expect(r.s.world.era).toBe(2);
    expect(r.s.world.eraStartTick).toBe(tickOfYear(1983, EPOCH) + 1);
    expect(r.s.world.eraHistory.at(-1)).toEqual({ era: 2, tick: tickOfYear(1983, EPOCH) + 1 });
  });

  it('target never met → the transition is exactly at the window close (1988); progress monotone in [0, 1]; weeksInEra reset', () => {
    const { s, ctx } = base();
    const r = runUntilTransition(pinned(s, [0, 0, 0, 0, 0, 0], 0), ctx, tickOfYear(1990, EPOCH));
    expect(r.at).toBe(tickOfYear(1988, EPOCH));
    for (let i = 1; i < r.progress.length - 1; i++) expect(r.progress[i] as number).toBeGreaterThanOrEqual(r.progress[i - 1] as number);
    for (const p of r.progress) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
    expect(r.s.world.eraProgress).toBe(0);
    for (const id in r.s.market.segments) expect(r.s.market.segments[id]?.weeksInEra).toBe(0);
    expect(r.s.log.at(-1)?.text).toMatch(/A new era begins/);
  });

  it('era2_dawn fires within 4 weeks of the transition', () => {
    const { s, ctx } = base();
    const r = runUntilTransition(pinned(s, [0, 0, 0, 0, 0, 0], tickOfYear(1987, EPOCH)), ctx, tickOfYear(1990, EPOCH));
    let cur: GameState = { ...r.s, events: { ...r.s.events, pending: null, queue: [] } };
    let firedAt: number | null = null;
    for (let i = 0; i < 5 && firedAt === null; i++) {
      const rng = createRng(cur.rng);
      cur = eventsSystem(cur, { ...ctx, rng });
      if (cur.events.pending?.eventId === 'era2_dawn') firedAt = cur.tick;
      cur = { ...cur, tick: cur.tick + 1, rng: rng.getState() };
    }
    expect(firedAt).not.toBeNull();
    expect((firedAt as number) - r.s.world.eraStartTick).toBeLessThanOrEqual(4);
  });

  it('never mutates a frozen state', () => {
    const { s, ctx } = base();
    const frozen = deepFreeze(pinned(s, [0, 0, 0, 0, 0, 0], tickOfYear(1988, EPOCH)));
    expect(() => worldSystem(frozen, ctx)).not.toThrow();
  });
});

describe('world §8.9 pull forward', () => {
  it('owning next-era nodes moves the transition earlier, never before the window opens', () => {
    const { s, ctx } = base();
    const short = Math.floor(TARGET_E1 * 0.8);
    const baseline = runUntilTransition(pinned(s, [short, 0, 0, 0, 0, 0], tickOfYear(1982, EPOCH)), ctx, tickOfYear(1990, EPOCH));
    const ahead = Math.ceil((TARGET_E1 - short) / W.aheadWeight);
    const pulled = runUntilTransition(pinned(s, [short, ahead, 0, 0, 0, 0], tickOfYear(1982, EPOCH)), ctx, tickOfYear(1990, EPOCH));
    expect(baseline.at).toBe(tickOfYear(1988, EPOCH));
    expect(pulled.at).toBe(tickOfYear(1983, EPOCH));
    expect(pulled.at as number).toBeLessThan(baseline.at as number);
  });
});

describe('world §8.10 macro', () => {
  const ctxWith = (balance: Balance, recessionChanceMult: number): TickContext => {
    const s = createGame({ seed: 5, difficulty: 'normal' }, gameData, balance);
    return { ...makeContext(s, gameData, balance), diff: { ...DIFFICULTY.normal, recessionChanceMult } };
  };

  function runMacro(ctx: TickContext, era: (tick: number) => number, ticks: number, m0: MacroState): { phases: { phase: string; episode: string | null; tick: number }[]; maxStepRatio: number } {
    let m = m0;
    const phases: { phase: string; episode: string | null; tick: number }[] = [];
    let maxStepRatio = 0;
    for (let t = 0; t < ticks; t++) {
      const prev = m;
      m = stepMacro(m, era(t), t, ctx).macro;
      const gap = Math.abs(macroTarget(m, ctx.balance).valuation - prev.valuation);
      if (gap > 1e-12) maxStepRatio = Math.max(maxStepRatio, Math.abs(m.valuation - prev.valuation) / gap);
      if (m.phase !== prev.phase) phases.push({ phase: m.phase, episode: m.episodeId, tick: t });
    }
    return { phases, maxStepRatio };
  }

  it('dot-com: starts in [1997, 1999], bubble 130 wk → bust 104 wk → normal; level steps bounded by crashLerp × gap', () => {
    for (const seed of [1, 2, 3, 4]) {
      const ctx = { ...ctxWith(BALANCE, 0), rng: createRng(createGame({ seed, difficulty: 'normal' }, gameData).rng) };
      const m0 = createGame({ seed, difficulty: 'normal' }, gameData).world.macro;
      const { phases, maxStepRatio } = runMacro(ctx, () => 3, tickOfYear(2004, EPOCH), m0);
      const start = phases.find((p) => p.episode === 'dotcom' && p.phase === 'bubble');
      expect(start).toBeDefined();
      const y = yearOfTick(start?.tick as number, EPOCH);
      expect(y).toBeGreaterThanOrEqual(1997);
      expect(y).toBeLessThanOrEqual(1999);
      const i = phases.indexOf(start as (typeof phases)[number]);
      expect(phases[i + 1]).toMatchObject({ phase: 'recession', episode: 'dotcom', tick: (start?.tick as number) + 130 });
      expect(phases[i + 2]).toMatchObject({ phase: 'normal', tick: (start?.tick as number) + 130 + 104 });
      expect(maxStepRatio).toBeLessThanOrEqual(W.crashLerp + 1e-9);
    }
  });

  it('dot-com is forced in 1999 when its start roll never succeeds', () => {
    const never: Balance = { ...BALANCE, world: { ...W, episodes: { ...W.episodes, dotcom: { ...W.episodes.dotcom, startChance: 0 } } } };
    const ctx = ctxWith(never, 0);
    const { phases } = runMacro(ctx, () => 3, tickOfYear(2001, EPOCH), createGame({ seed: 1, difficulty: 'normal' }, gameData, never).world.macro);
    const start = phases.find((p) => p.episode === 'dotcom');
    expect(yearOfTick(start?.tick as number, EPOCH)).toBe(1999);
    expect(yearOfTick((start?.tick as number) - 1, EPOCH)).toBe(1998);
  });

  it('random recessions respect the 260-week cooldown', () => {
    const eager: Balance = { ...BALANCE, world: { ...W, recession: { ...W.recession, chance: 1 } } };
    const ctx = ctxWith(eager, 1);
    const m0 = createGame({ seed: 1, difficulty: 'normal' }, gameData, eager).world.macro;
    const { phases } = runMacro(ctx, () => 1, 2000, m0);
    const starts = phases.filter((p) => p.phase === 'recession').map((p) => p.tick);
    const ends = phases.filter((p) => p.phase === 'normal').map((p) => p.tick);
    expect(starts.length).toBeGreaterThanOrEqual(3);
    for (let k = 1; k < starts.length; k++) expect((starts[k] as number) - (ends[k - 1] as number)).toBeGreaterThanOrEqual(W.recession.cooldownWeeks);
  });
});

// M25 F13 (reports/playtest-m24.md): the start already holds discovered tech (rivals' head-start nodes), so the
// first world step used to move eraProgress from 0 to ~0.8 and every segment's category mix with it.
describe('world: starting era progress (M25 F13)', () => {
  /** One full week with no actions. */
  const week = (s: GameState): GameState => step(s, [], makeContext(s, gameData));

  it('createGame stores the era progress the world step computes, so the first tick barely moves it', () => {
    const s0 = createGame({ seed: 2424, difficulty: 'normal' }, gameData);
    const parts = eraProgressOf(s0.world, s0.tick, gameData, BALANCE);
    expect(s0.world.eraProgress).toBeGreaterThan(0);
    expect(s0.world.eraProgress).toBe(parts.eraProgress);
    expect(s0.world.techFrac).toBe(parts.techFrac);
    expect(s0.world.timeFrac).toBe(parts.timeFrac);
    expect(s0.world.discoveredByEra).toEqual(countDiscovered(s0, gameData, W.eraCount));
    const s1 = week(s0);
    // One week of time through the era window, plus at most a couple of new discoveries.
    expect(s1.world.eraProgress - s0.world.eraProgress).toBeLessThan(0.05);
  });

  it('every scenario start: week-0 era progress is the world step value; the first week moves it by < 0.05 (or starts a new era)', () => {
    for (const sc of gameData.scenarios) {
      const s0 = createGame({ seed: 7, difficulty: 'normal', scenarioId: sc.id }, gameData);
      expect(s0.world.eraProgress, sc.id).toBe(eraProgressOf(s0.world, s0.tick, gameData, BALANCE).eraProgress);
      const s1 = week(s0);
      if (s1.world.era !== s0.world.era) continue;
      expect(Math.abs(s1.world.eraProgress - s0.world.eraProgress), sc.id).toBeLessThan(0.05);
    }
  });

  it('a fresh Normal garage game: the designer pool of every (category, segment) at week 0 is within 2% of week 1', () => {
    // Fair comparison: the designer's pool is segment size × category mix / 52. The size genuinely moves in a
    // week (segment growth and macro demand noise), the mix only with era progress. So compare pool / segment
    // size (the mix the designer applies), which isolates the first-tick jump this bug caused.
    const s0 = createGame({ seed: 2424, difficulty: 'normal' }, gameData);
    const s1 = week(s0);
    const pools = (s: GameState): Map<string, number> => {
      const out = new Map<string, number>();
      for (const opt of designOptions(s)) {
        if (!opt.available) continue;
        const draft: ProductDesign = {
          name: opt.name,
          categoryId: opt.id,
          componentIds: opt.slots.filter((x) => x.required && x.components[0]).map((x) => x.components[0]?.id as string),
          qualityTarget: 50,
          price: opt.refPrice,
          businessModel: opt.businessModels.find((m) => m.unlocked)?.model ?? 'oneTime',
          targetSegmentId: opt.segments.find((x) => x.targetable && x.buysCategory)?.id ?? '',
          marketingBudget: 0,
          platformId: opt.platforms ? (opt.platforms[0]?.id ?? null) : null,
          devMode: 'normal',
        };
        for (const row of previewProduct(s, draft).attractiveness) {
          const size = s.market.segments[row.segmentId]?.size ?? 0;
          out.set(`${opt.id}/${row.segmentId}`, row.poolWeekly / size);
        }
      }
      return out;
    };
    const p0 = pools(s0);
    const p1 = pools(s1);
    expect(p0.size).toBeGreaterThan(0);
    for (const [key, v0] of p0) {
      const v1 = p1.get(key);
      expect(v1, key).toBeDefined();
      expect(Math.abs((v1 as number) / v0 - 1), key).toBeLessThan(0.02);
    }
  });
});
