// Pure helpers for the People screen: filter chips, summaries and the research-push preview. No React.
import { BALANCE } from '../../../data/balance';
import { DISCIPLINES, ROLES, applyAction, companyTeamImpact, isCompanyCoordinator, planAssignMany, rpRates, staffRows } from '../../../sim';
import type { Assignment, Discipline, GameState, Role, StaffRow, TickContext } from '../../../sim';
import type { FilterChip } from '../../components/DataTable';
import { productLabel } from './assignment';
import { AT_RISK_QUIT_P } from './constants';

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Roles that work for the company as a whole (they have no bench). */
const COMPANY_ROLES: readonly Role[] = ['sales', 'marketing', 'support', 'ops'];

/**
 * Engineers, researchers and designers with no team. Managers on the company team are not bench (M26 L1): they
 * coordinate sales, marketing, support and ops, and moving them can cut fulfillment and revenue.
 */
export const isBench = (r: Pick<StaffRow, 'assignment' | 'role'>): boolean =>
  r.assignment.kind === 'company' && !COMPANY_ROLES.includes(r.role) && r.role !== 'manager';

export function assignmentText(r: Pick<StaffRow, 'assignment' | 'role'>, products: GameState['products']): string {
  const a = r.assignment;
  if (a.kind === 'research') return `Research: ${cap(a.discipline)}`;
  if (a.kind === 'product') return `Product: ${productLabel(products, a.productId)}`;
  if (r.role === 'manager') return 'Company (coordination)';
  return COMPANY_ROLES.includes(r.role) ? 'Company' : 'Bench';
}

/** Chips: role, assignment, specialty (each group OR'ed), then at-risk and ramping (AND'ed with the rest). */
export function staffChips(): FilterChip<StaffRow>[] {
  return [
    ...ROLES.map((role): FilterChip<StaffRow> => ({ id: `role:${role}`, label: cap(role), group: 'role', test: (r) => r.role === role })),
    { id: 'as:bench', label: 'Unassigned / bench', group: 'assignment', test: isBench },
    { id: 'as:research', label: 'On research', group: 'assignment', test: (r) => r.assignment.kind === 'research' },
    { id: 'as:product', label: 'On a product', group: 'assignment', test: (r) => r.assignment.kind === 'product' },
    // D13: two different questions. "Specialty" is what the person is good at; "Researching" is where they work now.
    ...DISCIPLINES.map((d): FilterChip<StaffRow> => ({ id: `spec:${d}`, label: cap(d), group: 'specialty', groupLabel: 'Specialty:', test: (r) => r.specialty === d })),
    ...DISCIPLINES.map(
      (d): FilterChip<StaffRow> => ({ id: `res:${d}`, label: `${cap(d)} research`, group: 'researching', groupLabel: 'Assigned to:', test: (r) => r.assignment.kind === 'research' && r.assignment.discipline === d }),
    ),
    { id: 'risk', label: 'At risk of quitting', test: (r) => r.quitRisk >= AT_RISK_QUIT_P },
    { id: 'ramp', label: 'Ramping', test: (r) => r.rampWeeksLeft > 0 },
  ];
}

export interface Summary {
  total: number;
  byRole: { role: Role; count: number }[];
  byAssignment: { label: string; count: number }[];
  rp: { discipline: Discipline; rate: number }[];
  rpTotal: number;
}

/** Headcount by role and assignment from the rows; RP per week by discipline from `rpRates`, the Research screen's selector. */
export function summarize(game: GameState, rows: readonly StaffRow[]): Summary {
  const roles = new Map<Role, number>();
  let bench = 0;
  let research = 0;
  let product = 0;
  let company = 0;
  for (const r of rows) {
    roles.set(r.role, (roles.get(r.role) ?? 0) + 1);
    if (r.assignment.kind === 'research') research++;
    else if (r.assignment.kind === 'product') product++;
    else if (isBench(r)) bench++;
    else company++;
  }
  const rates = rpRates(game);
  return {
    total: rows.length,
    byRole: ROLES.map((role) => ({ role, count: roles.get(role) ?? 0 })).filter((x) => x.count > 0),
    byAssignment: [
      { label: 'Research', count: research },
      { label: 'Products', count: product },
      { label: 'Company', count: company },
      { label: 'Bench', count: bench },
    ],
    rp: DISCIPLINES.map((discipline) => ({ discipline, rate: rates[discipline] })),
    rpTotal: DISCIPLINES.reduce((a, d) => a + rates[d], 0),
  };
}

/**
 * M26 L1: a research push leaves company-team managers where they are (they coordinate sales, marketing, support
 * and ops); `held` lists them with the revenue their move would have put at risk.
 */
export function pushableIds(game: GameState, ids: readonly string[]): { ids: string[]; held: string[]; revenueAtRisk: number } {
  const byId = new Map(game.company.staff.map((e) => [e.id, e]));
  const keep: string[] = [];
  const held: string[] = [];
  for (const id of ids) {
    const e = byId.get(id);
    if (e && isCompanyCoordinator(e)) held.push(id);
    else keep.push(id);
  }
  return { ids: keep, held, revenueAtRisk: held.length > 0 ? companyTeamImpact(game, held).revenueAtRisk : 0 };
}

export interface PushPlan {
  discipline: Discipline;
  selected: number;
  /** People who can take the research focus (moved or already there). */
  eligible: number;
  /** People who would actually change team. */
  moving: number;
  skipped: number;
  skippedReasons: { reason: string; count: number }[];
  /** RP/week on this discipline now: the Research screen's number. */
  current: number;
  /** After the ramp (full output). */
  projected: number;
  /** While the moved people ramp (output x rampMult). */
  projectedRamping: number;
  /** RP lost to the ramp over the whole ramp period. */
  rampCost: number;
  rampWeeks: number;
  /** RP/week the moved people stop producing in other disciplines (positive number). */
  givenUp: number;
}

const sumDiscipline = (rows: readonly StaffRow[], d: Discipline): number => {
  let n = 0;
  for (const r of rows) if (r.rpDiscipline === d) n += r.rpPerWeek;
  return n;
};
const noRamp = (g: GameState): GameState => ({
  ...g,
  company: { ...g.company, staff: g.company.staff.map((e) => (e.rampWeeksLeft > 0 ? { ...e, rampWeeksLeft: 0 } : e)) },
});

/**
 * Preview of pushing `ids` to research `discipline`: runs the real `assignMany` on a copy and compares `staffRows`
 * before and after, so the projection uses the sim's own output, coordination and RP-multiplier rules.
 */
export function planPush(game: GameState, ids: readonly string[], discipline: Discipline, ctx: TickContext): PushPlan {
  const assignment: Assignment = { kind: 'research', discipline };
  const plan = planAssignMany(game, ids, assignment);
  const current = rpRates(game)[discipline];
  const rampWeeks = BALANCE.economy.refocusRampWeeks;
  const base: PushPlan = {
    discipline, selected: ids.length, eligible: 0, moving: 0, skipped: ids.length, skippedReasons: [], current,
    projected: current, projectedRamping: current, rampCost: 0, rampWeeks, givenUp: 0,
  };
  if (plan.error !== null) return base;
  const r = plan.result;
  const counted: PushPlan = { ...base, eligible: r.moved + r.unchanged, moving: r.moved, skipped: r.skipped, skippedReasons: r.skippedByReason };
  if (r.moved === 0) return counted;
  const after = applyAction(game, { type: 'assignMany', employeeIds: [...ids], assignment }, ctx);
  if (after.error !== null) return counted;
  const before = staffRows(game);
  const afterRows = staffRows(after.state);
  const beforeSteady = staffRows(noRamp(game));
  const afterSteady = staffRows(noRamp(after.state));
  const ramped = sumDiscipline(afterRows, discipline) - sumDiscipline(before, discipline);
  const steady = sumDiscipline(afterSteady, discipline) - sumDiscipline(beforeSteady, discipline);
  let givenUp = 0;
  for (const d of DISCIPLINES) {
    if (d === discipline) continue;
    const delta = sumDiscipline(afterSteady, d) - sumDiscipline(beforeSteady, d);
    if (delta < 0) givenUp -= delta;
  }
  return {
    ...counted,
    projected: current + steady,
    projectedRamping: current + ramped,
    rampCost: Math.max(0, steady - ramped) * rampWeeks,
    givenUp,
  };
}

export type SalaryMode = 'raise' | 'reset';

export interface SalaryPlan {
  /** People who would be paid more (below market). */
  raises: { id: string; from: number; to: number }[];
  /** People who would be paid less (above market, for example poached staff); only filled in 'reset' mode. */
  cuts: { id: string; from: number; to: number }[];
  /** Selected people already at market, and (raise mode) people above market who are left alone. */
  atMarket: number;
  keptAbove: number;
  founders: number;
  /** $/week added to payroll by the raises, and saved by the cuts. */
  raiseCost: number;
  cutSaving: number;
}

/**
 * What "to market" would do to these people (M9). 'raise' only lifts people paid under market and never touches anyone
 * paid above it; 'reset' also cuts the ones above (poached staff paid well over market).
 */
export function planSalaryToMarket(rows: readonly Pick<StaffRow, 'id' | 'salary' | 'marketSalary' | 'isFounder'>[], mode: SalaryMode): SalaryPlan {
  const plan: SalaryPlan = { raises: [], cuts: [], atMarket: 0, keptAbove: 0, founders: 0, raiseCost: 0, cutSaving: 0 };
  for (const r of rows) {
    if (r.isFounder) {
      plan.founders++;
      continue;
    }
    const to = Math.round(r.marketSalary);
    const from = Math.round(r.salary);
    if (to <= 0 || to === from) plan.atMarket++;
    else if (to > from) {
      plan.raises.push({ id: r.id, from, to });
      plan.raiseCost += to - from;
    } else if (mode === 'reset') {
      plan.cuts.push({ id: r.id, from, to });
      plan.cutSaving += from - to;
    } else plan.keptAbove++;
  }
  return plan;
}
