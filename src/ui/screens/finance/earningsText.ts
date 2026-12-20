// M39 E1 earnings-call copy for the Finance screen (pure; no React).
import { BALANCE } from '../../../data/balance';

const E = BALANCE.finance.earnings;
const PCT = 100;

/** "Calls come at each fiscal-year end, or after results 10% or more off expectations." */
export function callWhenText(): string {
  const yearly = E.callEveryQuarters === 4 ? 'each fiscal-year end' : `every ${String(E.callEveryQuarters)} quarters`;
  return `Calls come at ${yearly}, or after results ${String(Math.round(E.callMinSurprise * PCT))}% or more off expectations.`;
}

/** The sandbagging line (Conservative answers in a row), or null at 0. */
export function sandbagText(sandbag: number): string | null {
  if (sandbag <= 0) return null;
  const beyond = Math.max(0, sandbag - E.sandbagFree);
  const head = `Conservative answers in a row: ${String(sandbag)}.`;
  if (beyond === 0) return `${head} After ${String(E.sandbagFree)}, each costs ${String(E.sandbagRep)} investor rep and beats count less.`;
  return `${head} Beats now count ${String(Math.round(PCT * (1 - E.sandbagMult ** beyond)))}% less. Hype or Long-term resets it.`;
}
