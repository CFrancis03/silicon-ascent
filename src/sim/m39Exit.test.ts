// docs/specs/m39-living-market.md §A (week-0 sale exploit): exit outcome points scale with the company's real growth
// since the start (victory.score.exit, meta.startValueReal), bests need meta.bestMinWeeks, profile v5, save v6.
import { describe, expect, it } from 'vitest';
import { gameData } from '../data';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { applyAction, makeContext } from './index';
import { createGame } from './create';
import { applyRunToProfile, beginRun, newProfile } from './meta/profile';
import { PROFILE_VERSION, exportProfile, importProfile } from './meta/profileSave';
import { createRng, seedRngState } from './rng';
import { SAVE_VERSION, deserialize, migrate, serialize } from './save';
import { eraScale } from './scale';
import { exitMultOf, scoreRun } from './score';
import { endRun } from './systems/victory';
import { playerValuationInput, valuationOf } from './valuation';
import { exitPointsText, saleView } from './victorySelectors';
import type { Balance, DeepReadonly, Difficulty, GameState, MetaProfile, Outcome, ScoreBreakdown } from './types';

const S = BALANCE.victory.score;
const OFF: DeepReadonly<Balance> = { ...BALANCE, victory: { ...BALANCE.victory, score: { ...S, exit: { ...S.exit, scaledReasons: [] } } } };
const ctxFor = (d: Difficulty, balance: DeepReadonly<Balance> = BALANCE) => ({ data: gameData, balance, diff: DIFFICULTY[d] });

/** Solicit a buyout at the start and accept it at once (the playtest's week-0 sale). */
function sellNow(s: GameState, balance: DeepReadonly<Balance> = BALANCE): GameState {
  const ctx = makeContext(s, gameData, balance, DIFFICULTY);
  const asked = applyAction(s, { type: 'solicitBuyout' }, ctx);
  expect(asked.error).toBeNull();
  const sold = applyAction(asked.state, { type: 'acceptBuyout' }, makeContext(asked.state, gameData, balance, DIFFICULTY));
  expect(sold.error).toBeNull();
  expect(sold.state.outcome).toMatchObject({ kind: 'defeat', reason: 'sold' });
  return sold.state;
}

/** `s` with a private company worth `value` (operating part only, no cash or debt), at `tick` and `era`. */
function worth(s: GameState, value: number, tick = s.tick, era = s.world.era): GameState {
  const parts = { ...s.finance.valuationParts, operating: value, cash: 0, debt: 0, netCash: 0, stakeValue: 0, macro: 1, fundamental: value, value };
  return { ...s, tick, world: { ...s.world, era }, finance: { ...s.finance, public: null, valuation: value, valuationParts: parts } };
}

const scoreOf = (s: GameState): ScoreBreakdown => {
  if (s.victory.score === null) throw new Error('no score');
  return s.victory.score;
};

describe('M39 A: exit multiplier m', () => {
  it('m table: x = 1 → 0; 10 → 1/3; 1,000 → 1; 10⁴ → 1; below the start → 0', () => {
    const d = S.exit.decades;
    expect(d).toBe(3);
    expect(exitMultOf(1, d)).toBe(0);
    expect(exitMultOf(10, d)).toBeCloseTo(1 / 3, 12);
    expect(exitMultOf(1000, d)).toBe(1);
    expect(exitMultOf(1e4, d)).toBe(1);
    expect(exitMultOf(0.3, d)).toBe(0);
    expect(exitMultOf(0, d)).toBe(0);
  });

  it('createGame stores the start value in real dollars; late starts measure from their own value', () => {
    for (const id of ['garage-1978', 'web-1995', 'frontier-2026']) {
      const s = createGame({ seed: 5, difficulty: 'normal', scenarioId: id });
      expect(s.meta.startValueReal).toBeCloseTo(s.finance.valuation / eraScale(s.world.era, BALANCE), 6);
      expect(s.meta.startValueReal).toBeGreaterThan(0);
    }
  });
});

describe('M39 A: the week-0 sale', () => {
  it('Normal: total ≤ 100 and 0 LP (was 1,035 and 2 LP); the run never touches bests', () => {
    const s = createGame({ seed: 7, difficulty: 'normal' });
    const off = scoreOf(sellNow(s, OFF));
    expect(off.total).toBeGreaterThan(1000); // the exploit as the playtest found it
    const sold = scoreOf(sellNow(s));
    expect(sold.exitMult).toBeLessThan(0.05);
    expect(sold.outcome).toBeCloseTo(S.outcomeBase.sold * (sold.exitMult ?? NaN), 9);
    expect(sold.total).toBeLessThanOrEqual(100);
    expect(sold.legacyPoints).toBe(0);

    // A bound run: credited (history, LP 0) but no bests write and bestBefore null.
    const begun = beginRun(newProfile('p'), 'normal', false, BALANCE);
    const bound = createGame({ seed: 7, difficulty: 'normal', runId: begun.runId, profileId: 'p' });
    const after = applyRunToProfile(begun.profile, sellNow(bound), gameData);
    expect(after.history.at(-1)?.runId).toBe(begun.runId);
    expect(after.history.at(-1)?.bestBefore).toBeNull();
    expect(after.history.at(-1)?.lpFromScore).toBe(0);
    expect(after.bests).toBe(begun.profile.bests);
  });

  it('Brutal: far below a played run and 0 LP (was 2,276 and 4 LP)', () => {
    const s = createGame({ seed: 7, difficulty: 'brutal' });
    expect(scoreOf(sellNow(s, OFF)).total).toBeGreaterThan(2000);
    const sold = scoreOf(sellNow(s));
    expect(sold.total).toBeLessThanOrEqual(100 * DIFFICULTY.brutal.scoreMult);
    expect(sold.legacyPoints).toBe(0);
    // The playtest's real 26-year Hard run that went bankrupt scored 240; the same 26 years on Brutal, even bankrupt
    // with no wealth at all, outscores the week-0 sale.
    const tick = s.tick + 26 * 52;
    const played = endRun({ ...s, tick, research: { ...s.research, purchasedCount: 30 } }, { kind: 'defeat', reason: 'bankruptcy', tick }, ctxFor('brutal'));
    expect(scoreOf(played).total).toBeGreaterThan(sold.total * 2);
  });
});

describe('M39 A: a sale after real growth', () => {
  it('keeps most points: 89x real → m ≈ 0.65, 1,000x → full points; the line explains it', () => {
    const s = createGame({ seed: 3, difficulty: 'hard' });
    const start = s.meta.startValueReal;
    const era = 3;
    const v89 = worth(s, 89 * start * eraScale(era, BALANCE), 1352, era);
    const sb = scoreRun(v89, { kind: 'defeat', reason: 'sold', tick: v89.tick }, ctxFor('hard'), 89 * start * eraScale(era, BALANCE));
    expect(sb.exitGrowth).toBeCloseTo(89, 6);
    expect(sb.exitMult).toBeCloseTo(Math.log10(89) / 3, 9);
    expect(sb.outcome).toBeCloseTo(650, -1);
    expect(exitPointsText(sb, 'sold')).toBe('Exit points: 650 of 1,000. You grew the company 89x in real terms (1,000x for full points).');

    const big = 1000 * start * eraScale(era, BALANCE);
    const full = scoreRun(worth(s, big, 1352, era), { kind: 'defeat', reason: 'sold', tick: 1352 }, ctxFor('hard'), big);
    expect(full.outcome).toBe(S.outcomeBase.sold);

    // A sale below the start value: m = 0.
    const low = scoreRun(worth(s, start, 1352, era), { kind: 'defeat', reason: 'sold', tick: 1352 }, ctxFor('hard'), start);
    expect(low.outcome).toBe(0);
    expect(exitPointsText(low, 'sold')).toMatch(/^Exit points: 0 of 1,000\. The company is worth less in real terms than at the start/);
  });

  it('inflation-proof: an idle garage carried to era 6 and sold has m < 0.05', () => {
    const s = createGame({ seed: 11, difficulty: 'normal' });
    const at6: GameState = { ...s, tick: 2400, world: { ...s.world, era: 6 } };
    const parts = valuationOf(playerValuationInput(at6, BALANCE), 6, 1, BALANCE);
    const price = parts.fundamental * (1 + 0.25 * (s.company.reputation.investor / 50));
    const sb = scoreRun(at6, { kind: 'defeat', reason: 'sold', tick: at6.tick }, ctxFor('normal'), price);
    expect(sb.exitMult).toBeLessThan(0.05);
    expect(sb.outcome).toBeLessThan(0.05 * S.outcomeBase.sold);
  });

  it('fired at week 120 after dilution: outcome = 500 × m from the calm value', () => {
    const s = createGame({ seed: 13, difficulty: 'normal' });
    const v = 20 * s.meta.startValueReal * eraScale(1, BALANCE);
    const diluted = worth({ ...s, finance: { ...s.finance, founderEquity: 0.4 } }, v, s.tick + 120);
    const fired = scoreOf(endRun(diluted, { kind: 'defeat', reason: 'fired', tick: diluted.tick }, ctxFor('normal')));
    expect(fired.exitGrowth).toBeCloseTo(20, 6);
    expect(fired.outcome).toBeCloseTo(S.outcomeBase.fired * exitMultOf(20, 3), 9);
    expect(fired.outcome).toBeLessThanOrEqual(S.outcomeBase.fired * (fired.exitMult ?? NaN) + 1e-9);
  });

  it('off (scaledReasons []): flat outcome points as before; other endings never scale', () => {
    const s = worth(createGame({ seed: 3, difficulty: 'normal' }), 1e6, 300);
    expect(scoreRun(s, { kind: 'defeat', reason: 'sold', tick: 300 }, ctxFor('normal', OFF), 1e6).outcome).toBe(S.outcomeBase.sold);
    for (const reason of ['timeout', 'retired', 'bankruptcy'] as const) {
      const sb = scoreRun(s, { kind: 'defeat', reason, tick: 300 }, ctxFor('normal'), null);
      expect(sb.outcome).toBe(S.outcomeBase[reason]);
      expect(sb.exitMult).toBeUndefined();
    }
  });
});

describe('M39 A invariant: selling never beats playing on', () => {
  it('50 seeded states: score(sold at V × premium) < score(timeout at V) with the same stats', () => {
    const rng = createRng(seedRngState(39));
    const scenarios = gameData.scenarios.map((x) => x.id);
    const diffs: Difficulty[] = ['story', 'normal', 'hard', 'brutal'];
    for (let i = 0; i < 50; i += 1) {
      const difficulty = diffs[rng.int(0, diffs.length - 1)] as Difficulty;
      const created = createGame({ seed: 100 + i, difficulty, scenarioId: scenarios[rng.int(0, scenarios.length - 1)] });
      const era = Math.max(created.world.era, rng.int(1, 6));
      const tick = created.tick + rng.int(0, 3000);
      const V = created.meta.startValueReal * eraScale(era, BALANCE) * 10 ** (rng.next() * 7 - 0.5);
      const base = worth(created, V, tick, era);
      const s: GameState = {
        ...base,
        finance: { ...base.finance, founderEquity: 0.05 + 0.95 * rng.next() },
        research: { ...base.research, purchasedCount: rng.int(0, 150) },
        victory: {
          ...base.victory,
          stats: { ...base.victory.stats, segmentWeeksLed: rng.int(0, 1500), peakLegacyShare: rng.next(), peakProgress: rng.next() },
        },
      };
      const ctx = ctxFor(difficulty);
      const premium = 1 + 0.25 * rng.next();
      const sold = scoreRun(s, { kind: 'defeat', reason: 'sold', tick }, ctx, V * premium);
      const held = scoreRun(s, { kind: 'defeat', reason: 'timeout', tick }, ctx, null);
      if ((held.capped ?? 0) > 0) expect(sold.subtotal, `state ${i}`).toBeLessThanOrEqual(held.subtotal);
      else expect(sold.subtotal, `state ${i}`).toBeLessThan(held.subtotal);
      expect(sold.total).toBeLessThanOrEqual(held.total);
    }
  });
});

describe('M39 A: bests need meta.bestMinWeeks played', () => {
  function run(p: MetaProfile, weeks: number, outcome: 'win' | 'bankrupt'): { profile: MetaProfile; state: GameState; runId: number } {
    const { profile, runId } = beginRun(p, 'normal', false, BALANCE);
    const created = createGame({ seed: 41, difficulty: 'normal', runId, profileId: p.id });
    const tick = created.tick + weeks;
    const o: Outcome = outcome === 'win' ? { kind: 'victory', path: 'legacy', tick } : { kind: 'defeat', reason: 'bankruptcy', tick };
    const withPeak: GameState = { ...created, tick, victory: { ...created.victory, stats: { ...created.victory.stats, peakValuation: 1e12 } } };
    return { profile, state: endRun(withPeak, o, ctxFor('normal')), runId };
  }

  it('a 103-week win counts for nothing; a 104-week run counts', () => {
    expect(BALANCE.meta.bestMinWeeks).toBe(104);
    const short = run(newProfile('p'), 103, 'win');
    let p = applyRunToProfile(short.profile, short.state, gameData);
    expect(p.bests).toEqual({});
    expect(p.history.at(-1)?.bestBefore).toBeNull();
    const ok = run(p, 104, 'bankrupt');
    p = applyRunToProfile(ok.profile, ok.state, gameData);
    expect(p.history.at(-1)?.bestBefore).toEqual({ score: null, winWeeks: null, peakValue: null });
    expect(p.bests['normal:garage-1978']?.score?.runId).toBe(ok.runId);
    expect(p.bests['normal:garage-1978']?.fastestWin).toBeNull();
  });

  it('bestMinWeeks 0 (off) counts a week-0 run', () => {
    const r = run(newProfile('p'), 0, 'bankrupt');
    const off = { ...BALANCE, meta: { ...BALANCE.meta, bestMinWeeks: 0 } };
    const p = applyRunToProfile(r.profile, r.state, gameData, off);
    expect(p.bests['normal:garage-1978']?.score?.runId).toBe(r.runId);
  });

  it('saleView: the projected sale, its exit line and "not counted for bests" under 2 years', () => {
    const s = createGame({ seed: 7, difficulty: 'normal' });
    const v = saleView(s, s.finance.valuation * 1.1);
    expect(v.tooShortForBests).toBe(true);
    expect(v.preview.exitMult).toBeLessThan(0.05);
    expect(v.exitLine).toMatch(/^Exit points: \d+ of 1,000\. You grew the company 1\.1x in real terms \(1,000x for full points\)\.$/);
    expect(saleView({ ...s, tick: s.tick + 104 }, 1).tooShortForBests).toBe(false);
  });
});

describe('M39 A migrations', () => {
  it('save v5 → v6: an old save gets startValueReal = finance.floorBase and scores a sale from it', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(6); // M39 §G: v7 adds the sprint fields
    const s = createGame({ seed: 9, difficulty: 'normal' });
    const raw = JSON.parse(serialize(s)) as Record<string, unknown>;
    const meta = { ...(raw.meta as Record<string, unknown>) };
    delete meta.startValueReal;
    const v5 = { ...raw, version: 5, meta };
    const migrated = migrate(v5);
    expect((migrated.meta as Record<string, unknown>).startValueReal).toBe(BALANCE.finance.floorBase);
    const loaded = deserialize(JSON.stringify(v5));
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.meta.startValueReal).toBe(BALANCE.finance.floorBase);
    // A current save keeps its own value.
    expect(deserialize(serialize(s)).meta.startValueReal).toBe(s.meta.startValueReal);
  });

  it('profile v4 → v5 drops a week-0 "best", re-derives the score from long runs, clears short peaks and win times', () => {
    expect(PROFILE_VERSION).toBeGreaterThanOrEqual(5); // M39 §G: v6 adds weekly sprint records
    const entry = (runId: number, scenarioId: string, score: number, tick: number, weekIndex: number | null = null) => ({
      runId,
      scenarioId,
      difficulty: 'normal',
      traitId: 'generalist',
      outcome: { kind: 'defeat', reason: 'sold', tick },
      score,
      lpFromScore: 2,
      lpFromAchievements: 0,
      newAchievements: [],
      weekIndex,
      lpFromWeekly: 0,
      bestBefore: null,
    });
    const web = gameData.scenarios.find((x) => x.id === 'web-1995')?.startTick ?? NaN;
    const v4: Record<string, unknown> = {
      ...(newProfile('p') as unknown as Record<string, unknown>),
      version: 4,
      history: [
        entry(1, 'garage-1978', 900, 600), // a real run
        entry(2, 'garage-1978', 1035, 0), // the week-0 sale
        entry(3, 'garage-1978', 5000, 2, 7), // a weekly: never a best
        entry(4, 'web-1995', 2276, web + 1), // a late-start week-1 sale
        entry(5, 'web-1995', 400, web + 300),
      ],
      bests: {
        'normal:garage-1978': { score: { value: 1035, runId: 2 }, fastestWin: null, peakValue: { value: 2e5, runId: 2 } },
        'normal:web-1995': { score: { value: 2276, runId: 4 }, fastestWin: { weeks: 50, runId: 4, path: 'legacy' }, peakValue: { value: 9e6, runId: 5 } },
        'hard:web-1995': { score: { value: 1655, runId: 6 }, fastestWin: null, peakValue: null }, // run 6 trimmed from history: kept
        'story:garage-1978': { score: { value: 500, runId: 2 }, fastestWin: null, peakValue: null }, // only a short run: bucket gone
      },
    };
    const r = importProfile(JSON.stringify(v4));
    if (r.kind !== 'ok') throw new Error('corrupt');
    expect(r.warnings).toEqual([]);
    expect(r.profile.version).toBe(PROFILE_VERSION);
    expect(r.profile.bests).toEqual({
      'normal:garage-1978': { score: { value: 900, runId: 1 }, fastestWin: null, peakValue: null },
      'normal:web-1995': { score: { value: 400, runId: 5 }, fastestWin: null, peakValue: { value: 9e6, runId: 5 } },
      'hard:web-1995': { score: { value: 1655, runId: 6 }, fastestWin: null, peakValue: null },
    });
    expect(r.profile.history).toHaveLength(5);
    const json = exportProfile(r.profile);
    const again = importProfile(json);
    if (again.kind !== 'ok') throw new Error('corrupt');
    expect(exportProfile(again.profile)).toBe(json);
  });

  it('profile v4 → v5 keeps a profile with only long runs byte-identical in its bests', () => {
    const fresh = newProfile('q') as unknown as Record<string, unknown>;
    const bests = { 'hard:garage-1978': { score: { value: 3000, runId: 1 }, fastestWin: { weeks: 1800, runId: 1, path: 'legacy' }, peakValue: { value: 1e9, runId: 1 } } };
    const history = [
      {
        runId: 1,
        scenarioId: 'garage-1978',
        difficulty: 'hard',
        traitId: 'generalist',
        outcome: { kind: 'victory', path: 'legacy', tick: 1800 },
        score: 3000,
        lpFromScore: 6,
        lpFromAchievements: 0,
        newAchievements: [],
        weekIndex: null,
        lpFromWeekly: 0,
        bestBefore: null,
      },
    ];
    const r = importProfile(JSON.stringify({ ...fresh, version: 4, bests, history }));
    if (r.kind !== 'ok') throw new Error('corrupt');
    expect(r.profile.bests).toEqual(bests);
  });
});
