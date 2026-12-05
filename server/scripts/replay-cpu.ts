// Worst-case replay CPU (security review M13): builds the most expensive log that still fits the POST /runs limits
// and times its verification in Node. Run from the repository root:
//
//   npx tsx server/scripts/replay-cpu.ts [--bot platform] [--run 3] [--from 2000] [--repeat 3]
//
// The log is a full game of the busiest balance bot (400 staff, the roster cap, and ~180 products by the late game)
// padded with the most expensive action per encoded character we found: `setCrunch` on all staff (employeeIds null),
// toggled on/off within a tick (net zero for the game, ~3 characters, ~50 µs each at 400 staff). Padding goes into
// every tick from --from on, sized so the request body just fits CONFIG.maxBodyBytes and the action cap.
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { botById } from '../../tools/balance/bots/registry';
import { deriveSeed } from '../../tools/balance/seeds';
import { BALANCE } from '../../src/data/balance';
import { applyAction, createGame, createRng, makeContext, scoreClaimOf, seedRngState, step } from '../../src/sim';
import type { GameState } from '../../src/sim';
import { CONFIG } from '../src/config';
import { verifyRun } from '../src/verify';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i]!.replace(/^--/, ''), process.argv[i + 1] ?? '');
const botId = args.get('bot') ?? 'platform';
const runIndex = Number(args.get('run') ?? '3');
const padFrom = Number(args.get('from') ?? '2000');
const repeat = Number(args.get('repeat') ?? '3');

const secret = createHash('sha256').update('replay-cpu').digest().toString('base64url');
const playerId = createHash('sha256').update(secret).digest().subarray(0, 16).toString('base64url');
const seed = (deriveSeed(1, botId, runIndex, 'game') & 0x7fffffff) || 1;

/** Plays the bot game, adding `pairs` crunch on/off pairs at every tick >= padFrom (until `maxCount` actions). */
function play(pairs: number, maxCount: number): { state: GameState; padTicks: number; maxStaff: number; maxProducts: number } {
  const def = botById(botId);
  if (!def) throw new Error(`unknown bot ${botId}`);
  const bot = def.create();
  let s = createGame({ seed, difficulty: 'hard', ranked: true, playerId });
  const ctx = makeContext(s);
  const rng = createRng(seedRngState(deriveSeed(1, botId, runIndex, 'bot')));
  let padTicks = 0;
  let maxStaff = 0;
  let maxProducts = 0;
  while (s.status === 'running') {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
      if (s.status !== 'running') break;
    }
    if (s.status === 'running' && s.tick >= padFrom) {
      padTicks++;
      const allOn = s.company.staff.every((e) => e.crunch);
      for (let k = 0; k < pairs && (s.replay?.count ?? maxCount) + 2 <= maxCount; k++) {
        for (const on of [!allOn, allOn]) {
          const r = applyAction(s, { type: 'setCrunch', employeeIds: null, on }, ctx);
          if (r.error === null) s = r.state;
        }
      }
    }
    if (s.status === 'running') s = step(s, [], ctx);
    maxStaff = Math.max(maxStaff, s.company.staff.length);
    maxProducts = Math.max(maxProducts, s.products.length);
  }
  return { state: s, padTicks, maxStaff, maxProducts };
}

function body(s: GameState): string {
  return JSON.stringify({ schema: 1, playerSecret: secret, name: 'Worst Case', claim: scoreClaimOf(s), log: s.replay });
}

const base = play(0, BALANCE.replay.maxActions);
const baseLen = body(base.state).length;
// ~6 characters per pair; keep 1% headroom for header variation.
const room = Math.floor((CONFIG.maxBodyBytes * 0.99 - baseLen) / 6);
const pairs = Math.max(0, Math.floor(room / Math.max(base.padTicks, 1)));
const worst = play(pairs, BALANCE.replay.maxActions);
const json = body(worst.state);
const gz = gzipSync(json).length;
const log = worst.state.replay!;
console.log(
  `${botId}#${runIndex} seed ${seed}: base ${base.state.replay?.count} actions / ${baseLen} B; padded ${pairs} crunch pairs × ${worst.padTicks} ticks`,
);
console.log(
  `worst log: ${log.count} actions (cap ${BALANCE.replay.maxActions}), body ${json.length} B (cap ${CONFIG.maxBodyBytes}), ${gz} B gzipped (cap ${CONFIG.maxBodyGzBytes}); ` +
    `max staff ${worst.maxStaff}, max products ${worst.maxProducts}, ended at tick ${worst.state.tick} (${worst.state.outcome?.kind})`,
);
if (json.length > CONFIG.maxBodyBytes || gz > CONFIG.maxBodyGzBytes || log.count > BALANCE.replay.maxActions) {
  console.log('WARNING: the worst-case log does not fit the limits; lower --from or the padding');
}

for (const [name, s] of [['base (unpadded)', base.state], ['worst (padded)', worst.state]] as const) {
  const job = JSON.parse(body(s)) as Parameters<typeof verifyRun>[0];
  const times: number[] = [];
  let code = '';
  for (let i = 0; i < repeat; i++) {
    const t = performance.now();
    const r = await verifyRun(job);
    times.push(performance.now() - t);
    code = r.ok ? `verified total ${r.score}` : `rejected ${r.code}`;
  }
  console.log(`${name}: verifyRun ${times.map((t) => `${(t / 1000).toFixed(2)} s`).join(', ')} -> ${code} (cpu_ms limit ${CONFIG.cpuLimitMs / 1000} s)`);
}
