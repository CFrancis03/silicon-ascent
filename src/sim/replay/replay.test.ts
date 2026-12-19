import { describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { gameData } from '../../data';
import { applyAction, ACTION_TYPES } from '../actions';
import { makeContext } from '../context';
import { createGame } from '../create';
import type { NewGameOptions } from '../create';
import { SAVE_VERSION, deserialize, migrate, serialize } from '../save';
import { step } from '../tick';
import type { Action, Balance, GameState, ReplayLog, TickContext } from '../types';
import { ACTION_CODE_ORDER, writeRawEntries } from './codec';
import { canonicalJson, fnv1a64hex, rulesHash } from './rules';
import { claimMatches, replayRun, scoreClaimOf } from './replayRun';

const OPTS: NewGameOptions = { seed: 4242, difficulty: 'normal' };
/** A leaderboard player id (22 base64url characters); ranked runs must carry one. */
const PID = 'AAAAAAAAAAAAAAAAAAAAAA';

/** A small deterministic script: the actions it wants at this state (some of them invalid on purpose). */
function scripted(s: GameState): Action[] {
  const out: Action[] = [];
  const t = s.tick;
  if (t === 0) out.push({ type: 'setCompanyName', name: 'Replay Labs' }, { type: 'noop' });
  // At most three hires: the scripted company has no revenue and must stay solvent for the whole test run.
  if (t % 5 === 1 && s.company.staff.length < 4) {
    const c = s.company.candidates[0];
    if (c) out.push({ type: 'hire', candidateId: c.id, salary: Math.ceil(c.askSalary * 1.1) });
  }
  if (t % 13 === 3) {
    for (const e of s.company.staff) if (!e.isFounder) out.push({ type: 'setSalary', employeeId: e.id, salary: Math.ceil(e.salary * 1.07) });
  }
  if (t === 7) out.push({ type: 'setCrunch', employeeIds: null, on: true }, { type: 'fire', employeeId: 'emp-does-not-exist' });
  if (t === 9) out.push({ type: 'setCrunch', employeeIds: null, on: false });
  if (s.events.pending !== null) out.push({ type: 'resolveEvent', choiceIndex: 0 });
  return out;
}

interface Played {
  state: GameState;
  accepted: [number, Action][];
  rejected: number;
}

function play(opts: NewGameOptions, ticks: number, script: (s: GameState) => Action[] = scripted): Played {
  let state = createGame(opts);
  const ctx = makeContext(state);
  const accepted: [number, Action][] = [];
  let rejected = 0;
  while (state.status === 'running' && state.tick < ticks) {
    for (const a of script(state)) {
      const r = applyAction(state, a, ctx);
      if (r.error === null) {
        if (a.type !== 'noop') accepted.push([state.tick, a]);
        state = r.state;
      } else rejected += 1;
    }
    state = step(state, [], ctx);
  }
  return { state, accepted, rejected };
}

/** Plays a plain [tick, action] list through the live path (applyAction + step): the canonical recording of it. */
function drive(opts: NewGameOptions, entries: readonly (readonly [number, Action])[], endTick: number, ctxOver?: TickContext): { state: GameState; errors: number } {
  let state = createGame(opts);
  const ctx = ctxOver ?? makeContext(state);
  let errors = 0;
  for (const [t, a] of entries) {
    while (state.tick < t && state.status === 'running') state = step(state, [], ctx);
    const r = applyAction(state, a, ctx);
    if (r.error === null) state = r.state;
    else errors += 1;
  }
  while (state.tick < endTick && state.status === 'running') state = step(state, [], ctx);
  return { state, errors };
}

/** Comparable state: the profile binding is not part of a replay. */
function fingerprint(s: GameState): string {
  return fnv1a64hex(serialize({ ...s, meta: { ...s.meta, runId: null, profileId: null } }));
}

/** The game itself, without the RNG state and the log (which differ trivially between players). */
function gameOf(s: GameState): unknown {
  const { rng: _rng, replay: _replay, ...rest } = s;
  return JSON.parse(JSON.stringify(rest));
}

function logOf(s: GameState): ReplayLog {
  if (s.replay === null) throw new Error('no replay log');
  return s.replay;
}

describe('replay log recording', () => {
  it('createGame starts an empty log with the run options, version and rules hash', () => {
    const s = createGame({ ...OPTS, runId: 7, profileId: 'p1', founderName: 'Ada' });
    expect(s.replay).toEqual({
      version: BALANCE.replay.logVersion,
      gameVersion: expect.any(String) as string,
      rulesHash: rulesHash(),
      opts: { seed: 4242, difficulty: 'normal', founderName: 'Ada' },
      count: 0,
      cursor: { tick: 0, type: -1, emp: 0, sal: 0 },
      actions: '',
    });
    expect(rulesHash()).toMatch(/^[0-9a-f]{16}$/);
  });

  it('records every successful action except noop, and nothing for failed ones', () => {
    const { state, accepted, rejected } = play(OPTS, 60);
    expect(rejected).toBeGreaterThan(0);
    expect(logOf(state).count).toBe(accepted.length);
    const decoded: [number, Action][] = [];
    const r = replayRun(logOf(state).opts, logOf(state), gameData, { endTick: state.tick, onAction: (t, a) => decoded.push([t, a]) });
    expect(r.ok).toBe(true);
    expect(decoded.map(([t, a]) => [t, canonicalJson(a)])).toEqual(accepted.map(([t, a]) => [t, canonicalJson(a)]));
  });

  it('a failed action leaves the log untouched; step() records the actions it applies too', () => {
    const s0 = createGame(OPTS);
    const ctx = makeContext(s0);
    const bad = applyAction(s0, { type: 'fire', employeeId: 'nobody' }, ctx);
    expect(bad.error).not.toBeNull();
    expect(bad.state.replay).toBe(s0.replay);
    const c = s0.company.candidates[0];
    if (!c) throw new Error('no candidate');
    const hire: Action = { type: 'hire', candidateId: c.id, salary: c.askSalary * 2 };
    const viaApply = step(applyAction(s0, hire, ctx).state, [], ctx);
    const viaStep = step(s0, [hire], ctx);
    expect(viaStep.replay).toEqual(viaApply.replay);
    expect(serialize(viaStep)).toBe(serialize(viaApply));
    expect(viaStep.replay?.count).toBe(1);
  });

  it('the type code order lists every action type exactly once', () => {
    expect([...ACTION_CODE_ORDER].sort()).toEqual([...ACTION_TYPES].sort());
    expect(new Set(ACTION_CODE_ORDER).size).toBe(ACTION_CODE_ORDER.length);
  });

  it('round-trips odd actions losslessly (raw fallback): extra keys, fractions, unknown ids, explicit nulls', () => {
    const s0 = createGame(OPTS);
    const ctx = makeContext(s0);
    const c = s0.company.candidates[0];
    if (!c) throw new Error('no candidate');
    const odd: Action[] = [
      { type: 'hire', candidateId: c.id, salary: c.askSalary + 0.5, assignment: null, extra: 'x' } as unknown as Action,
      { type: 'setDebtPaydown', frac: 0.25 },
      { type: 'setCompanyName', name: 'Ünïcode "quoted" \\ name' },
    ];
    let s = s0;
    for (const a of odd) {
      const r = applyAction(s, a, ctx);
      expect(r.error).toBeNull();
      s = r.state;
    }
    s = step(s, [], ctx);
    const decoded: Action[] = [];
    const r = replayRun(logOf(s).opts, logOf(s), gameData, { endTick: s.tick, onAction: (_t, a) => decoded.push(a) });
    expect(r.ok).toBe(true);
    expect(decoded.map((a) => canonicalJson(a))).toEqual(odd.map((a) => canonicalJson(JSON.parse(JSON.stringify(a)))));
    if (r.ok) expect(fingerprint(r.state)).toBe(fingerprint(s));
  });

  it('round-trips retire (M28 C12) through replayRun: the replay ends retired with the same score', () => {
    // Test rules: Retire from era 1, and every victory path out of reach (holds and the moonshot cost far past the end).
    const balance = structuredClone<Balance>(BALANCE);
    balance.victory.retire.minEra = 1;
    balance.victory.dominance.holdWeeks = 1e6;
    balance.victory.legacy.holdWeeks = 1e6;
    balance.victory.marketCap.threshold = 1e30;
    balance.victory.moonshot.costMult = 1e12;
    const opts: NewGameOptions = { seed: 91, difficulty: 'hard' };
    let s = createGame(opts, gameData, balance);
    const ctx = makeContext(s, gameData, balance);
    while (s.tick < 6) s = step(s, s.events.pending ? [{ type: 'resolveEvent', choiceIndex: 0 }] : [], ctx);
    const r0 = applyAction(s, { type: 'retire' }, ctx);
    expect(r0.error).toBeNull();
    s = r0.state;
    expect(s.outcome).toMatchObject({ kind: 'defeat', reason: 'retired' });
    const decoded: Action[] = [];
    const r = replayRun(opts, logOf(s), gameData, { balance, onAction: (_t, a) => decoded.push(a) });
    expect(r.ok).toBe(true);
    expect(decoded.at(-1)).toEqual({ type: 'retire' });
    if (!r.ok) return;
    expect(r.state.outcome).toEqual(s.outcome);
    expect(r.state.victory.score?.total).toBe(s.victory.score?.total);
    expect(scoreClaimOf(r.state)?.outcome).toBe('defeat:retired');
  });

  it('round-trips the M27 race actions (buyStake, sellStake, claimMilestone) through replayRun', () => {
    // Test rules: the 1986 start with cash to spare and Acquisitions from the start, and a Dominance target of 0 so the
    // era-2 milestone is met after its hold.
    const data = {
      ...gameData,
      techTree: gameData.techTree.map((n) => (n.starting ? { ...n, effects: [...n.effects, { kind: 'unlockFeature' as const, feature: 'acquisitions' as const }] } : n)),
      scenarios: gameData.scenarios.map((x) => (x.id === 'beige-box-1986' ? { ...x, cash: 1e10 } : x)),
    };
    const balance = structuredClone<Balance>(BALANCE);
    balance.victory.milestones.targets.dominance = [0, 0, 0];
    const opts: NewGameOptions = { seed: 77, difficulty: 'normal', scenarioId: 'beige-box-1986' };
    let s = createGame(opts, data, balance);
    const ctx = makeContext(s, data, balance);
    const target = s.rivals.find((r) => r.status === 'active' && balance.rivals.arch[r.archetype].stakeable);
    if (!target) throw new Error('no stakeable rival');
    const want: Action[] = [];
    const tryAct = (a: Action): void => {
      const r = applyAction(s, a, ctx);
      if (r.error === null) {
        want.push(a);
        s = r.state;
      }
    };
    let claimed = false;
    const end = s.tick + 40;
    while (s.status === 'running' && s.tick < end) {
      const r = s.rivals.find((x) => x.id === target.id);
      if (r && r.valuation > 0 && s.finance.stakes.length === 0 && !want.some((a) => a.type === 'sellStake')) tryAct({ type: 'buyStake', rivalId: target.id, frac: 0.1 });
      else if (s.finance.stakes.length > 0 && !want.some((a) => a.type === 'sellStake')) {
        tryAct({ type: 'sellStake', rivalId: target.id });
        tryAct({ type: 'buyStake', rivalId: target.id, frac: 0.15 });
      }
      if (!claimed && s.victory.milestones.status.dominance[0] === 'met') {
        tryAct({ type: 'claimMilestone', path: 'dominance', era: 2 });
        claimed = true;
      }
      s = step(s, [], ctx);
    }
    expect(want.map((a) => a.type)).toEqual(['buyStake', 'sellStake', 'buyStake', 'claimMilestone']);
    const decoded: Action[] = [];
    const r = replayRun(opts, logOf(s), data, { balance, endTick: s.tick, onAction: (_t, a) => decoded.push(a) });
    expect(r.ok).toBe(true);
    expect(decoded.map((a) => canonicalJson(a))).toEqual(want.map((a) => canonicalJson(a)));
    if (r.ok) expect(fingerprint(r.state)).toBe(fingerprint(s));
  });

  it('is kept in saves, and loading an earlier save restores the log of that moment', () => {
    const early = play(OPTS, 12).state;
    const late = play(OPTS, 60).state;
    const savedEarly = serialize(early);
    expect(logOf(late).count).toBeGreaterThan(logOf(early).count);
    const loaded = deserialize(savedEarly);
    expect(loaded.replay).toEqual(early.replay);
    // Play on from the loaded save: the log continues from the save, not from the abandoned later timeline.
    const ctx = makeContext(loaded);
    const renamed = applyAction(loaded, { type: 'setCompanyName', name: 'Second timeline' }, ctx);
    expect(renamed.error).toBeNull();
    const next = step(renamed.state, [], ctx);
    expect(logOf(next).count).toBe(logOf(early).count + 1);
    const r = replayRun(logOf(next).opts, logOf(next), gameData, { endTick: next.tick });
    expect(r.ok).toBe(true);
    if (r.ok) expect(fingerprint(r.state)).toBe(fingerprint(next));
  });

  it('save v3 migrates (through v4) with replay = null and meta.ranked = false', () => {
    const s = play(OPTS, 10).state;
    const v3 = JSON.parse(serialize(s)) as Record<string, unknown>;
    delete v3.replay;
    delete (v3.meta as Record<string, unknown>).ranked;
    delete (v3.meta as Record<string, unknown>).weekly;
    v3.version = 3;
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(4);
    const migrated = migrate(v3);
    expect(migrated.replay).toBeNull();
    expect((migrated.meta as Record<string, unknown>).ranked).toBe(false);
    const loaded = deserialize(JSON.stringify(v3));
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.replay).toBeNull();
    expect(loaded.meta.ranked).toBe(false);
    // An unverifiable run keeps playing and records nothing.
    const ctx = makeContext(loaded);
    const after = step(applyAction(loaded, { type: 'setCompanyName', name: 'Still fine' }, ctx).state, [], ctx);
    expect(after.replay).toBeNull();
    expect(after.company.name).toBe('Still fine');
  });

  it('rejects a save whose log belongs to another run or runs ahead of its tick', () => {
    const s = play(OPTS, 20).state;
    const otherSeed = JSON.parse(serialize(s)) as { replay: { opts: { seed: number }; cursor: { tick: number } } };
    otherSeed.replay.opts.seed = 1;
    expect(() => deserialize(JSON.stringify(otherSeed))).toThrow(/replay/);
    const ahead = JSON.parse(serialize(s)) as { replay: { cursor: { tick: number } }; tick: number };
    ahead.replay.cursor.tick = ahead.tick + 5;
    expect(() => deserialize(JSON.stringify(ahead))).toThrow(/replay/);
  });

  it('stops recording (replay = null) past BALANCE.replay.maxActions', () => {
    const balance = { ...BALANCE, replay: { ...BALANCE.replay, maxActions: 3 } };
    const s0 = createGame(OPTS, gameData, balance);
    const ctx = makeContext(s0, gameData, balance);
    let s = s0;
    for (let i = 0; i < 3; i++) s = applyAction(s, { type: 'setCompanyName', name: `Name ${i}` }, ctx).state;
    expect(s.replay?.count).toBe(3);
    s = applyAction(s, { type: 'setCompanyName', name: 'One too many' }, ctx).state;
    expect(s.replay).toBeNull();
    expect(s.company.name).toBe('One too many');
  });
});

describe('ranked runs', () => {
  it('turn Ironman on at every ranked difficulty and record ranked in the opts', () => {
    for (const difficulty of ['normal', 'hard', 'brutal'] as const) {
      const s = createGame({ seed: 99, difficulty, ranked: true, playerId: PID });
      expect(s.meta.ranked).toBe(true);
      expect(s.meta.ironman).toBe(true);
      expect(s.meta.bonuses.impact.total).toBe(0);
      expect(s.replay?.opts).toEqual({ seed: 99, difficulty, ranked: true, playerId: PID });
    }
    const unranked = createGame({ seed: 99, difficulty: 'hard' });
    expect(unranked.meta.ranked).toBe(false);
    expect(unranked.meta.ironman).toBe(false);
  });

  it('reject Story, other starts, founder bonuses, out-of-range seeds and long names', () => {
    const base = { seed: 99, difficulty: 'hard', ranked: true, playerId: PID } as const;
    expect(() => createGame({ ...base, difficulty: 'story' })).toThrow(/^Ranked: /);
    const otherScenario = gameData.scenarios.find((x) => x.id !== BALANCE.meta.defaultScenarioId);
    if (otherScenario) expect(() => createGame({ ...base, scenarioId: otherScenario.id })).toThrow(/^Ranked: /);
    const trait = gameData.founderTree.find((n) => n.kind === 'trait' && n.id !== BALANCE.meta.defaultTraitId);
    if (trait) expect(() => createGame({ ...base, loadout: { traitId: trait.id, passiveIds: [] } })).toThrow(/^Ranked: /);
    const passive = gameData.founderTree.find((n) => n.kind === 'passive');
    if (passive) {
      expect(() => createGame({ ...base, loadout: { traitId: BALANCE.meta.defaultTraitId, passiveIds: [passive.id] } })).toThrow(/^Ranked: /);
    }
    expect(() => createGame({ ...base, seed: 0 })).toThrow(/^Ranked: /);
    expect(() => createGame({ ...base, seed: BALANCE.replay.rankedSeedMax + 1 })).toThrow(/^Ranked: /);
    expect(() => createGame({ ...base, founderName: 'x'.repeat(BALANCE.replay.maxFounderNameLength + 1) })).toThrow(/^Ranked: /);
    // Ranked runs are bound to a well-formed player id.
    expect(() => createGame({ seed: 99, difficulty: 'hard', ranked: true })).toThrow(/^Ranked: .*player id/);
    expect(() => createGame({ ...base, playerId: 'short' })).toThrow(/^Ranked: .*player id/);
    expect(() => createGame({ ...base, playerId: `${PID.slice(0, 21)}!` })).toThrow(/^Ranked: .*player id/);
    // Explicit defaults are fine.
    expect(() =>
      createGame({ ...base, scenarioId: BALANCE.meta.defaultScenarioId, loadout: { traitId: BALANCE.meta.defaultTraitId, passiveIds: [] }, founderRole: 'researcher' }),
    ).not.toThrow();
  });

  it('a ranked run replays, and a log claiming ranked with bonuses is ineligible', () => {
    const { state } = play({ seed: 77, difficulty: 'hard', ranked: true, playerId: PID }, 40);
    const r = replayRun(logOf(state).opts, logOf(state), gameData, { endTick: state.tick });
    expect(r.ok).toBe(true);
    // The player id is part of the opts: a log re-bound to another player is a different (unmatching) log.
    const other = { ...logOf(state).opts, playerId: 'BBBBBBBBBBBBBBBBBBBBBB' };
    expect(code(replayRun(other, logOf(state), gameData, { endTick: state.tick }))).toBe('opts');
    const stripped = { ...logOf(state), opts: { seed: 77, difficulty: 'hard' as const, ranked: true } };
    expect(code(replayRun(stripped.opts, stripped, gameData, { endTick: state.tick }))).toBe('ineligible');
    const forged = { ...logOf(state), opts: { ...logOf(state).opts, difficulty: 'story' as const } };
    const f = replayRun(forged.opts, forged, gameData, { endTick: state.tick });
    expect(f.ok ? null : f.error.code).toBe('ineligible');
  });

  it('share the start of a seed across players but draw from a per-player stream afterwards', () => {
    const PID_B = 'BBBBBBBBBBBBBBBBBBBBBB';
    const a = createGame({ seed: 77, difficulty: 'hard', ranked: true, playerId: PID });
    const b = createGame({ seed: 77, difficulty: 'hard', ranked: true, playerId: PID_B });
    const unranked = createGame({ seed: 77, difficulty: 'hard' });
    // Same opening (world, staff, candidates, rivals) for everyone on the seed, the daily board's premise.
    const opening = (s: GameState) => ({ company: s.company, rivals: s.rivals, world: s.world, market: s.market, research: s.research });
    expect(opening(b)).toEqual(opening(a));
    expect(opening(unranked)).toEqual(opening(a));
    // ...but the RNG the run continues with is keyed by the player id; the unranked run keeps the seed's stream.
    expect(b.rng).not.toEqual(a.rng);
    expect(a.rng).not.toEqual(unranked.rng);
    expect(createGame({ seed: 77, difficulty: 'hard', ranked: true, playerId: PID }).rng).toEqual(a.rng);
    // A few weeks in, the two players' games have diverged.
    const ctx = makeContext(a);
    let sa = a;
    let sb = b;
    for (let t = 0; t < 20; t++) {
      sa = step(sa, [], ctx);
      sb = step(sb, [], ctx);
    }
    expect(gameOf(sb)).not.toEqual(gameOf(sa));
  });

  it("a log re-bound to another player's id replays to a different game (copied-log theft)", () => {
    const { state } = play({ seed: 77, difficulty: 'hard', ranked: true, playerId: PID }, 60);
    const log = logOf(state);
    const rebound: ReplayLog = { ...log, opts: { ...log.opts, playerId: 'BBBBBBBBBBBBBBBBBBBBBB' } };
    const r = replayRun(rebound.opts, rebound, gameData, { endTick: state.tick });
    if (r.ok) expect(gameOf(r.state)).not.toEqual(gameOf(state));
    else expect(r.error.code).toBe('action');
  });
});

const code = (res: ReturnType<typeof replayRun>): string | null => (res.ok ? null : res.error.code);

describe('replayRun', () => {
  const played = play(OPTS, 80);
  const log = logOf(played.state);
  const endTick = played.state.tick;

  it('reproduces the run exactly (deterministic for a given seed and action list)', () => {
    const r = replayRun(log.opts, log, gameData, { endTick });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(fingerprint(r.state)).toBe(fingerprint(played.state));
    expect(r.state.replay).toEqual(played.state.replay);
    // Twice in a row gives the same thing again, and a second live play gives the same log.
    const again = replayRun(log.opts, log, gameData, { endTick });
    expect(again.ok && fingerprint(again.state)).toBe(fingerprint(played.state));
    expect(play(OPTS, 80).state.replay).toEqual(played.state.replay);
  });

  it('the canonical recording of the decoded action list is the same log', () => {
    const entries: [number, Action][] = [];
    replayRun(log.opts, log, gameData, { endTick, onAction: (t, a) => entries.push([t, a]) });
    const { state, errors } = drive(OPTS, entries, endTick);
    expect(errors).toBe(0);
    expect(state.replay).toEqual(log);
  });

  it('replays a finished run to its end without an end tick, and the score claim matches', () => {
    const quick = play({ seed: 5, difficulty: 'hard' }, Number.POSITIVE_INFINITY, (s) => (s.tick === 2 ? [{ type: 'solicitBuyout' }] : s.tick === 3 ? [{ type: 'acceptBuyout' }] : []));
    expect(quick.state.status).not.toBe('running');
    const claim = scoreClaimOf(quick.state);
    expect(claim).not.toBeNull();
    const r = replayRun(logOf(quick.state).opts, logOf(quick.state), gameData);
    expect(r.ok).toBe(true);
    if (!r.ok || !claim) return;
    expect(claimMatches(r.state, claim)).toBe(true);
    expect(claimMatches(r.state, { ...claim, total: claim.total + 1 })).toBe(false);
    expect(claimMatches(r.state, { ...claim, endTick: claim.endTick + 1 })).toBe(false);
    expect(claimMatches(r.state, { ...claim, outcome: 'victory:marketCap' })).toBe(false);
  });

  it('rejects a version or rules mismatch', () => {
    expect(code(replayRun(log.opts, { ...log, version: log.version + 1 }, gameData, { endTick }))).toBe('version');
    expect(code(replayRun(log.opts, { ...log, rulesHash: '0000000000000000' }, gameData, { endTick }))).toBe('version');
    const tweaked = { ...BALANCE, economy: { ...BALANCE.economy, startCash: BALANCE.economy.startCash + 1 } };
    expect(code(replayRun(log.opts, log, gameData, { endTick, balance: tweaked }))).toBe('version');
    expect(rulesHash(gameData, tweaked, DIFFICULTY)).not.toBe(rulesHash());
  });

  it('rejects opts that differ from the log, and malformed logs', () => {
    expect(code(replayRun({ ...log.opts, seed: 1 }, log, gameData, { endTick }))).toBe('opts');
    expect(code(replayRun(log.opts, null, gameData))).toBe('malformed');
    expect(code(replayRun(log.opts, { ...log, actions: 42 }, gameData))).toBe('malformed');
    expect(code(replayRun(log.opts, { ...log, actions: `${log.actions}!` }, gameData, { endTick }))).toBe('malformed');
    expect(code(replayRun(log.opts, { ...log, actions: log.actions.slice(0, -1) }, gameData, { endTick }))).not.toBeNull();
    expect(code(replayRun(log.opts, { ...log, count: log.count + 1 }, gameData, { endTick }))).toBe('malformed');
  });

  it('stops decoding as soon as the stream holds more actions than the log claims', () => {
    // A long stream with a tiny claimed count: rejected at the first extra action, with no work past it.
    const many = writeRawEntries(Array.from({ length: 50 }, (_, i) => [i, { type: 'setCompanyName', name: `N${i}` }] as [number, Action]), 0);
    let applied = 0;
    const r = replayRun(log.opts, { ...log, actions: many, count: 3 }, gameData, { onAction: () => (applied += 1) });
    expect(r.ok ? null : r.error).toMatchObject({ code: 'malformed', index: 3 });
    expect(applied).toBe(3);
    // A zero count never decodes anything (and never steps the calendar).
    let any = 0;
    expect(code(replayRun(log.opts, { ...log, count: 0 }, gameData, { onAction: () => (any += 1) }))).toBe('malformed');
    expect(any).toBe(0);
  });

  it('rejects a claimed count over BALANCE.replay.maxActions before replaying', () => {
    let applied = 0;
    const r = replayRun(log.opts, { ...log, count: BALANCE.replay.maxActions + 1 }, gameData, { onAction: () => (applied += 1) });
    expect(code(r)).toBe('malformed');
    expect(applied).toBe(0);
  });

  it('rejects raw actions carrying prototype keys at any depth', () => {
    // JSON.parse keeps `__proto__` as an own key, so the raw stream really carries it.
    const name = (inner: string): string => writeRawEntries([[0, JSON.parse(inner) as Action]], 0);
    for (const inner of [
      '{"type":"setCompanyName","name":"x","__proto__":{"polluted":true}}',
      '{"type":"setCompanyName","name":"x","constructor":{"prototype":{"polluted":true}}}',
      '{"type":"assignMany","assignments":[{"prototype":1}]}',
    ]) {
      const r = replayRun(log.opts, { ...log, actions: name(inner), count: 1 }, gameData, { endTick: 5 });
      expect(r.ok ? null : r.error.code).toBe('malformed');
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('rejects ticks out of order', () => {
    const c = createGame(OPTS).company.candidates;
    const a = c[0];
    const b = c[1];
    if (!a || !b) throw new Error('no candidates');
    const actions = writeRawEntries(
      [
        [5, { type: 'hire', candidateId: a.id, salary: a.askSalary * 2 }],
        [3, { type: 'setCompanyName', name: 'Back in time' }],
      ],
      0,
    );
    const r = replayRun(log.opts, { ...log, actions, count: 2 }, gameData, { endTick: 10 });
    expect(r.ok ? null : r.error).toMatchObject({ code: 'order', index: 1 });
  });

  it('rejects an action that is invalid at its tick, with its index', () => {
    const actions = writeRawEntries([[0, { type: 'setCompanyName', name: 'Fine' }], [2, { type: 'fire', employeeId: 'emp-404' }]], 0);
    const r = replayRun(log.opts, { ...log, actions, count: 2 }, gameData, { endTick: 10 });
    expect(r.ok ? null : r.error).toMatchObject({ code: 'action', index: 1 });
  });

  it('rejects actions after the game ended, and an end tick that cannot be reached', () => {
    const actions = writeRawEntries([[2, { type: 'solicitBuyout' }], [3, { type: 'acceptBuyout' }], [4, { type: 'setCompanyName', name: 'Ghost' }]], 0);
    const r = replayRun(log.opts, { ...log, actions, count: 3 }, gameData);
    expect(r.ok ? null : r.error).toMatchObject({ code: 'trailing', index: 2 });
    expect(code(replayRun(log.opts, log, gameData, { endTick: 1 }))).toBe('endTick');
  });

  it('never throws on garbage', () => {
    for (const junk of ['', '____', 'A'.repeat(50), '\u0000\u0001', 'zzzzzzzzzzzzzzzzzzzzzzzzzz']) {
      expect(() => replayRun(log.opts, { ...log, actions: junk }, gameData, { endTick })).not.toThrow();
      expect(replayRun(log.opts, { ...log, actions: junk }, gameData, { endTick }).ok).toBe(false);
    }
  });

  it('a log built from the same actions in a different order is a different game (or rejected)', () => {
    const entries: [number, Action][] = [];
    replayRun(log.opts, log, gameData, { endTick, onAction: (t, a) => entries.push([t, a]) });
    // Swap a hire with an action a few ticks later, keeping each entry's tick.
    const i = entries.findIndex(([, a], k) => a.type === 'hire' && entries[k + 1] !== undefined);
    expect(i).toBeGreaterThanOrEqual(0);
    const swapped = entries.map(([t, a]) => [t, a] as [number, Action]);
    const later = swapped.findIndex(([t], k) => k > i && t > (swapped[i] as [number, Action])[0] + 3);
    expect(later).toBeGreaterThan(i);
    const ai = (swapped[i] as [number, Action])[1];
    (swapped[i] as [number, Action])[1] = (swapped[later] as [number, Action])[1];
    (swapped[later] as [number, Action])[1] = ai;
    const { state, errors } = drive(OPTS, swapped, endTick);
    expect(errors > 0 || fingerprint(state) !== fingerprint(played.state)).toBe(true);
    // Raw-written reordered ticks are rejected outright.
    const reordered = [...entries];
    const tmp = reordered[i] as [number, Action];
    reordered[i] = reordered[later] as [number, Action];
    reordered[later] = tmp;
    const r = replayRun(log.opts, { ...log, actions: writeRawEntries(reordered, 0), count: reordered.length }, gameData, { endTick });
    expect(r.ok ? null : r.error.code).toBe('order');
  });

  it('changing one action gives a different game (or is rejected)', () => {
    const entries: [number, Action][] = [];
    replayRun(log.opts, log, gameData, { endTick, onAction: (t, a) => entries.push([t, a]) });
    const k = entries.findIndex(([, a]) => a.type === 'setSalary');
    expect(k).toBeGreaterThanOrEqual(0);
    const tampered = entries.map(([t, a], j) => [t, j === k && a.type === 'setSalary' ? { ...a, salary: a.salary + 50 } : a] as [number, Action]);
    const { state, errors } = drive(OPTS, tampered, endTick);
    expect(errors).toBe(0);
    expect(fingerprint(state)).not.toBe(fingerprint(played.state));
    // Its canonical log replays to the tampered game, not the original.
    const r = replayRun(logOf(state).opts, logOf(state), gameData, { endTick });
    expect(r.ok && fingerprint(r.state)).toBe(fingerprint(state));
    // Grafting the tampered stream onto the original's count/cursor is caught by the re-encode check or replays differently.
    const graft = replayRun(log.opts, { ...log, actions: logOf(state).actions }, gameData, { endTick });
    expect(graft.ok ? fingerprint(graft.state) !== fingerprint(played.state) : true).toBe(true);
  });
});
