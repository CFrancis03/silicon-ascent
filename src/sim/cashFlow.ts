// "Where your money goes" (docs/specs/finance.md §7): a display-only restatement of the weekly cash flow the
// finance system books in step 7a. Pure read of GameState; no rule, no state.
import { ALERTS, BALANCE } from '../data/balance';
import type { AlertKnobs } from '../data/balance';
import { fmtMoney } from './figures';
import { revenueBreakdown } from './productSelectors';
import type { RevenueBreakdown } from './productSelectors';
import { eraScale } from './scale';
import { ROLES } from './types';
import type { Balance, DeepReadonly, GameState, Role } from './types';

export type CashCategoryId =
  | 'research'
  | 'buildStaff'
  | 'gtmStaff'
  | 'cogs'
  | 'contracts'
  | 'marketing'
  | 'office'
  | 'compute'
  | 'integrations'
  | 'contractResearch'
  | 'interest'
  | 'principal'
  | 'listing'
  | 'investorRelations';

export interface CashCategory {
  id: CashCategoryId;
  label: string;
  /** $/week. */
  perWeek: number;
  /** Share of total outflow (0 when nothing is spent). */
  share: number;
}

export type CashHintKind = 'runway' | 'research' | 'debt';
export interface CashHint {
  kind: CashHintKind;
  level: 'warn' | 'bad';
  text: string;
}

export interface CashFlow {
  revenue: number;
  /** Product revenue by product and model (same figures as the Products screen). */
  revenueDetail: RevenueBreakdown;
  outflows: CashCategory[];
  outflow: number;
  /** revenue − outflow: the cash change the finance step books this week. */
  net: number;
  cash: number;
  salaryByRole: Record<Role, number>;
  researchSpend: number;
  researchShare: number;
  /** researchSpend / revenue, null without revenue. */
  researchVsRevenue: number | null;
  /** Weeks of cash at this week's pace; null when not losing money. */
  runwayWeeks: number | null;
  /** Same with revenue averaged over the last weeks of history; null when history is too short. */
  smoothedNet: number | null;
  smoothedRunwayWeeks: number | null;
  smoothedWeeks: number;
  hints: CashHint[];
}

const LABELS: Record<CashCategoryId, string> = {
  research: 'Research staff',
  buildStaff: 'Product staff',
  gtmStaff: 'Sales and support staff',
  cogs: 'Product costs',
  contracts: 'Fulfilment contracts',
  marketing: 'Marketing',
  office: 'Office and overhead',
  compute: 'Compute',
  integrations: 'Acquired teams',
  contractResearch: 'Contract research',
  interest: 'Loan interest',
  principal: 'Loan repayments',
  listing: 'Public-company costs',
  investorRelations: 'Investor relations',
};
const GTM: readonly Role[] = ['sales', 'marketing', 'support', 'ops'];

/** Fulfilment contract fees paid last week ($, inside cogsLastWeek), summed over the channels. */
export function contractFeesLastWeek(state: GameState): number {
  const c = state.market.capacity;
  return c.ops.fee + c.sales.fee + c.support.fee;
}

function runway(cash: number, net: number): number | null {
  return net < 0 ? Math.max(0, cash) / -net : null;
}

const money = (n: number): string => fmtMoney(n);

export function cashFlow(
  state: GameState,
  balance: DeepReadonly<Balance> = BALANCE,
  knobs: DeepReadonly<AlertKnobs> = ALERTS,
): CashFlow {
  const co = state.company;
  const f = state.finance;
  const W = balance.time.weeksPerYear;
  const K = knobs.money;

  const salaryByRole = {} as Record<Role, number>;
  for (const r of ROLES) salaryByRole[r] = 0;
  let research = 0;
  let gtm = 0;
  for (const e of co.staff) {
    salaryByRole[e.role] += e.salary;
    if (e.role === 'researcher' || e.assignment.kind === 'research') research += e.salary;
    else if (GTM.includes(e.role)) gtm += e.salary;
  }
  // The product-side group is the remainder, so the salary lines add up to the booked burn.salaries.
  const build = co.burn.salaries - research - gtm;

  let interest = 0;
  let principal = 0;
  for (const l of f.loans) {
    interest += (l.principal * l.rateAnnual) / W;
    const called = l.calledDueTick !== null && l.calledDueTick <= state.tick;
    principal += called ? l.principal : Math.min(l.principal, l.original / l.termWeeks);
  }
  let integrations = 0;
  for (const it of f.integrations) integrations += it.weeklyCost;
  const listing = f.public ? balance.finance.ipo.publicCost * eraScale(state.world.era, balance) : 0;
  // Contract fees are booked in product cogs (market step 6b); this row shows them with the retainer (burn.contracts).
  const fees = contractFeesLastWeek(state);

  const amounts: Record<CashCategoryId, number> = {
    research,
    buildStaff: build,
    gtmStaff: gtm,
    cogs: co.cogsLastWeek - fees,
    contracts: co.burn.contracts + fees,
    marketing: co.marketingLastWeek,
    office: co.burn.rent + co.burn.other,
    compute: co.burn.compute,
    integrations,
    contractResearch: co.contractResearch.spend,
    interest,
    principal,
    listing,
    // M30 L3: the budget, paid from cash outside net income while public (capped at the cash on hand).
    investorRelations: f.public ? Math.min(Math.max(0, f.ir.weekly), Math.max(0, co.cash)) : 0,
  };
  let outflow = 0;
  for (const v of Object.values(amounts)) outflow += v;
  const outflows: CashCategory[] = (Object.keys(amounts) as CashCategoryId[]).map((id) => ({
    id,
    label: LABELS[id],
    perWeek: amounts[id],
    share: outflow > 0 ? amounts[id] / outflow : 0,
  }));

  const revenue = co.revenueLastWeek;
  const net = revenue - outflow;
  const runwayNow = runway(co.cash, net);
  const researchSpend = research + integrations + co.contractResearch.spend;
  const researchShare = outflow > 0 ? researchSpend / outflow : 0;
  const researchVsRevenue = revenue > 0 ? researchSpend / revenue : null;

  const hist = state.history.revenue;
  const n = Math.min(K.smoothWeeks, hist.length);
  const MIN_SAMPLES = 2;
  let smoothedNet: number | null = null;
  if (n >= MIN_SAMPLES) {
    let sum = 0;
    for (let i = hist.length - n; i < hist.length; i++) sum += hist[i] ?? 0;
    smoothedNet = sum / n - outflow;
  }

  const hints: CashHint[] = [];
  if (runwayNow !== null && co.cash <= 0) {
    hints.push({
      kind: 'runway',
      level: 'bad',
      text: 'You are out of cash and still losing money each week. Cut costs, raise money or take a loan before the board or the bank steps in.',
    });
  } else if (runwayNow !== null && runwayNow < K.runwayWeeks) {
    hints.push({
      kind: 'runway',
      level: 'bad',
      text: `Runway under ${String(K.runwayWeeks)} weeks: at this pace you run out of cash in ${String(Math.ceil(runwayNow))}. Cut costs, raise money or ship something that sells.`,
    });
  }
  if (net < 0 && researchSpend > 0 && researchShare >= K.researchShare && researchSpend >= K.researchVsRevenue * revenue) {
    const ratio = researchVsRevenue === null ? '' : `, ${researchVsRevenue.toFixed(1)}x your revenue`;
    hints.push({
      kind: 'research',
      level: 'warn',
      text:
        researchVsRevenue === null
          ? `Research staff cost ${money(researchSpend)}/wk and nothing is coming in yet. Ship a product or slow hiring.`
          : `Research staff cost ${money(researchSpend)}/wk${ratio}. Ship a product or slow hiring.`,
    });
  }
  const debtPay = interest + principal;
  if (debtPay > 0 && debtPay >= K.debtVsRevenue * revenue) {
    hints.push({
      kind: 'debt',
      level: 'warn',
      text: `Loan payments take ${money(debtPay)}/wk${revenue > 0 ? `, ${Math.round((100 * debtPay) / revenue).toString()}% of your revenue` : ' with no revenue yet'}.`,
    });
  }

  return {
    revenue,
    revenueDetail: revenueBreakdown(state),
    outflows,
    outflow,
    net,
    cash: co.cash,
    salaryByRole,
    researchSpend,
    researchShare,
    researchVsRevenue,
    runwayWeeks: runwayNow,
    smoothedNet,
    smoothedRunwayWeeks: smoothedNet === null ? null : runway(co.cash, smoothedNet),
    smoothedWeeks: n,
    hints: hints.slice(0, 2),
  };
}
