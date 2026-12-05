import { memo } from 'react';
import type { ReactNode } from 'react';
import { pctText, seriesColor } from './chartLogic';
import { Tooltip } from './Tooltip';

export interface BarDatum {
  id: string;
  label: ReactNode;
  value: number;
  /** Overrides the bar colour (default: the accent; one series, one colour). */
  color?: string;
  /** Breakdown shown on the value. */
  tip?: ReactNode;
  /** A hollow tick on the track at this value (same scale as the bars), e.g. where the value is heading. */
  marker?: number;
}

/**
 * Horizontal bars, one per row: label, bar, value. Bars share one scale from 0 to `max` (default: the largest value);
 * negative values draw as empty bars. Values with a `tip` carry a tooltip.
 */
export const BarChart = memo(function BarChart({
  data,
  label,
  format = (v: number) => String(v),
  max,
  hideValues = false,
  className,
}: {
  data: readonly BarDatum[];
  /** Accessible name of the chart. */
  label: string;
  format?: (v: number) => string;
  max?: number;
  /** Bars and labels only, no value column (put the explanation on the label's tooltip). */
  hideValues?: boolean;
  className?: string;
}) {
  const top = max ?? data.reduce((m, d) => Math.max(m, d.value), 0);
  return (
    <div className={`bar-chart${hideValues ? ' no-values' : ''} ${className ?? ''}`} role="list" aria-label={label}>
      {data.map((d) => {
        const frac = top > 0 && Number.isFinite(d.value) ? Math.max(0, Math.min(1, d.value / top)) : 0;
        const text = format(d.value);
        return (
          <div key={d.id} className="bar-row" role="listitem">
            <span className="bar-label">{d.label}</span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ width: `${(frac * 100).toFixed(2)}%`, background: d.color }} />
              {d.marker !== undefined && top > 0 && Number.isFinite(d.marker) && (
                <span className="bar-marker" style={{ left: `${(Math.max(0, Math.min(1, d.marker / top)) * 100).toFixed(2)}%` }} />
              )}
            </span>
            {hideValues ? null : d.tip ? (
              <Tooltip content={d.tip}>
                <span className="num bar-value">{text}</span>
              </Tooltip>
            ) : (
              <span className="num bar-value">{text}</span>
            )}
          </div>
        );
      })}
    </div>
  );
});

export interface StackSegment {
  id: string;
  label: string;
  value: number;
  /** Default: `seriesColor(index)`. Pass a fixed colour per entity when the set can change. */
  color?: string;
  tip?: ReactNode;
}

/**
 * One bar split into parts of a whole (e.g. revenue by segment, market share). Segment widths are value / total;
 * `total` defaults to the sum, and a larger total leaves the rest of the track empty (e.g. unclaimed share).
 * Hover a segment for its value; the legend repeats every value as text.
 */
export const StackedBar = memo(function StackedBar({
  segments,
  label,
  format = (v: number) => String(v),
  total,
  legend = true,
  className,
}: {
  segments: readonly StackSegment[];
  label: string;
  format?: (v: number) => string;
  total?: number;
  legend?: boolean;
  className?: string;
}) {
  const parts = segments.map((s, i) => ({ ...s, value: Number.isFinite(s.value) ? Math.max(0, s.value) : 0, color: s.color ?? seriesColor(i) }));
  const sum = parts.reduce((t, s) => t + s.value, 0);
  const whole = Math.max(total ?? sum, sum);
  const share = (v: number) => (whole > 0 ? v / whole : 0);
  const summary = parts.map((s) => `${s.label} ${format(s.value)} (${pctText(share(s.value))})`).join(', ');
  return (
    <div className={`stacked-bar ${className ?? ''}`}>
      <div className="stack-track" role="img" aria-label={`${label}: ${summary || 'empty'}`}>
        {parts.map((s) =>
          s.value > 0 ? (
            <Tooltip
              key={s.id}
              className="stack-seg"
              focusable={false}
              style={{ width: `${(share(s.value) * 100).toFixed(2)}%`, background: s.color }}
              content={
                s.tip ?? (
                  <span>
                    <strong>{s.label}</strong> {format(s.value)} ({pctText(share(s.value))})
                  </span>
                )
              }
            >
              <span className="sr-only">{s.label}</span>
            </Tooltip>
          ) : null,
        )}
      </div>
      {legend && (
        <ul className="chart-legend">
          {parts.map((s) => (
            <li key={s.id}>
              <span className="swatch" style={{ background: s.color }} aria-hidden="true" />
              <span className="legend-label">{s.label}</span>
              <span className="num">{format(s.value)}</span>
              <span className="muted num">{pctText(share(s.value))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
