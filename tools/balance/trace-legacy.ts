// Debug: plays one harness game and prints the Legacy / Dominance trackers every N weeks from era 4 on
// (not part of the harness; run with tsx).
//   npx tsx tools/balance/trace-legacy.ts <bot> <seed> <botSeed> [difficulty] [every]
import { applyAction, createGame, createRng, isLiveStage, makeContext, seedRngState, step } from '../../src/sim';
import type { Difficulty } from '../../src/sim';
import { botById } from './bots/registry';

const botId = process.argv[2] ?? 'hardware';
const seed = Number(process.argv[3] ?? 1);
const botSeed = Number(process.argv[4] ?? seed * 7 + 1);
const difficulty = (process.argv[5] ?? 'hard') as Difficulty;
const every = Number(process.argv[6] ?? 52);
const def = botById(botId);
if (!def) throw new Error(`unknown bot ${botId}`);
const bot = def.create();
let s = createGame({ seed, difficulty });
const ctx = makeContext(s);
const rng = createRng(seedRngState(botSeed));
const B = (x: number): string => `${(x / 1e9).toFixed(1)}B`;
while (s.status === 'running') {
  for (const a of bot.act(s, ctx, rng)) {
    const r = applyAction(s, a, ctx);
    if (!r.error) s = r.state;
  }
  s = step(s, [], ctx);
  if (s.tick % every !== 0 || s.world.era < 4) continue;
  const v = s.victory;
  const live = s.products.filter((p) => isLiveStage(p.stage));
  const ownIds = new Set(live.map((p) => p.id));
  let ownHosted = 0;
  for (const p of live) if (p.platformId !== null && ownIds.has(p.platformId)) ownHosted += p.last.revenue;
  const shares = Object.entries(s.market.segmentShares)
    .map(([id, sh]) => `${id}:${((sh.player ?? 0) * 100).toFixed(0)}`)
    .join(' ');
  const rev = live.reduce((a, p) => a + p.last.revenue, 0);
  console.log(
    `t${s.tick} e${s.world.era} legShare ${(s.market.legacyShare.player ?? 0).toFixed(2)} tp ${v.thirdPartyEma.toFixed(2)} hosted ${v.hostedFracEma.toFixed(2)} ` +
      `eco ${B(v.ecosystemEma * 52)} own-on-own ${B(ownHosted * 52)} rev ${B(rev * 52)} val ${B(s.finance.valuation)} lw ${v.legacyWeeks} dom ${v.dominated.length}/${v.dominanceWeeks} | ${shares}`,
  );
}
console.log('END', s.status, JSON.stringify(s.outcome));
console.log(['hw_vertical_integration', 'hw_platform_ecosystem', 'sw_walled_garden', 'sw_open_platform', 'ds_premium', 'ds_mass_market'].filter((id) => s.research.owned[id] !== undefined).join(' '));
