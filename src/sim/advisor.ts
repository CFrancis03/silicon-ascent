// M31 advisor and garage goals (docs/specs/first-hour-m31.md §2, §4). Pure selectors: not tick systems, never change
// state, not in the rules hash. Every advice item names the number behind it and carries its fix as ordinary
// actions; each fix is checked by applying it to a scratch copy (`applyAction`, one action at a time) and reading the
// committed runway afterwards, so severance, move costs and loan penalties are counted exactly. The scratch copy is
// discarded. `ctx.rng` is never read (applyAction draws from `state.rng` on its own copy).
import { ALERTS, BALANCE } from '../data/balance';
import type { AlertKnobs } from '../data/balance';
import { applyAction } from './actions';
import { CHANNEL_ROLE } from './capacityExplain';
import { assignmentError, eraValue } from './economy';
import { eraCostOutlook } from './eraCosts';
import { creditLimit } from './finance';
import { fmtMoney } from './figures';
import { fundingOptions, loanQuote, raiseQuote } from './financeSelectors';
import { moneyView } from './moneyView';
import type { MoneyFigures } from './moneyView';
import { isLiveStage } from './products';
import { designOptions, productList, revenueBreakdown } from './productSelectors';
import type { CategoryDesignOptions } from './productSelectors';
import { blockReasons, isStartable, nodeById, nodeCost, victoryMoonshotKnobs } from './research';
import { researchAlerts, researchBanks, researchQueuedButUnstaffed } from './researchExplain';
import { createRng } from './rng';
import { nodeStatuses, officeInfo, researchCost } from './selectors';
import { CHANNELS, DISCIPLINES } from './types';
import type { Action, ActionType, Channel, Discipline, Employee, GameState, ProductDesign, RoundId, TickContext } from './types';

export type AdviceCause = 'payroll' | 'no-product' | 'office' | 'idle-staff' | 'marketing' | 'debt' | 'cash-out' | 'research-stall' | 'research' | 'idle-cash';
/** Screen ids (the UI's SCREENS). */
export type AdviceScreen = 'dashboard' | 'people' | 'products' | 'tech' | 'market' | 'rivals' | 'finance' | 'events';
export type AdviceSeverity = 'bad' | 'warn' | 'info';

export interface Advice {
  cause: AdviceCause;
  severity: AdviceSeverity;
  /** ≤ 14 words, names the number: "Payroll is 3.1× revenue: cash runs out in 14 weeks." */
  text: string;
  /** ≤ 14 words, names the cost: "Let 4 people go: saves $2.1k/wk, $12.6k severance now." */
  fixText: string;
  /** Existing actions, valid on the state in this order; [] = no direct fix. */
  fix: Action[];
  /** Actions that would undo the fix while this item shows ("Hold: hiring"). */
  hold: ActionType[];
  screen: AdviceScreen;
  /** An existing data-tour anchor on that screen. */
  focus: string | null;
  /**
   * Hidden while this item shows: Dashboard alert ids as they are (`runway`, `capacity-imbalance`, ...) and Finance
   * money-panel hint kinds as `hint:<kind>` (`hint:runway`, `hint:research`, `hint:debt`).
   */
  replaces: string[];
  /** Every figure in text / fixText (tests, tooltips). */
  numbers: Record<string, number>;
  /** Committed runway after `fix` (null = not losing money then). */
  runwayAfter: number | null;
}

export type AdvisorKnobs = AlertKnobs['advisor'];
/** The UI's simContext or a bot's ctx; `rng` is accepted but never read. */
export type AdvisorCtx = Pick<TickContext, 'data' | 'balance' | 'diff'> & { rng?: TickContext['rng'] };

/** Fixed priority (= table order in the spec). */
export const ADVICE_ORDER: readonly AdviceCause[] = ['payroll', 'no-product', 'office', 'idle-staff', 'marketing', 'debt', 'cash-out', 'research-stall', 'research', 'idle-cash'];
const SEVERITY_RANK: Record<AdviceSeverity, number> = { bad: 0, warn: 1, info: 2 };

const COMPANY_ROLES = new Set(['sales', 'marketing', 'support', 'ops']);
const CHANNEL_LABEL: Record<Channel, string> = { ops: 'Ops', sales: 'Sales', support: 'Support' };
const DISC_LABEL: Record<Discipline, string> = { hardware: 'Hardware', software: 'Software', networking: 'Networking', data: 'Data / AI', design: 'Design' };
export const ROUND_LABEL: Record<RoundId, string> = { angel: 'Angel round', seed: 'Seed round', seriesA: 'Series A', seriesB: 'Series B', seriesC: 'Series C', seriesD: 'Series D' };
const MONEY_HINTS = ['hint:runway', 'hint:research', 'hint:debt'];

/** Whole dollars under $1k ("$27/wk", not "$26.6/wk"); compact above. */
const money = (n: number): string => fmtMoney(Math.round(n));
const perWeek = (n: number): string => `${money(n)}/wk`;
const weeksText = (w: number): string => `${String(w)} week${w === 1 ? '' : 's'}`;
const plural = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;
const ratioText = (r: number): string => r.toFixed(1);
const ROUNDING_EPS = 1e-9;

/** Engineers, researchers and designers with no team (the People screen's Bench chip). */
export function isBenched(e: Pick<Employee, 'assignment' | 'role'>): boolean {
  return e.assignment.kind === 'company' && !COMPANY_ROLES.has(e.role) && e.role !== 'manager';
}

// --- shared figures -------------------------------------------------------------------------------------------

interface Figures {
  mv: MoneyFigures;
  /** Committed net $/week. */
  N: number;
  runway: number | null;
  broke: boolean;
  /** Smoothed revenue (mean of the last smoothWeeks of history). */
  Rs: number;
  losing: boolean;
  age: number;
  /** Committed salaries of non-founders. */
  P: number;
  nonFounders: Employee[];
}

function smoothedRevenue(state: GameState): number {
  const h = state.history.revenue;
  const n = Math.min(ALERTS.money.smoothWeeks, h.length);
  if (n === 0) return state.company.revenueLastWeek;
  let t = 0;
  for (let i = h.length - n; i < h.length; i++) t += h[i] ?? 0;
  return t / n;
}

function payrollOf(staff: readonly Employee[]): number {
  let p = 0;
  for (const e of staff) if (!e.isFounder) p += e.salary;
  return p;
}

function figuresOf(state: GameState, ctx: AdvisorCtx, k: AdvisorKnobs): Figures {
  const mv = moneyView(state, ctx.balance).committed;
  const N = mv.net;
  const runway = mv.runway;
  const broke = state.company.negativeCashWeeks > 0;
  const nonFounders = state.company.staff.filter((e) => !e.isFounder);
  return {
    mv,
    N,
    runway,
    broke,
    Rs: smoothedRevenue(state),
    losing: N < 0 && (broke || (runway !== null && runway < k.watchRunwayWeeks)),
    age: state.tick - state.meta.startTick,
    P: payrollOf(state.company.staff),
    nonFounders,
  };
}

// --- the fix check --------------------------------------------------------------------------------------------

function scratchCtx(state: GameState, ctx: AdvisorCtx): TickContext {
  return { data: ctx.data, balance: ctx.balance, diff: ctx.diff, rng: createRng(state.rng) };
}

/** Applies `actions` in order to a scratch copy; null when any of them fails. */
export function tryFix(state: GameState, ctx: AdvisorCtx, actions: readonly Action[]): GameState | null {
  const c = scratchCtx(state, ctx);
  let s = state;
  for (const a of actions) {
    const r = applyAction(s, a, c);
    if (r.error !== null) return null;
    s = r.state;
  }
  return s;
}

const committedOf = (state: GameState, ctx: AdvisorCtx): MoneyFigures => moneyView(state, ctx.balance).committed;

/** A cost cut is worth offering only when it lengthens the runway (or ends the loss). */
const improves = (after: MoneyFigures, runwayBefore: number | null): boolean =>
  after.runway === null || (runwayBefore !== null && after.runway > runwayBefore + ROUNDING_EPS);

// --- firing order ---------------------------------------------------------------------------------------------

/**
 * Non-founders in the order the advisor lets people go (§2.1): Bench first, then research staff in a discipline with
 * nothing queued, then the lowest skill per dollar; ties by id. Skips the last engineer on a product in development
 * and sales / ops / support whose channel runs at `keepUtil` or more. `role` limits it to one role.
 */
export function firingOrder(state: GameState, ctx: AdvisorCtx, k: AdvisorKnobs = ALERTS.advisor, role: Employee['role'] | null = null): Employee[] {
  const queued = new Set<Discipline>();
  for (const id of state.research.queue) {
    const n = nodeById(ctx.data, id);
    if (n) queued.add(n.discipline);
  }
  const busy = new Set<string>();
  for (const ch of CHANNELS) {
    const c = state.market.capacity[ch];
    if (c.cap > 0 && c.load / c.cap >= k.keepUtil) busy.add(CHANNEL_ROLE[ch]);
  }
  const group = (e: Employee): number => {
    if (isBenched(e)) return 0;
    if (e.assignment.kind === 'research' && !queued.has(e.assignment.discipline)) return 1;
    return 2;
  };
  const value = (e: Employee): number => (e.salary > 0 ? e.skill / e.salary : Number.POSITIVE_INFINITY);
  const pool = state.company.staff.filter((e) => !e.isFounder && (role === null || e.role === role) && !busy.has(e.role));
  pool.sort((a, b) => group(a) - group(b) || value(a) - value(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // The last engineer on each product in development stays (counted as people leave).
  const devEngineers = new Map<string, number>();
  for (const p of state.products) if (p.stage === 'development') devEngineers.set(p.id, 0);
  for (const e of state.company.staff) {
    if (e.role === 'engineer' && e.assignment.kind === 'product' && devEngineers.has(e.assignment.productId)) {
      devEngineers.set(e.assignment.productId, (devEngineers.get(e.assignment.productId) ?? 0) + 1);
    }
  }
  const out: Employee[] = [];
  for (const e of pool) {
    if (e.role === 'engineer' && e.assignment.kind === 'product' && devEngineers.has(e.assignment.productId)) {
      const left = devEngineers.get(e.assignment.productId) ?? 0;
      if (left <= 1) continue;
      devEngineers.set(e.assignment.productId, left - 1);
    }
    out.push(e);
  }
  return out;
}

const fireCap = (nonFounders: number, k: AdvisorKnobs): number => Math.max(1, Math.floor(k.maxFireFrac * nonFounders));

interface Layoff {
  fix: Action[];
  state: GameState;
  after: MoneyFigures;
  count: number;
}

/** Fires `order` one by one until `done` holds (or the order runs out); null if nothing could be applied. */
function layoff(state: GameState, ctx: AdvisorCtx, order: readonly Employee[], done: (s: GameState, after: MoneyFigures) => boolean): Layoff | null {
  const c = scratchCtx(state, ctx);
  let s = state;
  const fix: Action[] = [];
  let after: MoneyFigures | null = null;
  for (const e of order) {
    const action: Action = { type: 'fire', employeeId: e.id };
    const r = applyAction(s, action, c);
    if (r.error !== null) return null;
    s = r.state;
    fix.push(action);
    after = committedOf(s, ctx);
    if (done(s, after)) break;
  }
  return after === null ? null : { fix, state: s, after, count: fix.length };
}

const peopleOf = (state: GameState, objects: number): number => Math.max(objects, Math.round(objects * state.company.unitSize));

// --- causes ---------------------------------------------------------------------------------------------------

type Draft = Omit<Advice, 'severity'>;

interface CauseInput {
  state: GameState;
  ctx: AdvisorCtx;
  k: AdvisorKnobs;
  F: Figures;
  /** The stalled research slot, if any (computed once: the research cause leaves its bank to this one). */
  stall: ResearchStall | null;
}

function bankruptIn(state: GameState, ctx: AdvisorCtx): number {
  return Math.max(0, ctx.balance.economy.bankruptWeeks - state.company.negativeCashWeeks);
}

function payrollCause({ state, ctx, k, F }: CauseInput): Draft | null {
  if (!F.losing) return null;
  const ramp = ALERTS.estimates.rampWeeks;
  const liveLong = state.products.some((p) => isLiveStage(p.stage) && p.launchedTick !== null && state.tick - p.launchedTick >= ramp);
  if (!liveLong || F.P <= 0 || F.P < k.payrollMult * F.Rs) return null;
  const order = firingOrder(state, ctx, k).slice(0, fireCap(F.nonFounders.length, k));
  if (order.length === 0) return null;
  const cut = layoff(
    state,
    ctx,
    order,
    (s, after) => after.runway === null || after.runway >= k.targetRunwayWeeks || payrollOf(s.company.staff) <= k.payrollMult * F.Rs,
  );
  if (!cut || !improves(cut.after, F.runway)) return null;
  const severance = state.company.cash - cut.state.company.cash;
  const saves = cut.after.net - F.N;
  const people = peopleOf(state, cut.count);
  const ratio = F.Rs > 0 ? F.P / F.Rs : 0;
  const weeks = Math.round(F.runway ?? 0);
  const left = bankruptIn(state, ctx);
  const head = F.Rs > 0 ? `Payroll is ${ratioText(ratio)}× revenue` : `Payroll is ${perWeek(F.P)} with no revenue`;
  return {
    cause: 'payroll',
    text: F.broke ? `${head}: bankrupt in ${weeksText(left)}.` : `${head}: cash runs out in ${weeksText(weeks)}.`,
    fixText: `Let ${plural(people, 'person', 'people')} go: saves ${perWeek(saves)}, ${money(severance)} severance now.`,
    fix: cut.fix,
    hold: ['hire', 'poachFromRival', 'moveOffice'],
    screen: 'people',
    focus: 'staff-table',
    replaces: [...MONEY_HINTS],
    numbers: { ratio, payroll: F.P, revenue: F.Rs, runway: weeks, bankruptIn: left, fire: cut.count, people, saves, severance },
    runwayAfter: cut.after.runway,
  };
}

/** The available category with the largest segment, built from the newest parts (the naive bot's default design). */
export function starterDesign(state: GameState, ctx: AdvisorCtx, k: AdvisorKnobs = ALERTS.advisor): ProductDesign | null {
  let best: { opts: CategoryDesignOptions; spend: number } | null = null;
  for (const opts of designOptions(state, ctx)) {
    if (!opts.available) continue;
    const spend = topSegment(opts)?.weeklySpend ?? -1;
    if (spend < 0) continue;
    if (!best || spend > best.spend) best = { opts, spend };
  }
  if (!best) return null;
  return starterDesignFor(state, best.opts, k.starterQuality);
}

function topSegment(opts: CategoryDesignOptions): CategoryDesignOptions['segments'][number] | undefined {
  return opts.segments
    .filter((x) => x.targetable && x.buysCategory)
    .sort((a, b) => b.weeklySpend - a.weeklySpend || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
}

/**
 * The fixed default design for one category (null if a required slot has no component or there is no segment, model or
 * host): the newest component per required slot, the reference price, the first unlocked model, the largest segment
 * that buys it, the first host, no marketing, normal mode. The naive bot uses it with its own quality target.
 */
export function starterDesignFor(state: GameState, opts: CategoryDesignOptions, qualityTarget: number): ProductDesign | null {
  const componentIds: string[] = [];
  for (const slot of opts.slots) {
    if (!slot.required) continue;
    const newest = [...slot.components].sort((a, b) => b.era - a.era || (a.id < b.id ? -1 : 1))[0];
    if (!newest) return null;
    componentIds.push(newest.id);
  }
  const seg = topSegment(opts);
  const model = opts.businessModels.find((m) => m.unlocked)?.model;
  if (!seg || !model) return null;
  let platformId: string | null = null;
  if (opts.platforms !== null) {
    const host = opts.platforms[0];
    if (!host) return null;
    platformId = host.id;
  }
  return {
    name: `${opts.name} ${String(state.nextId)}`,
    categoryId: opts.id,
    componentIds,
    qualityTarget,
    price: Math.max(0.01, opts.refPrice),
    businessModel: model,
    targetSegmentId: seg.id,
    marketingBudget: 0,
    platformId,
    devMode: 'normal',
  };
}

function noProductCause({ state, ctx, k, F }: CauseInput): Draft | null {
  if (F.age < k.noProductWeeks) return null;
  if (state.products.some((p) => isLiveStage(p.stage))) return null;
  const idle = state.company.staff
    .filter((e) => e.role === 'engineer' && (isBenched(e) || e.assignment.kind === 'research'))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const ids = idle.map((e) => e.id);
  const n = F.age;
  const dev = state.products.filter((p) => p.stage === 'development');
  if (dev.length > 0) {
    const rows = productList(state, ctx).filter((r) => r.stage === 'development');
    rows.sort((a, b) => (a.etaWeeks ?? Number.POSITIVE_INFINITY) - (b.etaWeeks ?? Number.POSITIVE_INFINITY) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const row = rows[0];
    const p = row ? state.products.find((x) => x.id === row.id) : undefined;
    if (!row || !p) return null;
    const eta = row.etaWeeks;
    const fix: Action[] = [];
    if (ids.length > 0) fix.push({ type: 'assignMany', employeeIds: ids, assignment: { kind: 'product', productId: p.id } });
    const rush = p.devMode !== 'rush' && (eta === null || eta > k.rushEtaWeeks);
    if (rush) fix.push({ type: 'setDevMode', productId: p.id, mode: 'rush' });
    const after = fix.length > 0 ? tryFix(state, ctx, fix) : state;
    const ok = after !== null && fix.length > 0;
    const more = ids.length > 0 ? `Put ${plural(ids.length, 'more engineer', 'more engineers')} on it` : '';
    const fixText = !ok ? 'Wait for it to ship; keep costs down meanwhile.' : more ? `${more}${rush ? ' and rush it: more tech debt.' : '.'}` : 'Rush it: it ships sooner, with more tech debt.';
    return {
      cause: 'no-product',
      text: eta === null ? `No product on sale after ${weeksText(n)}; nobody is building ${p.name}.` : `No product on sale after ${weeksText(n)}; ${p.name} ships in about ${weeksText(eta)}.`,
      fixText,
      fix: ok ? fix : [],
      hold: [],
      screen: 'products',
      focus: 'product-list',
      replaces: [],
      numbers: { weeks: n, eta: eta ?? -1, engineers: ids.length },
      runwayAfter: committedOf(after ?? state, ctx).runway,
    };
  }
  const design = starterDesign(state, ctx, k);
  const fix: Action[] = design ? [{ type: 'designProduct', design, team: ids }] : [];
  const after = design ? tryFix(state, ctx, fix) : null;
  const category = design ? (ctx.data.categories.find((c) => c.id === design.categoryId)?.name ?? design.categoryId) : null;
  const fixText =
    after === null || category === null
      ? 'Nothing can be built yet: finish a technology first.'
      : ids.length > 0
        ? `Start a ${category} with your ${plural(ids.length, 'engineer', 'engineers')}.`
        : `Start a ${category}, then put engineers on it.`;
  return {
    cause: 'no-product',
    text: `No product after ${weeksText(n)}: nothing pays the ${perWeek(F.mv.outflow)}.`,
    fixText,
    fix: after === null ? [] : fix,
    hold: [],
    screen: 'products',
    focus: 'new-product',
    replaces: [],
    numbers: { weeks: n, outflow: F.mv.outflow, engineers: ids.length },
    runwayAfter: committedOf(after ?? state, ctx).runway,
  };
}

function officeCause({ state, ctx, F }: CauseInput): Draft | null {
  if (!F.losing) return null;
  const info = officeInfo(state, ctx.balance);
  const down = info.down;
  if (info.tier < 1 || !down || down.blockedReason !== null || state.company.staff.length > down.cap) return null;
  const fix: Action[] = [{ type: 'moveOffice', tier: down.tier }];
  const s = tryFix(state, ctx, fix);
  if (!s) return null;
  const after = committedOf(s, ctx);
  if (!improves(after, F.runway)) return null;
  const B = ctx.balance.economy;
  const people = peopleOf(state, state.company.staff.length);
  return {
    cause: 'office',
    text: `Rent is ${perWeek(info.rent)}; your ${plural(people, 'person', 'people')} fit the ${down.name} (${perWeek(down.rent)}).`,
    fixText: `Move down: ${money(down.moveCost)} now, morale −${String(B.downgradeMoraleHit)}, ${String(B.moveWeeks)} slow weeks.`,
    fix,
    hold: ['moveOffice'],
    screen: 'people',
    focus: 'office',
    replaces: [],
    numbers: { rent: info.rent, people, downRent: down.rent, moveCost: down.moveCost, morale: B.downgradeMoraleHit, slowWeeks: B.moveWeeks },
    runwayAfter: after.runway,
  };
}

function idleStaffCause({ state, ctx, k, F }: CauseInput): Draft | null {
  if (!F.losing) return null;
  let pick: { ch: Channel; u: number; n: number } | null = null;
  for (const ch of CHANNELS) {
    const c = state.market.capacity[ch];
    if (c.inHouse <= 0) continue;
    const u = Math.max(0, c.load - c.contract) / c.inHouse;
    const n = F.nonFounders.filter((e) => e.role === CHANNEL_ROLE[ch]).length;
    if (n < 2 || u >= ALERTS.m29.capacityIdleLoad) continue;
    if (!pick || u < pick.u) pick = { ch, u, n };
  }
  if (!pick) return null;
  const want = Math.max(1, Math.floor(pick.n * (1 - pick.u / k.targetUtil)));
  const count = Math.min(want, fireCap(F.nonFounders.length, k));
  const order = firingOrder(state, ctx, k, CHANNEL_ROLE[pick.ch]).slice(0, count);
  if (order.length === 0) return null;
  const cut = layoff(state, ctx, order, () => false);
  if (!cut || !improves(cut.after, F.runway)) return null;
  const severance = state.company.cash - cut.state.company.cash;
  const saves = cut.after.net - F.N;
  const pct = Math.round(pick.u * 100);
  const people = peopleOf(state, cut.count);
  const of = peopleOf(state, pick.n);
  return {
    cause: 'idle-staff',
    text: `${CHANNEL_LABEL[pick.ch]} staff are ${String(pct)}% busy: ${String(people)} of ${String(of)} have little to do.`,
    fixText: `Let ${String(people)} go: saves ${perWeek(saves)}, ${money(severance)} severance now.`,
    fix: cut.fix,
    hold: ['hire'],
    screen: 'market',
    focus: 'market-tabs',
    replaces: ['capacity-imbalance'],
    numbers: { utilization: pct, people, staff: of, fire: cut.count, saves, severance },
    runwayAfter: cut.after.runway,
  };
}

function marketingCause({ state, ctx, k, F }: CauseInput): Draft | null {
  if (!F.losing) return null;
  const ramp = ALERTS.estimates.rampWeeks;
  const rows = revenueBreakdown(state).products;
  let pick: { id: string; name: string; budget: number; revenue: number; excess: number } | null = null;
  for (const p of state.products) {
    if (!isLiveStage(p.stage) || p.launchedTick === null || state.tick - p.launchedTick < ramp) continue;
    const row = rows.find((r) => r.productId === p.id);
    const revenue = row ? row.revenue + row.feeRevenue : 0;
    const excess = p.marketingBudget - k.marketingRevenueMult * revenue;
    if (excess <= 0) continue;
    if (!pick || excess > pick.excess) pick = { id: p.id, name: p.name, budget: p.marketingBudget, revenue, excess };
  }
  if (!pick) return null;
  const target = Math.round(k.marketingTargetFrac * pick.revenue);
  const fix: Action[] = [{ type: 'setMarketing', productId: pick.id, budget: target }];
  const s = tryFix(state, ctx, fix);
  return {
    cause: 'marketing',
    text: `${pick.name}: ${perWeek(pick.budget)} of marketing for ${perWeek(pick.revenue)} of sales.`,
    fixText: `Cut it to ${perWeek(target)}; awareness fades slowly.`,
    fix: s ? fix : [],
    hold: ['setMarketing'],
    screen: 'products',
    focus: 'marketing',
    replaces: [],
    numbers: { budget: pick.budget, revenue: pick.revenue, target },
    runwayAfter: committedOf(s ?? state, ctx).runway,
  };
}

function debtCause({ state, ctx, k, F }: CauseInput): Draft | null {
  const loans = state.finance.loans;
  if (loans.length === 0) return null;
  const service = F.mv.lines.interest + F.mv.lines.principal;
  if (service <= 0) return null;
  if (F.Rs > 0 && service < ALERTS.money.debtVsRevenue * F.Rs) return null;
  const loan = [...loans].sort((a, b) => b.rateAnnual - a.rateAnnual || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
  if (!loan) return null;
  const penalty = ctx.balance.finance.loans.prepayPenalty;
  const reserve = k.targetRunwayWeeks * Math.max(0, -F.N);
  const spare = Math.floor((state.company.cash - reserve) / (1 + penalty));
  const amount = Math.min(loan.principal, spare);
  let fix: Action[] = [];
  let after: GameState | null = null;
  if (amount >= 1) {
    const candidate: Action[] = [{ type: 'repayLoan', loanId: loan.id, amount }];
    const s = tryFix(state, ctx, candidate);
    const rw = s ? committedOf(s, ctx).runway : null;
    if (s && (rw === null || rw >= k.targetRunwayWeeks)) {
      fix = candidate;
      after = s;
    }
  }
  const pct = F.Rs > 0 ? Math.round((100 * service) / F.Rs) : 0;
  return {
    cause: 'debt',
    text: F.Rs > 0 ? `Loan payments take ${String(pct)}% of revenue (${perWeek(service)}).` : `Loan payments are ${perWeek(service)} with no revenue coming in.`,
    fixText: fix.length > 0 ? `Repay ${money(amount)} now (${money(amount * penalty)} penalty).` : "No spare cash: don't borrow more.",
    fix,
    hold: [],
    screen: 'finance',
    focus: 'funding',
    replaces: [...MONEY_HINTS],
    numbers: { share: pct, service, revenue: F.Rs, repay: fix.length > 0 ? amount : 0, penalty: fix.length > 0 ? amount * penalty : 0 },
    runwayAfter: committedOf(after ?? state, ctx).runway,
  };
}

function cashOutCause({ state, ctx, k, F }: CauseInput): Draft | null {
  const caution = ctx.balance.economy.runwayCautionWeeks;
  const short = F.N < 0 && F.runway !== null && F.runway < caution;
  const era = F.broke || short ? null : eraCostOutlook(state, ctx.data, ctx.balance);
  const eraHit = era !== null && era.alert && era.runwayAfter !== null && era.runwayAfter < caution;
  if (!F.broke && !short && !eraHit) return null;
  let deficit = Math.max(0, -F.N);
  if (eraHit) deficit = Math.max(deficit, era.extraPerWeek - F.N);
  const cash = state.company.cash;
  const desired = Math.max(1, Math.ceil(k.targetRunwayWeeks * deficit + Math.max(0, -cash)));
  const f = state.finance;
  const line = ctx.balance.finance.controlEquity + ALERTS.board.equityMargin;
  // A raise that takes the founder under the control line (plus margin) is never advised (§6).
  const keepsControl = (equityAfter: number): boolean => equityAfter >= line - ROUNDING_EPS;

  let fix: Action[] = [];
  let fixText = 'No raise or loan is open: cut costs now.';
  let numbers: Record<string, number> = {};
  let after: GameState | null = null;
  const attempt = (actions: Action[], text: string, nums: Record<string, number>): boolean => {
    const s = tryFix(state, ctx, actions);
    if (!s) return false;
    fix = actions;
    fixText = text;
    numbers = nums;
    after = s;
    return true;
  };

  let done = false;
  const sheet = f.termSheet;
  if (sheet !== null && state.tick <= sheet.expiresTick) {
    let amount = Math.min(sheet.maxRaise, Math.max(sheet.minRaise, desired));
    let q = raiseQuote(state, amount, ctx);
    if (q && !keepsControl(q.equityAfter)) {
      // Largest amount that keeps the line: e × (1 − m × a / (pre + a)) ≥ line.
      const m = sheet.down ? ctx.balance.finance.downRoundDilutionMult : 1;
      const x = 1 - line / Math.max(ROUNDING_EPS, f.founderEquity);
      amount = x > 0 && m > x ? Math.floor((x * sheet.preMoney) / (m - x)) : 0;
      q = amount >= sheet.minRaise ? raiseQuote(state, amount, ctx) : null;
    }
    if (q && q.error === null && keepsControl(q.equityAfter)) {
      const pct = Math.round(q.dilution * 100);
      done = attempt([{ type: 'acceptTermSheet', amount }], `Take ${money(amount)} for ${String(pct)}% of the company.`, { raise: amount, dilution: pct });
    }
  }
  if (!done && f.public === null && sheet === null) {
    for (const r of fundingOptions(state, ctx).rounds) {
      if (!r.available) continue;
      const dil = Math.min(1, (r.minRaise / (r.preMoney + r.minRaise)) * (r.down ? ctx.balance.finance.downRoundDilutionMult : 1));
      if (!keepsControl(f.founderEquity * (1 - dil))) continue;
      done = attempt([{ type: 'requestTermSheet', roundId: r.roundId }], `Pitch ${/^[AEIOU]/.test(ROUND_LABEL[r.roundId]) ? 'an' : 'a'} ${ROUND_LABEL[r.roundId]} (${money(r.pitchCost)} fee).`, { pitchCost: r.pitchCost });
      if (done) break;
    }
  }
  if (!done && creditLimit(state, ctx.balance) > 0) {
    const terms = ctx.balance.finance.loans.terms;
    const term = terms[terms.length - 1];
    if (term !== undefined) {
      const available = loanQuote(state, 1, term, ctx).available;
      const amount = Math.floor(Math.min(available, desired));
      if (amount >= 1) {
        const q = loanQuote(state, amount, term, ctx);
        attempt([{ type: 'takeLoan', amount, termWeeks: term }], `Borrow ${money(amount)}: ${perWeek(q.weeklyInterest)} interest.`, { loan: amount, interest: q.weeklyInterest });
      }
    }
  }

  const weeks = Math.round(F.runway ?? 0);
  let text: string;
  let head: Record<string, number>;
  if (F.broke) {
    const left = bankruptIn(state, ctx);
    text = `Out of cash: bankrupt in ${weeksText(left)}.`;
    head = { bankruptIn: left };
  } else if (short || !era) {
    text = `Cash runs out in ${weeksText(weeks)}: you lose ${perWeek(-F.N)}.`;
    head = { runway: weeks, loss: -F.N };
  } else {
    const within = Math.round(era.weeksToEarliest);
    const lasts = Math.round(era.runwayAfter ?? 0);
    const factor = Math.round(era.ratio * 10) / 10;
    text = `${era.nextName ?? 'The next era'}: pay rises ×${factor.toFixed(1)} within ${weeksText(within)}; cash then lasts ${weeksText(lasts)}.`;
    head = { factor, within, lasts };
  }
  return {
    cause: 'cash-out',
    text,
    fixText,
    fix,
    hold: [],
    screen: 'finance',
    focus: 'funding',
    replaces: ['bankrupt', 'runway', 'runway-caution', 'era-costs', ...MONEY_HINTS],
    numbers: { ...head, ...numbers },
    runwayAfter: committedOf(after ?? state, ctx).runway,
  };
}

// --- research stalled (playtest M38 #2) ---------------------------------------------------------------------------

export interface ResearchStall {
  /** The project holding a slot with a very long ETA. */
  heldId: string;
  heldName: string;
  /** Its weeks to go at its field's RP rate (rounded up; Infinity with no RP coming in). */
  etaWeeks: number;
  /** The discipline whose bank sits at its cap with nothing researching it. */
  discipline: Discipline;
  bank: number;
  cap: number;
  /** RP lost over the cap next week. */
  lost: number;
  /** The project that would use the bank: queued (moved to the top) or available (queued at the top). */
  useId: string;
  useName: string;
  useQueued: boolean;
}

/**
 * The research slot is held by a project that will take `k.stallEtaWeeks` or more at its field's rate, while another
 * discipline's bank sits at its cap (losing RP) and no slot draws on it. Returns the worst such bank with the project
 * that can use it: the first startable queued one there, else the cheapest available one. Null otherwise. Pure.
 */
export function researchStall(state: GameState, ctx: AdvisorCtx, k: AdvisorKnobs = ALERTS.advisor): ResearchStall | null {
  const r = state.research;
  if (r.active.length === 0) return null;
  const B = ctx.balance.research;
  const era = state.world.era;
  const V = victoryMoonshotKnobs(state, ctx.balance);
  let held: { id: string; name: string; eta: number } | null = null;
  const activeDiscs = new Set<Discipline>();
  for (const id of r.active) {
    const node = nodeById(ctx.data, id);
    if (!node) continue;
    activeDiscs.add(node.discipline);
    const cost = nodeCost(node, r, era, B, ctx.diff, V);
    const remaining = Math.max(0, cost - (r.progress[id] ?? 0));
    const perWeek = cost / B.minWeeks;
    const rate = Math.min(state.company.rpRate[node.discipline], perWeek);
    const bank = r.banks[node.discipline];
    const eta = remaining <= bank ? remaining / perWeek : rate > 0 ? Math.max(remaining / perWeek, (remaining - bank) / rate) : Number.POSITIVE_INFINITY;
    if (eta >= k.stallEtaWeeks && (!held || eta > held.eta)) held = { id, name: node.name, eta };
  }
  if (!held) return null;
  const full = researchBanks(state, ctx.balance)
    .filter((b) => b.atCap && b.lostNextWeek > 0 && !activeDiscs.has(b.discipline))
    .sort((a, b) => b.lostNextWeek - a.lostNextWeek || DISCIPLINES.indexOf(a.discipline) - DISCIPLINES.indexOf(b.discipline));
  for (const bank of full) {
    const d = bank.discipline;
    let use: { id: string; queued: boolean } | null = null;
    for (const id of r.queue) {
      const node = nodeById(ctx.data, id);
      if (node && node.discipline === d && !r.active.includes(id) && isStartable(node, r, era, state.tick, B)) {
        use = { id, queued: true };
        break;
      }
    }
    if (!use) {
      const statuses = nodeStatuses(state, ctx.data, ctx.balance);
      let cheapest: { id: string; cost: number } | null = null;
      for (const n of ctx.data.techTree) {
        if (n.discipline !== d || statuses[n.id] !== 'available' || r.queue.includes(n.id)) continue;
        const cost = nodeCost(n, r, era, B, ctx.diff, V);
        if (!cheapest || cost < cheapest.cost || (cost === cheapest.cost && n.id < cheapest.id)) cheapest = { id: n.id, cost };
      }
      if (cheapest) use = { id: cheapest.id, queued: false };
    }
    if (!use) continue;
    return {
      heldId: held.id,
      heldName: held.name,
      etaWeeks: Number.isFinite(held.eta) ? Math.ceil(held.eta) : Number.POSITIVE_INFINITY,
      discipline: d,
      bank: bank.bank,
      cap: bank.cap,
      lost: bank.lostNextWeek,
      useId: use.id,
      useName: nodeById(ctx.data, use.id)?.name ?? use.id,
      useQueued: use.queued,
    };
  }
  return null;
}

function researchStallCause({ state, ctx, stall }: CauseInput): Draft | null {
  if (!stall) return null;
  const fix: Action[] = [{ type: 'queueResearch', nodeId: stall.useId, index: 0 }];
  const after = tryFix(state, ctx, fix);
  // The fix must hand the slot to the project that uses the bank.
  if (!after || !after.research.active.includes(stall.useId)) return null;
  const label = DISC_LABEL[stall.discipline];
  const finite = Number.isFinite(stall.etaWeeks);
  const held = finite ? `holds the slot for ${weeksText(stall.etaWeeks)}` : 'holds the slot, gaining no RP';
  return {
    cause: 'research-stall',
    text: `${stall.heldName} ${held}; ${label} bank full.`,
    fixText: `Research ${stall.useName} first: it uses the ${label} bank.`,
    fix,
    hold: [],
    screen: 'tech',
    focus: 'research-queue',
    replaces: ['research-overflow'],
    numbers: { ...(finite ? { etaWeeks: stall.etaWeeks } : {}), bank: stall.bank, cap: stall.cap, lost: stall.lost },
    runwayAfter: committedOf(state, ctx).runway,
  };
}

function researchCause({ state, ctx, k, stall }: CauseInput): Draft | null {
  const r = state.research;
  const alerts = researchAlerts(state, ctx.data, ctx.balance);
  const unstaffed = researchQueuedButUnstaffed(state);
  const base = { cause: 'research' as const, hold: [] as ActionType[], screen: 'tech' as const, focus: 'research-queue', replaces: ['research-stalled', 'research-overflow', 'research-unqueued', 'research-unstaffed'] };
  const runwayNow = committedOf(state, ctx).runway;
  let totalRate = 0;
  for (const d of DISCIPLINES) totalRate += state.company.rpRate[d];
  const rp = (x: number): string => (x >= 10 ? String(Math.round(x)) : x.toFixed(1));

  if (alerts.length > 0 || unstaffed) {
    // Stalled: a queued item waits on a prerequisite nobody queued.
    for (const id of r.queue) {
      const node = nodeById(ctx.data, id);
      if (!node) continue;
      for (const reason of blockReasons(node, state, ctx.balance.research)) {
        if (reason.kind !== 'missingAll' && reason.kind !== 'missingAny') continue;
        if (reason.kind === 'missingAny' && reason.nodeIds.some((p) => r.queue.includes(p))) continue;
        const pre = reason.nodeIds.find((p) => r.owned[p] === undefined && !r.queue.includes(p));
        if (pre === undefined) continue;
        const preName = nodeById(ctx.data, pre)?.name ?? pre;
        const fix: Action[] = [{ type: 'queueResearch', nodeId: pre, index: 0 }];
        const ok = tryFix(state, ctx, fix) !== null;
        const idle = r.active.length === 0;
        return {
          ...base,
          text: idle ? `${rp(totalRate)} RP/wk is wasted: ${node.name} waits for ${preName}.` : `${node.name} waits for ${preName}, which is not queued.`,
          fixText: `Queue ${preName}.`,
          fix: ok ? fix : [],
          numbers: { rp: idle ? totalRate : 0 },
          runwayAfter: runwayNow,
        };
      }
    }
    // Overflow / unqueued: a full bank is losing RP.
    // A bank the research-stall item already handles is left to it (playtest M38 #2).
    const banks = researchBanks(state, ctx.balance).filter((b) => b.lostNextWeek >= ALERTS.research.minLostRp && b.discipline !== stall?.discipline);
    banks.sort((a, b) => b.lostNextWeek - a.lostNextWeek || DISCIPLINES.indexOf(a.discipline) - DISCIPLINES.indexOf(b.discipline));
    const bank = banks[0];
    if (bank) {
      const d = bank.discipline;
      const queuedHere = r.queue.find((id) => nodeById(ctx.data, id)?.discipline === d);
      let fix: Action[] = [];
      let name = '';
      if (queuedHere !== undefined) {
        fix = [{ type: 'queueResearch', nodeId: queuedHere, index: 0 }];
        name = nodeById(ctx.data, queuedHere)?.name ?? queuedHere;
      } else {
        const statuses = nodeStatuses(state, ctx.data, ctx.balance);
        let cheapest: { id: string; cost: number } | null = null;
        for (const n of ctx.data.techTree) {
          if (n.discipline !== d || statuses[n.id] !== 'available') continue;
          const cost = researchCost(state, n.id, ctx.data, ctx.balance)?.total ?? Number.POSITIVE_INFINITY;
          if (!cheapest || cost < cheapest.cost || (cost === cheapest.cost && n.id < cheapest.id)) cheapest = { id: n.id, cost };
        }
        if (cheapest) {
          fix = [{ type: 'queueResearch', nodeId: cheapest.id, index: null }];
          name = nodeById(ctx.data, cheapest.id)?.name ?? cheapest.id;
        }
      }
      const ok = fix.length > 0 && tryFix(state, ctx, fix) !== null;
      return {
        ...base,
        text: `${rp(bank.lostNextWeek)} RP/wk is wasted: the ${DISC_LABEL[d]} bank is full.`,
        fixText: ok ? (queuedHere !== undefined ? `Queue ${name} first.` : `Queue ${name}.`) : `Nothing in ${DISC_LABEL[d]} can be queued yet.`,
        fix: ok ? fix : [],
        numbers: { rp: bank.lostNextWeek },
        runwayAfter: runwayNow,
      };
    }
    if (unstaffed) {
      return {
        ...base,
        text: `${plural(r.queue.length, 'technology is', 'technologies are')} queued, but nobody does research.`,
        fixText: 'Assign a researcher on the People screen.',
        fix: [],
        numbers: { queued: r.queue.length },
        runwayAfter: runwayNow,
      };
    }
  }

  // Thin: early research spread over more fields than the queue uses.
  if (state.world.era > k.thinMaxEra) return null;
  const staffed = new Set<Discipline>();
  for (const e of state.company.staff) if (e.assignment.kind === 'research') staffed.add(e.assignment.discipline);
  const activeDiscs = new Set<Discipline>();
  for (const id of r.active) {
    const n = nodeById(ctx.data, id);
    if (n) activeDiscs.add(n.discipline);
  }
  if (staffed.size <= k.thinMaxFields || staffed.size <= activeDiscs.size) return null;
  const left = new Map<Discipline, number>();
  for (const id of r.queue) {
    const n = nodeById(ctx.data, id);
    if (!n) continue;
    const cost = researchCost(state, id, ctx.data, ctx.balance)?.total ?? 0;
    left.set(n.discipline, (left.get(n.discipline) ?? 0) + Math.max(0, cost - (r.progress[id] ?? 0)));
  }
  let target: Discipline | null = null;
  for (const d of DISCIPLINES) if ((left.get(d) ?? 0) > 0 && (target === null || (left.get(d) ?? 0) > (left.get(target) ?? 0))) target = d;
  if (target === null) return null;
  const to = { kind: 'research' as const, discipline: target };
  const movers = state.company.staff
    .filter((e) => e.assignment.kind === 'research' && !left.has(e.assignment.discipline) && assignmentError(e.role, to) === null)
    .map((e) => e.id)
    .sort();
  if (movers.length === 0) return null;
  const fix: Action[] = [{ type: 'assignMany', employeeIds: movers, assignment: to }];
  if (tryFix(state, ctx, fix) === null) return null;
  const people = peopleOf(state, movers.length);
  const ramp = ctx.balance.economy.refocusRampWeeks;
  return {
    ...base,
    text: `Research is split over ${String(staffed.size)} fields; the queue uses ${String(left.size)}.`,
    fixText: `Move ${plural(people, 'person', 'people')} to ${DISC_LABEL[target]}: ${String(ramp)} weeks at half speed.`,
    fix,
    numbers: { fields: staffed.size, queued: left.size, people, rampWeeks: ramp },
    runwayAfter: runwayNow,
  };
}

/**
 * M39 F3 (m39-living-market.md §F3): idle cash in eras ≤ idleCashMaxEra. A "Soon" item when cash ≥ idleCashYears ×
 * weeksPerYear × the weekly burn; Go opens the People screen's recruiting drive. No direct fix (hiring is a choice).
 * Only once a product has launched: a fresh garage ($30k against a founder's ~$60/wk) is not a hoard, and the garage
 * goals already point it at its first hire.
 */
function idleCashCause({ state, ctx, k }: CauseInput): Draft | null {
  const co = state.company;
  const burn = co.burn.total;
  const wpy = ctx.balance.time.weeksPerYear;
  if (state.world.era > k.idleCashMaxEra || !(burn > 0) || co.cash < k.idleCashYears * wpy * burn) return null;
  if (!state.products.some((p) => p.launchedTick !== null)) return null;
  const years = Math.floor(co.cash / (wpy * burn));
  const refresh = eraValue(ctx.balance.economy.refreshWeeks, state.world.era);
  return {
    cause: 'idle-cash',
    text: `Invest: ${plural(years, 'year', 'years')} of costs in the bank.`,
    fixText: `Hire researchers (pool refreshes every ${weeksText(refresh)}) or run a recruiting drive.`,
    fix: [],
    hold: [],
    screen: 'people',
    focus: 'recruiting-drive',
    replaces: [],
    numbers: { years, refreshWeeks: refresh },
    runwayAfter: committedOf(state, ctx).runway,
  };
}

const CAUSES: Record<AdviceCause, (input: CauseInput) => Draft | null> = {
  payroll: payrollCause,
  'no-product': noProductCause,
  office: officeCause,
  'idle-staff': idleStaffCause,
  marketing: marketingCause,
  debt: debtCause,
  'cash-out': cashOutCause,
  'research-stall': researchStallCause,
  research: researchCause,
  'idle-cash': idleCashCause,
};

/**
 * Up to `k.maxItems` survival advice items, worst first (severity, then the fixed cause order), one per cause.
 * Never a growth move. `[]` once the run is over.
 */
export function advise(state: GameState, ctx: AdvisorCtx, k: AdvisorKnobs = ALERTS.advisor): Advice[] {
  if (state.status !== 'running') return [];
  const F = figuresOf(state, ctx, k);
  const alertRunway = ctx.balance.economy.alertRunwayWeeks;
  const moneySeverity: AdviceSeverity = F.broke || (F.runway !== null && F.runway < alertRunway) ? 'bad' : 'warn';
  const input: CauseInput = { state, ctx, k, F, stall: researchStall(state, ctx, k) };
  const items: Advice[] = [];
  for (const cause of ADVICE_ORDER) {
    const d = CAUSES[cause](input);
    if (d) items.push({ ...d, severity: cause === 'research' ? 'info' : cause === 'research-stall' || cause === 'idle-cash' ? 'warn' : moneySeverity });
  }
  items.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || ADVICE_ORDER.indexOf(a.cause) - ADVICE_ORDER.indexOf(b.cause));
  return items.slice(0, k.maxItems);
}

/** Alert ids and `hint:<kind>` ids hidden by the shown items (§2.4). */
export function replacedByAdvice(items: readonly Advice[]): Set<string> {
  const out = new Set<string>();
  for (const a of items) for (const id of a.replaces) out.add(id);
  return out;
}

// --- garage goals (§4) ----------------------------------------------------------------------------------------

export type GoalId = 'hire' | 'research' | 'ship' | 'sell' | 'break-even' | 'fund';
export type ChecklistKnobs = AlertKnobs['checklist'];

export interface GarageGoal {
  id: GoalId;
  /** ≤ 8 words. */
  label: string;
  met: boolean;
  screen: AdviceScreen;
  focus: string;
}

/** Garage goals apply in era 1 of the default (garage) scenario only. */
export function garageGoalsApply(state: GameState): boolean {
  return state.world.era === 1 && state.meta.scenarioId === BALANCE.meta.defaultScenarioId;
}

/** The six first-two-years goals and whether each holds now (the UI latches completion). [] outside the garage. */
export function garageGoals(state: GameState, k: ChecklistKnobs = ALERTS.checklist): GarageGoal[] {
  if (!garageGoalsApply(state)) return [];
  const co = state.company;
  const f = state.finance;
  const mv = moneyView(state).committed;
  const banked = mv.net >= 0 && co.cash >= k.fundWeeks * mv.outflow;
  return [
    { id: 'hire', label: 'Hire your first engineer', met: co.staff.some((e) => !e.isFounder && e.role === 'engineer'), screen: 'people', focus: 'candidates' },
    { id: 'research', label: 'Finish one technology', met: state.research.purchasedCount >= 1, screen: 'tech', focus: 'tech-graph' },
    { id: 'ship', label: 'Ship a product', met: state.products.some((p) => p.launchedTick !== null), screen: 'products', focus: 'new-product' },
    { id: 'sell', label: `Sell ${money(k.sellWeekly)} a week`, met: co.revenueLastWeek >= k.sellWeekly, screen: 'products', focus: 'marketing' },
    {
      id: 'break-even',
      label: 'Break even for a quarter',
      met: f.quarters.some((q) => q.netIncome >= 0 && q.revenue > 0),
      screen: 'finance',
      focus: 'runway',
    },
    {
      id: 'fund',
      label: `Raise a round, or bank ${String(k.fundWeeks)} weeks' costs`,
      met: f.rounds.length >= 1 || banked,
      screen: 'finance',
      focus: 'funding',
    },
  ];
}
