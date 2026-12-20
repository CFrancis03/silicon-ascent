// M37 hooks: display text for the goal bar, the year card and the personal-bests lines (pure, no React).
import { gameData } from '../../data';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import type { ClaimGoal, Difficulty, GameState, NextGoal, PersonalBest, YearReport } from '../../sim';
import { claimGoal, runDifficulty } from '../../sim';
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

/** A share as a percent: two decimals below 10% (so 0.14% and 0.20% do not both read "0.1%"), else one. */
export function shareText(share: number): string {
  return `${(share * 100).toFixed(share < 0.1 ? 2 : 1)}%`;
}

/** Share change in points with two decimals, plus the relative change ("−0.06 pts (−30%)"); "same" only when truly equal. */
export function pointsChange(now: number, prev: number | null): string {
  if (prev === null) return '';
  const d = Math.round((now - prev) * 10000) / 100;
  if (d === 0) return 'same';
  const rel = prev > 0 ? ` (${signed(now - prev, `${String(Math.abs(Math.round((now / prev - 1) * 100)))}%`)})` : '';
  return `${signed(d, `${Math.abs(d).toFixed(2)} pts`)}${rel}`;
}

/** The grade legend, read from the knobs so it always matches the letter: "A from 0.80, B 0.55, C 0.30, D −0.10". */
export function gradeLegend(bands: { A: number; B: number; C: number; D: number }): string {
  const n = (x: number): string => `${x < 0 ? MINUS : ''}${Math.abs(x).toFixed(2)}`;
  return `A from ${n(bands.A)}, B ${n(bands.B)}, C ${n(bands.C)}, D ${n(bands.D)}, below is F`;
}

/** Stable year label: every card covers consecutive 52-week windows, named as such ("52 weeks ending Oct 2023"). */
export function yearSpan(weeks: number, lastWeekText: string): string {
  return `${String(weeks)} weeks ending ${lastWeekText}${weeks < 52 ? ' (part year)' : ''}`;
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


/** The lever to name when a goal is stalled or too slow: what the player can move, by the goal's path or kind. */
export function stallLever(goal: Pick<NextGoal, 'source' | 'path'>): string {
  switch (goal.path) {
    case 'moonshot':
      return 'raise research: hire researchers, fill the research slots';
    case 'dominance':
      return 'win share: ship a product in a segment you lack, raise marketing';
    case 'marketCap':
      return 'raise revenue: ship a product, update a weak one, lift marketing';
    case 'legacy':
      return 'grow your platform and its third-party apps';
    case null:
      if (goal.source === 'sprint') return 'raise revenue and margin: ship, update weak products, cut waste';
      return goal.source === 'era' ? 'raise research: hire researchers' : 'open the goal and act on its first step';
  }
}

/**
 * The first claimable era milestone (path order), or null: the goal bar offers it before any waiting goal (M39 E3),
 * labelled "Claim: Moonshot era 3 → cost −4%, +8 weeks of research (rivals angry)".
 */
export function claimableGoal(g: GameState): ClaimGoal | null {
  return claimGoal(g, { data: gameData, balance: BALANCE, diff: runDifficulty(g, DIFFICULTY[g.difficulty]) });
}
