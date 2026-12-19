// Simulation speed bench (reports/perf/sim-perf.md):
//   npm run bench                     late-game ticks + a few full Hard harness games, median of 3
//   npm run bench -- --late-only      only the late-game tick bench
//   npm run bench -- --games-only     only the full-game bench
//   npm run bench -- --repeats 1      one pass instead of the median of 3 (a quick result-hash check)
// Each bench runs one unmeasured warm-up pass first (JIT, and the heap left by building the late-game state).
// Late game: the platform bot plays a Normal run (seed 7) to week 1,700, then the bench times `step` with no actions
// for 150 weeks from that state (so the work is the sim's own, not the bot's). Full games: `playGame` (bot + sim, as the
// balance harness runs them) for a fixed set of Hard jobs. Also prints a hash of the end states so a speed change that
// alters results shows up here before the goldens/fingerprint checks.
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { applyAction, createGame, createRng, makeContext, seedRngState, serialize, step } from '../../src/sim';
import type { GameState } from '../../src/sim';
import { botById } from '../balance/bots/registry';
import { playGame } from '../balance/runner';
import type { RunJob } from '../balance/types';

const argv = process.argv.slice(2);
const repeatsArg = argv.indexOf('--repeats');
const REPEATS = repeatsArg >= 0 ? Number(argv[repeatsArg + 1]) : 3;
const LATE_TICK = 1700;
const LATE_STEPS = 150;
const GAME_BOTS = ['naive', 'hardware', 'platform', 'saas', 'moonshot'];
const GAME_RUNS = 1;

/** CPU time (user + system) in ms: steadier than wall time on a shared machine. */
function cpuMs(): number {
  const u = process.cpuUsage();
  return (u.user + u.system) / 1000;
}

function median(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)] ?? 0;
}

function buildLate(): GameState {
  const def = botById('platform');
  if (!def) throw new Error('platform bot missing');
  const bot = def.create();
  let s = createGame({ seed: 7, difficulty: 'normal' });
  const ctx = makeContext(s);
  const rng = createRng(seedRngState(7 * 7 + 1));
  while (s.status === 'running' && s.tick < LATE_TICK) {
    for (const a of bot.act(s, ctx, rng)) {
      const r = applyAction(s, a, ctx);
      if (r.error === null) s = r.state;
      if (s.status !== 'running') break;
    }
    if (s.status !== 'running') break;
    s = step(s, [], ctx);
  }
  if (s.status !== 'running') throw new Error(`late-game run ended at ${String(s.tick)}`);
  return s;
}

function benchLate(): void {
  const t0 = performance.now();
  const start = buildLate();
  const buildMs = performance.now() - t0;
  const ctx = makeContext(start);
  console.log(
    `late game: week ${String(start.tick)}, era ${String(start.world.era)}, ${String(start.products.length)} products, ` +
      `${String(start.company.staff.length)} staff, ${String(start.rivals.length)} rivals (built in ${(buildMs / 1000).toFixed(1)} s)`,
  );
  const times: number[] = [];
  let end: GameState = start;
  for (let r = -1; r < REPEATS; r++) {
    let s = start;
    const t = cpuMs();
    for (let i = 0; i < LATE_STEPS && s.status === 'running'; i++) s = step(s, [], ctx);
    if (r >= 0) times.push((cpuMs() - t) / LATE_STEPS);
    end = s;
  }
  const hash = createHash('sha256').update(serialize(end)).digest('hex').slice(0, 12);
  console.log(`late-game tick (CPU): ${median(times).toFixed(2)} ms (median of ${String(REPEATS)}: ${times.map((x) => x.toFixed(2)).join(', ')}); end state ${hash}`);
}

function benchGames(): void {
  const jobs: RunJob[] = [];
  for (const botId of GAME_BOTS) for (let i = 0; i < GAME_RUNS; i++) jobs.push({ botId, runIndex: i, baseSeed: 1, difficulty: 'hard', maxTicks: null });
  const times: number[] = [];
  let digest = '';
  let ticks = 0;
  for (let r = -1; r < REPEATS; r++) {
    const h = createHash('sha256');
    ticks = 0;
    const t = cpuMs();
    for (const job of jobs) {
      const rec = playGame(job);
      ticks += rec.endTick;
      h.update(JSON.stringify({ ...rec, wallMs: 0 }));
    }
    if (r >= 0) times.push((cpuMs() - t) / jobs.length);
    digest = h.digest('hex').slice(0, 12);
  }
  console.log(
    `full Hard game (CPU): ${median(times).toFixed(0)} ms/game over ${String(jobs.length)} games, ${String(ticks)} weeks ` +
      `(median of ${String(REPEATS)}: ${times.map((x) => x.toFixed(0)).join(', ')}); records ${digest}`,
  );
}

if (!argv.includes('--games-only')) benchLate();
if (!argv.includes('--late-only')) benchGames();
