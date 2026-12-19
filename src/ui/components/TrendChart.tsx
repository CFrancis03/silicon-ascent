import { memo, useMemo, useState } from 'react';
import { RivalLogo } from '../art/RivalLogo';
import type { KeyboardEvent, PointerEvent } from 'react';
import { indexAt, linePath, seriesColor, valueAt, yDomain } from './chartLogic';

export interface TrendSeries {
  id: string;
  label: string;
  /** Rival whose logo shows in the legend. */
  logo?: { id: string; archetype: string };
  /** Oldest first. Shorter series are right-aligned (their last value lines up with the others' last value). */
  values: readonly number[];
  /** Default: `seriesColor(index)`. Pass a fixed colour per entity when the set can change. */
  color?: string;
  /** Stroke width (default 2). */
  width?: number;
}

const W = 600;

/**
 * Multi-series sparkline on one shared y-scale, with a crosshair readout on hover (or focus + arrow keys)
 * that lists every series' value at that point. Fills its container's width.
 */
export const TrendChart = memo(function TrendChart({
  series,
  label,
  height = 72,
  format = (v: number) => String(v),
  xLabel,
  zeroBased = false,
  legend,
  markers,
  className,
}: {
  series: readonly TrendSeries[];
  /** Accessible name of the chart. */
  label: string;
  height?: number;
  format?: (v: number) => string;
  /** Label for a point (e.g. its date); `index` counts from the oldest point, `length` is the point count. */
  xLabel?: (index: number, length: number) => string;
  zeroBased?: boolean;
  /** Default: shown for two or more series. */
  legend?: boolean;
  /** Dashed vertical lines at these point indexes (e.g. era starts). */
  markers?: readonly number[];
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const length = series.reduce((n, s) => Math.max(n, s.values.length), 0);
  const parts = useMemo(() => {
    const domain = yDomain(series.map((s) => s.values), zeroBased);
    return series.map((s, i) => ({ ...s, color: s.color ?? seriesColor(i), d: linePath(s.values, length, domain, W, height), domain }));
  }, [series, zeroBased, length, height]);
  const domain = parts[0]?.domain ?? { min: 0, max: 1 };
  const span = domain.max - domain.min || 1;
  const pad = 2;
  const xFrac = (i: number) => (length > 1 ? (pad + (i * (W - pad * 2)) / (length - 1)) / W : 0.5);
  const yFrac = (v: number) => (height - pad - ((v - domain.min) / span) * (height - pad * 2)) / height;

  const latest = parts
    .map((s) => {
      const v = valueAt(s.values, length - 1, length);
      return `${s.label} ${v === undefined ? 'no data' : format(v)}`;
    })
    .join(', ');

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width <= 0 || length === 0) return;
    setHover(indexAt((e.clientX - r.left) / r.width, length));
  };
  const onKey = (e: KeyboardEvent) => {
    if (length === 0) return;
    const at = hover ?? length - 1;
    let next: number | null = null;
    if (e.key === 'ArrowLeft') next = Math.max(0, at - 1);
    else if (e.key === 'ArrowRight') next = Math.min(length - 1, at + 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = length - 1;
    else if (e.key === 'Escape') {
      setHover(null);
      return;
    }
    if (next === null) return;
    e.preventDefault();
    setHover(next);
  };

  const showLegend = legend ?? parts.length > 1;
  const hx = hover === null ? 0 : xFrac(hover);
  return (
    <div className={`trend ${className ?? ''}`}>
      <div
        className="trend-plot"
        style={{ height }}
        role="img"
        aria-label={`${label}. Latest: ${latest || 'no data'}`}
        tabIndex={0}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onFocus={() => setHover(length > 0 ? length - 1 : null)}
        onKeyDown={onKey}
      >
        <svg viewBox={`0 0 ${String(W)} ${String(height)}`} preserveAspectRatio="none" width="100%" height={height} aria-hidden="true">
          {domain.min < 0 && domain.max > 0 && (
            <line className="trend-zero" x1={0} x2={W} y1={yFrac(0) * height} y2={yFrac(0) * height} vectorEffect="non-scaling-stroke" />
          )}
          {markers?.map((m, mi) => (
            <line key={`m${String(mi)}-${String(m)}`} className="trend-marker" x1={xFrac(m) * W} x2={xFrac(m) * W} y1={0} y2={height} vectorEffect="non-scaling-stroke" />
          ))}
          {parts.map((s) => (
            <path key={s.id} d={s.d} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          ))}
          {hover !== null && <line className="trend-guide" x1={hx * W} x2={hx * W} y1={0} y2={height} vectorEffect="non-scaling-stroke" />}
        </svg>
        {hover !== null &&
          parts.map((s) => {
            const v = valueAt(s.values, hover, length);
            return v === undefined ? null : (
              <span key={s.id} className="trend-dot" style={{ left: `${(hx * 100).toFixed(2)}%`, top: `${(yFrac(v) * 100).toFixed(2)}%`, background: s.color }} />
            );
          })}
        {hover !== null && (
          <div className={`trend-readout ${hx > 0.5 ? 'at-left' : 'at-right'}`} role="status">
            {xLabel && <div className="trend-readout-x muted">{xLabel(hover, length)}</div>}
            {parts.map((s) => {
              const v = valueAt(s.values, hover, length);
              return (
                <div key={s.id} className="trend-readout-row">
                  <span className="swatch" style={{ background: s.color }} aria-hidden="true" />
                  <span>{s.label}</span>
                  <span className="num">{v === undefined ? '—' : format(v)}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {showLegend && (
        <ul className="chart-legend">
          {parts.map((s) => (
            <li key={s.id}>
              <span className="swatch swatch-line" style={{ background: s.color }} aria-hidden="true" />
              {s.logo && <RivalLogo id={s.logo.id} archetype={s.logo.archetype} name={s.label} size={16} />}
              <span className="legend-label">{s.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
