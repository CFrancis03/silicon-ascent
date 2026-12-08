// Debug: rival smartphone timing (M18). Plays N harness games of one bot and prints, per seed, the era start
// ticks, the first tick any rival owns `hw_smartphone`, starts developing a smartphone, and has one live.
//   npx tsx tools/balance/trace-rivals.ts [bot] [difficulty] [runs] [baseSeed] [category]
import { applyAction, createGame, createRng, makeContext, seedRngState, step } from '../../src/sim';
import type { Difficulty } from '../../src/sim';
import { botById } from './bots/registry';
import { deriveSeed } from './seeds';

const botId = process.argv[2] ?? 'hardware';
const difficulty = (process.argv[3] ?? 'hard') as Difficulty;
const runs = Number(process.argv[4] ?? 20);
const base = Number(process.argv[5] ?? 1);
const cat = process.argv[6] ?? 'smartphone';
const def = botById(botId);
if (!def) throw new Error(`unknown bot ${botId}`);
let liveByEra4End = 0;
for (let i = 0; i < runs; i++) {
  const seed = deriveSeed(base, botId, i, 'game');
  const bot = def.create();
  let s = createGame({ seed, difficulty });
  const ctx = makeContext(s);
  const rng = createRng(seedRngState(deriveSeed(base, botId, i, 'bot')));
  const eras: Record<number, number> = {};
  let owned: string | null = null;
  let dev: string | null = null;
  let live: string | null = null;
  while (s.status === 'running' && s.tick < 3500) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (!r.error) s = r.state;
    }
    s = step(s, [], ctx);
    eras[s.world.era] ??= s.tick;
    for (const r of s.rivals) {
      if (r.status !== 'active') continue;
      if (owned === null && r.owned.hw_smartphone !== undefined) owned = `${s.tick}:${r.archetype}`;
      for (const p of r.products) {
        if (p.categoryId !== cat) continue;
        if (dev === null) dev = `${s.tick}:${r.archetype}`;
        if (live === null && p.status === 'live') live = `${s.tick}:${r.archetype}`;
      }
    }
    if (live !== null && s.tick > (eras[6] ?? 1e9)) break;
  }
  const era5 = eras[5] ?? 1e9;
  const liveTick = live === null ? 1e9 : Number(live.split(':')[0]);
  if (liveTick < era5) liveByEra4End += 1;
  const arches = s.rivals.filter((r) => r.status === 'active').map((r) => r.archetype).join(',');
  console.log(`run ${i} seed ${seed} eras ${JSON.stringify(eras)} owned ${owned} dev ${dev} live ${live} | ${arches}`);
}
console.log(`rival ${cat} live by end of era 4: ${liveByEra4End}/${runs}`);
