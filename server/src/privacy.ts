// Privacy requests (docs/specs/leaderboard.md §7): admin-only, never reachable through the API.
// Dependency-free so scripts/privacy.ts can import it. See the README ("Privacy requests").
import { PLAYER_ID_RE } from './identity';

/**
 * SQL for a player's privacy request, by public player id. `hide` takes every run of the player off the boards and
 * out of GET /runs/:id (reversible: set hidden = 0); `delete` removes the rows for good. `log_hashes` hold no player
 * data (a hash of the log without the player id, and a timestamp) and stay, so the deleted runs can't be re-posted.
 */
export const PRIVACY_SQL = {
  hide: 'UPDATE runs SET hidden = 1 WHERE player_id = ?',
  delete: 'DELETE FROM runs WHERE player_id = ?',
} as const;

export type PrivacyMode = keyof typeof PRIVACY_SQL;

/**
 * The `wrangler d1 execute` command for a request. `wrangler d1 execute --command` takes no bind parameters, so the
 * id is inlined, which is safe only because it must match PLAYER_ID_RE (22 base64url characters, no quotes).
 */
export function privacyCommand(mode: PrivacyMode, playerId: string, target: { env?: string; remote: boolean }): string {
  if (!PLAYER_ID_RE.test(playerId)) throw new Error('playerId must be 22 base64url characters');
  if (!(mode in PRIVACY_SQL)) throw new Error('mode must be hide or delete');
  if (target.env !== undefined && !/^[a-z]+$/.test(target.env)) throw new Error('env must be a plain name');
  const sql = PRIVACY_SQL[mode].replace('?', `'${playerId}'`);
  const env = target.env === undefined ? '' : ` --env ${target.env}`;
  return `npx wrangler d1 execute DB ${target.remote ? '--remote' : '--local'}${env} --command "${sql}"`;
}
