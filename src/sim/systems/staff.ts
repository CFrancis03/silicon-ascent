// Pipeline step 2 — staff: unit size, salaries, burnout, morale, loyalty, quits, skill growth, output,
// teams & coordination, RP / DP / QP, company functions, tech-debt ratio, compute, data, reputation
// drift, counters and the candidate pool (docs/specs/economy.md §3). One O(staff) pass.
import * as economyModule from '../economy';
import * as mathModule from '../math';
import * as modifiersModule from '../modifiers';
import * as typesModule from '../types';
import type {
  CompanyFunctions,
  CompanyState,
  ComputeState,
  Discipline,
  Employee,
  LogEntry,
  ModifierKey,
  Reputation,
  Role,
  RpSource,
  System,
} from '../types';
// Imported values bound once at load: see the note in src/sim/tick.ts.
const { baseOutput, computeBurn, computeShortfallFrac, coordMultOf, eraValue, generateCandidates, quitTerms, researchEfficiency, skillCurve } =
  economyModule;
const { clamp } = mathModule;
const { modOf } = modifiersModule;
const { DISCIPLINES, ROLES } = typesModule;

interface Team {
  /** Active (not on leave) non-managers. */
  n: number;
  /** Coordination capacity: freeSpan + Σ manager span. */
  capacity: number;
  coord: number;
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

  // 1. Unit size, and re-indexing of nominal salaries to wageIndex × unitSize.
  // Snaps to the target once within unitSizeSnap, so the salary re-index factor returns to exactly 1.
  const unitTarget = eraValue(B.unitSizeByEra, era);
  const lerped = co.unitSize + (unitTarget - co.unitSize) * B.unitSizeLerp;
  const unitSize = Math.abs(unitTarget - lerped) < B.unitSizeSnap ? unitTarget : lerped;
  const wageScale = eraValue(B.wageIndex, era) * unitSize;
  const rescale = co.wageScale > 0 ? wageScale / co.wageScale : 1;

  // 14. Compute (independent of staff; throttles data RP below).
  const compute = updateCompute(co.compute, tick);
  const shortfallFrac = computeShortfallFrac(compute);

  // 9a. Teams and coordination, from the roster at the start of the tick. Teams are looked up without
  // building key strings (research by discipline, products by their id, one company team).
  const roster = co.staff;
  const spanMod = modOf(mods, 'managerSpan');
  const research: (Team | undefined)[] = [undefined, undefined, undefined, undefined, undefined];
  const products = new Map<string, Team>();
  const companyTeam: Team = { n: 0, capacity: B.freeSpan, coord: 1 };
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
        team = { n: 0, capacity: B.freeSpan, coord: 1 };
        research[d] = team;
        allTeams.push(team);
      }
    } else {
      team = products.get(a.productId);
      if (!team) {
        team = { n: 0, capacity: B.freeSpan, coord: 1 };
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
  const mktScale = eraValue(B.wageIndex, era) * unitSize * modOf(mods, 'salaryCost') * ctx.diff.salaryMult;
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

  const staff: Employee[] = [];
  for (let i = 0; i < roster.length; i++) {
    const e = roster[i] as Employee;
    const team = memberTeam[i] as Team;
    const salary = e.isFounder ? e.salary : e.salary * rescale;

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
    if (!e.isFounder) {
      const mkt = (roleSalary[roleIndex(e.role)] as number) * Math.exp(salarySkillExp * lnSkill);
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
    const loyalty = Math.min(max, e.loyalty + loyaltyGrowth);

    // 6. Quits (one draw per eligible employee with a non-zero chance).
    if (!e.isFounder && leave === 0) {
      const pQuit = quitTerms(morale, loyalty, burnout, quitMult, B).total;
      if (pQuit > 0 && ctx.rng.chance(pQuit)) {
        winsLosses -= B.quitMoraleShock;
        recentQuitTicks.push(tick);
        logs.push({ tick, kind: 'bad', text: `${e.name} (${e.role}) quit.` });
        continue;
      }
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

    // 10–12. Route output by assignment.
    if (out > 0) {
      const a = e.assignment;
      const coord = team.coord;
      if (role === 'engineer') engineerOut += out;
      if (a.kind === 'research') {
        const eff = researchEfficiency(role, a.discipline, B);
        const d = disciplineIndex(a.discipline);
        rpTeam[d] = (rpTeam[d] as number) + out * eff * coord;
      } else if (a.kind === 'product') {
        if (role === 'engineer') {
          dpByProduct[a.productId] = (dpByProduct[a.productId] ?? 0) + out * coord;
          if (e.specialty !== null) {
            const d = disciplineIndex(e.specialty);
            rpPassive[d] = (rpPassive[d] as number) + engineerPassiveRp * out;
          }
        } else if (role === 'designer') {
          qpByProduct[a.productId] = (qpByProduct[a.productId] ?? 0) + out * coord;
          rpPassive[DESIGN] = (rpPassive[DESIGN] as number) + designerPassiveRp * out;
        }
      } else if (role === 'sales') {
        fnSales += out * coord;
      } else if (role === 'marketing') {
        fnMarketing += out * coord;
      } else if (role === 'support') {
        fnSupport += out * coord;
      } else if (role === 'ops') {
        fnOps += out * coord;
      } // benched engineers/designers produce nothing for the company team
    }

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
      lastSalaryChangeTick: e.lastSalaryChangeTick,
    });
    if (!e.isFounder) {
      moraleSum += morale;
      moraleCount += 1;
      if (morale < moraleMin) moraleMin = morale;
    }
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
    rpBreakdown[d] = { team, passive, modMult, dataMult: dm, computeMult: cm, total };
  }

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
  if (tick >= nextCandidateRefreshTick) {
    const repAvg = (reputation.consumer + reputation.enterprise + reputation.investor) / 3;
    const gen = generateCandidates(
      eraValue(B.poolSize, era),
      { era, tick, unitSize, repAvg, mods, diff: ctx.diff, nextId, names: ctx.data.names },
      B,
      ctx.rng,
    );
    candidates = candidates.concat(gen.candidates);
    nextId = gen.nextId;
    nextCandidateRefreshTick = tick + eraValue(B.refreshWeeks, era);
  }

  const company: CompanyState = {
    ...co,
    staff,
    candidates,
    nextCandidateRefreshTick,
    unitSize,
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
  };
  company.burn = computeBurn(company, era, B, mods);

  return {
    ...state,
    nextId,
    company,
    log: logs.length > 0 ? state.log.concat(logs) : state.log,
  };
};

/** Moves finished builds into `owned` and recomputes the shortfall against last tick's demand. */
function updateCompute(c: ComputeState, tick: number): ComputeState {
  let owned = c.owned;
  let building = c.building;
  if (building.some((b) => b.readyTick <= tick)) {
    for (const b of building) if (b.readyTick <= tick) owned += b.units;
    building = building.filter((b) => b.readyTick > tick);
  }
  const shortfall = Math.max(0, c.demand - owned - c.rented);
  return { ...c, owned, building, shortfall };
}
