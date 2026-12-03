// Balance harness entry point (`npm run balance -- --runs N --difficulty D --seed S`).
// Stub until M6: plays N headless no-action games through the real pipeline and reports timing.
// Bots and reports/balance-latest.md come with the balance milestone.
import { performance } from 'node:perf_hooks';
import { createGame, makeContext, step } from '../../src/sim';
import { parseBalanceArgs } from './args';

function main(): void {
  const args = parseBalanceArgs(process.argv.slice(2));
  const t0 = performance.now();
  let ticks = 0;
  for (let i = 0; i < args.runs; i++) {
    let state = createGame({ seed: args.seed + i, difficulty: args.difficulty });
    const ctx = makeContext(state);
    while (state.status === 'running') state = step(state, [], ctx);
    ticks += state.tick;
  }
  const ms = performance.now() - t0;
  console.log(
    `balance (stub, no bots yet): ${args.runs} run(s), difficulty=${args.difficulty}, seed=${args.seed}; ` +
      `${ticks} ticks in ${ms.toFixed(0)} ms (${(ms / args.runs).toFixed(1)} ms/run)`,
  );
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
