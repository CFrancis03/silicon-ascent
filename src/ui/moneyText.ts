// Player-facing sentences about money trouble and runway changes (M24 F1/F2). Pure text over sim selectors.
import { BALANCE } from '../data/balance';
import { displayRunway } from '../sim';
import type { GameState, RunwayChange } from '../sim';
import { fmtMoney, fmtRunway } from './format';

export function moneyTroubleText(kind: 'broke' | 'lowRunway', g: GameState): string {
  const B = BALANCE.economy;
  if (kind === 'broke') {
    const left = Math.max(0, B.bankruptWeeks - g.company.negativeCashWeeks);
    return `Paused: cash is at zero. Bankruptcy in ${String(left)} week${left === 1 ? '' : 's'} unless cash turns positive. Cut costs, raise money or take a loan.`;
  }
  const rw = displayRunway(g);
  return `Paused: runway is down to ${rw === null ? 'a few weeks' : fmtRunway(rw)} (alert level ${String(B.alertRunwayWeeks)} weeks). Cut costs, raise money or ship something that sells.`;
}

const change = (n: number): string => `${n >= 0 ? 'up' : 'down'} ${fmtMoney(Math.abs(n))}/wk`;

/**
 * "Runway 8.4 yr -> 3.6 yr (weekly net down $962/wk)" after a decision; null when the pace did not move.
 * When the runway label is unchanged it says what stayed true instead ("still profitable"), so a smaller
 * profit never reads like a loss (M26 M23).
 */
export function runwayNoteText(c: RunwayChange | null): string | null {
  if (!c) return null;
  const f = (w: number | null): string => (w === null ? 'Profitable' : fmtRunway(w));
  if (c.before === c.after) return `Weekly net ${change(c.deltaNet)} (${c.after === null ? 'still profitable' : `runway still ${f(c.after)}`}).`;
  return `Runway ${f(c.before)} -> ${f(c.after)} (weekly net ${change(c.deltaNet)}).`;
}
