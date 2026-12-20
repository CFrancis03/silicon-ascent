// Pipeline step 7 — finance (docs/specs/finance.md §3; extends economy.md step 7a). Per week: cash flow
// (revenue − COGS − marketing − burn − interest − principal − integrations − listing cost), the ledger and
// revenue EMA, loan amortization, board-pressure decay, investor targets falling due, the quarter close
// (records, YoY history, earnings vs expectations, covenants, loss-quarter pressure, startup deal flow),
// board (low runway, ultimatum), integrations (acquired RP), expiry of term sheets / buyout offers, and
// finally the company value (7d; computed last so it reflects this week's fees and earnings reaction).
// O(loans + targets + integrations + products) per week; the quarter close is O(1) plus deal flow.
//
// Ordering choices (spec ambiguities): the weekly pressure decay runs before this week's additions, so a
// spike to the maximum is not shaved below the firing threshold by the same week's decay; the bankruptcy
// counter reads end-of-step cash (after covenant waiver fees).
import * as financeModule from '../finance';
import * as formatModule from '../format';
import * as irModule from '../investorRelations';
import * as mathModule from '../math';
import * as mnaModule from '../mna';
import * as scaleModule from '../scale';
import * as typesModule from '../types';
import * as valuationModule from '../valuation';
import type { Discipline, FinanceState, GameState, Integration, Loan, LogEntry, PublicState, QuarterRecord, System, TickContext } from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { closesSince, emptyQuarter, hasBoard, hasInvestors, inHoneymoon, macroLevels, pressureMult, queueEvent, withDefaultGuidance } = financeModule;
const { formatMoney } = formatModule;
const { irWeek } = irModule;
const { clamp } = mathModule;
const { refreshStartupDeals, settleStakes } = mnaModule;
const { eraScale } = scaleModule;
const { DISCIPLINES } = typesModule;
const { markParts, playerNetMargin, playerStakeValue, quarterFracOf, valuationOf } = valuationModule;

/** M39 E1: the beat multiplier after `sandbag` Conservative answers in a row: sandbagMult^max(0, sandbag − sandbagFree). */
export function sandbagBeatMult(sandbag: number, E: { sandbagFree: number; sandbagMult: number }): number {
  const extra = Math.max(0, sandbag - E.sandbagFree);
  return extra === 0 ? 1 : E.sandbagMult ** extra;
}

/**
 * M39 E1: an earnings call follows the quarter closing at `tick` when |s| ≥ callMinSurprise or at the fiscal-year close
 * (quarterIndex % callEveryQuarters = 0, quarterIndex = (tick + 1) / weeksPerQuarter counted from the epoch).
 */
export function callDue(tick: number, s: number, weeksPerQuarter: number, E: { callEveryQuarters: number; callMinSurprise: number }): boolean {
  if (Math.abs(s) >= E.callMinSurprise) return true;
  const quarterIndex = Math.round((tick + 1) / weeksPerQuarter);
  return E.callEveryQuarters <= 1 || quarterIndex % E.callEveryQuarters === 0;
}

/** Float tolerance for "a loan is repaid" (relative to its original principal). Not a tunable. */
const LOAN_EPS = 1e-9;
/** Unit conversion, not a tuning knob: a fractional surprise (0.12) as whole percent (12) for the event text. */
const PERCENT = 100;

const pctText = (x: number): string => `${x >= 0 ? '+' : ''}${(PERCENT * x).toFixed(1)}%`;

/**
 * Quarter-close log line (text only): the combined surprise that moves sentiment, pressure and reputation, split into
 * its revenue and net-income parts, so a revenue beat that still "missed" explains itself.
 */
function quarterText(s: number, rev: number, expRev: number, ni: number, expNi: number, niWeight: number, fmt: (n: number) => string): string {
  const denom = Math.max(1, expRev);
  const revS = (rev - expRev) / denom;
  const niS = (niWeight * (ni - expNi)) / denom;
  return (
    `Quarterly results: ${s < 0 ? 'missed' : 'beat'} expectations by ${pctText(Math.abs(s)).replace('+', '')} overall. ` +
    `Revenue ${fmt(rev)} vs ${fmt(expRev)} expected (${pctText(revS)}); ` +
    `net income ${fmt(ni)} vs ${fmt(expNi)} expected (${pctText(niS)} of expected revenue, counted ${String(niWeight)}x).`
  );
}

/** Step 7: stake fates first (M27 §1.2: a dead or absorbed rival settles before this week's cash flow), then the week. */
export const financeSystem: System = (state, ctx) => financeWeek(settleStakes(state, ctx), ctx);

const financeWeek: System = (state, ctx) => {
  const B = ctx.balance.finance;
  const L = B.loans;
  const W = ctx.balance.time.weeksPerYear;
  const tick = state.tick;
  const co0 = state.company;
  const f0 = state.finance;
  const era = state.world.era;
  const logs: LogEntry[] = [];

  // 7a cash flow.
  let interest = 0;
  let principalDue = 0;
  for (const l of f0.loans) {
    interest += (l.principal * l.rateAnnual) / W;
    principalDue += isCalled(l, tick) ? l.principal : Math.min(l.principal, l.original / l.termWeeks);
  }
  let integrationCost = 0;
  for (const it of f0.integrations) integrationCost += it.weeklyCost;
  const publicCost = f0.public ? B.ipo.publicCost * eraScale(era, ctx.balance) : 0;
  const revenue = co0.revenueLastWeek;
  const cogs = co0.cogsLastWeek;
  // M30 D15: contract research bought by the staff step this week (company.contractResearch.spend).
  const opex = co0.marketingLastWeek + co0.burn.total + integrationCost + publicCost + co0.contractResearch.spend;
  const netIncome = revenue - cogs - opex - interest;
  let cash = co0.cash + netIncome - principalDue;
  let investorRep = co0.reputation.investor;
  const repMax = ctx.balance.economy.scaleMax;

  // 7b ledger.
  const q0 = f0.quarter;
  const f: FinanceState = {
    ...f0,
    quarter: {
      weeks: q0.weeks + 1,
      revenue: q0.revenue + revenue,
      cogs: q0.cogs + cogs,
      opex: q0.opex + opex,
      interest: q0.interest + interest,
      netIncome: q0.netIncome + netIncome,
    },
    revenueEma: f0.revenueEma + B.revenueAlpha * (revenue - f0.revenueEma),
    interestLastWeek: interest,
  };

  // 7c loans.
  if (f0.loans.length > 0) {
    const loans: Loan[] = [];
    for (const l of f0.loans) {
      const paid = isCalled(l, tick) ? l.principal : Math.min(l.principal, l.original / l.termWeeks);
      const principal = l.principal - paid;
      if (principal > l.original * LOAN_EPS) loans.push({ ...l, principal });
    }
    f.loans = loans;
  }

  // Board pressure: decay first, then this week's additions (see header).
  const mult = pressureMult(state, ctx.diff);
  const board = hasBoard(f);
  f.boardPressure = clamp(f.boardPressure - B.pressureDecay, 0, B.maxPressure);
  const addPressure = (x: number): void => {
    if (board && x > 0) f.boardPressure = clamp(f.boardPressure + x * mult, 0, B.maxPressure);
  };
  const relieve = (x: number): void => {
    f.boardPressure = clamp(f.boardPressure - x, 0, B.maxPressure);
  };
  const annualRevenue = f.revenueEma * W;

  // 7e investor targets.
  if (f.targets.length > 0) {
    const open = [];
    for (const t of f.targets) {
      if (t.dueTick > tick) {
        open.push(t);
        continue;
      }
      const ratio = annualRevenue / Math.max(1, t.annualRevenue);
      if (ratio >= 1) {
        investorRep += B.targetHitRep;
        relieve(B.targetHitRelief);
        logs.push({ tick, kind: 'good', text: `Investor target met: ${money(annualRevenue)} annual revenue (target ${money(t.annualRevenue)}).` });
      } else {
        const shortfall = 1 - ratio;
        investorRep -= B.targetMissRep * shortfall;
        addPressure(B.targetMissPressure * shortfall);
        logs.push({ tick, kind: 'bad', text: `Investor target missed: ${money(annualRevenue)} annual revenue against ${money(t.annualRevenue)} promised.` });
      }
    }
    f.targets = open;
  }

  // 7f quarter close.
  let quarterClosed = false;
  let earningsSurprise: number | null = null;
  if ((tick + 1) % ctx.balance.time.weeksPerQuarter === 0) {
    quarterClosed = true;
    const q = f.quarter;
    const rec: QuarterRecord = {
      endTick: tick,
      weeks: q.weeks,
      revenue: q.revenue,
      cogs: q.cogs,
      opex: q.opex,
      interest: q.interest,
      netIncome: q.netIncome,
      surprise: null,
    };
    // revQ′ and the trailing margin include this close (the street's bar reads them below).
    f.quarters = pushBounded(f.quarters, rec, B.quartersKept);
    f.revQ = pushBounded(f.revQ, f.revenueEma, B.revQKept);
    if (f.public) {
      const pub0 = f.public;
      let pub: PublicState = { ...f.public };
      if (pub0.expectedRevenue > 0) {
        const expRev = pub0.expectedRevenue;
        const denom = Math.max(1, expRev);
        const s = (q.revenue - expRev) / denom + (B.niWeight * (q.netIncome - pub0.expectedNetIncome)) / denom;
        // M27 §4: beats move sentiment half as much as misses. M39 E1: a beat after sandbagging (Conservative answers
        // beyond earnings.sandbagFree in a row) counts sandbagMult less per extra Conservative answer.
        const k = s >= 0 ? B.surpriseKBeat * sandbagBeatMult(f.sandbag, B.earnings) : B.surpriseK;
        pub.sentiment = clamp(pub.sentiment * Math.exp(k * clamp(s, -B.surpriseClamp, B.surpriseClamp)), B.sentimentMin, B.sentimentMax);
        if (s < 0) {
          addPressure(B.earningsMissPressure * Math.min(1, -s / B.missRef));
          investorRep -= B.earningsMissRep;
        } else {
          relieve(B.earningsBeatRelief);
          investorRep += B.earningsBeatRep;
        }
        rec.surprise = s;
        // M39 E1: the call (the guidance choice) only at the fiscal-year close or on a big surprise; otherwise the
        // street's default bar (set below) stands.
        if (callDue(tick, s, ctx.balance.time.weeksPerQuarter, B.earnings)) earningsSurprise = s;
        logs.push({
          tick,
          kind: s < 0 ? 'bad' : 'good',
          text: quarterText(s, q.revenue, expRev, q.netIncome, pub0.expectedNetIncome, B.niWeight, money),
        });
      }
      const honeymoon = inHoneymoon(closesSince(pub0.ipoTick, tick, ctx.balance.time.weeksPerQuarter), B);
      pub = withDefaultGuidance(pub, q.revenue, f.revQ, playerNetMargin(f, ctx.balance), honeymoon, era, B);
      pub.buybackThisQuarter = 0;
      f.public = pub;
      if (pub0.expectedRevenue <= 0) {
        // Nothing to measure against (a scenario that starts public, or no revenue expected): set the bar only.
        logs.push({ tick, kind: 'info', text: `Quarter closed: ${money(q.revenue)} revenue. The street now expects ${money(pub.expectedRevenue)} next quarter.` });
      }

      // Covenants (public with debt).
      let debt = 0;
      for (const l of f.loans) debt += l.principal;
      if (debt > 0) {
        const ok = cash >= L.covenantCashWeeks * co0.burn.total && debt <= L.covenantDebtToRevenue * annualRevenue;
        if (ok) {
          f.covenantBreaches = 0;
        } else {
          f.covenantBreaches += 1;
          const fee = L.waiverFee * debt;
          cash -= fee;
          addPressure(L.breachPressure);
          investorRep -= L.breachRep;
          logs.push({ tick, kind: 'bad', text: `Loan covenant breached: ${money(fee)} waiver fee.` });
          if (f.covenantBreaches >= L.callAfterBreaches) {
            f.loans = f.loans.map((l) => (l.calledDueTick === null ? { ...l, calledDueTick: tick + L.callWeeks } : l));
            logs.push({ tick, kind: 'bad', text: `The lenders call every loan: ${money(debt)} due in ${L.callWeeks} weeks.` });
          }
        }
      } else {
        f.covenantBreaches = 0;
      }
    }
    if (q.netIncome < 0 && hasInvestors(f)) addPressure(B.lossQuarterPressure * (f.public ? B.publicLossMult : 1));
    f.quarter = emptyQuarter();
  }

  // 7g board: low runway with investors; ultimatum.
  const netCash = netIncome - principalDue;
  if (board && netCash < 0 && Math.max(0, cash) / -netCash < B.lowRunwayWeeks) addPressure(B.lowRunwayPressure);
  let ultimatum = false;
  if (f.boardPressure >= B.ultimatumAt && f.founderEquity < B.controlEquity && tick >= f.ultimatumCooldownUntil) {
    ultimatum = true;
    f.ultimatumCooldownUntil = tick + B.ultimatumCooldown;
  }

  // 7h integrations: banked RP, decaying with attrition.
  let research = state.research;
  if (f.integrations.length > 0) {
    const banks = { ...research.banks };
    const kept: Integration[] = [];
    const keep = 1 - B.mna.integrationAttrition;
    for (const it of f.integrations) {
      const rpRate = { ...it.rpRate };
      let total = 0;
      for (const d of DISCIPLINES as readonly Discipline[]) {
        banks[d] += it.rpRate[d];
        rpRate[d] = it.rpRate[d] * keep;
        total += rpRate[d];
      }
      if (total < B.mna.integrationMinFrac * it.initialRp) {
        logs.push({ tick, kind: 'info', text: `The ${it.source} team has moved on; the integration is complete.` });
        continue;
      }
      kept.push({ ...it, rpRate, weeklyCost: it.weeklyCost * keep });
    }
    f.integrations = kept;
    research = { ...research, banks };
  }

  // 7i expiry.
  if (f.termSheet && tick >= f.termSheet.expiresTick) {
    f.termSheet = null;
    f.termSheetCooldownUntil = Math.max(f.termSheetCooldownUntil, tick + B.declineCooldown);
    logs.push({ tick, kind: 'info', text: 'The term sheet expired.' });
  }
  if (f.buyoutOffer && tick >= f.buyoutOffer.expiresTick) {
    f.buyoutOffer = null;
    f.buyoutCooldownUntil = tick + B.mna.buyoutCooldown;
    logs.push({ tick, kind: 'info', text: 'The buyout offer lapsed.' });
  }

  // 7j M30 L3 investor relations: paid from cash outside net income (like principal); the level moves toward its target.
  f.ir = irWeek(f0.ir, cash, f.revenueEma, f.public !== null, B.investorRelations);
  cash -= f.ir.spentLastWeek;

  const company = {
    ...co0,
    cash,
    negativeCashWeeks: cash <= 0 ? co0.negativeCashWeeks + 1 : 0,
    reputation: investorRep === co0.reputation.investor ? co0.reputation : { ...co0.reputation, investor: clamp(investorRep, 0, repMax) },
  };
  let s: GameState = { ...state, company, research, finance: f, log: logs.length > 0 ? state.log.concat(logs) : state.log };
  if (quarterClosed) {
    if (earningsSurprise !== null) s = queueEvent(s, 'earnings_call', { amount: Math.round(PERCENT * earningsSurprise) }, ctx);
    s = refreshStartupDeals(s, ctx);
  }
  if (ultimatum) s = queueEvent(s, 'board_ultimatum', { amount: Math.round(s.finance.boardPressure) }, ctx);

  // 7d company value; then (M28 C14) any stock split at the quarter close.
  const marked: GameState = { ...s, finance: markValue(s, ctx) };
  return quarterClosed ? applySplits(marked, ctx) : marked;
};

/** Loop guard for applySplits (not a balance knob): at most this many splits in one quarter close. */
const MAX_SPLITS_PER_CLOSE = 12;

/**
 * M28 C14 stock splits (display only; nothing in the sim reads the price level): while the shown price
 * marketCap / shares / ratio^splits ≥ ipo.split.at, splits += 1, with one log line per split.
 */
export function applySplits(state: GameState, ctx: Pick<TickContext, 'balance'>): GameState {
  const pub = state.finance.public;
  if (!pub || pub.shares <= 0) return state;
  const { at, ratio } = ctx.balance.finance.ipo.split;
  // A non-positive threshold or a ratio ≤ 1 would never end the loop below: no splits.
  if (!(at > 0) || !(ratio > 1)) return state;
  const raw = pub.marketCap / pub.shares;
  let splits = pub.splits;
  const logs: LogEntry[] = [];
  const maxSplits = pub.splits + MAX_SPLITS_PER_CLOSE;
  while (splits < maxSplits && raw / ratio ** splits >= at) {
    const before = raw / ratio ** splits;
    splits += 1;
    logs.push({ tick: state.tick, kind: 'info', text: `${String(ratio)}-for-1 stock split: ${sharePrice(before)} → ${sharePrice(before / ratio)} a share.` });
  }
  if (splits === pub.splits) return state;
  return { ...state, finance: { ...state.finance, public: { ...pub, splits } }, log: state.log.concat(logs) };
}

function isCalled(l: Loan, tick: number): boolean {
  return l.calledDueTick !== null && l.calledDueTick <= tick;
}

function pushBounded<T>(list: readonly T[], item: T, max: number): T[] {
  const out = list.length >= max ? list.slice(list.length - max + 1) : list.slice();
  out.push(item);
  return out;
}

/** A share price for the split log: whole dollars with thousands commas from $100, else cents ("$1,240", "$12.40"). */
export function sharePrice(v: number): string {
  if (v < 100) return `$${v.toFixed(2)}`;
  return `$${String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

function money(v: number): string {
  return formatMoney(v);
}

/**
 * 7d: the parts (valuationOf with the player's revenue EMA, quarter closes, ledger margin, cash, debt, techs, live
 * products and stakes). Private: valuation = fundamental (cash 1×). Public: the sentiment walk
 * ln S' = ln S × (1 − revert) + N(0, vol), then marketCap = marketCapOf(parts, S', public) = operating × S' + cashValue
 * + stakeValue − debt (M27 §2: sentiment prices the business, not the bank balance). Returns the updated finance slice.
 */
function markValue(state: GameState, ctx: TickContext): FinanceState {
  const B = ctx.balance.finance;
  const f = state.finance;
  let debt = 0;
  for (const l of f.loans) debt += l.principal;
  let liveProducts = 0;
  for (const p of state.products) if (p.stage !== 'development' && p.stage !== 'retired') liveProducts += 1;
  const parts = valuationOf(
    {
      revenueEma: f.revenueEma,
      revQ: f.revQ,
      quarterFrac: quarterFracOf(state.tick, ctx.balance),
      investorRep: state.company.reputation.investor,
      netMargin: playerNetMargin(f, ctx.balance),
      cash: state.company.cash,
      debt,
      techs: state.research.purchasedCount,
      liveProducts,
      stakeValue: playerStakeValue(state),
      irLevel: f.ir.level,
    },
    state.world.era,
    macroLevels(state).valuation,
    ctx.balance,
  );
  if (!f.public) return { ...f, valuation: parts.fundamental, valuationParts: parts };
  const ls = Math.log(f.public.sentiment) * (1 - B.sentimentRevert) + ctx.rng.normal(0, B.stockVol);
  const sentiment = clamp(Math.exp(ls), B.sentimentMin, B.sentimentMax);
  const marked = markParts(parts, sentiment, true, ctx.balance);
  const marketCap = marked.value;
  return { ...f, valuation: marketCap, valuationParts: marked, public: { ...f.public, sentiment, marketCap } };
}
