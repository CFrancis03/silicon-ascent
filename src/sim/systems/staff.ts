// Pipeline step 2 — staff: unit size, salaries, burnout, morale, loyalty, quits, skill growth, output,
// teams & coordination, RP / DP / QP, company functions, tech-debt ratio, compute, data, reputation
// drift, counters and the candidate pool (docs/specs/economy.md §3). One O(staff) pass.
import * as economyModule from '../economy';
import * as economyActionsModule from '../economyActions';
import * as figuresModule from '../figures';
import * as mathModule from '../math';
import * as modifiersModule from '../modifiers';
import * as typesModule from '../types';
import type { EconomyBalance } from '../economy';
import type {
  Candidate,
  CompanyFunctions,
  CompanyState,
  ComputeState,
  Discipline,
  Employee,
  FeatureFlag,
  GameState,
  LogEntry,
  ModifierKey,
  Reputation,
  Role,
  RpSource,
  System,
  TickContext,
  Vacancy,
} from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const {
  baseOutput,
  computeBurn,
  computeShortfallFrac,
  coordMultOf,
  eraValue,
  generateCandidates,
  quitTerms,
  contractPricePerRp,
  contractResearchRp,
  contractSizePricePerRp,
  rampWageIndex,
  researchEfficiency,
  seatWeight,
  skillCurve,
} = economyModule;
const { computeHandoffRented, defaultAssignment, hireFee, marketSalary, quotedAsk, vacanciesAfterQuit } = economyModule;
const { hireAssignmentError, hireCandidate } = economyActionsModule;
const { clamp } = mathModule;
const { fmtMoney } = figuresModule;
const { modOf } = modifiersModule;
const { DISCIPLINES, ROLES } = typesModule;

interface Team {
  /** Active (not on leave) non-managers. */
  n: number;
  /** Coordination capacity: freeSpan + Σ manager span. */
  capacity: number;
  coord: number;
  /** Indexes (into this tick's kept staff) of members with a positive seat value (held-fixes.md A4). */
  seats: number[];
}

const RP_KEYS: Readonly<Record<Discipline, ModifierKey>> = {
  hardware: 'rp.hardware',
  software: 'rp.software',
  networking: 'rp.networking',
  data: 'rp.data',
  design: 'rp.design',
};

function disciplineRecord(value: number): Record<Discipline, number> {
  return { hardware: value, software: value, networking: value, data: value, design: value };
}

// Hot-loop lookups use small integer indexes instead of variable string keys (avoids megamorphic
// keyed property access, the dominant per-employee cost at a few hundred staff).
function disciplineIndex(d: Discipline): number {
  switch (d) {
    case 'hardware':
      return 0;
    case 'software':
      return 1;
    case 'networking':
      return 2;
    case 'data':
      return 3;
    case 'design':
      return 4;
  }
}

function roleIndex(r: Role): number {
  switch (r) {
    case 'engineer':
      return 0;
    case 'researcher':
      return 1;
    case 'designer':
      return 2;
    case 'sales':
      return 3;
    case 'marketing':
      return 4;
    case 'support':
      return 5;
    case 'manager':
      return 6;
    case 'ops':
      return 7;
  }
}

export const staffSystem: System = (state, ctx) => {
  const B = ctx.balance.economy;
  const co = state.company;
  const era = state.world.era;
  const tick = state.tick;
  const mods = state.research.modifiers;
  const max = B.scaleMax;
  const logs: LogEntry[] = [];

  // 1. Unit size and pay level, and re-indexing of nominal salaries to wageIndex × unitSize.
  // Snaps to the target once within unitSizeSnap, so the salary re-index factor returns to exactly 1.
  const unitTarget = eraValue(B.unitSizeByEra, era);
  const lerped = co.unitSize + (unitTarget - co.unitSize) * B.unitSizeLerp;
  const unitSize = Math.abs(unitTarget - lerped) < B.unitSizeSnap ? unitTarget : lerped;
  // M30 E2: the pay level ramps in over wageRampWeeks after an era change (it was a step).
  const wageIndex = rampWageIndex(co.wageIndex, era, B);
  const wageScale = wageIndex * unitSize;
  const rescale = co.wageScale > 0 ? wageScale / co.wageScale : 1;

  // 14. Compute (independent of staff; throttles data RP below).
  const compute = updateCompute(co.compute, tick, era, state.research.unlocked.features, B);
  const shortfallFrac = computeShortfallFrac(compute);

  // 9a. Teams and coordination, from the roster at the start of the tick. Teams are looked up without
  // building key strings (research by discipline, products by their id, one company team).
  const roster = co.staff;
  const spanMod = modOf(mods, 'managerSpan');
  const research: (Team | undefined)[] = [undefined, undefined, undefined, undefined, undefined];
  const products = new Map<string, Team>();
  const companyTeam: Team = { n: 0, capacity: B.freeSpan, coord: 1, seats: [] };
  const allTeams: Team[] = [companyTeam];
  const memberTeam: Team[] = new Array<Team>(roster.length);
  for (let i = 0; i < roster.length; i++) {
    const e = roster[i] as Employee;
    const a = e.assignment;
    let team: Team | undefined;
    if (a.kind === 'company') {
      team = companyTeam;
    } else if (a.kind === 'research') {
      const d = disciplineIndex(a.discipline);
      team = research[d];
      if (!team) {
        team = { n: 0, capacity: B.freeSpan, coord: 1, seats: [] };
        research[d] = team;
        allTeams.push(team);
      }
    } else {
      team = products.get(a.productId);
      if (!team) {
        team = { n: 0, capacity: B.freeSpan, coord: 1, seats: [] };
        products.set(a.productId, team);
        allTeams.push(team);
      }
    }
    memberTeam[i] = team;
    if (e.leaveWeeksLeft > 0) continue;
    if (e.role === 'manager') team.capacity += B.managerSpan * skillCurve(e.skill, B) + spanMod;
    else team.n += 1;
  }
  for (const team of allTeams) team.coord = coordMultOf(team.capacity, team.n, B);

  // Per-tick constants, hoisted into locals for the hot loop. Skill-dependent powers use one log and
  // two exps per employee: (s/ref)^x = exp(x · ln(s/ref)).
  const burnoutGain = B.crunchBurnout * modOf(mods, 'burnoutGain');
  const burnoutRecovery = B.burnoutRecovery;
  const burnoutLeaveWeeks = B.burnoutLeaveWeeks;
  const burnoutAfterLeave = B.burnoutAfterLeave;
  const burnoutHigh = B.burnoutHighThreshold;
  const crunchMult = B.crunchOutput * modOf(mods, 'crunchOutput');
  const crunchMorale = B.crunchMorale;
  const burnoutMoralePerPoint = B.burnoutMorale / max;
  const overloadMorale = B.overloadMorale;
  const moraleLerp = B.moraleLerp;
  const payWeight = B.payWeight;
  const payMin = B.payMin;
  const payMax = B.payMax;
  const moraleOutCap = B.moraleOutCap;
  const moraleOutMin = B.moraleOutMin;
  const moraleOutSlope = (1 - B.moraleOutMin) / B.moraleOutFull;
  const founderMorale = B.founder.morale;
  const loyaltyGrowth = B.loyaltyGrowth;
  const quitMult = modOf(mods, 'quitChance') * ctx.diff.quitChanceMult;
  const skillGrowth = B.skillGrowth * modOf(mods, 'skillGrowth');
  const skillCap = B.skillCap;
  const skillRef = B.skillRef;
  const skillExp = B.skillExp;
  const salarySkillExp = B.salarySkillExp;
  const rampMult = B.rampMult;
  const engineerPassiveRp = B.engineerPassiveRp;
  const designerPassiveRp = B.designerPassiveRp;
  const mktScale = wageIndex * unitSize * modOf(mods, 'salaryCost') * ctx.diff.salaryMult;
  const roleSalary = ROLES.map((r) => B.roleBaseSalary[r] * mktScale);
  const moraleConst =
    B.moraleBase - B.debtMorale * Math.min(1, co.debtRatio) + co.winsLosses + modOf(mods, 'moraleTarget');
  const baseOut = baseOutput(unitSize, era, co.officeMoveWeeksLeft > 0, B);

  const rpTeam = [0, 0, 0, 0, 0];
  const rpPassive = [0, 0, 0, 0, 0];
  const DESIGN = disciplineIndex('design');
  const dpByProduct: Record<string, number> = {};
  const qpByProduct: Record<string, number> = {};
  let fnSales = 0;
  let fnMarketing = 0;
  let fnSupport = 0;
  let fnOps = 0;
  let engineerOut = 0;
  let winsLosses = co.winsLosses;
  const recentQuitTicks = co.recentQuitTicks.filter((t) => t > tick - B.quitWindowWeeks);
  let moraleSum = 0;
  let moraleMin = max;
  let moraleCount = 0;
  // M28 A5: standing policies.
  const payFloor = co.policies.payFloor;
  const payHeadroom = 1 + B.policies.payHeadroom;
  const salaryCooldown = B.salaryChangeCooldown;
  let raises = 0;
  let raisesTotal = 0;
  const rehire = co.policies.rehire;
  let vacancies = co.vacancies;

  const staff: Employee[] = [];
  // Per kept member: output, seat value and team (held-fixes.md A4: routed after the seats are known).
  const outs: number[] = [];
  const seatVals: number[] = [];
  for (let i = 0; i < roster.length; i++) {
    const e = roster[i] as Employee;
    const team = memberTeam[i] as Team;
    let salary = e.isFounder ? e.salary : e.salary * rescale;
    let lastSalaryChangeTick = e.lastSalaryChangeTick;
    let loyaltyNow = e.loyalty;

    // 3. Burnout (and burnout leave).
    let crunch = e.crunch;
    let leave = e.leaveWeeksLeft;
    let burnout = e.burnout + (crunch ? burnoutGain : -burnoutRecovery);
    burnout = burnout < 0 ? 0 : burnout > max ? max : burnout;
    if (burnout >= max) {
      leave = burnoutLeaveWeeks;
      burnout = burnoutAfterLeave;
      crunch = false;
      logs.push({ tick, kind: 'bad', text: `${e.name} burned out and is on leave for ${leave} weeks.` });
    }

    // 7. Skill growth (applied before the market-salary benchmark and output, which use the new skill).
    let skill = e.skill;
    if (burnout < burnoutHigh && skill < skillCap) skill = Math.min(skillCap, skill + skillGrowth * (1 - skill / max));
    const lnSkill = Math.log(skill / skillRef);

    // 2 + 4. Market salary and morale (founder fixed).
    let morale = founderMorale;
    // A pay-policy raise this week (counted in the log line only if the employee stays: see the quit roll).
    let raisedBy = -1;
    if (!e.isFounder) {
      const mkt = (roleSalary[roleIndex(e.role)] as number) * Math.exp(salarySkillExp * lnSkill);
      // 1b. Pay policy (held-fixes.md A5): raise anyone below payFloor × mkt once their cooldown is over; never a cut.
      if (payFloor !== null && salary < payFloor * mkt && (lastSalaryChangeTick === null || tick - lastSalaryChangeTick >= salaryCooldown)) {
        const next = Math.ceil(payFloor * mkt * payHeadroom);
        const raise = salary > 0 ? next / salary - 1 : 1;
        loyaltyNow = Math.min(max, loyaltyNow + B.raiseLoyalty * Math.min(1, raise / B.raiseLoyaltyRef));
        raisedBy = next - salary;
        salary = next;
        lastSalaryChangeTick = tick;
      }
      let pay = payWeight * (salary / mkt - 1);
      pay = pay < payMin ? payMin : pay > payMax ? payMax : pay;
      const target =
        moraleConst +
        pay -
        (crunch ? crunchMorale : 0) -
        burnoutMoralePerPoint * burnout -
        overloadMorale * (1 - team.coord);
      morale = e.morale + (target - e.morale) * moraleLerp;
      morale = morale < 0 ? 0 : morale > max ? max : morale;
    }

    // 5. Loyalty.
    const loyalty = Math.min(max, loyaltyNow + loyaltyGrowth);

    // 6. Quits (one draw per eligible employee with a non-zero chance).
    if (!e.isFounder && leave === 0) {
      const pQuit = quitTerms(morale, loyalty, burnout, quitMult, B).total;
      if (pQuit > 0 && ctx.rng.chance(pQuit)) {
        winsLosses -= B.quitMoraleShock;
        recentQuitTicks.push(tick);
        logs.push({ tick, kind: 'bad', text: `${e.name} (${e.role}) quit.` });
        if (rehire) vacancies = vacanciesAfterQuit({ policies: co.policies, vacancies }, { role: e.role, assignment: e.assignment, salary }, tick);
        continue;
      }
    }
    if (raisedBy >= 0) {
      raises += 1;
      raisesTotal += raisedBy;
    }

    // 8. Individual output (managers produce nothing themselves). Inlined `employeeOutput` (economy.ts), using
    // this tick's updated skill/morale/burnout/crunch; staffRows uses the helper on the stored values.
    const role = e.role;
    const out =
      leave > 0 || role === 'manager'
        ? 0
        : Math.exp(skillExp * lnSkill) *
          Math.min(moraleOutCap, moraleOutMin + moraleOutSlope * morale) *
          (burnout < burnoutHigh ? 1 : 1 - (burnout - burnoutHigh) / max) *
          (crunch ? crunchMult : 1) *
          (e.rampWeeksLeft > 0 ? rampMult : 1) *
          baseOut;

    // 9b. Seat value v (economy.seatValue, inlined): what this member's output is worth to the team. Routing waits
    // until every team's members are ranked (held-fixes.md A4).
    let v = 0;
    if (out > 0) {
      const a = e.assignment;
      if (a.kind === 'research') v = out * researchEfficiency(role, a.discipline, B);
      else if (a.kind === 'product') v = role === 'engineer' || role === 'designer' ? out : 0;
      else v = role === 'sales' || role === 'marketing' || role === 'support' || role === 'ops' ? out : 0;
    }
    const k = staff.length;
    outs.push(out);
    seatVals.push(v);
    if (v > 0) team.seats.push(k);

    // 17. Counters. (Explicit literal: same shape for every employee, cheaper than a spread.)
    staff.push({
      id: e.id,
      name: e.name,
      role,
      isFounder: e.isFounder,
      skill,
      specialty: e.specialty,
      salary,
      morale,
      burnout,
      loyalty,
      crunch,
      hiredTick: e.hiredTick,
      rampWeeksLeft: e.rampWeeksLeft > 0 ? e.rampWeeksLeft - 1 : 0,
      leaveWeeksLeft: leave > 0 ? leave - 1 : 0,
      assignment: e.assignment,
      lastSalaryChangeTick,
    });
    if (!e.isFounder) {
      moraleSum += morale;
      moraleCount += 1;
      if (morale < moraleMin) moraleMin = morale;
    }
  }
  if (raises > 0) {
    logs.push({ tick, kind: 'info', text: `Pay policy: ${String(raises)} raise${raises === 1 ? '' : 's'} (+${fmtMoney(raisesTotal)}/wk).` });
  }

  // 9c. Seats (held-fixes.md A4): each team's members, best contribution first (ties: roster order), take seats
  // 1, 2, … worth w_k = G(k) − G(k−1), G(k) = k × min(1, c/k)^coordExp. Inside the span every seat is worth 1.
  const seatW = new Array<number>(staff.length).fill(0);
  for (const team of allTeams) {
    const m = team.seats;
    if (m.length === 0) continue;
    if (m.length > team.capacity) m.sort((a, b) => (seatVals[b] as number) - (seatVals[a] as number) || a - b);
    for (let q = 0; q < m.length; q++) seatW[m[q] as number] = seatWeight(team.capacity, q + 1, B);
  }

  // 10–12. Route output by assignment, in roster order: v × seat weight (passive RP is uncoordinated).
  for (let k = 0; k < staff.length; k++) {
    const out = outs[k] as number;
    if (out <= 0) continue;
    const e = staff[k] as Employee;
    const role = e.role;
    const a = e.assignment;
    const w = seatW[k] as number;
    if (role === 'engineer') engineerOut += out;
    if (a.kind === 'research') {
      const d = disciplineIndex(a.discipline);
      rpTeam[d] = (rpTeam[d] as number) + (seatVals[k] as number) * w;
    } else if (a.kind === 'product') {
      if (role === 'engineer') {
        dpByProduct[a.productId] = (dpByProduct[a.productId] ?? 0) + out * w;
        if (e.specialty !== null) {
          const d = disciplineIndex(e.specialty);
          rpPassive[d] = (rpPassive[d] as number) + engineerPassiveRp * out;
        }
      } else if (role === 'designer') {
        qpByProduct[a.productId] = (qpByProduct[a.productId] ?? 0) + out * w;
        rpPassive[DESIGN] = (rpPassive[DESIGN] as number) + designerPassiveRp * out;
      }
    } else if (role === 'sales') {
      fnSales += out * w;
    } else if (role === 'marketing') {
      fnMarketing += out * w;
    } else if (role === 'support') {
      fnSupport += out * w;
    } else if (role === 'ops') {
      fnOps += out * w;
    } // benched engineers/designers produce nothing for the company team
  }
  const functions: CompanyFunctions = {
    sales: fnSales,
    marketing: fnMarketing,
    support: fnSupport,
    ops: fnOps,
  };
  if (moraleCount === 0) {
    // Founder-only company: report the founder's morale.
    moraleSum = staff.length > 0 ? B.founder.morale : 0;
    moraleMin = moraleSum;
    moraleCount = 1;
  }

  // 10. RP per discipline (modifiers, data bonus, compute throttle).
  const allMult = modOf(mods, 'rp.all');
  const dataMult = 1 + B.dataRpWeight * Math.log10(1 + co.data.amount / B.dataRef);
  const computeMult = era >= B.computeEraGate ? 1 - shortfallFrac : 1;
  const rpRate = disciplineRecord(0);
  const rpBreakdown = {} as Record<Discipline, RpSource>;
  for (const d of DISCIPLINES) {
    const i = disciplineIndex(d);
    const team = rpTeam[i] as number;
    const passive = rpPassive[i] as number;
    const modMult = modOf(mods, RP_KEYS[d]) * allMult;
    const dm = d === 'data' ? dataMult : 1;
    const cm = d === 'data' ? computeMult : 1;
    const total = (team + passive) * modMult * dm * cm;
    rpRate[d] = total;
    rpBreakdown[d] = { team, passive, modMult, dataMult: dm, computeMult: cm, contract: 0, total };
  }

  // 10b. M30 D15 contract research (design-m30-b.md §1): RP bought on top of the in-house rate, paid by the finance
  // step. Nothing is bought (or paid) before research.contract.minEra, without in-house RP or without cash.
  // M35: p0 = max(pay price, size price); the size price reads the revenue EMA (m35-leftovers.md part A).
  const CR = ctx.balance.research.contract;
  const cr0 = co.contractResearch;
  let crSpend = 0;
  let crRp = 0;
  if (cr0.budget > 0 && era >= CR.minEra) {
    let inHouse = 0;
    for (const d of DISCIPLINES) inHouse += rpRate[d];
    crSpend = Math.min(cr0.budget, Math.max(0, co.cash));
    const payPrice = contractPricePerRp(wageIndex, era, CR.premium, B, mods, ctx.diff);
    const wpy = ctx.balance.time.weeksPerYear;
    const sizePrice = contractSizePricePerRp(state.finance.revenueEma * wpy, inHouse, CR.maxMult, CR.halfCeilingShare, wpy);
    crRp = contractResearchRp(crSpend, inHouse, Math.max(payPrice, sizePrice), CR.maxMult);
    if (crRp > 0) {
      const d = cr0.discipline;
      rpRate[d] += crRp;
      rpBreakdown[d] = { ...rpBreakdown[d], contract: crRp, total: rpBreakdown[d].total + crRp };
    } else {
      crSpend = 0;
    }
  }
  const contractResearch = crSpend === cr0.spend && crRp === cr0.rp ? cr0 : { ...cr0, spend: crSpend, rp: crRp };

  // 13. Tech-debt capacity, ratio and natural decay.
  const debtCapacity = B.debtCapBase + engineerOut * B.debtPerEngineerOut * (1 + functions.ops * B.opsDebtCap);
  const techDebt = co.techDebt * (1 - B.debtDecay);
  const debtRatio = techDebt / debtCapacity;

  // 15. Data decay; 16. reputation drift.
  const data = {
    amount: co.data.amount * (1 - B.dataDecay),
    liability: Math.max(0, co.data.liability - B.liabilityDecay),
  };
  const reputation: Reputation = {
    consumer: co.reputation.consumer + (B.repAnchor - co.reputation.consumer) * B.repDrift,
    enterprise: co.reputation.enterprise + (B.repAnchor - co.reputation.enterprise) * B.repDrift,
    investor: co.reputation.investor + (B.repAnchor - co.reputation.investor) * B.repDrift,
  };

  // 18. Candidates: re-index asks, drop expired, refresh the pool.
  let nextId = state.nextId;
  // (Unchanged list kept as is when nothing expired and asks need no re-index: same contents.)
  let candidates =
    rescale === 1 && !co.candidates.some((c) => c.expiresTick <= tick)
      ? co.candidates
      : co.candidates.filter((c) => c.expiresTick > tick).map((c) => (rescale === 1 ? c : { ...c, askSalary: c.askSalary * rescale }));
  let nextCandidateRefreshTick = co.nextCandidateRefreshTick;
  // M39 F1: a recruiting drive runs while tick < untilTick; it is cleared once over.
  const drive = co.recruiting !== null && tick < co.recruiting.untilTick ? co.recruiting : null;
  if (tick >= nextCandidateRefreshTick) {
    const repAvg = (reputation.consumer + reputation.enterprise + reputation.investor) / 3;
    const input = { era, tick, unitSize, wageIndex, repAvg, mods, diff: ctx.diff, nextId, names: ctx.data.names, takenNames: [...staff.map((e) => e.name), ...candidates.map((c) => c.name)] };
    const gen = generateCandidates(eraValue(B.poolSize, era), input, B, ctx.rng);
    candidates = candidates.concat(gen.candidates);
    nextId = gen.nextId;
    nextCandidateRefreshTick = tick + eraValue(B.refreshWeeks, era);
    if (drive) {
      // Drive refreshes: the normal pool plus drive[kind].extra candidates, every drive.refreshWeeks inside the drive.
      const k = B.drive[drive.kind];
      const extra = generateCandidates(
        k.extra,
        { ...input, nextId, takenNames: [...input.takenNames, ...gen.candidates.map((c) => c.name)], drive: { roles: k.roles, skillAdd: k.skillAdd, askMult: k.askMult, rampAdd: k.rampAdd } },
        B,
        ctx.rng,
      );
      candidates = candidates.concat(extra.candidates);
      nextId = extra.nextId;
      if (tick + B.drive.refreshWeeks < drive.untilTick) nextCandidateRefreshTick = tick + B.drive.refreshWeeks;
    }
  }

  const company: CompanyState = {
    ...co,
    staff,
    candidates,
    nextCandidateRefreshTick,
    unitSize,
    wageIndex,
    contractResearch,
    wageScale,
    officeMoveWeeksLeft: Math.max(0, co.officeMoveWeeksLeft - 1),
    reputation,
    techDebt,
    debtCapacity,
    debtRatio,
    morale: { avg: moraleSum / moraleCount, min: moraleMin, quitsLast13w: recentQuitTicks.length },
    recentQuitTicks,
    compute,
    data,
    rpRate,
    rpBreakdown,
    dpByProduct,
    qpByProduct,
    winsLosses: clamp(winsLosses * B.winsLossesDecay, -B.winsLossesMax, B.winsLossesMax),
    functions,
    vacancies,
    recruiting: drive,
  };
  company.burn = computeBurn(company, era, B, mods);

  const next: GameState = {
    ...state,
    nextId,
    company,
    log: logs.length > 0 ? state.log.concat(logs) : state.log,
  };
  return company.vacancies.length > 0 ? fillVacancies(next, ctx) : next;
};

/**
 * Compute phases (held-fixes.md A1): moves finished builds into `owned`, then against last tick's demand
 * - before computeUnlockEra: no compute economy (no shortfall, nothing bundled);
 * - from it until a rentCompute/ownCompute feature is unlocked: what was served is bundled (the market step writes
 *   `bundled`; burn bills it at computeBundledMult × rent) and nothing is short;
 * - with a feature: shortfall = demand − owned − rented. A feature that arrived outside the research step (e.g. an
 *   acquisition) hands the bundled compute over as rented units here (economy.computeHandoffRented), as research
 *   does on its unlock tick.
 */

function updateCompute(c: ComputeState, tick: number, era: number, features: readonly FeatureFlag[], B: EconomyBalance): ComputeState {
  let owned = c.owned;
  let building = c.building;
  if (building.some((b) => b.readyTick <= tick)) {
    for (const b of building) if (b.readyTick <= tick) owned += b.units;
    building = building.filter((b) => b.readyTick > tick);
  }
  if (era < B.computeUnlockEra) return { ...c, owned, building, shortfall: 0, bundled: 0 };
  if (!features.includes('rentCompute') && !features.includes('ownCompute')) return { ...c, owned, building, shortfall: 0 };
  const rented = c.bundled > 0 ? Math.max(c.rented, computeHandoffRented(c, B)) : c.rented;
  const shortfall = Math.max(0, c.demand - owned - rented);
  return { ...c, owned, building, rented, shortfall, bundled: 0 };
}

/**
 * Auto-rehire (held-fixes.md A5), after quits and the candidate refresh: vacancies oldest first, each filled by the
 * highest-skill candidate of its role whose quoted ask ≤ rehireMaxPayRatio × their market salary, while the office
 * has room, the fee is affordable and the company stays profitable or keeps rehireRunwayWeeks of runway (ties: lower
 * ask, then id). The offer is the quoted ask, so it is always accepted: no RNG. Unfilled vacancies older than
 * rehireWaitWeeks are dropped.
 */
function fillVacancies(state: GameState, ctx: TickContext): GameState {
  const B = ctx.balance.economy;
  const P = B.policies;
  const era = state.world.era;
  const tick = state.tick;
  const mods = state.research.modifiers;
  const cap = B.officeTiers[state.company.officeTier]?.cap ?? 0;
  const headCost = B.otherOpexPerHead * state.company.wageIndex * state.company.unitSize;
  let s = state;
  const left: Vacancy[] = [];
  let changed = false;
  for (const v of state.company.vacancies) {
    const co = s.company;
    let pick: { c: Candidate; ask: number } | null = null;
    if (co.staff.length < cap) {
      const net = co.revenueLastWeek - co.cogsLastWeek - co.marketingLastWeek - co.burn.total - co.contractResearch.spend;
      for (const c of co.candidates) {
        if (c.role !== v.role) continue;
        const ask = quotedAsk(c.askSalary);
        if (ask <= 0 || ask > P.rehireMaxPayRatio * marketSalary(c.role, c.skill, co, B, mods, ctx.diff)) continue;
        const fee = hireFee(ask, B, mods);
        if (co.cash < fee) continue;
        const after = net - ask - headCost;
        if (after < 0 && Math.max(0, co.cash - fee) / -after < P.rehireRunwayWeeks) continue;
        if (pick === null || c.skill > pick.c.skill || (c.skill === pick.c.skill && (ask < pick.ask || (ask === pick.ask && c.id < pick.c.id)))) pick = { c, ask };
      }
    }
    if (pick === null) {
      if (tick - v.tick >= P.rehireWaitWeeks) {
        changed = true;
        s = { ...s, log: s.log.concat({ tick, kind: 'warning', text: `Auto-rehire: no suitable ${v.role} for ${String(P.rehireWaitWeeks)} weeks; the vacancy was dropped.` }) };
      } else {
        left.push(v);
      }
      continue;
    }
    changed = true;
    const keep = hireAssignmentError(s, v.role, v.assignment) === null;
    const assignment = keep ? v.assignment : defaultAssignment(v.role, pick.c.specialty, B, { state: s, data: ctx.data, balance: ctx.balance, diff: ctx.diff });
    s = hireCandidate(s, pick.c, pick.ask, assignment, ctx, `Auto-rehire: hired ${pick.c.name} (${v.role}) at ${fmtMoney(pick.ask)}/wk to fill a vacancy.`);
    s = { ...s, company: { ...s.company, burn: computeBurn(s.company, era, B, mods) } };
  }
  return changed ? { ...s, company: { ...s.company, vacancies: left } } : s;
}
