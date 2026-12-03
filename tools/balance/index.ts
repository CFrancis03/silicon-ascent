// Balance harness entry point (`npm run balance -- --runs N --difficulty D --seed S`).
// Stub until M6: parses arguments; bots and the report writer come later.
import { parseBalanceArgs } from './args';

try {
  const args = parseBalanceArgs(process.argv.slice(2));
  console.log(`balance — stub: runs=${args.runs} difficulty=${args.difficulty} seed=${args.seed} (no bots yet)`);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
