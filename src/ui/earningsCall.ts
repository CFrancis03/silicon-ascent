// What an earnings-call option sets as next quarter's expectations (M24 F10). Display only: reads the option's
// `guidance` effect from the event data and applies the same formula as the sim through `guidancePreview`.
import { gameData } from '../data';
import { BALANCE } from '../data/balance';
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
  const B = BALANCE.finance;
  const sentEff = choice?.effects.find((e) => e.kind === 'sentiment');
  const sentMult = sentEff && sentEff.kind === 'sentiment' ? sentEff.mult : 1;
  const marginOnTrend = pub?.trendMargin ?? 0;
  // If next quarter lands exactly on trend (revenue and margin), the surprise against this guidance (sim formula in systems/finance.ts).
  const exp = Math.max(1, p.revenue);
  const surprise = (p.trendRevenue - p.revenue) / exp + (B.niWeight * (p.trendRevenue * marginOnTrend - p.netIncome)) / exp;
  const clamped = Math.max(-B.surpriseClamp, Math.min(B.surpriseClamp, surprise));
  const surpriseMult = Math.exp(B.surpriseK * clamped);
  const total = sentMult * surpriseMult;
  const capNow = pub?.marketCap ?? 0;
  const outlook = ` If next quarter lands exactly on trend, the surprise is ${surprise >= 0 ? '+' : ''}${fmtPct(surprise, 0)} (revenue and net income against these expectations), so sentiment moves x${surpriseMult.toFixed(2)} on top of this choice's x${sentMult.toFixed(2)}: about x${total.toFixed(2)} in all, market cap roughly ${fmtMoney(capNow)} to ${fmtMoney(capNow * total)}.${surprise < -0.01 ? ` To break even you need revenue about ${fmtPct(p.revenue / Math.max(1, p.trendRevenue) - 1, 0)} above trend.` : ''}`;
  return `Next quarter the street expects ${fmtMoney(p.revenue)} revenue and ${fmtMoney(p.netIncome)} net income (${now}). "Trend" is last quarter's revenue grown at its recent pace, ${fmtMoney(p.trendRevenue)}, at the margin it earned (${fmtPct(pub?.trendMargin ?? 0, 1)}).${outlook}`;
}
