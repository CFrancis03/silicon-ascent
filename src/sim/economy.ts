// Pure economy formulas shared by the staff system, finance cash flow, actions and selectors
// (docs/specs/economy.md). No state changes here; callers pass the balance slice they were given.
import * as mathModule from './math';
import * as modifiersModule from './modifiers';
import * as productsModule from './products';
import * as researchModule from './research';
import * as typesModule from './types';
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
  GameData,
  GameState,
  ModifierTable,
  NamePools,
  Role,
  Rng,
} from './types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { contentIndex, isLiveStage } = productsModule;
const { isStartable, nodeCost, techIndex, victoryMoonshotKnobs } = researchModule;
const { DISCIPLINES } = typesModule;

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

/**
 * The company's pay level (M30 E2, design-m30-b.md §2): `wageIndex` is company.wageIndex (it ramps toward
 * economy.wageIndex[era] over wageRampWeeks after an era change), `unitSize` people per staff seat.
 */
export interface PayLevel {
  wageIndex: number;
  unitSize: number;
}

/** Float tolerance for the end of the pay-level ramp (a fraction of one week's step). Not a tunable. */
const WAGE_RAMP_EPS = 1e-6;

/**
 * M30 E2: the pay level one week on. It moves toward wageIndex[era] by (wageIndex[era] − wageIndex[era − 1]) /
 * wageRampWeeks a week (linear over the ramp from the previous era's level), and snaps down at once if above it.
 */
export function rampWageIndex(current: number, era: number, B: EconomyBalance): number {
  const target = eraValue(B.wageIndex, era);
  if (!(current > 0) || current >= target || B.wageRampWeeks <= 0) return target;
  const prev = era > 1 ? eraValue(B.wageIndex, era - 1) : target;
  const stepSize = (target - prev) / B.wageRampWeeks;
  if (!(stepSize > 0)) return target;
  const next = current + stepSize;
  // Snap within float error, so the ramp ends exactly on the target (and the re-index factor returns to 1).
  return next >= target - stepSize * WAGE_RAMP_EPS ? target : next;
}

/** Market salary mkt(e), $/week (economy §3 step 2), with the difficulty salary multiplier. */
export function marketSalary(
  role: Role,
  skill: number,
  pay: Readonly<PayLevel>,
  B: EconomyBalance,
  mods: Mods,
  diff: Readonly<DifficultyMods>,
): number {
  return (
    B.roleBaseSalary[role] *
    pay.wageIndex *
    (skill / B.skillRef) ** B.salarySkillExp *
    pay.unitSize *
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

/** G(k) = k × min(1, c/k)^coordExp: the old total of k equal members (held-fixes.md A4). Exactly k inside the span. */
function seatTotal(capacity: number, k: number, B: EconomyBalance): number {
  return k <= 0 ? 0 : k * Math.min(1, capacity / k) ** B.coordExp;
}

/**
 * Weight of seat k (1-based) in a team of coordination capacity c: w_k = G(k) − G(k−1). 1 inside the span (exactly),
 * positive and falling past it. Members sorted by contribution take seats 1, 2, …, so Σ_{k≤n} w_k = G(n) (a uniform
 * team gives the old total) and removing anyone never raises the team's output.
 */
export function seatWeight(capacity: number, k: number, B: EconomyBalance): number {
  if (k <= capacity) return 1;
  return seatTotal(capacity, k, B) - seatTotal(capacity, k - 1, B);
}

/** Seat weights w_1..w_n of a team with coordination capacity c (held-fixes.md A4). */
export function seatWeights(capacity: number, n: number, B: EconomyBalance): number[] {
  const out: number[] = [];
  for (let k = 1; k <= n; k++) out.push(seatWeight(capacity, k, B));
  return out;
}

/**
 * A team member's coordinated contribution v (held-fixes.md A4): output × research efficiency on research,
 * output on a product (engineers' DP, designers' QP), output for the company functions (sales, marketing, support,
 * ops); 0 for managers, people on leave and engineers/designers benched on the company team (they route nothing).
 */
export function seatValue(role: Role, a: Assignment, out: number, B: EconomyBalance): number {
  if (out <= 0 || role === 'manager') return 0;
  if (a.kind === 'research') return out * researchEfficiency(role, a.discipline, B);
  if (a.kind === 'product') return role === 'engineer' || role === 'designer' ? out : 0;
  return COMPANY_ONLY_ROLES.includes(role) ? out : 0;
}

/**
 * Per-member seat weight for a whole roster (held-fixes.md A4): `values[i]` is member i's seatValue; each team's
 * members with v > 0 are ranked by v (descending; ties by roster order) and member i gets w_(rank). Members with
 * v = 0 get 0. Capacity = freeSpan + Σ active managers' span, as teamCoordination.
 */
export function rosterSeatWeights(staff: readonly Employee[], values: readonly number[], spanMod: number, B: EconomyBalance): number[] {
  const teams = new Map<string, { capacity: number; members: number[] }>();
  for (let i = 0; i < staff.length; i++) {
    const e = staff[i] as Employee;
    const key = teamKey(e.assignment);
    let t = teams.get(key);
    if (!t) teams.set(key, (t = { capacity: B.freeSpan, members: [] }));
    if (e.leaveWeeksLeft > 0) continue;
    if (e.role === 'manager') t.capacity += B.managerSpan * skillCurve(e.skill, B) + spanMod;
    else if ((values[i] ?? 0) > 0) t.members.push(i);
  }
  const out = new Array<number>(staff.length).fill(0);
  for (const t of teams.values()) {
    const m = t.members;
    m.sort((a, b) => (values[b] as number) - (values[a] as number) || a - b);
    for (let k = 0; k < m.length; k++) out[m[k] as number] = seatWeight(t.capacity, k + 1, B);
  }
  return out;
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

/** What a new researcher's default discipline is read from (held-fixes.md A3). */
export interface FocusContext {
  state: GameState;
  data: GameData;
  balance: DeepReadonly<Balance>;
  diff: Readonly<DifficultyMods>;
}

export interface ResearchFocus {
  discipline: Discipline;
  /** queue = most weeks of queued work; product = the kind of the top-revenue (or newest) product; default = defaultResearchFocus. */
  reason: 'queue' | 'product' | 'default';
  /** Weeks of queued work in that discipline at its current RP rate (reason 'queue'), else null. */
  weeks: number | null;
}

/**
 * Where a new researcher goes (held-fixes.md A3): the discipline with the most weeks of queued work that can start
 * now (M29 E6: isStartable), work_d = max(0, Σ startable queued (cost − progress) − bank_d),
 * weeks_d = work_d / max(1, rpRate_d) (ties: DISCIPLINES order). With no queued work, kindResearchFocus of the top-revenue live product's kind (else the newest product in
 * development); else defaultResearchFocus. Pure; no RNG.
 */
export function researchFocus(fc: FocusContext): ResearchFocus {
  const { state, data, balance } = fc;
  const B = balance.economy;
  const r = state.research;
  const work: Record<Discipline, number> = { hardware: 0, software: 0, networking: 0, data: 0, design: 0 };
  if (r.queue.length > 0) {
    const index = techIndex(data);
    const knobs = victoryMoonshotKnobs(state, balance);
    for (const id of r.queue) {
      const node = index.byId.get(id);
      // M29 E6: only work that can start now counts (not era-, prerequisite- or doctrine-locked, not cooling down).
      if (!node || !isStartable(node, r, state.world.era, state.tick, balance.research)) continue;
      const cost = nodeCost(node, r, state.world.era, balance.research, fc.diff, knobs);
      work[node.discipline] += Math.max(0, cost - (r.progress[id] ?? 0));
    }
  }
  let best: Discipline | null = null;
  let bestWeeks = 0;
  for (const d of DISCIPLINES) {
    const w = Math.max(0, work[d] - r.banks[d]);
    if (w <= 0) continue;
    const weeks = w / Math.max(1, state.company.rpRate[d]);
    if (best === null || weeks > bestWeeks) {
      best = d;
      bestWeeks = weeks;
    }
  }
  if (best !== null) return { discipline: best, reason: 'queue', weeks: bestWeeks };
  const cats = contentIndex(data).categories;
  let top: { kind: keyof typeof B.kindResearchFocus; revenue: number } | null = null;
  let newest: { kind: keyof typeof B.kindResearchFocus; created: number } | null = null;
  for (const p of state.products) {
    const cat = cats.get(p.categoryId);
    if (!cat) continue;
    if (isLiveStage(p.stage)) {
      const revenue = p.last.revenue + p.last.feeRevenue;
      if (top === null || revenue > top.revenue) top = { kind: cat.kind, revenue };
    } else if (p.stage === 'development' && (newest === null || p.createdTick >= newest.created)) {
      newest = { kind: cat.kind, created: p.createdTick };
    }
  }
  const kind = top?.kind ?? newest?.kind;
  if (kind !== undefined) return { discipline: B.kindResearchFocus[kind], reason: 'product', weeks: null };
  return { discipline: B.defaultResearchFocus, reason: 'default', weeks: null };
}

/**
 * Where a new hire works unless told otherwise. Researchers and engineers without a specialty go to
 * `researchFocus(focus)` when a focus context is given (the hire action, auto-rehire), else to defaultResearchFocus;
 * engineers with a specialty research it; designers research Design; everyone else works for the company.
 */
export function defaultAssignment(role: Role, specialty: Discipline | null, B: EconomyBalance, focus?: FocusContext): Assignment {
  switch (role) {
    case 'researcher':
      return { kind: 'research', discipline: focus ? researchFocus(focus).discipline : B.defaultResearchFocus };
    case 'engineer':
      return { kind: 'research', discipline: specialty ?? (focus ? researchFocus(focus).discipline : B.defaultResearchFocus) };
    case 'designer':
      return { kind: 'research', discipline: 'design' };
    default:
      return { kind: 'company' };
  }
}

/**
 * Held-fixes.md A5: the vacancies after `leaver` quits (a staff-step quit or an event `loseStaff`): with auto-rehire
 * on, their role, assignment and salary join the end of the list; otherwise unchanged. Firings and layoffs never call it.
 */
export function vacanciesAfterQuit(
  company: Pick<DeepReadonly<CompanyState>, 'policies' | 'vacancies'>,
  leaver: Pick<Employee, 'role' | 'assignment' | 'salary'>,
  tick: number,
): CompanyState['vacancies'] {
  const v = company.vacancies as CompanyState['vacancies'];
  if (!company.policies.rehire) return v;
  return v.concat({ role: leaver.role, assignment: leaver.assignment, salary: leaver.salary, tick });
}

export function officeTierInfo(B: EconomyBalance, tier: number): EconomyBalance['officeTiers'][number] | null {
  return B.officeTiers[tier] ?? null;
}

/** Scaled cost of moving into office `tier`: moveCost × the company's wageIndex × unitSize. */
export function officeMoveCost(B: EconomyBalance, tier: number, pay: Readonly<PayLevel>): number {
  const info = officeTierInfo(B, tier);
  return info ? info.moveCost * pay.wageIndex * pay.unitSize : 0;
}

/**
 * A1 handoff (held-fixes.md, M29 D1): the rented units that replace bundled compute when the first rent/own feature
 * arrives. They cost what the bundle cost (bundled × computeBundledMult at rent, no markup), capped at last week's
 * desired demand and never below computeHandoffMinFrac × demand:
 *   rented = ceil(min(max(demand, bundled), max(bundled × computeBundledMult, demand × computeHandoffMinFrac)))
 * So the weekly bill never rises at the handoff beyond the small floor (M28's ceil(max(demand, bundled)) rented every
 * desired user, doubling the bill of a support-starved company at fill 0.21). Every product served before the handoff
 * keeps its compute (the cover is ≥ 1.5 × what was served); a fill ≥ 1 / computeBundledMult company gets its full
 * demand, as before. The player then rents more by choice.
 */
export function computeHandoffRented(compute: Readonly<ComputeState>, B: Pick<EconomyBalance, 'computeBundledMult' | 'computeHandoffMinFrac'>): number {
  const cap = Math.max(compute.demand, compute.bundled);
  const cover = Math.max(compute.bundled * B.computeBundledMult, compute.demand * B.computeHandoffMinFrac);
  return Math.ceil(Math.min(cap, cover));
}

/** What the compute handoff would do now (M29 D1, for a tech card or queue preview); null unless compute is bundled. */
export interface ComputeHandoffQuote {
  /** Units rented on the handoff week (computeHandoffRented). */
  rented: number;
  /** Their weekly bill at today's rent ($/week). */
  weeklyCost: number;
  /** Last week's bundled bill ($/week), for comparison. */
  bundledCost: number;
  /** Desired demand last week (CU): renting more is the player's choice after the handoff. */
  demand: number;
}

export function computeHandoffQuote(
  state: Pick<GameState, 'company' | 'world' | 'research'>,
  B: Pick<EconomyBalance, 'computeBundledMult' | 'computeHandoffMinFrac' | 'computeRentPrice'>,
): ComputeHandoffQuote | null {
  const c = state.company.compute;
  if (c.bundled <= 0 && c.demand <= 0) return null;
  const f = state.research.unlocked.features;
  if (f.includes('rentCompute') || f.includes('ownCompute')) return null;
  const price = eraValue(B.computeRentPrice, state.world.era) * modOf(state.research.modifiers, 'computeCost');
  const rented = computeHandoffRented(c, B);
  return { rented, weeklyCost: rented * price, bundledCost: c.bundled * price * B.computeBundledMult, demand: c.demand };
}

/** shortfall / max(1, demand): 0 when compute covers demand. */
export function computeShortfallFrac(compute: Readonly<ComputeState>): number {
  return compute.shortfall / Math.max(1, compute.demand);
}

/** Weekly burn (economy §3 "Burn"); COGS and marketing are booked separately by the cash-flow step. */
export function computeBurn(
  company: Pick<DeepReadonly<CompanyState>, 'staff' | 'officeTier' | 'compute' | 'unitSize' | 'wageIndex' | 'contractRetainerLastWeek'>,
  era: number,
  B: EconomyBalance,
  mods: Mods,
): Burn {
  let salaries = 0;
  for (const e of company.staff) salaries += e.salary;
  // M30 E2: rent and overhead follow the company's pay level (it ramps in after an era change).
  const wage = company.wageIndex;
  const office = officeTierInfo(B, company.officeTier);
  const rent = (office ? office.rent : 0) * wage * company.unitSize * modOf(mods, 'rentCost');
  const rentPrice = eraValue(B.computeRentPrice, era);
  const compute =
    company.compute.rented * rentPrice * modOf(mods, 'computeCost') +
    company.compute.owned * eraValue(B.computeUpkeep, era) +
    company.compute.bundled * rentPrice * B.computeBundledMult * modOf(mods, 'computeCost');
  const other = B.otherOpexPerHead * wage * company.unitSize * company.staff.length;
  // The contract retainer is set by the market step (step 5) after this runs; until then it is last week's.
  const contracts = company.contractRetainerLastWeek;
  return { salaries, rent, compute, other, contracts, total: salaries + rent + compute + other + contracts };
}

/** Weekly net cash flow before interest: revenue − COGS − marketing − burn − contract research. */
export function weeklyNet(company: DeepReadonly<CompanyState>): number {
  return company.revenueLastWeek - company.cogsLastWeek - company.marketingLastWeek - company.burn.total - company.contractResearch.spend;
}

/**
 * M30 D15: p0, $ per contract RP at the first dollar: premium × roleBaseSalary.researcher × wageIndex × salary
 * multipliers / eraProd[era] (a skill-50 researcher's salary per RP of output; unit size cancels).
 */
export function contractPricePerRp(wageIndex: number, era: number, premium: number, B: EconomyBalance, mods: Mods, diff: Readonly<DifficultyMods>): number {
  return (premium * B.roleBaseSalary.researcher * wageIndex * modOf(mods, 'salaryCost') * diff.salaryMult) / eraValue(B.eraProd, era);
}

/**
 * M35 (m35-leftovers.md part A): the size price, $ per contract RP at the first dollar for a company with
 * `annualRevenue` and `inHouseRp` RP/week: halfCeilingShare × annualRevenue / (weeksPerYear × maxMult × R × ln 2), so
 * spending halfCeilingShare of annual revenue a year buys half of the ceiling maxMult × R. 0 without revenue or research.
 */
export function contractSizePricePerRp(annualRevenue: number, inHouseRp: number, maxMult: number, halfCeilingShare: number, weeksPerYear: number): number {
  const cap = maxMult * inHouseRp;
  if (!(annualRevenue > 0) || !(cap > 0) || !(weeksPerYear > 0)) return 0;
  return (halfCeilingShare * annualRevenue) / (weeksPerYear * cap * Math.LN2);
}

/**
 * M30 D15: RP bought by `spend` $/week with `inHouseRp` RP/week of your own research at p0 `pricePerRp`, at most
 * `maxMult` × the in-house RP: maxMult × R × (1 − exp(−S / (maxMult × R × p0))).
 */
export function contractResearchRp(spend: number, inHouseRp: number, pricePerRp: number, maxMult: number): number {
  const cap = maxMult * inHouseRp;
  if (!(spend > 0) || !(cap > 0) || !(pricePerRp > 0)) return 0;
  return cap * -Math.expm1(-spend / (cap * pricePerRp));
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
  /** The company's pay level (company.wageIndex, M30 E2). */
  wageIndex: number;
  /** Mean of the three reputation tracks (0..100). */
  repAvg: number;
  mods: Mods;
  diff: Readonly<DifficultyMods>;
  /** First id number to use (state.nextId). */
  nextId: number;
  names: DeepReadonly<NamePools>;
  /**
   * Playtest M38 #1 (opening pool only): at least this many engineers of skill ≤ `engineerMaxSkill` (default none).
   * See `economy.openingPool`.
   */
  minEngineers?: number;
  engineerMaxSkill?: number;
  /** Names already in use (staff, the candidates still in the pool): new candidates avoid them (playtest M38). */
  takenNames?: Iterable<string>;
  /**
   * M39 F1 recruiting-drive candidates (economy.drive[kind]): roles from `roles` (null = any) by the era's weights, no
   * fulfillment minimum, skill mean + skillAdd, ask × askMult, and rampAdd extra ramp weeks when hired.
   */
  drive?: { roles: readonly Role[] | null; skillAdd: number; askMult: number; rampAdd: number };
}

/**
 * Generates `count` candidates (economy §3 step 18). Returns them and the next free id. Roles are drawn by
 * the era's `roleWeights`, except that every pool holds at least `minFulfillmentCandidates` fulfillment
 * candidates (ops/sales/support, weighted the same way): once the remaining slots are only just enough to
 * reach that minimum, they are drawn from the fulfillment roles alone. Capacity gates revenue (market.md
 * §5.6b), so a company must always be able to hire for it. The opening pool also asks for `minEngineers` engineers
 * (playtest M38 #1): the first ones drawn have their skill capped at `engineerMaxSkill`, and when too few are drawn
 * the last free slots (before the fulfillment minimum's) become engineers.
 */
export function generateCandidates(
  count: number,
  input: CandidateGenInput,
  B: EconomyBalance,
  rng: Rng,
): { candidates: Candidate[]; nextId: number } {
  const weights = eraValue(B.roleWeights, input.era);
  const drive = input.drive ?? null;
  const roles = drive?.roles ? drive.roles.slice() : (Object.keys(weights) as Role[]);
  const minFulfillment = drive ? 0 : Math.min(count, B.minFulfillmentCandidates);
  const mean =
    eraValue(B.candSkillMean, input.era) +
    (B.candRepSkill * input.repAvg) / B.scaleMax +
    modOf(input.mods, 'candidateSkill') +
    (drive?.skillAdd ?? 0);
  const askMult = drive?.askMult ?? 1;
  const candidates: Candidate[] = [];
  let nextId = input.nextId;
  let fulfillment = 0;
  // Playtest M38 #1: guaranteed engineers come before the fulfillment minimum when both are short of slots.
  const minEngineers = Math.min(count, Math.max(0, input.minEngineers ?? 0));
  const engineerMaxSkill = input.engineerMaxSkill ?? B.candSkillMax;
  let engineers = 0;
  const taken = new Set(input.takenNames ?? []);
  for (let i = 0; i < count; i++) {
    const left = count - i;
    const needEngineers = minEngineers - engineers;
    const needFulfillment = Math.max(0, minFulfillment - fulfillment);
    const role =
      needEngineers > 0 && left <= needEngineers + needFulfillment
        ? 'engineer'
        : rng.weighted(left <= needFulfillment ? FULFILLMENT_ROLES : roles, (r) => weights[r]);
    if (FULFILLMENT_ROLES.includes(role)) fulfillment += 1;
    let skill = clamp(rng.normal(mean, B.candSkillSd), B.candSkillMin, B.candSkillMax);
    if (role === 'engineer' && engineers < minEngineers) {
      skill = Math.min(skill, engineerMaxSkill);
      engineers += 1;
    }
    const specialty = role === 'engineer' ? rng.pick(ENGINEER_SPECIALTIES) : null;
    const mkt = marketSalary(role, skill, input, B, input.mods, input.diff);
    // Unrounded: asks are re-indexed every tick during a unitSize ramp; the UI rounds for display.
    const askSalary = askMult * Math.max(mkt * B.askMinFrac, mkt * (1 + rng.normal(0, B.askNoise)));
    const id = `cand-${nextId}`;
    nextId += 1;
    const cand: Candidate = {
      id,
      name: uniqueCandidateName(input.names, role, id, rng, taken, B.nameRedraws),
      role,
      skill,
      specialty,
      askSalary,
      expiresTick: input.tick + B.candidateLifeWeeks,
    };
    if (drive && drive.rampAdd > 0) cand.rampAdd = drive.rampAdd;
    candidates.push(cand);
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

/**
 * A name not in `taken` (playtest M38: a pool showed two "Dana Kowalski"): up to `redraws` more draws, then the last
 * draw with a number ("Dana Kowalski 2", the first free one). Adds the name to `taken`. Deterministic for the rng state.
 */
export function uniqueCandidateName(names: DeepReadonly<NamePools>, role: Role, id: string, rng: Rng, taken: Set<string>, redraws: number): string {
  let name = candidateName(names, role, id, rng);
  for (let i = 0; i < redraws && taken.has(name); i++) name = candidateName(names, role, id, rng);
  if (taken.has(name)) {
    let k = 2;
    while (taken.has(`${name} ${String(k)}`)) k += 1;
    name = `${name} ${String(k)}`;
  }
  taken.add(name);
  return name;
}

/** "First Last" from the content name pools; a role + number label if the pools are empty (also used for poached hires). */
export function candidateName(names: DeepReadonly<NamePools>, role: Role, id: string, rng: Rng): string {
  if (names.first.length === 0 || names.last.length === 0) return `${ROLE_LABELS[role]} ${id.slice(id.indexOf('-') + 1)}`;
  return `${rng.pick(names.first)} ${rng.pick(names.last)}`;
}
