// M29 fix C (D11): the pay-policy line is logged every week there is a raise (src/sim/systems/staff.ts). The log views
// show it as one line per quarter instead, so earnings results and rival moves stay readable. Display only: the sim's
// log is untouched.
import { fmtMoney } from './format';

interface Entry {
  tick: number;
  kind: string;
  text: string;
}

const PAY = /^Pay policy: (\d+) raises? \(\+\$([\d.,]+)([kMBT]?)\/wk\)\.?$/;
const SCALE: Record<string, number> = { '': 1, k: 1e3, M: 1e6, B: 1e9, T: 1e12 };
const QUARTER = 13;

const EXACT_MONEY = /\$(\d{1,3}(?:,\d{3})+)(?:\.\d+)?/g;
/** Below this a whole-dollar figure is short enough to read as it is. */
const COMPACT_FROM = 10_000;

/** The sim writes whole dollars into its log ("$248,412,052,529"); the log views show them compact, like the rest of the UI. */
export function compactLogMoney(text: string): string {
  return text.replace(EXACT_MONEY, (all, digits: string) => {
    const n = Number(digits.replace(/,/g, ''));
    return n >= COMPACT_FROM ? fmtMoney(n) : all;
  });
}

/** One summary entry per quarter for the pay-policy lines (at the quarter's last one); everything else passes through in order. */
export function collapsePayPolicy<T extends Entry>(log: readonly T[]): T[] {
  const groups = new Map<number, { n: number; weeks: number; total: number; last: number }>();
  const parsed = log.map((l) => {
    const m = PAY.exec(l.text);
    if (!m) return null;
    const q = Math.floor(l.tick / QUARTER);
    const g = groups.get(q) ?? { n: 0, weeks: 0, total: 0, last: -1 };
    g.n += Number(m[1]);
    g.weeks += 1;
    g.total += Number((m[2] as string).replace(/,/g, '')) * (SCALE[m[3] as string] ?? 1);
    g.last = l.tick;
    groups.set(q, g);
    return q;
  });
  const out: T[] = [];
  log.forEach((l, i) => {
    const q = parsed[i];
    if (q === null || q === undefined) {
      out.push(l);
      return;
    }
    const g = groups.get(q);
    if (g && l.tick === g.last) out.push({ ...l, text: summary(g.n, g.weeks, g.total) });
  });
  return out;
}

function summary(n: number, weeks: number, total: number): string {
  return `Pay policy this quarter: ${String(n)} raise${n === 1 ? '' : 's'} in ${String(weeks)} week${weeks === 1 ? '' : 's'}, payroll up ${fmtMoney(total)}/wk in all.`;
}
