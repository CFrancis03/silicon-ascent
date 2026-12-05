// Admin-only privacy request helper (docs/specs/leaderboard.md §7; README "Privacy requests").
// Validates the player id and prints the exact `wrangler d1 execute` command to run from server/. It changes nothing
// itself, so the operator reviews the command first.
//
//   npx tsx server/scripts/privacy.ts --player <22-char playerId> --mode hide|delete [--remote] [--env dev]
import { privacyCommand } from '../src/privacy';

const args = process.argv.slice(2);
const value = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const player = value('player');
const mode = value('mode');
if (player === undefined || (mode !== 'hide' && mode !== 'delete')) {
  console.error('usage: privacy.ts --player <playerId> --mode hide|delete [--remote] [--env <name>]');
  process.exit(2);
}
console.log(privacyCommand(mode, player, { remote: args.includes('--remote'), env: value('env') }));
