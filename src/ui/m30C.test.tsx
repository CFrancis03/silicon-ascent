// M30 part C screens: investor relations, contract research, acquisition price walk, near miss, era ramp, dominance bar.
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, DIFFICULTY } from '../data/balance';
import { createGame, makeContext } from '../sim';
import type { GameState } from '../sim';
import { VictoryGuide } from './components/VictoryGuide';
import { effectiveBars, victoryRule } from './components/victoryRule';
import { dominanceSegments } from './dominanceDetail';
import { eraChangeText, eraRampPhrase } from './eraRamp';
import { nearMissView } from './nearMiss';
import { Finance } from './screens/Finance';
import { RivalDeals } from './screens/finance/RivalDeals';
import { useGameStore } from './store';
import { winRule } from './winSummary';
import { eraCostRamp } from '../sim';

const base = createGame({ seed: 7, difficulty: 'normal' });
const pub = { ipoTick: 0, shares: 1e6, marketCap: 1e9, sentiment: 1, trendRevenue: 0, trendMargin: 0, expectedRevenue: 0, expectedNetIncome: 0, buybackThisQuarter: 0, splits: 0 };

function load(g: GameState) {
  act(() => useGameStore.getState().loadGame(g));
}

beforeEach(() => {
  localStorage.clear();
  act(() => useGameStore.getState().quitToMenu());
});

describe('M30 L3 investor relations', () => {
  it('shows level, cost per week, settled lift, the decay and a tooltip rule when public', () => {
    load({ ...base, world: { ...base.world, era: 3 }, finance: { ...base.finance, stage: 'public', public: pub, valuation: 1e9, revenueEma: 1e6 } });
    render(<Finance />);
    const box = screen.getByTestId('ir-control');
    expect(box).toBeInTheDocument();
    expect(screen.getByTestId('ir-summary').textContent).toMatch(/Level \d+%.*costs .* a week.*settles at \+.*Stop paying and the lift halves about every \d+ weeks/);
  });

  it('is not shown while private', () => {
    load(base);
    render(<Finance />);
    expect(screen.queryByTestId('ir-control')).toBeNull();
  });
});

describe('M30 D15 contract research', () => {
  const LAB_ERA = BALANCE.research.contract.minEra;
  it('says which era it opens in and hides the controls before', () => {
    load({ ...base, world: { ...base.world, era: LAB_ERA - 1 } });
    render(<Finance />);
    expect(screen.getByTestId('contract-research-locked')).toHaveTextContent(`opens in era ${String(LAB_ERA)}`);
    expect(screen.queryByLabelText('Contract research budget')).toBeNull();
  });

  it('from its era shows the controls and the price and ceiling line', () => {
    const g = { ...base, world: { ...base.world, era: LAB_ERA }, company: { ...base.company, cash: 1e7, rpRate: { ...base.company.rpRate, software: 20 } } };
    load(g);
    render(<Finance />);
    expect(screen.getByLabelText('Contract research budget')).toBeInTheDocument();
    expect(screen.getByTestId('contract-research-price').textContent).toMatch(/per RP at this budget against .* in-house.*at most .* RP\/wk/);
    // M35: no revenue, so the labs are priced on researcher pay.
    expect(screen.getByTestId('contract-research-basis').textContent).toMatch(/^Priced on researcher pay: at least 3(\.0)?x/);
  });

  it('a big company sees the size price line (M35): half the ceiling costs a share of revenue', () => {
    const g = {
      ...base,
      world: { ...base.world, era: LAB_ERA },
      finance: { ...base.finance, revenueEma: 2e9 },
      company: { ...base.company, cash: 1e12, contractResearch: { ...base.company.contractResearch, budget: 1e8 }, rpRate: { ...base.company.rpRate, software: 20 } },
    };
    load(g);
    render(<Finance />);
    expect(screen.getByTestId('contract-research-basis').textContent).toMatch(
      new RegExp(`^Priced on your size: half the ceiling \\(\\+[\\d.]+ RP/wk\\) costs ${String(BALANCE.research.contract.halfCeilingShare * 100)}% of revenue \\(\\$[\\d.]+[kMBT]?/wk\\)\\. This budget is [\\d.]+% of revenue and fills \\d+% of the ceiling\\.$`),
    );
  });
});

describe('M30 D6 acquisition price walk', () => {
  it('shows full price, stake discount, their cash netted off, cash needed and the loan answer', () => {
    const g0 = createGame({ seed: 8, difficulty: 'normal' });
    const g: GameState = {
      ...g0,
      company: { ...g0.company, cash: 1e6 },
      rivals: g0.rivals.map((r) => ({ ...r, valuation: 4e9, cash: 5e8 })),
      research: { ...g0.research, unlocked: { ...g0.research.unlocked, features: [...g0.research.unlocked.features, 'acquisitions'] } },
    };
    render(<RivalDeals g={g} ctx={makeContext(g)} />);
    const line = screen.getAllByTestId(/^deal-price-/)[0] as HTMLElement;
    expect(line.textContent).toMatch(/Full price \$[\d.]+[kMBT]?.*less their cash.*needed/);
    expect(line.textContent).toMatch(/loan|credit room|cash covers/i);
  });
});

describe('M30 L2 near miss', () => {
  it('reports the peak, the closest path and the bonus', () => {
    const g: GameState = { ...base, world: { ...base.world, era: 5 }, victory: { ...base.victory, stats: { ...base.victory.stats, peakProgress: 0.75 } } };
    const v = nearMissView(g);
    expect(v.peak).toBe(0.75);
    expect(v.bonus).toBeCloseTo(BALANCE.victory.score.nearMissPts * 0.5, 5);
    expect(v.text).toMatch(/Furthest toward a win: 75% of a path at your peak/);
    expect(v.text).toMatch(/closest now: /);
  });

  it('shows on the Victory guide', () => {
    load({ ...base, world: { ...base.world, era: 5 }, victory: { ...base.victory, stats: { ...base.victory.stats, peakProgress: 0.6 } } });
    render(<VictoryGuide g={useGameStore.getState().game as GameState} />);
    expect(screen.getByTestId('near-miss').textContent).toMatch(/Furthest toward a win: 60%/);
    expect(within(screen.getByTestId('near-miss')).getByText(/near-miss points/)).toBeInTheDocument();
  });

  it('says the bonus starts later when the peak is under the threshold', () => {
    expect(nearMissView(base).text).toMatch(/bonus starts at 50%/);
  });
});

describe('M30 E2 era ramp wording', () => {
  it('reads "pay rises N% over the next M weeks"', () => {
    const g: GameState = { ...base, world: { ...base.world, era: 2 }, company: { ...base.company, wageIndex: 1 } };
    const ramp = eraCostRamp(g, 3);
    const text = eraRampPhrase(ramp, (n) => `$${String(Math.round(n))}`);
    expect(text).toMatch(/pay rises \d+% over the next \d+ weeks?/);
  });

  it('gives the era-change note in that form', () => {
    const next: GameState = { ...base, world: { ...base.world, era: 3 }, company: { ...base.company, wageIndex: 1 } };
    const note = eraChangeText({ ...base, world: { ...base.world, era: 2 } }, next, (n) => `$${String(Math.round(n))}`);
    expect(note).toMatch(/^Era 3 costs: pay rises \d+% over the next \d+ weeks/);
    expect(eraChangeText(next, next, String)).toBeNull();
  });
});

describe('M30 L12 dominance bar follows the difficulty', () => {
  it('victoryRule, winRule and the segment detail use the adjusted bar', () => {
    const g = createGame({ seed: 7, difficulty: 'normal' });
    const orig = DIFFICULTY.normal.dominanceBarMult;
    try {
      (DIFFICULTY.normal as { dominanceBarMult?: number }).dominanceBarMult = 0.8;
      const bar = BALANCE.victory.dominance.share * 0.8;
      expect(effectiveBars(g).dominanceShare).toBeCloseTo(bar, 6);
      expect(victoryRule('dominance', g)).toContain(`${String(Math.round(bar * 100))}% market share`);
      expect(winRule('dominance', g)).toContain(`${String(Math.round(bar * 100))}% share`);
      expect(dominanceSegments(g)[0]?.need).toBeCloseTo(bar, 6);
    } finally {
      (DIFFICULTY.normal as { dominanceBarMult?: number }).dominanceBarMult = orig;
    }
  });
});
