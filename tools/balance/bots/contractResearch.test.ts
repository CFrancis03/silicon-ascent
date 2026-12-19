// M30 D15 bot rule (docs/specs/design-m30-b.md §1 Bots): strategy bots spend spare cash on contract research at the
// quarter close while the runway is healthy, up to labCapFrac of the most the labs can add, for the discipline the
// queue needs most; any lower runway tier sets the budget to 0 at once. Probes never use it.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../../src/data';
import { BALANCE } from '../../../src/data/balance';
import { contractResearchQuote, createGame, createRng, makeContext, seedRngState } from '../../../src/sim';
import type { GameState } from '../../../src/sim';
import { Turn } from './common';
import { annualRevenueOf } from './m5';
import { buildPlan } from './plan';
import { FRAMEWORK } from './policy';
import { PROBE_CONFIGS } from './probes';
import { contractResearchModule } from './research';
import { newMemory, resolvePolicy } from './runtime';
import type { Runtime, StrategyConfig } from './runtime';
import { createStrategyBot, strategyConfig } from './strategy';

function runtime(state: GameState, cfg: StrategyConfig): Runtime {
  const ctx = makeContext(state, gameData, BALANCE);
  const rng = createRng(seedRngState(5));
  const plan = buildPlan(ctx.data, cfg.strategy, rng);
  return { cfg, P: resolvePolicy(cfg.strategy, plan.archetypeId), mem: newMemory(plan, cfg.strategy), turn: new Turn(state, ctx, rng) };
}

/** The labs' first era at a quarter close, 40 RP/week in-house, a hardware node queued, `cash` in the bank and a small burn. */
function lab(cash: number, budget = 0): GameState {
  const g = createGame({ seed: 2, difficulty: 'hard' });
  const era = BALANCE.research.contract.minEra;
  const W3 = BALANCE.economy.wageIndex[era - 1] as number;
  return {
    ...g,
    tick: 13 * 60,
    world: { ...g.world, era },
    research: { ...g.research, queue: ['hw_32bit_cpu'] },
    finance: { ...g.finance, revenueEma: 0 },
    company: {
      ...g.company,
      cash,
      wageIndex: W3,
      revenueLastWeek: 0,
      rpRate: { ...g.company.rpRate, hardware: 40 },
      burn: { ...g.company.burn, total: 10_000, salaries: 10_000 },
      contractResearch: { ...g.company.contractResearch, budget, spend: budget },
    },
  };
}

describe('bots: M30 contract research', () => {
  it('a healthy strategy bot spends spare cash over the horizon, up to labCapFrac of what the labs can add, on the neediest discipline', () => {
    const rich = lab(1e12);
    const rt = runtime(rich, strategyConfig('saas', 'SaaS', ''));
    contractResearchModule(rt);
    const [a] = rt.turn.out;
    expect(a).toMatchObject({ type: 'setContractResearch', discipline: 'hardware' });
    const q = contractResearchQuote(rich, (a as { budget: number }).budget, 'hardware', rt.turn.ctx);
    // A trillion of spare cash: the cap binds (labCapFrac of the most the labs can add).
    expect(q.rp / q.maxRp).toBeCloseTo(FRAMEWORK.labCapFrac, 4);

    const modest = lab(3e6);
    const rt2 = runtime(modest, strategyConfig('hardware', 'HW', ''));
    contractResearchModule(rt2);
    const reserve = Math.max(BALANCE.finance.excessCashYears * annualRevenueOf(modest), FRAMEWORK.labReserveWeeks * 10_000);
    const spare = 3e6 - reserve;
    expect(rt2.turn.out).toEqual([{ type: 'setContractResearch', budget: Math.floor(spare / FRAMEWORK.labHorizonWeeks), discipline: 'hardware' }]);
  });

  it('only at the quarter close; a runway below the grow tier stops it at once; probes never use it', () => {
    const offQuarter = runtime({ ...lab(1e12), tick: 13 * 60 + 1 }, strategyConfig('moonshot', 'AI', ''));
    contractResearchModule(offQuarter);
    expect(offQuarter.turn.out).toEqual([]);
    // 10 weeks of runway with a budget running: below the grow tier → budget 0 (any week).
    const tight = runtime({ ...lab(150_000, 5_000), tick: 13 * 60 + 5 }, strategyConfig('platform', 'PL', ''));
    contractResearchModule(tight);
    expect(tight.turn.out).toEqual([{ type: 'setContractResearch', budget: 0, discipline: 'hardware' }]);
    const probe = PROBE_CONFIGS[0];
    if (!probe) throw new Error('no probe');
    const p = runtime(lab(1e12), probe);
    contractResearchModule(p);
    expect(p.turn.out).toEqual([]);
  });

  it('M35: an era-5 Hard bot with spare cash sets min(spare / horizon, ln(1 / (1 − labCapFrac)) / ln 2 × halfCeilingShare × Rev / 52)', () => {
    const wpy = BALANCE.time.weeksPerYear;
    const C = BALANCE.research.contract;
    const sized = (cash: number, rev: number): GameState => {
      const g = lab(cash);
      return { ...g, world: { ...g.world, era: 5 }, finance: { ...g.finance, revenueEma: rev / wpy } };
    };
    const rev = 2e10;
    const k = -Math.log(1 - FRAMEWORK.labCapFrac) / Math.LN2; // 3.32 at labCapFrac 0.9
    // Lots of spare cash: the size-priced cap binds, a fixed share of revenue whatever the in-house RP.
    const rich = sized(1e13, rev);
    const rt = runtime(rich, strategyConfig('saas', 'SaaS', ''));
    contractResearchModule(rt);
    const budget = (rt.turn.out[0] as { budget: number }).budget;
    expect(contractResearchQuote(rich, 0, 'hardware', rt.turn.ctx).priceBasis).toBe('size');
    expect(budget / ((k * C.halfCeilingShare * rev) / wpy)).toBeCloseTo(1, 6);
    // Less spare cash: spread over the horizon.
    const cash = BALANCE.finance.excessCashYears * rev + 1e9;
    const thin = sized(cash, rev);
    const rt2 = runtime(thin, strategyConfig('saas', 'SaaS', ''));
    contractResearchModule(rt2);
    expect((rt2.turn.out[0] as { budget: number }).budget).toBe(Math.floor(1e9 / FRAMEWORK.labHorizonWeeks));
  });

  it('M35 --no-labs: a strategy bot created with noLabs never sets a lab budget', () => {
    const rich = lab(1e12);
    const ctx = makeContext(rich, gameData, BALANCE);
    const cfg = strategyConfig('saas', 'SaaS', '');
    const types = (opts: { noLabs?: boolean }): string[] => createStrategyBot(cfg, opts).act(rich, ctx, createRng(seedRngState(5))).map((a) => a.type);
    expect(types({})).toContain('setContractResearch');
    expect(types({ noLabs: true })).not.toContain('setContractResearch');
  });

  it('nothing before research.contract.minEra', () => {
    const early = lab(1e12);
    const rt = runtime({ ...early, world: { ...early.world, era: BALANCE.research.contract.minEra - 1 } }, strategyConfig('saas', 'SaaS', ''));
    contractResearchModule(rt);
    expect(rt.turn.out).toEqual([]);
  });
});
