// docs/specs/hooks-m37.md §4, §9 cases 9–10: personal bests (profile v4), their migration and repair, nextPerk.
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { createGame } from '../create';
import { endRun } from '../systems/victory';
import type { Difficulty, GameState, MetaProfile, Outcome } from '../types';
import { bestDeltas, bestKey, bestsFor, deltaText, nextPerk, nextPerkText } from './bests';
import { applyRunToProfile, beginRun, newProfile } from './profile';
import { PROFILE_VERSION, exportProfile, importProfile } from './profileSave';
import { weeklyChallenge } from './weekly';

/** A bound run started from `p`, ended with `kind` `weeks` after its start, with a set peak valuation. */
function playRun(
  p: MetaProfile,
  kind: 'win' | 'bankrupt',
  weeks: number,
  opts: { difficulty?: Difficulty; scenarioId?: string; peak?: number; broken?: boolean } = {},
): { profile: MetaProfile; state: GameState; runId: number } {
  const difficulty = opts.difficulty ?? 'normal';
  const { profile, runId } = beginRun(p, difficulty, false, BALANCE);
  const created = createGame({ seed: 41, difficulty, runId, profileId: p.id, ...(opts.scenarioId ? { scenarioId: opts.scenarioId } : {}) });
  const tick = created.tick + weeks;
  const outcome: Outcome = kind === 'win' ? { kind: 'victory', path: 'legacy', tick } : { kind: 'defeat', reason: 'bankruptcy', tick };
  const withPeak: GameState = {
    ...created,
    tick,
    meta: { ...created.meta, ironmanBroken: opts.broken ?? false },
    victory: { ...created.victory, stats: { ...created.victory.stats, peakValuation: opts.peak ?? 1e6 } },
  };
  const state = endRun(withPeak, outcome, { data: gameData, balance: BALANCE, diff: DIFFICULTY[difficulty] });
  return { profile, state, runId };
}

const credit = (r: { profile: MetaProfile; state: GameState }): MetaProfile => applyRunToProfile(r.profile, r.state, gameData);
const totalOf = (s: GameState): number => s.victory.score?.total ?? NaN;

describe('profile v4 bests (§4.1, §4.2)', () => {
  it('a fresh profile (v6 since M39 G) has no bests', () => {
    expect(PROFILE_VERSION).toBe(6);
    const p = newProfile('p');
    expect(p.version).toBe(6);
    expect(p.bests).toEqual({});
  });

  it('a credit writes bestBefore (empty for a first run), then improves each field on its own', () => {
    let p = newProfile('p');
    const r1 = playRun(p, 'win', 900, { peak: 5e9 });
    p = credit(r1);
    const key = bestKey('normal', 'garage-1978');
    expect(p.history.at(-1)?.bestBefore).toEqual({ score: null, winWeeks: null, peakValue: null });
    expect(p.bests[key]).toEqual({
      score: { value: totalOf(r1.state), runId: r1.runId },
      fastestWin: { weeks: 900, runId: r1.runId, path: 'legacy' },
      peakValue: { value: 5e9, runId: r1.runId },
    });
    // A slower win with a higher peak: the score may or may not improve, the win time does not, the peak does.
    const r2 = playRun(p, 'win', 1200, { peak: 9e9 });
    p = credit(r2);
    expect(p.history.at(-1)?.bestBefore).toEqual({ score: totalOf(r1.state), winWeeks: 900, peakValue: 5e9 });
    const b = bestsFor(p, 'normal', 'garage-1978');
    expect(b?.fastestWin).toEqual({ weeks: 900, runId: r1.runId, path: 'legacy' });
    expect(b?.peakValue).toEqual({ value: 9e9, runId: r2.runId });
    expect(b?.score?.value).toBe(Math.max(totalOf(r1.state), totalOf(r2.state)));
    // A loss never sets a win time, and a lower score keeps the record.
    const r3 = playRun(p, 'bankrupt', 100, { peak: 1 });
    p = credit(r3);
    expect(totalOf(r3.state)).toBeLessThan(b?.score?.value ?? 0);
    expect(bestsFor(p, 'normal', 'garage-1978')).toEqual(b);
    // A faster win improves the win time.
    p = credit(playRun(p, 'win', 600));
    expect(bestsFor(p, 'normal', 'garage-1978')?.fastestWin?.weeks).toBe(600);
  });

  it('records are per difficulty and scenario', () => {
    let p = newProfile('p');
    p = credit(playRun(p, 'win', 900, { difficulty: 'story' }));
    p = credit(playRun(p, 'bankrupt', 300, { scenarioId: 'web-1995' }));
    expect(Object.keys(p.bests).sort()).toEqual(['normal:web-1995', 'story:garage-1978']);
    expect(bestsFor(p, 'normal', 'garage-1978')).toBeNull();
    expect(bestsFor(p, 'normal', 'web-1995')?.fastestWin).toBeNull();
  });

  it('a weekly run and a broken-ironman run leave bests unchanged (bestBefore null)', () => {
    let p = credit(playRun(newProfile('p'), 'win', 900));
    const before = p.bests;
    const broken = playRun(p, 'win', 100, { peak: 1e15, broken: true });
    p = credit(broken);
    expect(p.bests).toBe(before);
    expect(p.history.at(-1)?.bestBefore).toBeNull();

    const c = weeklyChallenge(3);
    const begun = beginRun(p, c.difficulty, false, BALANCE, c);
    const created = createGame({ seed: c.seed, difficulty: c.difficulty, weekly: 3, runId: begun.runId, profileId: p.id });
    const tick = created.tick + 50;
    const s = endRun({ ...created, tick }, { kind: 'victory', path: 'legacy', tick }, { data: gameData, balance: BALANCE, diff: DIFFICULTY[c.difficulty] });
    const after = applyRunToProfile(begun.profile, s, gameData);
    expect(after.history.at(-1)?.runId).toBe(begun.runId);
    expect(after.bests).toBe(before);
    expect(after.history.at(-1)?.bestBefore).toBeNull();
  });
});

describe('v3 → v4 migration and repair (§4.2)', () => {
  // Runs of 500 weeks from their scenario's start (M39 A: v5 drops bests of runs under meta.bestMinWeeks).
  const startOf = (id: string): number => gameData.scenarios.find((x) => x.id === id)?.startTick ?? 0;
  const entry = (runId: number, difficulty: Difficulty, scenarioId: string, score: number, weekIndex: number | null) => ({
    runId,
    scenarioId,
    difficulty,
    traitId: 'generalist',
    outcome: { kind: 'defeat', reason: 'bankruptcy', tick: startOf(scenarioId) + 500 },
    score,
    lpFromScore: 0,
    lpFromAchievements: 0,
    newAchievements: [],
    weekIndex,
    lpFromWeekly: 0,
  });

  it('seeds only the best score per bucket from non-weekly history; every entry gets bestBefore null; round trip is stable', () => {
    const fresh = newProfile('p3') as unknown as Record<string, unknown>;
    const v3: Record<string, unknown> = {
      ...fresh,
      version: 3,
      history: [entry(1, 'hard', 'garage-1978', 900, null), entry(2, 'hard', 'garage-1978', 1500, null), entry(3, 'hard', 'garage-1978', 99999, 7), entry(4, 'story', 'web-1995', 40, null)],
    };
    delete v3.bests;
    const r = importProfile(JSON.stringify(v3));
    if (r.kind !== 'ok') throw new Error('corrupt');
    expect(r.warnings).toEqual([]);
    expect(r.profile.version).toBe(PROFILE_VERSION);
    expect(r.profile.bests).toEqual({
      'hard:garage-1978': { score: { value: 1500, runId: 2 }, fastestWin: null, peakValue: null },
      'story:web-1995': { score: { value: 40, runId: 4 }, fastestWin: null, peakValue: null },
    });
    expect(r.profile.history.map((h) => h.bestBefore)).toEqual([null, null, null, null]);
    const json = exportProfile(r.profile);
    const again = importProfile(json);
    if (again.kind !== 'ok') throw new Error('corrupt');
    expect(exportProfile(again.profile)).toBe(json);
  });

  it('drops malformed bests entries (bad key, unknown difficulty, non-finite value) with a warning', () => {
    const good = { score: { value: 10, runId: 1 }, fastestWin: { weeks: 300, runId: 1, path: 'legacy' }, peakValue: null };
    const p = {
      ...newProfile('p4'),
      bests: {
        'hard:garage-1978': good,
        nocolon: good,
        'impossible:garage-1978': good,
        'normal:web-1995': { score: { value: 'NaN', runId: 1 }, fastestWin: null, peakValue: null },
        'story:garage-1978': { ...good, fastestWin: { weeks: 3, runId: 1, path: 'teleport' } },
      },
    };
    const r = importProfile(JSON.stringify(p));
    if (r.kind !== 'ok') throw new Error('corrupt');
    expect(Object.keys(r.profile.bests)).toEqual(['hard:garage-1978']);
    expect(r.warnings.join(' ')).toContain('bests');
  });

  it('a history entry with a malformed bestBefore is dropped', () => {
    const p = { ...newProfile('p5'), history: [{ ...entry(1, 'hard', 'garage-1978', 5, null), bestBefore: { score: 'x', winWeeks: null, peakValue: null } }] };
    const r = importProfile(JSON.stringify(p));
    if (r.kind !== 'ok') throw new Error('corrupt');
    expect(r.profile.history).toEqual([]);
  });
});

describe('bestDeltas (§4.3)', () => {
  it('beat by, short of, and first run', () => {
    let p = newProfile('p');
    const r1 = playRun(p, 'win', 900, { peak: 5e9 });
    p = credit(r1);
    const first = bestDeltas(p.history.at(-1)!, r1.state);
    expect(first?.score).toEqual({ now: totalOf(r1.state), best: null, delta: null });
    expect(deltaText(first!.score, String)).toBeNull();

    const r2 = playRun(p, 'bankrupt', 200, { peak: 9e9 });
    p = credit(r2);
    const d = bestDeltas(p.history.at(-1)!, r2.state)!;
    expect(d.score.delta).toBe(totalOf(r2.state) - totalOf(r1.state));
    expect(d.score.delta).toBeLessThan(0);
    expect(deltaText(d.score, String)).toBe(`${String(-d.score.delta!)} short of your best`);
    expect(d.winWeeks).toEqual({ now: null, best: 900, delta: null });
    expect(d.peakValue).toEqual({ now: 9e9, best: 5e9, delta: 4e9 });
    expect(deltaText(d.peakValue, (n) => `$${String(n / 1e9)}B`)).toBe('Beat your best by $4B');

    const r3 = playRun(p, 'win', 700);
    p = credit(r3);
    expect(bestDeltas(p.history.at(-1)!, r3.state)?.winWeeks).toEqual({ now: 700, best: 900, delta: 200 });
    expect(bestDeltas({ bestBefore: null }, r3.state)).toBeNull();
  });
});

describe('nextPerk (§4.3, §9.10)', () => {
  const ids = gameData.founderTree.map((n) => n.id);

  it('a fresh profile with 10 LP: Seed Money, need 5', () => {
    const p = { ...newProfile('p'), lp: 10 };
    const n = nextPerk(p, gameData);
    expect(n).toEqual({ nodeId: 'seed-money', name: 'Seed Money', cost: 15, need: 5 });
    expect(nextPerkText(n!)).toBe('5 LP to Seed Money');
    expect(nextPerkText({ ...n!, need: 0 })).toBe('Seed Money is ready (15 LP)');
  });

  it('owning Talent Scout makes Clean Code and Loyal Crew eligible (cheapest first, then content order); all owned → null', () => {
    const locked = ['talent-scout', 'clean-code', 'loyal-crew'];
    let p: MetaProfile = { ...newProfile('p'), lp: 0, owned: ids.filter((id) => !locked.includes(id)) };
    expect(nextPerk(p, gameData)?.nodeId).toBe('talent-scout');
    p = { ...p, owned: [...p.owned, 'talent-scout'] };
    const order = gameData.founderTree.filter((n) => n.id === 'clean-code' || n.id === 'loyal-crew').map((n) => n.id);
    expect(nextPerk(p, gameData)?.nodeId).toBe(order[0]);
    p = { ...p, owned: [...p.owned, order[0] as string] };
    expect(nextPerk(p, gameData)?.nodeId).toBe(order[1]);
    p = { ...p, owned: ids };
    expect(nextPerk(p, gameData)).toBeNull();
  });

  it('is pure: the profile is unchanged', () => {
    const p = { ...newProfile('p'), lp: 10 };
    const json = JSON.stringify(p);
    nextPerk(p, gameData);
    expect(JSON.stringify(p)).toBe(json);
  });
});
