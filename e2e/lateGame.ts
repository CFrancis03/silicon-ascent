// Builds a late-game save headlessly (a strategy bot plays the sim), so the layout checks see full screens:
// hundreds of staff, many products, every market segment. Node-only; used by the e2e specs.
import { applyAction, createGame, createRng, makeContext, seedRngState, serialize, step } from '../src/sim';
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

export function buildLateGame(opts: { bot?: string; seed?: number; ticks?: number; slot?: number } = {}): LateGame {
  const def = botById(opts.bot ?? 'platform');
  if (!def) throw new Error(`unknown bot ${opts.bot ?? 'platform'}`);
  const bot = def.create();
  const seed = opts.seed ?? 7;
  let s: GameState = createGame({ seed, difficulty: 'normal' });
  const ctx = makeContext(s);
  const rng = createRng(seedRngState(seed * 7 + 1));
  const target = opts.ticks ?? 1700;
  while (s.status === 'running' && s.tick < target) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
      if (s.status !== 'running') break;
    }
    if (s.status !== 'running') break;
    s = step(s, [], ctx);
  }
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
