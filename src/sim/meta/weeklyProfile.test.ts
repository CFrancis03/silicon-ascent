// docs/specs/weekly-m36.md §12.8: profile v3, weekly records, best, the one-time bonus and their repair.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { createGame } from '../create';
import { endRun } from '../systems/victory';
import type { GameState, MetaProfile, Outcome, WeeklyChallenge, WeeklyRecord } from '../types';
import { applyRunToProfile, beginRun, checkIronmanLoad, newProfile, trimWeeklyRecords } from './profile';
import { PROFILE_VERSION, exportProfile, importProfile } from './profileSave';
import { weeklyChallenge } from './weekly';

const W = BALANCE.weekly;
/** M39 G: these are the M36 weekly rules (to 2045), so they run with sprints off; sprint records are tested below. */
const M36 = { ...BALANCE, weekly: { ...BALANCE.weekly, sprint: { ...BALANCE.weekly.sprint, weeks: 0 } } };

/** A bound weekly run of week `w` ended with `outcome` at `weeks` after its start (seed: the week's unless given). */
function playWeek(
  p: MetaProfile,
  w: number,
  kind: 'win' | 'bankrupt',
  weeks: number,
  opts: { seed?: number; challenge?: WeeklyChallenge } = {},
): { profile: MetaProfile; state: GameState; runId: number } {
  const c = opts.challenge ?? weeklyChallenge(w, gameData, M36);
  const { profile, runId } = beginRun(p, c.difficulty, false, M36, c);
  const created = createGame({ seed: opts.seed ?? c.seed, difficulty: c.difficulty, weekly: w, runId, profileId: p.id }, gameData, M36);
  const tick = created.tick + weeks;
  const outcome: Outcome = kind === 'win' ? { kind: 'victory', path: 'legacy', tick } : { kind: 'defeat', reason: 'bankruptcy', tick };
  const state = endRun({ ...created, tick }, outcome, { data: gameData, balance: M36, diff: DIFFICULTY[c.difficulty] });
  return { profile, state, runId };
}

describe('profile v3 (§12.8)', () => {
  it('a fresh profile (v6 since M39 G) has no weekly records', () => {
    const p = newProfile('p1');
    expect(PROFILE_VERSION).toBe(6);
    expect(p.version).toBe(6);
    expect(p.weekly).toEqual({});
  });

  it('v2 → v3 adds weekly = {} and history defaults (weekIndex null, lpFromWeekly 0); round-trip is byte-identical', () => {
    const fresh = newProfile('p2');
    const v2: Record<string, unknown> = {
      ...fresh,
      version: 2,
      history: [
        {
          runId: 1,
          scenarioId: 'garage-1978',
          difficulty: 'hard',
          traitId: 'generalist',
          outcome: { kind: 'victory', path: 'legacy', tick: 900 },
          score: 100,
          lpFromScore: 1,
          lpFromAchievements: 0,
          newAchievements: [],
        },
      ],
    };
    delete v2.weekly;
    const r = importProfile(JSON.stringify(v2));
    if (r.kind !== 'ok') throw new Error('corrupt');
    expect(r.warnings).toEqual([]);
    expect(r.profile.version).toBe(PROFILE_VERSION);
    expect(r.profile.weekly).toEqual({});
    expect(r.profile.history[0]?.weekIndex).toBeNull();
    expect(r.profile.history[0]?.lpFromWeekly).toBe(0);
    const json = exportProfile(r.profile);
    const again = importProfile(json);
    if (again.kind !== 'ok') throw new Error('corrupt');
    expect(exportProfile(again.profile)).toBe(json);
  });

  it('beginRun with a challenge creates the record (a copy of the challenge), counts attempts and sets the ironman mark', () => {
    const c = weeklyChallenge(2, gameData, M36);
    let p = newProfile('p3');
    const a = beginRun(p, c.difficulty, false, M36, c);
    p = a.profile;
    expect(p.ironman[String(a.runId)]).toBe(0);
    const b = beginRun(p, c.difficulty, false, M36, c);
    const rec = b.profile.weekly['2'];
    expect(rec).toEqual({ scenarioId: c.scenarioId, mutatorIds: c.mutatorIds, difficulty: c.difficulty, attempts: 2, finished: 0, best: null, bonusPaid: false, sprint: null });
    // Without a challenge: no record.
    expect(beginRun(newProfile('x'), 'normal').profile.weekly).toEqual({});
  });

  it('a win sets best and pays the bonus once; a second qualifying run pays nothing', () => {
    const p0 = newProfile('p4');
    const first = playWeek(p0, 0, 'win', 300);
    const p1 = applyRunToProfile(first.profile, first.state, gameData, M36);
    const rec1 = p1.weekly['0'] as WeeklyRecord;
    expect(rec1.finished).toBe(1);
    expect(rec1.bonusPaid).toBe(true);
    expect(rec1.best?.runId).toBe(first.runId);
    expect(rec1.best?.score).toBe(first.state.victory.score?.total);
    const sum1 = p1.history[p1.history.length - 1];
    expect(sum1?.weekIndex).toBe(0);
    expect(sum1?.lpFromWeekly).toBe(W.bonusLp);
    expect(p1.lp).toBe((sum1?.lpFromScore ?? 0) + (sum1?.lpFromAchievements ?? 0) + W.bonusLp);
    expect(p1.lifetimeLp).toBe(p1.lp);

    const second = playWeek(p1, 0, 'win', 200);
    const p2 = applyRunToProfile(second.profile, second.state, gameData, M36);
    const rec2 = p2.weekly['0'] as WeeklyRecord;
    expect(rec2.finished).toBe(2);
    expect(rec2.attempts).toBe(2);
    expect(p2.history[p2.history.length - 1]?.lpFromWeekly).toBe(0);
    const better = (second.state.victory.score?.total ?? 0) > (rec1.best?.score ?? 0);
    expect(rec2.best?.runId).toBe(better ? second.runId : first.runId);
  });

  it('bankruptcy at week 30 pays no bonus but counts as finished and can set best', () => {
    const r = playWeek(newProfile('p5'), 1, 'bankrupt', 30);
    const p = applyRunToProfile(r.profile, r.state, gameData, M36);
    const rec = p.weekly['1'] as WeeklyRecord;
    expect(rec.finished).toBe(1);
    expect(rec.bonusPaid).toBe(false);
    expect(rec.best?.outcome.kind).toBe('defeat');
    expect(p.history[p.history.length - 1]?.lpFromWeekly).toBe(0);
  });

  it('a defeat after bonusMinWeeks played pays the bonus', () => {
    const r = playWeek(newProfile('p5b'), 0, 'bankrupt', W.bonusMinWeeks);
    const p = applyRunToProfile(r.profile, r.state, gameData, M36);
    expect(p.weekly['0']?.bonusPaid).toBe(true);
  });

  it('ironmanBroken: no best and no bonus', () => {
    const r = playWeek(newProfile('p6'), 0, 'win', 100);
    const broken = { ...r.state, meta: { ...r.state.meta, ironmanBroken: true } };
    const p = applyRunToProfile(r.profile, broken, gameData, M36);
    const rec = p.weekly['0'] as WeeklyRecord;
    expect(rec.finished).toBe(1);
    expect(rec.best).toBeNull();
    expect(rec.bonusPaid).toBe(false);
    // Loading a weekly save behind the mark breaks the ironman.
    const behind = checkIronmanLoad({ ...r.profile, ironman: { [String(r.runId)]: r.state.tick + 10 } }, { ...r.state, status: 'running', outcome: null });
    expect(behind.meta.ironmanBroken).toBe(true);
  });

  it('a mismatched seed gets no weekly credit (the run itself is still credited)', () => {
    const c = weeklyChallenge(0, gameData, M36);
    const r = playWeek(newProfile('p7'), 0, 'win', 100, { seed: c.seed + 1 });
    const p = applyRunToProfile(r.profile, r.state, gameData, M36);
    const rec = p.weekly['0'] as WeeklyRecord;
    expect(rec.finished).toBe(0);
    expect(rec.best).toBeNull();
    expect(p.totals.finished).toBe(1);
    expect(p.history[p.history.length - 1]?.lpFromWeekly).toBe(0);
  });

  it('a run finished after the rollover credits its own week', () => {
    const r = playWeek(newProfile('p8'), 3, 'win', 100);
    // The player opened week 4's card meanwhile (a record for 4 exists too).
    const c4 = weeklyChallenge(4, gameData, M36);
    const opened = beginRun(r.profile, c4.difficulty, false, M36, c4).profile;
    const p = applyRunToProfile(opened, r.state, gameData, M36);
    expect(p.weekly['3']?.finished).toBe(1);
    expect(p.weekly['3']?.bonusPaid).toBe(true);
    expect(p.weekly['4']?.finished).toBe(0);
  });

  it('a non-weekly run leaves the records alone and has weekIndex null', () => {
    const { profile, runId } = beginRun(newProfile('p9'), 'normal');
    const s = createGame({ seed: 5, difficulty: 'normal', runId, profileId: 'p9' });
    const done = endRun(s, { kind: 'victory', path: 'legacy', tick: 10 }, { data: gameData, balance: BALANCE, diff: DIFFICULTY.normal });
    const p = applyRunToProfile(profile, done, gameData, M36);
    expect(p.weekly).toBe(profile.weekly);
    expect(p.history[0]?.weekIndex).toBeNull();
    expect(p.history[0]?.lpFromWeekly).toBe(0);
  });

  it('malformed weekly entries are dropped and the records trimmed to recordsMax (newest kept)', () => {
    const good: WeeklyRecord = { scenarioId: 'web-1995', mutatorIds: ['stagflation'], difficulty: 'hard', attempts: 1, finished: 0, best: null, bonusPaid: false, sprint: null };
    const records: Record<string, unknown> = {};
    for (let w = 0; w < W.recordsMax + 5; w++) records[String(w)] = good;
    records.bad = good;
    records['07'] = good;
    records['200'] = { ...good, attempts: -1 };
    records['201'] = { ...good, best: { score: 'x' } };
    const raw = { ...newProfile('p10'), weekly: records };
    const r = importProfile(JSON.stringify(raw));
    if (r.kind !== 'ok') throw new Error('corrupt');
    const keys = Object.keys(r.profile.weekly).map(Number);
    expect(keys.length).toBe(W.recordsMax);
    expect(Math.min(...keys)).toBe(5);
    expect(Math.max(...keys)).toBe(W.recordsMax + 4);
    expect(r.warnings.join(' ')).toMatch(/weekly/);
    // trimWeeklyRecords keeps the same object when nothing is dropped.
    const small = { '1': good };
    expect(trimWeeklyRecords(small)).toBe(small);
  });
});
