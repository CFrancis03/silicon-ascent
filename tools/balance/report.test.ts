import { describe, expect, it } from 'vitest';
import { DEFAULT_BALANCE_ARGS } from './args';
import { BOTS } from './bots/registry';
import { assembleReport, commandLine } from './harness';
import { buildJson, fmtTick, renderMarkdown, stringifyJson } from './report';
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
    expect(md).toMatch(/\| saas \(scaffold\) \| strategy \| 20 \| 40\.0% \(/);
    expect(md).toMatch(/\| marketCap \| 24 \| 2400 \(\d{4}\) \|/);
    expect(md).toMatch(/Open Source \(`sw_open_source`\) \| — \(0%\) \| — \(0%\) \| 100% \(40%\)/);
    expect(md).toContain('| hardware | archetype | hardware_a | 8 | 8 | 100.0% |');
    expect(md).toContain('Commit: abc1234 ·');
    expect(md).not.toContain('indicative only');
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

  it('warns when the difficulty is not Hard and when a run was cut off', () => {
    const md = renderMarkdown(
      assembleReport({ ...DEFAULT_BALANCE_ARGS, difficulty: 'normal', maxTicks: 100 }, BOTS, synthetic(), TIMING, { commit: null, dirty: false }),
    );
    expect(md).toContain('indicative only');
    expect(md).toContain('debug cut-off');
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
});
