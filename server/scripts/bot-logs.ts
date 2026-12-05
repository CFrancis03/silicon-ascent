// Generate finished ranked bot games as `{ claim, log }` JSON files for `scripts/burst.ts --logs`.
// Run from the repository root (it imports the sim and the balance bots; tsx comes from the root):
//
//   npx tsx server/scripts/bot-logs.ts --out <dir> [--n 50] [--bot naive] [--difficulty hard] [--seed-base 1]
//
// Each game is played the way the balance harness plays it, ranked, until it ends; seeds
// seed-base, seed-base+1, ... so every log is distinct. Each run is bound to a fresh player secret
// (written into the file as `secret`), because ranked runs carry the player id (`opts.playerId`).
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { botById } from '../../tools/balance/bots/registry';
import { applyAction, createGame, createRng, makeContext, scoreClaimOf, seedRngState, step } from '../../src/sim';
import type { Difficulty } from '../../src/sim';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i]!.replace(/^--/, ''), process.argv[i + 1] ?? '');
const out = args.get('out');
if (out === undefined) throw new Error('--out <dir> is required');
const n = Number(args.get('n') ?? '50');
const botId = args.get('bot') ?? 'naive';
const difficulty = (args.get('difficulty') ?? 'hard') as Difficulty;
const seedBase = Number(args.get('seed-base') ?? '1');

const def = botById(botId);
if (!def) throw new Error(`unknown bot ${botId}`);
mkdirSync(out, { recursive: true });

for (let i = 0; i < n; i++) {
  const seed = seedBase + i;
  const bot = def.create();
  const secret = randomBytes(32).toString('base64url');
  const playerId = createHash('sha256').update(secret).digest().subarray(0, 16).toString('base64url');
  let state = createGame({ seed, difficulty, ranked: true, playerId });
  const ctx = makeContext(state);
  const rng = createRng(seedRngState(seed * 7 + 1));
  const t0 = performance.now();
  while (state.status === 'running') {
    for (const action of bot.act(state, ctx, rng)) {
      const r = applyAction(state, action, ctx);
      if (r.error === null) state = r.state;
      if (state.status !== 'running') break;
    }
    state = step(state, [], ctx);
  }
  const claim = scoreClaimOf(state);
  if (state.replay === null || claim === null) throw new Error(`${botId}#${seed}: no finished log`);
  const json = JSON.stringify({ secret, claim, log: state.replay });
  writeFileSync(join(out, `${botId}-${difficulty}-${String(seed).padStart(6, '0')}.json`), json);
  console.log(
    `${botId}#${seed}: ${claim.outcome} total ${claim.total} at tick ${claim.endTick}, ` +
      `${state.replay.count} actions, ${json.length} B, played in ${(performance.now() - t0).toFixed(0)} ms`,
  );
}
