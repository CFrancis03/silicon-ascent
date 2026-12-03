import type { System } from '../types';

/**
 * Pipeline step 5 — demand, shares, unit sales, revenue. Placeholder until M3: only forwards research's
 * compute request into the company's compute demand (market spec §5.8:
 * `compute.demand = research.computeDemand + Σ hosted product demand`).
 */
export const marketSystem: System = (state) => {
  const demand = state.research.computeDemand;
  if (state.company.compute.demand === demand) return state;
  return { ...state, company: { ...state.company, compute: { ...state.company.compute, demand } } };
};
