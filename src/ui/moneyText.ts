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

const sign = (n: number): string => `${n >= 0 ? '+' : '-'}${fmtMoney(Math.abs(n))}`;

/** "Runway 8.4 yr -> 3.6 yr (-$962/wk)" after a decision; null when the pace did not move. */
export function runwayNoteText(c: RunwayChange | null): string | null {
  if (!c) return null;
  const f = (w: number | null): string => (w === null ? 'Profitable' : fmtRunway(w));
  if (c.before === c.after) return `Weekly net ${sign(c.deltaNet)}/wk (${f(c.after)} runway).`;
  return `Runway ${f(c.before)} -> ${f(c.after)} (${sign(c.deltaNet)}/wk).`;
}
