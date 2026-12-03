// Top-level game state, per docs/specs/architecture.md ("State rules").
// Plain JSON only: no classes, Maps, Sets, functions, undefined, NaN or Infinity; `null` for "none".
// Slices below are minimal M0 placeholders; each system extends its own slice (bump SAVE_VERSION in
// save.ts and add a migration whenever the shape changes).
import type { RngState } from '../rng';
import type { ModifierTable } from './modifiers';
import type { BusinessModel, FeatureDim, FeatureFlag, VictoryMoonshot } from './content';

export const DIFFICULTY_LEVELS = ['story', 'normal', 'hard', 'brutal'] as const;
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

export const DISCIPLINES = ['hardware', 'software', 'networking', 'data', 'design'] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export type GameStatus = 'running' | 'won' | 'lost';
export type VictoryPath = 'marketCap' | 'dominance' | 'moonshot' | 'legacy';
/** 'sold' = the company was sold (a scored exit; counts as a loss for balance). */
export type DefeatReason = 'bankruptcy' | 'fired' | 'timeout' | 'sold';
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
  total: number;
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
  total: number;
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
  /** Decaying morale event score, −20..+20. */
  winsLosses: number;
  functions: CompanyFunctions;
  debtCapacity: number;
  debtRatio: number;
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
  /** Compute units the product asks for (desired users + installed base). */
  computeDemand: number;
  dataGained: number;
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

/** In-flight update (or a port to another host, when `portTo` is set). */
export interface ProductUpdate {
  required: number;
  progress: number;
  portTo: string | null;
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
  /** Weekly revenue $ the channel can fulfil. */
  cap: number;
  /** Weekly revenue $ asked of it (softLoad applied). */
  load: number;
  fill: number;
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
}

// --- rivals (docs/specs/rivals.md §2) -------------------------------------------------------------
export type RivalArchetype = 'incumbent' | 'fastFollower' | 'blitzscaler' | 'openCollective' | 'hardwareTitan';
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

/** A decision a rival forces on the player (rivals.md §3.7–3.8), resolved with `respondToOffer`. */
export type RivalOfferKind = 'buyout' | 'poach' | 'patentSuit';

export interface RivalOffer {
  id: string;
  kind: RivalOfferKind;
  /** Content event (src/data/events) that supplies the text and the choices. */
  eventId: string;
  rivalId: string;
  employeeId: string | null;
  productId: string | null;
  /** $: price offered, salary offered (per week) or damages demanded. */
  amount: number;
  tick: number;
  /** Ignored until this tick → choice 0 is applied automatically (BALANCE.events.autoResolveWeeks). */
  autoResolveTick: number;
}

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
  | 'research';

export interface RivalMove {
  tick: number;
  rivalId: string;
  kind: RivalMoveKind;
  text: string;
}

/**
 * Rival-driven decisions and the recent-moves feed. Pending offers live here until the M5 events
 * system takes them over (events.queue); `lastEra` is the era the rivals system last saw (entrants).
 */
export interface RivalActivityState {
  pendingOffers: RivalOffer[];
  /** Newest last, bounded to BALANCE.rivals.movesKept. */
  moves: RivalMove[];
  lastEra: number;
}

// --- finance -----------------------------------------------------------------------------------
export interface FinanceState {
  founderEquity: number; // 0..1
  boardPressure: number;
}

// --- events ------------------------------------------------------------------------------------
export interface PendingEvent {
  eventId: string;
  firedTick: number;
}

export interface EventsState {
  pending: PendingEvent | null;
  cooldowns: Record<string, number>; // eventId -> tick when it may fire again
  fired: string[]; // fire-once event ids
}

// --- world -------------------------------------------------------------------------------------
export type MacroPhase = 'normal' | 'bubble' | 'recession';

export interface WorldState {
  era: number; // 1..6
  /** 0..1 progress through the current era (market contract; era transitions arrive with M5). */
  eraProgress: number;
  /** Demand multiplier on every segment's size (market contract: macro level × noise × difficulty). */
  macroDemand: number;
  techProgress: number;
  macro: {
    phase: MacroPhase;
    /** Small mean-reverting random walk; placeholder demand/valuation noise until M5. */
    noise: number;
  };
}

// --- history & log -----------------------------------------------------------------------------
export interface HistoryState {
  /** Weekly cash, oldest first, bounded to balance.history.maxWeeks. */
  cash: number[];
  /** Weekly revenue (products + platform fees), same bounds. */
  revenue: number[];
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
  history: HistoryState;
  log: LogEntry[];
}
