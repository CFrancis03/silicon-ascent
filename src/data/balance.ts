// All tunable numbers for the simulation, nested by system. Systems read these via ctx.balance /
// ctx.diff (never by importing this file), so tests and the balance harness can inject overrides.
// Values marked "placeholder" are M0 skeleton numbers to be set by their system's spec and tuned in M6.
// Era arrays are indexed [era - 1].
import type { Difficulty, DifficultyMods, Discipline, Role } from '../sim/types';

/** Per-era hiring mix: relative weight of each role in a freshly generated candidate pool. */
type RoleWeights = Record<Role, number>;

export const BALANCE = {
  time: {
    /** Calendar date of tick 0 (a Monday). Fixed by docs/specs/architecture.md. */
    epoch: { year: 1978, month: 1, day: 2 },
    /** First tick of 2045-01-02 (67 years × 52.18 weeks). Reaching it without a victory is a loss. */
    endTick: 3496,
    weeksPerQuarter: 13,
  },
  company: {
    maxNameLength: 40,
  },
  // docs/specs/economy.md §5. Money is $/week unless noted; rent/moveCost scale × wageIndex × unitSize.
  economy: {
    startCash: 25_000,
    startReputation: { consumer: 15, enterprise: 5, investor: 25 },
    /** The founder is one Employee: salary 0, cannot quit / be fired / be poached. */
    founder: {
      role: 'engineer' as Role,
      specialty: 'hardware' as Discipline,
      skill: 60,
      morale: 100,
      loyalty: 100,
    },
    bankruptWeeks: 4,
    /** Shared 0..max scale of morale, burnout, loyalty, reputation and skill. */
    scaleMax: 100,
    wageIndex: [1, 1.6, 2.4, 3.0, 3.8, 4.6],
    unitSizeByEra: [1, 1, 2, 5, 12, 30],
    unitSizeLerp: 0.04,
    /** unitSize snaps to its era target once within this many people (ends the salary re-index ramp). */
    unitSizeSnap: 0.001,
    eraProd: [1, 1.15, 1.3, 1.5, 1.7, 2.0],
    roleBaseSalary: {
      engineer: 320,
      researcher: 360,
      designer: 280,
      sales: 260,
      marketing: 250,
      support: 180,
      manager: 380,
      ops: 240,
    } satisfies Record<Role, number>,
    /** Skill at which skillCurve = 1 and the market salary equals roleBaseSalary. */
    skillRef: 50,
    salarySkillExp: 1.2,
    skillExp: 1.5,
    skillMin: 1,
    skillCap: 95,
    skillGrowth: 0.06,
    officeTiers: [
      { name: 'Garage', cap: 4, rent: 0, moveCost: 0 },
      { name: 'Small Office', cap: 15, rent: 400, moveCost: 6_000 },
      { name: 'Office Floor', cap: 45, rent: 1_500, moveCost: 30_000 },
      { name: 'HQ Building', cap: 130, rent: 5_000, moveCost: 150_000 },
      { name: 'Campus', cap: 400, rent: 18_000, moveCost: 800_000 },
    ],
    moveWeeks: 4,
    moveOutputMult: 0.85,
    downgradeMoraleHit: 8,
    otherOpexPerHead: 60,
    hireFeeWeeks: 4,
    minOfferFrac: 0.85,
    /** Starting morale of a new hire before the pay term. */
    hireMorale: 70,
    rampWeeks: 8,
    rampMult: 0.5,
    refocusRampWeeks: 4,
    startLoyalty: 30,
    severanceWeeks: 6,
    fireMoraleHit: 4,
    fireLoyaltyHit: 5,
    raiseLoyalty: 6,
    /** A raise of this fraction (10%) earns the full raiseLoyalty. */
    raiseLoyaltyRef: 0.1,
    cutMoraleHit: 15,
    cutLoyaltyHit: 15,
    salaryChangeCooldown: 13,
    moraleBase: 62,
    payWeight: 60,
    payMin: -30,
    payMax: 15,
    crunchMorale: 12,
    burnoutMorale: 15,
    debtMorale: 12,
    overloadMorale: 10,
    moraleLerp: 0.15,
    loyaltyGrowth: 0.08,
    quitBase: 0.02,
    quitMoraleThreshold: 50,
    quitMoraleExp: 2,
    /** pQuit × (1 − loyalty / loyaltyQuitDiv): full loyalty halves the quit chance. */
    loyaltyQuitDiv: 200,
    burnoutQuit: 0.01,
    burnoutQuitThreshold: 90,
    quitMoraleShock: 1.5,
    /** Window of the "quits in the last quarter" counter. */
    quitWindowWeeks: 13,
    winsLossesDecay: 0.97,
    winsLossesMax: 20,
    crunchOutput: 1.3,
    crunchBurnout: 5,
    burnoutRecovery: 2,
    burnoutLeaveWeeks: 6,
    /** Burnout after returning from leave. */
    burnoutAfterLeave: 60,
    /** Above this burnout output falls (1 − (b − t)/scaleMax) and skills stop growing. */
    burnoutHighThreshold: 70,
    moraleOutMin: 0.6,
    moraleOutFull: 70,
    moraleOutCap: 1.15,
    freeSpan: 8,
    managerSpan: 7,
    coordExp: 0.6,
    engineerResearchEff: 0.5,
    engineerPassiveRp: 0.1,
    designerPassiveRp: 0.25,
    dataRpWeight: 0.35,
    dataRef: 1_000,
    computeEraGate: 5,
    usersPerSupport: 2_000,
    debtCapBase: 20,
    debtPerEngineerOut: 6,
    opsDebtCap: 0.02,
    debtDecay: 0.002,
    maxPaydownFrac: 0.5,
    computeUnlockEra: 4,
    computeRentPrice: [0, 0, 0, 900, 1_200, 1_500],
    computeUpkeep: [0, 0, 0, 250, 300, 350],
    computeCapex: [0, 0, 0, 30_000, 40_000, 50_000],
    computeBuildWeeks: 26,
    dataDecay: 0.01,
    liabilityDecay: 0.2,
    repAnchor: 30,
    repDrift: 0.005,
    poolSize: [3, 5, 7, 9, 11, 12],
    refreshWeeks: [8, 6, 5, 4, 4, 3],
    candidateLifeWeeks: 8,
    candSkillMean: [40, 42, 45, 47, 50, 52],
    candSkillSd: 15,
    candSkillMin: 5,
    candSkillMax: 95,
    candRepSkill: 10,
    askNoise: 0.1,
    /** Floor on a candidate's ask as a fraction of market salary (guards the normal tail). */
    askMinFrac: 0.5,
    /** Dashboard alerts: warn when runway drops below this many weeks / average morale below this. */
    alertRunwayWeeks: 12,
    /** Runway below this many weeks is shown as a caution (runwayTone 'warn'); below alertRunwayWeeks 'danger'. */
    runwayCautionWeeks: 26,
    alertMorale: 40,
    /** Research bank a newly hired researcher works in unless the hire action says otherwise. */
    defaultResearchFocus: 'hardware' as Discipline,
    roleWeights: [
      { engineer: 5, researcher: 2, designer: 1, sales: 1, marketing: 1, support: 1, manager: 1, ops: 0.5 },
      { engineer: 5, researcher: 2.5, designer: 1.2, sales: 1, marketing: 1.1, support: 1, manager: 1.2, ops: 0.8 },
      { engineer: 5, researcher: 3, designer: 1.4, sales: 1, marketing: 1.2, support: 1, manager: 1.4, ops: 1.1 },
      { engineer: 5, researcher: 3.5, designer: 1.6, sales: 1, marketing: 1.3, support: 1, manager: 1.6, ops: 1.4 },
      { engineer: 5, researcher: 4, designer: 1.8, sales: 1, marketing: 1.4, support: 1, manager: 1.8, ops: 1.7 },
      { engineer: 5, researcher: 4.5, designer: 2, sales: 1, marketing: 1.4, support: 1, manager: 2, ops: 2 },
    ] satisfies RoleWeights[],
  },
  // docs/specs/research.md §6.
  research: {
    k: 0.04,
    eraMult: [1, 4, 16, 80, 320, 1500],
    observedDiscount: 0.25,
    /** Cap on the total observed discount (base + M('observedDiscount')). */
    observedDiscountMax: 0.6,
    aheadMult: 1.5,
    /** Research may target nodes at most this many eras beyond world.era. */
    maxEraAhead: 1,
    baseSlots: 1,
    researchersPerSlot: 5,
    maxSlots: 6,
    maxQueue: 20,
    minWeeks: 4,
    bankCapWeeks: 26,
    bankCapFloor: 5,
    btBase: 0.004,
    btStarSkill: 80,
    btStarWeight: 0.25,
    btStarCap: 8,
    btDesignWeight: 1.5,
    btMax: 0.03,
    btProgress: 0.25,
    btMoonshotFrac: 0.4,
    // Content conventions the validator enforces (not sim constants):
    nodeBaseCost: { tech: [15, 60], process: [20, 70], doctrine: [10, 30], moonshot: [200, 400] },
    moonshotDefaults: {
      successBase: 0.25,
      relatedBonus: 0.06,
      maxChance: 0.85,
      keepFrac: 0.4,
      cooldownWeeks: 26,
      investorRepHit: 10,
      consumerRepHit: 3,
    },
  },
  finance: {
    startingFounderEquity: 1,
  },
  events: {
    /** Weeks a pending event may be ignored before its first choice is auto-applied. */
    autoResolveWeeks: 4, // placeholder
  },
  world: {
    startEra: 1,
    /** Number of eras (era arrays above have this length). */
    eraCount: 6,
    macroNoise: {
      /** Weekly AR(1) persistence of the macro noise term (0..1). */
      persistence: 0.95, // placeholder
      /** Std-dev of the weekly shock. */
      sd: 0.01, // placeholder
      /** Hard clamp on |noise|. */
      maxAbs: 0.15, // placeholder
    },
  },
  history: {
    /** Length of the weekly sparkline buffers (5 years). */
    maxWeeks: 260,
  },
  log: {
    maxEntries: 200,
  },
};

export type Balance = typeof BALANCE;

// Placeholder multipliers; tuned in M6. salaryMult scales market salaries (asks + the pay benchmark),
// quitChanceMult scales the weekly quit roll.
export const DIFFICULTY: Record<Difficulty, DifficultyMods> = {
  story: {
    startingCashMult: 1.6,
    researchCostMult: 0.8,
    marketDemandMult: 1.2,
    rivalAggressionMult: 0.7,
    eventSeverityMult: 0.7,
    salaryMult: 0.9,
    quitChanceMult: 0.6,
  },
  normal: {
    startingCashMult: 1,
    researchCostMult: 1,
    marketDemandMult: 1,
    rivalAggressionMult: 1,
    eventSeverityMult: 1,
    salaryMult: 1,
    quitChanceMult: 1,
  },
  hard: {
    startingCashMult: 1,
    researchCostMult: 1.15,
    marketDemandMult: 0.9,
    rivalAggressionMult: 1.25,
    eventSeverityMult: 1.2,
    salaryMult: 1.05,
    quitChanceMult: 1.2,
  },
  brutal: {
    startingCashMult: 0.8,
    researchCostMult: 1.3,
    marketDemandMult: 0.8,
    rivalAggressionMult: 1.5,
    eventSeverityMult: 1.4,
    salaryMult: 1.1,
    quitChanceMult: 1.4,
  },
};
