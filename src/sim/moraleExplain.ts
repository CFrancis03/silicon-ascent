// Display-only breakdown of the morale target (M24 F5). Mirrors the target formula in systems/staff.ts
// (step 4): moraleBase - debtMorale x debtRatio + winsLosses + M(moraleTarget) + pay - crunch - burnout - overload.
// Morale then moves toward the target by moraleLerp each week.
import { BALANCE, ALERTS, DIFFICULTY } from '../data/balance';
import type { Balance } from '../data/balance';
import { payTerm } from './economy';
import { mod } from './modifiers';
import { staffRows } from './selectors';
import type { StaffRow } from './selectors';
import type { DifficultyInput } from './selectors';
import type { DeepReadonly, GameState } from './types';

export interface MoraleParts {
  employeeId: string;
  morale: number;
  /** The value morale is heading toward. */
  target: number;
  base: number;
  /** <= 0: tech debt drag. */
  techDebt: number;
  /** Recent hits (+), flops (-) and quits (-); decays 3% a week. */
  recent: number;
  /** Tech modifiers to the morale target. */
  techBonus: number;
  /** Pay vs market. */
  pay: number;
  payRatio: number | null;
  crunch: number;
  burnout: number;
  overload: number;
}

/** Morale target and its parts for one staff row (the founder's morale is fixed, target = morale). */
export function moraleParts(
  state: GameState,
  row: StaffRow,
  balance: DeepReadonly<Balance> = BALANCE,
): MoraleParts {
  const B = balance.economy;
  const co = state.company;
  const base = B.moraleBase;
  const techDebt = -B.debtMorale * Math.min(1, co.debtRatio);
  const recent = co.winsLosses;
  const techBonus = mod(state, 'moraleTarget');
  const pay = row.isFounder ? 0 : payTerm(row.salary, row.marketSalary, B);
  const crunch = row.crunch ? -B.crunchMorale : 0;
  const burnout = -(B.burnoutMorale / B.scaleMax) * row.burnout;
  const overload = -B.overloadMorale * (1 - row.coordination);
  const target = row.isFounder ? row.morale : base + techDebt + recent + techBonus + pay + crunch + burnout + overload;
  return { employeeId: row.id, morale: row.morale, target, base, techDebt, recent, techBonus, pay, payRatio: row.payRatio, crunch, burnout, overload };
}

/** Staff paid under the alert ratio of market (founder excluded). */
export function underpaidStaff(state: GameState, balance: DeepReadonly<Balance> = BALANCE, difficulty: DifficultyInput = DIFFICULTY): StaffRow[] {
  return staffRows(state, balance, difficulty).filter((r) => r.payRatio !== null && r.payRatio < ALERTS.people.underpaidRatio);
}
