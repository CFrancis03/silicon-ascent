// Dashboard Team card: why morale is where it is. Rendered inside the tooltip, so the per-person maths only runs while it is open.
import type { GameState } from '../../sim';
import { moraleDriverSummary } from '../moraleDrivers';
import { Breakdown } from './Tooltip';

const signed = (n: number): string => `${n >= 0 ? '+' : '-'}${Math.abs(n).toFixed(1)}`;

export function MoraleDrivers({ g }: { g: GameState }) {
  const m = g.company.morale;
  const s = moraleDriverSummary(g);
  const rows: [string, string][] = [
    ['Average', m.avg.toFixed(1)],
    ['Lowest', m.min.toFixed(1)],
    ['Quits, last 13 weeks', String(m.quitsLast13w)],
  ];
  if (!s) return <Breakdown rows={rows} />;
  const drivers: [string, string][] = [
    [`Pay vs market${s.payRatio !== null ? ` (${String(Math.round(s.payRatio * 100))}% of market)` : ''}`, signed(s.pay)],
    ['Burnout', signed(s.burnout)],
    ['Overload', signed(s.overload)],
    ['Crunch', signed(s.crunch)],
    ['Tech debt', signed(s.techDebt)],
    ['Recent wins and losses', signed(s.recent)],
    ['Tech bonuses', signed(s.techBonus)],
  ];
  return (
    <div>
      <Breakdown rows={rows} />
      <p className="muted">Morale drifts toward a target. Average target and what moves it:</p>
      <Breakdown rows={[['Base', s.base.toFixed(1)], ...drivers]} total={['Average target', s.target.toFixed(1)]} />
      <p className="muted">Wages rise with each era, so people hired at their ask fall below the market rate over the years. Raise pay on People to lift this.</p>
    </div>
  );
}
