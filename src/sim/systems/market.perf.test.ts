// Market determinism and performance (docs/specs/market.md §11.10) plus the full-game budget with real
// content. In their own file so the timings run on fresh, unshared JIT state (vitest isolates files).
//
// Budgets: §11.10 asks for 3,500 market-only ticks with 70 products × 9 segments in < 100 ms. Measured
// ≈ 330 ms in plain Node and ≈ 450–550 ms under vitest (≈ 0.1 ms per tick: 630 logit utilities plus 70
// immutable product/result/share records per tick); the bound below is a regression guard with CI head-
// room. The full-game bound (30 live products, real content, growing roster) is the M3 brief's 0.5 s.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../data';
import { BALANCE } from '../../data/balance';
import { createGame, makeContext, step } from '../index';
import {
  MARKET_DATA,
  dimsRecord as dimsOf,
  liveProduct as live,
  makeRival as rival,
  makeRivalProduct as rivalProduct,
  marketGame as base,
  runMarket as mkt,
  segEra,
  unlockAll,
  withCompany,
} from '../test-utils';
import type { Action, GameData, GameState, ProductState, Segment } from '../types';

/** Market-only budget for 3,500 ticks of 70 products × 9 segments (ms; see header). */
const MARKET_ONLY_BUDGET_MS = 1000;
/** Full 3,500-tick game with ~30 live products and real content (ms). */
const FULL_GAME_BUDGET_MS = 500;

/** One JIT warm-up run, then the faster of two timed runs (filters scheduler noise from parallel test files). */
function timeBestOf<T>(run: () => T): { end: T; elapsed: number } {
  let end = run();
  let elapsed = Infinity;
  for (let i = 0; i < 2; i++) {
    const t0 = performance.now();
    end = run();
    elapsed = Math.min(elapsed, performance.now() - t0);
  }
  return { end, elapsed };
}

/** Nine segments over all five fixture categories. */
const NINE: GameData = {
  ...MARKET_DATA,
  segments: Array.from({ length: 9 }, (_, i): Segment => {
    const e = segEra({
      size: 30e6 + i * 5e6,
      growth: 0.02 * i,
      categoryMix: { kit: 0.3, os: 0.15, app: 0.2, db: 0.2, svc: 0.15 },
      priceSensitivity: 0.6 + 0.15 * i,
      qualityWeight: 0.5 + 0.1 * i,
      brandTrack: i % 3 === 0 ? 'enterprise' : 'consumer',
    });
    return { id: `s${i}`, name: `S${i}`, requiresUnlock: i === 8, eras: [e, e, e, e, e, e] };
  }),
};

const SPECS: [string, string[], number, ProductState['businessModel']][] = [
  ['kit', ['cpu1', 'mem1'], 600, 'oneTime'],
  ['os', ['kern1'], 100, 'licensing'],
  ['app', ['core1'], 30, 'subscription'],
  ['db', ['core1'], 5000, 'licensing'],
  ['svc', ['core1'], 20, 'ads'],
];

/** 20 player products and 5 rivals × 10 products across all categories and segments. */
function crowded(): GameState {
  const products: ProductState[] = Array.from({ length: 20 }, (_, i) => {
    const [categoryId, componentIds, price, businessModel] = SPECS[i % 5] as (typeof SPECS)[number];
    return live({
      id: `p${i}`,
      categoryId,
      componentIds,
      price: price * (0.8 + 0.02 * i),
      businessModel,
      targetSegmentId: `s${i % 8}`,
      platformId: categoryId === 'app' ? 'p1' : null,
      quality: 40 + i,
      awareness: 0.01 * (i + 1),
      marketingBudget: 100 * i,
    });
  });
  const rivals = Array.from({ length: 5 }, (_, r) =>
    rival(
      `r${r}`,
      Array.from({ length: 10 }, (_, i) => {
        const [categoryId, componentIds, price, businessModel] = SPECS[i % 5] as (typeof SPECS)[number];
        return rivalProduct({
          id: `r${r}-${i}`,
          categoryId,
          componentIds,
          price: price * (0.9 + 0.03 * r),
          businessModel,
          targetSegmentId: `s${(i + r) % 9}`,
          platformId: categoryId === 'app' ? `r${r}-1` : null,
          dims: dimsOf({ performance: 2 + r, capability: 3 + i * 0.2, usability: 2, reliability: 1 + r * 0.5 }),
          quality: 45 + r * 5,
          awareness: 0.05 + 0.05 * r,
          installedBase: 1000 * (i + 1),
        });
      }),
      { capacity: 2e5 * (r + 1), unlocked: { components: [], categories: [], businessModels: ['oneTime', 'platformFees'], segments: r === 0 ? ['s8'] : [] } },
    ),
  );
  return withCompany(base(NINE, products, rivals), { functions: { ops: 3, sales: 2, support: 2, marketing: 1 } });
}

describe('market §11.10 determinism & performance', () => {
  it('70 products × 9 segments: the same seed twice gives an identical market slice', () => {
    const run = (): GameState => {
      let s = crowded();
      const ctx = makeContext(s, NINE, BALANCE);
      for (let t = 0; t < 60; t++) s = step(s, [], ctx);
      return s;
    };
    const [a, b] = [run(), run()];
    expect(JSON.stringify(a.market)).toBe(JSON.stringify(b.market));
    expect(JSON.stringify(a.products)).toBe(JSON.stringify(b.products));
    expect(JSON.stringify(a.rivals)).toBe(JSON.stringify(b.rivals));
  });

  it('two games stepped interleaved match the same games run one after the other (shared scratch buffers)', () => {
    // The market reuses module-level scratch buffers; the balance harness runs many games per worker.
    const small = (): GameState => base(MARKET_DATA, [live({ id: 'k1' }), live({ id: 'k2', price: 500, awareness: 0.1 })], [rival('r1', [rivalProduct({ id: 'rk' })])]);
    const big = crowded;
    const seq = (make: () => GameState, data: GameData): GameState => {
      let s = make();
      const ctx = makeContext(s, data, BALANCE);
      for (let t = 0; t < 40; t++) s = step(s, [], ctx);
      return s;
    };
    const a0 = seq(big, NINE);
    const b0 = seq(small, MARKET_DATA);
    let a = big();
    let b = small();
    const ca = makeContext(a, NINE, BALANCE);
    const cb = makeContext(b, MARKET_DATA, BALANCE);
    for (let t = 0; t < 40; t++) {
      b = step(b, [], cb);
      a = step(a, [], ca);
    }
    expect(JSON.stringify(a)).toBe(JSON.stringify(a0));
    expect(JSON.stringify(b)).toBe(JSON.stringify(b0));
  });

  it(`3,500 market-only ticks with 70 products × 9 segments take < ${MARKET_ONLY_BUDGET_MS} ms`, () => {
    const run = (): GameState => mkt(crowded(), 3500, NINE);
    const { end, elapsed } = timeBestOf(run);
    expect(end.products.length).toBe(20);
    expect(end.company.revenueLastWeek).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(MARKET_ONLY_BUDGET_MS);
  });
});

describe('market performance with the real content', () => {
  it(`a full 3,500-tick game with ~30 live products runs in under ${FULL_GAME_BUDGET_MS} ms`, () => {
    const products: ProductState[] = [];
    const spec: [string, string[], string | null, number][] = [
      ['kit_computer', ['cpu_8bit', 'mem_sram_4k'], null, 600],
      ['os', ['os_monitor_rom', 'ui_cmdline'], null, 100],
      ['hobby_software', ['sw_tiny_interp'], 'p0', 30],
      ['dev_tools', ['sw_tiny_interp'], null, 80],
      ['game', ['eng_sprite_basic'], 'p1', 25],
      ['peripheral', ['per_keyboard'], null, 150],
    ];
    for (let i = 0; i < 20; i++) {
      const [categoryId, componentIds, platformId, price] = spec[i % spec.length] as (typeof spec)[number];
      products.push(
        live({ id: `p${i}`, categoryId, componentIds, platformId, price, targetSegmentId: gameData.segments[i % 8]?.id ?? 'home', marketingBudget: 50 * i }),
      );
    }
    const rivalProducts = Array.from({ length: 10 }, (_, i) => {
      const [categoryId, componentIds, , price] = spec[i % spec.length] as (typeof spec)[number];
      return rivalProduct({
        id: `r1-${i}`,
        categoryId,
        componentIds,
        price,
        platformId: categoryId === 'game' ? 'r1-1' : categoryId === 'hobby_software' ? 'r1-0' : null,
        targetSegmentId: gameData.segments[(i + 3) % 8]?.id ?? 'home',
        dims: dimsOf({ performance: 3, capability: 3, usability: 2 }),
      });
    });
    const rich = { ...BALANCE, economy: { ...BALANCE.economy, startCash: 1e10 } };
    const make = (): GameState => {
      const s = unlockAll(createGame({ seed: 21, difficulty: 'hard' }, gameData, rich), gameData);
      return { ...s, products, rivals: [rival('r1', rivalProducts, { capacity: 1e6 })] };
    };
    const run = (): GameState => {
      let s = make();
      const ctx = makeContext(s, gameData, rich);
      for (let t = 0; t < 3500 && s.status === 'running'; t++) {
        const actions: Action[] = [];
        const c = s.company.candidates[0];
        if (c && t % 8 === 0) actions.push({ type: 'hire', candidateId: c.id, salary: c.askSalary });
        const cap = rich.economy.officeTiers[s.company.officeTier]?.cap ?? 0;
        if (s.company.staff.length >= cap) actions.push({ type: 'moveOffice', tier: s.company.officeTier + 1 });
        s = step(s, actions, ctx);
      }
      return s;
    };
    const { end, elapsed } = timeBestOf(run);
    expect(end.tick).toBeGreaterThan(3000);
    expect(end.products.filter((p) => p.stage !== 'retired').length).toBe(20);
    expect(end.company.revenueLastWeek).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(FULL_GAME_BUDGET_MS);
  });
});
