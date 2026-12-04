// progression.md §10.8 (LP accrual), §10.9 (profile actions), §10.10 (profile round-trip and migration), §5 (ironman).
import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { createGame } from '../create';
import { endRun } from '../systems/victory';
import { makeEmployee, withCompany } from '../test-utils';
import type { AchievementDef, GameData, GameState, MetaProfile, Outcome, ScenarioDef } from '../types';
import { garage1978 } from '../../data/scenarios';
import {
  applyRunToProfile,
  beginRun,
  buyNode,
  buyScenario,
  checkIronmanLoad,
  lpBreakdownOf,
  lpFromScoreOf,
  newProfile,
  passiveSlots,
  recordIronmanSave,
  refundRemovedContent,
  sanitizeLoadout,
  setLoadout,
  validateLoadout,
} from './profile';
import { PROFILE_STORAGE_KEY, PROFILE_VERSION, exportProfile, importProfile, resolveStoredProfile } from './profileSave';

const S = BALANCE.victory.score;

function rich(p: MetaProfile, lp = 1000): MetaProfile {
  return { ...p, lp };
}

function ach(id: string, condition: AchievementDef['condition'], over: Partial<AchievementDef> = {}): AchievementDef {
  return { id, name: id, description: '', hidden: false, storyOk: true, lpReward: 3, unlocksScenario: null, scenarios: null, condition, ...over };
}

const pocket: ScenarioDef = { ...garage1978, id: 'pocket-test', unlock: { achievementId: 'first-steps', lpCost: 100 } };
const DATA: GameData = {
  ...gameData,
  scenarios: [garage1978, pocket],
  achievements: [
    // staff ≥ 2: the founder alone would make it pre-satisfied by the start (§4.2); `finished` hires one.
    ach('first-steps', { kind: 'state', cond: { kind: 'stat', stat: 'staff', op: '>=', value: 2 } }, { unlocksScenario: 'pocket-test', lpReward: 2 }),
    ach('winner', { kind: 'outcome', victory: 'any', defeat: null }, { storyOk: false, lpReward: 10 }),
    ach('brutal-win', { kind: 'all', of: [{ kind: 'outcome', victory: 'any', defeat: null }, { kind: 'difficulty', min: 'brutal' }] }, { storyOk: false, lpReward: 15 }),
    ach('one-run', { kind: 'profile', stat: 'finished', value: 1 }, { lpReward: 5 }),
  ],
};

/** A bound run of `p` ended with `outcome`. */
function finished(p: MetaProfile, difficulty: GameState['difficulty'], outcome: Outcome, opts: { scenarioId?: string } = {}): { profile: MetaProfile; state: GameState } {
  const { profile, runId } = beginRun(p, difficulty);
  const created = createGame({ seed: 5, difficulty, runId, profileId: p.id, ...opts }, DATA);
  const s0 = withCompany(created, { staff: [...created.company.staff, makeEmployee({ id: 'hire-1' })] });
  const state = endRun(s0, outcome, { data: DATA, balance: BALANCE, diff: DIFFICULTY[difficulty] });
  return { profile, state };
}

const WIN: Outcome = { kind: 'victory', path: 'legacy', tick: 0 };
const LOSS: Outcome = { kind: 'defeat', reason: 'timeout', tick: 0 };

describe('profile actions (§3.3, §10.9)', () => {
  it('buyNode checks existence, ownership, prereqs, passives and LP; deducts exactly', () => {
    const p = newProfile('p1');
    expect(p.owned).toEqual([BALANCE.meta.defaultTraitId]);
    expect(buyNode(p, 'hacker', gameData).error).toMatch(/LP/);
    expect(buyNode(rich(p), 'nope', gameData).error).not.toBeNull();
    expect(buyNode(rich(p), 'generalist', gameData).error).toMatch(/owned/i);
    expect(buyNode(rich(p), 'visionary', gameData).error).toMatch(/one of/);
    expect(buyNode(rich(p), 'second-slot', gameData).error).toMatch(/passives/);
    const r = buyNode({ ...p, lp: 20 }, 'hacker', gameData);
    expect(r.error).toBeNull();
    expect(r.profile.lp).toBe(0);
    expect(r.profile.owned).toContain('hacker');
    expect(r.profile.spent.hacker).toBe(20);
    expect(buyNode(rich(r.profile), 'visionary', gameData).error).toBeNull();
  });

  it('slots: base + slot nodes; setLoadout rejects too many or unowned passives', () => {
    let p = rich(newProfile('p1'));
    for (const id of ['seed-money', 'old-network']) p = buyNode(p, id, gameData).profile;
    expect(passiveSlots(p, gameData)).toBe(BALANCE.meta.baseSlots);
    expect(setLoadout(p, { traitId: 'generalist', passiveIds: ['seed-money', 'old-network'] }, gameData).error).toMatch(/slot/);
    expect(setLoadout(p, { traitId: 'generalist', passiveIds: ['talent-scout'] }, gameData).error).toMatch(/own/);
    expect(setLoadout(p, { traitId: 'hacker', passiveIds: [] }, gameData).error).toMatch(/own/);
    p = buyNode(p, 'second-slot', gameData).profile;
    expect(passiveSlots(p, gameData)).toBe(BALANCE.meta.baseSlots + 1);
    const ok = setLoadout(p, { traitId: 'generalist', passiveIds: ['seed-money', 'old-network'] }, gameData);
    expect(ok.error).toBeNull();
    expect(ok.profile.loadout.passiveIds).toEqual(['seed-money', 'old-network']);
    expect(validateLoadout(p, { traitId: 'generalist', passiveIds: ['seed-money', 'seed-money'] }, gameData)).toMatch(/twice/);
  });

  it('buyScenario works only when lpCost ≠ null', () => {
    const p = rich(newProfile('p1'));
    expect(buyScenario(p, garage1978.id, DATA).error).not.toBeNull();
    const r = buyScenario(p, 'pocket-test', DATA);
    expect(r.error).toBeNull();
    expect(r.profile.lp).toBe(900);
    expect(r.profile.scenarios).toContain('pocket-test');
    expect(r.profile.spent['scenario:pocket-test']).toBe(100);
    expect(buyScenario(r.profile, 'pocket-test', DATA).error).toMatch(/unlocked/);
  });

  it('beginRun hands out run ids and keeps at most openRunsMax open', () => {
    let p = newProfile('p1');
    const ids: number[] = [];
    for (let i = 0; i < BALANCE.meta.openRunsMax + 3; i++) {
      const r = beginRun(p, i === 0 ? 'brutal' : 'normal');
      ids.push(r.runId);
      p = r.profile;
    }
    expect(ids.slice(0, 3)).toEqual([1, 2, 3]);
    expect(p.openRuns.length).toBe(BALANCE.meta.openRunsMax);
    expect(p.openRuns[0]).toBe(4);
    expect(p.ironman['1']).toBeUndefined(); // dropped with its run
    expect(beginRun(newProfile('x'), 'brutal').profile.ironman['1']).toBe(0);
  });
});

describe('LP accrual (§4.3, §10.8)', () => {
  it('credits score LP × lpMult and new achievements once; a second call is a no-op', () => {
    const p0 = newProfile('me');
    const { profile, state } = finished(p0, 'hard', WIN);
    const score = state.victory.score;
    expect(score).not.toBeNull();
    expect(score?.legacyPoints).toBe(Math.floor(((score?.total ?? 0) * state.meta.lpMult) / S.scorePerLegacyPoint));
    const after = applyRunToProfile(profile, state, DATA);
    const fromScore = score?.legacyPoints ?? 0;
    // first-steps (2, tick, unlocks pocket-test) + winner (10, end) + one-run (5, profile).
    expect(after.lp).toBe(fromScore + 2 + 10 + 5);
    expect(after.lifetimeLp).toBe(after.lp);
    expect(Object.keys(after.achievements).sort()).toEqual(['first-steps', 'one-run', 'winner']);
    expect(after.achievements.winner).toEqual({ runId: 1, tick: 0, difficulty: 'hard' });
    expect(after.scenarios).toContain('pocket-test');
    expect(after.openRuns).toEqual([]);
    expect(after.totals).toMatchObject({ finished: 1, wins: 1, scenarioWins: [garage1978.id] });
    expect(after.totals.byPath.legacy).toBe(1);
    expect(after.history).toHaveLength(1);
    expect(after.history[0]).toMatchObject({ runId: 1, lpFromScore: fromScore, lpFromAchievements: 17, newAchievements: ['first-steps', 'winner', 'one-run'] });
    expect(applyRunToProfile(after, state, DATA)).toBe(after);
    // A second run pays only score LP: the achievements are not new.
    const second = finished(after, 'hard', WIN);
    const after2 = applyRunToProfile(second.profile, second.state, DATA);
    expect(after2.lp - after.lp).toBe(second.state.victory.score?.legacyPoints);
  });

  it('the scenario lpMult scales score LP (the score total is unchanged)', () => {
    const half: ScenarioDef = { ...garage1978, id: 'half', lpMult: 0.5 };
    const d: GameData = { ...DATA, scenarios: [garage1978, half] };
    const a = endRun(createGame({ seed: 5, difficulty: 'hard' }, d), WIN, { data: d, balance: BALANCE, diff: DIFFICULTY.hard });
    const b = endRun(createGame({ seed: 5, difficulty: 'hard', scenarioId: 'half' }, d), WIN, { data: d, balance: BALANCE, diff: DIFFICULTY.hard });
    expect(b.victory.score?.total).toBe(a.victory.score?.total);
    expect(b.victory.score?.legacyPoints).toBe(Math.floor(((a.victory.score?.total ?? 0) * 0.5) / S.scorePerLegacyPoint));
  });

  it('foreign profile, unbound run, running state or a newer profile → unchanged', () => {
    const p0 = newProfile('me');
    const { profile, state } = finished(p0, 'hard', WIN);
    expect(applyRunToProfile(newProfile('other'), state, DATA).lp).toBe(0);
    expect(applyRunToProfile(profile, { ...state, meta: { ...state.meta, runId: null } }, DATA)).toBe(profile);
    expect(applyRunToProfile(profile, { ...state, status: 'running' }, DATA)).toBe(profile);
    expect(applyRunToProfile({ ...profile, version: 99 }, state, DATA).lp).toBe(0);
    const unbound = endRun(createGame({ seed: 1, difficulty: 'hard' }, DATA), WIN, { data: DATA, balance: BALANCE, diff: DIFFICULTY.hard });
    expect(applyRunToProfile(profile, unbound, DATA)).toBe(profile);
  });

  it('Story counts only storyOk achievements at 0.5× score', () => {
    const { profile, state } = finished(newProfile('me'), 'story', WIN);
    const after = applyRunToProfile(profile, state, DATA);
    expect(Object.keys(after.achievements).sort()).toEqual(['first-steps', 'one-run']);
    expect(state.victory.score?.difficultyMult).toBe(DIFFICULTY.story.scoreMult);
  });

  it('a broken ironman earns LP at Hard rate and loses Brutal-gated achievements', () => {
    const { profile, state } = finished(newProfile('me'), 'brutal', WIN);
    const clean = applyRunToProfile(profile, state, DATA);
    expect(clean.achievements['brutal-win']).toBeDefined();
    const broken: GameState = { ...state, meta: { ...state.meta, ironmanBroken: true } };
    const after = applyRunToProfile(profile, broken, DATA);
    expect(after.achievements['brutal-win']).toBeUndefined();
    const sub = state.victory.score?.subtotal ?? 0;
    const hardLp = Math.floor(Math.round(sub * DIFFICULTY.hard.scoreMult) / S.scorePerLegacyPoint);
    expect(after.history[0]?.lpFromScore).toBe(hardLp);
    expect(hardLp).toBeLessThan(state.victory.score?.legacyPoints ?? 0);
  });

  it('lpBreakdownOf gives every step of the LP from the score (intact, broken ironman, scenario lpMult)', () => {
    const { state } = finished(newProfile('me'), 'brutal', WIN);
    const score = state.victory.score;
    if (score === null) throw new Error('no score');
    expect(lpBreakdownOf({ ...state, victory: { ...state.victory, score: null } })).toBeNull();
    expect(lpBreakdownOf(state)).toEqual({
      subtotal: score.subtotal,
      difficultyMult: DIFFICULTY.brutal.scoreMult,
      ironmanBroken: false,
      brokenAs: null,
      total: score.total,
      lpMult: 1,
      scorePerLegacyPoint: S.scorePerLegacyPoint,
      raw: score.total / S.scorePerLegacyPoint,
      lp: score.legacyPoints,
    });
    const broken = lpBreakdownOf({ ...state, meta: { ...state.meta, ironmanBroken: true, lpMult: 0.5 } });
    const hardTotal = Math.round(score.subtotal * DIFFICULTY.hard.scoreMult);
    expect(broken).toMatchObject({ ironmanBroken: true, brokenAs: 'hard', difficultyMult: DIFFICULTY.hard.scoreMult, total: hardTotal, lpMult: 0.5 });
    expect(broken?.lp).toBe(Math.floor((hardTotal * 0.5) / S.scorePerLegacyPoint));
    expect(lpFromScoreOf({ ...state, meta: { ...state.meta, ironmanBroken: true, lpMult: 0.5 } })).toBe(broken?.lp);
  });

  it('a defeat counts as finished, not a win', () => {
    const { profile, state } = finished(newProfile('me'), 'normal', LOSS);
    const after = applyRunToProfile(profile, state, DATA);
    expect(after.totals).toMatchObject({ finished: 1, wins: 0, scenarioWins: [] });
    expect(after.achievements.winner).toBeUndefined();
  });
});

describe('ironman (§5)', () => {
  it('autosaves raise the mark; loading behind it, or a closed run, breaks the ironman', () => {
    const { profile, runId } = beginRun(newProfile('me'), 'brutal');
    const s = createGame({ seed: 2, difficulty: 'brutal', runId, profileId: 'me' }, DATA);
    expect(s.meta.ironman).toBe(true);
    const p1 = recordIronmanSave(profile, { ...s, tick: 52 });
    expect(p1.ironman[String(runId)]).toBe(52);
    expect(recordIronmanSave(p1, { ...s, tick: 13 })).toBe(p1);
    expect(checkIronmanLoad(p1, { ...s, tick: 52 }).meta.ironmanBroken).toBe(false);
    expect(checkIronmanLoad(p1, { ...s, tick: 13 }).meta.ironmanBroken).toBe(true);
    expect(checkIronmanLoad({ ...p1, openRuns: [] }, { ...s, tick: 52 }).meta.ironmanBroken).toBe(true);
    // Not Brutal, or another profile's save: untouched.
    const normal = createGame({ seed: 2, difficulty: 'normal', runId, profileId: 'me' }, DATA);
    expect(checkIronmanLoad(p1, normal)).toBe(normal);
    expect(checkIronmanLoad(newProfile('other'), s)).toBe(s);
  });
});

describe('profile persistence (§2.1, §8, §10.10)', () => {
  it('export → import → export is byte-identical', () => {
    let p = rich(newProfile('me'), 500);
    p = buyNode(p, 'hacker', gameData).profile;
    const { profile, state } = finished(p, 'hard', WIN);
    p = applyRunToProfile(profile, state, DATA);
    const json = exportProfile(p);
    const back = importProfile(json, gameData);
    expect(back.kind).toBe('ok');
    if (back.kind !== 'ok') return;
    expect(back.readOnly).toBe(false);
    expect(exportProfile(back.profile)).toBe(json);
  });

  it('corrupt JSON or schema → a fresh profile plus a backup key; never overwritten', () => {
    const r = resolveStoredProfile('{not json', 'fresh', [`${PROFILE_STORAGE_KEY}.corrupt-1`]);
    expect(r.profile.id).toBe('fresh');
    expect(r.writes[`${PROFILE_STORAGE_KEY}.corrupt-2`]).toBe('{not json');
    expect(r.writes[`${PROFILE_STORAGE_KEY}.corrupt-1`]).toBeUndefined();
    expect(r.warnings.length).toBe(1);
    const bad = JSON.stringify({ ...newProfile('x'), lp: -3 });
    expect(importProfile(bad).kind).toBe('corrupt');
    expect(importProfile(JSON.stringify({ kind: 'other' })).kind).toBe('corrupt');
    expect(resolveStoredProfile(null, 'n', []).writes[PROFILE_STORAGE_KEY]).toBe(exportProfile(newProfile('n')));
  });

  it('a hand-edited import with malformed nested parts is repaired to defaults, with a warning', () => {
    const { profile, state } = finished(newProfile('me'), 'hard', WIN);
    const good = applyRunToProfile(profile, state, DATA);
    const raw = JSON.parse(exportProfile(good)) as Record<string, unknown>;
    const goodHistory = good.history[0];
    raw.achievements = { winner: good.achievements.winner, broken: { runId: 'one', tick: 3, difficulty: 'hard' }, odd: 5, cheat: { runId: 1, tick: 0, difficulty: 'godmode' } };
    raw.history = [goodHistory, { runId: 2 }, 'junk', { ...goodHistory, outcome: { kind: 'victory', path: 'conquest', tick: 9 } }];
    raw.openRuns = [3, 'x', -1, 3, 2.5, 4];
    raw.totals = { finished: 'lots', wins: 1, byPath: { marketCap: -2, dominance: 0, legacy: 1 }, scenarioWins: [1, 2], bestScore: 12.5 };
    raw.loadout = { traitId: 7, passiveIds: null };
    raw.scenarios = 'garage-1978';
    raw.ironman = { 3: 100, 4: 'late' };
    raw.spent = { hacker: 20, evil: -5 };
    const r = importProfile(JSON.stringify(raw), gameData);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    const p = r.profile;
    expect(Object.keys(p.achievements)).toEqual(['winner']);
    expect(p.history).toEqual([goodHistory]);
    expect(p.openRuns).toEqual([3, 4]);
    expect(p.totals).toEqual({ finished: 0, wins: 1, byPath: { marketCap: 0, dominance: 0, legacy: 1, moonshot: 0 }, scenarioWins: [], bestScore: 12.5 });
    expect(p.loadout).toEqual({ traitId: 'generalist', passiveIds: [] });
    expect(p.scenarios).toEqual([BALANCE.meta.defaultScenarioId]);
    expect(p.ironman).toEqual({ 3: 100 });
    expect(p.spent).toEqual({ hacker: 20 });
    expect(p.lp).toBe(good.lp);
    expect(r.warnings.join(' ')).toMatch(/Repaired malformed profile data.*achievements.*history.*openRuns/);
    // The repaired profile round-trips byte-identically and repairs nothing more.
    const again = importProfile(exportProfile(p), gameData);
    expect(again.kind === 'ok' && exportProfile(again.profile)).toBe(exportProfile(p));
    expect(again.kind === 'ok' && again.warnings).toEqual([]);
    // Stored: the repaired profile is written back.
    const stored = resolveStoredProfile(JSON.stringify(raw), 'fresh', [], gameData);
    expect(stored.writes[PROFILE_STORAGE_KEY]).toBe(exportProfile(p));
  });

  it('a newer version opens read-only (no writes)', () => {
    const json = JSON.stringify({ ...newProfile('me'), version: 99, futureField: 1 });
    const r = resolveStoredProfile(json, 'fresh', [], gameData);
    expect(r.readOnly).toBe(true);
    expect(r.profile.id).toBe('me');
    expect(r.writes).toEqual({});
    expect(r.warnings[0]).toMatch(/newer/);
  });

  it('missing fields get defaults; removed content is refunded once and the loadout falls back', () => {
    const p: MetaProfile = {
      ...newProfile('me'),
      lp: 5,
      owned: ['generalist', 'gone-trait', 'hacker'],
      spent: { 'gone-trait': 30, hacker: 20, 'scenario:gone': 40 },
      loadout: { traitId: 'gone-trait', passiveIds: ['gone-passive'] },
    };
    const raw = JSON.parse(exportProfile(p)) as Record<string, unknown>;
    const r = importProfile(JSON.stringify(raw), gameData);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    expect(r.profile.lp).toBe(5 + 30 + 40);
    expect(r.profile.spent).toEqual({ hacker: 20 });
    expect(r.profile.owned).toContain('gone-trait'); // kept, ignored
    expect(r.profile.loadout).toEqual({ traitId: 'generalist', passiveIds: [] });
    // Once: loading the refunded profile again pays nothing more.
    expect(refundRemovedContent(r.profile, gameData)).toBe(r.profile);
    expect(sanitizeLoadout(r.profile, gameData)).toEqual(r.profile.loadout);
  });

  it('a v1 profile with the removed cosmetic and planner nodes migrates and gets their LP back once', () => {
    const v1 = {
      ...newProfile('me'),
      version: 1,
      lp: 7,
      lifetimeLp: 100,
      owned: ['generalist', 'hacker', 'planner', 'era-palettes', 'portraits'],
      spent: { hacker: 20, planner: 15, 'era-palettes': 25, portraits: 10 },
      cosmetics: { selected: { palette: 'era-palettes', portrait: 'portraits' } },
    };
    const r = importProfile(JSON.stringify(v1), gameData);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    expect(r.profile.version).toBe(PROFILE_VERSION);
    expect(r.profile.lp).toBe(7 + 15 + 25 + 10);
    expect(r.profile.lifetimeLp).toBe(100);
    expect(r.profile.spent).toEqual({ hacker: 20 });
    expect('cosmetics' in r.profile).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/Refunded 50 LP/);
    // Once: the stored result loads again with no further refund.
    const again = importProfile(exportProfile(r.profile), gameData);
    expect(again.kind === 'ok' && again.profile.lp).toBe(57);
    expect(again.kind === 'ok' && again.warnings).toEqual([]);
  });
});
