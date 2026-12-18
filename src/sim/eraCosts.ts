// M29 fix C (E2): what an era change does to pay, rent and overhead, and what that does to the runway. Display only:
// pure reads of GameState and BALANCE, no rule, no state. The sim re-indexes salaries, rent and per-head overhead to
// `wageIndex[era] x unitSize` (systems/staff.ts); `unitSize` then climbs toward `unitSizeByEra[era]` over about a year
// (`unitSizeLerp`). So a change of era costs a step now (the wageIndex ratio) and a ramp afterwards (the unit-size ratio).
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
  /** The wageIndex part of it (the step that lands at once on an era change). */
  step: number;
  /** salaries + rent + overhead now ($/week): what the ratio applies to. */
  base: number;
  /** base x (ratio - 1): the extra $/week once the ramp is complete. */
  extraPerWeek: number;
}

/** The pay/rent/overhead ramp still to come if the company were in `era` (default: the current one). */
export function eraCostRamp(state: GameState, era: number = state.world.era, balance: DeepReadonly<Balance> = BALANCE): EraCostRamp {
  const L = moneyView(state, balance).committed.lines;
  const base = L.salaries + L.rent + L.other;
  const wageScale = state.company.wageScale > 0 ? state.company.wageScale : 1;
  const ratio = eraScale(era, balance) / wageScale;
  const step = eraValue(balance.economy.wageIndex, era) / eraValue(balance.economy.wageIndex, state.world.era);
  return { ratio, step, base, extraPerWeek: base * Math.max(0, ratio - 1) };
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
    const cashThen = state.company.cash + Math.min(0, mv.net) * weeksToEarliest;
    runwayAfter = cashThen <= 0 ? mv.runway ?? 0 : weeksToEarliest + cashThen / -netAfter;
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

/** "x1.5 now, up to x3.0 over about a year" for the step into `era`; used by the era-change note and the tooltips. */
export function eraRiseText(ramp: EraCostRamp, money: (n: number) => string): string {
  const step = `x${ramp.step.toFixed(2).replace(/\.?0+$/, '')}`;
  const full = `x${ramp.ratio.toFixed(2).replace(/\.?0+$/, '')}`;
  const tail = ramp.ratio - ramp.step > 0.05 ? `, then up to ${full} in all as each staff seat grows to stand for more people over about a year` : '';
  return `pay, rent and overhead rise ${step} at once${tail} (about +${money(ramp.extraPerWeek)}/wk at your size)`;
}

/** One sentence for the turn of an era (the era-change note), or null when the era did not change. */
export function eraChangeNote(prev: GameState, next: GameState, money: (n: number) => string, balance: DeepReadonly<Balance> = BALANCE): string | null {
  if (next.world.era <= prev.world.era) return null;
  // The staff step in `next` has already applied the wageIndex part of the jump to every salary, so the step is read
  // from the two eras' indexes and the amount from the tick before (what the same payroll costs under the new index).
  const ramp = eraCostRamp(prev, next.world.era, balance);
  const wage = (e: number): number => eraValue(balance.economy.wageIndex, e);
  const step = wage(next.world.era) / wage(prev.world.era);
  return `Era ${String(next.world.era)} costs: ${eraRiseText({ ...ramp, step }, money)}. Revenue does not rise by itself: check the runway.`;
}
