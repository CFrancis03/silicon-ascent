// Builds a late-game save headlessly (a strategy bot plays the sim), so the layout checks see full screens:
// hundreds of staff, many products, every market segment. Node-only; used by the e2e specs.
import { applyAction, createGame, createRng, deserialize, makeContext, seedRngState, serialize, step, weeklyChallenge } from '../src/sim';
import type { GameState } from '../src/sim';
import { botById } from '../tools/balance/bots/registry';

export interface LateGame {
  /** Value for localStorage `silicon-ascent.save.<slot>` (the envelope persistence.ts writes). */
  envelope: string;
  tick: number;
  era: number;
  staff: number;
  products: number;
}

export function buildLateGame(opts: { bot?: string; seed?: number; ticks?: number; slot?: number; beforeEra?: number } = {}): LateGame {
  const def = botById(opts.bot ?? 'platform');
  if (!def) throw new Error(`unknown bot ${opts.bot ?? 'platform'}`);
  const bot = def.create();
  const seed = opts.seed ?? 7;
  let s: GameState = createGame({ seed, difficulty: 'normal' });
  const ctx = makeContext(s);
  const rng = createRng(seedRngState(seed * 7 + 1));
  const target = opts.beforeEra !== undefined ? 3000 : (opts.ticks ?? 1700);
  while (s.status === 'running' && s.tick < target) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
      if (s.status !== 'running') break;
    }
    if (s.status !== 'running') break;
    const next = step(s, [], ctx);
    // `beforeEra`: stop on the state whose next weekly step starts that era (so the test can play the change).
    if (opts.beforeEra !== undefined && next.world.era >= opts.beforeEra) break;
    s = next;
  }
  if (opts.beforeEra !== undefined && s.world.era >= opts.beforeEra) throw new Error('era already started');
  if (s.status !== 'running') throw new Error(`late-game bot run ended early (${s.status}) at tick ${String(s.tick)}`);
  const slot = opts.slot ?? 1;
  const meta = { slot, savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
  return {
    envelope: JSON.stringify({ meta, data: serialize(s) }),
    tick: s.tick,
    era: s.world.era,
    staff: s.company.staff.length,
    products: s.products.length,
  };
}

/** A finished run: the late-game save with its outcome and score filled in (for end-screen checks). */
export function buildEndedGame(kind: 'victory' | 'defeat', opts: { seed?: number; ticks?: number } = {}): string {
  const late = buildLateGame({ seed: opts.seed ?? 7, ticks: opts.ticks ?? 1500 });
  const env = JSON.parse(late.envelope) as { meta: object; data: string };
  const g = deserialize(env.data);
  const score = { outcome: 5000, wealth: 1800, tech: 900, market: 400, speed: 600, subtotal: 8700, difficultyMult: 1, total: 8700, legacyPoints: 17, founderWealth: 2_500_000 };
  const ended: GameState = {
    ...g,
    status: kind === 'victory' ? 'won' : 'lost',
    outcome: kind === 'victory' ? { kind: 'victory', path: 'marketCap', tick: g.tick } : { kind: 'defeat', reason: 'bankruptcy', tick: g.tick },
    victory: { ...g.victory, score },
  };
  return JSON.stringify({ meta: env.meta, data: serialize(ended) });
}

/** A Normal run the naive bot lost to bankruptcy (first seed that does), saved as slot 1 for the post-mortem checks. */
export function buildBankruptGame(opts: { slot?: number } = {}): { envelope: string; tick: number; seed: number } {
  const def = botById('naive');
  if (!def) throw new Error('unknown bot naive');
  for (let seed = 1; seed <= 40; seed++) {
    const bot = def.create();
    let s: GameState = createGame({ seed, difficulty: 'normal' });
    const ctx = makeContext(s);
    const rng = createRng(seedRngState(seed * 7 + 1));
    while (s.status === 'running' && s.tick < 900) {
      for (const a of bot.act(s, ctx, rng)) {
        const r = applyAction(s, a, ctx);
        if (r.error === null) s = r.state;
        if (s.status !== 'running') break;
      }
      if (s.status !== 'running') break;
      s = step(s, [], ctx);
    }
    if (s.outcome?.kind !== 'defeat' || s.outcome.reason !== 'bankruptcy') continue;
    const slot = opts.slot ?? 1;
    const meta = { slot, savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
    return { envelope: JSON.stringify({ meta, data: serialize(s) }), tick: s.tick, seed };
  }
  throw new Error('no naive-bot bankruptcy found in 40 seeds');
}

/** M39 §G: a weekly sprint played to its deadline by a strategy bot (week `week`), saved for the sprint end screen. */
export function buildEndedSprint(week: number, botId = 'platform'): string {
  const def = botById(botId);
  if (!def) throw new Error(`unknown bot ${botId}`);
  const bot = def.create();
  const c = weeklyChallenge(week);
  let s: GameState = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: week });
  const ctx = makeContext(s);
  const rng = createRng(seedRngState(week * 7 + 1));
  while (s.status === 'running') {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
      if (s.status !== 'running') break;
    }
    if (s.status !== 'running') break;
    s = step(s, [], ctx);
  }
  if (s.victory.score?.sprint === undefined) throw new Error('sprint run ended without a sprint score');
  const meta = { slot: 1, savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
  return JSON.stringify({ meta, data: serialize(s) });
}
