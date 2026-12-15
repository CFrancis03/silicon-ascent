// Pure economy formulas shared by the staff system, finance cash flow, actions and selectors
// (docs/specs/economy.md). No state changes here; callers pass the balance slice they were given.
import * as mathModule from './math';
import * as modifiersModule from './modifiers';
import type {
  Assignment,
  Balance,
  Burn,
  Candidate,
  CompanyState,
  ComputeState,
  DeepReadonly,
  DifficultyMods,
  Discipline,
  Employee,
  ModifierTable,
  NamePools,
  Role,
  Rng,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { modOf } = modifiersModule;

export type EconomyBalance = DeepReadonly<Balance['economy']>;
type Mods = Readonly<Partial<ModifierTable>>;

/** Engineers are specialists in one of these disciplines (economy §2). */
export const ENGINEER_SPECIALTIES: readonly Discipline[] = ['hardware', 'software', 'networking'];
/** Roles that only ever work on the `company` team. */
const COMPANY_ONLY_ROLES: readonly Role[] = ['sales', 'marketing', 'support', 'ops'];
/** Roles that staff a fulfillment channel (market.md §5.6b: ops, sales, support). */
export const FULFILLMENT_ROLES: readonly Role[] = ['ops', 'sales', 'support'];

/** Index into a per-era array: era 1 → 0, clamped to the array. */
export function eraIndex(era: number, length: number): number {
  return clamp(Math.floor(era) - 1, 0, length - 1);
}

/** Value of a per-era array for `era` (clamped to its ends). */
export function eraValue<T>(values: readonly T[], era: number): T {
  return values[eraIndex(era, values.length)] as T;
}

/** skillCurve(s) = (s / skillRef)^skillExp — output relative to a skill-50 worker. */
export function skillCurve(skill: number, B: EconomyBalance): number {
  return (skill / B.skillRef) ** B.skillExp;
}

/** Market salary mkt(e), $/week (economy §3 step 2), with the difficulty salary multiplier. */
export function marketSalary(
  role: Role,
  skill: number,
  era: number,
  unitSize: number,
  B: EconomyBalance,
  mods: Mods,
  diff: Readonly<DifficultyMods>,
): number {
  return (
    B.roleBaseSalary[role] *
    eraValue(B.wageIndex, era) *
    (skill / B.skillRef) ** B.salarySkillExp *
    unitSize *
    modOf(mods, 'salaryCost') *
    diff.salaryMult
  );
}

/** Morale pay term: clamp(payWeight × (salary/mkt − 1), payMin, payMax). */
export function payTerm(salary: number, mkt: number, B: EconomyBalance): number {
  if (mkt <= 0) return B.payMax;
  return clamp(B.payWeight * (salary / mkt - 1), B.payMin, B.payMax);
}

/** Morale → output multiplier, capped at moraleOutCap. */
export function moraleMult(morale: number, B: EconomyBalance): number {
  return Math.min(B.moraleOutCap, B.moraleOutMin + ((1 - B.moraleOutMin) * morale) / B.moraleOutFull);
}

/** Burnout → output multiplier: 1 below the high threshold, then falls linearly. */
export function burnoutMult(burnout: number, B: EconomyBalance): number {
  return burnout < B.burnoutHighThreshold ? 1 : 1 - (burnout - B.burnoutHighThreshold) / B.scaleMax;
}

/** coordMult = min(1, capacity / n)^coordExp (1 for an empty team). */
export function coordMultOf(capacity: number, n: number, B: EconomyBalance): number {
  if (n <= 0) return 1;
  return Math.min(1, capacity / n) ** B.coordExp;
}

/** Output of a skill-50 worker this week (economy §3 step 8): unitSize × eraProd, × moveOutputMult while moving. */
export function baseOutput(unitSize: number, era: number, moving: boolean, B: EconomyBalance): number {
  return unitSize * eraValue(B.eraProd, era) * (moving ? B.moveOutputMult : 1);
}

type OutputInputs = Pick<Employee, 'role' | 'skill' | 'morale' | 'burnout' | 'crunch' | 'rampWeeksLeft' | 'leaveWeeksLeft'>;

/**
 * One employee's weekly output (economy §3 step 8): skillCurve × moraleMult × burnoutMult × crunch × ramp ×
 * baseOut; 0 on leave and for managers. `crunchMult` = crunchOutput × M('crunchOutput'). The staff system
 * inlines this same product in its hot loop (one log + exps per employee); `staffRows` uses this helper.
 */
export function employeeOutput(e: OutputInputs, baseOut: number, crunchMult: number, B: EconomyBalance): number {
  if (e.leaveWeeksLeft > 0 || e.role === 'manager') return 0;
  return (
    skillCurve(e.skill, B) *
    moraleMult(e.morale, B) *
    burnoutMult(e.burnout, B) *
    (e.crunch ? crunchMult : 1) *
    (e.rampWeeksLeft > 0 ? B.rampMult : 1) *
    baseOut
  );
}

/** Share of a research-team member's output that becomes RP: researchers 1, engineers engineerResearchEff, designers 1 on Design only. */
export function researchEfficiency(role: Role, discipline: Discipline, B: EconomyBalance): number {
  return role === 'researcher' ? 1 : role === 'engineer' ? B.engineerResearchEff : discipline === 'design' ? 1 : 0;
}

/**
 * Passive RP of a product-team member (economy §3 step 10): engineers feed their specialty, designers feed
 * Design; null for everyone else. `rate` × output, before coordination and RP multipliers.
 */
export function passiveRp(
  role: Role,
  specialty: Discipline | null,
  B: EconomyBalance,
): { discipline: Discipline; rate: number } | null {
  if (role === 'engineer') return specialty === null ? null : { discipline: specialty, rate: B.engineerPassiveRp };
  if (role === 'designer') return { discipline: 'design', rate: B.designerPassiveRp };
  return null;
}

/**
 * Coordination multiplier of every team, by teamKey (economy §3 step 9a): capacity = freeSpan + Σ managers'
 * managerSpan × skillCurve + M('managerSpan'); n = active non-managers. People on leave count for neither.
 */
export function teamCoordination(staff: readonly Employee[], spanMod: number, B: EconomyBalance): Map<string, number> {
  const teams = new Map<string, { n: number; capacity: number }>();
  for (const e of staff) {
    const key = teamKey(e.assignment);
    let t = teams.get(key);
    if (!t) teams.set(key, (t = { n: 0, capacity: B.freeSpan }));
    if (e.leaveWeeksLeft > 0) continue;
    if (e.role === 'manager') t.capacity += B.managerSpan * skillCurve(e.skill, B) + spanMod;
    else t.n += 1;
  }
  const out = new Map<string, number>();
  for (const [key, t] of teams) out.set(key, coordMultOf(t.capacity, t.n, B));
  return out;
}

export interface QuitTerms {
  /** Chance from low morale (quadratic below quitMoraleThreshold, damped by loyalty, × modifiers). */
  morale: number;
  /** Extra flat chance while burnout is above burnoutQuitThreshold. */
  burnout: number;
  total: number;
}

/**
 * Weekly quit probability (economy §3 step 6):
 * quitBase × max(0, (thr − morale)/thr)^exp × (1 − loyalty/loyaltyQuitDiv) × quitMult (+ burnoutQuit).
 * `quitMult` = M('quitChance') × difficulty quitChanceMult.
 */
export function quitTerms(morale: number, loyalty: number, burnout: number, quitMult: number, B: EconomyBalance): QuitTerms {
  const unhappy = (B.quitMoraleThreshold - morale) / B.quitMoraleThreshold;
  const fromMorale =
    unhappy > 0 ? B.quitBase * unhappy ** B.quitMoraleExp * (1 - loyalty / B.loyaltyQuitDiv) * quitMult : 0;
  const fromBurnout = burnout > B.burnoutQuitThreshold ? B.burnoutQuit : 0;
  return { morale: fromMorale, burnout: fromBurnout, total: fromMorale + fromBurnout };
}

const NO_QUIT: Readonly<QuitTerms> = { morale: 0, burnout: 0, total: 0 };

/** An employee's weekly quit terms; the founder and people on leave never quit (zero terms). */
export function employeeQuitTerms(
  e: Pick<Employee, 'isFounder' | 'leaveWeeksLeft' | 'morale' | 'loyalty' | 'burnout'>,
  quitMult: number,
  B: EconomyBalance,
): Readonly<QuitTerms> {
  if (e.isFounder || e.leaveWeeksLeft > 0) return NO_QUIT;
  return quitTerms(e.morale, e.loyalty, e.burnout, quitMult, B);
}

/** Team key: `product:<id>`, `research:<discipline>` or `company`. */
export function teamKey(a: Assignment): string {
  switch (a.kind) {
    case 'product':
      return `product:${a.productId}`;
    case 'research':
      return `research:${a.discipline}`;
    case 'company':
      return 'company';
  }
}

export function sameAssignment(a: Assignment, b: Assignment): boolean {
  return teamKey(a) === teamKey(b);
}

/** Why `role` may not take `assignment` (economy §2 role table), or null if allowed. */
export function assignmentError(role: Role, assignment: Assignment): string | null {
  if (COMPANY_ONLY_ROLES.includes(role)) {
    return assignment.kind === 'company' ? null : `A ${role} can only work for the company as a whole.`;
  }
  switch (role) {
    case 'researcher':
      return assignment.kind === 'research' ? null : 'Researchers can only be assigned to research.';
    case 'designer':
      if (assignment.kind === 'research' && assignment.discipline !== 'design') {
        return 'Designers can only research Design.';
      }
      return null;
    default:
      return null; // engineer, manager: product | research | company
  }
}

/**
 * `e` moved to `assignment` (role rules already checked). Same team: unchanged. A refocus onto a product or
 * research team restarts the ramp (at least refocusRampWeeks); moving to the company team keeps it.
 */
export function reassigned(e: Employee, assignment: Assignment, B: EconomyBalance): Employee {
  if (sameAssignment(e.assignment, assignment)) return e;
  const refocus = assignment.kind !== 'company';
  return {
    ...e,
    assignment,
    rampWeeksLeft: refocus ? Math.max(e.rampWeeksLeft, B.refocusRampWeeks) : e.rampWeeksLeft,
  };
}

/** Where a new hire works unless told otherwise. */
export function defaultAssignment(role: Role, specialty: Discipline | null, B: EconomyBalance): Assignment {
  switch (role) {
    case 'researcher':
      return { kind: 'research', discipline: B.defaultResearchFocus };
    case 'engineer':
      return { kind: 'research', discipline: specialty ?? B.defaultResearchFocus };
    case 'designer':
      return { kind: 'research', discipline: 'design' };
    default:
      return { kind: 'company' };
  }
}

export function officeTierInfo(B: EconomyBalance, tier: number): EconomyBalance['officeTiers'][number] | null {
  return B.officeTiers[tier] ?? null;
}

/** Scaled cost of moving into office `tier`: moveCost × wageIndex × unitSize. */
export function officeMoveCost(B: EconomyBalance, tier: number, era: number, unitSize: number): number {
  const info = officeTierInfo(B, tier);
  return info ? info.moveCost * eraValue(B.wageIndex, era) * unitSize : 0;
}

/** shortfall / max(1, demand): 0 when compute covers demand. */
export function computeShortfallFrac(compute: Readonly<ComputeState>): number {
  return compute.shortfall / Math.max(1, compute.demand);
}

/** Weekly burn (economy §3 "Burn"); COGS and marketing are booked separately by the cash-flow step. */
export function computeBurn(
  company: Pick<DeepReadonly<CompanyState>, 'staff' | 'officeTier' | 'compute' | 'unitSize' | 'contractRetainerLastWeek'>,
  era: number,
  B: EconomyBalance,
  mods: Mods,
): Burn {
  let salaries = 0;
  for (const e of company.staff) salaries += e.salary;
  const wage = eraValue(B.wageIndex, era);
  const office = officeTierInfo(B, company.officeTier);
  const rent = (office ? office.rent : 0) * wage * company.unitSize * modOf(mods, 'rentCost');
  const compute =
    company.compute.rented * eraValue(B.computeRentPrice, era) * modOf(mods, 'computeCost') +
    company.compute.owned * eraValue(B.computeUpkeep, era);
  const other = B.otherOpexPerHead * wage * company.unitSize * company.staff.length;
  // The contract retainer is set by the market step (step 5) after this runs; until then it is last week's.
  const contracts = company.contractRetainerLastWeek;
  return { salaries, rent, compute, other, contracts, total: salaries + rent + compute + other + contracts };
}

/** Weekly net cash flow before interest: revenue − COGS − marketing − burn. */
export function weeklyNet(company: DeepReadonly<CompanyState>): number {
  return company.revenueLastWeek - company.cogsLastWeek - company.marketingLastWeek - company.burn.total;
}

/** Runway in weeks at last week's net outflow, or null when the company is not losing money. */
export function runwayWeeks(company: DeepReadonly<CompanyState>): number | null {
  const net = weeklyNet(company);
  if (net >= 0) return null;
  return Math.max(0, company.cash) / Math.max(1, -net);
}

/** Hiring fee for an offer: hireFeeWeeks × salary × M('hiringCost'). */
export function hireFee(salary: number, B: EconomyBalance, mods: Mods): number {
  return B.hireFeeWeeks * salary * modOf(mods, 'hiringCost');
}

/** The ask as quoted to the player: whole dollars (asks are stored unrounded). */
export function quotedAsk(ask: number): number {
  return Math.round(ask);
}

/** Probability a candidate accepts `salary` (1 at/above the quoted ask, 0 below minOfferFrac × ask). */
export function offerAcceptChance(salary: number, ask: number, B: EconomyBalance): number {
  const quoted = quotedAsk(ask);
  if (quoted <= 0 || salary >= quoted) return 1;
  const ratio = salary / quoted;
  if (ratio < B.minOfferFrac) return 0;
  return (ratio - B.minOfferFrac) / (1 - B.minOfferFrac);
}

export interface CandidateGenInput {
  era: number;
  tick: number;
  unitSize: number;
  /** Mean of the three reputation tracks (0..100). */
  repAvg: number;
  mods: Mods;
  diff: Readonly<DifficultyMods>;
  /** First id number to use (state.nextId). */
  nextId: number;
  names: DeepReadonly<NamePools>;
}

/**
 * Generates `count` candidates (economy §3 step 18). Returns them and the next free id. Roles are drawn by
 * the era's `roleWeights`, except that every pool holds at least `minFulfillmentCandidates` fulfillment
 * candidates (ops/sales/support, weighted the same way): once the remaining slots are only just enough to
 * reach that minimum, they are drawn from the fulfillment roles alone. Capacity gates revenue (market.md
 * §5.6b), so a company must always be able to hire for it.
 */
export function generateCandidates(
  count: number,
  input: CandidateGenInput,
  B: EconomyBalance,
  rng: Rng,
): { candidates: Candidate[]; nextId: number } {
  const weights = eraValue(B.roleWeights, input.era);
  const roles = Object.keys(weights) as Role[];
  const minFulfillment = Math.min(count, B.minFulfillmentCandidates);
  const mean =
    eraValue(B.candSkillMean, input.era) +
    (B.candRepSkill * input.repAvg) / B.scaleMax +
    modOf(input.mods, 'candidateSkill');
  const candidates: Candidate[] = [];
  let nextId = input.nextId;
  let fulfillment = 0;
  for (let i = 0; i < count; i++) {
    const forced = count - i <= minFulfillment - fulfillment;
    const role = rng.weighted(forced ? FULFILLMENT_ROLES : roles, (r) => weights[r]);
    if (FULFILLMENT_ROLES.includes(role)) fulfillment += 1;
    const skill = clamp(rng.normal(mean, B.candSkillSd), B.candSkillMin, B.candSkillMax);
    const specialty = role === 'engineer' ? rng.pick(ENGINEER_SPECIALTIES) : null;
    const mkt = marketSalary(role, skill, input.era, input.unitSize, B, input.mods, input.diff);
    // Unrounded: asks are re-indexed every tick during a unitSize ramp; the UI rounds for display.
    const askSalary = Math.max(mkt * B.askMinFrac, mkt * (1 + rng.normal(0, B.askNoise)));
    const id = `cand-${nextId}`;
    nextId += 1;
    candidates.push({
      id,
      name: candidateName(input.names, role, id, rng),
      role,
      skill,
      specialty,
      askSalary,
      expiresTick: input.tick + B.candidateLifeWeeks,
    });
  }
  return { candidates, nextId };
}

const ROLE_LABELS: Readonly<Record<Role, string>> = {
  engineer: 'Engineer',
  researcher: 'Researcher',
  designer: 'Designer',
  sales: 'Sales rep',
  marketing: 'Marketer',
  support: 'Support rep',
  manager: 'Manager',
  ops: 'Ops lead',
};

/** "First Last" from the content name pools; a role + number label if the pools are empty (also used for poached hires). */
export function candidateName(names: DeepReadonly<NamePools>, role: Role, id: string, rng: Rng): string {
  if (names.first.length === 0 || names.last.length === 0) return `${ROLE_LABELS[role]} ${id.slice(id.indexOf('-') + 1)}`;
  return `${rng.pick(names.first)} ${rng.pick(names.last)}`;
}
