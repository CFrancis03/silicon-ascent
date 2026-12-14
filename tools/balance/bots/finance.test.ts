// M27 §5 bot rules (midlate-game.md): met milestones claimed on the bot's claimPaths from era 3 (revised at the chunk 3
// gate); stakes from excess cash in a hostile rival sharing the most pools, up to the board seat. Probes do neither.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../../src/data';
import { BALANCE } from '../../../src/data/balance';
import { createGame, createRng, makeContext, seedRngState, stakeQuote } from '../../../src/sim';
import type { GameState, ProductState, RivalProduct } from '../../../src/sim';
import { makeRival, makeRivalProduct } from '../../../src/sim/test-utils';
import { Turn } from './common';
import { STAKE_HOSTILE, buyStakes, claimMilestones } from './finance';
import { buildPlan } from './plan';
import { PROBE_CONFIGS } from './probes';
import { newMemory, resolvePolicy } from './runtime';
import type { Runtime, StrategyConfig } from './runtime';
import { strategyConfig } from './strategy';

function runtime(state: GameState, cfg: StrategyConfig): Runtime {
  const ctx = makeContext(state, gameData, BALANCE);
  const rng = createRng(seedRngState(5));
  const plan = buildPlan(ctx.data, cfg.strategy, rng);
  return { cfg, P: resolvePolicy(cfg.strategy, plan.archetypeId), mem: newMemory(plan, cfg.strategy), turn: new Turn(state, ctx, rng) };
}

function metState(): GameState {
  const g = createGame({ seed: 2, difficulty: 'hard' });
  const ms = g.victory.milestones;
  const status = { ...ms.status, marketCap: ['met', 'open', 'open'] as const, legacy: ['met', 'open', 'open'] as const, dominance: ['met', 'open', 'open'] as const };
  return { ...g, world: { ...g.world, era: 3 }, victory: { ...g.victory, milestones: { ...ms, status: status as unknown as typeof ms.status } } };
}

describe('bots: M27 milestone claims', () => {
  it('a strategy bot claims met milestones only on its claimPaths from era 3 (hardware: Legacy and Dominance, not Market Cap)', () => {
    const rt = runtime(metState(), strategyConfig('hardware', 'HW', ''));
    claimMilestones(rt);
    expect(rt.turn.out).toEqual([
      { type: 'claimMilestone', path: 'legacy', era: 2 },
      { type: 'claimMilestone', path: 'dominance', era: 2 },
    ]);
    const platform = runtime(metState(), strategyConfig('platform', 'PL', ''));
    claimMilestones(platform);
    expect(platform.turn.out).toEqual([{ type: 'claimMilestone', path: 'legacy', era: 2 }]);
  });

  it('holds its claims in era 2 (a met era-2 milestone waits for era 3) and stops once era 5 begins', () => {
    const met = metState();
    const e2 = runtime({ ...met, world: { ...met.world, era: 2 } }, strategyConfig('saas', 'SaaS', ''));
    claimMilestones(e2);
    expect(e2.turn.out).toEqual([]);
    const e5 = runtime({ ...met, world: { ...met.world, era: BALANCE.victory.milestones.toEra + 1 } }, strategyConfig('saas', 'SaaS', ''));
    claimMilestones(e5);
    expect(e5.turn.out).toEqual([]);
  });

  it('probes never claim', () => {
    const probe = PROBE_CONFIGS[0];
    if (!probe) throw new Error('no probe');
    const rt = runtime(metState(), probe);
    claimMilestones(rt);
    expect(rt.turn.out).toEqual([]);
  });
});

describe('bots: M27 stakes', () => {
  const pool = { categoryId: 'pc', targetSegmentId: 'home' };
  const hostile = STAKE_HOSTILE * BALANCE.finance.mna.stakes.seatGrudgeCap;
  function stakeState(cash: number, grudge = hostile): GameState {
    const g = createGame({ seed: 2, difficulty: 'hard' });
    const mine = { ...g.products[0], id: 'p1', stage: 'maturity', ...pool } as ProductState;
    const shared: RivalProduct = makeRivalProduct({ id: 'rp1', status: 'live', ...pool });
    const other: RivalProduct = makeRivalProduct({ id: 'rp2', status: 'live', categoryId: 'os', targetSegmentId: 'home' });
    return {
      ...g,
      products: [mine],
      rivals: [makeRival('a', [other], { valuation: 1e6, grudge }), makeRival('b', [shared], { valuation: 1e6, grudge }), makeRival('c', [shared], { archetype: 'openCollective', valuation: 1e6, grudge })],
      company: { ...g.company, cash },
      research: { ...g.research, unlocked: { ...g.research.unlocked, features: [...g.research.unlocked.features, 'acquisitions'] } },
    };
  }

  it('buys up to the seat in the stakeable rival sharing the most pools, from cash above a year of revenue', () => {
    const rt = runtime(stakeState(1e9), strategyConfig('hardware', 'HW', ''));
    buyStakes(rt);
    expect(rt.turn.out).toEqual([{ type: 'buyStake', rivalId: 'b', frac: BALANCE.finance.mna.stakes.seatAt }]);
    // Seated: nothing more.
    const again = runtime(rt.turn.state, strategyConfig('hardware', 'HW', ''));
    buyStakes(again);
    expect(again.turn.out).toEqual([]);
  });

  it('leaves a calm rival alone: a stake buys only the seat, worth its premium only against an angry rival', () => {
    const rt = runtime(stakeState(1e9, hostile - 1), strategyConfig('hardware', 'HW', ''));
    buyStakes(rt);
    expect(rt.turn.out).toEqual([]);
  });

  it('only from excess cash: a slice it cannot pay from the excess is skipped', () => {
    const probe = stakeState(1e9);
    const price = stakeQuote(probe, 'b', 0.05, makeContext(probe, gameData, BALANCE))?.price ?? NaN;
    const rt = runtime(stakeState(price * 1.5), strategyConfig('hardware', 'HW', ''));
    buyStakes(rt);
    expect(rt.turn.out).toEqual([{ type: 'buyStake', rivalId: 'b', frac: 0.05 }]);
    const none = runtime(stakeState(price * 0.5), strategyConfig('hardware', 'HW', ''));
    buyStakes(none);
    expect(none.turn.out).toEqual([]);
  });
});
