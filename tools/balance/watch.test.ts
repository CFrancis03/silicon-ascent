import { describe, expect, it } from 'vitest';
import type { RunRecord } from './types';
import { PATTERNS, degenerateWatch, difficultyRates, doctrineLift, launchesPerYear, weakBotAlarm } from './watch';

function rec(bot: string, run: number, patch: Partial<RunRecord> = {}): RunRecord {
  return {
    bot,
    run,
    seed: run,
    botSeed: run,
    difficulty: 'hard',
    outcome: 'won',
    reason: 'marketCap',
    endTick: 2600,
    doctrines: [],
    tags: {},
    peakValuation: 1e9,
    peakAnnualRevenue: 1e8,
    cumulativeRevenue: 1e9,
    peakCash: 1e8,
    finalCash: 1e8,
    peakStaff: 200,
    milestones: { firstHire: 2, firstProduct: 10, firstMillionRevenue: 100, era: { '1': 0 } },
    purchasedCount: 80,
    acquiredNodes: 2,
    peakFulfillmentStaff: 40,
    productsLaunched: 12,
    maxLiveProducts: 6,
    medianProductLifeWeeks: 200,
    financingInflow: 5e7,
    operatingProfitCum: 5e8,
    loansTaken: 2,
    termSheetRequests: 4,
    priceChangesMaxPerYear: 3,
    hires: 300,
    fires: 20,
    valuationToRevenueAtWin: 8,
    marketCapHeld13: null,
    lowHostedFillLate: false,
    eraGoals: null,
    victory: null,
    events: { total: 0, byId: {} },
    actions: { dispatched: 1, rejected: 0, rejectedByType: {} },
    wallMs: 1,
    ...patch,
  };
}

const CTX = { nodeCount: 200 };

describe('degenerate-play watch', () => {
  it('"research everything" is an absolute count, so a bigger tree does not loosen it', () => {
    const everything = PATTERNS.find((p) => p.id === 'everything');
    expect(everything?.flag(rec('x', 0, { purchasedCount: 122 }), { nodeCount: 202 })).toBe(true);
    expect(everything?.flag(rec('x', 0, { purchasedCount: 122 }), { nodeCount: 300 })).toBe(true);
    expect(everything?.flag(rec('x', 0, { purchasedCount: 121 }), { nodeCount: 300 })).toBe(false);
    expect(everything?.rule).toBe('purchasedCount > 121');
  });

  it('flags each pattern on its trigger and nothing on a healthy win', () => {
    const flags = (r: RunRecord): string[] => PATTERNS.filter((p) => p.flag(r, CTX)).map((p) => p.id);
    expect(flags(rec('hardware', 0))).toEqual([]);
    expect(flags(rec('x', 0, { peakStaff: 4 }))).toEqual(['garage']);
    expect(flags(rec('x', 0, { peakFulfillmentStaff: 0 }))).toEqual(['garage']);
    expect(flags(rec('x', 0, { purchasedCount: 24 }))).toEqual(['notree']);
    expect(flags(rec('x', 0, { acquiredNodes: 41 }))).toEqual(['notree']);
    expect(flags(rec('x', 0, { purchasedCount: 121 }))).toEqual([]);
    expect(flags(rec('x', 0, { purchasedCount: 122 }))).toEqual(['everything']);
    expect(flags(rec('x', 0, { maxLiveProducts: 15, medianProductLifeWeeks: 20 }))).toEqual(['spam']);
    expect(flags(rec('x', 0, { productsLaunched: 300, medianProductLifeWeeks: 18 }))).toEqual(['spam']);
    expect(flags(rec('x', 0, { loansTaken: 21 }))).toEqual(['money']);
    expect(flags(rec('x', 0, { financingInflow: 6e8, operatingProfitCum: 1e8 }))).toEqual(['money']);
    expect(flags(rec('x', 0, { termSheetRequests: 201 }))).toEqual(['money']);
    expect(flags(rec('x', 0, { valuationToRevenueAtWin: 31 }))).toEqual(['churn']);
    expect(flags(rec('x', 0, { priceChangesMaxPerYear: 27 }))).toEqual(['churn']);
    expect(flags(rec('x', 0, { fires: 151 }))).toEqual(['churn']);
  });

  it('single-product spam is rate-based: long games with many long-lived products are not flagged', () => {
    const spam = PATTERNS.find((p) => p.id === 'spam');
    if (spam === undefined) throw new Error('no spam pattern');
    const flag = (patch: Partial<RunRecord>): boolean => spam.flag(rec('x', 0, patch), CTX);
    // Shapes from the 200-run Hard report (M8): hardware win 2.5/yr at the 12-product cap, 81-week lives;
    // platform win ~6/yr at 16 live, 27-week lives. Both used to trip `productsLaunched > 60`.
    expect(flag({ endTick: 2200, productsLaunched: 135, maxLiveProducts: 12, medianProductLifeWeeks: 81 })).toBe(false);
    expect(flag({ endTick: 2200, productsLaunched: 250, maxLiveProducts: 16, medianProductLifeWeeks: 27 })).toBe(false);
    // probe-spam: ~6 launches a year of 18-week products, few live at once (it goes bankrupt early).
    expect(flag({ endTick: 186, productsLaunched: 21, maxLiveProducts: 3, medianProductLifeWeeks: 18 })).toBe(true);
    // Rate boundary at 5/yr over 10 years; short-lived products are required for either clause.
    expect(flag({ endTick: 520, productsLaunched: 50, maxLiveProducts: 3, medianProductLifeWeeks: 20 })).toBe(true);
    expect(flag({ endTick: 520, productsLaunched: 49, maxLiveProducts: 3, medianProductLifeWeeks: 20 })).toBe(false);
    expect(flag({ endTick: 520, productsLaunched: 500, maxLiveProducts: 20, medianProductLifeWeeks: 26 })).toBe(false);
    // Many at once (≥ 15) of short-lived products still flags at a low rate.
    expect(flag({ endTick: 2600, productsLaunched: 60, maxLiveProducts: 15, medianProductLifeWeeks: 20 })).toBe(true);
    // A short run can't spike the rate: the denominator is at least one year.
    expect(flag({ endTick: 10, productsLaunched: 2, maxLiveProducts: 2, medianProductLifeWeeks: 5 })).toBe(false);
    expect(launchesPerYear({ endTick: 10, productsLaunched: 2 })).toBe(2);
  });

  it('warns at ≥ 10% flagged wins and fails probes winning ≥ 5%', () => {
    const records = [
      ...Array.from({ length: 10 }, (_, i) => rec('hardware', i, i === 0 ? { peakStaff: 3 } : {})),
      ...Array.from({ length: 20 }, (_, i) => rec('probe-spam', i, i === 0 ? {} : { outcome: 'lost', reason: 'bankruptcy' })),
      ...Array.from({ length: 30 }, (_, i) => rec('probe-money', i, { outcome: 'lost', reason: 'bankruptcy' })),
    ];
    const w = degenerateWatch(
      records,
      [
        { id: 'hardware', kind: 'strategy' },
        { id: 'probe-spam', kind: 'probe' },
        { id: 'probe-money', kind: 'probe' },
      ],
      CTX,
    );
    expect(w.rows[0]?.patterns.garage).toEqual({ flagged: 1, share: 0.1, warn: true });
    expect(w.warnings).toEqual(['hardware: 10% of wins flagged "Never-hire / garage forever"']);
    expect(w.probes.map((p) => [p.bot, p.winRate])).toEqual([
      ['probe-spam', 0.05],
      ['probe-money', 0],
    ]);
    expect(w.probeFails).toEqual(['probe-spam']);
  });
});

describe('weak-bot alarm', () => {
  const rates = (difficulty: string, winRate: number) =>
    difficultyRates(difficulty, 'f', 100, [
      { id: 'saas', kind: 'strategy', finished: 100, wins: Math.round(winRate * 100) },
      { id: 'random', kind: 'baseline', finished: 100, wins: 0 },
    ]);

  it('is OK when Normal ≥ 35% and ≥ Hard + 10 pp, WARN otherwise, NO DATA without Normal', () => {
    expect(weakBotAlarm(rates('normal', 0.5), rates('hard', 0.35))).toEqual([{ bot: 'saas', normal: 0.5, hard: 0.35, status: 'OK', note: '' }]);
    expect(weakBotAlarm(rates('normal', 0.3), rates('hard', 0.1))[0]?.status).toBe('WARN');
    expect(weakBotAlarm(rates('normal', 0.4), rates('hard', 0.35))[0]?.status).toBe('WARN');
    expect(weakBotAlarm(null, rates('hard', 0.35))[0]?.status).toBe('NO DATA');
    expect(weakBotAlarm(rates('normal', 0.5), null)[0]).toMatchObject({ status: 'OK', note: 'no Hard run saved' });
  });
});

describe('doctrine lift', () => {
  it("compares the carrier's pick rate in wins with all its runs", () => {
    const records = [
      rec('platform', 0, { doctrines: ['sw_open_source'] }),
      rec('platform', 1, { doctrines: ['sw_open_source'], outcome: 'lost', reason: 'bankruptcy' }),
      rec('platform', 2, { outcome: 'lost', reason: 'bankruptcy' }),
      rec('platform', 3, { outcome: 'lost', reason: 'bankruptcy' }),
    ];
    const [row] = doctrineLift(records, ['sw_open_source']);
    expect(row).toEqual({ doctrine: 'sw_open_source', carrier: 'platform', drawP: 0.7, runShare: 0.5, winShare: 1, lift: 2 });
  });
});
