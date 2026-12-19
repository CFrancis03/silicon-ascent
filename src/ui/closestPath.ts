/** Simple view: the open path with the most progress; before any path opens, the one that opens first (shown as "opens in era N"). */
export function closestPath<T extends { progress: number; minEra: number }>(paths: readonly T[], era: number): T {
  const open = paths.filter((p) => p.minEra <= era);
  if (open.length > 0) return open.reduce((best, p) => (p.progress > best.progress ? p : best), open[0]!);
  return paths.reduce((best, p) => (p.minEra < best.minEra ? p : best), paths[0]!);
}

