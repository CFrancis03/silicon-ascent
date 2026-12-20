// Action validation + application (pipeline step 1). Invalid actions leave the state untouched.
import { runDifficulty } from './easeIn';
import * as contractResearch from './contractResearch';
import * as economy from './economyActions';
import * as events from './eventActions';
import * as finance from './financeActions';
import * as investorRelations from './investorRelations';
import * as milestones from './milestones';
import * as grant from './moonshotGrant';
import * as recruiting from './recruiting';
import * as products from './productActions';
import * as research from './researchActions';
import * as retirement from './retire';
import * as rivals from './rivalActions';
import * as logModule from './log';
import * as rngModule from './rng';
import { appendRecorded, prepareRecord } from './replay/log';
import type { Action, ActionOf, ActionResult, ActionType, GameState, TickContext } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { appendLog } = logModule;
const { createRng } = rngModule;

/**
 * Every action type, at runtime (bots enumerate it; docs/specs/bot-api.md). Must list exactly the members
 * of the `Action` union: a missing one fails to compile below, an extra one fails `satisfies`.
 */
export const ACTION_TYPES = [
  'noop',
  'setCompanyName',
  'hire',
  'fire',
  'setSalary',
  'setCrunch',
  'assign',
  'assignMany',
  'setDebtPaydown',
  'moveOffice',
  'buyCompute',
  'setRentedCompute',
  'setContract',
  'queueResearch',
  'dequeueResearch',
  'designProduct',
  'editDesign',
  'setDevMode',
  'setPrice',
  'setMarketing',
  'releaseUpdate',
  'newVersion',
  'portProduct',
  'retireProduct',
  'poachFromRival',
  'respondToOffer',
  'resolveEvent',
  'requestTermSheet',
  'acceptTermSheet',
  'declineTermSheet',
  'ipo',
  'takeLoan',
  'repayLoan',
  'buyback',
  'acquireRival',
  'buyStartup',
  'endIntegration',
  'solicitBuyout',
  'acceptBuyout',
  'buyStake',
  'sellStake',
  'claimMilestone',
  'setStaffPolicy',
  'retire',
  'setInvestorRelations',
  'setContractResearch',
  'startRecruitingDrive',
  'fundMoonshot',
  'setMilk',
  'remaster',
] as const satisfies readonly ActionType[];

/** Compile-time completeness check: a union member missing from ACTION_TYPES makes this a type error. */
const ACTION_TYPES_COMPLETE: Record<Exclude<ActionType, (typeof ACTION_TYPES)[number]>, never> = {};
void ACTION_TYPES_COMPLETE;

type Handler<K extends ActionType> = (state: GameState, action: ActionOf<K>, ctx: TickContext) => ActionResult;

const ok = (state: GameState): ActionResult => ({ state, error: null });
const fail = (state: GameState, error: string): ActionResult => ({ state, error });

const HANDLERS: { [K in ActionType]: Handler<K> } = {
  noop: (state) => ok(state),

  setCompanyName: (state, action, ctx) => {
    if (typeof action.name !== 'string') return fail(state, 'Company name must be text.');
    const name = action.name.trim();
    if (name.length === 0) return fail(state, 'Company name cannot be empty.');
    const max = ctx.balance.company.maxNameLength;
    if (name.length > max) return fail(state, `Company name must be at most ${max} characters.`);
    const renamed: GameState = { ...state, company: { ...state.company, name } };
    return ok(appendLog(renamed, 'info', `Company renamed to ${name}.`));
  },

  hire: economy.hire,
  fire: economy.fire,
  setSalary: economy.setSalary,
  setCrunch: economy.setCrunch,
  assign: economy.assign,
  assignMany: economy.assignMany,
  setDebtPaydown: economy.setDebtPaydown,
  moveOffice: economy.moveOffice,
  buyCompute: economy.buyCompute,
  setRentedCompute: economy.setRentedCompute,
  setContract: economy.setContract,

  queueResearch: research.queueResearch,
  dequeueResearch: research.dequeueResearch,

  designProduct: products.designProduct,
  editDesign: products.editDesign,
  setDevMode: products.setDevMode,
  setPrice: products.setPrice,
  setMarketing: products.setMarketing,
  releaseUpdate: products.releaseUpdate,
  newVersion: products.newVersion,
  portProduct: products.portProduct,
  retireProduct: products.retireProduct,
  setMilk: products.setMilk,
  remaster: products.remaster,

  poachFromRival: rivals.poachFromRival,
  respondToOffer: rivals.respondToOffer,

  resolveEvent: events.resolveEvent,
  requestTermSheet: finance.requestTermSheet,
  acceptTermSheet: finance.acceptTermSheet,
  declineTermSheet: finance.declineTermSheet,
  ipo: finance.ipo,
  takeLoan: finance.takeLoan,
  repayLoan: finance.repayLoan,
  buyback: finance.buyback,
  setInvestorRelations: investorRelations.setInvestorRelations,
  acquireRival: finance.acquireRival,
  buyStartup: finance.buyStartup,
  endIntegration: finance.endIntegration,
  solicitBuyout: finance.solicitBuyout,
  acceptBuyout: finance.acceptBuyout,
  buyStake: finance.buyStake,
  sellStake: finance.sellStake,
  claimMilestone: milestones.claimMilestone,
  setStaffPolicy: economy.setStaffPolicy,
  retire: retirement.retire,
  setContractResearch: contractResearch.setContractResearch,
  startRecruitingDrive: recruiting.startRecruitingDrive,
  fundMoonshot: grant.fundMoonshot,
};

function isActionLike(value: unknown): value is { type: string } {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}

/**
 * Applies one action using `ctx.rng` as-is (the caller owns writing the rng state back).
 * Used by `step`; external callers should use `applyAction`.
 */
export function applyActionWithContext(state: GameState, action: Action, ctx: TickContext): ActionResult {
  if (state.status !== 'running') return fail(state, 'The game is over.');
  if (!isActionLike(action)) return fail(state, 'Malformed action.');
  if (!Object.hasOwn(HANDLERS, action.type)) return fail(state, `Unknown action type "${action.type}".`);
  const handler = HANDLERS[action.type] as Handler<ActionType>;
  // Replay log (leaderboard.md §3.2): a recording run applies the action exactly as a replay will decode it, and
  // appends it to the log only when it succeeds.
  const log = state.replay;
  const rec = log === null ? null : prepareRecord(state, action, ctx);
  const result = handler(state, rec ? rec.action : action, ctx);
  // On error the input state comes back unchanged (any per-person report is kept).
  if (result.error !== null) return { ...result, state };
  return rec && log ? { ...result, state: appendRecorded(result.state, log, rec, ctx.balance) } : result;
}

/**
 * Validates and applies a single action outside the tick (e.g. while paused).
 * Randomness is drawn from `state.rng` (not ctx.rng) and written back, so applying an action here
 * and then stepping is identical to passing it to `step`.
 */
export function applyAction(state: GameState, action: Action, ctx: TickContext): ActionResult {
  const rng = createRng(state.rng);
  // economy.md §9: actions see the difficulty row eased to this week, like the tick does.
  const result = applyActionWithContext(state, action, { ...ctx, rng, diff: runDifficulty(state, ctx.diff) });
  if (result.error !== null) return result;
  return { ...result, state: { ...result.state, rng: rng.getState() } };
}
