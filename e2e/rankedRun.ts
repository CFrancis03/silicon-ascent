// Builds a finished, unbroken ranked run headlessly (an idle company goes under, or a balance bot plays it), plus the
// profile that owns it, so the leaderboard e2e can load it from the autosave slot and land on the Score screen. Node-only.
import { createHash } from 'node:crypto';
import type { ReplayLog, ScoreClaim } from '../src/sim';
import { applyAction, beginRun, createGame, createRng, exportProfile, makeContext, newProfile, recordIronmanSave, scoreClaimOf, seedRngState, serialize, step } from '../src/sim';
import { botById } from '../tools/balance/bots/registry';

export interface RankedFixture {
  /** localStorage `silicon-ascent.save.auto`. */
  envelope: string;
  /** localStorage `silicon-ascent:profile`. */
  profile: string;
  total: number;
  /** Player id the server would derive from `secret`. */
  secret: string;
  playerId: string;
  /** What the Score screen submits (the live e2e also posts tampered copies of these). */
  claim: ScoreClaim;
  log: ReplayLog;
}

/**
 * `bot`: a balance bot id (tools/balance/bots) that plays the run the way the harness does; without it the company
 * idles until it goes bankrupt (score 0, no actions).
 */
export function buildRankedFixture(seed = 31337, bot?: string): RankedFixture {
  const secret = createHash('sha256').update('silicon-ascent e2e secret').digest().toString('base64url');
  const playerId = createHash('sha256').update(secret).digest().subarray(0, 16).toString('base64url');
  const begun = beginRun(newProfile('e2e-profile'), 'normal', true);
  let s = createGame({ seed, difficulty: 'normal', ranked: true, playerId, runId: begun.runId, profileId: 'e2e-profile' });
  const ctx = makeContext(s);
  const player = bot === undefined ? null : botById(bot)?.create();
  if (player === undefined) throw new Error(`unknown bot ${String(bot)}`);
  const rng = createRng(seedRngState(seed * 7 + 1));
  while (s.status === 'running') {
    for (const action of player?.act(s, ctx, rng) ?? []) {
      const r = applyAction(s, action, ctx);
      if (r.error === null) s = r.state;
      if (s.status !== 'running') break;
    }
    s = step(s, [], ctx);
  }
  const claim = scoreClaimOf(s);
  if (claim === null) throw new Error('the run did not finish');
  if (s.replay === null) throw new Error('the ranked run has no replay log');
  const profile = recordIronmanSave(begun.profile, s);
  const meta = { slot: 'auto', savedAt: 0, companyName: s.company.name, tick: s.tick, difficulty: s.difficulty };
  return { envelope: JSON.stringify({ meta, data: serialize(s) }), profile: exportProfile(profile), total: claim.total, secret, playerId, claim, log: s.replay };
}
