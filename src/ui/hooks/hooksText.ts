// M37 hooks: display text for the goal bar, the year card and the personal-bests lines (pure, no React).
import { BALANCE } from '../../data/balance';
import type { Difficulty, NextGoal, PersonalBest, YearReport } from '../../sim';
import { fmtMoney, fmtWeeks } from '../format';
import { scenarioById } from '../profile/metaFormat';

/** "~12 wk", "~2.5 yr", "this week", "—", "stalled", "too slow". */
export function etaText(eta: NextGoal['eta']): string {
  if (eta === null) return '—';
  if (eta === 'stalled') return 'stalled';
  if (eta === 'too-slow') return 'too slow';
  return eta <= 0 ? 'this week' : `~${fmtWeeks(eta)}`;
}


export const MINUS = '−';
const signed = (x: number, text: string): string => (x > 0 ? `+${text}` : x < 0 ? `${MINUS}${text}` : text);

/** Revenue change: "+18%" (— when last year had none). */
export function pctChange(now: number, prev: number | null): string {
  if (prev === null) return '';
  if (prev <= 0) return now > 0 ? 'new' : '—';
  const d = now / prev - 1;
  return signed(Math.round(d * 100), `${String(Math.abs(Math.round(d * 100)))}%`);
}

/** Profit change in money ("+$1.2M"), since a percent of a loss reads backwards. */
export function moneyChange(now: number, prev: number | null): string {
  if (prev === null) return '';
  const d = now - prev;
  return d === 0 ? 'same' : signed(d, fmtMoney(Math.abs(d)));
}

/** Share change in points ("+1.2 pts"). */
export function pointsChange(now: number, prev: number | null): string {
  if (prev === null) return '';
  const d = Math.round((now - prev) * 1000) / 10;
  return d === 0 ? 'same' : signed(d, `${Math.abs(d).toFixed(1)} pts`);
}

/** Rank change: "▲2 (behind Apex)", "▼1", "same"; a rank of 1 reads "#1". */
export function rankChange(r: YearReport['rank']): string {
  if (r.prev === null) return r.ahead !== null ? `behind ${r.ahead}` : '';
  const behind = r.ahead !== null ? ` (behind ${r.ahead})` : '';
  const d = r.prev - r.now;
  const move = d > 0 ? `▲${String(d)}` : d < 0 ? `▼${String(-d)}` : 'same';
  return `${move}${behind}`;
}


export const pts = (n: number): string => Math.round(n).toLocaleString('en-US');
export const years = (weeks: number): string => `${(weeks / 52).toFixed(1)} yrs`;

/** "2 years": BALANCE.meta.bestMinWeeks, the shortest run that counts for bests (M39 A). */
export function minYearsText(): string {
  const y = BALANCE.meta.bestMinWeeks / BALANCE.time.weeksPerYear;
  const n = Number.isInteger(y) ? String(y) : y.toFixed(1);
  return `${n} ${y === 1 ? 'year' : 'years'}`;
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** "Hard · Garage" (the scenario name without its year). */
export function bucketName(difficulty: Difficulty, scenarioId: string): string {
  const name = scenarioById(scenarioId)?.name ?? scenarioId;
  return `${cap(difficulty)} · ${name.replace(/,\s*\d{4}$/, '')}`;
}

/** "Best 18,234 · Fastest win 31.2 yrs · Peak $1.2T", or null when the bucket has no record. */
export function bestsText(b: PersonalBest | null): string | null {
  if (b === null || (b.score === null && b.fastestWin === null && b.peakValue === null)) return null;
  const parts: string[] = [];
  if (b.score) parts.push(`Best ${pts(b.score.value)}`);
  if (b.fastestWin) parts.push(`Fastest win ${years(b.fastestWin.weeks)}`);
  if (b.peakValue) parts.push(`Peak ${fmtMoney(b.peakValue.value)}`);
  return parts.join(' · ');
}

