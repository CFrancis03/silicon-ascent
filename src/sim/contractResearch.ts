// M30 D15 contract research (docs/specs/design-m30-b.md §1): a standing weekly budget buys RP from outside labs,
// directed by the company's own research staff, with diminishing returns and a cap:
//   RP = m R (1 − exp(−S / (m R p0))),  R = in-house RP/week,  m = maxMult,  p0 = premium × a skill-50 researcher's
//   salary per RP. The first dollar buys at p0; the labs never add more than m × R.
// The rule runs in the staff step (systems/staff.ts step 10b) and the finance step pays it; this module holds the
// action and the display quote (pure reads).
import { BALANCE, DIFFICULTY } from '../data/balance';
import { contractPricePerRp, contractResearchRp } from './economy';
import { runDifficulty } from './easeIn';
import { DISCIPLINES } from './types';
import type { ActionOf, ActionResult, Balance, DeepReadonly, DifficultyMods, Discipline, GameState, TickContext } from './types';

export { contractResearchRp } from './economy';

/** p0 for `state` ($ per RP at the first dollar). */
export function contractRpPrice(
  state: GameState,
  balance: DeepReadonly<Balance> = BALANCE,
  diff: Readonly<DifficultyMods> = runDifficulty(state, DIFFICULTY[state.difficulty]),
): number {
  const era = state.world.era;
  return contractPricePerRp(state.company.wageIndex, era, balance.research.contract.premium, balance.economy, state.research.modifiers, diff);
}

/** In-house RP/week: the company's rate without last week's contract RP. */
export function inHouseRp(state: GameState): number {
  let total = 0;
  for (const d of DISCIPLINES) total += state.company.rpRate[d];
  return Math.max(0, total - state.company.contractResearch.rp);
}

export interface ContractResearchQuote {
  /** The era allows it (research.contract.minEra). */
  open: boolean;
  /** Why nothing would be bought, or null. */
  reason: string | null;
  budget: number;
  discipline: Discipline;
  /** $/week that would be spent (the budget, capped by cash; 0 when nothing can be bought). */
  spend: number;
  /** RP/week it buys. */
  rp: number;
  /** p0: $ per RP at the first dollar. */
  pricePerRp: number;
  /** spend / rp (0 when nothing is bought). */
  avgPrice: number;
  /** $ per RP of the last dollar: p0 × exp(S / (m R p0)). */
  marginalPrice: number;
  /** The most the labs can add: maxMult × in-house RP. */
  maxRp: number;
  inHouseRp: number;
}

/** What `budget` (default: the standing one) would buy next week at today's research rate. */
export function contractResearchQuote(
  state: GameState,
  budget: number = state.company.contractResearch.budget,
  discipline: Discipline = state.company.contractResearch.discipline,
  ctx: Pick<TickContext, 'balance' | 'diff'> = { balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) },
): ContractResearchQuote {
  const C = ctx.balance.research.contract;
  const open = state.world.era >= C.minEra;
  const R = inHouseRp(state);
  const p0 = contractRpPrice(state, ctx.balance, ctx.diff);
  let reason: string | null = null;
  if (!open) reason = `Contract research opens in era ${String(C.minEra)}.`;
  else if (R <= 0) reason = 'Outside labs need your own research staff to direct them: no in-house RP, nothing is bought.';
  else if (state.company.cash <= 0) reason = 'No cash: nothing is bought.';
  const spend = reason === null ? Math.min(Math.max(0, budget), Math.max(0, state.company.cash)) : 0;
  const maxRp = C.maxMult * R;
  const rp = contractResearchRp(spend, R, p0, C.maxMult);
  const x = maxRp > 0 && p0 > 0 ? spend / (maxRp * p0) : 0;
  return {
    open,
    reason,
    budget,
    discipline,
    spend: rp > 0 ? spend : 0,
    rp,
    pricePerRp: p0,
    avgPrice: rp > 0 ? spend / rp : 0,
    marginalPrice: p0 * Math.exp(x),
    maxRp,
    inHouseRp: R,
  };
}

/** The action (design-m30-b.md §1): a budget ≥ 0 ($/week) and a discipline; a positive budget from minEra on. */
export function setContractResearch(state: GameState, action: ActionOf<'setContractResearch'>, ctx: TickContext): ActionResult {
  const C = ctx.balance.research.contract;
  if (typeof action.budget !== 'number' || !Number.isFinite(action.budget) || action.budget < 0) {
    return { state, error: 'The contract research budget must be a dollar amount ≥ 0.' };
  }
  if (!(DISCIPLINES as readonly string[]).includes(action.discipline)) return { state, error: 'Unknown discipline.' };
  if (action.budget > 0 && state.world.era < C.minEra) return { state, error: `Contract research opens in era ${String(C.minEra)}.` };
  const cur = state.company.contractResearch;
  if (cur.budget === action.budget && cur.discipline === action.discipline) return { state, error: null };
  return { state: { ...state, company: { ...state.company, contractResearch: { ...cur, budget: action.budget, discipline: action.discipline } } }, error: null };
}
