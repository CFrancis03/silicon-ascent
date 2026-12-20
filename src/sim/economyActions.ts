// Economy action handlers (docs/specs/economy.md §4). Each returns the new state or an error; on error
// the dispatcher keeps the unchanged input state.
import * as economyModule from './economy';
import * as formatModule from './format';
import * as idsModule from './ids';
import * as logModule from './log';
import * as mathModule from './math';
import * as sprintModule from './sprint';
import * as staffIndexModule from './staffIndex';
import * as typesModule from './types';
import type {
  ActionOf,
  ActionResult,
  AssignManyResult,
  AssignOutcome,
  Assignment,
  Candidate,
  CompanyState,
  Employee,
  GameState,
  Role,
  TickContext,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const {
  assignmentError,
  defaultAssignment,
  eraValue,
  hireFee,
  marketSalary,
  officeMoveCost,
  officeTierInfo,
  offerAcceptChance,
  payTerm,
  quotedAsk,
  reassigned,
  sameAssignment,
} = economyModule;
const { formatMoney } = formatModule;
const { allocateId } = idsModule;
const { appendLog } = logModule;
const { clamp } = mathModule;
const { inheritStaffIndex, staffIdsUnique, staffIndexOf } = staffIndexModule;
const { contractBanned } = sprintModule;
const { CHANNELS, DISCIPLINES } = typesModule;

const ok = (state: GameState): ActionResult => ({ state, error: null });
const fail = (state: GameState, error: string): ActionResult => ({ state, error });

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const money = formatMoney;

function withCompany(state: GameState, patch: Partial<CompanyState>): GameState {
  return { ...state, company: { ...state.company, ...patch } };
}

/**
 * A copy of `staff` with every employee whose id is `next.id` replaced by `next`; `first` is the index of the first
 * of them (the caller found it), so the scan starts there.
 */
function replaceEmployeeFrom(staff: readonly Employee[], first: number, next: Employee): Employee[] {
  const out = staff.slice();
  out[first] = next;
  // Ids are unique by construction (allocateId); the scan for repeats is skipped when the index has checked it.
  if (!staffIdsUnique(staff)) for (let i = first + 1; i < out.length; i++) if ((out[i] as Employee).id === next.id) out[i] = next;
  inheritStaffIndex(staff, out);
  return out;
}

/** Validates an assignment's shape and target (role rules are checked separately). */
function assignmentTargetError(state: GameState, a: Assignment | null | undefined): string | null {
  if (typeof a !== 'object' || a === null) return 'Malformed assignment.';
  switch (a.kind) {
    case 'company':
      return null;
    case 'research':
      return (DISCIPLINES as readonly string[]).includes(a.discipline) ? null : 'Unknown research discipline.';
    case 'product': {
      const product = state.products.find((p) => p.id === a.productId);
      if (!product) return 'That product does not exist.';
      return product.stage === 'retired' ? 'That product has been retired.' : null;
    }
    default:
      return 'Malformed assignment.';
  }
}

/**
 * Adds an accepted hire (held-fixes.md A5: shared by `hire` and auto-rehire): a new employee from `cand` at `salary`
 * on `assignment` (already validated), the hiring fee paid, the candidate removed and a log line. No checks, no RNG.
 */
export function hireCandidate(state: GameState, cand: Candidate, salary: number, assignment: Assignment, ctx: TickContext, logText?: string): GameState {
  const B = ctx.balance.economy;
  const co = state.company;
  const mods = state.research.modifiers;
  const fee = hireFee(salary, B, mods);
  const { id, state: s1 } = allocateId(state, 'emp');
  const mkt = marketSalary(cand.role, cand.skill, co, B, mods, ctx.diff);
  const employee: Employee = {
    id,
    name: cand.name,
    role: cand.role,
    isFounder: false,
    skill: cand.skill,
    specialty: cand.specialty,
    salary,
    morale: clamp(B.hireMorale + payTerm(salary, mkt, B), 0, B.scaleMax),
    burnout: 0,
    loyalty: B.startLoyalty,
    crunch: false,
    hiredTick: state.tick,
    // M39 F1: a bootcamp drive's hires ramp drive.bootcamp.rampAdd weeks longer.
    rampWeeksLeft: B.rampWeeks + (cand.rampAdd ?? 0),
    leaveWeeksLeft: 0,
    assignment,
    lastSalaryChangeTick: null,
  };
  const candidates = co.candidates.filter((c) => c.id !== cand.id);
  const s2 = withCompany(s1, { cash: co.cash - fee, candidates, staff: [...co.staff, employee] });
  return appendLog(s2, 'good', logText ?? `Hired ${cand.name} (${cand.role}) at ${money(salary)}/wk.`);
}

/** Why `assignment` can't be given to a `role` hire now (target and role rules), or null. */
export function hireAssignmentError(state: GameState, role: Role, assignment: Assignment): string | null {
  return assignmentTargetError(state, assignment) ?? assignmentError(role, assignment);
}

export function hire(state: GameState, action: ActionOf<'hire'>, ctx: TickContext): ActionResult {
  const B = ctx.balance.economy;
  const co = state.company;
  const cand = co.candidates.find((c) => c.id === action.candidateId);
  if (!cand) return fail(state, 'That candidate is no longer available.');
  if (!isNum(action.salary) || action.salary <= 0) return fail(state, 'Salary must be a positive amount.');
  const office = officeTierInfo(B, co.officeTier);
  if (!office || co.staff.length >= office.cap) {
    return fail(state, `The ${office?.name ?? 'office'} is full (${office?.cap ?? 0} staff). Move to a bigger office.`);
  }
  const minOffer = quotedAsk(cand.askSalary) * B.minOfferFrac;
  if (action.salary < minOffer) return fail(state, `Offer too low: ${cand.name} won't consider less than ${money(minOffer)}/wk.`);
  const mods = state.research.modifiers;
  const fee = hireFee(action.salary, B, mods);
  if (co.cash < fee) return fail(state, `Not enough cash for the ${money(fee)} hiring fee.`);
  // M28 A3: researchers (and engineers without a specialty) default to the discipline with the most queued work.
  const assignment = action.assignment ?? defaultAssignment(cand.role, cand.specialty, B, { state, data: ctx.data, balance: ctx.balance, diff: ctx.diff });
  const assignErr = hireAssignmentError(state, cand.role, assignment);
  if (assignErr) return fail(state, assignErr);

  const pAccept = offerAcceptChance(action.salary, cand.askSalary, B);
  if (pAccept < 1 && !ctx.rng.chance(pAccept)) {
    const candidates = co.candidates.filter((c) => c.id !== cand.id);
    return ok(appendLog(withCompany(state, { candidates }), 'bad', `${cand.name} turned down your offer.`));
  }
  return ok(hireCandidate(state, cand, action.salary, assignment, ctx));
}

/**
 * Standing staff policies (held-fixes.md A5): a pay floor (null or within [payFloorMin, payFloorMax] × market salary)
 * and auto-rehire. No fee. Turning rehire off drops the open vacancies.
 */
export function setStaffPolicy(state: GameState, action: ActionOf<'setStaffPolicy'>, ctx: TickContext): ActionResult {
  const P = ctx.balance.economy.policies;
  if (typeof action.rehire !== 'boolean') return fail(state, 'Rehire must be on or off.');
  const floor = action.payFloor;
  if (floor !== null && (!isNum(floor) || floor < P.payFloorMin || floor > P.payFloorMax)) {
    return fail(state, `The pay floor must be off or between ${Math.round(P.payFloorMin * 100)}% and ${Math.round(P.payFloorMax * 100)}% of market pay.`);
  }
  const co = state.company;
  if (co.policies.payFloor === floor && co.policies.rehire === action.rehire) return ok(state);
  return ok(withCompany(state, { policies: { payFloor: floor, rehire: action.rehire }, vacancies: action.rehire ? co.vacancies : [] }));
}

export function fire(state: GameState, action: ActionOf<'fire'>, ctx: TickContext): ActionResult {
  const B = ctx.balance.economy;
  const co = state.company;
  const target = co.staff.find((e) => e.id === action.employeeId);
  if (!target) return fail(state, 'No such employee.');
  if (target.isFounder) return fail(state, 'The founder cannot be fired.');
  const severance = B.severanceWeeks * target.salary;
  const staff: Employee[] = [];
  for (const e of co.staff) {
    if (e.id === target.id) continue;
    staff.push(
      e.isFounder
        ? e
        : {
            ...e,
            morale: Math.max(0, e.morale - B.fireMoraleHit),
            loyalty: Math.max(0, e.loyalty - B.fireLoyaltyHit),
          },
    );
  }
  const s = withCompany(state, { cash: co.cash - severance, staff });
  return ok(appendLog(s, 'warning', `Let ${target.name} go (${money(severance)} severance).`));
}

export function setSalary(state: GameState, action: ActionOf<'setSalary'>, ctx: TickContext): ActionResult {
  const B = ctx.balance.economy;
  const at = staffIndexOf(state.company.staff, action.employeeId);
  const e = state.company.staff[at];
  if (!e) return fail(state, 'No such employee.');
  if (e.isFounder) return fail(state, "The founder doesn't draw a salary.");
  if (!isNum(action.salary) || action.salary <= 0) return fail(state, 'Salary must be a positive amount.');
  if (e.lastSalaryChangeTick !== null && state.tick - e.lastSalaryChangeTick < B.salaryChangeCooldown) {
    const wait = B.salaryChangeCooldown - (state.tick - e.lastSalaryChangeTick);
    return fail(state, `${e.name}'s salary can change again in ${wait} week${wait === 1 ? '' : 's'}.`);
  }
  if (action.salary === e.salary) return fail(state, 'That is already the current salary.');
  let { morale, loyalty } = e;
  if (action.salary > e.salary) {
    const raise = e.salary > 0 ? action.salary / e.salary - 1 : 1;
    loyalty = Math.min(B.scaleMax, loyalty + B.raiseLoyalty * Math.min(1, raise / B.raiseLoyaltyRef));
  } else {
    morale = Math.max(0, morale - B.cutMoraleHit);
    loyalty = Math.max(0, loyalty - B.cutLoyaltyHit);
  }
  const next: Employee = { ...e, salary: action.salary, morale, loyalty, lastSalaryChangeTick: state.tick };
  return ok(withCompany(state, { staff: replaceEmployeeFrom(state.company.staff, at, next) }));
}

export function setCrunch(state: GameState, action: ActionOf<'setCrunch'>): ActionResult {
  if (typeof action.on !== 'boolean') return fail(state, 'Crunch must be on or off.');
  const ids = action.employeeIds;
  let selected: Set<string> | null = null;
  if (ids !== null) {
    if (!Array.isArray(ids)) return fail(state, 'Malformed employee list.');
    selected = new Set(ids);
    for (const id of selected) {
      if (!state.company.staff.some((e) => e.id === id)) return fail(state, 'No such employee.');
    }
  }
  const staff = state.company.staff.map((e) =>
    (selected === null || selected.has(e.id)) && e.leaveWeeksLeft === 0 && e.crunch !== action.on
      ? { ...e, crunch: action.on }
      : e,
  );
  return ok(withCompany(state, { staff }));
}

export function assign(state: GameState, action: ActionOf<'assign'>, ctx: TickContext): ActionResult {
  const at = staffIndexOf(state.company.staff, action.employeeId);
  const e = state.company.staff[at];
  if (!e) return fail(state, 'No such employee.');
  const err = assignmentTargetError(state, action.assignment) ?? assignmentError(e.role, action.assignment);
  if (err) return fail(state, err);
  if (sameAssignment(e.assignment, action.assignment)) return ok(state);
  const next = reassigned(e, action.assignment, ctx.balance.economy);
  return ok(withCompany(state, { staff: replaceEmployeeFrom(state.company.staff, at, next) }));
}

const NO_SUCH_EMPLOYEE = 'No such employee.';

/** Tallies per-person outcomes into an AssignManyResult with its player-facing summary line. */
function summarizeAssignMany(outcomes: AssignOutcome[]): AssignManyResult {
  let moved = 0;
  let unchanged = 0;
  let skipped = 0;
  const byReason = new Map<string, number>();
  for (const o of outcomes) {
    if (o.status === 'moved') moved += 1;
    else if (o.status === 'unchanged') unchanged += 1;
    else {
      skipped += 1;
      const r = o.reason ?? NO_SUCH_EMPLOYEE;
      byReason.set(r, (byReason.get(r) ?? 0) + 1);
    }
  }
  // Stable sort: equal counts keep first-seen order.
  const skippedByReason = [...byReason].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
  const parts = [`${moved} moved`];
  if (unchanged > 0) parts.push(`${unchanged} already there`);
  let summary = parts.join(', ');
  if (skipped > 0) {
    const why = skippedByReason.map((r) => `${r.count} × ${r.reason.replace(/\.$/, '')}`).join('; ');
    summary += `, ${skipped} skipped (${why})`;
  }
  return { moved, unchanged, skipped, outcomes, skippedByReason, summary };
}

/**
 * What `assignMany` would do, person by person, without changing anything (the UI greys out the people who
 * would be skipped). An error instead when the list or the target itself is malformed (the action fails the same way).
 */
export function planAssignMany(
  state: GameState,
  employeeIds: readonly string[],
  assignment: Assignment,
): { result: AssignManyResult; error: null } | { result: null; error: string } {
  if (!Array.isArray(employeeIds) || !employeeIds.every((id) => typeof id === 'string')) {
    return { result: null, error: 'Malformed employee list.' };
  }
  const targetErr = assignmentTargetError(state, assignment);
  if (targetErr) return { result: null, error: targetErr };
  const byId = new Map<string, Employee>();
  for (const e of state.company.staff) byId.set(e.id, e);
  const outcomes: AssignOutcome[] = [];
  const seen = new Set<string>();
  for (const id of employeeIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const e = byId.get(id);
    if (!e) {
      outcomes.push({ employeeId: id, name: null, status: 'skipped', reason: NO_SUCH_EMPLOYEE });
      continue;
    }
    const err = assignmentError(e.role, assignment);
    if (err) outcomes.push({ employeeId: id, name: e.name, status: 'skipped', reason: err });
    else {
      const status = sameAssignment(e.assignment, assignment) ? 'unchanged' : 'moved';
      outcomes.push({ employeeId: id, name: e.name, status, reason: null });
    }
  }
  return { result: summarizeAssignMany(outcomes), error: null };
}

export function assignMany(state: GameState, action: ActionOf<'assignMany'>, ctx: TickContext): ActionResult {
  const plan = planAssignMany(state, action.employeeIds, action.assignment);
  if (plan.error !== null) return fail(state, plan.error);
  const result = plan.result;
  if (result.outcomes.length === 0) return fail(state, 'No employees selected.');
  if (result.moved === 0 && result.unchanged === 0) {
    return { state, error: `${result.summary}.`, assignMany: result };
  }
  if (result.moved === 0) return { state, error: null, assignMany: result };
  const moving = new Set<string>();
  for (const o of result.outcomes) if (o.status === 'moved') moving.add(o.employeeId);
  const B = ctx.balance.economy;
  const staff = state.company.staff.map((e) => (moving.has(e.id) ? reassigned(e, action.assignment, B) : e));
  return { state: withCompany(state, { staff }), error: null, assignMany: result };
}

export function setDebtPaydown(state: GameState, action: ActionOf<'setDebtPaydown'>, ctx: TickContext): ActionResult {
  const maxFrac = ctx.balance.economy.maxPaydownFrac;
  if (!isNum(action.frac) || action.frac < 0 || action.frac > maxFrac) {
    return fail(state, `Debt paydown must be between 0 and ${Math.round(maxFrac * 100)}%.`);
  }
  return ok(withCompany(state, { debtPaydownFrac: action.frac }));
}

export function moveOffice(state: GameState, action: ActionOf<'moveOffice'>, ctx: TickContext): ActionResult {
  const B = ctx.balance.economy;
  const co = state.company;
  const tier = action.tier;
  if (!Number.isInteger(tier) || Math.abs(tier - co.officeTier) !== 1) {
    return fail(state, 'You can only move one office size up or down.');
  }
  const info = officeTierInfo(B, tier);
  if (!info) return fail(state, 'There is no such office.');
  if (co.officeMoveWeeksLeft > 0) return fail(state, 'A move is already in progress.');
  const down = tier < co.officeTier;
  if (down && co.staff.length > info.cap) {
    return fail(state, `The ${info.name} only fits ${info.cap} staff; you have ${co.staff.length}.`);
  }
  const cost = officeMoveCost(B, tier, co);
  if (co.cash < cost) return fail(state, `Not enough cash for the ${money(cost)} move.`);
  const staff = down
    ? co.staff.map((e) => (e.isFounder ? e : { ...e, morale: Math.max(0, e.morale - B.downgradeMoraleHit) }))
    : co.staff;
  const s = withCompany(state, { cash: co.cash - cost, officeTier: tier, officeMoveWeeksLeft: B.moveWeeks, staff });
  return ok(appendLog(s, down ? 'warning' : 'good', `Moving to the ${info.name} (${money(cost)}).`));
}

function computeGate(state: GameState, ctx: TickContext, feature: 'ownCompute' | 'rentCompute'): string | null {
  if (state.world.era < ctx.balance.economy.computeUnlockEra) return 'Compute is not available in this era yet.';
  if (!state.research.unlocked.features.includes(feature)) {
    return feature === 'ownCompute' ? 'Research a datacenter technology first.' : 'Research a cloud technology first.';
  }
  return null;
}

export function buyCompute(state: GameState, action: ActionOf<'buyCompute'>, ctx: TickContext): ActionResult {
  const B = ctx.balance.economy;
  if (!Number.isSafeInteger(action.units) || action.units <= 0) return fail(state, 'Units must be a positive whole number.');
  const gate = computeGate(state, ctx, 'ownCompute');
  if (gate) return fail(state, gate);
  const co = state.company;
  const cost = action.units * eraValue(B.computeCapex, state.world.era);
  if (co.cash < cost) return fail(state, `Not enough cash: ${money(cost)} needed.`);
  const building = [...co.compute.building, { units: action.units, readyTick: state.tick + B.computeBuildWeeks }];
  return ok(withCompany(state, { cash: co.cash - cost, compute: { ...co.compute, building } }));
}

export function setRentedCompute(state: GameState, action: ActionOf<'setRentedCompute'>, ctx: TickContext): ActionResult {
  if (!Number.isSafeInteger(action.units) || action.units < 0) return fail(state, 'Units must be a whole number ≥ 0.');
  const gate = computeGate(state, ctx, 'rentCompute');
  if (gate) return fail(state, gate);
  return ok(withCompany(state, { compute: { ...state.company.compute, rented: action.units } }));
}

/**
 * Fulfilment contract target for one channel (midlate-game.md §3): from market.contracts.minEra on, any finite
 * target ≥ 0 ($ of weekly revenue capacity). No one-off fee: the market step ramps the contracted capacity toward
 * it (clamped to maxMult × in-house capacity) and books the retainer and the fee.
 */
/** M39 C: the refusal of a support contract while market.service is on. */
export const SUPPORT_OUTSOURCED = 'Support is outsourced automatically.';

export function setContract(state: GameState, action: ActionOf<'setContract'>, ctx: TickContext): ActionResult {
  const C = ctx.balance.market.contracts;
  if (!(CHANNELS as readonly string[]).includes(action.channel)) return fail(state, 'Unknown channel: use ops, sales or support.');
  if (typeof action.target !== 'number' || !Number.isFinite(action.target) || action.target < 0) {
    return fail(state, 'Contract target must be a dollar amount ≥ 0.');
  }
  // M39 C: support contracts are retired; serving users beyond the in-house team is bought automatically.
  if (action.channel === 'support' && ctx.balance.market.service.enabled) return fail(state, SUPPORT_OUTSOURCED);
  if (state.world.era < C.minEra) return fail(state, `Fulfilment contracts open in era ${String(C.minEra)}.`);
  // M39 G: a weekly twist (dear outsourcing) bans some channels; lowering a target to 0 is always allowed.
  const banned = action.target > 0 ? contractBanned(state, action.channel) : null;
  if (banned !== null) return fail(state, banned);
  const cur = state.company.contracts[action.channel];
  if (cur.target === action.target) return ok(state);
  return ok(withCompany(state, { contracts: { ...state.company.contracts, [action.channel]: { ...cur, target: action.target } } }));
}
