// M31 (Hard SaaS early bankruptcy): at the cut tier with no term sheet open, the SaaS bot trims payroll one person a
// week until its runway is back to cutRunway; nothing at the hold tier, while a term sheet is open, or for the other bots.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../../src/data';
import { BALANCE } from '../../../src/data/balance';
import { createGame, createRng, makeContext, seedRngState } from '../../../src/sim';
import type { GameState } from '../../../src/sim';
import { makeEmployee } from '../../../src/sim/test-utils';
import { Turn } from './common';
import { cutLayoffs } from './people';
import { buildPlan } from './plan';
import { BOT_POLICY } from './policy';
import { newMemory, resolvePolicy, tierOf } from './runtime';
import type { Runtime } from './runtime';
import { strategyConfig } from './strategy';

function runtime(state: GameState, bot: 'saas' | 'hardware' = 'saas'): Runtime {
  const cfg = strategyConfig(bot, bot, '');
  const ctx = makeContext(state, gameData, BALANCE);
  const rng = createRng(seedRngState(5));
  const plan = buildPlan(ctx.data, cfg.strategy, rng);
  return { cfg, P: resolvePolicy(cfg.strategy, plan.archetypeId), mem: newMemory(plan, cfg.strategy), turn: new Turn(state, ctx, rng) };
}

/** A company losing 2,000 a week (revenue 1,600, burn 3,600) with `cash` in the bank and ten researchers. */
function burning(cash: number): GameState {
  const g = createGame({ seed: 2, difficulty: 'hard' });
  const staff = [...g.company.staff, ...Array.from({ length: 10 }, (_, i) => makeEmployee({ id: `e${String(i)}`, skill: 40 + i }))];
  const burn = { ...g.company.burn, salaries: 3_600, rent: 0, other: 0, compute: 0, contracts: 0, total: 3_600 };
  return { ...g, company: { ...g.company, staff, cash, revenueLastWeek: 1_600, cogsLastWeek: 0, marketingLastWeek: 0, burn } };
}

describe('bots: cut-tier layoffs (M31)', () => {
  it('at the cut tier lays off one person a week, the lowest output per $ first', () => {
    const rt = runtime(burning(20_000)); // 10 weeks of runway at −2,000 a week
    expect(tierOf(rt)).toBe('cut');
    cutLayoffs(rt);
    expect(rt.turn.out).toEqual([{ type: 'fire', employeeId: 'e0' }]);
    expect(BOT_POLICY.saas.cutLayoffsPerWeek).toBe(1);
  });

  it('does nothing at the hold tier, with a term sheet open, or for a bot whose row has no cut-tier layoffs', () => {
    const hold = runtime(burning(40_000)); // 20 weeks
    expect(tierOf(hold)).toBe('hold');
    cutLayoffs(hold);
    expect(hold.turn.out).toEqual([]);
    const s = burning(20_000);
    const sheet = { roundId: 'seed', preMoney: 1e6, minRaise: 1e5, maxRaise: 3e5, stepUp: 1.5, targetWeeks: 52, down: false, expiresTick: 10 };
    const open = runtime({ ...s, finance: { ...s.finance, termSheet: sheet } as GameState['finance'] });
    cutLayoffs(open);
    expect(open.turn.out).toEqual([]);
    const hw = runtime(burning(20_000), 'hardware');
    expect(tierOf(hw)).toBe('cut');
    cutLayoffs(hw);
    expect(hw.turn.out).toEqual([]);
  });
});
