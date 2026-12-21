// Player/bot actions. The UI and the balance bots dispatch exactly these.
import type { RoundId } from './finance';
import type { Assignment, Channel, DevMode, Discipline, DriveKind, GameState, ProductDesign, Role, VictoryPath } from './state';

export type Action =
  | { type: 'noop' }
  | { type: 'setCompanyName'; name: string }
  // --- economy (docs/specs/economy.md §4) ---
  /** Offer `salary` ($/week). Below ask, the candidate may refuse (refusal removes them). */
  | { type: 'hire'; candidateId: string; salary: number; assignment?: Assignment | null }
  | { type: 'fire'; employeeId: string }
  | { type: 'setSalary'; employeeId: string; salary: number }
  /** `employeeIds: null` = everyone. Employees on burnout leave are skipped. */
  | { type: 'setCrunch'; employeeIds: string[] | null; on: boolean }
  | { type: 'assign'; employeeId: string; assignment: Assignment }
  /**
   * Bulk `assign`: each listed employee (duplicates ignored) is checked with the same rules as `assign`; those
   * that fail are skipped, the rest are moved (same ramp rules). The per-person outcome comes back in
   * `ActionResult.assignMany`. Equivalent to the same `assign` actions in sequence. Errors (state unchanged)
   * when the list or the target is malformed, or when no one could be assigned.
   */
  | { type: 'assignMany'; employeeIds: string[]; assignment: Assignment }
  | { type: 'setDebtPaydown'; frac: number }
  | { type: 'moveOffice'; tier: number }
  | { type: 'buyCompute'; units: number }
  | { type: 'setRentedCompute'; units: number }
  /**
   * Fulfilment contract target for a channel ($ of weekly revenue capacity; midlate-game.md §3). From
   * market.contracts.minEra on; the contracted capacity ramps toward it, clamped to maxMult × in-house capacity.
   */
  | { type: 'setContract'; channel: Channel; target: number }
  /**
   * M39 F1 (m39-living-market.md §F1): pay economy.drive.cost[kind] × eraScale for a recruiting drive: the candidate pool
   * refreshes now and every drive.refreshWeeks for drive.weeks with extra candidates of the kind. One at a time, then
   * a cooldown.
   */
  | { type: 'startRecruitingDrive'; kind: DriveKind }
  // --- research (docs/specs/research.md §5) ---
  /** Add (or move) a node in the queue; index null = end, 0 = top priority. Not-yet-startable nodes wait. */
  | { type: 'queueResearch'; nodeId: string; index: number | null }
  /** Remove from the queue; progress is kept (but the cost keeps rising with every tech owned). */
  | { type: 'dequeueResearch'; nodeId: string }
  /**
   * M30 D15 contract research (design-m30-b.md §1): a standing weekly budget ($ ≥ 0) buying RP for `discipline`
   * from outside labs, with diminishing returns. A positive budget from research.contract.minEra on.
   */
  | { type: 'setContractResearch'; budget: number; discipline: Discipline }
  /**
   * M39 E2 (m39-living-market.md §E2): pay `amount` $ for progress on a queued, startable moonshot (era ≥
   * research.grant.minEra) at the grant price; lifetime grants per node ≤ research.grant.maxFrac × its cost.
   */
  | { type: 'fundMoonshot'; nodeId: string; amount: number }
  // --- products (docs/specs/market.md §6) ---
  /**
   * Start developing a new product. `team` (optional) assigns those employees to it in the same action
   * (role rules as `assign`); the new product's id is `prod-<state.nextId>`.
   */
  | { type: 'designProduct'; design: ProductDesign; team?: string[] | null }
  /** Change a product still in development. Changing the build (category, components, quality target or host) loses progress. */
  | { type: 'editDesign'; productId: string; design: Partial<ProductDesign> }
  /** Rush / normal / polish, for a product in development or with an update in flight. */
  | { type: 'setDevMode'; productId: string; mode: DevMode }
  /** New price. Live products: once per priceCooldown weeks; a subscription raise loses some users at once. */
  | { type: 'setPrice'; productId: string; price: number }
  /** Marketing budget, $/week (spent while live). */
  | { type: 'setMarketing'; productId: string; budget: number }
  /** Start an update of a live product (restores freshness, nudges quality). */
  | { type: 'releaseUpdate'; productId: string }
  /** Start the next major version (same category); the old one keeps selling until the new one launches. */
  | { type: 'newVersion'; productId: string; design: ProductDesign; team?: string[] | null }
  /** Move a live hosted product to another host: update-sized work, then the switch. */
  | { type: 'portProduct'; productId: string; platformId: string }
  /** Retire a live product (users are lost) or cancel one in development. Its team goes to the bench. */
  | { type: 'retireProduct'; productId: string }
  /**
   * M39 B3: milk a live product (on) or stop (off). Milked: marketing 0, no maintenance debt, no updates; it ages and
   * churns faster. Stopping refuses updates for products.milk.exitWeeks more.
   */
  | { type: 'setMilk'; productId: string; on: boolean }
  /**
   * M39 B3: rebuild a live product on newer components (same category, segment, model and host): update-sized work,
   * then the parts swap, freshness 1, users and awareness kept; quality capped at the quality target.
   */
  | { type: 'remaster'; productId: string; componentIds: string[] }
  // --- rivals (docs/specs/rivals.md §4) ---
  /**
   * Hire a headhunter to lure a `role` from a rival: pays the fee now and adds a candidate (expires in a
   * couple of weeks) to the pool. The rival loses some RP and holds a grudge.
   */
  | { type: 'poachFromRival'; rivalId: string; role: Role }
  /**
   * Answer a rival offer (buyout, poached star, patent suit, distressed sale) with one of its choices. Offers are
   * event instances (`offerId` = instance id): the pending event or one still queued behind it.
   */
  | { type: 'respondToOffer'; offerId: string; choiceIndex: number }
  // --- events (docs/specs/events-eras.md §4) ---
  /** Resolve the pending event with one of its choices (every `requires` must hold). */
  | { type: 'resolveEvent'; choiceIndex: number }
  // --- finance (docs/specs/finance.md §4) ---
  /** Pitch investors for a round later than the current stage (costs the pitch fee; one sheet at a time). */
  | { type: 'requestTermSheet'; roundId: RoundId }
  /** Take the open term sheet, raising `amount` ($, between its minRaise and maxRaise). */
  | { type: 'acceptTermSheet'; amount: number }
  | { type: 'declineTermSheet' }
  /** List the company, selling `floatFrac` (ipo.floatMin..floatMax) of it. */
  | { type: 'ipo'; floatFrac: number }
  /** Borrow `amount` over `termWeeks` (one of finance.loans.terms), within the credit limit. */
  | { type: 'takeLoan'; amount: number; termWeeks: number }
  /** Repay `amount` of a loan early (plus the prepayment penalty). */
  | { type: 'repayLoan'; loanId: string; amount: number }
  /** Public only: buy back `amount` $ of stock (capped per quarter). */
  | { type: 'buyback'; amount: number }
  /**
   * M30 L3, public only: set the investor-relations budget to `weekly` $ a week (0 stops it; at most
   * investorRelations.maxRevenueFrac of weekly revenue). It lifts the valuation multiple with diminishing returns.
   */
  | { type: 'setInvestorRelations'; weekly: number }
  /** Buy a rival outright (needs the Acquisitions capability; stock only when public). */
  | { type: 'acquireRival'; rivalId: string; payment: 'cash' | 'stock' }
  /** Buy a startup from the deal flow (its techs and team). */
  | { type: 'buyStartup'; dealId: string }
  /** Let an acquired research team go (severance). */
  | { type: 'endIntegration'; integrationId: string }
  /**
   * Buy `frac` more of a rival (a multiple of finance.mna.stakes.step, up to stakes.max held): a secondary purchase
   * at frac × its value × (1 + premium + grudge term), M27 §1.2.
   */
  | { type: 'buyStake'; rivalId: string; frac: number }
  /** Sell the whole stake in a rival at frac × its value × (1 − sellDiscount). */
  | { type: 'sellStake'; rivalId: string }
  // --- victory (midlate-game.md §1.1) ---
  /** Claim a met era milestone: bank victory progress for `path`; every active rival's grudge rises. */
  | { type: 'claimMilestone'; path: VictoryPath; era: number }
  /** Put the company up for sale: an offer arrives at once and stays open for a few weeks. */
  | { type: 'solicitBuyout' }
  /** Accept the open buyout offer: the run ends as a sale (a scored exit, counted as a loss). */
  | { type: 'acceptBuyout' }
  // --- staff policies (held-fixes.md A5) ---
  /** Standing policies: raise anyone below payFloor × market salary (null = off); auto-rehire quits. No fee. */
  | { type: 'setStaffPolicy'; payFloor: number | null; rehire: boolean }
  /** M28 C12: end the run now as a scored loss ('retired'); only from victory.retire.minEra once no path can finish. */
  | { type: 'retire' };

export type ActionType = Action['type'];
export type ActionOf<K extends ActionType> = Extract<Action, { type: K }>;

export type AssignOutcomeStatus = 'moved' | 'unchanged' | 'skipped';

/** One person's outcome in an `assignMany`. */
export interface AssignOutcome {
  employeeId: string;
  /** null when the id is not on the roster. */
  name: string | null;
  /** moved = reassigned now; unchanged = already on that team; skipped = not allowed (see `reason`). */
  status: AssignOutcomeStatus;
  /** Why the person was skipped (the `assign` error text), else null. */
  reason: string | null;
}

/** Per-person result of an `assignMany` (also returned, with the state unchanged, when it errors). */
export interface AssignManyResult {
  moved: number;
  unchanged: number;
  skipped: number;
  /** One per distinct requested id, in request order. */
  outcomes: AssignOutcome[];
  /** Skip reasons with how many people each, most common first (ties: first seen). */
  skippedByReason: { reason: string; count: number }[];
  /** Player-facing line, e.g. "38 moved, 4 skipped (4 × A sales can only work for the company as a whole)". */
  summary: string;
}

/** Result of applyAction: on error the state is the unchanged input. */
export interface ActionResult {
  state: GameState;
  error: string | null;
  /** Set by `assignMany` (success or error) with the per-person outcome. */
  assignMany?: AssignManyResult;
}
