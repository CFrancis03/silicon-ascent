// Deterministic text formatting for sim-generated strings (log lines, errors). Never locale-dependent:
// locale-aware formatting varies by browser and OS, and log text is stored in the save.

const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g;

/** Whole number with comma thousands separators, e.g. 1234567.8 → "1,234,568". */
export function formatInt(value: number): string {
  const n = Math.round(value);
  const digits = String(Math.abs(n)).replace(THOUSANDS, ',');
  return n < 0 ? `-${digits}` : digits;
}

/** Dollar amount rounded to whole dollars, e.g. -1500 → "-$1,500". */
export function formatMoney(value: number): string {
  const s = formatInt(value);
  return s.startsWith('-') ? `-$${s.slice(1)}` : `$${s}`;
}
