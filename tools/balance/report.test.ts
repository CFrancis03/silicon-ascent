import { describe, expect, it } from 'vitest';
import { DEFAULT_BALANCE_ARGS } from './args';
import { BOTS } from './bots/registry';
import { assembleReport, commandLine } from './harness';
import { buildJson, doctrineSplitRows, fmtTick, labsAndDominance, marketCapBarOf, milestoneCalibration, renderMarkdown, stringifyJson } from './report';
import { BALANCE, DIFFICULTY } from '../../src/data/balance';
import { summarizeEvents } from './summary';
import type { RunRecord } from './types';

function record(bot: string, run: number, patch: Partial<RunRecord> = {}): RunRecord {
  return {
    bot,
    run,
    seed: 1000 + run,
    botSeed: 2000 + run,
    difficulty: 'hard',
    outcome: 'lost',
    reason: 'bankruptcy',
    endTick: 300,
    doctrines: [],
    tags: {},
    peakValuation: null,
    peakAnnualRevenue: 0,
    cumulativeRevenue: 0,
    peakCash: 25_000,
    finalCash: -10,
    peakStaff: 3,
    milestones: { firstHire: 2, firstProduct: null, firstMillionRevenue: null, era: { '1': 0 } },
    purchasedCount: 40,
    acquiredNodes: 0,
    peakFulfillmentStaff: 5,
    productsLaunched: 4,
    maxLiveProducts: 3,
    medianProductLifeWeeks: 150,
    financingInflow: 0,
    operatingProfitCum: 1e6,
    loansTaken: 0,
    termSheetRequests: 2,
    priceChangesMaxPerYear: 2,
    hires: 20,
    fires: 2,
    valuationToRevenueAtWin: null,
    marketCapHeld13: null,
    lowHostedFillLate: false,
    eraGoals: null,
    victory: null,
    events: { total: 0, byId: {} },
    actions: { dispatched: 10, rejected: 0, rejectedByType: {} },
    wallMs: 5,
    ...patch,
  };
}

/** 20 runs per bot: baselines always lose, each strategy bot wins 8 (40%) at tick 2,400 with Open Source + Five Nines. */
function synthetic(): RunRecord[] {
  const out: RunRecord[] = [];
  for (const b of BOTS) {
    for (let i = 0; i < 20; i++) {
      const win = b.kind === 'strategy' && i < 8;
      out.push(
        record(b.id, i, win
          ? { outcome: 'won', reason: b.id === 'moonshot' ? 'moonshot' : 'marketCap', endTick: 2400, doctrines: ['ds_five_nines', 'sw_open_source'], tags: { archetype: `${b.id}_a` } }
          : { tags: b.kind === 'strategy' ? { archetype: `${b.id}_b` } : {} }),
      );
    }
  }
  return out;
}

const TIMING = { workers: 2, wallMs: 1234, games: 120, ticks: 99_000 };

describe('report', () => {
  it('renders the requirement table, per-bot stats and doctrine picks', () => {
    const input = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, synthetic(), TIMING, { commit: 'abc1234', dirty: false });
    const md = renderMarkdown(input);
    expect(md).toContain('## Strategy depth requirements');
    expect(md).toMatch(/\| 1 \| Random-action bot loses ≥ 95% of runs \|.*\*\*PASS/);
    expect(md).toMatch(/\| 3 \| ≥ 4 distinct strategy bots.*\*\*PASS/);
    expect(md).toMatch(/\| 5 \| Every doctrine.*\*\*FAIL\*\* \| missing:/); // only 2 of 30 doctrines ever picked
    expect(md).toMatch(/\| 6 \| Median run that ends in victory.*2400 \(n=32 wins, all bots\).*\*\*PASS/);
    expect(md).toContain('**Overall: FAIL** (5/6 pass)');
    expect(md).toMatch(/\| saas \| strategy \| 20 \| 40\.0% \(/);
    expect(md).toContain('## Degenerate-play watch');
    expect(md).toMatch(/\| probe-money \| 20 \| 0 \| 0\.0% \| — \| OK \|/);
    expect(md).toContain('## Weak-bot alarm (Normal vs Hard)');
    expect(md).toContain('## Doctrine lift (carrier bots)');
    expect(md).toMatch(/Open Source \(`sw_open_source`\) \| platform \(0\.70\) \| 40% \| 100% \| 2\.50 \|/);
    expect(md).toMatch(/\| marketCap \| 24 \| 2400 \(\d{4}\) \|/);
    expect(md).toMatch(/Open Source \(`sw_open_source`\) \| — \(0%\) \| — \(0%\) \| — \(0%\) \| 100% \(40%\)/);
    expect(input.rates.rates.hardware).toEqual({ kind: 'strategy', runs: 20, wins: 8, winRate: 0.4 });
    expect(md).toContain('| hardware | archetype | hardware_a | 8 | 8 | 100.0% |');
    // Early bankruptcy (M22): the 12 losses are bankruptcies at tick 300, all before tick 1000.
    expect(md).toContain('Bankrupt before tick 1000 (share of finished runs, median tick)');
    expect(md).toMatch(/\| saas \| 12 \(100%\) \| 12 \(60\.0%, 300 \(\d{4}\)\) \|/);
    expect(input.bots.find((b) => b.id === 'saas')?.earlyBankruptcies).toBe(12);
    expect(md).toContain('Commit: abc1234 ·');
    expect(md).not.toContain('indicative only');
  });

  it('counts early bankruptcies with a hosted product below 0.5 fill late in the run (held-fixes.md item 16)', () => {
    const runs = synthetic().map((r) => (r.bot === 'saas' && r.outcome === 'lost' && r.run >= 17 ? { ...r, lowHostedFillLate: true } : r));
    const input = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, runs, TIMING, { commit: 'abc1234', dirty: false });
    expect(input.bots.find((b) => b.id === 'saas')?.earlyBankruptLowFill).toBe(3);
    expect(input.bots.find((b) => b.id === 'hardware')?.earlyBankruptLowFill).toBe(0);
    const md = renderMarkdown(input);
    expect(md).toContain('Of those, hosted fill < 0.5 in the last 26 wk');
    expect(md).toMatch(/\| saas \| 12 \(100%\) \| 12 \(60\.0%, 300 \(\d{4}\)\) \| 3 \(25%\) \|/);
  });

  it('is identical for identical records whatever the timing, and the JSON round-trips', () => {
    const a = renderMarkdown(assembleReport(DEFAULT_BALANCE_ARGS, BOTS, synthetic(), TIMING, { commit: 'x', dirty: true }));
    const b = renderMarkdown(
      assembleReport(DEFAULT_BALANCE_ARGS, BOTS, synthetic().map((r) => ({ ...r, wallMs: 99 })), { ...TIMING, workers: 4, wallMs: 50 }, { commit: 'x', dirty: true }),
    );
    const cut = (s: string): string => s.slice(0, s.indexOf('## Timing'));
    expect(cut(a)).toBe(cut(b));
    const json = buildJson(assembleReport(DEFAULT_BALANCE_ARGS, BOTS, synthetic(), TIMING, { commit: null, dirty: false }));
    const text = stringifyJson(json);
    expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(json)));
    expect(text.split('\n').filter((l) => l.startsWith('  {"bot":'))).toHaveLength(json.runs.length);
  });

  it('fails "no dominant strategy" when a probe wins ≥ 5% on Hard, and only warns on Normal', () => {
    const recs = synthetic().map((r) => (r.bot === 'probe-spam' && r.run < 2 ? { ...r, outcome: 'won' as const, reason: 'dominance', endTick: 2500 } : r));
    const hard = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, recs, TIMING, { commit: null, dirty: false });
    expect(hard.requirements.find((r) => r.id === 'no-dominant')?.status).toBe('FAIL');
    expect(renderMarkdown(hard)).toMatch(/\| probe-spam \| 20 \| 2 \| 10\.0% \| — \| \*\*FAIL\*\* \|/);
    const normal = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20, difficulty: 'normal' }, BOTS, recs, TIMING, { commit: null, dirty: false });
    expect(normal.requirements.find((r) => r.id === 'no-dominant')?.status).toBe('PASS');
  });

  it('passes probe-poach on Hard when it wins ≥ 15 pp less than its parent (hardware) in the same run, else fails', () => {
    // hardware wins 8/20 (40%); probe-poach 3/20 (15%) is 25 pp below its parent: no exploit.
    const poach = (n: number) => synthetic().map((r) => (r.bot === 'probe-poach' && r.run < n ? { ...r, outcome: 'won' as const, reason: 'legacy', endTick: 2500 } : r));
    const ok = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, poach(3), TIMING, { commit: null, dirty: false });
    const row = ok.requirements.find((r) => r.id === 'no-dominant');
    expect(row?.status).toBe('PASS');
    expect(row?.notes).toContain('probe-poach 15.0% vs parent hardware 40.0% (25.0 pp below; needs ≥ 15): ok');
    expect(renderMarkdown(ok)).toMatch(/\| probe-poach \| 20 \| 3 \| 15\.0% \| hardware \(40\.0%; 25\.0 pp above\) \| OK \|/);
    // 6/20 (30%) is only 10 pp below the parent: FAIL.
    const bad = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, poach(6), TIMING, { commit: null, dirty: false });
    expect(bad.requirements.find((r) => r.id === 'no-dominant')?.status).toBe('FAIL');
    expect(bad.requirements.find((r) => r.id === 'no-dominant')?.notes).toContain('(10.0 pp below; needs ≥ 15): FAIL');
    expect(renderMarkdown(bad)).toMatch(/\| probe-poach \| 20 \| 6 \| 30\.0% \| hardware \(40\.0%; 10\.0 pp above\) \| \*\*FAIL\*\* \|/);
  });

  it('raises the weak-bot alarm from the other difficulty\'s saved rates', () => {
    const hardRun = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, synthetic(), TIMING, { commit: null, dirty: false });
    const normalRun = assembleReport(
      { ...DEFAULT_BALANCE_ARGS, runs: 20, difficulty: 'normal' },
      BOTS,
      synthetic(),
      TIMING,
      { commit: null, dirty: false },
      undefined,
      hardRun.rates,
    );
    // 40% on both: Normal is not ≥ Hard + 10 pp.
    expect(normalRun.weak.find((w) => w.bot === 'hardware')).toMatchObject({ normal: 0.4, hard: 0.4, status: 'WARN' });
    expect(renderMarkdown(normalRun)).toMatch(/\| hardware \| 40\.0% \| 40\.0% \| \*\*WARN\*\* \|/);
  });

  it('warns when the difficulty is not Hard and when a run was cut off', () => {
    const md = renderMarkdown(
      assembleReport({ ...DEFAULT_BALANCE_ARGS, difficulty: 'normal', maxTicks: 100 }, BOTS, synthetic(), TIMING, { commit: null, dirty: false }),
    );
    expect(md).toContain('indicative only');
    expect(md).toContain('debug cut-off');
  });

  it('summarizes event frequency per bot, with scheduled earnings calls split out', () => {
    // 2 runs of 520 ticks (10 years each): 30 other events and 40 earnings calls per run.
    const byId = { earnings_call: 40, patent_suit: 3, star_poached: 6, viral_hit: 21 };
    const recs = [0, 1].map((i) => record('hardware', i, { endTick: 520, events: { total: 70, byId } }));
    const e = summarizeEvents(recs);
    expect(e.allPerYear).toBeCloseTo(7);
    expect(e.scheduledPerYear).toBeCloseTo(4);
    expect(e.perYear).toBeCloseTo(3);
    expect(e.medianPerYear).toBeCloseTo(3);
    expect(e.patentSuitPerYear).toBeCloseTo(0.3);
    expect(e.poachPerYear).toBeCloseTo(0.6);
    expect(e.medianMaxShare).toBeCloseTo(0.7);
    expect(e.top.map((t) => t.id)).toEqual(['viral_hit', 'star_poached', 'patent_suit']);
    const md = renderMarkdown(assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, [...synthetic().filter((r) => r.bot !== 'hardware'), ...recs], TIMING, { commit: null, dirty: false }));
    expect(md).toContain('## Events');
    expect(md).toContain('| hardware | 7.00 | 4.00 | 3.00 | 3.00 | 70% / 70% | 0.30 | 0.60 | viral_hit 70% (2.10/yr), star_poached 20% (0.60/yr), patent_suit 10% (0.30/yr) |');
  });

  it('builds a reproducible command line without worker/out flags', () => {
    expect(commandLine({ ...DEFAULT_BALANCE_ARGS, workers: 3, out: 'x', bots: ['random', 'naive'] })).toBe(
      'npm run balance -- --runs 200 --difficulty hard --seed 1 --bots random,naive',
    );
  });

  it('formats ticks with their calendar year', () => {
    expect(fmtTick(null)).toBe('—');
    expect(fmtTick(0)).toBe('0 (1978)');
    expect(fmtTick(2000)).toMatch(/^2000 \(201\d\)$/);
  });
  it('splits strategy bots by Integration and Integration × Governance (M19)', () => {
    const recs = synthetic().map((r) => {
      if (r.bot !== 'hardware') return r;
      const vi = r.run % 2 === 0;
      return { ...r, reason: r.outcome === 'won' ? 'legacy' : r.reason, doctrines: [...r.doctrines, vi ? 'hw_vertical_integration' : 'hw_platform_ecosystem', r.run < 4 ? 'sw_walled_garden' : 'sw_open_platform'] };
    });
    const input = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, recs, TIMING, { commit: null, dirty: false });
    const rows = doctrineSplitRows(input.meta.doctrineGroups, input.bots, recs).filter((x) => x[0] === 'hardware');
    // Hardware wins runs 0–7: VI runs 0,2,4,6 (4 of 10), PE runs 1,3,5,7 (4 of 10).
    expect(rows.find((x) => x[1] === 'Vertical Integration')).toEqual(['hardware', 'Vertical Integration', 10, 4, '40.0%', 'legacy 4', fmtTick(2400)]);
    expect(rows.find((x) => x[1] === 'Platform Ecosystem')?.slice(2, 5)).toEqual([10, 4, '40.0%']);
    expect(rows.find((x) => x[1] === 'Vertical Integration × Walled Garden')?.slice(2, 4)).toEqual([2, 2]);
    // Baselines are not split; bots without an Integration doctrine are listed as "none".
    expect(doctrineSplitRows(input.meta.doctrineGroups, input.bots, recs).some((x) => x[0] === 'random')).toBe(false);
    expect(doctrineSplitRows(input.meta.doctrineGroups, input.bots, recs).find((x) => x[0] === 'saas')?.[1]).toBe('none');
    expect(renderMarkdown(input)).toContain('## Doctrine splits (strategy bots)');
  });
});

describe('milestone calibration section (M27 §1 pass 0)', () => {
  it('reports per-bot end-of-era medians and the calibration bot’s suggested targets', () => {
    const goals = (x: number) => ({
      endOfEra: { marketCap: { '2': x, '3': 2 * x }, dominance: {}, legacy: {}, moonshot: {} },
      held: { marketCap: { '2': x / 2 } },
      status: { marketCap: ['met', 'open', 'open'] },
      bank: { marketCap: 0, dominance: 0, moonshot: 0, legacy: 0 },
    });
    const runs = [record('saas', 0, { eraGoals: goals(0.1) }), record('saas', 1, { eraGoals: goals(0.3) }), record('hardware', 0, { eraGoals: goals(1) })];
    const lines = milestoneCalibration(runs, ['hardware', 'saas'], true).join('\n');
    expect(lines).toMatch(/## Milestone calibration/);
    expect(lines).toMatch(/shadow mode/);
    expect(lines).toMatch(/\*\*saas\*\* \(calibrates\) \| 0\.200 \(n 2; 0\.150–0\.250\) \| 0\.100 \| 2 \(100%\) \| 0\.400/);
    expect(lines).toMatch(/\| marketCap \| saas \| 0\.200 \| 0\.400 \| — \|/);
    expect(milestoneCalibration([record('saas', 0)], ['saas'], true)).toEqual([]);
  });

  it('counts a Market Cap hold against the run’s effective bar (banked milestones lower it)', () => {
    // The records are Hard runs: the bar includes Hard's marketCapBarMult (1.03 since M31).
    const T = BALANCE.victory.marketCap.threshold * DIFFICULTY.hard.marketCapBarMult;
    const goals = (bank: number) => ({ endOfEra: {}, held: {}, status: {}, bank: { marketCap: bank, dominance: 0, moonshot: 0, legacy: 0 } });
    expect(marketCapBarOf(record('saas', 0))).toBe(T);
    expect(marketCapBarOf(record('saas', 0, { eraGoals: goals(0.06) }))).toBeCloseTo(T * 0.94, 0);
    // Both runs held 95% of the base bar: only the one with 6% banked clears its own bar.
    const runs = [
      record('saas', 0, { outcome: 'lost', marketCapHeld13: 0.95 * T, eraGoals: goals(0.06) }),
      record('saas', 1, { outcome: 'lost', marketCapHeld13: 0.95 * T, eraGoals: goals(0) }),
    ];
    const md = renderMarkdown(assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 2 }, BOTS, runs, TIMING, { commit: 'abc1234', dirty: false }));
    expect(md).toMatch(/lowered by the run's banked Market Cap milestones/);
    expect(md).toMatch(/\| saas \| 2 \| [^|]+ \| [^|]+ \| [^|]+ \| 1 \(50\.0%\) \|/);
  });

  it('M31: tallies the top bankruptcy cause per bot; the cause stays out of the fingerprint', () => {
    const runs = synthetic().map((r, i) => (r.bot === 'naive' && r.reason === 'bankruptcy' ? { ...r, bankruptcyCause: i % 2 === 0 ? 'payroll' : 'one-off' } : r));
    const input = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, runs, TIMING, { commit: null, dirty: false });
    expect(input.bots.find((b) => b.id === 'naive')?.bankruptcyCauses).toEqual({ 'one-off': 10, payroll: 10 });
    const md = renderMarkdown(input);
    expect(md).toMatch(/Top bankruptcy causes/);
    expect(md).toMatch(/\| naive \|.*\| one-off 10, payroll 10 \|/);
    const plain = assembleReport({ ...DEFAULT_BALANCE_ARGS, runs: 20 }, BOTS, synthetic(), TIMING, { commit: null, dirty: false });
    expect(input.meta.fingerprint).toBe(plain.meta.fingerprint);
  });
});

describe('M35 labs and Dominance clock section', () => {
  it('sums lab spend over revenue per bot (era 4+, eras 5–6, runs using labs) and the Dominance pass-0 medians', () => {
    const labs = (spend4: number, revenue4: number, spend56: number, revenue56: number) => ({ spend4, revenue4, spend56, revenue56 });
    const runs = [
      record('saas', 0, { labs: labs(10, 100, 8, 80), dominance: { era6MedianX: 0.9, longestAtBar: 30 } }),
      record('saas', 1, { labs: labs(0, 100, 0, 100), dominance: { era6MedianX: 1.1, longestAtBar: 50 } }),
      record('saas', 2, { outcome: 'won', reason: 'dominance', labs: labs(5, 100, 5, 20), dominance: { era6MedianX: null, longestAtBar: 104 } }),
      record('hardware', 0),
    ];
    const out = labsAndDominance(runs, ['saas', 'hardware']).join('\n');
    // era 4+: 15 / 300 = 5.00%; eras 5–6: 13 / 200 = 6.50%; using labs: 2 runs, 13 / 100 = 13.00%.
    expect(out).toContain('| saas | 3 | 5.00% | 6.50% | 2 · 13.00% | 1.00 (n 2; 0.95–1.05) | 50 | 1 |');
    expect(out).not.toContain('| hardware |'); // no lab data in the record
    expect(labsAndDominance([record('saas', 0)], ['saas'])).toEqual([]);
  });
});
