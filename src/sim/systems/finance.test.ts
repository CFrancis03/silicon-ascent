// Finance (docs/specs/finance.md §8): valuation, dilution, investor targets, firing, loans, covenants,
// earnings, IPO, buybacks, effects, save round-trip, determinism and immutability.
import { describe, expect, it } from 'vitest';
import { gameData } from '../../data';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { applyFinanceEffect } from '../financeEffects';
import { fundingOptions, financeSummary, ipoEligibility } from '../financeSelectors';
import { applyAction, createGame, deserialize, makeContext, serialize, step } from '../index';
import { eraScale } from '../scale';
import { TEST_DATA, assertPlainJson, deepFreeze, useNeutralNormalDifficulty } from '../test-utils';
import type { Action, Balance, Difficulty, FinanceState, FundingRound, GameData, GameState, Loan, PublicState, TermSheet, TickContext } from '../types';
import { playerFundamental, playerValuation, quarterFracOf, valuationOf } from '../valuation';
import { financeSystem } from './finance';
import { victorySystem } from './victory';

// These formula tests were written for a Normal row of all 1s (economy.md §9: M22 retuned Normal).
useNeutralNormalDifficulty();

const B = BALANCE.finance;
const ZERO_BURN = { salaries: 0, rent: 0, compute: 0, other: 0, contracts: 0, total: 0 };
/** No listing cost and a frozen sentiment walk, so earnings reactions are exact. */
const EXACT: Balance = { ...BALANCE, finance: { ...BALANCE.finance, stockVol: 0, sentimentRevert: 0, ipo: { ...BALANCE.finance.ipo, publicCost: 0 } } };
const ROUND: FundingRound = { roundId: 'seed', tick: 0, raised: 1, preMoney: 1, postMoney: 2, dilution: 0.1, down: false };

/** A quiet company: no staff costs, $1M cash, no revenue (finance tests drive the flows directly). */
function base(difficulty: Difficulty = 'normal', balance: Balance = BALANCE): GameState {
  const s = createGame({ seed: 3, difficulty }, TEST_DATA, balance);
  return { ...s, company: { ...s.company, burn: ZERO_BURN, cash: 1e6 } };
}

/** TEST_DATA plus the real content events, so finance's reactive events (earnings_call, board_ultimatum) can queue. */
const FIN_DATA: GameData = { ...TEST_DATA, events: gameData.events };
const ctxOf = (s: GameState, balance: Balance = BALANCE): TickContext => makeContext(s, FIN_DATA, balance);
const withFin = (s: GameState, patch: Partial<FinanceState>): GameState => ({ ...s, finance: { ...s.finance, ...patch } });
const withCo = (s: GameState, patch: Partial<GameState['company']>): GameState => ({ ...s, company: { ...s.company, ...patch } });
/** Weekly revenue r booked by the market, with the EMA already at r (steady state). */
const earning = (s: GameState, r: number): GameState => withFin(withCo(s, { revenueLastWeek: r }), { revenueEma: r });

function weeks(s: GameState, n: number, ctx: TickContext): GameState {
  let out = s;
  for (let k = 0; k < n; k++) out = { ...financeSystem(out, ctx), tick: out.tick + 1 };
  return out;
}

function pub(over: Partial<PublicState> = {}): PublicState {
  return {
    ipoTick: 0,
    shares: 1e6,
    marketCap: 1e8,
    sentiment: 1,
    trendRevenue: 100,
    trendMargin: 0.1,
    expectedRevenue: 100,
    expectedNetIncome: 10,
    buybackThisQuarter: 0,
    splits: 0,
    ...over,
  };
}

function loan(over: Partial<Loan> = {}): Loan {
  return { id: 'loan-1', principal: 104_000, original: 104_000, rateAnnual: 0.1, termWeeks: 52, takenTick: 0, calledDueTick: null, ...over };
}

/** events.queue as the events engine will provide it (finance pushes reactive events there). */
function withQueue(s: GameState): GameState {
  return { ...s, events: { ...s.events, queue: [] } };
}
const queued = (s: GameState): { eventId: string; params: { amount: number | null; rivalId: string | null } }[] =>
  (s.events as unknown as { queue: { eventId: string; params: { amount: number | null; rivalId: string | null } }[] }).queue;

// --- §8.1 valuation ------------------------------------------------------------------------------------------

describe('§8.1 valuation', () => {
  const v = (over: Partial<Parameters<typeof valuationOf>[0]> = {}, macro = 1) =>
    valuationOf({ revenueEma: 100_000, revQ: [], quarterFrac: 0, investorRep: 50, netMargin: 0, cash: 1e6, debt: 0, techs: 0, liveProducts: 0, ...over }, 1, macro, BALANCE);

  it('revenue 100k/wk at the base multiple plus cash; rep and growth adjust the multiple', () => {
    expect(v().fundamental).toBeCloseTo(5.2e6 * 4.5 + 1e6, 3);
    expect(v().netCash).toBe(1e6);
    expect(v({ investorRep: 100 }).multiple / v().multiple).toBeCloseTo(1.3, 9);
    expect(v({ revQ: [50_000, 60_000, 70_000, 80_000, 90_000] }).growthAdj).toBeCloseTo(1.8, 9);
    expect(v({ revQ: [50_000] }).growth).toBe(0); // one close: the growth term has not started to phase in
    expect(v({ revQ: [50_000, 60_000, 70_000, 80_000] }).growthAdj).toBeCloseTo(1 + 0.5 * 1.0 * 0.8, 9); // 3 of 4 quarters: half weight
    expect(v({}, 0.5).multiple).toBeCloseTo(v().multiple / 2, 9);
    expect(v({}, 0.5).macro).toBe(0.5);
  });

  it('player and rival valuations agree on identical inputs (player margin and debt are real)', () => {
    const s0 = base();
    const revQ = [40_000, 42_000, 45_000, 47_000, 49_000];
    const q = { endTick: 12, weeks: 13, revenue: 650_000, cogs: 0, opex: 0, interest: 0, netIncome: 65_000, surprise: null };
    const s = {
      ...withFin(withCo(s0, { cash: 2e6 }), { revenueEma: 50_000, revQ, quarters: [q], loans: [loan({ principal: 300_000 })] }),
      research: { ...s0.research, purchasedCount: 7 },
    };
    // What a rival with the same numbers passes to valuationOf (rivals.md §3.9, plus its debt).
    const asRival = valuationOf(
      { revenueEma: 50_000, revQ, quarterFrac: quarterFracOf(s.tick, BALANCE), investorRep: s.company.reputation.investor, netMargin: 0.1, cash: 2e6, debt: 300_000, techs: 7, liveProducts: 0 },
      s.world.era,
      1,
      BALANCE,
    );
    expect(playerFundamental(s, BALANCE)).toEqual(asRival);
    expect(asRival.marginAdj).toBeCloseTo(1.05, 9);
    expect(asRival.netCash).toBe(1.7e6);
    // The finance step marks finance.valuation with exactly this formula (private company).
    const out = financeSystem(earning(s, 50_000), ctxOf(s));
    expect(out.finance.valuation).toBeCloseTo(playerFundamental(out, BALANCE).fundamental, 6);
    expect(playerValuation(out)).toBe(out.finance.valuation);
  });
});

// --- §8.2 funding rounds & dilution --------------------------------------------------------------------------

describe('§8.2 dilution and term sheets', () => {
  const sheet = (over: Partial<TermSheet> = {}): TermSheet => ({
    roundId: 'seriesA',
    preMoney: 4e6,
    minRaise: 0.5e6,
    maxRaise: 4e6 / 3,
    stepUp: 2,
    targetWeeks: 104,
    down: false,
    expiresTick: 10,
    ...over,
  });

  it('pre 4M, raise 1M → dilution 0.2, equity 0.8, Series A target 5M × 2 / 4.5 in 104 weeks', () => {
    const s = withFin(base(), { termSheet: sheet() });
    const r = applyAction(s, { type: 'acceptTermSheet', amount: 1e6 }, ctxOf(s));
    expect(r.error).toBeNull();
    const f = r.state.finance;
    expect(f.founderEquity).toBeCloseTo(0.8, 12);
    expect(f.rounds).toEqual([{ roundId: 'seriesA', tick: s.tick, raised: 1e6, preMoney: 4e6, postMoney: 5e6, dilution: 0.2, down: false }]);
    expect(f.targets).toHaveLength(1);
    expect(f.targets[0]?.annualRevenue).toBeCloseTo((5e6 * 2) / 4.5, 6);
    expect(f.targets[0]?.dueTick).toBe(s.tick + 104);
    expect(f.stage).toBe('seriesA');
    expect(f.termSheet).toBeNull();
    expect(f.lastPostMoney).toBe(5e6);
    expect(r.state.company.cash).toBeCloseTo(1e6 + 1e6 * (1 - B.roundFee), 6);
    expect(r.state.company.reputation.investor).toBe(s.company.reputation.investor + B.upRoundRep);
  });

  it('a down round dilutes × 1.3 (equity 0.74), costs reputation, board pressure and morale', () => {
    const s = withFin(base(), { termSheet: sheet({ down: true }) });
    const out = applyAction(s, { type: 'acceptTermSheet', amount: 1e6 }, ctxOf(s)).state;
    expect(out.finance.founderEquity).toBeCloseTo(0.74, 12);
    expect(out.company.reputation.investor).toBe(s.company.reputation.investor - B.downRoundRep);
    expect(out.finance.boardPressure).toBeCloseTo(B.downRoundPressure, 12); // the new round creates the board
    expect(out.company.winsLosses).toBe(-B.downRoundMorale);
    // Hard: pressure × boardPressureMult.
    const hard = withFin(base('hard'), { termSheet: sheet({ down: true }) });
    expect(applyAction(hard, { type: 'acceptTermSheet', amount: 1e6 }, ctxOf(hard)).state.finance.boardPressure).toBeCloseTo(
      B.downRoundPressure * DIFFICULTY.hard.boardPressureMult,
      12,
    );
  });

  it('amounts outside [minRaise, maxRaise] and missing sheets are rejected without changes', () => {
    const s = withFin(base(), { termSheet: sheet() });
    const ctx = ctxOf(s);
    for (const amount of [0.1e6, 2e6, Number.NaN]) {
      const r = applyAction(s, { type: 'acceptTermSheet', amount }, ctx);
      expect(r.error).not.toBeNull();
      expect(r.state).toBe(s);
    }
    expect(applyAction(base(), { type: 'acceptTermSheet', amount: 1e6 }, ctx).error).toMatch(/no term sheet/i);
  });

  it('requestTermSheet: validation, terms from the valuation, pitch cost, one open sheet', () => {
    const s = base();
    const ctx = ctxOf(s);
    // Series A needs revenue; the state is untouched on error.
    const a = applyAction(s, { type: 'requestTermSheet', roundId: 'seriesA' }, ctx);
    expect(a.error).toMatch(/annual revenue/);
    expect(a.state).toBe(s);
    expect(applyAction(s, { type: 'requestTermSheet', roundId: 'nope' as never }, ctx).error).toMatch(/Unknown/);
    const r = applyAction(s, { type: 'requestTermSheet', roundId: 'angel' }, ctx);
    expect(r.error).toBeNull();
    const t = r.state.finance.termSheet as TermSheet;
    expect(t.preMoney / s.finance.valuation).toBeGreaterThan(0.6);
    expect(t.preMoney / s.finance.valuation).toBeLessThan(1.4);
    expect(t.maxRaise).toBeCloseTo((t.preMoney * 0.15) / 0.85, 6);
    expect(t.minRaise).toBeCloseTo(B.minRaiseFrac * t.maxRaise, 6);
    expect(t.expiresTick).toBe(s.tick + B.termSheetWeeks);
    expect(r.state.company.cash).toBe(s.company.cash - B.pitchCost);
    expect(applyAction(r.state, { type: 'requestTermSheet', roundId: 'seed' }, ctx).error).toMatch(/already on the table/);
    // Accepted: the same round can't be raised again, the next one waits minRoundGap weeks.
    const took = applyAction(r.state, { type: 'acceptTermSheet', amount: t.maxRaise }, ctx).state;
    expect(applyAction(took, { type: 'requestTermSheet', roundId: 'angel' }, ctx).error).toMatch(/already raised/);
    expect(applyAction(took, { type: 'requestTermSheet', roundId: 'seed' }, ctx).error).toMatch(/wait/);
    const later = { ...took, tick: took.tick + B.minRoundGap };
    expect(applyAction(later, { type: 'requestTermSheet', roundId: 'seed' }, ctx).error).toBeNull();
  });

  it('declining costs reputation and a cooldown; an unanswered sheet expires into the same cooldown', () => {
    const s = withFin(base(), { termSheet: sheet({ roundId: 'angel', expiresTick: 2 }) });
    const ctx = ctxOf(s);
    const d = applyAction(s, { type: 'declineTermSheet' }, ctx).state;
    expect(d.finance.termSheet).toBeNull();
    expect(d.company.reputation.investor).toBe(s.company.reputation.investor - B.declineRep);
    expect(d.finance.termSheetCooldownUntil).toBe(s.tick + B.declineCooldown);
    expect(applyAction(d, { type: 'requestTermSheet', roundId: 'angel' }, ctx).error).toMatch(/won't take a meeting/);
    const expired = weeks(s, 3, ctx);
    expect(expired.finance.termSheet).toBeNull();
    expect(expired.finance.termSheetCooldownUntil).toBe(2 + B.declineCooldown);
    expect(expired.company.reputation.investor).toBe(s.company.reputation.investor);
  });

  it('fundingOptions quotes every later round; difficulty scales the pre-money only', () => {
    const n = base('normal');
    const h = base('hard');
    const on = fundingOptions(n, ctxOf(n));
    const oh = fundingOptions(h, ctxOf(h));
    expect(on.rounds.map((r) => r.roundId)).toEqual(['angel', 'seed', 'seriesA', 'seriesB', 'seriesC', 'seriesD']);
    expect(on.rounds[0]?.available).toBe(true);
    expect(on.rounds[2]?.available).toBe(false);
    expect(on.rounds[2]?.reason).toMatch(/revenue/);
    expect(oh.rounds[0]?.preMoney).toBeCloseTo((on.rounds[0]?.preMoney ?? 0) * DIFFICULTY.hard.fundingValuationMult, 6);
    expect(on.rounds[0]?.dilutionAtMax).toBeCloseTo(0.15, 9);
    expect(on.rounds[0]?.equityAfterMax).toBeCloseTo(0.85, 9);
    expect(fundingOptions(withFin(n, { stage: 'public', public: pub() }), ctxOf(n)).rounds).toEqual([]);
  });
});

// --- §8.3 investor targets -----------------------------------------------------------------------------------

describe('§8.3 investor targets', () => {
  const due = (s: GameState, rounds: FundingRound[]): GameState =>
    earning(withFin(s, { rounds, targets: [{ roundId: 'seed', annualRevenue: 10e6, dueTick: s.tick }] }), 6e6 / 52);

  it('missing 10M with 6M: shortfall 0.4 → pressure +10 × M × diff, investor rep −4, target removed', () => {
    const s = due(base(), [ROUND]);
    const out = financeSystem(s, ctxOf(s));
    expect(out.finance.boardPressure).toBeCloseTo(B.targetMissPressure * 0.4, 9);
    expect(out.company.reputation.investor).toBeCloseTo(s.company.reputation.investor - B.targetMissRep * 0.4, 9);
    expect(out.finance.targets).toEqual([]);
    const brutal = due(base('brutal'), [ROUND]);
    expect(financeSystem(brutal, ctxOf(brutal)).finance.boardPressure).toBeCloseTo(10 * DIFFICULTY.brutal.boardPressureMult, 9);
  });

  it('no board (bootstrap): pressure unchanged, reputation still drops', () => {
    const s = due(base(), []);
    const out = financeSystem(s, ctxOf(s));
    expect(out.finance.boardPressure).toBe(0);
    expect(out.company.reputation.investor).toBeCloseTo(s.company.reputation.investor - 4, 9);
  });

  it('a met target earns reputation and relieves pressure; future targets wait', () => {
    const s0 = withFin(base(), {
      rounds: [ROUND],
      boardPressure: 30,
      targets: [
        { roundId: 'seed', annualRevenue: 5e6, dueTick: 0 },
        { roundId: null, annualRevenue: 1e9, dueTick: 50 },
      ],
    });
    const s = earning(s0, 6e6 / 52);
    const out = financeSystem(s, ctxOf(s));
    expect(out.finance.boardPressure).toBeCloseTo(30 - B.pressureDecay - B.targetHitRelief, 9);
    expect(out.company.reputation.investor).toBe(s.company.reputation.investor + B.targetHitRep);
    expect(out.finance.targets).toEqual([{ roundId: null, annualRevenue: 1e9, dueTick: 50 }]);
  });
});

// --- §8.4 firing -----------------------------------------------------------------------------------------------

describe('§8.4 firing boundary', () => {
  const at = (pressure: number, equity: number): GameState => withFin(base(), { boardPressure: pressure, founderEquity: equity, rounds: [ROUND] });

  it('pressure 100 & equity 0.49 → lost/fired; equity 0.50 or pressure 99.9 → running', () => {
    const s = at(100, 0.49);
    const fired = victorySystem(s, ctxOf(s));
    expect(fired.status).toBe('lost');
    expect(fired.outcome).toEqual({ kind: 'defeat', reason: 'fired', tick: s.tick });
    expect(victorySystem(at(100, 0.5), ctxOf(s)).status).toBe('running');
    expect(victorySystem(at(99.9, 0.49), ctxOf(s)).status).toBe('running');
  });

  it('a missed target that maxes the meter fires a minority founder in the same week (decay runs first)', () => {
    const s0 = withFin(at(95, 0.4), { targets: [{ roundId: 'seed', annualRevenue: 10e6, dueTick: 0 }] });
    const s = earning(s0, 0);
    const out = step(s, [], ctxOf(s));
    expect(out.finance.boardPressure).toBe(B.maxPressure);
    expect(out.outcome).toEqual({ kind: 'defeat', reason: 'fired', tick: 0 });
    expect(financeSummary(s, ctxOf(s)).board.firingPossible).toBe(true);
  });

  it('the ultimatum is queued once pressure passes ultimatumAt without control, then cools down', () => {
    const s = withQueue(at(B.ultimatumAt + 5, 0.45));
    const ctx = ctxOf(s);
    const out = financeSystem(s, ctx);
    expect(queued(out).map((q) => q.eventId)).toEqual(['board_ultimatum']);
    expect(out.finance.ultimatumCooldownUntil).toBe(s.tick + B.ultimatumCooldown);
    expect(queued(financeSystem({ ...out, tick: out.tick + 1 }, ctx))).toHaveLength(1);
    expect(queued(financeSystem(withFin(s, { founderEquity: 0.6 }), ctx))).toHaveLength(0);
  });
});

// --- §8.5 loans ----------------------------------------------------------------------------------------------------

describe('§8.5 loans', () => {
  it('104,000 at 10% over 52 weeks: interest 200 then falling, principal 2,000/wk, ≈ 5,300 interest in total', () => {
    const s = withFin(base(), { loans: [loan()] });
    const ctx = ctxOf(s);
    let cur = s;
    let interest = 0;
    for (let k = 0; k < 52; k++) {
      cur = { ...financeSystem(cur, ctx), tick: cur.tick + 1 };
      if (k === 0) {
        expect(cur.finance.interestLastWeek).toBeCloseTo(200, 9);
        expect(cur.finance.loans[0]?.principal).toBeCloseTo(102_000, 6);
        expect(cur.company.cash).toBeCloseTo(1e6 - 2_200, 6);
      }
      interest += cur.finance.interestLastWeek;
    }
    expect(cur.finance.loans).toEqual([]);
    expect(interest).toBeCloseTo(5_300, 6);
    expect(cur.company.cash).toBeCloseTo(1e6 - 104_000 - 5_300, 4);
    // Interest is an expense in the quarter ledger; principal is not.
    expect(cur.finance.quarters.reduce((a, q) => a + q.interest, 0) + cur.finance.quarter.interest).toBeCloseTo(5_300, 6);
  });

  it('takeLoan prices by reputation and macro, enforces terms and the credit limit; repayLoan charges the penalty', () => {
    const s = earning(base(), 100_000);
    const ctx = ctxOf(s);
    const limit = 100_000 * 52 * BALANCE.finance.loans.creditMult;
    expect(applyAction(s, { type: 'takeLoan', amount: 1_000, termWeeks: 30 }, ctx).error).toMatch(/terms/);
    expect(applyAction(s, { type: 'takeLoan', amount: limit * 1.01, termWeeks: 52 }, ctx).error).toMatch(/credit limit/);
    const r = applyAction(s, { type: 'takeLoan', amount: limit, termWeeks: 156 }, ctx);
    expect(r.error).toBeNull();
    const l = r.state.finance.loans[0] as Loan;
    const rep = s.company.reputation.investor / 100;
    expect(l.rateAnnual).toBeCloseTo(0.08 + 0.08 * (1 - rep), 12);
    expect(r.state.company.cash).toBe(s.company.cash + limit);
    expect(applyAction(r.state, { type: 'takeLoan', amount: 1, termWeeks: 52 }, ctx).error).toMatch(/credit limit/);
    // A credit crunch shrinks the limit (world.macro.credit) and lifts the rate (rateAdd).
    const crunch = { ...s, world: { ...s.world, macro: { ...s.world.macro, credit: 0.5, rateAdd: 0.03 } } };
    expect(applyAction(crunch, { type: 'takeLoan', amount: limit * 0.6, termWeeks: 52 }, ctx).error).toMatch(/credit limit/);
    const c = applyAction(crunch, { type: 'takeLoan', amount: limit * 0.4, termWeeks: 52 }, ctx).state.finance.loans[0] as Loan;
    expect(c.rateAnnual).toBeCloseTo(l.rateAnnual + 0.03, 12);
    // Early repayment: principal down by the amount, cash down by amount × 1.02.
    const p = applyAction(r.state, { type: 'repayLoan', loanId: l.id, amount: 10_000 }, ctx).state;
    expect(p.finance.loans[0]?.principal).toBe(limit - 10_000);
    expect(p.company.cash).toBeCloseTo(r.state.company.cash - 10_200, 6);
    const all = applyAction(p, { type: 'repayLoan', loanId: l.id, amount: 1e12 }, ctx);
    expect(all.error).toBeNull();
    expect(all.state.finance.loans).toEqual([]);
    expect(applyAction(withCo(r.state, { cash: 100 }), { type: 'repayLoan', loanId: l.id, amount: 10_000 }, ctx).error).toMatch(/penalty/);
  });
});

// --- §8.6 covenants -------------------------------------------------------------------------------------------------

describe('§8.6 covenants', () => {
  /** Public, $1M of debt, weekly burn 10k; at the quarter-close tick `t` with the given cash. */
  const closing = (s: GameState, t: number, cash: number): GameState => ({ ...withCo(s, { cash }), tick: t });
  const setup = (): GameState =>
    earning(withCo(withFin(base(), { public: pub(), stage: 'public', loans: [loan({ principal: 1e6, original: 1e6, termWeeks: 260 })] }), { burn: { ...ZERO_BURN, total: 10_000 } }), 20_000);

  it('two failing quarter closes in a row: waiver fee each time, then every loan is called 13 weeks out', () => {
    const s = setup();
    const ctx = ctxOf(s, EXACT);
    const q1 = financeSystem(closing(s, 12, 50_000), ctx);
    const debt1 = q1.finance.loans[0]?.principal ?? 0;
    expect(q1.finance.covenantBreaches).toBe(1);
    expect(q1.finance.loans[0]?.calledDueTick).toBeNull();
    expect(50_000 + 20_000 - 10_000 - q1.finance.interestLastWeek - 1e6 / 260 - q1.company.cash).toBeCloseTo(B.loans.waiverFee * debt1, 6);
    expect(q1.finance.boardPressure).toBeGreaterThan(0);
    const q2 = financeSystem(closing(q1, 25, 50_000), ctx);
    expect(q2.finance.covenantBreaches).toBe(2);
    expect(q2.finance.loans[0]?.calledDueTick).toBe(25 + B.loans.callWeeks);
    // At the call date the whole principal is paid and the loan is gone.
    const called = financeSystem(closing(q2, 25 + B.loans.callWeeks, 5e6), ctx);
    expect(called.finance.loans).toEqual([]);
    expect(called.company.cash).toBeLessThan(5e6 - 0.9e6);
  });

  it('a passing quarter in between resets the count', () => {
    const s = setup();
    const ctx = ctxOf(s, EXACT);
    const q1 = financeSystem(closing(s, 12, 50_000), ctx);
    const ok = financeSystem(closing(q1, 25, 1e6), ctx);
    expect(ok.finance.covenantBreaches).toBe(0);
    const q3 = financeSystem(closing(ok, 38, 50_000), ctx);
    expect(q3.finance.covenantBreaches).toBe(1);
    expect(q3.finance.loans[0]?.calledDueTick).toBeNull();
  });
});

// --- §8.7 earnings ------------------------------------------------------------------------------------------------------

describe('§8.7 earnings vs expectations', () => {
  /** Public at the quarter-close tick with the running quarter already booked (no flows this week). */
  const closingQuarter = (revenue: number, netIncome: number): GameState => {
    const s = withQueue(withFin(base('normal', EXACT), { public: pub({ sentiment: 1 }), stage: 'public' }));
    return {
      ...withFin(s, { quarter: { weeks: 12, revenue, cogs: 0, opex: 0, interest: 0, netIncome }, quarters: [] }),
      tick: 12,
    };
  };

  it('beat by 10%: sentiment × e^0.1 (beats count half, M27 §4), relief and reputation; earnings_call queued with amount 10', () => {
    const s = closingQuarter(110, 10);
    const out = financeSystem(s, ctxOf(s, EXACT));
    expect(out.finance.public?.sentiment).toBeCloseTo(Math.exp(B.surpriseKBeat * 0.1), 12);
    expect(out.finance.quarters.at(-1)?.surprise).toBeCloseTo(0.1, 12);
    expect(out.company.reputation.investor).toBe(s.company.reputation.investor + B.earningsBeatRep);
    expect(queued(out)).toHaveLength(1);
    expect(queued(out)[0]).toMatchObject({ eventId: 'earnings_call', params: { rivalId: null, employeeId: null, productId: null, amount: 10 }, queuedTick: 12 });
    // Next expectations (M27 §4): one close of history, so g4 = 0 and the street expects half the era-1 market pace;
    // this is the first close since the IPO (ipoTick 0), so the honeymoon bar is 95% of trend; trailing margin 10/110.
    const trend = 110 * (1 + (B.guidance.anchor[0] ?? 0) / 2);
    expect(out.finance.public?.trendRevenue).toBeCloseTo(trend, 9);
    expect(out.finance.public?.expectedRevenue).toBeCloseTo(trend * B.guidance.ipoGuide, 9);
    expect(out.finance.public?.expectedNetIncome).toBeCloseTo((trend * B.guidance.ipoGuide * 10) / 110, 9);
    expect(out.finance.public?.buybackThisQuarter).toBe(0);
    // M27 §2: sentiment multiplies the operating value only.
    const p = out.finance.valuationParts;
    expect(out.finance.valuation).toBeCloseTo(p.operating * Math.exp(0.1) + p.cashValue - p.debt, 3);
  });

  it('the results line splits revenue and net income, and a revenue beat can still be a miss (M24 F10)', () => {
    const s = closingQuarter(102, -10);
    const out = financeSystem(s, ctxOf(s, EXACT));
    const line = out.log.find((l) => l.text.startsWith('Quarterly results'));
    expect(line?.kind).toBe('bad');
    expect(line?.text).toMatch(/missed expectations by 18\.0% overall/);
    expect(line?.text).toMatch(/Revenue .* vs .* expected \(\+2\.0%\)/);
    expect(line?.text).toMatch(/net income .* vs .* expected \(-20\.0% of expected revenue/);
    const good = financeSystem(closingQuarter(110, 10), ctxOf(s, EXACT)).log.find((l) => l.text.startsWith('Quarterly results'));
    expect(good?.kind).toBe('good');
    expect(good?.text).toMatch(/beat expectations by 10\.0% overall/);
  });

  it('the summary carries the last quarter, the quarter-to-date weeks and the guidance trend (M24 F10)', () => {
    const closed = financeSystem(closingQuarter(110, 10), ctxOf(closingQuarter(110, 10), EXACT));
    const st = financeSummary(closed, ctxOf(closed, EXACT)).stock;
    expect(st?.lastQuarter).toMatchObject({ revenue: 110, netIncome: 10 });
    expect(st?.lastQuarter?.surprise).toBeCloseTo(0.1, 12);
    expect(st?.weeksPerQuarter).toBe(13);
    expect(st?.trendRevenue).toBeCloseTo(110 * (1 + (B.guidance.anchor[0] ?? 0) / 2), 9);
  });

  it('miss by 10%: pressure +12, sentiment × e^−0.2, amount −10', () => {
    const s = closingQuarter(90, 10);
    const out = financeSystem(s, ctxOf(s, EXACT));
    expect(out.finance.public?.sentiment).toBeCloseTo(Math.exp(-0.2), 12);
    expect(out.finance.boardPressure).toBeCloseTo(B.earningsMissPressure, 12);
    expect(out.company.reputation.investor).toBe(s.company.reputation.investor - B.earningsMissRep);
    expect(queued(out)[0]?.params.amount).toBe(-10);
  });

  it('guidance choices set the next expectations; hype raises the bar', () => {
    const s = withFin(base(), { public: pub({ trendRevenue: 1000, trendMargin: 0.1 }) });
    const ctx = ctxOf(s);
    const hype = applyFinanceEffect(s, { kind: 'guidance', revenueMult: 1.1, marginDelta: 0.02 }, ctx).finance.public as PublicState;
    expect(hype.expectedRevenue).toBeCloseTo(1100, 9);
    expect(hype.expectedNetIncome).toBeCloseTo(1100 * 0.12, 9);
    const cons = applyFinanceEffect(s, { kind: 'guidance', revenueMult: 0.95, marginDelta: 0 }, ctx).finance.public as PublicState;
    expect(cons.expectedRevenue).toBeCloseTo(950, 9);
    // Private companies ignore stock effects.
    const priv = base();
    expect(applyFinanceEffect(priv, { kind: 'guidance', revenueMult: 1.1, marginDelta: 0 }, ctx)).toBe(priv);
    expect(applyFinanceEffect(priv, { kind: 'sentiment', mult: 0.9 }, ctx)).toBe(priv);
    const down = applyFinanceEffect(s, { kind: 'sentiment', mult: 0.9 }, ctx).finance;
    expect(down.public?.sentiment).toBeCloseTo(0.9, 12);
    // M27 §2: re-marked from the stored operating value at today's cash; sentiment never multiplies cash.
    const p = s.finance.valuationParts;
    const cashValue = s.company.cash - (1 - B.excessCashWeight) * Math.max(0, s.company.cash - B.excessCashYears * p.annualRevenue);
    expect(down.public?.marketCap).toBeCloseTo(p.operating * 0.9 + cashValue, 3);
    expect(down.valuation).toBe(down.public?.marketCap);
  });

  it('a public loss quarter adds doubled loss pressure; sentiment walks back toward 1', () => {
    const s = closingQuarter(100, -50);
    const out = financeSystem(withFin(s, { public: pub({ expectedNetIncome: -50 }) }), ctxOf(s, EXACT));
    expect(out.finance.boardPressure).toBeCloseTo(B.lossQuarterPressure * B.publicLossMult, 9);
    const walk = withFin(base(), { public: pub({ sentiment: 2 }) });
    const later = weeks(walk, 52, ctxOf(walk));
    expect(later.finance.public?.sentiment).toBeLessThan(2);
    expect(later.finance.public?.sentiment).toBeGreaterThan(B.sentimentMin);
  });
});

// --- §8.8 IPO -------------------------------------------------------------------------------------------------------

describe('§8.8 IPO', () => {
  const eligible = (): GameState => {
    const s = base();
    const rev = (1.1 * B.ipo.minRevenue * eraScale(2, BALANCE)) / 52;
    return earning(
      withFin(withCo({ ...s, world: { ...s.world, era: 2 } }, { reputation: { ...s.company.reputation, investor: 50 } }), {
        rounds: [ROUND],
        stage: 'seed',
        valuation: 1e9,
        targets: [{ roundId: 'seed', annualRevenue: 1e8, dueTick: 500 }],
      }),
      rev,
    );
  };

  it('eligibility rejections leave the state unchanged', () => {
    const ok = eligible();
    const ctx = ctxOf(ok);
    const cases: GameState[] = [
      { ...ok, world: { ...ok.world, era: 1 } },
      earning(ok, 1000),
      { ...ok, world: { ...ok.world, macro: { ...ok.world.macro, valuation: 0.5 } } },
      withCo(ok, { reputation: { ...ok.company.reputation, investor: 10 } }),
    ];
    for (const c of cases) {
      const r = applyAction(c, { type: 'ipo', floatFrac: 0.2 }, ctx);
      expect(r.error).not.toBeNull();
      expect(r.state).toBe(c);
      expect(ipoEligibility(c, ctx).eligible).toBe(false);
    }
    expect(applyAction(ok, { type: 'ipo', floatFrac: 0.5 }, ctx).error).toMatch(/Float/);
    expect(ipoEligibility(ok, ctx).eligible).toBe(true);
  });

  it('success: equity × (1 − f), shares × 20 = post-money, cash net of fees, targets cleared, expectations set', () => {
    const s = eligible();
    const ctx = ctxOf(s);
    const out = applyAction(s, { type: 'ipo', floatFrac: 0.2 }, ctx);
    expect(out.error).toBeNull();
    const f = out.state.finance;
    const pre = 1e9 * B.ipo.discount;
    const raise = (pre * 0.2) / 0.8;
    expect(f.founderEquity).toBeCloseTo(0.8, 12);
    expect((f.public?.shares ?? 0) * B.ipo.sharePrice).toBeCloseTo(pre + raise, 3);
    expect(out.state.company.cash).toBeCloseTo(s.company.cash + raise * (1 - B.ipo.fee), 3);
    expect(f.targets).toEqual([]);
    expect(f.stage).toBe('public');
    expect(f.public?.sentiment).toBe(B.ipo.pop);
    // M27 §4: no closes yet → g4 = 0, the street expects half the era-2 pace, honeymoon at 95% of trend.
    expect(f.public?.expectedRevenue).toBeCloseTo(s.finance.revenueEma * 13 * (1 + (B.guidance.anchor[1] ?? 0) / 2) * B.guidance.ipoGuide, 6);
    // M27 §2: listed at operating × pop + cashValue(cash + cash in) − debt.
    const lp = f.valuationParts;
    expect(f.valuation).toBeCloseTo(lp.operating * B.ipo.pop + lp.cashValue - lp.debt, 3);
    expect(lp.cash).toBeCloseTo(out.state.company.cash, 3);
    expect(applyAction(out.state, { type: 'ipo', floatFrac: 0.2 }, ctx).error).toMatch(/Already public/);
    expect(applyAction(out.state, { type: 'requestTermSheet', roundId: 'seriesA' }, ctx).error).toMatch(/public/);
    // Listing costs appear in the weekly flows from now on.
    const wk = financeSystem(out.state, ctx);
    expect(wk.finance.quarter.opex).toBeCloseTo(B.ipo.publicCost * eraScale(2, BALANCE), 6);
  });

  it('a stock reacting to an earnings surprise moves the market cap with it', () => {
    const s = applyAction(eligible(), { type: 'ipo', floatFrac: 0.2 }, ctxOf(eligible())).state;
    const ctx = ctxOf(s, EXACT);
    const atClose = (rev: number): GameState =>
      ({ ...withFin(s, { quarter: { weeks: 12, revenue: rev, cogs: 0, opex: 0, interest: 0, netIncome: s.finance.public?.expectedNetIncome ?? 0 } }), tick: 12 });
    const exp = s.finance.public?.expectedRevenue ?? 0;
    const beat = financeSystem(atClose(exp * 1.2), ctx).finance;
    const miss = financeSystem(atClose(exp * 0.8), ctx).finance;
    expect(beat.public?.sentiment).toBeGreaterThan(B.ipo.pop);
    expect(miss.public?.sentiment).toBeLessThan(B.ipo.pop);
    expect(beat.valuation).toBeGreaterThan(miss.valuation);
  });

  it('buybacks: capped at 5% of the market cap per quarter, raise the founder stake', () => {
    const s = withFin(base(), { public: pub(), stage: 'public', founderEquity: 0.4 });
    const ctx = ctxOf(s);
    expect(applyAction(s, { type: 'buyback', amount: 6e6 }, ctx).error).toMatch(/at most/);
    const r = applyAction(withCo(s, { cash: 1e7 }), { type: 'buyback', amount: 5e6 }, ctx);
    expect(r.error).toBeNull();
    expect(r.state.finance.founderEquity).toBeCloseTo((0.4 * 1e8) / 0.95e8, 12);
    expect(r.state.finance.public?.shares).toBeCloseTo(1e6 * 0.95, 6);
    expect(r.state.finance.public?.buybackThisQuarter).toBe(5e6);
    expect(applyAction(r.state, { type: 'buyback', amount: 1e5 }, ctx).error).toMatch(/at most/);
    expect(applyAction(base(), { type: 'buyback', amount: 1 }, ctx).error).toMatch(/public/);
  });
});

// --- effects, saves, determinism ----------------------------------------------------------------------------------------

describe('finance effects, saves and determinism', () => {
  it('event effects: pressure through addPressure (board only), equity clamped, investor targets', () => {
    const s = withFin(base('hard'), { rounds: [ROUND] });
    const ctx = ctxOf(s);
    expect(applyFinanceEffect(s, { kind: 'boardPressure', delta: 10 }, ctx).finance.boardPressure).toBeCloseTo(12, 12);
    expect(applyFinanceEffect(base(), { kind: 'boardPressure', delta: 10 }, ctx).finance.boardPressure).toBe(0);
    expect(applyFinanceEffect(withFin(s, { boardPressure: 20 }), { kind: 'boardPressure', delta: -30 }, ctx).finance.boardPressure).toBe(0);
    expect(applyFinanceEffect(s, { kind: 'equity', delta: -2 }, ctx).finance.founderEquity).toBe(0);
    const t = applyFinanceEffect(earning(s, 1000), { kind: 'investorTarget', revenueMult: 1.3, weeks: 52 }, ctx).finance.targets;
    expect(t).toEqual([{ roundId: null, annualRevenue: 1000 * 52 * 1.3, dueTick: s.tick + 52 }]);
  });

  it('a public company with loans, targets and deals survives save → load → save byte-identical', () => {
    const s = withFin(base(), {
      public: pub(),
      stage: 'public',
      loans: [loan()],
      targets: [{ roundId: null, annualRevenue: 5, dueTick: 9 }],
      rounds: [ROUND],
      buyoutOffer: { rivalId: null, price: 5, expiresTick: 3 },
    });
    assertPlainJson(s);
    const json = serialize(s);
    expect(serialize(deserialize(json, TEST_DATA))).toBe(json);
    // A save from before M5 (finance with only the M0 fields) loads as a bootstrapped company.
    const old = JSON.parse(json) as Record<string, unknown>;
    old.finance = { founderEquity: 0.7, boardPressure: 3 };
    const loaded = deserialize(JSON.stringify(old), TEST_DATA);
    expect(loaded.finance.founderEquity).toBe(0.7);
    expect(loaded.finance.stage).toBe('bootstrap');
    expect(loaded.finance.loans).toEqual([]);
    expect(loaded.finance.public).toBeNull();
    assertPlainJson(loaded);
  });

  /** Easy listing and rounds without revenue, so a revenue-less test run exercises the whole finance step. */
  const EASY: Balance = {
    ...BALANCE,
    economy: { ...BALANCE.economy, startCash: 1e10 },
    finance: {
      ...BALANCE.finance,
      ipo: { ...BALANCE.finance.ipo, minEra: 1, minRevenue: 0, minRep: 0 },
      rounds: { ...BALANCE.finance.rounds, seed: { ...BALANCE.finance.rounds.seed, minRep: 0 } },
    },
  };

  /** Raises angel + seed, borrows, lists at tick 200, buys back and repays now and then. */
  function financeScript(s: GameState): Action[] {
    const f = s.finance;
    const t = s.tick;
    const out: Action[] = [];
    if (f.termSheet) out.push({ type: 'acceptTermSheet', amount: f.termSheet.maxRaise });
    else if (t % 30 === 1) out.push({ type: 'requestTermSheet', roundId: f.stage === 'bootstrap' ? 'angel' : 'seed' });
    if (t % 60 === 7) out.push({ type: 'takeLoan', amount: 5_000, termWeeks: 52 });
    const l = f.loans[0];
    if (t % 90 === 11 && l) out.push({ type: 'repayLoan', loanId: l.id, amount: 1_000 });
    if (t === 200) out.push({ type: 'ipo', floatFrac: 0.1 });
    if (f.public && t % 13 === 3) out.push({ type: 'buyback', amount: 0.01 * f.public.marketCap });
    return out;
  }

  function run(ticks: number, freeze = false): GameState {
    let s = createGame({ seed: 21, difficulty: 'hard' }, TEST_DATA, EASY);
    const ctx = makeContext(s, TEST_DATA, EASY);
    for (let k = 0; k < ticks && s.status === 'running'; k++) {
      if (freeze) deepFreeze(s);
      s = step(s, financeScript(s), ctx);
    }
    return s;
  }

  it('a 3,500-tick finance-heavy run is deterministic', () => {
    const a = run(3500);
    const b = run(3500);
    expect(a.finance.rounds.length).toBeGreaterThanOrEqual(2);
    expect(a.finance.public).not.toBeNull();
    expect(a.finance.quarters.length).toBe(B.quartersKept);
    expect(serialize(a)).toBe(serialize(b));
    expect(a.finance).toEqual(b.finance);
  });

  it('never mutates a deep-frozen input state', () => {
    const s = run(400, true);
    expect(s.finance.public).not.toBeNull();
    assertPlainJson(s);
  });
});
