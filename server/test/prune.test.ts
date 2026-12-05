// Daily prune cron (§6): keep every player's best on every board key; drop the rest after N days.
import { describe, expect, it } from 'vitest';
import { CONFIG, DAY_MS } from '../src/config';
import { makeHarness, T0 } from './harness';

describe('scheduled prune', () => {
  it('deletes old rejected runs and old verified runs that are nobody\'s best; keeps bests and recent runs', async () => {
    const h = makeHarness();
    const old = T0 - (CONFIG.pruneVerifiedDays + 1) * DAY_MS;
    const ins = h.db.sqlite.prepare(
      `INSERT INTO runs (id, player_id, name, season, game_version, difficulty, scenario, seed, log_hash, status, reject_code,
         total, end_tick, week, daily, created_at, verified_at)
       VALUES (?, ?, 'n', 1, 'v', 'hard', 's', 1, ?, ?, ?, ?, 10, ?, ?, ?, ?)`,
    );
    // Player A: best (all-time and its week) is OLD_BEST; OLD_WORSE is old, same week, beaten everywhere.
    ins.run('OLD_BEST', 'a', 'h1', 'verified', null, 900, '2026-W40', null, old, old);
    ins.run('OLD_WORSE', 'a', 'h2', 'verified', null, 100, '2026-W40', null, old, old);
    // OLD_WEEK_BEST is beaten all-time but is A's best in another week: kept.
    ins.run('OLD_WEEK_BEST', 'a', 'h3', 'verified', null, 50, '2026-W41', null, old, old);
    // OLD_DAILY_BEST is beaten all-time and weekly but is A's best on a daily board: kept.
    ins.run('OLD_DAILY_BEST', 'a', 'h4', 'verified', null, 40, '2026-W40', '2026-10-01', old, old);
    // A recent beaten run is kept until it ages out.
    ins.run('NEW_WORSE', 'a', 'h5', 'verified', null, 10, '2026-W40', null, T0, T0);
    // Rejected: old one goes, recent one stays.
    ins.run('OLD_REJ', 'b', 'h6', 'rejected', 'score_mismatch', null, '2026-W40', null, T0 - (CONFIG.pruneRejectedDays + 1) * DAY_MS, null);
    ins.run('NEW_REJ', 'b', 'h7', 'rejected', 'score_mismatch', null, '2026-W40', null, T0 - DAY_MS, null);

    await h.app.scheduled({}, h.env);
    const left = (h.db.sqlite.prepare('SELECT id FROM runs ORDER BY id').all() as { id: string }[]).map((r) => r.id);
    expect(left).toEqual(['NEW_REJ', 'NEW_WORSE', 'OLD_BEST', 'OLD_DAILY_BEST', 'OLD_WEEK_BEST']);
  });
});
