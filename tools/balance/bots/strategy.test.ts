import { describe, expect, it } from 'vitest';
import { gameData } from '../../../src/data';
import { ACTION_TYPES, applyAction, createGame, createRng, makeContext, nodeById, seedRngState, step } from '../../../src/sim';
import type { GameState } from '../../../src/sim';
import { playGame } from '../runner';
import { canAfford } from './common';
import { buildPlan, drawDoctrines } from './plan';
import { earningsAnswer } from './strategy';
import { DOCTRINE_DRAWS, DOCTRINE_DRAWS_GIVEN, HW_PRICING_VARIANT, MOONSHOT_E6, RESEARCH_LISTS, STRATEGY_IDS, VARIANTS, doctrineCarrier } from './policy';
import { RANDOM_CAPS, RANDOM_GENERATORS, createRandomBot } from './random';
import { BOTS, PROBE_BOTS, STRATEGY_BOTS, botById, resolveBots } from './registry';

const PLANS = 2000;

describe('strategy bot plans (bots.md §4, §8.1)', () => {
  it('there is one strategy bot per victory path and every variant archetype exists', () => {
    expect(STRATEGY_BOTS.map((b) => b.id)).toEqual([...STRATEGY_IDS]);
    for (const bot of STRATEGY_IDS) for (const [id] of VARIANTS[bot]) expect(gameData.archetypes.some((a) => a.id === id), id).toBe(true);
  });

  it('every draw row sums to 1, covers its group, and every doctrine has a carrier with p ≥ 0.5', () => {
    for (const bot of STRATEGY_IDS) {
      for (const g of gameData.doctrineGroups) {
        const row = DOCTRINE_DRAWS[bot][g.id];
        expect(row, `${bot}/${g.id}`).toBeDefined();
        if (!row) continue;
        expect(row.reduce((a, [, p]) => a + p, 0)).toBeCloseTo(1, 9);
        for (const [id] of row) if (id !== null) expect(g.options).toContain(id);
      }
    }
    for (const id of gameData.doctrineGroups.flatMap((g) => g.options)) expect(doctrineCarrier(id)?.p ?? 0, id).toBeGreaterThanOrEqual(0.5);
    for (const bot of STRATEGY_IDS) {
      for (const [groupId, cond] of Object.entries(DOCTRINE_DRAWS_GIVEN[bot] ?? {})) {
        const g = gameData.doctrineGroups.find((x) => x.id === groupId);
        expect(cond.row.reduce((a, [, p]) => a + p, 0)).toBeCloseTo(1, 9);
        for (const [id] of cond.row) if (id !== null) expect(g?.options).toContain(id);
        // The condition is drawn in an earlier group.
        const gi = gameData.doctrineGroups.findIndex((x) => x.options.includes(cond.given));
        expect(gi).toBeGreaterThanOrEqual(0);
        expect(gi).toBeLessThan(gameData.doctrineGroups.findIndex((x) => x.id === groupId));
      }
    }
  });

  it('empirical pick rates over 2,000 plans per bot are within ±3 pp of the table', () => {
    for (const bot of STRATEGY_IDS) {
      const rng = createRng(seedRngState(4242));
      const counts = new Map<string, number>();
      let quantum = 0;
      for (let i = 0; i < PLANS; i++) {
        const { variant, doctrines } = drawDoctrines(gameData, bot, rng);
        if (variant === 'quantum_hardware') quantum += 1;
        for (const d of doctrines) counts.set(d, (counts.get(d) ?? 0) + 1);
      }
      const q = quantum / PLANS;
      for (const [groupId, row] of Object.entries(DOCTRINE_DRAWS[bot])) {
        for (const [id, p] of row) {
          if (id === null) continue;
          // The quantum variant forces Custom Silicon (bots.md §4).
          let expected = p;
          if (bot === 'moonshot' && groupId === 'silicon') expected = id === 'hw_custom_silicon' ? q + (1 - q) * p : (1 - q) * p;
          // Conditional rows (DOCTRINE_DRAWS_GIVEN): P(given) × conditional p + (1 − P(given)) × p.
          const cond = DOCTRINE_DRAWS_GIVEN[bot]?.[groupId];
          if (cond) {
            const pg = Object.values(DOCTRINE_DRAWS[bot]).flatMap((r) => r).find(([d]) => d === cond.given)?.[1] ?? 0;
            const pc = cond.row.find(([d]) => d === id)?.[1] ?? 0;
            expected = pg * pc + (1 - pg) * p;
          }
          expect(Math.abs((counts.get(id) ?? 0) / PLANS - expected), `${bot} ${id}`).toBeLessThanOrEqual(0.03);
        }
      }
    }
  });

  it("the hardware variant follows its Pricing draw, and the same seed gives the same plan", () => {
    const rng = createRng(seedRngState(7));
    for (let i = 0; i < 200; i++) {
      const { variant, doctrines } = drawDoctrines(gameData, 'hardware', rng);
      const pricing = doctrines.find((d) => d in HW_PRICING_VARIANT);
      expect(pricing).toBeDefined();
      expect(variant).toBe(HW_PRICING_VARIANT[pricing ?? '']);
    }
    for (const bot of STRATEGY_IDS) {
      const a = buildPlan(gameData, bot, createRng(seedRngState(99)));
      const b = buildPlan(gameData, bot, createRng(seedRngState(99)));
      expect(a).toEqual(b);
      expect(a.doctrines.length).toBeGreaterThan(0);
      expect(a.targets.length).toBeGreaterThan(0);
    }
  });

  it('every research list node id exists in the tree', () => {
    const ids = [...Object.values(RESEARCH_LISTS).flatMap((byEra) => Object.values(byEra).flat()), ...Object.values(MOONSHOT_E6).flat()];
    for (const id of ids) expect(nodeById(gameData, id), id).not.toBeNull();
  });
});

describe('runway arithmetic (bots.md §2.2)', () => {
  it('canAfford is exact at its boundaries', () => {
    const m = { cash: 10_000, burn: 500, net: -200 };
    // Buffer: cash − upfront ≥ bufferWeeks × burn.
    expect(canAfford(m, 0, 6_000, 0, 8)).toBe(true); // 4,000 = 8 × 500
    expect(canAfford(m, 0, 6_001, 0, 8)).toBe(false);
    // Runway: (cash − upfront) / (Δweekly − net) ≥ minRunway.
    expect(canAfford(m, 300, 0, 20, 0)).toBe(true); // 10,000 / 500 = 20
    expect(canAfford(m, 301, 0, 20, 0)).toBe(false);
    // Non-negative cash flow after the commitment always passes the runway test.
    expect(canAfford({ cash: 5_000, burn: 500, net: 300 }, 300, 0, 1e9, 0)).toBe(true);
  });
});

describe('random bot (bots.md §5)', () => {
  it('has a generator for every ACTION_TYPES entry', () => {
    for (const t of ACTION_TYPES) expect(typeof RANDOM_GENERATORS[t], t).toBe('function');
  });

  it('respects its frequency caps and only dispatches accepted actions', () => {
    let s: GameState = createGame({ seed: 11, difficulty: 'normal' });
    const ctx = makeContext(s);
    const rng = createRng(seedRngState(5));
    const bot = createRandomBot();
    const taken = new Map<string, number[]>();
    while (s.status === 'running' && s.tick < 400) {
      for (const a of bot.act(s, ctx, rng)) {
        const r = applyAction(s, a, ctx);
        expect(r.error, a.type).toBeNull();
        s = r.state;
        taken.set(a.type, [...(taken.get(a.type) ?? []), s.tick]);
      }
      s = step(s, [], ctx);
    }
    for (const [type, ticks] of taken) {
      const cap = RANDOM_CAPS[type as keyof typeof RANDOM_CAPS];
      if (cap === undefined) continue;
      for (let i = 1; i < ticks.length; i++) expect((ticks[i] as number) - (ticks[i - 1] as number), type).toBeGreaterThanOrEqual(cap);
    }
  });
});

describe('registry', () => {
  it('has the baselines, four strategy bots and five probes, with group aliases', () => {
    expect(BOTS.filter((b) => b.kind === 'baseline').map((b) => b.id)).toEqual(['random', 'naive', 'novice']);
    expect(PROBE_BOTS.map((b) => b.id)).toEqual(['probe-garage', 'probe-notree', 'probe-spam', 'probe-money', 'probe-poach']);
    expect(resolveBots(['probes']).map((b) => b.id)).toEqual(PROBE_BOTS.map((b) => b.id));
    expect(botById('hardware')?.kind).toBe('strategy');
  });
});

describe('strategy bot competence (seeded Normal)', () => {
  const YEARS = 3;
  it.each(STRATEGY_IDS)('%s launches a product and earns revenue within 3 years, deterministically', (id) => {
    const job = { botId: id, runIndex: 0, baseSeed: 3, difficulty: 'normal' as const, maxTicks: 52 * YEARS };
    const a = playGame(job);
    expect(a.outcome).not.toBe('error');
    expect(a.actions.rejected).toBe(0);
    expect(a.milestones.firstProduct).not.toBeNull();
    expect(a.cumulativeRevenue).toBeGreaterThan(0);
    expect(a.productsLaunched).toBeGreaterThanOrEqual(1);
    const b = playGame(job);
    const { wallMs: _a, ...ra } = a;
    const { wallMs: _b, ...rb } = b;
    expect(ra).toEqual(rb);
  });
});

describe('earnings-call answer (bots.md §2.6, M39 E1)', () => {
  const at = (sandbag: number, surprises: (number | null)[] = []): GameState => {
    const s = createGame({ seed: 1, difficulty: 'hard' });
    const quarters = surprises.map((surprise, i) => ({ endTick: 13 * (i + 1) - 1, weeks: 13, revenue: 1, cogs: 0, opex: 0, interest: 0, netIncome: 0, surprise }));
    return { ...s, finance: { ...s.finance, sandbag, quarters } };
  };
  const B = makeContext(createGame({ seed: 1, difficulty: 'hard' })).balance;

  it('Conservative by default, Long-term after two Conservative answers in a row, Hype on the Market Cap rule', () => {
    expect(earningsAnswer(at(0), 'dominance', 3, B)).toBe(0);
    expect(earningsAnswer(at(1), 'dominance', 3, B)).toBe(0);
    expect(earningsAnswer(at(B.finance.earnings.sandbagFree), 'dominance', 3, B)).toBe(2);
    expect(earningsAnswer(at(5), 'legacy', 4, B)).toBe(2);
    expect(earningsAnswer(at(5, [0.01, 0.02]), 'marketCap', 4, B)).toBe(1);
    expect(earningsAnswer(at(0, [-0.01, 0.02]), 'marketCap', 4, B)).toBe(0);
  });
});
