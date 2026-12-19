// Mean of each morale driver over the staff (display only).
import { moraleParts, staffRows } from '../sim';
import type { GameState } from '../sim';

export interface MoraleDriverSummary {
  people: number;
  /** Mean morale target (where morale is heading). */
  target: number;
  base: number;
  pay: number;
  payRatio: number | null;
  burnout: number;
  overload: number;
  crunch: number;
  techDebt: number;
  recent: number;
  techBonus: number;
}

/** Mean of each morale driver over non-founder staff (null when there are none). */
export function moraleDriverSummary(g: GameState): MoraleDriverSummary | null {
  const rows = staffRows(g).filter((r) => !r.isFounder);
  if (rows.length === 0) return null;
  const parts = rows.map((r) => moraleParts(g, r));
  const mean = (f: (p: (typeof parts)[number]) => number): number => parts.reduce((a, p) => a + f(p), 0) / parts.length;
  const ratios = parts.map((p) => p.payRatio).filter((x): x is number => x !== null);
  return {
    people: rows.length,
    target: mean((p) => p.target),
    base: mean((p) => p.base),
    pay: mean((p) => p.pay),
    payRatio: ratios.length ? ratios.reduce((a, b) => a + b, 0) / ratios.length : null,
    burnout: mean((p) => p.burnout),
    overload: mean((p) => p.overload),
    crunch: mean((p) => p.crunch),
    techDebt: mean((p) => p.techDebt),
    recent: mean((p) => p.recent),
    techBonus: mean((p) => p.techBonus),
  };
}

