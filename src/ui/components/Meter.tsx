import type { ReactNode } from 'react';
import { Tooltip } from './Tooltip';

/** Horizontal bar, fraction 0..1 (clamped for display). */
export function Meter({ frac, tone, label }: { frac: number; tone?: 'warn' | 'bad' | 'me' | 'rival'; label: string }) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(frac) ? frac : 0)) * 100;
  return (
    <span className={`meter ${tone ? `is-${tone}` : ''}`} role="img" aria-label={`${label}: ${pct.toFixed(0)}%`}>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

/** One row: label, bar, value; the value carries the tooltip breakdown. */
export function MeterRow({
  label,
  frac,
  value,
  tip,
  tone,
  stacked,
}: {
  label: ReactNode;
  frac: number;
  value: string;
  tip: ReactNode;
  tone?: 'warn' | 'bad' | 'me' | 'rival';
  /** Name on its own line, then the bar and a long value: for values that would not fit the narrow value column. */
  stacked?: boolean;
}) {
  const text = typeof label === 'string' ? label : 'bar';
  return (
    <div className={stacked ? 'meter-row meter-row-stacked' : 'meter-row'}>
      <span className="meter-label">{label}</span>
      <Meter frac={frac} tone={tone} label={text} />
      <Tooltip content={tip}>
        <span className="num">{value}</span>
      </Tooltip>
    </div>
  );
}
