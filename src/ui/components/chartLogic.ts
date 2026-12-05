// Pure helpers for the chart components.

/** Categorical series colour for slot `i` (fixed order; pass a stable index per entity so colours never repaint). */
export function seriesColor(i: number): string {
  return `var(--series-${String((((i % 8) + 8) % 8) + 1)})`;
}

export const pctText = (f: number): string => `${(f * 100).toFixed(f > 0 && f < 0.1 ? 1 : 0)}%`;

/** Value of a series at shared index `i` when series of different lengths are right-aligned (latest at the end). */
export function valueAt(values: readonly number[], i: number, length: number): number | undefined {
  const v = values[i - (length - values.length)];
  return v !== undefined && Number.isFinite(v) ? v : undefined;
}

/** Shared y-domain across series; `zero` includes 0. A flat domain is widened so lines sit mid-chart. */
export function yDomain(series: readonly (readonly number[])[], zero = false): { min: number; max: number } {
  let min = zero ? 0 : Infinity;
  let max = zero ? 0 : -Infinity;
  for (const s of series) {
    for (const v of s) {
      if (!Number.isFinite(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 };
  if (max === min) {
    const pad = Math.abs(max) || 1;
    return zero && min >= 0 ? { min: 0, max: max + pad } : { min: min - pad / 2, max: max + pad / 2 };
  }
  return { min, max };
}

/** SVG path for one series in a `width` x `height` box; gaps (missing values) break the line. */
export function linePath(
  values: readonly number[],
  length: number,
  domain: { min: number; max: number },
  width: number,
  height: number,
  pad = 2,
): string {
  const span = domain.max - domain.min || 1;
  const step = length > 1 ? (width - pad * 2) / (length - 1) : 0;
  let d = '';
  let pen = false;
  for (let i = 0; i < length; i++) {
    const v = valueAt(values, i, length);
    if (v === undefined) {
      pen = false;
      continue;
    }
    const x = pad + i * step;
    const y = height - pad - ((v - domain.min) / span) * (height - pad * 2);
    d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    pen = true;
  }
  return d;
}

/** Index under a pointer at fraction `frac` (0..1) of the plot width. */
export function indexAt(frac: number, length: number): number {
  if (length <= 1) return 0;
  return Math.max(0, Math.min(length - 1, Math.round(frac * (length - 1))));
}
