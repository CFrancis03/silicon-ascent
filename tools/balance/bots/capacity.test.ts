// Bot capacity module and fulfilment contracts (midlate-game.md §5): contract what hires cannot cover, only when the
// margin pays for fee + retainer, within a deadband, never for the platform bot's support while its own apps carry
// its hosted revenue; drop the contract once in-house capacity covers the load.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../src/data/balance';
import { createGame, createRng, makeContext, officeInfo, seedRngState } from '../../../src/sim';
import type { Action, ChannelCapacity, GameState, ProductState } from '../../../src/sim';
import { makeProduct } from '../../../src/sim/test-utils';
import { capacityModule, ownAppShare } from './capacity';
import { Turn } from './common';
import { buildPlan } from './plan';
import { FRAMEWORK } from './policy';
import type { StrategyId } from './policy';
import { newMemory, resolvePolicy } from './runtime';
import type { Runtime } from './runtime';
import { strategyConfig } from './strategy';

const C = BALANCE.market.contracts;
const IN_HOUSE = 100_000;

function live(over: Partial<ProductState> & { id: string }, revenue: number, cogs: number): ProductState {
  const p = makeProduct({ stage: 'maturity', launchedTick: 0, ...over });
  return { ...p, last: { ...p.last, revenue, cogs, demand: revenue * 2 } };
}

/** An era-2 company in a full office (no hire possible) with `load` on the ops channel. */
function game(opts: { load: number; target?: number; products?: ProductState[]; channel?: 'ops' | 'support'; room?: boolean }): GameState {
  const g0 = createGame({ seed: 11, difficulty: 'hard' });
  const seats = officeInfo(g0).cap - (opts.room ? 1 : 0);
  const first = g0.company.staff[0] as GameState['company']['staff'][number];
  const g = { ...g0, company: { ...g0.company, staff: Array.from({ length: seats }, (_, i) => ({ ...first, id: `s${String(i)}` })) } };
  const ch = opts.channel ?? 'ops';
  const cap: ChannelCapacity = {
    cap: IN_HOUSE + 0,
    inHouse: IN_HOUSE,
    contract: 0,
    limit: C.maxMult * IN_HOUSE,
    fee: 0,
    load: opts.load,
    fill: Math.min(1, IN_HOUSE / opts.load),
  };
  return {
    ...g,
    world: { ...g.world, era: 2 },
    products: opts.products ?? [live({ id: 'pc', categoryId: 'kit_computer' }, 100_000, 30_000)],
    company: {
      ...g.company,
      cash: 1e9,
      candidates: [],
      contracts: { ...g.company.contracts, [ch]: { target: opts.target ?? 0, cap: 0 } },
    },
    market: { ...g.market, capacity: { ...g.market.capacity, [ch]: cap } },
  };
}

/** Runs the capacity module once, `overWeeks` into an over-band spell, and returns the setContract actions. */
/** M39 C: the support gate (market.service off), under which support contracts still exist. */
const GATE = { ...BALANCE, market: { ...BALANCE.market, service: { ...BALANCE.market.service, enabled: false } } };

function contractActions(state: GameState, strategy: StrategyId = 'hardware', overWeeks: number = FRAMEWORK.capOverWeeks, balance = BALANCE): Action[] {
  const ctx = makeContext(state, undefined, balance);
  const rng = createRng(seedRngState(5));
  const mem = newMemory(buildPlan(ctx.data, strategy, rng), strategy);
  mem.chOver = { ops: overWeeks, sales: 0, support: overWeeks };
  const rt: Runtime = { cfg: strategyConfig(strategy, strategy, ''), P: resolvePolicy(strategy, ''), mem, turn: new Turn(state, ctx, rng) };
  capacityModule(rt, false);
  return rt.turn.out.filter((a) => a.type === 'setContract');
}

describe('bot fulfilment contracts', () => {
  it('contracts 1.1x the load hires cannot cover, capped at the limit', () => {
    const unmet = (0.5 * C.maxMult * IN_HOUSE) / FRAMEWORK.contractHeadroom;
    expect(contractActions(game({ load: IN_HOUSE + unmet }))).toEqual([{ type: 'setContract', channel: 'ops', target: Math.round(FRAMEWORK.contractHeadroom * unmet) }]);
    expect(contractActions(game({ load: 1_000_000 }))).toEqual([{ type: 'setContract', channel: 'ops', target: C.maxMult * IN_HOUSE }]);
  });

  it('not while a hire is possible (room in the office, under the fulfilment cap), even with no candidate today', () => {
    expect(contractActions(game({ load: 400_000, room: true }))).toEqual([]);
  });

  it('not before the over-band spell, not in era 1, and not when the margin is below fee + retainer', () => {
    expect(contractActions(game({ load: 400_000 }), 'hardware', 0)).toEqual([]);
    const g = game({ load: 400_000 });
    expect(contractActions({ ...g, world: { ...g.world, era: 1 } })).toEqual([]);
    const thin = game({ load: 400_000, products: [live({ id: 'pc', categoryId: 'kit_computer' }, 100_000, 90_000)] });
    expect(contractActions(thin)).toEqual([]);
  });

  it('moves the target only outside the deadband, and drops it once in-house capacity covers the load', () => {
    const want = C.maxMult * IN_HOUSE;
    const span = Math.min(400_000, want);
    expect(contractActions(game({ load: 400_000, target: want - 0.5 * FRAMEWORK.contractDeadband * span }))).toEqual([]);
    expect(contractActions(game({ load: 400_000, target: want - 2 * FRAMEWORK.contractDeadband * span }))).toEqual([{ type: 'setContract', channel: 'ops', target: want }]);
    expect(contractActions(game({ load: 80_000, target: 50_000 }), 'hardware', 0)).toEqual([{ type: 'setContract', channel: 'ops', target: 0 }]);
  });

  it('the platform bot contracts no support while its own apps carry > 20% of its hosted revenue', () => {
    const os = live({ id: 'os', categoryId: 'os', businessModel: 'subscription' }, 100_000, 10_000);
    const app = live({ id: 'app', categoryId: 'game', businessModel: 'subscription', platformId: 'os' }, 100_000, 10_000);
    const base = game({ load: 400_000, channel: 'support', products: [os, app] });
    const own = (share: number): GameState => ({ ...base, market: { ...base.market, hostedRevenue: { player: 100_000 / share } } });
    expect(ownAppShare(own(0.5))).toBeCloseTo(0.5, 9);
    expect(contractActions(own(0.5), 'platform', undefined, GATE)).toEqual([]);
    expect(contractActions(own(0.5), 'saas', undefined, GATE).map((a) => a.type === 'setContract' && a.channel)).toEqual(['support']);
    expect(contractActions(own(0.1), 'platform', undefined, GATE).map((a) => a.type === 'setContract' && a.channel)).toEqual(['support']);
  });

  it('M39 C: with service on, no bot contracts support (outsourcing is automatic)', () => {
    const os = live({ id: 'os', categoryId: 'os', businessModel: 'subscription' }, 100_000, 10_000);
    const base = game({ load: 400_000, channel: 'support', products: [os] });
    const on = { ...BALANCE, market: { ...BALANCE.market, service: { ...BALANCE.market.service, enabled: true } } };
    expect(contractActions(base, 'saas', undefined, on)).toEqual([]);
    expect(contractActions(base, 'saas', undefined, GATE).map((a) => a.type === 'setContract' && a.channel)).toEqual(['support']);
  });
});
