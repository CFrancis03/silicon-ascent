// Top-level game state, per docs/specs/architecture.md ("State rules").
// Plain JSON only: no classes, Maps, Sets, functions, undefined, NaN or Infinity; `null` for "none".
// Slices below are minimal M0 placeholders; each system extends its own slice (bump SAVE_VERSION in
// save.ts and add a migration whenever the shape changes).
import type { RngState } from '../rng';
import type { ModifierKey, ModifierTable } from './modifiers';
import type { BusinessModel, FeatureDim, FeatureFlag, VictoryMoonshot } from './content';
import type { FinanceState } from './finance';
import type { RunMetaState } from './meta';
import type { ReplayLog } from './replay';

export const DIFFICULTY_LEVELS = ['story', 'normal', 'hard', 'brutal'] as const;
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

export const DISCIPLINES = ['hardware', 'software', 'networking', 'data', 'design'] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export type GameStatus = 'running' | 'won' | 'lost';
export type VictoryPath = 'marketCap' | 'dominance' | 'moonshot' | 'legacy';
/** Every victory path, in a fixed order (runtime list for codecs and loops). */
export const VICTORY_PATHS = ['marketCap', 'dominance', 'moonshot', 'legacy'] as const satisfies readonly VictoryPath[];
/**
 * 'sold' = the company was sold (a scored exit; counts as a loss for balance). 'retired' = the player retired once
 * no victory path could finish (M28 C12; a scored loss at calm-market value).
 */
export type DefeatReason = 'bankruptcy' | 'fired' | 'timeout' | 'sold' | 'retired';
export type Outcome =
  | { kind: 'victory'; path: VictoryPath; tick: number }
  | { kind: 'defeat'; reason: DefeatReason; tick: number };

// --- company (docs/specs/economy.md §2) ----------------------------------------------------------
export const ROLES = ['engineer', 'researcher', 'designer', 'sales', 'marketing', 'support', 'manager', 'ops'] as const;
export type Role = (typeof ROLES)[number];

export type Assignment =
  | { kind: 'product'; productId: string } // engineers, designers, managers
  | { kind: 'research'; discipline: Discipline } // researchers; engineers (reduced eff.), designers (design only), managers
  | { kind: 'company' }; // sales/marketing/support/ops; also the "bench"

export interface Employee {
  id: string;
  name: string;
  role: Role;
  /** Founder: salary 0, cannot quit, be fired or be poached. Morale fixed at max. */
  isFounder: boolean;
  /** 1..100, float internally; the UI rounds. */
  skill: number;
  /** Engineers: hardware | software | networking. Everyone else: null (focus comes from the assignment). */
  specialty: Discipline | null;
  /** $/week, nominal current-era dollars. Indexed automatically with wageIndex × unitSize. */
  salary: number;
  morale: number; // 0..100
  burnout: number; // 0..100
  loyalty: number; // 0..100
  crunch: boolean;
  hiredTick: number;
  /** New-hire / refocus ramp: output × rampMult while > 0. */
  rampWeeksLeft: number;
  /** Burnout leave: produces nothing, still paid. */
  leaveWeeksLeft: number;
  assignment: Assignment;
  /** Tick of the last setSalary change (cooldown), null if never changed. */
  lastSalaryChangeTick: number | null;
}

export interface Candidate {
  id: string;
  name: string;
  role: Role;
  skill: number;
  specialty: Discipline | null;
  askSalary: number; // $/week
  expiresTick: number;
  /** M39 F1: extra ramp weeks when hired (a bootcamp drive's candidates); absent = 0. */
  rampAdd?: number;
}

export interface Reputation {
  consumer: number;
  enterprise: number;
  investor: number;
}

export interface ComputeState {
  owned: number; // compute units (CU)
  building: { units: number; readyTick: number }[];
  rented: number;
  /** Requested this tick (market writes it: research moonshots + hosted products). */
  demand: number;
  shortfall: number;
  /**
   * M28 A1: CU bought for you last week (from computeUnlockEra until a rent/own compute feature is unlocked; no
   * throttle, billed at computeBundledMult × rent). 0 before the compute era and once compute can be bought.
   */
  bundled: number;
}

export interface DataPool {
  amount: number;
  liability: number; // 0..100
}

export interface MoraleSummary {
  avg: number;
  min: number;
  quitsLast13w: number;
}

export interface Burn {
  salaries: number;
  rent: number;
  compute: number;
  other: number;
  /** Fulfilment contract retainer (midlate-game.md §3): Σ contracted capacity × market.contracts.retainer. */
  contracts: number;
  total: number;
}

/** One channel's fulfilment contract (midlate-game.md §3), $ of weekly revenue capacity. */
export interface ChannelContract {
  /** What the player asked for (setContract); the capacity ramps toward it. */
  target: number;
  /** Contracted capacity this week (ramped, clamped to the limit). */
  cap: number;
}

/** This tick's raw out-units per company function (market turns sales/support/ops into capacity, marketing into awareness). */
export interface CompanyFunctions {
  sales: number;
  marketing: number;
  support: number;
  ops: number;
}

/** Where a discipline's weekly RP came from (tooltips). total = (team + passive) × modMult × dataMult × computeMult. */
export interface RpSource {
  /** Research teams' output (role efficiency and coordination applied). */
  team: number;
  /** Passive RP from engineers/designers on product teams. */
  passive: number;
  /** Tech/doctrine modifiers: M('rp.<d>') × M('rp.all'). */
  modMult: number;
  /** Data pool bonus (data discipline only, else 1). */
  dataMult: number;
  /** Compute shortfall throttle (data discipline from computeEraGate, else 1). */
  computeMult: number;
  /** M30 D15: contract research RP added to this discipline (not multiplied by modifiers). */
  contract: number;
  /** (team + passive) × modMult × dataMult × computeMult + contract. */
  total: number;
}

/** M30 D15 contract research (design-m30-b.md §1): the standing budget and what it bought last week. */
export interface ContractResearchState {
  /** $/week the player is willing to spend (setContractResearch). */
  budget: number;
  /** Discipline the RP goes to. */
  discipline: Discipline;
  /** Last week: $ spent (booked by the finance step) and RP bought (in rpRate[discipline]). */
  spend: number;
  rp: number;
}

export interface CompanyState {
  name: string;
  cash: number; // $; may go negative
  /** Consecutive ticks ending with cash <= 0 (bankruptcy at bankruptWeeks). */
  negativeCashWeeks: number;
  staff: Employee[];
  candidates: Candidate[];
  nextCandidateRefreshTick: number;
  officeTier: number; // index into BALANCE.economy.officeTiers
  officeMoveWeeksLeft: number;
  /** People represented by one Employee object; lerps to unitSizeByEra. */
  unitSize: number;
  /**
   * Pay level (M30 E2): ramps toward economy.wageIndex[era] over wageRampWeeks after an era change. Salaries, asks,
   * rent and per-head overhead scale with it.
   */
  wageIndex: number;
  /** M30 D15: contract research budget and last week's spend and RP. */
  contractResearch: ContractResearchState;
  /** wageIndex × unitSize last applied to salaries (salaries are re-indexed when it changes). */
  wageScale: number;
  reputation: Reputation;
  techDebt: number;
  debtPaydownFrac: number;
  morale: MoraleSummary;
  /** Ticks of recent quits (within quitWindowWeeks), oldest first. */
  recentQuitTicks: number[];
  compute: ComputeState;
  data: DataPool;
  rpRate: Record<Discipline, number>;
  rpBreakdown: Record<Discipline, RpSource>;
  dpByProduct: Record<string, number>;
  qpByProduct: Record<string, number>;
  /** Last tick, $/week. */
  burn: Burn;
  /** Written by market (step 5). */
  revenueLastWeek: number;
  /** Written by market (step 5): cost of goods sold + platform fees paid. */
  cogsLastWeek: number;
  /** Written by market (step 5): Σ product marketing budgets. */
  marketingLastWeek: number;
  /** Fulfilment contracts per channel (midlate-game.md §3; market step 6b ramps them). */
  contracts: Record<Channel, ChannelContract>;
  /** Written by market (step 5): Σ contracted capacity × retainer, booked by finance 7a as opex (via burn.contracts). */
  contractRetainerLastWeek: number;
  /** Decaying morale event score, −20..+20. */
  winsLosses: number;
  functions: CompanyFunctions;
  debtCapacity: number;
  debtRatio: number;
  /** M28 A5: standing pay and rehire policies (off by default). */
  policies: StaffPolicies;
  /** M28 A5: jobs left by quits, waiting for auto-rehire (oldest first; only while `policies.rehire`). */
  vacancies: Vacancy[];
  /** M39 F1: the running recruiting drive (it runs while tick < untilTick), or null. */
  recruiting: RecruitingDrive | null;
  /** M39 F1: no new drive before this tick (a drive's end + economy.drive.cooldownWeeks). */
  recruitCooldownUntil: number;
}

export const DRIVE_KINDS = ['stars', 'bootcamp'] as const;
export type DriveKind = (typeof DRIVE_KINDS)[number];
/** M39 F1 recruiting drive. */
export interface RecruitingDrive {
  kind: DriveKind;
  untilTick: number;
}

/** M28 A5 (held-fixes.md): standing staff policies. */
export interface StaffPolicies {
  /** Raise anyone paid below payFloor × market salary (null = off). */
  payFloor: number | null;
  /** Refill quits automatically from the candidate pool. */
  rehire: boolean;
}

/** M28 A5: a job a quit left open (role, the leaver's assignment and salary, the week it opened). */
export interface Vacancy {
  role: Role;
  assignment: Assignment;
  salary: number;
  tick: number;
}

// --- research (docs/specs/research.md §3) ---------------------------------------------------------
export interface MoonshotRecord {
  attempts: number;
  cooldownUntil: number;
  completed: boolean;
}

export interface ResearchUnlocks {
  components: string[];
  categories: string[];
  businessModels: BusinessModel[];
  segments: string[];
  features: FeatureFlag[];
}

export interface ResearchState {
  /** nodeId → tick acquired (including starting nodes). */
  owned: Record<string, number>;
  /** techsOwned in the cost formula (excludes starting nodes). */
  purchasedCount: number;
  /** Unspent RP per discipline. */
  banks: Record<Discipline, number>;
  /** Player order. */
  queue: string[];
  /** Derived each tick: the first `slots` startable queue entries. */
  active: string[];
  /** RP spent per node; kept when dequeued. */
  progress: Record<string, number>;
  /** groupId → chosen nodeId. */
  doctrines: Record<string, string>;
  /** nodeId → groupId that locked it. */
  locked: Record<string, string>;
  moonshots: Record<string, MoonshotRecord>;
  /** nodeId → tick a rival first owned it (written by rivals). */
  observed: Record<string, number>;
  /** Cache of folded tech/doctrine modifiers; recomputed only when a node is acquired. */
  modifiers: ModifierTable;
  unlocked: ResearchUnlocks;
  /** CU requested this tick by active moonshots (market adds it to company.compute.demand). */
  computeDemand: number;
  lastBreakthrough: { nodeId: string; tick: number } | null;
  victoryMoonshot: VictoryMoonshot | null;
  /**
   * M39 F2 overflow lanes: the node each discipline runs outside the slots (null = none). A lane opens when the bank is
   * ≥ research.lanes.openFrac of its cap and the discipline has no active slot; it holds its node until the node
   * completes (or fails, for a moonshot) or leaves the queue.
   */
  lanes: Record<Discipline, string | null>;
  /** M39 E2: RP granted so far per moonshot node (fundMoonshot), capped at research.grant.maxFrac × its cost. */
  grants: Record<string, number>;
  /** M39 E3: the tick whose research step skips the bank cap (a milestone claim's research burst); −1 = none. */
  capFreeTick: number;
}

// --- products & market (docs/specs/market.md §3) ----------------------------------------------------
export const PRODUCT_STAGES = ['development', 'launch', 'growth', 'maturity', 'decline', 'retired'] as const;
export type ProductStage = (typeof PRODUCT_STAGES)[number];
export const DEV_MODES = ['rush', 'normal', 'polish'] as const;
export type DevMode = (typeof DEV_MODES)[number];
/** Fulfillment channel (market.md §5.6b): who turns demand into revenue. */
export const CHANNELS = ['ops', 'sales', 'support'] as const;
export type Channel = (typeof CHANNELS)[number];

/** One product's market outcome for the last tick (all owners). Money is $/week. */
export interface MarketResult {
  /** Units sold (one-time/licensing), after the fulfillment cap. */
  units: number;
  /** Realized revenue of the product itself (sales or user revenue + licensing maintenance). */
  revenue: number;
  /** Platform fees collected from products hosted on this one (owned by someone else). */
  feeRevenue: number;
  /** Platform fees paid to this product's host. Included in `cogs`. */
  feesPaid: number;
  /** units × unitCost + feesPaid + fulfillment cost. */
  cogs: number;
  /** Unconstrained weekly revenue (the fulfillment load before the channel's softLoad factor). */
  demand: number;
  /** 0..1 share of demand actually served by fulfillment capacity. */
  fill: number;
  /** Logit share in each segment's pool of this product's category (segments it competes in). */
  shareBySegment: Record<string, number>;
  /** Compute units the product asks for (desired users of a hosted user-stock product; 0 for unit sales). */
  computeDemand: number;
  dataGained: number;
  /**
   * M28 A2: the effective target segment: the product's target while its pool still holds the category, else the
   * segment where it sells the most this tick (null when it sells nowhere).
   */
  targetSegmentId: string | null;
  /** Share in the effective target segment's pool (0 when none). Drives the share EMA, hits/flops and word of mouth. */
  targetShare: number;
  /**
   * M39 B1: F / F_ref in the effective target pool, F_ref = max(best F in the pool, frontier.frac × the state of the
   * art); 0 when it sells nowhere. Below products.declineRel the product reads "Outdated".
   */
  featureRel: number;
}

/** A product design: everything the player chooses before development starts. */
export interface ProductDesign {
  name: string;
  categoryId: string;
  /** One unlocked, category-legal component per filled slot (required slots must be filled). */
  componentIds: string[];
  /** 10..100 */
  qualityTarget: number;
  /** $ per unit (one-time / licensing) or $ per user-year (subscription / freemium); unused for ads. */
  price: number;
  businessModel: BusinessModel;
  targetSegmentId: string;
  /** $/week, spent while the product is live. */
  marketingBudget: number;
  /** Host product (any owner's live platform) for hosted categories, else null. */
  platformId: string | null;
  devMode: DevMode;
}

/** In-flight update (or a port to another host, when `portTo` is set; or a remaster, when `remaster` is set). */
export interface ProductUpdate {
  required: number;
  progress: number;
  portTo: string | null;
  /** M39 B3: the components a remaster swaps in when it finishes (null for an update or a port). */
  remaster: string[] | null;
}

export interface ProductState extends ProductDesign {
  id: string;
  stage: ProductStage;
  /** Dev points needed to launch (recomputed when the build changes). */
  devRequired: number;
  devProgress: number;
  /** Design/quality points accumulated during development. */
  qpAccum: number;
  update: ProductUpdate | null;
  version: { major: number; minor: number };
  predecessorId: string | null;
  /** Lifetime tech debt this product added (tooltip). */
  techDebtAdded: number;
  createdTick: number;
  launchedTick: number | null;
  retiredTick: number | null;
  /** Tick of the last price change while live (price cooldown), null if never. */
  lastPriceChangeTick: number | null;
  // Live market fields (mirror MarketProduct).
  quality: number;
  /** 0..1 share of the market that even considers it (market.md §5.3). */
  awareness: number;
  /** 0..1: 1 at launch, restored by updates, decays weekly. */
  freshness: number;
  installedBase: number;
  users: number;
  /** EMA of the share in the target pool (lifecycle: growth while rising). */
  shareEma: number;
  /** The one-time "big win" morale bonus has been granted. */
  wonShare: boolean;
  last: MarketResult;
  /**
   * M39 D1 (m39-living-market.md §D1): weeks in a row this live product sold ≥ rivals.follow.minRev × eraScale with no
   * live or in-development rival product in its category (0 = contested, or under the bar).
   */
  uncontestedWeeks: number;
  /** M39 D1: the rival that last announced a fast follow of this product (null = none). */
  followedBy: string | null;
  /** M39 D2: +rivals.follow.lockUtility in its target pool while tick < lockUntil (channel locked; 0 = none). */
  lockUntil: number;
  /** M39 B2: EMAs of weekly revenue (sales + fees) while live, ~13 weeks and ~52 weeks (products.stage). */
  revFast: number;
  revSlow: number;
  /** M39 B3: milked (no marketing, upkeep or updates; ages and churns faster). */
  milk: boolean;
  /** M39 B3: after milking stops, updates are refused until this tick. */
  milkExitUntil: number;
}

/** The market-side shape. Player products are mapped into it each tick; rivals store theirs in it. */
export interface MarketProduct {
  id: string;
  /** 'player' or a rival id. */
  ownerId: string;
  categoryId: string;
  targetSegmentId: string;
  /** Feature scores, obsolescence-adjusted this tick (rivals compute them with `obsFactor`). */
  dims: Record<FeatureDim, number>;
  quality: number;
  price: number;
  businessModel: BusinessModel;
  platformId: string | null;
  marketingBudget: number;
  awareness: number;
  freshness: number;
  installedBase: number;
  users: number;
  /** Owner reputation 0..100. */
  brand: { consumer: number; enterprise: number };
  /** Owner's M('brandConsumer') / M('brandEnterprise'). */
  brandMod: { consumer: number; enterprise: number };
  /** Owner's company functions (out-units). */
  salesPower: number;
  marketingPower: number;
  /** $ per unit this tick (hardware). */
  unitCost: number;
  launchedTick: number | null;
  last: MarketResult;
}

export interface SegmentState {
  /** Annual $ spend this tick (era size × in-era growth × macro demand). */
  size: number;
  weeksInEra: number;
}

export interface ChannelCapacity {
  /** Weekly revenue $ the channel can fulfil (in-house + contracted). */
  cap: number;
  /** In-house part: (founderCap + functions) × capPerOut × channelMult × capacity modifier. */
  inHouse: number;
  /** Contracted part (company.contracts[ch].cap after this week's ramp). */
  contract: number;
  /** Most contracted capacity the in-house team can manage now (0 before contracts.minEra). */
  limit: number;
  /** Contract fees paid this week ($, included in cogs). */
  fee: number;
  /** Weekly revenue $ asked of it (softLoad applied). M39 C support: L_ref, the users' load at reference prices. */
  load: number;
  fill: number;
  /** M39 C (support only, service.enabled): share of L_ref outsourced, max(0, 1 − inHouse / L_ref); 0 elsewhere. */
  outsourced?: number;
  /** M39 C (support only): what serving users cost this week, $ (base + outsourced part; in cogs); 0 elsewhere. */
  serviceCost?: number;
  /** M39 C (support only): the outsourced part of serviceCost, $. */
  outsourcedCost?: number;
}

export interface MarketState {
  segments: Record<string, SegmentState>;
  /** segment → owner → EMA of the owner's share of realized revenue in the segment. */
  segmentShares: Record<string, Record<string, number>>;
  /** owner → EMA of the share of hosted-category revenue that runs on the owner's platforms. */
  legacyShare: Record<string, number>;
  /** owner → EMA of the unfilled-demand fraction. */
  stockoutEma: Record<string, number>;
  /** The player's fulfillment channels this tick (tooltips). */
  capacity: Record<Channel, ChannelCapacity>;
  /** owner → realized revenue of products hosted on the owner's platforms, last tick. */
  hostedRevenue: Record<string, number>;
  /** Realized revenue of all products in hosted categories, last tick. */
  hostedTotal: number;
  /** Realized revenue of every live product (all owners), last tick (Legacy victory hosted fraction). */
  revenueAll: number;
  /**
   * segment → the player's realized product revenue attributed to that segment last tick, $/week (each product's
   * revenue split over the segments it sold in, as for `segmentShares`). Segments with none are omitted.
   */
  playerSegmentRevenue: Record<string, number>;
}

// --- rivals (docs/specs/rivals.md §2) -------------------------------------------------------------
export type RivalArchetype = 'incumbent' | 'fastFollower' | 'blitzscaler' | 'openCollective' | 'hardwareTitan';
/** M39 D1: the categories a rival archetype fast-follows into (any; b2b = category.b2b; hardware / software = category.kind). */
export type FollowOn = 'any' | 'b2b' | 'hardware' | 'software';
export type RivalStatus = 'active' | 'dead' | 'acquired';

/** A rival's product: the market shape plus its own development and pricing state. */
export interface RivalProduct extends MarketProduct {
  name: string;
  componentIds: string[];
  qualityTarget: number;
  /** The market sees only 'live' products; retired rival products are deleted. */
  status: 'development' | 'live';
  devRequired: number;
  devProgress: number;
  /** List price; `price` = basePrice × price-war factor (floored at unitCost × minMarkup). */
  basePrice: number;
  /** Tick a price war ends; -1 = none. */
  priceWarUntil: number;
  /** Tick the host was last (re)chosen with choosePlatform. */
  lastHostCheck: number;
  /** Fast-Follower copy: the player product it copies, and the earliest launch tick. */
  copyOf: string | null;
  readyTick: number;
  /** Target-pool share EMAs (α shareFastA / shareSlowA). */
  shareFast: number;
  shareSlow: number;
  /** A new version replaces this live product of the same rival when it launches. */
  predecessorId: string | null;
  /** eraF that `dims`/`unitCost` were computed for (-1 = recompute). */
  dimsEraF: number;
  /** A player product led this product's target pool last tick (grudge on overtaking). */
  playerAhead: boolean;
  /** M39 D1: the player product this fast-follow entry targets (null = not a follow). */
  followOf: string | null;
  /** M39 D2: the player locked the channel: launches at awarenessMin with no launch buzz. */
  followLocked: boolean;
}

/** Weekly spend of a rival, $ (rivals.md §3.2). */
export interface RivalSpend {
  rd: number;
  dev: number;
  marketing: number;
  sales: number;
  fulfillment: number;
  overhead: number;
  total: number;
}

export interface RivalCooldowns {
  priceWar: number;
  poach: number;
  patent: number;
  offer: number;
  copy: number;
  absorb: number;
  /** The player's poachFromRival on this rival. */
  playerPoach: number;
  /** M39 D2: no fast follow before this tick (the player paid it to stay out). */
  follow: number;
}

export interface RivalStats {
  launched: number;
  copies: number;
  priceWars: number;
  poaches: number;
  suits: number;
  acquisitions: number;
}

export interface RivalState {
  id: string;
  name: string;
  archetype: RivalArchetype;
  status: RivalStatus;
  foundedTick: number;
  endedTick: number | null;
  /** 'player' or the absorbing rival's id. */
  acquiredBy: string | null;
  cash: number;
  negativeCashWeeks: number;
  /** $/week EMAs of revenue (incl. platform fees) and COGS. */
  revenueEma: number;
  cogsEma: number;
  /** revenueEma at the last 5 quarter closes (YoY growth for the valuation). */
  revQ: number[];
  valuation: number;
  /** Size factor (§3.2): scales R&D, development, sales. */
  scale: number;
  /** Aggregate fulfillment capacity for all its products, $ of weekly revenue (market.md §5.6b). */
  capacity: number;
  /** EMA of Σ last.demand of its live products, $/week. */
  demandEma: number;
  spend: RivalSpend;
  rpRate: Record<Discipline, number>;
  dpRate: number;
  salesPower: number;
  banks: Record<Discipline, number>;
  targets: Record<Discipline, string | null>;
  /** RP spent per node. */
  progress: Record<string, number>;
  /** nodeId → tick acquired (starting nodes included). */
  owned: Record<string, number>;
  purchasedCount: number;
  doctrines: Record<string, string>;
  locked: Record<string, string>;
  /** Folded modifiers of the rival's own nodes (M_owner in the market). */
  modifiers: ModifierTable;
  unlocked: { components: string[]; categories: string[]; businessModels: BusinessModel[]; segments: string[] };
  reputation: Reputation;
  products: RivalProduct[];
  /** 0..100 hostility toward the player. */
  grudge: number;
  /** RP multiplier bonus from poached staff (decays). */
  rpBoost: number;
  distressOffered: boolean;
  raises: number;
  nextPlanTick: number;
  cooldownUntil: RivalCooldowns;
  stats: RivalStats;
  /** Player product ids this rival has already copied. */
  copied: string[];
  /** Nodes needed by in-flight copies (researched at the copy discount). */
  copyNeeds: string[];
  /** Victory moonshot id → tick until which a failed attempt can't be retried (moonshotAttemptChance lever). */
  moonshotCooldown: Record<string, number>;
}

/**
 * The kind of a rival-driven decision (rivals.md §3.3, §3.7–3.8). Rivals queue it as a reactive content event
 * on `events.queue` (events-eras.md); the kind is derived from the event id for the offers view.
 */
export type RivalOfferKind = 'buyout' | 'poach' | 'patentSuit' | 'distressSale' | 'follow';

export type RivalMoveKind =
  | 'founded'
  | 'launch'
  | 'enter'
  | 'copy'
  | 'retire'
  | 'priceWar'
  | 'poach'
  | 'patentSuit'
  | 'buyoutOffer'
  | 'absorb'
  | 'raise'
  | 'bankrupt'
  | 'research'
  | 'forSale'
  | 'follow';

export interface RivalMove {
  tick: number;
  rivalId: string;
  kind: RivalMoveKind;
  text: string;
}

/**
 * The recent-moves feed; `lastEra` is the era the rivals system last saw (entrants). Rival offers are
 * reactive events on `events.queue` (events-eras.md §3).
 */
export interface RivalActivityState {
  /** Newest last, bounded to BALANCE.rivals.movesKept. */
  moves: RivalMove[];
  lastEra: number;
}

// --- finance: see ./finance.ts (docs/specs/finance.md §2) ------------------------------------------

// --- events (docs/specs/events-eras.md §2) ------------------------------------------------------
/** Subjects and the amount an event instance is bound to ({rival} {employee} {product} {amount}). */
export interface EventParams {
  rivalId: string | null;
  employeeId: string | null;
  productId: string | null;
  amount: number | null;
}

/** A fired or pushed event waiting in the queue. `id` comes from `nextId` (UI keys, `respondToOffer`). */
export interface EventInstance {
  id: string;
  eventId: string;
  params: EventParams;
  queuedTick: number;
  /** Dropped from the queue at this tick if still waiting (null = never). */
  expiresTick: number | null;
}

/** The one event waiting for the player's choice. */
export interface PendingEvent extends EventInstance {
  firedTick: number;
  /** At this tick choice 0 is applied automatically. */
  autoResolveTick: number;
  /** Major events auto-pause the UI (the sim only sets the flag). */
  major: boolean;
}

/** A timed event modifier; folded into `events.tempMods` and from there into `research.modifiers`. */
export interface ActiveModifier {
  eventId: string;
  key: ModifierKey;
  op: 'add' | 'mul';
  value: number;
  /** Removed when tick ≥ untilTick. */
  untilTick: number;
}

export interface EventHistoryEntry {
  tick: number;
  eventId: string;
  /** −1 = dropped unresolved (its subject vanished). */
  choiceIndex: number;
  auto: boolean;
  /** Copy of the instance's params at resolution (renders {rival} etc.); null = entry from a save before params were kept. */
  params: EventParams | null;
}

export interface ScheduledEvent {
  eventId: string;
  tick: number;
  params: EventParams;
}

export interface EventsState {
  pending: PendingEvent | null;
  /** ≤ BALANCE.events.maxQueue, priority desc then FIFO. */
  queue: EventInstance[];
  scheduled: ScheduledEvent[];
  /** eventId → first tick it may fire again. */
  cooldowns: Record<string, number>;
  /** Fire-once event ids that have fired. */
  fired: string[];
  /** eventId → tick it last fired. */
  lastFired: Record<string, number>;
  /** Tick the last random event fired (random events keep minRandomGap weeks apart). */
  lastRandomTick: number;
  activeMods: ActiveModifier[];
  /** Folded activeMods (only keys with an active modifier); rebuilt only when activeMods changes. */
  tempMods: Partial<ModifierTable>;
  /** Newest last, bounded to BALANCE.events.historySize. */
  history: EventHistoryEntry[];
}

// --- world (docs/specs/events-eras.md §2–§3) -------------------------------------------------------
export type MacroPhase = 'normal' | 'bubble' | 'recession';

/** Macro levels: demand and valuation multipliers, an interest-rate add-on and a credit multiplier. */
export interface MacroLevels {
  demand: number;
  valuation: number;
  rateAdd: number;
  credit: number;
}

/** One anchored macro episode's numbers (BALANCE.world.episodes, events-eras.md §5). */
export interface MacroEpisodeParams {
  /** Earliest world era it can start in. */
  era: number;
  /** [first, last] calendar year it can start; it is forced in the last year. */
  window: [number, number];
  startChance: number;
  bubbleWeeks: number;
  /** null = no bubble: straight to the bust. */
  bubble: MacroLevels | null;
  bustWeeks: number;
  bust: MacroLevels;
}

export interface MacroState extends MacroLevels {
  phase: MacroPhase;
  /** BALANCE.world.episodes key of the running episode; null = none / a random recession. */
  episodeId: string | null;
  /** Weeks left in a bubble or recession (0 in normal times). */
  weeksLeft: number;
  phaseStartTick: number;
  /** Small mean-reverting random walk on demand. */
  noise: number;
  /** Tick the last recession ended (random recessions keep a cooldown). */
  lastEndTick: number;
  episodesDone: string[];
}

export interface WorldState {
  era: number; // 1..6
  /** First tick of the current era (rivals spawn entrants on it). */
  eraStartTick: number;
  /** 0..1 progress through the current era, monotone within an era (market contract). */
  eraProgress: number;
  /** Tooltip parts of eraProgress: world tech progress toward the era target, and time through the window. */
  techFrac: number;
  timeFrac: number;
  /** Distinct non-starting, non-moonshot nodes owned by anyone (player or rivals), by era (index era − 1). */
  discoveredByEra: number[];
  /** |research.owned| + |research.observed| at the last recount. */
  discoveredSig: number;
  eraHistory: { era: number; tick: number }[];
  /** Demand multiplier on every segment's size (market contract: macro level × noise × difficulty). */
  macroDemand: number;
  macro: MacroState;
}

// --- victory (docs/specs/victory.md §2) ----------------------------------------------------------
export interface ScoreBreakdown {
  outcome: number;
  wealth: number;
  tech: number;
  market: number;
  speed: number;
  subtotal: number;
  difficultyMult: number;
  total: number;
  legacyPoints: number;
  /** $ shown on the end screen. */
  founderWealth: number;
  /**
   * M28 C11–C12 (absent on breakdowns from before): wealth + tech + market; the weight they count at (1 for a
   * victory, score.lossWeight for a loss); the near-miss bonus (timeout and retired); and the points the loss cap
   * removed (≥ 0). subtotal = outcome + speed + nearMiss + weight × base − capped.
   */
  base?: number;
  weight?: number;
  nearMiss?: number;
  capped?: number;
  /**
   * M39 A (absent on breakdowns from before): the real growth x = (exit value / eraScale) / meta.startValueReal and
   * the multiplier m on the outcome points (victory.score.exit). Set for the scaled reasons (sold, fired) only.
   */
  exitGrowth?: number;
  exitMult?: number;
  /**
   * M39 G (weekly sprints only): calm founder wealth at the end (0 on a bankruptcy), the sprint target, and the
   * multiplier for being fired (1 otherwise). total = round(score.sprint.pts × log2(1 + wealth / target) × firedMult).
   */
  sprint?: { wealth: number; target: number; firedMult: number };
}

export interface VictoryStats {
  peakValuation: number;
  peakAnnualRevenue: number;
  /** Σ over weeks of the segments where the player had the top share (≥ score.leadMinShare). */
  segmentWeeksLed: number;
  peakLegacyShare: number;
  peakDominated: number;
  moonshotsCompleted: number;
  /** Best front-runner lead reached, 0..1 (M28 C12; frontRunnerLead, monotone). Front-runner pressure and achievements. */
  peakLead: number;
  /**
   * M30 L2 near miss: the highest progress any victory path reached, 0..1, counted from the path's minEra
   * (nearMissProgress: the Victory panel bar; a victory moonshot's research fraction), monotone.
   */
  peakProgress: number;
}

export interface VictoryState {
  /** Consecutive weeks the Market Cap condition held. */
  marketCapWeeks: number;
  /** Consecutive weeks the Dominance condition held; the segments dominated this tick. */
  dominanceWeeks: number;
  /**
   * M39 D4 (m39-living-market.md §D4): weeks in a row the Dominance margin x was ≥ dominance.arm.margin, capped at
   * dominance.arm.weeks; the Dominance clock runs only once it reaches arm.weeks (armed).
   */
  dominanceArmWeeks: number;
  dominated: string[];
  /** Consecutive weeks the Legacy condition held. */
  legacyWeeks: number;
  /** EMA of the third-party share of the revenue hosted on the player's platforms. */
  thirdPartyEma: number;
  /** EMA of the hosted-category share of all product revenue. */
  hostedFracEma: number;
  /** EMA of the third-party revenue on the player's platforms, $/week (Legacy ecosystem size; × weeksPerYear vs legacy.minEcosystem). */
  ecosystemEma: number;
  /** EMA of the player's share of world device revenue (console + smartphone; Closed Legacy, victory.md §14). */
  deviceShareEma: number;
  /** 0..1 per path (UI and bots). */
  progress: Record<VictoryPath, number>;
  stats: VictoryStats;
  /** Set when the run ends. */
  score: ScoreBreakdown | null;
  /** Era milestones and the banked victory progress (M27 §1.1, midlate-game.md). */
  milestones: MilestonesState;
  /**
   * Front-runner pressure 0..frontRunner.max (M27 §1.4), written by the victory step and read by the rivals step
   * of the next tick: rival aggression × (1 + pressure).
   */
  pressure: number;
}

/**
 * One era milestone: open (not met yet), met (held the target holdWeeks in a row; claimable until era toEra + 1),
 * claimed (banked), skipped (an era before a scenario's start).
 */
export type MilestoneStatus = 'open' | 'met' | 'claimed' | 'skipped';

/** Era milestones (M27 §1.1). Per-era arrays are indexed era − victory.milestones.fromEra. */
export interface MilestonesState {
  /** Status per path and era. */
  status: Record<VictoryPath, MilestoneStatus[]>;
  /** Consecutive weeks each path's metric has been at or above this era's target (reset at an era change). */
  weeks: Record<VictoryPath, number>;
  /** Banked fraction per path (Σ bankPerClaim of claimed milestones): shortens holds, lowers the threshold and moonshot cost. */
  bank: Record<VictoryPath, number>;
  /** This tick's milestone metric per path (victory step; UI, bots and the calibration harness). */
  metric: Record<VictoryPath, number>;
  /** The era the counters belong to (an era change resets them). */
  era: number;
}

// --- history & log -----------------------------------------------------------------------------
export interface HistoryState {
  /** Weekly cash, oldest first, bounded to balance.history.maxWeeks. */
  cash: number[];
  /** Weekly revenue (products + platform fees), same bounds. */
  revenue: number[];
  /** Per-segment market history (M11), compact; read it through the `marketHistory` selector. */
  market: MarketHistory;
}

/**
 * One integer series of the market history (src/sim/marketHistory.ts), split at the downsampling boundary. Both
 * parts are delta + zigzag + base64url-varint strings: `old` holds the samples older than
 * balance.history.market.recentWeeks (kept every olderEveryWeeks weeks), as deltas from 0; `recent` holds the
 * last recentWeeks samples, as deltas from `recentBase`.
 */
export interface HistorySeries {
  old: string;
  /** Last value in `old` (the next old delta's base); 0 when `old` is empty. */
  oldLast: number;
  recent: string;
  /** The value just before the first recent sample (0 at the start). */
  recentBase: number;
  /** Last value in `recent` (the next delta's base); equals recentBase when `recent` is empty. */
  last: number;
}

export interface MarketSegmentHistory {
  /** Segment size (annual $), money-encoded. */
  size: HistorySeries;
  /** The player's revenue in the segment ($/week), money-encoded. */
  revenue: HistorySeries;
  /** Owner ('player' or a rival id) → revenue-share EMA, share-encoded; 0 while the owner had none. */
  shares: Record<string, HistorySeries>;
}

/** Every series is aligned with `ticks`: `oldCount` values in each `old`, `recentCount` in each `recent`. */
export interface MarketHistory {
  /** Number of samples in every series' `old` part. */
  oldCount: number;
  /** Number of samples in every series' `recent` part (at most recentWeeks). */
  recentCount: number;
  /** The week of each sample (state.tick while it was simulated). */
  ticks: HistorySeries;
  segments: Record<string, MarketSegmentHistory>;
}

export type LogKind = 'info' | 'good' | 'bad' | 'warning';

export interface LogEntry {
  tick: number;
  kind: LogKind;
  text: string;
}

// --- root --------------------------------------------------------------------------------------
export interface GameState {
  version: number;
  seed: number;
  rng: RngState;
  tick: number; // weeks since 1978-01-02
  difficulty: Difficulty;
  status: GameStatus;
  outcome: Outcome | null;
  nextId: number;
  company: CompanyState;
  research: ResearchState;
  products: ProductState[];
  market: MarketState;
  rivals: RivalState[];
  rivalActivity: RivalActivityState;
  finance: FinanceState;
  events: EventsState;
  world: WorldState;
  victory: VictoryState;
  /** Meta-progression run slice (progression.md §2.2), set once by createGame. */
  meta: RunMetaState;
  history: HistoryState;
  log: LogEntry[];
  /**
   * Action log for verified replays (docs/specs/leaderboard.md §3). null = unverifiable: a save from before v4,
   * or recording stopped at BALANCE.replay.maxActions.
   */
  replay: ReplayLog | null;
}
