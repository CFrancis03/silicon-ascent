// Builds checkpoint saves headlessly: a strategy bot plays a seed/difficulty and we snapshot at given ticks.
// Usage: npx tsx botsave.ts <bot> <seed> <difficulty> <tick1,tick2,...> <outPrefix>
import { writeFileSync } from 'node:fs';
import { applyAction, createGame, createRng, makeContext, seedRngState, serialize, step } from '../../../src/sim';
import type { GameState } from '../../../src/sim';
import { botById } from '../../../tools/balance/bots/registry';

const [botId = 'platform', seedS = '7', diff = 'hard', ticksS = '1200', out = 'save'] = process.argv.slice(2);
const def = botById(botId);
if (!def) throw new Error('bot?');
const bot = def.create();
const seed = Number(seedS);
let s: GameState = createGame({ seed, difficulty: diff as 'hard' });
const ctx = makeContext(s);
const rng = createRng(seedRngState(seed * 7 + 1));
const stops = ticksS.split(',').map(Number);
const summary = (g: GameState) => {
  const c = g.company as unknown as Record<string, unknown>;
  const staff = (g.company.staff ?? []).length;
  const prods = g.products.filter((p) => (p as unknown as { owner?: string }).owner === undefined || (p as unknown as { owner?: string }).owner === 'player').length;
  return `tick ${g.tick} era ${g.world.era} status ${g.status} cash ${Math.round(Number(c.cash ?? 0))} staff ${staff} products(all) ${g.products.length} ${prods}`;
};
for (const stop of stops) {
  while (s.status === 'running' && s.tick < stop) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
      if (s.status !== 'running') break;
    }
    if (s.status !== 'running') break;
    s = step(s, [], ctx);
  }
  const meta = { slot: 1, savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
  writeFileSync(`${out}-${s.tick}.json`, JSON.stringify({ meta, data: serialize(s) }));
  console.log(summary(s), s.outcome ? JSON.stringify(s.outcome) : '');
  if (s.status !== 'running') break;
}
