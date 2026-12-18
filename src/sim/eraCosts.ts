// M29 fix C (E2): what an era change does to pay, rent and overhead, and what that does to the runway. Display only:
// pure reads of GameState and BALANCE, no rule, no state. The sim re-indexes salaries, rent and per-head overhead to
// `company.wageIndex x unitSize` (systems/staff.ts). M30 E2 (design-m30-b.md §2): after an era change the pay level
// `company.wageIndex` climbs linearly to `wageIndex[era]` over `wageRampWeeks`, while `unitSize` climbs toward
// `unitSizeByEra[era]` over about a year (`unitSizeLerp`). So nothing lands at once: both parts ramp in.
import { ALERTS, BALANCE } from '../data/balance';
import type { Balance } from '../data/balance';
import { gameData } from '../data';
import { tickOfYear } from './calendar';
import { eraValue } from './economy';
import { moneyView } from './moneyView';
import { eraScale } from './scale';
import type { DeepReadonly, GameData, GameState } from './types';

export interface EraCostRamp {
  /** eraScale(target era) / the company's current wageScale: what pay, rent and overhead still have to multiply by. */
  ratio: number;
  /** The pay-level part of it: wageIndex[target era] / company.wageIndex (it ramps in over `rampWeeks`). */
  step: number;
  /** Weeks until the pay-level part is complete (0 when nothing is left of it). */
  rampWeeks: number;
  /** salaries + rent + overhead now ($/week): what the ratio applies to. */
  base: number;
  /** base x (ratio - 1): the extra $/week once the ramp is complete. */
  extraPerWeek: number;
}

/** Weeks the pay level needs to climb from `from` to wageIndex[era] at that era's weekly step (M30 E2). */
function payRampWeeks(from: number, era: number, balance: DeepReadonly<Balance>): number {
  const B = balance.economy;
  const target = eraValue(B.wageIndex, era);
  if (!(from > 0) || from >= target || B.wageRampWeeks <= 0) return 0;
  const prev = era > 1 ? eraValue(B.wageIndex, era - 1) : target;
  const stepSize = (target - prev) / B.wageRampWeeks;
  return stepSize > 0 ? Math.ceil((target - from) / stepSize - RAMP_WEEKS_EPS) : 0;
}

/** Float tolerance when counting ramp weeks. Not a tunable. */
const RAMP_WEEKS_EPS = 1e-6;

/** The pay/rent/overhead ramp still to come if the company were in `era` (default: the current one). */
export function eraCostRamp(state: GameState, era: number = state.world.era, balance: DeepReadonly<Balance> = BALANCE): EraCostRamp {
  const L = moneyView(state, balance).committed.lines;
  const base = L.salaries + L.rent + L.other;
  const wageScale = state.company.wageScale > 0 ? state.company.wageScale : 1;
  const ratio = eraScale(era, balance) / wageScale;
  const wageNow = state.company.wageIndex > 0 ? state.company.wageIndex : eraValue(balance.economy.wageIndex, state.world.era);
  const step = eraValue(balance.economy.wageIndex, era) / wageNow;
  return { ratio, step, rampWeeks: payRampWeeks(wageNow, era, balance), base, extraPerWeek: base * Math.max(0, ratio - 1) };
}

/**
 * Weeks `cash` lasts when the weekly deficit is `deficit` now and grows linearly by `extra` over `rampWeeks` (then
 * stays at deficit + extra); null when it never runs out. `deficit` may be negative (a profit).
 */
export function runwayThroughRamp(cash: number, deficit: number, extra: number, rampWeeks: number): number | null {
  if (cash <= 0) return deficit > 0 || extra > 0 ? 0 : null;
  const T = Math.max(0, rampWeeks);
  // During the ramp: D(t) = deficit t + extra t² / (2T); its maximum on [0, T] is at T or at the end of the ramp.
  if (T > 0) {
    const a = extra / (2 * T);
    const spentAtT = deficit * T + a * T * T;
    if (spentAtT >= cash) {
      // Smallest t in (0, T] with a t² + deficit t − cash = 0.
      if (a <= 0) return deficit > 0 ? cash / deficit : T;
      return (-deficit + Math.sqrt(deficit * deficit + 4 * a * cash)) / (2 * a);
    }
    const full = deficit + extra;
    return full > 0 ? T + (cash - spentAtT) / full : null;
  }
  const full = deficit + extra;
  return full > 0 ? cash / full : null;
}

export interface EraCostOutlook extends EraCostRamp {
  era: number;
  /** null in the last era. */
  nextEra: number | null;
  nextName: string | null;
  /** First tick the next era can start (its window opens), and the same in weeks from now (0 once open). */
  weeksToEarliest: number;
  windowYears: [number, number] | null;
  /** Cash lasts this many weeks from today if the era arrives at its earliest date and costs ramp fully (null: still not losing money). */
  runwayAfter: number | null;
  /** The headline runway today (committed pace). */
  runwayNow: number | null;
  /** True when the era change adds a cost worth warning about (extraPerWeek over `ALERTS.era.minExtraShare` of the base). */
  rises: boolean;
  /** The runway after the change is short enough to alert (see `ALERTS.era.alertRunwayWeeks`) and the change is near. */
  alert: boolean;
}

/** The next era's cost jump and the runway through it (worst case: it arrives at the window's earliest date). */
export function eraCostOutlook(
  state: GameState,
  data: GameData = gameData,
  balance: DeepReadonly<Balance> = BALANCE,
): EraCostOutlook | null {
  const era = state.world.era;
  const W = balance.world;
  const win = W.eraWindow[era - 1] as readonly [number, number] | undefined;
  if (era >= W.eraCount || !win) return null;
  const nextEra = era + 1;
  const ramp = eraCostRamp(state, nextEra, balance);
  const mv = moneyView(state, balance).committed;
  const tMin = tickOfYear(win[0], balance.time.epoch);
  const weeksToEarliest = Math.max(0, tMin - state.tick);
  const netAfter = mv.net - ramp.extraPerWeek;
  let runwayAfter: number | null = null;
  if (netAfter < 0) {
    // M30 E2: from the earliest arrival the extra cost phases in over the ramp (pay level and seat size together).
    const cashThen = state.company.cash + Math.min(0, mv.net) * weeksToEarliest;
    const after = runwayThroughRamp(cashThen, -mv.net, ramp.extraPerWeek, balance.economy.wageRampWeeks);
    runwayAfter = cashThen <= 0 ? (mv.runway ?? 0) : after === null ? null : weeksToEarliest + after;
  }
  const rises = ramp.base > 0 && ramp.ratio - 1 >= ALERTS.era.minRise;
  const alert =
    rises &&
    runwayAfter !== null &&
    runwayAfter < ALERTS.era.alertRunwayWeeks &&
    weeksToEarliest <= ALERTS.era.alertLeadWeeks &&
    (mv.runway === null || runwayAfter < mv.runway);
  return {
    ...ramp,
    era,
    nextEra,
    nextName: data.eras[era]?.name ?? `Era ${String(nextEra)}`,
    weeksToEarliest,
    windowYears: [win[0], win[1]],
    runwayAfter,
    runwayNow: mv.runway,
    rises,
    alert,
  };
}

/** "x3.0 in all over about a year (...)" for the change into `era`; used by the era-change note and the tooltips. */
export function eraRiseText(ramp: EraCostRamp, money: (n: number) => string): string {
  const x = (v: number): string => `x${v.toFixed(2).replace(/\.?0+$/, '')}`;
  const weeks = `${String(ramp.rampWeeks)} week${ramp.rampWeeks === 1 ? '' : 's'}`;
  const amount = `(about +${money(ramp.extraPerWeek)}/wk at your size)`;
  if (ramp.ratio - ramp.step > 0.05) {
    const pay = ramp.step > 1 && ramp.rampWeeks > 0 ? `the pay level ${x(ramp.step)} over ${weeks}, and ` : '';
    return `pay, rent and overhead rise ${x(ramp.ratio)} in all over about a year: ${pay}each staff seat grows to stand for more people ${amount}`;
  }
  if (ramp.rampWeeks > 0) return `pay, rent and overhead rise ${x(ramp.ratio)} over ${weeks} ${amount}`;
  return `pay, rent and overhead rise ${x(ramp.ratio)} ${amount}`;
}

/** One sentence for the turn of an era (the era-change note), or null when the era did not change. */
export function eraChangeNote(prev: GameState, next: GameState, money: (n: number) => string, balance: DeepReadonly<Balance> = BALANCE): string | null {
  if (next.world.era <= prev.world.era) return null;
  // M30 E2: nothing has moved yet in `next` (the pay level starts climbing in the new era's first week), so the
  // ramp is read from it: what pay, rent and overhead still multiply by, and over how many weeks.
  const ramp = eraCostRamp(next, next.world.era, balance);
  return `Era ${String(next.world.era)} costs: ${eraRiseText(ramp, money)}. Revenue does not rise by itself: check the runway.`;
}
