import type { ReactNode } from 'react';
import { Sparkline } from './Sparkline';
import { Tooltip } from './Tooltip';

export type Tone = 'neutral' | 'good' | 'bad' | 'warn';

interface StatCardProps {
  label: string;
  value: string;
  /** Breakdown of where the number came from. */
  tooltip: ReactNode;
  sub?: ReactNode;
  spark?: readonly number[];
  tone?: Tone;
  /** Anchor name for the tutorial overlay. */
  tour?: string;
}

export function StatCard({ label, value, tooltip, sub, spark, tone = 'neutral', tour }: StatCardProps) {
  return (
    <section className={`stat-card tone-${tone}`} aria-label={label} data-tour={tour}>
      <h3 className="stat-label">{label}</h3>
      <Tooltip content={tooltip}>
        <span className="stat-value num">{value}</span>
      </Tooltip>
      {sub !== undefined && <div className="stat-sub">{sub}</div>}
      {spark && <Sparkline values={spark} label={`${label} history`} />}
    </section>
  );
}
