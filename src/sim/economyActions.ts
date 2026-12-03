// Economy action handlers (docs/specs/economy.md §4). Each returns the new state or an error; on error
// the dispatcher keeps the unchanged input state.
import * as economyModule from './economy';
import * as formatModule from './format';
import * as idsModule from './ids';
import * as logModule from './log';
import * as mathModule from './math';
import * as typesModule from './types';
import type { ActionOf, ActionResult, Assignment, CompanyState, Employee, GameState, TickContext } from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { assignmentError, defaultAssignment, eraValue, hireFee, marketSalary, officeMoveCost, officeTierInfo, offerAcceptChance, payTerm, quotedAsk, sameAssignment } = economyModule;
const { formatMoney } = formatModule;
const { allocateId } = idsModule;
const { appendLog } = logModule;
const { clamp } = mathModule;
const { DISCIPLINES } = typesModule;

const ok = (state: GameState): ActionResult => ({ state, error: null });
const fail = (state: GameState, error: string): ActionResult => ({ state, error });

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const money = formatMoney;

function withCompany(state: GameState, patch: Partial<CompanyState>): GameState {
  return { ...state, company: { ...state.company, ...patch } };
}

function replaceEmployee(staff: readonly Employee[], next: Employee): Employee[] {
  return staff.map((e) => (e.id === next.id ? next : e));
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
  const assignment = action.assignment ?? defaultAssignment(cand.role, cand.specialty, B);
  const assignErr = assignmentTargetError(state, assignment) ?? assignmentError(cand.role, assignment);
  if (assignErr) return fail(state, assignErr);

  const candidates = co.candidates.filter((c) => c.id !== cand.id);
  const pAccept = offerAcceptChance(action.salary, cand.askSalary, B);
  if (pAccept < 1 && !ctx.rng.chance(pAccept)) {
    return ok(appendLog(withCompany(state, { candidates }), 'bad', `${cand.name} turned down your offer.`));
  }

  const { id, state: s1 } = allocateId(state, 'emp');
  const era = state.world.era;
  const mkt = marketSalary(cand.role, cand.skill, era, co.unitSize, B, mods, ctx.diff);
  const employee: Employee = {
    id,
    name: cand.name,
    role: cand.role,
    isFounder: false,
    skill: cand.skill,
    specialty: cand.specialty,
    salary: action.salary,
    morale: clamp(B.hireMorale + payTerm(action.salary, mkt, B), 0, B.scaleMax),
    burnout: 0,
    loyalty: B.startLoyalty,
    crunch: false,
    hiredTick: state.tick,
    rampWeeksLeft: B.rampWeeks,
    leaveWeeksLeft: 0,
    assignment,
    lastSalaryChangeTick: null,
  };
  const s2 = withCompany(s1, { cash: co.cash - fee, candidates, staff: [...co.staff, employee] });
  return ok(appendLog(s2, 'good', `Hired ${cand.name} (${cand.role}) at ${money(action.salary)}/wk.`));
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
  const e = state.company.staff.find((x) => x.id === action.employeeId);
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
  return ok(withCompany(state, { staff: replaceEmployee(state.company.staff, next) }));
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
  const e = state.company.staff.find((x) => x.id === action.employeeId);
  if (!e) return fail(state, 'No such employee.');
  const err = assignmentTargetError(state, action.assignment) ?? assignmentError(e.role, action.assignment);
  if (err) return fail(state, err);
  if (sameAssignment(e.assignment, action.assignment)) return ok(state);
  const refocus = action.assignment.kind !== 'company';
  const next: Employee = {
    ...e,
    assignment: action.assignment,
    rampWeeksLeft: refocus ? Math.max(e.rampWeeksLeft, ctx.balance.economy.refocusRampWeeks) : e.rampWeeksLeft,
  };
  return ok(withCompany(state, { staff: replaceEmployee(state.company.staff, next) }));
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
  const cost = officeMoveCost(B, tier, state.world.era, co.unitSize);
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
