// Debug: plays one game with one bot and prints a yearly trajectory (not part of the harness; run with tsx).
//   npx tsx tools/balance/debug-run.ts <bot> [difficulty] [seed] [maxTicks] [printEvery] [botSeed]
// (seed/botSeed as in a balance-latest.json run record reproduce that harness game exactly)
import { performance } from 'node:perf_hooks';
import { applyAction, capacityUtilization, createGame, createRng, headcountByRole, makeContext, seedRngState, step } from '../../src/sim';
import type { Difficulty } from '../../src/sim';
import { botById } from './bots/registry';

const botId = process.argv[2] ?? 'hardware';
const difficulty = (process.argv[3] ?? 'normal') as Difficulty;
const seed = Number(process.argv[4] ?? 1);
const maxTicks = Number(process.argv[5] ?? 3500);
const every = Number(process.argv[6] ?? 52);
const def = botById(botId);
if (!def) throw new Error(`unknown bot ${botId}`);
const bot = def.create();
let s = createGame({ seed, difficulty });
const ctx = makeContext(s);
const rng = createRng(seedRngState(process.argv[7] !== undefined ? Number(process.argv[7]) : seed * 7 + 1));
let botMs = 0;
let rejected = 0;
let dispatched = 0;
const counts: Record<string, number> = {};
const t0 = performance.now();
while (s.status === 'running' && s.tick < maxTicks) {
  const tb = performance.now();
  const actions = bot.act(s, ctx, rng);
  botMs += performance.now() - tb;
  for (const a of actions) {
    dispatched += 1;
    counts[a.type] = (counts[a.type] ?? 0) + 1;
    const r = applyAction(s, a, ctx);
    if (r.error) {
      rejected += 1;
      console.log('REJECTED', s.tick, a.type, r.error);
    } else s = r.state;
  }
  s = step(s, [], ctx);
  if (s.tick % every === 0) {
    const hc = headcountByRole(s);
    const cap = capacityUtilization(s, ctx);
    const live = s.products.filter((p) => p.stage !== 'retired' && p.stage !== 'development');
    const u = (['ops', 'sales', 'support'] as const).map((c) => cap.channels[c].utilization.toFixed(2)).join('/');
    const prods = live
      .map((p) => `${p.categoryId}:${p.targetSegmentId}:$${Math.round(p.price)}:q${Math.round(p.quality)}:a${p.awareness.toFixed(2)}:r${Math.round(p.last.revenue)}:m${Math.round(p.marketingBudget)}:sh${(p.last.shareBySegment[p.targetSegmentId] ?? 0).toFixed(3)}`)
      .join(' ');
    const dev = s.products.filter((p) => p.stage === 'development').map((p) => `${p.categoryId}:${Math.round((100 * p.devProgress) / p.devRequired)}%`).join(',');
    const co = s.company;
    console.log(
      `t${s.tick} cash ${Math.round(co.cash)} rev ${Math.round(co.revenueLastWeek)} burn ${Math.round(co.burn.total)} cogs ${Math.round(co.cogsLastWeek)} mkt ${Math.round(co.marketingLastWeek)} ` +
        `office ${co.officeTier} staff ${co.staff.length} ${JSON.stringify(hc)} techs ${s.research.purchasedCount} q ${s.research.queue.length} u ${u} | ${prods} | dev ${dev}`,
    );
  }
}
console.log('END', s.status, JSON.stringify(s.outcome), 'tick', s.tick, 'botMs', botMs.toFixed(0), 'totalMs', (performance.now() - t0).toFixed(0), 'dispatched', dispatched, 'rejected', rejected);
console.log(JSON.stringify(counts), JSON.stringify(bot.tags?.() ?? {}));
