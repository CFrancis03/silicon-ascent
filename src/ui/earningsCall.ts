// What an earnings-call option sets as next quarter's expectations (M24 F10). Display only: reads the option's
// `guidance` effect from the event data and applies the same formula as the sim through `guidancePreview`.
import { gameData } from '../data';
import { guidancePreview } from '../sim';
import type { GameState } from '../sim';
import { fmtMoney, fmtPct } from './format';

export function guidanceNote(g: GameState, eventId: string, choiceIndex: number): string | null {
  const choice = gameData.events.find((e) => e.id === eventId)?.choices[choiceIndex];
  const eff = choice?.effects.find((e) => e.kind === 'guidance');
  if (!eff || eff.kind !== 'guidance') return null;
  const p = guidancePreview(g, eff.revenueMult, eff.marginDelta);
  if (!p) return null;
  const pub = g.finance.public;
  const now = pub ? `now ${fmtMoney(pub.expectedRevenue)} / ${fmtMoney(pub.expectedNetIncome)}` : '';
  return `Next quarter the street expects ${fmtMoney(p.revenue)} revenue and ${fmtMoney(p.netIncome)} net income (${now}). "Trend" is last quarter's revenue grown at its recent pace, ${fmtMoney(p.trendRevenue)}, at the margin it earned (${fmtPct(pub?.trendMargin ?? 0, 1)}).`;
}
