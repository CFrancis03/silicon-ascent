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
}: {
  label: ReactNode;
  frac: number;
  value: string;
  tip: ReactNode;
  tone?: 'warn' | 'bad' | 'me' | 'rival';
}) {
  const text = typeof label === 'string' ? label : 'bar';
  return (
    <div className="meter-row">
      <span className="meter-label" title={typeof label === 'string' ? label : undefined}>{label}</span>
      <Meter frac={frac} tone={tone} label={text} />
      <Tooltip content={tip}>
        <span className="num">{value}</span>
      </Tooltip>
    </div>
  );
}
