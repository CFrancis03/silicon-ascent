// All tunable numbers for the simulation, nested by system. Systems read these via ctx.balance /
// ctx.diff (never by importing this file), so tests and the balance harness can inject overrides.
// Values marked "placeholder" are M0 skeleton numbers to be set by their system's spec and tuned in M6.
// Era arrays are indexed [era - 1].
import type { DefeatReason, Difficulty, DifficultyMods, Discipline, FollowOn, MacroEpisodeParams, MacroLevels, ModifierKey, RivalArchetype, Role, RoundId, VictoryPath } from '../sim/types';

/** Per-era hiring mix: relative weight of each role in a freshly generated candidate pool. */
type RoleWeights = Record<Role, number>;

/** Behaviour numbers of one rival archetype (docs/specs/rivals.md §5 `arch`). */
export interface RivalArchBalance {
  startCapShare: number;
  capSpeed: number;
  startAwareness: number;
  sovX: number;
  startProducts: number;
  risk: number;
  rdX: number;
  devX: number;
  salesX: number;
  mktRevFrac: number;
  opexRevFrac: number;
  paidRpFrac: number;
  quality: number;
  priceMult: number;
  copyPriceMult: number;
  minMarkup: number;
  maxProducts: number;
  planWeeks: number;
  obsDiscount: number;
  headStart: number;
  startCash: number;
  warCut: number;
  priceWar: number;
  poach: number;
  copy: number;
  patent: number;
  offer: number;
  absorb: number;
  enterBest: number;
  crowdAversion: number;
  marginHunt: number;
  ownPlatform: boolean;
  raiseChance: number;
  acqPremium: number;
  /** Rival-to-rival: another rival may absorb it (and its failure may hand it to a buyer). */
  acquirable: boolean;
  /**
   * M30 D6 (design-m30-a.md §3): the player may buy it (acquireRival, distressed-sale offers). Separate from
   * `acquirable` so the rival world keeps its rules.
   */
  playerAcquirable: boolean;
  /** Takes a minority investor: the player may buy a strategic stake (M27 §1.2, midlate-game.md). */
  stakeable: boolean;
  /** Raises prices toward ref × monetizePrice once it dominates its pools (Blitzscaler). */
  monetize: boolean;
  disc: Record<Discipline, number>;
  rep: { consumer: number; enterprise: number; investor: number };
  /**
   * M39 D3 (m39-living-market.md §D3): ceiling on the rival's capacity as a share of world weekly spend (was the global
   * rivals.capMaxShare 0.15: without it the survivors of era 1 each grew to 40–80% of world spend; market.md §5.11 puts
   * a strong company at 2–6%). Off = 0.15 for every archetype.
   */
  capMaxShare: number;
  /** M39 D3: ceiling on the rival's scale (R&D, development, sales; was the global rivals.scaleMax 2.5). Off = 2.5 for all. */
  scaleMax: number;
  /** M39 D1: weight as the fast follower of an uncontested player product (0 = never follows). */
  follow: number;
  /** M39 D1: the categories it follows into: any, b2b (category.b2b), hardware or software (category.kind). */
  followOn: FollowOn;
}

/** Terms of one funding round (docs/specs/finance.md §5 `rounds`). minRevenue: annual $ × scale. */
export interface FundingRoundBalance {
  maxSell: number;
  minRep: number;
  minRevenue: number;
  stepUp: number;
  targetWeeks: number;
}

export const BALANCE = {
  time: {
    /** Calendar date of tick 0 (a Monday). Fixed by docs/specs/architecture.md. */
    epoch: { year: 1978, month: 1, day: 2 },
    /** First tick of 2045-01-02 (67 years × 52.18 weeks). Reaching it without a victory is a loss. */
    endTick: 3496,
    weeksPerQuarter: 13,
    weeksPerYear: 52,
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
    /**
     * M30 E2 (design-m30-b.md §2): weeks over which the company's pay level (salaries, asks, rent, overhead) climbs
     * linearly from the previous era's wageIndex to the new one after an era change (it was a step).
     */
    wageRampWeeks: 52,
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
    /**
     * Past the span, seat k of a team is worth G(k) − G(k−1), G(k) = k × min(1, c/k)^coordExp (held-fixes.md A4).
     * M28 chunk D: 0.6 → 0.67. Seats let the best members of a mixed team work at full weight, which lifted the big
     * research labs (Hard SaaS +24 pp, AI +13 pp on 100 runs vs the old uniform rule); 0.67 takes back about half.
     */
    coordExp: 0.67,
    engineerResearchEff: 0.5,
    engineerPassiveRp: 0.1,
    designerPassiveRp: 0.25,
    dataRpWeight: 0.35,
    dataRef: 1_000,
    computeEraGate: 5,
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
    /**
     * M28 A1 (held-fixes.md): from computeUnlockEra until a rent/own compute feature is researched, compute is bought
     * for you (no throttle) at this × computeRentPrice.
     */
    computeBundledMult: 1.5,
    /**
     * M29 D1 (held-fixes.md A1 handoff): on the week compute can first be bought, the bundled compute becomes rented
     * units worth the same weekly money (bundled × computeBundledMult), capped at desired demand and never below this
     * × desired demand, so a hosted product is not left with no compute. The bill can rise at the handoff only up to
     * this × demand × rent (when less than this / computeBundledMult of demand was served).
     */
    computeHandoffMinFrac: 0.1,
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
    /**
     * Fulfillment roles (ops, sales, support) staff the capacity that gates revenue (market.md §5.6b), so
     * Ops (hardware ships through it) is weighted 2 from era 1, and every pool holds at
     * least `minFulfillmentCandidates` of them.
     */
    roleWeights: [
      { engineer: 5, researcher: 2, designer: 1, sales: 1, marketing: 1, support: 1, manager: 1, ops: 2 },
      { engineer: 5, researcher: 2.5, designer: 1.2, sales: 1, marketing: 1.1, support: 1, manager: 1.2, ops: 2 },
      { engineer: 5, researcher: 3, designer: 1.4, sales: 1, marketing: 1.2, support: 1, manager: 1.4, ops: 2 },
      { engineer: 5, researcher: 3.5, designer: 1.6, sales: 1, marketing: 1.3, support: 1, manager: 1.6, ops: 2 },
      { engineer: 5, researcher: 4, designer: 1.8, sales: 1, marketing: 1.4, support: 1, manager: 1.8, ops: 2 },
      { engineer: 5, researcher: 4.5, designer: 2, sales: 1, marketing: 1.4, support: 1, manager: 2, ops: 2 },
    ] satisfies RoleWeights[],
    /** Every candidate pool holds at least this many ops/sales/support candidates (when it has room). */
    minFulfillmentCandidates: 1,
    /**
     * Playtest M38 #1: the opening pool (createGame, every scenario and difficulty) holds at least `minEngineers`
     * engineers of skill at most `engineerMaxSkill`, so the tutorial's and the garage goal's "hire an engineer" can be
     * done in week 0 at an ask the starting cash covers. The first engineer drawn counts (its skill is capped); when
     * none is drawn, the last free slots before the fulfillment minimum go to engineers.
     */
    openingPool: { minEngineers: 1, engineerMaxSkill: 60 },
    /** Playtest M38: a candidate or scenario hire whose name is already taken (staff, pool) is redrawn up to this many times, then numbered. */
    nameRedraws: 5,
    /**
     * M28 A3: with no queued research, a new researcher (or engineer without a specialty) joins the discipline of the
     * top-revenue live product's kind.
     */
    kindResearchFocus: { hardware: 'hardware', software: 'software', service: 'networking' } satisfies Record<'hardware' | 'software' | 'service', Discipline>,
    /** M28 A5: standing pay and rehire policies (People screen; off by default). */
    policies: {
      /** Pay floor bounds, as a fraction of market salary. */
      payFloorMin: 0.8,
      payFloorMax: 1.2,
      /** A raise lands this much above the floor (so it is not re-raised by drift next week). */
      payHeadroom: 0.02,
      /** Auto-rehire offers only to candidates asking at most this × their market salary. */
      rehireMaxPayRatio: 1.15,
      /** …and only while profitable after the hire, or with at least this many weeks of runway. */
      rehireRunwayWeeks: 26,
      /** A vacancy unfilled this long is dropped. */
      rehireWaitWeeks: 13,
    },
    /**
     * M39 F1 recruiting drive (m39-living-market.md §F1): `startRecruitingDrive(kind)` pays cost[kind] × eraScale(E)
     * (1978 $) and, for `weeks`, refreshes the candidate pool every `refreshWeeks` with `extra` more candidates of the
     * kind's roles (null = any, by the era's role weights), skill mean + skillAdd, ask × askMult and ramp + rampAdd
     * weeks. Another drive can start `cooldownWeeks` after one ends. Off: cost huge (nobody can pay) or weeks 0.
     */
    drive: {
      weeks: 8,
      refreshWeeks: 2,
      cooldownWeeks: 26,
      cost: { stars: 40_000, bootcamp: 20_000 },
      stars: { extra: 3, skillAdd: 15, askMult: 1.3, rampAdd: 0, roles: ['researcher', 'engineer', 'designer'] as Role[] | null },
      bootcamp: { extra: 8, skillAdd: -10, askMult: 0.85, rampAdd: 4, roles: null as Role[] | null },
    },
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
    /**
     * M39 F2 overflow lanes (m39-living-market.md §F2): after the slots are filled, a discipline with no active node
     * whose bank is ≥ openFrac × its cap (bankCapWeeks × max(rate, bankCapFloor)) runs its first startable queued node
     * in a lane until that node completes or leaves the queue. At most `max` lanes. openFrac > 1 = off.
     * Chunk 2 tuning (80 Hard runs, seed 1, with earnings.callMinSurprise 0.05): the spec's 0.75 gave hardware 60 /
     * platform 61 / SaaS 50 / moonshot 43 (spread 18.8 pp); 1.0 (only full banks) gave 56 / 53 / 41 / 55 (15.0 pp).
     */
    lanes: { openFrac: 1.0, max: 5 },
    /**
     * M39 E2 moonshot grant (m39-living-market.md §E2): `fundMoonshot(nodeId, amount)` from era minEra buys progress on
     * a queued, startable moonshot at max(premium × the contract-research pay price, valueFrac × company value / cost)
     * per RP; lifetime grants per node ≤ maxFrac × its cost. Off: minEra 99.
     */
    grant: { minEra: 5, premium: 6, valueFrac: 0.5, maxFrac: 0.3 },
    /**
     * M30 D15 contract research (design-m30-b.md §1): a standing weekly budget buys RP from outside labs, directed by
     * your own research staff. RP = maxMult × R × (1 − exp(−S / (maxMult × R × p0))) with R the in-house RP and p0 =
     * premium × what a skill-50 researcher's RP costs in salary: the first dollar buys at p0, and the labs can at most
     * add maxMult × your own RP, however much you spend. Opens in era minEra.
     * M30 balance round 1: minEra 3 → 4, premium 1.5 → 3, maxMult 1 → 0.3. At maxMult 1 the strategy bots bought a
     * third of all their RP from era 3 and Hard read HW 65 / PL 48 / SaaS 88 / AI 83 (60 runs); the price never binds
     * once a company is rich (a hardware bot spends ~$5M a week against $50B–$1T of cash), so the ceiling sets the
     * strength. 0.3 keeps the labs worth ~+20–27% RP; era 4 is where Hard's idle cash piles up ($5.9B → $74B).
     * M35 (m35-leftovers.md part A): priced on company size too. p0 = max(pay price, size price), size price =
     * halfCeilingShare × annual revenue / (weeksPerYear × maxMult × R × ln 2): spending halfCeilingShare of annual
     * revenue a year buys half the ceiling, 2× that buys three quarters, whatever R is. A small research shop still
     * pays the pay price; a giant pays a share of its revenue.
     */
    contract: { minEra: 4, premium: 3, maxMult: 0.3, halfCeilingShare: 0.03 },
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
  // docs/specs/market.md §4, §7 (development). Era arrays indexed [era - 1].
  products: {
    /** Dev/design points per out-unit of engineer/designer output. */
    dpPerOut: 10,
    /** Brooks's law: work × n^(−brooksAlpha × M('brooksOverhead')) for a team of n engineers. */
    brooksAlpha: 0.25,
    debtDragK: 1.0,
    modeSpeed: { rush: 1.35, normal: 1, polish: 0.75 },
    modeDebt: { rush: 2.5, normal: 1, polish: 0.7 },
    modeQuality: { rush: -8, normal: 0, polish: 10 },
    debtPerDP: 0.01,
    paydownRate: 0.08,
    /** Dev-point scale of a category's/component's era of origin. */
    devEraMult: [1, 1.6, 3, 7, 16, 40],
    qualityCostBase: 0.5,
    /** QP needed for full design coverage = devRequired × designRatio. */
    designRatio: 0.15,
    qualityFloor: 0.6,
    debtQualityK: 10,
    qualityTargetMin: 10,
    qualityTargetMax: 100,
    /** Launched quality is clamped to [qualityMin, qualityMax]; utilities use quality / qualityMax. */
    qualityMin: 1,
    qualityMax: 100,
    /** Launch reputation: launchRep × (quality − pool average) / launchRepScale, clamped to ±launchRepMax. */
    launchRep: 2,
    launchRepScale: 50,
    launchRepMax: 5,
    /** Pool average quality used when nothing else of the category is on the market. */
    launchRefQuality: 50,
    migrationFrac: 0.7,
    updateFrac: 0.25,
    updateFreshness: 0.5,
    updateQuality: 3,
    /** An update can lift quality at most this far above the quality target. */
    updateQualityHeadroom: 10,
    maintDebtFrac: 0.0005,
    redesignLoss: 0.3,
    maxProducts: 20,
    priceCooldown: 4,
    launchWeeks: 8,
    declineFreshness: 0.25,
    declineRel: 0.6,
    /** Lifecycle 'growth' while the target-share EMA rises by more than this fraction per week. */
    growthRiseFrac: 0.002,
    /**
     * M39 B2 (m39-living-market.md §B): the lifecycle label follows revenue. Two EMAs of a live product's weekly
     * revenue (sales + platform fees): revFast (fastA, ~13 weeks) and revSlow (slowA, ~52 weeks). After launchWeeks:
     * growth if revFast ≥ revSlow × (1 + band), decline if revFast ≤ revSlow × (1 − band), else maturity. Staleness is
     * its own badge ("Outdated", F/F_ref < declineRel). enabled false = the old freshness / feature / share rule.
     */
    stage: { enabled: true, fastA: 0.133, slowA: 0.038, band: 0.05 },
    /**
     * M39 B3 Milk (setMilk): marketing forced to 0, no maintenance debt, updates refused; freshness decays freshMult ×
     * faster and users churn churnMult × faster. Turning it off refuses updates for exitWeeks more.
     */
    milk: { freshMult: 2, churnMult: 1.5, exitWeeks: 13 },
    /**
     * M39 B3 Remaster (remaster): swap in newer components for workFrac × their full dev points; freshness 1, users and
     * awareness kept; quality capped at the product's quality target; the work's tech debt × debtMult. The version
     * becomes x.versionMinor (or the next minor past it).
     */
    remaster: { workFrac: 0.4, debtMult: 1.5, versionMinor: 5 },
    retireRep: 5,
    /** Users at which retiring costs the full retireRep. */
    retireUsersRef: 1_000_000,
    maxNameLength: 40,
  },
  // docs/specs/market.md §5, §7 (market = K). Era arrays indexed [era - 1].
  market: {
    betaFeature: 3.0,
    betaFresh: 0.6,
    freshDecay: 0.01,
    obsRate: 0.35,
    obsGrace: 0.5,
    obsFloor: 0.15,
    driftBlend: 0.5,
    offTarget: 1.0,
    adNuisance: 0.4,
    priceFloorFrac: 0.05,
    baseInsideShare: 0.5,
    /**
     * Added to every segment's outsideUtility: U0 = outsideUtility + outsideBase. Places "buy nothing"
     * relative to the inside utilities (which carry +betaFeature for the pool's best product), so a
     * barely-known garage product gets a small share (market.md §5.11 calibration).
     */
    outsideBase: 5.3,
    betaNet: 0.5,
    betaEco: 0.15,
    betaHost: 0.3,
    orphanPenalty: 1.0,
    betaSales: 0.4,
    salesRef: [5, 10, 20, 50, 120, 300],
    // awareness (§5.3, §5.5)
    awarenessMin: 0.001,
    awarenessRef: 0.3,
    awareGain: 0.1,
    awareDecay: 0.02,
    sovRef: 0.1,
    wSpend: 1.0,
    wBrand: 0.03,
    /**
     * Word of mouth. Spec value 0.5 makes it self-amplifying for small products (awareGain × wWom ×
     * share/awareness > awareDecay), so an unknown product outgrows the §11.11 bound; 0.4 keeps the gate.
     */
    wWom: 0.4,
    launchBuzz: 0.05,
    buzzWeeks: 13,
    mktPowerDollars: [500, 1e3, 3e3, 8e3, 2e4, 5e4],
    // fulfillment capacity (§5.6b): $ of weekly revenue per out-unit
    capPerOut: [12e3, 2e4, 6e4, 1.5e5, 4e5, 7.5e5],
    channelMult: { ops: 1, sales: 1.5, support: 1.2 },
    founderCap: 0.5,
    softLoad: 0.3,
    fulfillCost: { ops: 0.04, sales: 0.08, support: 0.04 },
    /**
     * Fulfilment contracts (midlate-game.md §3, player only): capacity bought per channel, $ of weekly revenue. From
     * minEra on, a channel's contracted capacity ramps toward the player's target (ramp per week, both ways), clamped
     * to maxMult × the in-house capacity; retainer is charged per $ of contracted capacity per week (opex), fee on the
     * share of a channel's realized sales that the contracts carry (in-house capacity is used first; cogs).
     * M27 chunk 2: maxMult 3 → 0.5 (spec §9 tunes it first). At 3 the Hard gate read HW 64.0 / PL 49.5 / SA 75.5 /
     * AI 80.5 (200 runs); strategy-bot scans (100 runs) gave 73/50/71/74 at 3, 61/47/69/70 at 1, 52/56/58/56 at 0.5 and
     * 51/47/49/58 at 0.25: almost all of the lift comes from the first ×0.5 at the Campus cap. The fee only bites when
     * it beats a channel's margin, and the binding gains (AI Dominance share, SaaS value) are revenue, so it stays.
     */
    contracts: {
      minEra: 2,
      maxMult: 0.5,
      ramp: 0.15,
      retainer: 0.02,
      fee: { ops: 0.12, sales: 0.15, support: 0.1 },
    },
    stockoutAlpha: 0.05,
    stockoutTolerance: 0.3,
    stockoutRep: 0.05,
    adoptRate: 0.04,
    churnRate: 0.015,
    maintenanceRate: 0.18,
    freemiumConv: 0.05,
    freemiumPriceWeight: 0.3,
    adArpuFrac: 0.5,
    adDataWeight: 0.3,
    costDecline: 0.75,
    maxFee: 0.4,
    hostIBExp: 0.7,
    feeElasticity: 2,
    rehostWeeks: 52,
    /** A raise of r loses min(1, priceRaiseChurn × r) of a subscription/freemium user stock or a licensed installed base. */
    priceRaiseChurn: 0.5,
    /** List prices are capped at maxPriceMult × the category's era refPrice (and revenue never sees more). */
    maxPriceMult: 10,
    shareEma: 0.133,
    winShare: 0.3,
    winMorale: 3,
    flopShare: 0.02,
    flopMorale: 3,
    /** Smallest drift-to-target of a segment parameter that the segmentDrift selector flags as moving (UI). */
    driftShowMin: 0.01,
    /** computePerKUser / dataPerKUser are per this many users. */
    usersPerK: 1_000,
    /**
     * M28 chunk D round 2: from economy.computeUnlockEra, the installed base of a unit-sale product in a category with
     * computePerKUser > 0 (games, wearables, robotics, licensed software) draws this × its pre-A1 need
     * (installedBase / usersPerK × computePerKUser). Billed like other compute (bundled at computeBundledMult × rent
     * until a compute feature, then part of owned/rented demand); it never caps a unit-sale product's fill.
     * 1 = the pre-A1 need (Hard hardware 48% on 100 runs at the round-1 Legacy bars; 59.5% on 200 without the rule).
     * Round 3: 1 → 1.5 with the closed bars back at 0.33 / 9e10 (Hard hardware 64.8% → 60.0% on 400 runs); 2 read
     * 61.2% on 400, so this is a weak lever and stays at 1.5.
     */
    deviceComputeMult: 1.5,
    /**
     * M39 B1 (m39-living-market.md §B): every pool's feature reference is F_ref = max(F_max in the pool, frac ×
     * F_front), F_front being the best required-slot build anyone could make from the components unlocked so far
     * (src/sim/frontier.ts). An uncontested product's features now age against the state of the art. 0 = off (F_max).
     * Balance (m39/bc): 0.8, the spec's middle (0.7–0.9). With products.stage on and service off, Hard 100 runs read
     * hardware 51% / platform 55% / SaaS 46% / AI 55% (spread 9) against M35b's 53.5 / 53.5 / 49.5 / 59.0, so no retune.
     */
    frontier: { frac: 0.8 },
    /**
     * M39 C (m39-living-market.md §C): support is a cost of serving users, not a revenue gate. User-stock products are
     * always served (compute still caps them). Their load L_ref = Σ users × revenue per user at the category's reference
     * price; the in-house team covers capIn of it (as the old support capacity), the rest (share o) is outsourced:
     * service cost = base × revenue + over × M('serviceOverflowCost') × o × L_ref (cogs), churn × (1 + churnK × o), and
     * consumer reputation drains stockoutRep × max(0, o − stockoutTolerance) a week. Support contracts are retired.
     * base replaces fulfillCost.support. enabled false = the old support gate and contracts.
     * Balance (m39/bc, Hard 100 runs): over 0.6 → 0.9 moved only SaaS (82% → 70%; Market Cap reads profit); platform and
     * hardware win on revenue and share, which outsourced users book at any over. Kept at 0.6 so the dear-outsourcing
     * twist (M('serviceOverflowCost') 1.6) prices an outsourced user at break-even (0.6 × 1.6 + base 0.04 = 1.0 of its
     * reference revenue); at 0.9 it is a loss (1.48) and an idle Bazaar run goes bankrupt in 40 weeks. The bars carry the rest.
     */
    /** shareInHouse: only the in-house-served share of a support product's revenue counts toward segment shares and
     * hosted revenue (Dominance, Legacy); false = all served revenue counts. Tried once at the old Hard bars (100 runs):
     * hardware 52% / platform 21% / SaaS 86% / AI 51% (fp 01d6e20919d767aa): platform overshoots down and SaaS (Market
     * Cap reads value, not shares) still needs its bar, so the bars carry C and this stays off. */
    service: { enabled: true, base: 0.04, over: 0.6, churnK: 0.5, shareInHouse: false },
  },
  // docs/specs/rivals.md §5 (rivals = B). Era arrays indexed [era - 1]. Money knobs marked "× scale" are
  // 1978 dollars, multiplied by eraScale(E) = wageIndex[E] × unitSizeByEra[E].
  rivals: {
    emaAlpha: 0.077,
    shareFastA: 0.25,
    shareSlowA: 0.03,
    /** Rival $ per unit of output vs the player's salary cost (offices, management, benefits). */
    costOverhead: 1.25,
    /** Aggregate Brooks's-law efficiency of a rival's whole engineering org. */
    aggBrooks: 0.6,
    overheadFrac: 0.15,
    /** Reference strong-company RP/week and DP/week per era (× ramp through the era). */
    refRp: [2, 7, 40, 225, 1000, 4800],
    refDp: [40, 80, 200, 700, 2300, 7500],
    refStartFrac: 0.4,
    /** Revenue share of world spend at which a rival has scale 1. */
    refShare: 0.05,
    scaleExp: 0.35,
    scaleMin: 0.4,
    cutRunwayWeeks: 26,
    minAusterity: 0.3,
    raiseRunway: 26,
    raiseWeeks: 78,
    distressRunway: 8,
    fireSaleMult: 0.6,
    bankruptWeeks: 8,
    bankCapWeeks: 26,
    minWeeks: 4,
    copyDiscount: 0.4,
    minDevWeeks: 13,
    maxDevParallel: 2,
    execBase: 0.85,
    qualityNoise: 4,
    priceNoise: 0.05,
    refreshGain: 0.2,
    updateFresh: 0.4,
    retireShare: 0.01,
    /** A product must be live this long before it can be retired for low share. */
    retireMinWeeks: 52,
    monetizeShare: 0.35,
    monetizePrice: 1.0,
    monetizeLerp: 0.02,
    warDrop: 0.25,
    undercut: 0.1,
    warWeeks: 26,
    warCooldown: 52,
    warMinRunway: 26,
    poachBase: 0.001,
    poachMinSkill: 70,
    poachPool: 5,
    poachOffer: 1.4,
    /** Offer premium per unit of rival competence above 1: amount = mkt × (poachOffer + poachCompOffer × (comp − 1)). */
    poachCompOffer: 0.15,
    /** Poach target weight = skill × (1 − loyalty/100) × max(poachPayFloor, poachPayRef − salary/mkt). */
    poachPayFloor: 0.2,
    poachPayRef: 1.3,
    poachCooldown: 104,
    /** rpBoost gained per skill point of a star the rival hires away. */
    poachRpGain: 0.002,
    rpBoostDecay: 0.02,
    rpBoostMin: -0.5,
    hitShare: 0.2,
    hitMinWeeks: 8,
    copyWeeks: 26,
    copyQuality: 0.9,
    copyQualityMax: 95,
    copyCooldown: 26,
    /** Live rival products recompute obsolescence-adjusted dims/unit cost when eraF moved this much. */
    dimsEraStep: 0.02,
    suitWeeks: 4,
    /** × scale */
    suitMin: 5_000,
    suitCooldown: 208,
    offerMinFrac: 0.02,
    offerMaxFrac: 0.4,
    offerCooldown: 208,
    buyCashFrac: 0.5,
    threatGrowth: 0.4,
    threatShare: 0.15,
    absorbCooldown: 104,
    bestShareMin: 0.25,
    grudgeRef: 50,
    grudgeDecay: 0.01,
    grudgeMax: 100,
    grudge: { undercut: 5, poach: 15, declineOffer: 20, winSuit: 10, overtake: 5 },
    /**
     * M27 §1.4 front-runner pressure (midlate-game.md): from era minEra, aggr × (1 + pressure) with
     * pressure = max × clamp((lead − from) / (1 − from), 0, 1), lead = the player's best hold (or victory moonshot)
     * fraction, written by the victory step and read by the rivals the next tick.
     */
    frontRunner: { minEra: 5, from: 0.25, max: 0.75 },
    repLerp: 0.01,
    repShareK: 30,
    /** Rivals founded together plan `planStagger` weeks apart (nextPlanTick = tick + planStagger × order). */
    planStagger: 3,
    /** Pools a rival picks from when entering (rng.weighted among the best `topPools` by score). */
    topPools: 3,
    /**
     * M18 (rivals.md §3.6 b′): at a full portfolio a rival retires its weakest non-platform product to enter a
     * category of a listed kind it strongly prefers (catPref ≥ prefMin) that opened at most eraLag eras ago and
     * it doesn't sell yet.
     */
    rotate: { prefMin: 0.9, eraLag: 1, kinds: ['hardware'] as string[] },
    /**
     * M39 D1/D2 (m39-living-market.md §D): a player product that sells ≥ minRev × eraScale a week with no live or
     * in-development rival product in its category for `weeks` weeks in a row draws a fast follower (argmax of
     * arch.follow × max(catPref, prefFloor) × (1 + grudge / grudgeRef)); it ships round(leadWeeks / (M('rivalCopySpeed')
     * × competence)) weeks later and is announced (rival_follow_announce). Lock in the channel: lockCostWeeks × the
     * product's weekly revenue, the entrant launches at awarenessMin, the product gets +lockUtility in its target pool for
     * lockWeeks after the entrant's launch. Pay them to stay out: payoffWeeks × weekly revenue to the rival, entry
     * cancelled, no follow by that rival for payoffCooldown weeks (not offered by the archetypes in noPayoff).
     * weeks 0 = off (no follows).
     */
    follow: {
      weeks: 26,
      /** × eraScale(era) */
      minRev: 2_000,
      prefFloor: 0.3,
      leadWeeks: 26,
      lockUtility: 0.3,
      lockWeeks: 52,
      lockCostWeeks: 6,
      payoffWeeks: 26,
      payoffCooldown: 104,
      noPayoff: ['openCollective'] as RivalArchetype[],
    },
    entrantsPerEra: 2,
    extraAlive: 1,
    entrantTechFrac: 0.5,
    entrantFrac: 0.5,
    entrantQualityMult: 0.9,
    capHeadroom: 1.1,
    capGrowth: 0.03,
    capShrink: 0.01,
    capMinShare: 0.0005,
    capChannelMult: 1.2,
    /**
     * Lever for the AI path: > 0 lets rivals race for victory moonshots in the last era (chance per plan ×
     * arch.risk). A victory moonshot a rival completes no longer wins the game for the player.
     */
    moonshotAttemptChance: 0,
    /** At most this many rival offers wait for the player at once (more are dropped). */
    maxPendingOffers: 3,
    /** Recent rival moves kept for the UI feed. */
    movesKept: 60,
    /** Selector bands: runway (weeks) below distressed/tight; cash ≥ richCash × scale is "rich". */
    cashBands: { distressedWeeks: 13, tightWeeks: 52, richCash: 2e6 },
    /** Threat score = overlap (Σ rival share in your live products' pools) + grudge/grudgeRef × grudgeWeight + hostility; levels ≥. */
    threat: { grudgeWeight: 0.25, hostilityWeight: 0.3, medium: 0.25, high: 0.6, severe: 1.0 },
    entrantWeights: [
      { incumbent: 1, fastFollower: 2, blitzscaler: 1, openCollective: 1, hardwareTitan: 2 },
      { incumbent: 1, fastFollower: 2, blitzscaler: 1, openCollective: 1, hardwareTitan: 2 },
      { incumbent: 0, fastFollower: 2, blitzscaler: 3, openCollective: 2, hardwareTitan: 1 },
      { incumbent: 0, fastFollower: 2, blitzscaler: 3, openCollective: 1, hardwareTitan: 2 },
      { incumbent: 1, fastFollower: 2, blitzscaler: 3, openCollective: 2, hardwareTitan: 1 },
      { incumbent: 1, fastFollower: 2, blitzscaler: 3, openCollective: 2, hardwareTitan: 2 },
    ] satisfies Record<RivalArchetype, number>[],
    extraArchetypeWeights: { incumbent: 0, fastFollower: 2, blitzscaler: 2, openCollective: 1, hardwareTitan: 1 } satisfies Record<
      RivalArchetype,
      number
    >,
    playerPoach: { feeWeeks: 8, premium: 2.2, skill: 72, skillSd: 5, lifeWeeks: 2, rpLoss: 0.05, cooldown: 13 },
    /** Per-archetype behaviour (startCash × scale × rivalCashMult; disc sums to 1; rep = drift anchors). */
    arch: {
      incumbent: {
        startCapShare: 0.06, capSpeed: 0.7, startAwareness: 0.4, sovX: 0.25, startProducts: 2,
        risk: 0.2, rdX: 1.2, devX: 1.0, salesX: 2.0, mktRevFrac: 0.05, opexRevFrac: 0.5, paidRpFrac: 1, quality: 70, priceMult: 1.15,
        copyPriceMult: 1, minMarkup: 1.4, maxProducts: 10, planWeeks: 26, obsDiscount: 0.25, headStart: 6, startCash: 2e6,
        warCut: 0.2, priceWar: 0.3, poach: 1.0, copy: 0, patent: 0.02, offer: 0.02, absorb: 0.3, enterBest: 1.0, crowdAversion: 0.2,
        marginHunt: 0, ownPlatform: true, raiseChance: 0, acqPremium: 0.4, acquirable: true, playerAcquirable: true, stakeable: true, monetize: false,
        disc: { hardware: 0.3, software: 0.3, networking: 0.2, data: 0.1, design: 0.1 },
        rep: { consumer: 50, enterprise: 70, investor: 60 },
        capMaxShare: 0.22, scaleMax: 3.0, follow: 0.3, followOn: 'b2b',
      },
      fastFollower: {
        startCapShare: 0.008, capSpeed: 1.2, startAwareness: 0.1, sovX: 0.15, startProducts: 1,
        risk: 0.4, rdX: 0.8, devX: 1.3, salesX: 1.0, mktRevFrac: 0.08, opexRevFrac: 0.4, paidRpFrac: 1, quality: 60, priceMult: 0.9,
        copyPriceMult: 0.8, minMarkup: 1.15, maxProducts: 8, planWeeks: 13, obsDiscount: 0.4, headStart: 2, startCash: 1e5,
        warCut: 0.15, priceWar: 0.5, poach: 0.6, copy: 0.35, patent: 0, offer: 0, absorb: 0, enterBest: 2.0, crowdAversion: 0,
        marginHunt: 0.3, ownPlatform: false, raiseChance: 0.02, acqPremium: 0.2, acquirable: false, playerAcquirable: true, stakeable: true, monetize: false,
        disc: { hardware: 0.3, software: 0.3, networking: 0.2, data: 0.1, design: 0.1 },
        rep: { consumer: 40, enterprise: 30, investor: 40 },
        capMaxShare: 0.12, scaleMax: 2.2, follow: 1.0, followOn: 'any',
      },
      blitzscaler: {
        startCapShare: 0.01, capSpeed: 3, startAwareness: 0.15, sovX: 0.6, startProducts: 1,
        risk: 0.9, rdX: 0.6, devX: 1.2, salesX: 1.0, mktRevFrac: 0.7, opexRevFrac: 0.5, paidRpFrac: 1, quality: 55, priceMult: 0.6,
        copyPriceMult: 0.7, minMarkup: 0, maxProducts: 6, planWeeks: 13, obsDiscount: 0.25, headStart: 2, startCash: 3e5,
        warCut: 0.25, priceWar: 0.6, poach: 1.2, copy: 0.1, patent: 0, offer: 0, absorb: 0, enterBest: 1.5, crowdAversion: 0,
        marginHunt: 0.5, ownPlatform: false, raiseChance: 0.05, acqPremium: 0.1, acquirable: false, playerAcquirable: true, stakeable: true, monetize: true,
        disc: { hardware: 0.05, software: 0.35, networking: 0.25, data: 0.2, design: 0.15 },
        rep: { consumer: 45, enterprise: 20, investor: 55 },
        capMaxShare: 0.15, scaleMax: 2.5, follow: 0.6, followOn: 'any',
      },
      openCollective: {
        startCapShare: 0.008, capSpeed: 0.8, startAwareness: 0.15, sovX: 0.03, startProducts: 1,
        risk: 0.3, rdX: 0.9, devX: 0.8, salesX: 0.2, mktRevFrac: 0.02, opexRevFrac: 0.3, paidRpFrac: 0.3, quality: 48, priceMult: 0.4,
        copyPriceMult: 0.2, minMarkup: 1.0, maxProducts: 6, planWeeks: 26, obsDiscount: 0.25, headStart: 3, startCash: 2e4,
        warCut: 0, priceWar: 0, poach: 0.4, copy: 0.15, patent: 0, offer: 0, absorb: 0, enterBest: 0.5, crowdAversion: 0,
        marginHunt: 1.0, ownPlatform: false, raiseChance: 0, acqPremium: 0, acquirable: false, playerAcquirable: false, stakeable: false, monetize: false,
        disc: { hardware: 0.1, software: 0.4, networking: 0.25, data: 0.15, design: 0.1 },
        rep: { consumer: 40, enterprise: 35, investor: 10 },
        capMaxShare: 0.08, scaleMax: 2.0, follow: 0.4, followOn: 'software',
      },
      // M15: quality 76 → 72 (hardware bot lever, bots.md §6; legacy.minThirdParty 0.7 also costs it wins).
      hardwareTitan: {
        startCapShare: 0.02, capSpeed: 1, startAwareness: 0.25, sovX: 0.25, startProducts: 1,
        risk: 0.5, rdX: 1.0, devX: 1.0, salesX: 1.0, mktRevFrac: 0.1, opexRevFrac: 0.35, paidRpFrac: 1, quality: 72, priceMult: 1.3,
        copyPriceMult: 1, minMarkup: 1.5, maxProducts: 8, planWeeks: 26, obsDiscount: 0.2, headStart: 4, startCash: 5e5,
        warCut: 0.1, priceWar: 0.1, poach: 0.8, copy: 0, patent: 0.03, offer: 0.015, absorb: 0.15, enterBest: 0.8, crowdAversion: 0.3,
        marginHunt: 0, ownPlatform: true, raiseChance: 0, acqPremium: 0.5, acquirable: true, playerAcquirable: true, stakeable: true, monetize: false,
        disc: { hardware: 0.45, software: 0.15, networking: 0.2, data: 0.05, design: 0.15 },
        rep: { consumer: 60, enterprise: 50, investor: 55 },
        capMaxShare: 0.18, scaleMax: 2.8, follow: 0.3, followOn: 'hardware',
      },
    } satisfies Record<RivalArchetype, RivalArchBalance>,
  },
  // docs/specs/finance.md §5 (B). Money knobs marked "× scale" are 1978 $ × eraScale(era).
  finance: {
    startingFounderEquity: 1,
    // --- company value (§3 7d) ---
    baseMultiple: 4.5,
    growthWeight: 0.8,
    growthAdjMin: 0.6,
    growthAdjMax: 2.5,
    /**
     * Quarters over which the growth premium phases in before revQ holds a full year (M25 F11): weight 0 with
     * revQKept − 1 − this quarters of history, 1 with a full year, linear week by week between. Without it the
     * premium switched on at full weight in one week (company value ×2.5, then back).
     */
    growthPhaseInQuarters: 2,
    repAdjMin: 0.7,
    repAdjMax: 1.3,
    marginWeight: 0.5,
    marginAdjMin: 0.6,
    marginAdjMax: 1.3,
    /**
     * M27 §2 (midlate-game.md): a public company's cash above excessCashYears × annual revenue (the "working cash")
     * counts at excessCashWeight in the market cap; cash up to it counts 1×. Private marks and rivals count all cash 1×.
     * 1 = no excess rule. Sentiment never multiplies cash.
     */
    excessCashYears: 1,
    excessCashWeight: 0.75,
    /** × scale */
    floorBase: 150_000,
    techValue: 0.05,
    productValue: 0.25,
    minValue: 1,
    revenueAlpha: 0.077,
    /** revQ holds this many quarter closes (YoY growth needs 5). */
    revQKept: 5,
    /** Closed quarters kept in finance.quarters. */
    quartersKept: 8,
    /** The player's net margin for the valuation = Σ netIncome / Σ revenue over this many closed quarters. */
    marginQuarters: 4,
    // --- funding rounds (§4); minRevenue is annual $ × scale ---
    rounds: {
      angel: { maxSell: 0.15, minRep: 0, minRevenue: 0, stepUp: 1.5, targetWeeks: 78 },
      seed: { maxSell: 0.2, minRep: 15, minRevenue: 0, stepUp: 2.0, targetWeeks: 78 },
      seriesA: { maxSell: 0.25, minRep: 25, minRevenue: 150_000, stepUp: 2.0, targetWeeks: 104 },
      seriesB: { maxSell: 0.22, minRep: 35, minRevenue: 600_000, stepUp: 1.8, targetWeeks: 104 },
      seriesC: { maxSell: 0.18, minRep: 45, minRevenue: 2e6, stepUp: 1.6, targetWeeks: 104 },
      seriesD: { maxSell: 0.15, minRep: 50, minRevenue: 6e6, stepUp: 1.5, targetWeeks: 104 },
    } satisfies Record<RoundId, FundingRoundBalance>,
    minRoundGap: 26,
    termSheetWeeks: 4,
    termNoise: 0.1,
    /**
     * Playtest M38 #25: a term sheet's pre-money noise is clamped to ±this (2 × termNoise), so the Finance card can show
     * the full range a sheet can offer (fundingOptions offerMinRaise / offerMaxRaise).
     */
    termNoiseMax: 0.2,
    minRaiseFrac: 0.25,
    /** × scale */
    pitchCost: 2_000,
    roundFee: 0.03,
    declineRep: 2,
    declineCooldown: 13,
    upRoundRep: 2,
    downRoundRep: 5,
    downRoundPressure: 10,
    downRoundDilutionMult: 1.3,
    downRoundMorale: 3,
    // --- investor targets (§3 7e) ---
    targetHitRep: 4,
    targetMissRep: 10,
    targetHitRelief: 10,
    targetMissPressure: 25,
    // --- IPO & stock (§3 7d/7f, §4); minRevenue and publicCost × scale ---
    ipo: {
      minEra: 2,
      minRevenue: 1e7,
      minRep: 25,
      minMacroValuation: 0.75,
      floatMin: 0.1,
      floatMax: 0.3,
      discount: 0.9,
      fee: 0.07,
      pop: 1.1,
      sharePrice: 20,
      publicCost: 5_000,
      /** M28 C14 stock splits (display only): at a quarter close, while the shown price ≥ at, split ratio-for-1. */
      split: { at: 1000, ratio: 10 },
    },
    sentimentRevert: 0.02,
    stockVol: 0.02,
    sentimentMin: 0.4,
    sentimentMax: 2.5,
    /** Earnings surprise s moves sentiment by exp(K × clamp(s)): K = surpriseK for a miss, surpriseKBeat for a beat (M27 §4). */
    surpriseK: 2.0,
    surpriseKBeat: 1.0,
    surpriseClamp: 0.5,
    niWeight: 1.0,
    earningsMissPressure: 12,
    earningsBeatRelief: 4,
    /** Investor reputation lost on an earnings miss / gained on a beat. */
    earningsMissRep: 3,
    earningsBeatRep: 2,
    missRef: 0.1,
    /**
     * M39 E1 earnings calls (m39-living-market.md §E1): the street reaction runs every quarter, but the call itself
     * queues only when |surprise| ≥ callMinSurprise or at the fiscal-year close (quarterIndex % callEveryQuarters = 0).
     * Sandbagging: finance.sandbag counts Conservative answers in a row; a beat moves sentiment by
     * exp(surpriseKBeat × s × sandbagMult^max(0, sandbag − sandbagFree)), and each Conservative beyond sandbagFree costs
     * sandbagRep investor rep. Off: callEveryQuarters 1, sandbagMult 1, sandbagRep 0.
     * Chunk 2 tuning (80 Hard runs, seed 1, SaaS bot): the spec's callMinSurprise 0.1 left the street's default bar on
     * most quarters and SaaS fell 51% → 28% (yearly calls alone 70% → 43% with lanes on); 0.05 → 50%; callEveryQuarters 2
     * → 44%. The UI's standing answer still stops the game only from a 10% surprise (src/ui/earningsPolicy.ts).
     */
    earnings: { callEveryQuarters: 4, callMinSurprise: 0.05, sandbagFree: 2, sandbagMult: 0.7, sandbagRep: 1 },
    /**
     * Default guidance (M27 §4, finance.md 7f): the street expects growth per quarter
     * gExp = clamp(anchor[E] + trust × (g4 − anchor[E]), min, max), g4 = trailing (≤ 4-quarter) growth per quarter of
     * the revenue EMA at the closes; anchor = the world's per-quarter growth by era (market.md §2). For the first
     * ipoGraceQuarters closes after the IPO (the honeymoon) expectations are ipoGuide × trend.
     */
    guidance: {
      anchor: [0.05, 0.06, 0.06, 0.05, 0.04, 0.01],
      trust: 0.5,
      min: -0.1,
      max: 0.08,
      ipoGraceQuarters: 2,
      ipoGuide: 0.95,
    },
    lossQuarterPressure: 3,
    publicLossMult: 2,
    maxBuybackFrac: 0.05,
    /** Sentiment × this per buyback. */
    buybackSentiment: 1.01,
    /**
     * M30 L3 investor relations (design-m30-a.md §2), public companies only: each week spend = min(budget, cash), paid
     * outside net income; level += (target ≥ level ? rise : decay) × (target − level) with target = 1 − exp(−(spend /
     * revenueEma) / refFrac); the valuation multiple × (1 + maxLift × level). The budget is capped at maxRevenueFrac
     * of weekly revenue.
     */
    investorRelations: { maxLift: 0.06, refFrac: 0.02, rise: 0.04, decay: 0.04, maxRevenueFrac: 0.1 },
    // --- board (§3 7g) ---
    pressureDecay: 0.15,
    maxPressure: 100,
    controlEquity: 0.5,
    ultimatumAt: 80,
    ultimatumCooldown: 52,
    lowRunwayWeeks: 13,
    lowRunwayPressure: 0.5,
    // --- loans (§4, covenants §3 7f); minCredit × scale ---
    loans: {
      baseRate: 0.08,
      riskSpread: 0.08,
      publicDiscount: 0.02,
      minRate: 0.02,
      terms: [52, 156, 260],
      minCredit: 10_000,
      creditMult: 0.5,
      publicCreditMult: 1.5,
      prepayPenalty: 0.02,
      covenantCashWeeks: 13,
      covenantDebtToRevenue: 2.0,
      waiverFee: 0.01,
      breachPressure: 15,
      breachRep: 5,
      callAfterBreaches: 2,
      callWeeks: 13,
    },
    // --- M&A (§4) ---
    mna: {
      premiumGrudge: 0.2,
      fairPremium: 0.3,
      overpayRep: 10,
      distressDiscount: 0.6,
      /** A rival with less runway than this (weeks) sells at distressDiscount. */
      distressRunwayWeeks: 13,
      maxStockFrac: 0.5,
      antitrustBlockShare: 0.7,
      antitrustEventShare: 0.5,
      integrationRetention: 0.5,
      integrationAttrition: 0.01,
      integrationMinFrac: 0.05,
      integrationSeveranceWeeks: 13,
      integrationDebtFrac: 0.3,
      integrationMorale: 3,
      startups: {
        minEra: 2,
        perQuarter: 1,
        maxDeals: 3,
        rpShare: 0.1,
        rpWeeks: 26,
        premium: 1.5,
        lifeWeeks: 13,
        /** A deal offers 1..maxNodes nodes among the `candidates` cheapest startable ones of its discipline. */
        maxNodes: 2,
        candidates: 5,
        /** winsLosses lost per startup bought. */
        morale: 1,
        /**
         * M27 §1.3 (L18): price = max(rule price, valueFrac × company value × rpRate / max(1, player RP + rpRate)), so a
         * startup that adds x% to your research costs at least valueFrac × x% of your company.
         */
        valueFrac: 0.5,
      },
      /**
       * M27 §1.2 strategic stakes in rivals (stakeable archetypes): bought in `step` slices up to `max`, at
       * frac × rival value × (1 + premium + premiumGrudge × grudge / grudgeMax); sold at frac × value × (1 − sellDiscount).
       * From `seatAt` a board seat clamps the rival's grudge to ≤ seatGrudgeCap every tick.
       */
      stakes: { step: 0.05, max: 0.45, premium: 0.1, sellDiscount: 0.1, seatAt: 0.15, seatGrudgeCap: 20 },
      buyoutPremium: 0.25,
      /** price = valuation × (1 + buyoutPremium × investorRep / buyoutRepRef). */
      buyoutRepRef: 50,
      peDiscount: 0.9,
      offerWeeks: 8,
      buyoutCooldown: 52,
      solicitRep: 3,
      solicitMorale: 2,
    },
  },
  // docs/specs/events-eras.md §5 (events = B). Content bounds for the validator live in tools/validate/events.ts.
  events: {
    /** Weeks a pending event may be ignored before its first choice is auto-applied. */
    autoResolveWeeks: 4,
    /** Random events fire at least this many weeks apart (counted from the last fire, not the resolution). */
    minRandomGap: 6,
    /** Cap on the combined weekly chance that some random event fires. */
    maxWeeklyChance: 0.1,
    /** Queued (reactive/scheduled/anchored-overflow) events waiting behind the pending one. */
    maxQueue: 6,
    /** Resolved events kept in events.history. */
    historySize: 100,
    /** A queued event not reached within this many weeks is dropped. */
    queueLifeWeeks: 8,
    /** statValue 'stars': non-founder staff at or above this skill. */
    starSkill: 80,
    /** statValue 'segmentsAbove50': segments where the player's revenue share is at least this. */
    segmentShareHigh: 0.5,
    /** M28 B6: a `users` effect on a unit-sale product is cash worth this many weeks of its gross profit per 100% (about 1 / adoptRate). */
    unitUsersWeeks: 26,
    /**
     * M28 B7: harmful flat cash from `fromEra` on costs at least |value| / ref weeks of max(revenue, burn) (value in 1978
     * dollars). M29: burn is events.eventBurn (no compute or contracts, D5); a product-scoped event measures its
     * product's revenue (L5); and one scale per event caps the floor so a choice that cost less than another before
     * the floor costs at most `dearerFrac` of it after (L4, events.eventFlatScale).
     */
    flatFloor: { fromEra: 5, ref: 20_000, dearerFrac: 0.5 },
    /**
     * M29 E14: a beneficial "weeks of burn" amount (funding offers) reads burn as at least this × eraScale (1978 $ a
     * week, about a five-person garage), so a frugal garage is not offered a few thousand dollars for 10% of itself.
     */
    fundingBurnFloor: 2_000,
    /** M28 B9: no event rolls, scheduled joins or new pending events in the last this-many weeks of the run. */
    quietEndWeeks: 8,
    /**
     * M30 D8 (design-m30-a.md §4): an event choice that sells equity for cash pays in the company value, at least this
     * share of the stake's value on every difficulty (equity sold scales with eventSeverityMult, the cash does not), so
     * content needs cash value / stake ≥ stakeSaleMinFair × the highest eventSeverityMult (validate:data checks it).
     */
    stakeSaleMinFair: 0.5,
  },
  // docs/specs/events-eras.md §5 (world = W). Era windows are [earliest, latest] start years of eras 2..6.
  world: {
    startEra: 1,
    /** Number of eras (era arrays above have this length). */
    eraCount: 6,
    /** Nominal start year of each era (calibration target for an inert player on Normal: ±1.5 years). */
    eraYears: [1978, 1985, 1995, 2005, 2015, 2025],
    eraWindow: [
      [1983, 1988],
      [1992, 1998],
      [2002, 2008],
      [2012, 2018],
      [2022, 2028],
    ] as [number, number][],
    /**
     * Fraction of an era's nodes the world must discover (next-era nodes count aheadWeight×) to advance.
     * M15: 0.6 → 0.37. The 300-node tree has ~1.5× the counting nodes per era, so 0.6 asked for 1.5× the M14
     * discoveries and eras 4–6 slipped to their window caps (era 5 at 2018, era 6 at 2027 for every bot). 0.4 keeps
     * the M14 absolute count; 0.37 also offsets slower rival discovery (rivals' cheapest-first fallback now finds old
     * cheap nodes) and puts era 4/5/6 back at the M14 ticks (balance log in PROGRESS.md).
     * M28 chunk D (held-fixes.md item 18): one entry per transition [1→2, 2→3, 3→4, 4→5, 5→6], so each era can
     * arrive near its eraYears instead of at its window minimum.
     * M30 L13 (design-m30-b.md §4): 5→6 0.37 → 0.27 (14 of 50 era-5 nodes; era-6 nodes count double). Rivals find
     * about 5 era-5 nodes by 2028, so the target is the player's; at 0.37 era 6 began at its 2028 cap in 27 of 30
     * play-test saves. 4→5 stays: contract research (D15) already brings era 5 forward.
     */
    eraTechTarget: [0.37, 0.78, 0.46, 0.37, 0.27] as number[],
    aheadWeight: 2,
    macroNoise: {
      /** Weekly AR(1) persistence of the macro noise term (0..1). */
      persistence: 0.95,
      /** Std-dev of the weekly shock. */
      sd: 0.01,
      /** Hard clamp on |noise|. */
      maxAbs: 0.15,
    },
    /** Weekly fraction of the gap to the target macro levels closed in normal times / bubbles, and in recessions. */
    macroLerp: 0.04,
    crashLerp: 0.15,
    /** Levels in normal times. */
    normalLevels: { demand: 1, valuation: 1, rateAdd: 0, credit: 1 },
    recession: {
      /** Weekly chance of a random recession (× difficulty recessionChanceMult) once the cooldown has passed. */
      chance: 0.0025,
      cooldownWeeks: 260,
      meanWeeks: 52,
      sdWeeks: 13,
      minWeeks: 26,
      maxWeeks: 104,
      levels: { demand: 0.88, valuation: 0.7, rateAdd: 0.02, credit: 0.6 },
    },
    /** Anchored macro episodes, in the order they are tried (ids referenced by src/data/eras.ts and event data). */
    episodes: {
      dotcom: {
        era: 3, window: [1997, 1999] as [number, number], startChance: 0.01,
        bubbleWeeks: 130, bubble: { demand: 1.1, valuation: 1.9, rateAdd: -0.01, credit: 1.3 },
        bustWeeks: 104, bust: { demand: 0.82, valuation: 0.45, rateAdd: 0.01, credit: 0.6 },
      },
      creditCrunch: {
        era: 4, window: [2007, 2009] as [number, number], startChance: 0.01,
        bubbleWeeks: 0, bubble: null as MacroLevels | null,
        bustWeeks: 78, bust: { demand: 0.8, valuation: 0.55, rateAdd: 0.04, credit: 0.35 },
      },
      crypto: {
        era: 5, window: [2017, 2021] as [number, number], startChance: 0.008,
        bubbleWeeks: 78, bubble: { demand: 1.05, valuation: 1.5, rateAdd: -0.005, credit: 1.2 },
        bustWeeks: 52, bust: { demand: 0.95, valuation: 0.7, rateAdd: 0.02, credit: 0.8 },
      },
      aiBoom: {
        era: 6, window: [2026, 2032] as [number, number], startChance: 0.006,
        bubbleWeeks: 156, bubble: { demand: 1.08, valuation: 1.4, rateAdd: 0, credit: 1.2 },
        bustWeeks: 78, bust: { demand: 0.9, valuation: 0.6, rateAdd: 0.02, credit: 0.7 },
      },
    } satisfies Record<string, MacroEpisodeParams>,
  },
  // docs/specs/victory.md §5 (victory = V, score = S). Thresholds are identical across difficulties.
  victory: {
    /** Victories are checked in this order (after defeats). */
    order: ['moonshot', 'marketCap', 'dominance', 'legacy'] as VictoryPath[],
    /** progress = w × min(1, metric) + (1 − w) × min(1, weeks / hold). */
    progressMetricWeight: 0.8,
    marketCap: {
      /**
       * Company value ($) to hold. M15: 5.6e13 → 7.0e13 (the SaaS bot sells security_suite and keeps its R&D budget; PROGRESS.md).
       * M15-E: 7.0e13 → 6.2e13 (the per-key STACK_CAP cut the new SaaS doctrines: Customer Success, Defense in Depth,
       * Modular Services, Augment Workers; SaaS fell from 50% to 34% on 80 runs with no other change).
       * M16: 6.2e13 → 7.0e13 (host families let rival SaaS apps pool on the SaaS bot's cloud SKUs: SaaS 47.5% → 57.5%
       * on 80 runs with no other change; 200-run Hard 56.5% at 6.6e13, 47% at 7.0e13).
       * M18: 7.0e13 → 7.2e13 (with rotation limited to hardware, no Incumbent SaaS rush in era 5: SaaS 54% on 80 runs).
       * M27 chunk 1 (street: cash outside sentiment, excess cash 0.75×, §4 expectations): 7.2e13 → 3.84e13, re-derived
       * (midlate-game.md §2 pass 0): with the Market Cap win disabled, 87 of 200 Hard SaaS runs (seed 1) held ≥ 3.84e13
       * for 13 public era-6 weeks (`marketCapHeld13`), the M25 gate's SaaS Market Cap share (43.5%).
       * M27 chunk 2 (fulfilment contracts, maxMult 0.5): 3.84e13 → 4.5e13, re-derived the same way per difficulty (win
       * disabled, 200 SaaS runs, seed 1): held ≥ 4.5e13 by 45.5% Hard / 71.0% Normal / 19.5% Brutal (at 3.84e13 the
       * gates would read ~58 / 83 / 50: SaaS left its band). After the bots' contract deadband fix, 4.5e13 gave Normal
       * SaaS 76.8% on 400 runs (over 75), so 4.5e13 → 4.65e13 from a 400-run pass 0 at that commit: held by 72.0%
       * Normal / 17.5% Brutal (Hard 40.5% on the 200-run pass 0), the centre of the Normal cap and the Brutal floor.
       * M30 balance round 1: 4.65e13 → 6.1e13. Contract research and the earlier era 6 (L13) give the SaaS bot about
       * three more years of era 6: Hard SaaS 85% at 4.65e13 (60 runs); with the win disabled, 51 of 100 Hard SaaS runs
       * held ≥ 6.0e13 for 13 public era-6 weeks; 6.0e13 read 58.5% on 200 runs, so 6.1e13 for margin under 60.
       */
      threshold: 6.1e13,
      holdWeeks: 13,
      requirePublic: true,
      minEra: 6,
      /** Progress metric multiplier while private when requirePublic. */
      privateProgressMult: 0.5,
    },
    /**
     * M15: share 0.5 → 0.45 (hardware and moonshot bots, which hold 3–4 of the 5 segments at timeout).
     * M17: holdWeeks 78 → 104 trims the AI bot's Dominance fallback (only the AI bot wins Dominance often; see moonshot).
     * M27 chunk 2: share 0.45 → 0.5 (spec §9's per-path knob after maxMult): contracts serve the AI bot's capped
     * segments, so its Dominance fallback doubled (Normal AI 81% on 100 runs at maxMult 0.5); at 0.5, 68.5% (200 runs).
     */
    /**
     * M35 (m35-leftovers.md part B): the hold is a credit clock, not a run of weeks. Each week it moves by
     * clamp(1 + (x − 1) / band, −maxFade, maxRate) weeks, x = the 5th-best qualifying share ÷ the bar (fewer than
     * `segments` qualifying → x = 0), floored at 0; the path is won when it reaches holdWeeks. At x = 1 it runs at
     * 1 week a week (the old rule at the bar), at 1 + band or more at maxRate, at 1 − band it pauses, below it drains.
     * M35 balance: band 0.1 → 0.15 (the spec's fallback): at 0.1 the Hard AI bot lost 3.5 pp per 0.02 of
     * dominanceBarMult (62 / 56 / 52 / 48% at 1.06 / 1.10 / 1.12 / 1.14, costMult 4.0, 200 runs); at 0.15, 1.5 pp
     * (64.5 / 61.5 / 58.5% at 1.06 / 1.10 / 1.14).
     */
    /**
     * M39 D4 (m39-living-market.md §D4): `arm` starts the clock on market position. From minEra the arming count rises
     * by 1 a week (to arm.weeks) while x ≥ arm.margin and resets below it; until it reaches arm.weeks the credit may
     * drain but not grow. arm.weeks 0 = off (the M35 clock from minEra).
     * Shipped off (minEra 5, arm.weeks 0): on (minEra 4, margin 0.8, 26 weeks) the AI bot won the same 40 Hard runs by the
     * same paths (median win tick 2778 vs 2774); the bots' fifth segment reaches 0.8 of the bar only in era 6, after the
     * era gate, so the labs gap comes from the position reached, not from when the clock starts.
     */
    dominance: { share: 0.5, segments: 5, holdWeeks: 104, minSegmentFrac: 0.04, minEra: 5, band: 0.15, maxRate: 2, maxFade: 2, arm: { margin: 0.8, weeks: 0 } },
    /**
     * Applied by research to victory moonshots only (cost × costMult, success chance + chanceAdd).
     * M15: costMult 2.5 → 1.85 (purchasedCount +8% and era 6 ~140 ticks later than M14 make the path dearer).
     * M15-E: 1.85 → 1.6 (the per-key STACK_CAP cut Precision Lines, Automate Roles and Data-Driven Design; the AI bot
     * fell from 45% to 37.5% on 80 runs with no other change).
     */
    // M16: costMult 1.6 → 1.7 (AI bot 58% → 51.5% on 200 Hard runs, after the Legacy re-tune; victory.md §10).
    // M17: chanceAdd -0.15 → -0.22 (with dominance holdWeeks 78 → 104: the platform bot researches sw_3d_engine again
    // and won 36.5% on 200 Hard runs, 15.0 pp under the AI bot's 51.5%; costMult 1.8 only moved AI wins to Dominance).
    // M18: costMult 1.7 → 1.75, chanceAdd -0.22 → -0.26 (AI bot 54-57% on 80 runs once rival phones moved the field).
    // M30 balance round 1: costMult 1.75 → 2.8, chanceAdd -0.26 → -0.36 (contract research and the merged part A rules
    // put the AI bot at 63–73% on Hard). A dearer moonshot mostly moves the AI bot's wins to Dominance (costMult 2.4 →
    // 2.8 → 3.2: 63 → 58.5 → 57% on 200 runs, with Hard dominanceBarMult 1.04), so the Dominance bar does the rest.
    // M35: costMult 2.8 → 4.0. The softer Dominance hold lifted the Hard AI bot to 74.5% (Dominance 75 of 200); a
    // higher bar alone took Dominance under 10% of strategy wins (bar 1.16, costMult 2.8: AI 56.5%, Dominance 24, moonshot
    // 68), so the dearer moonshot moves its wins to Dominance (bar 1.10: costMult 3.6 → 59.0%, 4.0 → 56.0%, 4.4 → 53.5%).
    moonshot: { minEra: 1, costMult: 4.0, chanceAdd: -0.36 },
    /**
     * M15: minThirdParty 0.5 → 0.7 (platform bots' third-party revenue share rose from a median peak of 0.76 to 0.91).
     * M15-E (victory.md §3, §9): new minEcosystem = $1e11 a year of third-party revenue on the player's platforms (EMA):
     * the shares saturated the week era 5 opened, so every Legacy win landed at era 5 + hold (~2000). The ecosystem
     * grows with the world, so it sets the timing; holdWeeks 175 → 117 and share 0.85 → 0.8 keep the win rates
     * (a longer hold or a higher bar costs the hardware bot, whose ecosystem peaks at ~$120B in era 5).
     * M16 (victory.md §10): host families keep rival games on the hardware bot's phone line longer, so share 0.8 → 0.65,
     * minThirdParty 0.7 → 0.6, holdWeeks 117 → 143, minEcosystem 1e11 → 1.7e11 move hardware and platform Legacy
     * wins to a median ≥ ~2,500 at about the same win rates (share 0.5 would hand the AI bot ~15 Legacy wins).
     * M18 (victory.md §12): rival smartphones from era 4 give the platform bot's app store mobile hosts (platform
     * 37% → 69% on 80 runs), so minThirdParty 0.6 → 0.72 (its binding term); share 0.65 → 0.68 trims the AI bot's
     * incidental cloud/model Legacy; minEcosystem 1.7e11 → 1.45e11 and holdWeeks 143 → 156 for hardware, whose
     * lost runs peak just under the bar while its wins stay at a median ≥ 2,450.
     * M27 chunk 2 (fulfilment contracts serve hardware and platform hits; Brutal platform 40.5% → 50%, average 38.6%):
     * minThirdParty 0.72 → 0.75 (platform's binding term; spec §9 after the §5 bot gate, which moved nothing) and
     * minEcosystem 1.45e11 → 1.6e11 (the hardware timing term): Brutal 200-run strategy scan HW 35.5 / PL 42.0 /
     * SaaS 18.0 / AI 41.5 (average 34.25).
     * M27 chunk 3 (claim grudge, stakes and buyer-priced startups cost the platform bot ~8 pp on every difficulty;
     * Hard spread 15.5, Normal 20.5): minThirdParty back to 0.72, the pre-chunk-2 value.
     */
    legacy: {
      share: 0.68,
      holdWeeks: 156,
      /**
       * M28 chunk D: 0.72 → 0.75 (back to the chunk 2 value; Hard platform 62% → 51% on 100 runs). Round 2: 0.75 → 0.73
       * (third-party weeks are the platform bot's binding term on every difficulty; Hard platform 50% → 57%). Round 3:
       * 0.73 → 0.74 with integrated share 0.52 → 0.54 (Hard platform 54.5% → 49.5% on 200 runs; hardware 60.0% → 59.0%
       * on 400).
       */
      minThirdParty: 0.74,
      minHostedFrac: 0.09,
      minEra: 5,
      // M39 chunk 3 (B + C + D combined): 1.6e11 → 1e11. Aging products and fast followers shrank the software sold on the
      // hardware bot's devices, and the floor is in dollars while Brutal's market is 0.65× the size: it was the only
      // missing term in most Brutal hardware losses (Brutal hardware 13% → 18% at 1.1e11, 20% at 1e11 and at 9e10; Hard
      // hardware +1 pp; 100 runs). It also lifts the Brutal platform bot 46% → 51%, which Brutal's third-party bar takes back.
      minEcosystem: 1e11,
      /**
       * M19 Integrated Legacy (victory.md §13): a player who owns `doctrine` (Vertical Integration) needs `share` and
       * `minThirdParty` instead of the bars above, and `firstPartyWeight` × its own software sold on its own platforms
       * counts toward the ecosystem (minEcosystem). The third-party fraction still counts rivals only. Setting share and
       * minThirdParty to the bars above and firstPartyWeight = 0 restores the M18 rule.
       */
      // M28 chunk D: integrated share 0.5 → 0.55 and closed deviceShare 0.25 → 0.33, minEcosystem 6e10 → 9e10. Unit
      // sales and installed bases draw no compute after A1, so the hardware bot's devices lost their compute bill
      // (Hard hardware +28 pp; Closed Legacy won 31 of 33 runs that took it). Round 2: device installed bases draw compute
      // again (market.deviceComputeMult), so the bars ease back toward M27: integrated share 0.55 → 0.52, closed
      // deviceShare 0.33 → 0.3 and minEcosystem 9e10 → 8e10 (Hard hardware 48% → 57% on 100 runs). Round 3: closed back
      // to 0.33 / 9e10 with deviceComputeMult 1.5, then integrated share 0.52 → 0.54 (Hard hardware 64.8% → 59.0%, 400 runs).
      // Round 4: closed minEcosystem 9e10 → 1e11 (the ecosystem floor binds the hardware bot; Hard hardware 59.0% → 56.2%).
      // M39 chunk 3 (B + C + D combined; Hard hardware 30.0% on 200 runs, the other three 45.5–46.5%): integrated
      // minThirdParty 0.68 → 0.62 and closed minEcosystem 1e11 → 9e10. On Hard the hardware bot's open runs miss only
      // the third-party bar (Hard's legacyThirdPartyMult 1.1 holds the platform bot, which never takes Vertical
      // Integration) and its closed runs only the ecosystem floor. 100 Hard runs: 33% → 42%; by doctrine, Vertical ×
      // Open 22% → 44%, Vertical × Walled Garden 48% → 58% (73% at 7e10, 94% at 5e10: too sure a win).
      integrated: { doctrine: 'hw_vertical_integration', share: 0.54, minThirdParty: 0.62, firstPartyWeight: 1 },
      /**
       * M20 Closed Legacy (victory.md §14): a player who owns `doctrine` (Walled Garden) and integrated.doctrine wins
       * Legacy by holding `deviceShare` of world device (console + smartphone) revenue (EMA) while software on its
       * devices (own + rivals') earns `minEcosystem` a year; the share and third-party bars drop. deviceShare 1 = off.
       */
      closed: { doctrine: 'sw_walled_garden', deviceShare: 0.33, minEcosystem: 9e10 },
    },
    /**
     * M27 §1.1 era milestones (midlate-game.md): in eras fromEra..toEra each path has a target for the era; holding
     * it holdWeeks in a row marks it met, and claiming it banks bankPerClaim[path] (holds, threshold, moonshot cost)
     * at the price of claimGrudge on every active rival. `shadow` (calibration pass 0) tracks the metrics and the
     * met status but refuses claims, so nothing is banked.
     */
    milestones: {
      fromEra: 2,
      toEra: 4,
      holdWeeks: 13,
      claimGrudge: 10,
      bankPerClaim: { marketCap: 0.03, dominance: 0.07, legacy: 0.07, moonshot: 0.04 } satisfies Record<VictoryPath, number>,
      /**
       * Targets, eras fromEra..toEra (index era − fromEra); null = no milestone that era (status `skipped`).
       * Calibrated by chunk 3 pass 0 (midlate-game.md §1.6): 200 Hard runs in shadow mode (strategy bots, seed 1,
       * fingerprint 16e713143f040642) on chunk 2's economy. Each target is the calibration bot's median *best value
       * held 13 weeks* in that era (the milestone's own test, so about half its runs earn it), not the end-of-era
       * value: marketCap ↔ saas held 0 / 2.39 / 6.51 (no bot is public in era 2, so no era-2 milestone);
       * dominance ↔ hardware held 0 / 0 / 0 (one or two segments are the smallest reachable goals; 17% met 2 in era 3);
       * legacy ↔ platform held 0.01 / 0.87 / 0.27 (era 2 bimodal, 30% met 0.5, so 0.4; ×0.96 for chunk 2's
       * minThirdParty 0.72 → 0.75); moonshot ↔ moonshot held 4.76 / 5.67 / 6.88 (every bot out-researches the
       * reference rival about 5×, so the spec's 1.0–1.5 starting values were met by all).
       */
      targets: {
        marketCap: [null, 2.4, 6.5],
        dominance: [1, 1, 2],
        legacy: [0.4, 0.85, 0.27],
        moonshot: [4.8, 5.7, 6.9],
      } satisfies Record<VictoryPath, (number | null)[]>,
      shadow: false,
      /**
       * M39 E3 (m39-living-market.md §E3): a claim also deposits claimRpWeeks × this week's rpRate[d] into every bank
       * (the bank cap is skipped for that week's research step). 0 = off.
       */
      claimRpWeeks: 8,
    },
    score: {
      /** M28 C11 (held-fixes.md): victory 5000 → 15000 (any win beats any loss on the same difficulty); retired added. */
      outcomeBase: { victory: 15000, timeout: 1500, sold: 1000, fired: 500, bankruptcy: 0, retired: 1500 },
      wealthPts: 1000,
      /** $ of founder wealth for one wealthPts × log10(2). */
      wealthRef: 1e6,
      perTech: 10,
      perMoonshot: 400,
      perSegmentYearLed: 25,
      /** A segment counts as led when the player has the top share and at least this much. */
      leadMinShare: 0.3,
      legacyPeakPts: 1000,
      /** Cap on the market term. */
      marketCap: 2000,
      /** M28 C11: 100 → 500 (a 2028 win beats a 2038 win by 5,000 points). */
      perYearEarly: 500,
      scorePerLegacyPoint: 500,
      /**
       * M28 C11–C12 (held-fixes.md): a loss counts wealth + tech + market at lossWeight and its raw score is capped
       * at lossCap (below outcomeBase.victory, so any win beats any loss on the same difficulty); timeout and retired
       * add a near miss (below).
       */
      lossWeight: 0.5,
      lossCap: 9000,
      /**
       * M30 L2 (design-m30-a.md §1): timeout and retired add nearMissPts × clamp((peakProgress − nearMissFrom) /
       * (1 − nearMissFrom), 0, 1), peakProgress = the best victory path's progress reached (victory.stats.peakProgress).
       */
      nearMissPts: 1500,
      nearMissFrom: 0.5,
      /**
       * M39 A (m39-living-market.md §A): a sale's or firing's outcome points scale with the real value the company
       * grew: × m, m = clamp(log10(max(1, x)) / decades, 0, 1), x = (exit value / eraScale(era)) / meta.startValueReal.
       * decades 3: 1,000× real growth earns the full outcomeBase. scaledReasons [] = off (flat outcome points).
       */
      exit: { decades: 3, scaledReasons: ['sold', 'fired'] as DefeatReason[] },
      /**
       * M39 G (m39-living-market.md §G): a weekly sprint scores round(pts × log2(1 + calmFounderWealth / target) ×
       * (fired ? firedMult : 1)), 0 on a bankruptcy; target = scenario.sprintTarget × eraScale(start era) ×
       * DIFFICULTY.sprintTargetMult. Wealth at the target scores pts, three times it 2 × pts.
       */
      sprint: { pts: 1000, firedMult: 0.5 },
    },
    /**
     * M28 C12 Retire now: allowed from minEra once no victory path can finish before the end (victoryReach); the
     * Market Cap reach test grows today's value by capGrowth a year.
     */
    /**
     * M29 L1: shareGainPerYear is the fastest a segment, platform or device share is assumed to climb in the Retire
     * reach test (victoryReach). Generous: the largest 52-week gain in any qualifying segment over 24 Hard strategy-bot
     * runs (eras 4–6) was 0.2–0.45, with one 0.87 outlier when a segment newly qualified.
     */
    retire: { minEra: 6, capGrowth: 0.2, shareGainPerYear: 0.5 },
  },
  // docs/specs/progression.md §7 (meta = M). Content numbers (node costs/effects, lpReward, scenario lpMult)
  // live with their content.
  meta: {
    /** Cap on one stat's beneficial impact, and on the sum over stats (§3.2). */
    perStatCap: 0.15,
    totalCap: 0.15,
    /** Passive slots without slot nodes; the most a run can have (base + every slot node). */
    baseSlots: 1,
    maxPassiveSlots: 3,
    /** Modifier keys a founder-tree `mod` effect may touch (validator). */
    allowedKeys: [
      'rp.hardware', 'rp.software', 'rp.data', 'rp.all', 'fundingValuation', 'boardPressure', 'marketingEff', 'salesEff',
      'techDebtGain', 'privacyRisk', 'opsCapacity', 'moonshotCost', 'burnoutGain', 'rentCost', 'quitChance',
      'candidateSkill', 'observedDiscount',
    ] as ModifierKey[],
    /** Impact of an 'add' key = max(0, dir × v) / addScale[key] (keys missing here use 1). */
    addScale: { candidateSkill: 100, observedDiscount: 1 } as Partial<Record<ModifierKey, number>>,
    /** Impact of a start reputation bonus = Δ / repScale. */
    repScale: 100,
    /** Tick achievements are evaluated every this many weeks (pipeline step 11). */
    achievementCheckWeeks: 4,
    /** Profile: run summaries kept; started-but-uncredited run ids kept. */
    historySize: 50,
    /**
     * M39 A: a run counts toward personal bests (score, fastest win, peak value) only after this many weeks played
     * (outcome.tick − meta.startTick). 0 = off.
     */
    bestMinWeeks: 104,
    openRunsMax: 20,
    /** A broken Brutal ironman run earns LP at this difficulty's scoreMult. */
    ironmanBrokenAs: 'hard' as Difficulty,
    /** Scenario products launched this many weeks before the start tick. */
    scenarioProductAgeWeeks: 52,
    /** The start used when no scenario is given; the trait used when no loadout is given. */
    defaultScenarioId: 'garage-1978',
    defaultTraitId: 'generalist',
  },
  history: {
    /** Length of the weekly sparkline buffers (5 years). */
    maxWeeks: 260,
    /** history.market (M11): per-segment owner shares, size and player revenue, downsampled to keep saves small. */
    market: {
      /** The newest samples are kept weekly for this many weeks... */
      recentWeeks: 104,
      /** ...and older ones only every this many weeks (ticks divisible by it), for the whole run. */
      olderEveryWeeks: 4,
      /** Shares are stored as round(share × shareScale): 1000 = 0.1% steps. */
      shareScale: 1000,
      /** Money (segment size, revenue) is stored as round(moneyLogScale × log10($)) + 1: 1000 ≈ 0.23% steps. */
      moneyLogScale: 1000,
    },
  },
  log: {
    maxEntries: 200,
  },
  /** Replay log and ranked runs (docs/specs/leaderboard.md §2–§4; src/sim/replay/). */
  replay: {
    /** Replay format version (not the save version). 2 = the compact action stream of src/sim/replay/codec.ts. */
    logVersion: 2,
    /** Difficulties a ranked run may use. */
    rankedDifficulties: ['normal', 'hard', 'brutal'] as Difficulty[],
    /** Ranked seeds are integers in [1, rankedSeedMax]. */
    rankedSeedMax: 2_147_483_647,
    /** Longest founder name a ranked run accepts. */
    maxFounderNameLength: 24,
    /** Recording stops (replay = null, the run is unverifiable) after this many actions. The busiest bot records ~50k. */
    maxActions: 100_000,
    /** Size budget of a full run's log (leaderboard.md §3.5): JSON bytes and gzipped bytes (CI test; the client warns at 90%). */
    maxLogBytes: 200_000,
    maxLogGzipBytes: 50_000,
    /** setSalary is stored as a ratio to the market salary in 1/salaryRatioSteps steps (200 = 0.5%), plus a ±1 residual. */
    salaryRatioSteps: 200,
  },
  /** Weekly challenge (docs/specs/weekly-m36.md §7): rotation, mutator budget, profile bonus and validator ranges. */
  weekly: {
    /** Week 0 starts Mon 2026-12-14 00:00 UTC (Date.UTC(2026, 11, 14)); a week is 604_800_000 ms. */
    epochMs: 1_797_206_400_000,
    weekMs: 604_800_000,
    /** seedRngState input of every weekly draw; changing it gives a new rotation. */
    salt: 36,
    /**
     * The deck: each block of scenarioPool.length weeks plays every scenario once. M36 sweep (lead decision 2026-12-19):
     * cloud-2016 and frontier-2026 are out. The platform bot wins cloud-2016 87–100% on Normal and Hard with any mutator
     * budget (the 85% cap), and no strategy bot wins frontier-2026 at all, mutators or not (the 15% floor).
     */
    scenarioPool: ['garage-1978', 'beige-box-1986', 'web-1995', 'crash-2001', 'pocket-2007'],
    difficulties: [
      { id: 'normal', weight: 0.65 },
      { id: 'hard', weight: 0.35 },
    ] as { id: 'normal' | 'hard'; weight: number }[],
    twoMutatorChance: 0.5,
    /** Highest total mutator severity per difficulty. */
    severityBudget: { normal: 4, hard: 3 },
    /**
     * Per-scenario budget overrides by difficulty (lead decision 2026-12-19: late starts are tuned through their
     * mutator budget): `budget` replaces severityBudget, and only mutators of severity ≥ `minSeverity` are drawn.
     * M36 sweep: on Normal the best bot won crash-2001 (patient-capital) 88% and pocket-2007 80–84% with mild
     * severity-1 trades, so those two draw severity 2+ twists on Normal.
     */
    scenarioBudget: {
      'crash-2001': { normal: { minSeverity: 2, budget: 4 } },
      'pocket-2007': { normal: { minSeverity: 2, budget: 4 } },
    } as Partial<Record<string, Partial<Record<'normal' | 'hard', { minSeverity: number; budget: number }>>>>,
    /**
     * M39 G (m39-living-market.md §G): every weekly is a sprint of `weeks` weeks to a fixed founder-value target
     * (meta.weekly.sprint), scored by score.sprint; victory paths are off and the company can't be sold or retired.
     * weeks 0 = off (the M36 weekly: the run goes to 2045, the sprint-only twists are never drawn).
     * Crowded aisle (a mutator's start.followers): at the start each start product's category gets one rival copy at
     * the player's design and segment, quality × qualityMult, price × priceMult and awareness × awarenessMult of the
     * player's product.
     */
    sprint: {
      weeks: 520,
      /**
       * The first twist of a sprint week is drawn from the sprint-only twists that close the obvious routes (when one is
       * eligible); the second, if any, from the M36 twists only (never a second closer). false = the M36 draw.
       */
      closerFirst: true,
      /**
       * Severity a closer uses from the week's budget when the second twist is drawn (the closer is the sprint's
       * format, not a pick): with 1, Normal's budget 4 still lets Bootstrapped (3) in as the second twist.
       */
      closerBudgetCost: 1,
      /**
       * Chance of a second (M36) twist after the closer, per difficulty (replaces twoMutatorChance in sprints). Normal
       * always gets one: a closer alone moved the best bot under 10% on some Normal weeks (50 paired runs).
       */
      twoTwistChance: { normal: 1, hard: 0.5 },
      follower: { qualityMult: 1.15, priceMult: 0.8, awarenessMult: 1.2 },
    },
    /** One-time LP for a week's first qualifying finish (a victory, or at least bonusMinWeeks played). */
    bonusLp: 6,
    bonusMinWeeks: 520,
    /** Profile weekly records kept (newest weekIndex). */
    recordsMax: 104,
    /** Validator ranges. */
    mulRange: [0.6, 1.6] as [number, number],
    /** Largest |value| of an 'add' rule per key (other add keys are not allowed); brand keys are on the 0..1 utility scale. */
    addMax: { candidateSkill: 10, moraleTarget: 10, brandConsumer: 0.5, brandEnterprise: 0.5 } as Partial<Record<ModifierKey, number>>,
    startRanges: {
      cashMult: [0.5, 2],
      staffMult: [0.25, 1],
      loanFrac: [0, 1],
      techDebtAdd: [0, 40],
      rep: [-20, 20],
      equityAdd: [0, 0.2],
      rivalCashMult: [0.75, 1.5],
      ipoEraOffset: [1, 3],
      followers: [0, 1],
    } as Record<'cashMult' | 'staffMult' | 'loanFrac' | 'techDebtAdd' | 'rep' | 'equityAdd' | 'rivalCashMult' | 'ipoEraOffset' | 'followers', [number, number]>,
  },
};

/**
 * Manual revision of the sim *code* rules, hashed into the rules hash (src/sim/replay/rules.ts) with BALANCE,
 * DIFFICULTY and the game data. Bump it whenever a code change alters how a run plays out: a new season starts.
 * History: 2 = ranked runs draw from a stream keyed by the player id after the start (leaderboard.md §2.2);
 * 3 = choosePlatform scores host families (owner × host category), market.md §5 step 7 (M16);
 * 4 = rivals rotate into a strongly preferred new category at a full portfolio, rivals.md §3.6 b′ (M18);
 * 5 = Integrated Legacy: a player with Vertical Integration has its own Legacy share/third-party bars and its own
 * software on its own platforms counts toward the ecosystem, victory.md §13 (M19);
 * 6 = Closed Legacy: a player with Vertical Integration and Walled Garden wins Legacy on device share and the
 * software on its devices instead of platform share and third parties; new tracker victory.deviceShareEma, victory.md §14 (M20);
 * 7 = difficulty ease-in: a DIFFICULTY row's market-side knobs may ramp in from the Normal row over its easeInWeeks
 * (src/sim/easeIn.ts, economy.md §9), read by the tick, actions and selectors (M22);
 * 8 = createGame stores the starting era progress (no first-tick jump in segment mixes), and the valuation's
 * growth premium phases in over finance.growthPhaseInQuarters with a year-ago base that slides week by week (M25 F13, F11);
 * 9 = street (M27 chunk 1, midlate-game.md §2, §4): a public company's market cap is operating × sentiment + cash value
 * (excess cash above a year of revenue at excessCashWeight) + stakes − debt, acquisitions are booked pro forma, and the
 * street's expectations follow the market pace and your trailing growth (capped, 2-quarter IPO honeymoon, beats at
 * surpriseKBeat, no surprise without a bar);
 * 10 = fulfilment contracts (M27 chunk 2, midlate-game.md §3): per-channel contracted capacity up to
 * market.contracts.maxMult × in-house, a retainer booked as opex (burn.contracts) and a fee on contract-carried sales
 * in cogs; new action setContract.
 * 11 = mid-game race (M27 chunk 3, midlate-game.md §1): era milestones (13-week holds in eras 2–4, claims bank
 * victory progress through victoryBars and add grudge), strategic stakes in rivals (board seat, fates, stakes in the
 * company value), startup prices scaled to the buyer, and front-runner pressure on rival aggression in eras 5–6.
 * 12 = held rules fixes (M28, held-fixes.md): no compute before era 4 and bundled compute until it can be bought,
 * target-segment fallback, researcher default, seat-based coordination, staff policies (setStaffPolicy); event users
 * effects as cash on unit products, flat-cost floor, garage gate, quiet last weeks; new score weights, retire action,
 * equity log, display splits.
 * 13 = M29 part A rules fixes (held-fixes.md "M29"): the compute handoff rents what the bundle's money bought (D1);
 * Retire reach counts the segments and share still to win (L1); the late-era flat floor keeps each event's choices in
 * order and product events price that product's revenue (L4, L5); event "weeks of burn" leave out compute and
 * contracts, with a funding floor (D5, E14); research slots and the researcher default skip work that can't progress
 * or start (E1, E6); an acquisition books only the revenue of the products it keeps under the product cap.
 * 14 = M30 design fixes (design-m30-a.md, design-m30-b.md). Part A: the near miss reads the best path's progress (L2);
 * investor relations lifts the valuation multiple (L3, new action setInvestorRelations); fast followers and
 * blitzscalers can be bought and a cash deal needs the price net of the target's cash (D6); equity-for-cash event
 * choices pay in the company's value (D8).
 * Part B: contract research (new action setContractResearch, research.contract; D15), the company pay level ramps in
 * over economy.wageRampWeeks after an era change (company.wageIndex; E2), the per-difficulty dominanceBarMult (L12)
 * and the era 5→6 tech target 0.27 (L13).
 * 15 = M31 Hard SaaS balance: Hard marketCapBarMult 1 → 1.03 (the strategy bots now plan on the pay level the era-change
 * ramp ends at and trim payroll at the cut tier, so Hard SaaS early bankruptcies fell 10.5% → ~3% and its win rate rose).
 * 16 = M35 leftovers (m35-leftovers.md): contract research is priced on company size too (p0 = max(pay price, size
 * price), research.contract.halfCeilingShare), and the Dominance hold is a credit clock that runs faster over the bar,
 * pauses near it and drains below it instead of resetting (victory.dominance band, maxRate, maxFade).
 * 17 = M36 weekly challenge (weekly-m36.md): createGame applies a week's mutators (start tweaks and timed
 * `weekly:<id>` modifiers), and `meta.weekly.bans` blocks venture rounds, loans or an early listing. Normal runs
 * play exactly as before (meta.weekly = null).
 * 19 = playtest M38 sim fixes (reports/playtest-m38/report.md; 18 is the parallel balance branch's): the opening
 * candidate pool always holds an engineer of skill ≤ economy.openingPool.engineerMaxSkill (#1); queueing, reordering
 * or cancelling research moves the research slots at once, so an event resolved the same week sees the new top item
 * (#2); a term sheet's pre-money noise is clamped to ±finance.termNoiseMax (#25); a weekly run's company is named after
 * its week; candidate and scenario-staff names are unique within the company and its pool (economy.nameRedraws).
 * 20 = M39 A (m39-living-market.md §A, the week-0 sale exploit): a sale's or firing's outcome points scale with the
 * company's real growth since the start (victory.score.exit, meta.startValueReal); bests need meta.bestMinWeeks.
 * 21 = M39 E and F (m39-living-market.md §E, §F): earnings calls only yearly or on a surprise ≥ callMinSurprise, and
 * Conservative answers beyond sandbagFree cost credibility (finance.earnings); the moonshot grant (research.grant);
 * a milestone claim deposits claimRpWeeks of research (victory.milestones.claimRpWeeks); recruiting drives
 * (economy.drive); overflow research lanes for full banks (research.lanes).
 * 22 = M39 G (m39-living-market.md §G): every weekly is a 10-year sprint (weekly.sprint) to a
 * fixed founder-value target scored by victory.score.sprint; victory paths, sales and retiring are off in a sprint;
 * three sprint-only twists (dear outsourcing: contract fees × serviceOverflowCost and ops/sales contracts banned;
 * crowded aisle: a rival copy per start category; short shelf life). Normal runs play exactly as before.
 * 23 = M35b (the balance branch's "18"): event choices that sell founder equity for cash (the angel's offer, bubble,
 * bridge and defensive rounds) are not offered under a weekly "no venture rounds" twist (event stat roundsBanned); no
 * event choice hands out a loan.
 * 24 = M39 G garage closer: dear outsourcing in a sprint that starts in era 1 also keeps only
 * softwareRevenueShare (a new modifier, × booked software revenue) of software revenue (rules gain an `eras` window);
 * garage, beige and crash sprint targets lowered. Normal runs play exactly as before.
 * 25, 26 = reserved (M39b chunk 3; 25 was M39 D on its branch before the sprint merge).
 * 27 = M39 G follow-up: short shelf life loses its devSpeed upside and cuts support (× 0.6), ops (× 0.8) and sales
 * (× 0.65) deeper; dear outsourcing is not drawn on crash Hard sprints (mutator field excludeSprintHard). Normal
 * runs play exactly as before.
 * 28 = M39 G: dear outsourcing is not drawn in pocket sprints (its ops harm sank the pocket hardware route, 3.0×).
 * 29 = M39 D (m39-living-market.md §D): rivals react. A player product selling
 * ≥ rivals.follow.minRev × eraScale with no rival in its category for follow.weeks draws a fast follower and an
 * announcement (lock in the channel / pay them to stay out); rival capacity and scale ceilings are per archetype
 * (arch.capMaxShare, arch.scaleMax); the Dominance clock can be armed by market position (victory.dominance.arm,
 * §D4; shipped off).
 * 30 = M39 B and C (m39-living-market.md §B, §C): feature utility is measured against the state of the art
 * (market.frontier: F_ref = max(F_max, frac × F_front)); the lifecycle label follows revenue EMAs (products.stage);
 * Milk and Remaster (new actions setMilk, remaster; products.milk, products.remaster); support is a cost of serving
 * users, not a revenue gate (market.service: user-stock products are always served, the load beyond the in-house team
 * is outsourced at over × M('serviceOverflowCost'), churn and reputation follow the outsourced share), and support
 * contracts are retired. Save v10.
 */
export const SIM_RULES_REV = 30;

/**
 * Display-only alert knobs: they decide when the UI warns, never how a run plays out, so they sit outside BALANCE
 * and are not part of the rules hash (src/sim/replay/rules.ts hashes BALANCE, DIFFICULTY and the data).
 */
export const ALERTS = {
  /** Capacity alert wording (display only). */
  capacity: {
    /** Above this load/capacity ratio the alert says "over N× capacity" instead of a percentage. */
    displayCapX: 50,
    /** Above this ratio (past any contract limit) a contract cannot close the gap: the advice points to price, office size or staff. */
    structuralX: 10,
  },
  /**
   * M39 C service row (display only): shown when the outsourced share of support load is above minOutsourced; it
   * suggests at most maxHires support hires (and no more than the office has room for).
   */
  service: { minOutsourced: 0.05, maxHires: 10 },
  /** Board warning (finance.md §3 7g′): warn from controlEquity + equityMargin down; 'bad' under control at dangerPressure+. */
  board: {
    equityMargin: 0.05,
    dangerPressure: 50,
  },
  /** Money panel hints (finance.md §7): display only. */
  money: {
    /** Runway hint fires under this many weeks of cash at the current pace. */
    runwayWeeks: 13,
    /** Research hint: research staff cost at least this many times the revenue (and ...). */
    researchVsRevenue: 1,
    /** ... research is at least this share of all weekly outflows. */
    researchShare: 0.4,
    /** Debt hint: interest + repayments at least this share of revenue. */
    debtVsRevenue: 0.25,
    /** Weeks of revenue history averaged for the smoothed pace. */
    smoothWeeks: 8,
    /** Runway shown as "N+ yr" above this many weeks (a tiny weekly loss otherwise reads as centuries). */
    runwayCapWeeks: 520,
  },
  /** Revenue estimates (M26 M1, src/sim/demandEstimate.ts): display only. */
  estimates: {
    /** A new product's quote shows week 1 and the revenue this many weeks after launch (awareness ramp). */
    rampWeeks: 13,
  },
  /**
   * Designer default team (M26 M3): idle engineers and designers; with no idle engineer it borrows at most this many
   * engineers (highest skill) and designers from research, and the quote shows the RP/week that costs. Managers are
   * never pre-ticked (on the company team they coordinate sales, marketing, support and ops: L1).
   */
  defaultTeam: { borrowEngineers: 2, borrowDesigners: 1 },
  /**
   * Fulfilment contract advice (M27, midlate-game.md §3 UI): a channel's contract reads as "at its limit" once the
   * contracted capacity is within this fraction of the limit (the ramp approaches it smoothly).
   */
  /** partShare (playtest M38 #7): a contract offer closing less than this share of the shortfall says hires are the real fix. */
  contracts: { limitTolerance: 0.02, partShare: 0.5 },
  /** Research waste alerts (M26 M4): a full bank must be losing at least this many RP/week to raise one. */
  research: { minLostRp: 1 },
  /** People screen (M24 F5): warn when this many staff are paid under this share of the market rate. */
  people: { underpaidRatio: 0.95, underpaidCount: 2 },
  /** Rivals screen (rivals.md §9): display only. */
  rivals: {
    /** A position-change marker (up/down arrow) stays on a row this many weeks unless you leave the screen. */
    markerWeeks: 8,
    /** Smallest change in a threat part (score points) that counts as "the cause" of a move. */
    causeMin: 0.005,
  },
  /** Mid-game race UI (midlate-game.md §1.8): display only. */
  race: {
    /** Stop the clock the week an era milestone is met (the card offers the claim). */
    pauseOnMilestone: true,
    /** The front-runner pressure chip shows at or above this pressure (aggression × 1 + pressure). */
    pressureChipMin: 0.01,
  },
  /**
   * M29 fix C (E2): era cost outlook, display only. A next-era cost rise counts when the ramp is at least `minRise`
   * (0.1 = +10%); the Dashboard alert fires when the runway after it is under `alertRunwayWeeks` and the era can
   * arrive within `alertLeadWeeks`.
   */
  era: { minRise: 0.1, alertRunwayWeeks: 156, alertLeadWeeks: 156, noteLeadWeeks: 52 },
  /**
   * M29 fix C: compute, capacity, portfolio and victory-hold alerts, display only.
   * - capacityIdleLoad / capacityShortLoad: a channel at or under the first (load / capacity) while another is at or over
   *   the second raises the "staff in the wrong roles" alert.
   * - declineShare: alert when this share of live products (and at least declineMin of them) read Decline.
   * - idleResearchPauseWeeks: research idle for this many weeks stops the clock once (when "Pause when money gets tight" is on).
   * - categoryEndLeadWeeks: warn about a product category that ends with the coming era when it can arrive this soon.
   */
  m29: {
    capacityIdleLoad: 0.5,
    capacityShortLoad: 1.5,
    declineShare: 0.5,
    declineMin: 2,
    idleResearchPauseWeeks: 8,
    categoryEndLeadWeeks: 104,
    /** The disabled Retire button shows only this close to the end; further out it is one line of text. */
    retireShowWeeks: 156,
    /** A one-time notice (a lost dominated segment) stays on the Dashboard alert list this many weeks. */
    noticeWeeks: 26,
  },
  /** M28 C15 market mood chip: shown when |macro valuation − 1| ≥ showAt or a boom or bust is running. */
  /** M32 clean screens: caps for the Dashboard "Needs you now" panel and the copy budget (display only). */
  m32: {
    needsMax: 3,
    needsMaxWords: 14,
    alertMaxWords: 20,
    tooltipProseMaxWords: 25,
    breakdownLabelMaxWords: 6,
  },
  mood: { showAt: 0.05 },
  /**
   * M31 advisor (first-hour-m31.md §2, src/sim/advisor.ts), display only: survival advice with its fix as actions.
   * - watchRunwayWeeks: money causes need a loss and a runway under this (or a bankruptcy countdown).
   * - targetRunwayWeeks: a layoff, repayment or raise aims for this much runway after it.
   * - payrollMult: non-founder salaries at or over this × smoothed revenue raise the payroll item.
   * - maxFireFrac: one item lets at most this share of the non-founders go (at least one).
   * - keepUtil: sales / ops / support in a channel at or over this utilization are never proposed for a layoff.
   * - noProductWeeks: weeks from the start with nothing on sale before the no-product item.
   * - rushEtaWeeks: the first product's fix adds Rush when its ETA is over this.
   * - starterQuality: quality target of the advisor's starter design.
   * - targetUtil: an idle channel's layoff leaves the rest at about this utilization.
   * - marketingRevenueMult / marketingTargetFrac: a live product's marketing over the first × its revenue is cut to the second × revenue.
   * - thinMaxEra / thinMaxFields: up to that era, research spread over more fields than this (and than the queue uses) is "thin".
   */
  advisor: {
    maxItems: 3,
    watchRunwayWeeks: 52,
    targetRunwayWeeks: 39,
    payrollMult: 1.0,
    maxFireFrac: 0.25,
    keepUtil: 0.9,
    noProductWeeks: 26,
    rushEtaWeeks: 13,
    starterQuality: 60,
    targetUtil: 0.8,
    marketingRevenueMult: 0.5,
    marketingTargetFrac: 0.25,
    thinMaxEra: 2,
    thinMaxFields: 2,
    /** Playtest M38 #2: a slot held by a project this many weeks from done, while another bank is full, is "research stalled". */
    stallEtaWeeks: 52,
    /** M39 F3: a "Soon" item when cash ≥ idleCashYears × weeksPerYear × weekly burn, in eras ≤ idleCashMaxEra. */
    idleCashYears: 5,
    idleCashMaxEra: 3,
  },
  /**
   * M31 bankruptcy post-mortem (first-hour-m31.md §3, src/sim/postMortem.ts), display only.
   * - window / oneOffMult: the defeat summary's last-half-year window, and a week spending over oneOffMult × the median counts as a one-off.
   * - payrollMult: payroll over this × revenue counts as over-hiring; officeRentFrac: rent over this share of revenue counts as too big an office.
   * - dropFrac: revenue down this share from its 13-week peak counts as a drop; minShare: causes under this share of the total cost are dropped.
   * - ramp: weeks a product needs before its marketing is judged against its revenue (the awareness ramp).
   */
  /**
   * M39 D fast follows (m39-living-market.md §D2), display only: the Dashboard warns that rivals are eyeing a product
   * from eyeWeeks before its uncontested run reaches rivals.follow.weeks, and names an announced follower until it ships.
   */
  follow: { eyeWeeks: 8 },
  postMortem: { window: 26, oneOffMult: 3, payrollMult: 1.0, officeRentFrac: 0.1, dropFrac: 0.3, minShare: 0.1, ramp: 13, maxCauses: 3 },
  /**
   * M31 garage goals (first-hour-m31.md §4), display only. sellWeekly: the "sell" goal ($/week, era-1 dollars);
   * fundWeeks: weeks of outflow in the bank for the no-raise route of "fund"; showUntilRuns: on by default below this many finished runs.
   */
  checklist: { sellWeekly: 2_000, fundWeeks: 26, showUntilRuns: 3 },
  /**
   * M37 hooks (hooks-m37.md §5), display only.
   * - goal: the next goal bar's pace window (paceWeeks back, at least minPaceWeeks of samples), the sample ring size,
   *   how far ahead an era goal may be to be picked (eraHorizonWeeks) and the label's word cap.
   * - year: the year-end report card. No card under minWeeks played; growthRef / marginRef / shareRef are the changes
   *   that score a full part (+1); weights sum to 1; bands are the lowest score of each letter (below D is F).
   */
  hooks: {
    goal: { paceWeeks: 13, minPaceWeeks: 4, samplesMax: 26, eraHorizonWeeks: 52, maxLabelWords: 10 },
    // Retuned in M37 from the grade-spread check (reports/hooks-m37/grade-spread-normal.md): the spec's knobs gave
    // 57.6% A on Normal because bot margins run 46-87% and a 15% margin ref maxed the profit part 98% of the time.
    // #12: C starts just under 0 so a profitable flat year is mid-scale (it was D below a 43% margin)
    // (reports/yeargrade/grade-spread-normal.md).
    year: {
      minWeeks: 26,
      growthRef: 0.3,
      marginRef: 0.5,
      shareRef: 0.25,
      weights: { revenue: 0.35, profit: 0.35, share: 0.2, rank: 0.1 },
      bands: { A: 0.8, B: 0.5, C: -0.05, D: -0.25 },
    },
  },
};

export type AlertKnobs = typeof ALERTS;

export type Balance = typeof BALANCE;

// Tuned in M6; Normal and Brutal retuned in M22 (economy.md §9, reports/balance-log.md "M22"). salaryMult scales market
// salaries (asks + the pay benchmark), quitChanceMult scales the weekly quit roll, easeInWeeks phases in the market-side
// knobs from the Normal row (0 = off; must stay 0 on Hard, the tuned reference).
export const DIFFICULTY: Record<Difficulty, DifficultyMods> = {
  story: {
    startingCashMult: 1.6,
    researchCostMult: 0.8,
    marketDemandMult: 1.2,
    rivalAggressionMult: 0.7,
    eventSeverityMult: 0.7,
    salaryMult: 0.9,
    quitChanceMult: 0.6,
    rivalCount: 4,
    rivalCompetence: 0.8,
    rivalCashMult: 0.7,
    badEventChanceMult: 0.7,
    recessionChanceMult: 0.5,
    scoreMult: 0.5,
    fundingValuationMult: 1.2,
    boardPressureMult: 0.6,
    marketCapBarMult: 1,
    legacyBarMult: 1,
    legacyThirdPartyMult: 1,
    // M39 chunk 3: × both Legacy ecosystem floors (victory.legacy.minEcosystem, closed.minEcosystem); 1 = the BALANCE floors.
    legacyEcosystemMult: 1,
    // M30 L12: the Dominance share bar multiplier (design-m30-b.md §3); 1 everywhere until the balance pass.
    dominanceBarMult: 1,
    sprintTargetMult: 1,
    easeInWeeks: 0,
  },
  normal: {
    startingCashMult: 1.2,
    researchCostMult: 0.875,
    // M28 chunk D round 2: 0.825 → 0.9 (third-party revenue on the platform bot's platforms; Normal platform 56% → 64%).
    // Round 3: 0.9 → 0.95 with the Market Cap bar 1.2 → 1.25 (Normal platform 52.5% at 0.9, under Hard + 5).
    marketDemandMult: 0.95,
    rivalAggressionMult: 1,
    eventSeverityMult: 1,
    salaryMult: 1.2,
    quitChanceMult: 1,
    rivalCount: 5,
    rivalCompetence: 1,
    rivalCashMult: 1,
    badEventChanceMult: 1,
    recessionChanceMult: 0.6,
    scoreMult: 1,
    fundingValuationMult: 1,
    boardPressureMult: 1,
    // M28 chunk D round 2: 1.2 (Normal SaaS 86% → 70% with the demand step; Hard is the 1.0 reference).
    // M29 part A: 1.25 → 1.2 (Normal SaaS 59.5%, 0.5 pp over Hard + 5, after the rules-13 event prices).
    // M35: 1.2 → 1.12 with Hard's 1.03 → 0.96 (the size-priced labs cost the strategy bots ~9% of revenue; Normal SaaS 65.5%).
    // M35b (rev 21 rules, 95d4950): 1.12 → 1.08 (Normal SaaS 57.5% / 51% on seeds 1 / 2, under Hard + 5 = 54.5% on seed 2;
    // 69.5% / 59.5% at 1.08, 200 runs).
    // M39 D (rules rev 29: fast followers and per-archetype rival ceilings): 1.08 → 1.12 (Normal SaaS 75% on seed 1 at 1.08,
    // on the cap; 68% / 66% on seeds 1 / 2 at 1.12; 100 runs).
    // M39 B/C (m39/bc): served users book revenue and profit; 1.08 → 1.26 on the pre-D rules (Normal SaaS 76% at 1.23).
    // Combined with D: 1.12 → 1.3 (Normal SaaS 67.0% / 67.5% on seeds 1 / 2, 200 runs).
    marketCapBarMult: 1.3,
    // M28 chunk D round 3: Legacy hold × 0.85 (133 weeks) moved the platform bot by noise; round 4 sets it back to 1 and
    // eases the third-party bars instead (the platform bot's binding term; weaker Normal rivals earn less on its
    // platforms): 0.95 → platform 63.5%, hardware 75.5%; 0.96 → 57.5%, 69.5% (200 runs).
    // M29 part A: 0.96 → 0.95 (rules 13 moved Normal hardware to 58.0%, under Hard + 5 = 59.5%; platform 65.5%).
    // M35: 0.95 → 0.94 (Normal platform 60.5% → 65%, hardware 61.5% → 62.5%: both under Hard + 5 at 0.95).
    // M35b: 0.94 → 0.945 (Normal platform 76.5% on seed 1, over the 75 cap; 70.5% / 66% on seeds 1 / 2 at 0.945; 0.96
    // took seed 2 to 56%, under Hard + 5).
    // M39 D (rules rev 29): hold 1 → 0.9 and third-party bar 0.945 → 0.925 (fast followers take the platform bot's third-party
    // apps: Normal platform 52% on seed 1 at 1 / 0.945, under Hard + 5; 51% / 61% on seeds 1 / 2 at 1 / 0.925; 100 runs).
    // M39 chunk 3 (B + C + D combined): hold 0.9 → 0.82 (Normal hardware 48% / 45% on seeds 1 / 2 at hold 0.9 and
    // third-party bar 1.02, under the 50 floor; 100 runs).
    legacyBarMult: 0.82,
    // M39 B/C (m39/bc): 0.945 → 1.06 on the pre-D rules (served users: Normal platform 63%, hardware 58%, seed 1). Combined
    // with D: 0.925 → 0.96 (with the hold above: Normal hardware 57.0% / 59.5% and platform 67.0% / 61.0% on seeds 1 / 2,
    // 200 runs).
    legacyThirdPartyMult: 0.96,
    legacyEcosystemMult: 1,
    // M30 L12: the Dominance share bar multiplier (design-m30-b.md §3). M35: 1 → 1.12 with the softer hold and
    // moonshot costMult 4.0 (Normal AI 60.5% at 1.14, 63.5% at 1.12; Hard + 5 needs 61).
    // M35b: 1.12 → 1.14 with the AI bot's pivot by progress (Normal AI 72.5% / 68.5% on seeds 1 / 2 at 1.14; cap 75).
    // M39 B/C (m39/bc): 1.14 → 1.16 (Normal AI 57% on seed 1 at 1.21, 100 runs: under Hard + 5 = 56.5 on seed 2's
    // usual −4 pp; the M35b slope is about 1.5 pp per 0.02).
    // Combined with D: 1.14 → 1.11, with Hard's (Normal AI 57.5% / 61.5% on seeds 1 / 2, 200 runs).
    dominanceBarMult: 1.11,
    // M39 G: × the weekly sprint target (m39-living-market.md §G).
    sprintTargetMult: 1,
    easeInWeeks: 0,
  },
  hard: {
    startingCashMult: 1,
    researchCostMult: 1.15,
    marketDemandMult: 0.9,
    rivalAggressionMult: 1.25,
    eventSeverityMult: 1.2,
    salaryMult: 1.05,
    quitChanceMult: 1.2,
    rivalCount: 5,
    rivalCompetence: 1.15,
    rivalCashMult: 1.2,
    badEventChanceMult: 1.15,
    recessionChanceMult: 1.25,
    scoreMult: 1.6,
    fundingValuationMult: 0.9,
    boardPressureMult: 1.2,
    // M31 Hard SaaS: 1 → 1.03. The strategy bots stopped going bankrupt in the era-2 pay ramp (Hard SaaS 10.5% → ~3%
    // before tick 1,000), which lifted Hard SaaS to 62% at 400 runs; Normal and Brutal keep their own bars.
    // M35: 1.03 → 0.96. The size-priced labs cost the SaaS bot ~9% of revenue in eras 4–6 (Hard SaaS 52.5% → 36.5% at
    // 1.03; its median value held 13 weeks fell 3.5%); 0.96 reads 52.5% (200 runs).
    // M39 B/C (m39/bc): 0.96 → 1.13. Served users book revenue and profit (SaaS 82% at 0.96 with service.over 0.6); the
    // SaaS bot's value held 13 weeks bunches at $52–64T near the end of the run, so the bar moves it slowly: 66% at 1.04,
    // 61% at 1.07, 47% at 1.13 (100 runs).
    marketCapBarMult: 1.13,
    // M28 chunk D round 3: the Legacy hold multiplier (victoryBars legacyHoldBase); Hard was the 1.0 reference.
    // M39 chunk 3 (B + C + D combined): 1 → 0.9 (140 weeks). Aging products and fast followers break the hardware bot's
    // Legacy runs of weeks: Hard hardware 24% at 1 with third-party bar 1.12, 33% at 0.9 / 1.1 (100 runs).
    legacyBarMult: 0.9,
    // M30 balance round 1: 1 → 0.97 (Hard platform 41% on the merged M30 rules; its binding term is the third-party share).
    // M35: 0.97 → 0.98 (Hard platform 57% → 53.5%, hardware 58.5% → 57.5%: room under the 60 cap and Normal's Hard + 5).
    // M39 D (rules rev 29): 0.98 → 1.0 (Hard platform 52% → 48%, room under Normal's Hard + 5; 100 runs).
    // M39 B/C (m39/bc): 0.98 → 1.1 (bar 81.4%, integrated 74.8%). With support no longer a cap the platform bot serves
    // 4–5× the users and won 94% (Legacy 66, Dominance 28); its third-party share peaks at 0.79–0.89 in Legacy wins, while
    // half the hardware bot's Legacy wins are closed (no third-party bar). 1.03: platform 86%, hardware 55%; 1.1: 44%, 45%.
    // Combined with D: 1.0 → 1.1 (Hard platform 45.5%, 200 runs).
    legacyThirdPartyMult: 1.1,
    legacyEcosystemMult: 1,
    // M30 L12: the Dominance share bar multiplier (design-m30-b.md §3). Balance round 1: 1 → 1.04 (share 0.52): the
    // AI bot's segment shares sit on the bar (Hard AI 70.5% at 1, 67% at 1.02, 63% at 1.04 with costMult 2.4; 200 runs).
    // M35: 1.04 → 1.16 with the softer hold (band 0.15) and moonshot costMult 4.0: Hard AI 74.5% → 56% (Dominance 61 wins,
    // 13.9% of strategy-bot wins; 200 runs).
    // M39 D (rules rev 29): 1.16 → 1.08. Per-archetype rival ceilings and fast followers hold the AI bot's segment shares
    // lower, and the clock is armed by position (§D4): Hard AI 46% with Dominance 5.6% of strategy wins at 1.16; 52% and
    // 12.3% at 1.08 (100 runs).
    // M39 B/C (m39/bc): 1.16 → 1.24 (share bar 0.62): served users lifted the platform and SaaS bots' segment shares (platform
    // Dominance 28 wins, AI 57%); at 1.24 platform Dominance 10, AI 48%, Dominance 14% of strategy wins (100 runs).
    // Combined with D: 1.08 → 1.11 (Hard AI 45.5%, Dominance 28% of strategy wins; 200 runs).
    dominanceBarMult: 1.11,
    sprintTargetMult: 1.1,
    easeInWeeks: 0,
  },
  brutal: {
    startingCashMult: 1,
    // M28 chunk D round 2: 1.45 → 1.6, demand 0.8 → 0.7 and Market Cap bar 0.8 (Brutal avg 40.5% → 37%, SaaS ≥ 15%).
    // Round 3: research 1.6 → 1.75 (Brutal AI 46% → 34.5%), demand 0.7 → 0.65 and Market Cap bar 0.8 → 0.75 (the
    // ecosystem floor binds the hardware bot; the bar keeps SaaS ≥ 15%), Legacy hold × 1.4 (218 weeks).
    researchCostMult: 1.75,
    marketDemandMult: 0.65,
    rivalAggressionMult: 1.5,
    eventSeverityMult: 1.1,
    salaryMult: 1.2,
    quitChanceMult: 1.2,
    rivalCount: 6,
    rivalCompetence: 1.5,
    rivalCashMult: 1.5,
    badEventChanceMult: 1.3,
    recessionChanceMult: 1.5,
    scoreMult: 2.2,
    fundingValuationMult: 1,
    boardPressureMult: 1.4,
    // Round 4: Market Cap bar 0.75 → 0.7 (Brutal SaaS 15.0% → 21.2% on 400 runs).
    // M30 balance round 1: 0.7 → 0.75 with the threshold 6.0e13 (Brutal SaaS 46% at 0.7, 19% at 0.8; 100 runs).
    // M35: 0.75 → 0.7 with the size-priced labs (Brutal SaaS 28%; 200 runs).
    // M39 D (rules rev 29): 0.7 → 0.66 (Brutal SaaS 22% → 33% with the Legacy and Dominance moves below; 100 runs).
    // M39 B/C (m39/bc): 0.7 → 0.73 on the pre-D rules (Brutal SaaS 4% at 0.85, 27% at 0.73). Combined with D: 0.66 → 0.69.
    marketCapBarMult: 0.69,
    // M30 balance round 1: hold 1.4 → 1.45 and third-party bar 1 → 1.02 (Brutal platform 45.5% → 43.5% → 37%; 200 runs).
    // M39 D (rules rev 29): hold 1.45 → 1.3 and third-party bar 1.02 → 0.97 (Brutal average 21% with hardware 12% at the old
    // knobs; 28% with hardware 14% at 1.4 / 0.97; 100 runs).
    legacyBarMult: 1.3,
    // M39 B/C (m39/bc): 1.02 → 1.12 on the pre-D rules (the platform bot sits on this bar: platform 34% / 67% / 36% and
    // hardware 18% / 25% / 18% at 1.12 / 1.06 / 1.11, 100 runs). Combined with D: 0.97 → 1.07, then 1.09 with the
    // lower ecosystem floors (victory.legacy.minEcosystem 1e11: Brutal platform 51% at 1.07, 39% at 1.09; 100 runs).
    legacyThirdPartyMult: 1.09,
    // M39 chunk 3: the ecosystem floors are dollars a year and Brutal's market is 0.65× the size (marketDemandMult), so
    // Closed Legacy (Vertical Integration × Walled Garden) won 0 of 33 Brutal hardware runs at the Hard floors.
    legacyEcosystemMult: 0.65,
    // M30 L12: the Dominance share bar multiplier (design-m30-b.md §3). M35: 1 → 1.1 with the softer hold (Brutal AI 33%).
    // M39 D (rules rev 29): 1.1 → 1.04 with Hard's 1.16 → 1.08 (Brutal AI 22% → 32%; 100 runs).
    // M39 B/C (m39/bc): 1.1 → 1.17 on the pre-D rules. Combined with D: 1.04 → 1.11.
    dominanceBarMult: 1.11,
    sprintTargetMult: 1,
    easeInWeeks: 1040,
  },
};
