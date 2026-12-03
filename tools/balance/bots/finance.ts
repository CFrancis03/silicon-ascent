// Finance policy (docs/specs/bots.md §2.6), written against the signed-off finance.md contract (state fields §2,
// actions §4). Every action is feature-detected (`hasAction`) and validated by the sim through `tryAction`, so
// until M5 merges this module does nothing, and afterwards it plays without code changes. Action field names
// follow finance.md §4; if the sim names differ, `tryAction` rejects them and the bot simply doesn't finance.
import { macroValuation, annualRevenueOf, financeAvailable, financeOf, hasAction, looseAction, simFn } from './m5';
import { FRAMEWORK } from './policy';
import { hasDoctrine, money, tierOf } from './runtime';
import type { Runtime } from './runtime';
import type { RunwayTier } from './common';

const TIER_RANK: Readonly<Record<RunwayTier, number>> = { critical: 0, cut: 1, hold: 2, grow: 3 };
const ROUNDS = ['angel', 'seed', 'seriesA', 'seriesB', 'seriesC', 'seriesD'] as const;
const BRIDGE_WEEKS = 52;
const LOAN_TERM = 156;
const PUBLIC_DEBT_REV = 1.2;
const FALLBACK_BASE_MULTIPLE = 4.5;

function baseMultiple(rt: Runtime): number {
  const f = (rt.turn.ctx.balance as unknown as { finance?: { baseMultiple?: number } }).finance;
  return typeof f?.baseMultiple === 'number' ? f.baseMultiple : FALLBACK_BASE_MULTIPLE;
}

/** YoY growth from the revenue history (0 without a year of data). */
function yoyGrowth(rt: Runtime): number {
  const h = rt.turn.state.history.revenue;
  if (h.length < 65) return 0;
  const avg = (a: number, b: number): number => {
    let s = 0;
    for (let i = a; i < b; i++) s += h[i] ?? 0;
    return s / Math.max(1, b - a);
  };
  const now = avg(h.length - 13, h.length);
  const then = avg(h.length - 65, h.length - 52);
  return then > 0 ? now / then - 1 : 0;
}

/** 52 × (current weekly revenue of live products + R̂ of products in development), discounted by `planRevenueTrust`. */
function plannedAnnualRevenue(rt: Runtime): number {
  let weekly = 0;
  for (const p of rt.turn.state.products) {
    if (p.stage === 'retired') continue;
    const est = rt.mem.products[p.id]?.revenueEstimate ?? 0;
    weekly += p.stage === 'development' ? est : Math.max(p.last.revenue + p.last.feeRevenue, est * 0.5);
  }
  return 52 * FRAMEWORK.planRevenueTrust * weekly;
}

/** §2.6 sizing: target runway, investor-target cap and the equity floor. Returns null to decline. */
export function sizeRound(rt: Runtime, sheet: NonNullable<ReturnType<typeof financeOf>['termSheet']>, money_: { cash: number; burn: number }): number | null {
  const fin = financeOf(rt.turn.state);
  const now = tierOf(rt);
  const tier = rt.mem.raiseTier !== null && TIER_RANK[rt.mem.raiseTier] < TIER_RANK[now] ? rt.mem.raiseTier : now;
  const cutOrWorse = tier === 'cut' || tier === 'critical';
  if (sheet.down && !cutOrWorse) return null;
  const planned = money_.burn * 1.25;
  let amount = Math.min(sheet.maxRaise, Math.max(sheet.minRaise, rt.P.targetRunway * planned - money_.cash));
  const pre = sheet.preMoney;
  // Projection: trailing revenue grown at YoY, or, if higher, what live products plus the designs in development are
  // expected to bring (R̂ at design time): a pre-revenue startup otherwise declines every angel sheet.
  const trend = annualRevenueOf(rt.turn.state) * (1 + Math.min(1, Math.max(0, yoyGrowth(rt)))) ** (sheet.targetWeeks / 52);
  const proj = Math.max(trend, plannedAnnualRevenue(rt));
  const bm = baseMultiple(rt);
  const T = ((pre + amount) * sheet.stepUp) / bm;
  if (T > 0.9 * proj) amount = (0.9 * proj * bm) / sheet.stepUp - pre;
  const fe = fin.founderEquity;
  if (fe > 0 && rt.P.equityFloor < fe) {
    const x = 1 - rt.P.equityFloor / fe;
    amount = Math.min(amount, (x * pre) / Math.max(1e-9, 1 - x));
  } else amount = 0;
  // Spec: below minRaise → decline unless tier ≤ cut. Deviation: hold takes minRaise too. A missed investor target
  // costs rep and board pressure; declining at hold costs the pitch, a 13-week cooldown and usually the company.
  if (amount < sheet.minRaise) return tier !== 'grow' ? sheet.minRaise : null;
  return Math.min(amount, sheet.maxRaise);
}

interface FundingOptionView {
  roundId: string;
  available: boolean;
  preMoney: number;
  minRaise: number;
  maxRaise: number;
  targetWeeks: number;
  pitchCost: number;
  down: boolean;
}

/** Expected terms of each later round (finance `fundingOptions`), or [] when the selector is missing. */
function fundingOptionsOf(rt: Runtime): FundingOptionView[] {
  const f = simFn<(s: unknown, ctx: unknown) => { rounds?: FundingOptionView[] }>('fundingOptions');
  if (!f) return [];
  return f(rt.turn.state, rt.turn.ctx).rounds ?? [];
}

function stepUpOf(rt: Runtime, roundId: string): number {
  const r = (rt.turn.ctx.balance as unknown as { finance?: { rounds?: Record<string, { stepUp?: number }> } }).finance?.rounds?.[roundId];
  return typeof r?.stepUp === 'number' ? r.stepUp : 1.5;
}

/**
 * Requests a sheet for the earliest available round whose expected terms (`fundingOptions`) the sizing rule would
 * accept: a request costs the pitch, and a decline costs investor rep and a 13-week cooldown. `force` (probe-money)
 * skips the pre-check.
 */
function requestRound(rt: Runtime, force = false): boolean {
  if (!hasAction('requestTermSheet')) return false;
  const fin = financeOf(rt.turn.state);
  const from = fin.stage === 'bootstrap' ? 0 : ROUNDS.indexOf(fin.stage as (typeof ROUNDS)[number]) + 1;
  if (fin.stage === 'public' || (from <= 0 && fin.stage !== 'bootstrap')) return false;
  const options = new Map(fundingOptionsOf(rt).map((o) => [o.roundId, o]));
  for (let i = Math.max(0, from); i < ROUNDS.length; i++) {
    const id = ROUNDS[i] as string;
    const o = options.get(id);
    if (o && !o.available) continue;
    if (o && !force) {
      const m = money(rt);
      if (m.cash < o.pitchCost) continue;
      const pseudo = { roundId: id, preMoney: o.preMoney, minRaise: o.minRaise, maxRaise: o.maxRaise, stepUp: stepUpOf(rt, id), targetWeeks: o.targetWeeks, down: o.down, expiresTick: 0 };
      if (sizeRound(rt, pseudo, m) === null) continue;
    }
    const tierNow = tierOf(rt);
    if (rt.turn.push(looseAction('requestTermSheet', { roundId: id }))) {
      rt.mem.lastRaiseTick = rt.turn.state.tick;
      rt.mem.raiseTier = tierNow;
      return true;
    }
  }
  return false;
}

/** Takes the largest of max × {1, ½, ¼, 1/10} the bank accepts; nothing below `minLoanBurnWeeks` of burn, ≤ 1 per 13 weeks. */
function tryLoan(rt: Runtime, maxAmount: number, term: number): boolean {
  if (!hasAction('takeLoan') || maxAmount <= 0) return false;
  const s = rt.turn.state;
  if (s.tick - rt.mem.lastLoanTick < FRAMEWORK.loanGapWeeks) return false;
  const floor = FRAMEWORK.minLoanBurnWeeks * Math.max(1, money(rt).burn);
  for (const f of [1, 0.5, 0.25, 0.1]) {
    const amount = Math.floor(maxAmount * f);
    if (amount < floor) break;
    if (rt.turn.push(looseAction('takeLoan', { amount, termWeeks: term }))) {
      rt.mem.lastLoanTick = s.tick;
      return true;
    }
  }
  return false;
}

/** M&A test for a rival (also used by the event scorer for `acquireRival` choices). */
export function acquisitionOk(rt: Runtime, rivalId: string | null, price: number): boolean {
  if (rivalId === null) return false;
  const s = rt.turn.state;
  if (s.tick - rt.mem.lastDealTick < 104 || s.company.debtRatio >= 0.5) return false;
  if (price > rt.P.acqCashFrac * Math.max(0, s.company.cash)) return false;
  const r = s.rivals.find((x) => x.id === rivalId);
  if (!r || r.status !== 'active') return false;
  // Platform bot never buys a rival hosted on its own platforms (third-party revenue would become own revenue).
  const mine = new Set(s.products.filter((p) => p.stage !== 'retired').map((p) => p.id));
  if (rt.cfg.strategy === 'platform' && r.products.some((p) => p.platformId !== null && mine.has(p.platformId))) return false;
  const pools = new Set(s.products.filter((p) => p.stage !== 'retired').map((p) => `${p.categoryId}|${p.targetSegmentId}`));
  return r.products.some((p) => pools.has(`${p.categoryId}|${p.targetSegmentId}`));
}

/** Step 3 of the weekly order. `mode = 'money'` is probe-money (raise/borrow/IPO/buy back at every chance). */
export function financeModule(rt: Runtime, mode: true | 'money'): void {
  if (!financeAvailable()) return;
  const s = rt.turn.state;
  const fin = financeOf(s);
  const tier = tierOf(rt);
  const m = money(rt);
  const weekly = fin.termSheet !== null || tier !== 'grow' || mode === 'money';
  if (!weekly && s.tick % FRAMEWORK.cycleWeeks !== 0) return;

  // Open term sheet: accept a sized amount, or decline.
  if (fin.termSheet !== null) {
    const amount = mode === 'money' ? fin.termSheet.maxRaise : sizeRound(rt, fin.termSheet, m);
    rt.mem.raiseTier = null;
    if (amount !== null && hasAction('acceptTermSheet')) {
      if (rt.turn.push(looseAction('acceptTermSheet', { amount }))) return;
    }
    if (hasAction('declineTermSheet')) rt.turn.push(looseAction('declineTermSheet'));
    return;
  }

  const ann = annualRevenueOf(s);
  if (mode === 'money') {
    requestRound(rt, true);
    if (!fin.isPublic && hasAction('ipo')) rt.turn.push(looseAction('ipo', { floatFrac: 0.3 }));
    tryLoan(rt, Math.max(ann, m.cash) * 2, LOAN_TERM);
    if (fin.isPublic && hasAction('buyback')) rt.turn.push(looseAction('buyback', { amount: Math.floor(Math.max(0, m.cash) * 0.05) }));
    return;
  }

  // Raise when cash is short of the target runway (tier ≤ hold) or the plan needs more burn; never after Bootstrapped.
  const bootstrapped = hasDoctrine(rt, 'ai_bootstrapped');
  const needs = tier !== 'grow' || m.cash < 0.5 * rt.P.targetRunway * Math.max(1, m.burn);
  if (!fin.isPublic && !bootstrapped && needs && s.tick - rt.mem.lastRaiseTick >= FRAMEWORK.cycleWeeks) requestRound(rt);

  // Critical: the largest 52-week bridge the bank will give.
  if (tier === 'critical') tryLoan(rt, Math.max(ann * 0.5, m.burn * 26), BRIDGE_WEEKS);
  // Growth loans within the debt/revenue limit.
  const debt = fin.loans.reduce((a, l) => a + l.principal, 0);
  const limit = (fin.isPublic ? PUBLIC_DEBT_REV : rt.P.maxDebtRev) * ann - debt;
  if (tier === 'hold' && limit > 0) tryLoan(rt, limit, LOAN_TERM);
  // Prepay expensive loans when flush.
  if (hasAction('repayLoan') && m.cash >= 2 * rt.P.minRunway * m.burn) {
    for (const l of fin.loans) {
      if (l.rateAnnual >= 0.08 && rt.turn.push(looseAction('repayLoan', { loanId: l.id, amount: Math.floor(l.principal) }))) break;
    }
  }
  // IPO when the market is warm and the company is in its scale phases.
  if (!fin.isPublic && hasAction('ipo') && rt.mem.phase >= 3 && macroValuation(s) >= 0.9) {
    rt.turn.push(looseAction('ipo', { floatFrac: rt.P.ipoFloat }));
  }
  // Quarterly M&A: startups whose nodes are on the plan.
  if (s.tick % 13 === 0 && hasAction('buyStartup')) {
    const planNodes = new Set(rt.mem.plan.targets.flatMap((t) => t.options));
    for (const d of fin.startupDeals) {
      if (!d.nodeIds.some((id) => planNodes.has(id)) || d.price > 26 * m.burn) continue;
      if (rt.turn.push(looseAction('buyStartup', { dealId: d.id }))) {
        rt.mem.lastDealTick = s.tick;
        break;
      }
    }
  }
}
