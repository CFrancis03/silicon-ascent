import { memo } from 'react';

export interface SparkMarker {
  /** Point index (0 = oldest). */
  index: number;
  /** Hover text. */
  label: string;
  kind?: string;
}

interface SparklineProps {
  markers?: readonly SparkMarker[];
  values: readonly number[];
  width?: number;
  height?: number;
  label?: string;
}

/** SVG sparkline from a history ring buffer. */
export const Sparkline = memo(function Sparkline({ values, width = 120, height = 28, label, markers }: SparklineProps) {
  if (values.length < 2) {
    return <svg className="sparkline" width={width} height={height} role="img" aria-label={label ?? 'no history yet'} />;
  }
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min || 1;
  const pad = 2;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (width - pad * 2) + pad;
      const y = height - pad - ((v - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg className="sparkline" width={width} height={height} role="img" aria-label={label ?? 'trend'}>
      {markers?.map((m, i) => {
        const x = (m.index / (values.length - 1)) * (width - pad * 2) + pad;
        return (
          <line key={`${String(m.index)}-${String(i)}`} className={`spark-marker spark-marker-${m.kind ?? 'mark'}`} x1={x} x2={x} y1={0} y2={height} stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" opacity="0.55">
            <title>{m.label}</title>
          </line>
        );
      })}
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
});
