import { memo } from 'react';

interface SparklineProps {
  values: readonly number[];
  width?: number;
  height?: number;
  label?: string;
}

/** SVG sparkline from a history ring buffer. */
export const Sparkline = memo(function Sparkline({ values, width = 120, height = 28, label }: SparklineProps) {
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
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
});
