// Builds a finished, unbroken ranked run headlessly (an idle company goes under), plus the profile that owns it,
// so the leaderboard e2e can load it from the autosave slot and land on the Score screen. Node-only.
import { createHash } from 'node:crypto';
import { beginRun, createGame, exportProfile, makeContext, newProfile, recordIronmanSave, scoreClaimOf, serialize, step } from '../src/sim';

export interface RankedFixture {
  /** localStorage `silicon-ascent.save.auto`. */
  envelope: string;
  /** localStorage `silicon-ascent:profile`. */
  profile: string;
  total: number;
  /** Player id the server would derive from `secret`. */
  secret: string;
  playerId: string;
}

export function buildRankedFixture(seed = 31337): RankedFixture {
  const secret = createHash('sha256').update('silicon-ascent e2e secret').digest().toString('base64url');
  const playerId = createHash('sha256').update(secret).digest().subarray(0, 16).toString('base64url');
  const begun = beginRun(newProfile('e2e-profile'), 'normal', true);
  let s = createGame({ seed, difficulty: 'normal', ranked: true, playerId, runId: begun.runId, profileId: 'e2e-profile' });
  const ctx = makeContext(s);
  while (s.status === 'running') s = step(s, [], ctx);
  const claim = scoreClaimOf(s);
  if (claim === null) throw new Error('the idle run did not finish');
  const profile = recordIronmanSave(begun.profile, s);
  const meta = { slot: 'auto', savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
  return { envelope: JSON.stringify({ meta, data: serialize(s) }), profile: exportProfile(profile), total: claim.total, secret, playerId };
}
