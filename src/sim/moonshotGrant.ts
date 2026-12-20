// M39 E2 moonshot grant (docs/specs/m39-living-market.md §E2): a cash sink with a poor rate for late, rich companies.
// `fundMoonshot(nodeId, amount)` buys progress on a queued, startable moonshot from era research.grant.minEra on:
//   progress += amount / price,  price per RP = max(premium × the contract-research pay price, valueFrac × company value / cost)
// and the RP granted to one node over the run is at most maxFrac × its cost. So 30% of a moonshot costs at least
// maxFrac × valueFrac (15%) of the company's value. The success roll is unchanged. Pure; no randomness.
import { BALANCE, DIFFICULTY } from '../data/balance';
import { gameData } from '../data';
import { contractRpPrice } from './contractResearch';
import { runDifficulty } from './easeIn';
import { fmtMoney } from './figures';
import { appendLog } from './log';
import { COMPLETE_EPS, isStartable, nodeById, nodeCost, victoryMoonshotKnobs } from './research';
import type { ActionOf, ActionResult, GameState, TickContext } from './types';

type QuoteCtx = Pick<TickContext, 'data' | 'balance' | 'diff'>;

export interface GrantQuote {
  /** Why no grant can be bought now (null = it can, for some amount up to maxAmount). */
  reason: string | null;
  /** $ per RP: max(payTerm, valueTerm). */
  pricePerRp: number;
  /** grant.premium × the contract-research pay price. */
  payTerm: number;
  /** grant.valueFrac × company value / the node's cost. */
  valueTerm: number;
  /** The node's cost now (RP) and its progress. */
  cost: number;
  progress: number;
  /** RP granted to the node so far, and the lifetime cap (maxFrac × cost). */
  granted: number;
  capRp: number;
  /** RP that can still be bought: min(cap left, work left); and its price in $. */
  leftRp: number;
  maxAmount: number;
}

function ctxOf(state: GameState, ctx?: QuoteCtx): QuoteCtx {
  return ctx ?? { data: gameData, balance: BALANCE, diff: runDifficulty(state, DIFFICULTY[state.difficulty]) };
}

/** The grant price and what is left for `nodeId` now. */
export function grantQuote(state: GameState, nodeId: string, ctxIn?: QuoteCtx): GrantQuote {
  const ctx = ctxOf(state, ctxIn);
  const G = ctx.balance.research.grant;
  const r = state.research;
  const node = nodeById(ctx.data, nodeId);
  const empty: GrantQuote = { reason: null, pricePerRp: 0, payTerm: 0, valueTerm: 0, cost: 0, progress: 0, granted: 0, capRp: 0, leftRp: 0, maxAmount: 0 };
  if (!node) return { ...empty, reason: 'Unknown technology.' };
  if (node.type !== 'moonshot') return { ...empty, reason: `${node.name} is not a moonshot.` };
  const era = state.world.era;
  const cost = nodeCost(node, r, era, ctx.balance.research, ctx.diff, victoryMoonshotKnobs(state, ctx.balance));
  const progress = r.progress[node.id] ?? 0;
  const granted = r.grants[node.id] ?? 0;
  const payTerm = G.premium * contractRpPrice(state, ctx.balance, ctx.diff);
  const valueTerm = cost > 0 ? (G.valueFrac * Math.max(0, state.finance.valuation)) / cost : 0;
  const pricePerRp = Math.max(payTerm, valueTerm);
  const capRp = G.maxFrac * cost;
  const leftRp = Math.max(0, Math.min(capRp - granted, cost * (1 - COMPLETE_EPS) - progress));
  const base = { pricePerRp, payTerm, valueTerm, cost, progress, granted, capRp, leftRp, maxAmount: leftRp * pricePerRp };
  let reason: string | null = null;
  if (era < G.minEra) reason = `Moonshot grants open in era ${String(G.minEra)}.`;
  else if (!r.queue.includes(node.id)) reason = `Queue ${node.name} first.`;
  else if (!isStartable(node, r, era, state.tick, ctx.balance.research)) reason = `${node.name} can't be researched right now.`;
  else if (!(pricePerRp > 0)) reason = 'No grant price yet.';
  else if (leftRp <= 0) reason = granted >= capRp ? `Grants already cover ${String(Math.round(G.maxFrac * 100))}% of ${node.name}.` : `${node.name} is fully paid for.`;
  return { ...base, reason };
}

/** fundMoonshot (§E2): pays `amount` for amount / price RP of progress. Refused (state unchanged) over the cap. */
export function fundMoonshot(state: GameState, action: ActionOf<'fundMoonshot'>, ctx: TickContext): ActionResult {
  const fail = (error: string): ActionResult => ({ state, error });
  if (typeof action.nodeId !== 'string') return fail('Unknown technology.');
  if (typeof action.amount !== 'number' || !Number.isFinite(action.amount) || action.amount <= 0) return fail('The grant must be a positive amount.');
  const q = grantQuote(state, action.nodeId, ctx);
  if (q.reason !== null) return fail(q.reason);
  const rp = action.amount / q.pricePerRp;
  const G = ctx.balance.research.grant;
  if (rp > q.leftRp * (1 + COMPLETE_EPS)) {
    return fail(`At most ${fmtMoney(q.maxAmount)} more: grants cover at most ${String(Math.round(G.maxFrac * 100))}% of a moonshot.`);
  }
  if (action.amount > state.company.cash) return fail('Not enough cash for that grant.');
  const r = state.research;
  const add = Math.min(rp, q.leftRp);
  const name = nodeById(ctx.data, action.nodeId)?.name ?? action.nodeId;
  const s: GameState = {
    ...state,
    company: { ...state.company, cash: state.company.cash - action.amount },
    research: {
      ...r,
      progress: { ...r.progress, [action.nodeId]: q.progress + add },
      grants: { ...r.grants, [action.nodeId]: q.granted + add },
    },
  };
  return { state: appendLog(s, 'info', `Moonshot grant: ${fmtMoney(action.amount)} buys ${String(Math.round(add))} RP of ${name}.`), error: null };
}
