// Modifier keys (docs/specs/research.md §2). Each key has a fixed kind:
//   'mul' → M(key) = Π value, neutral 1 (0.85 = −15%);   'add' → M(key) = Σ value, neutral 0.
// This table is the single source of truth for which keys exist; the sim folds effects with it and the
// data validator checks that every modifier effect's `op` matches its key's kind.

export type ModifierKind = 'mul' | 'add';

export const MODIFIER_KINDS = {
  // staff (economy)
  'rp.hardware': 'mul',
  'rp.software': 'mul',
  'rp.networking': 'mul',
  'rp.data': 'mul',
  'rp.design': 'mul',
  'rp.all': 'mul',
  salaryCost: 'mul',
  hiringCost: 'mul',
  rentCost: 'mul',
  moraleTarget: 'add',
  burnoutGain: 'mul',
  crunchOutput: 'mul',
  quitChance: 'mul',
  skillGrowth: 'mul',
  managerSpan: 'add',
  candidateSkill: 'add',
  computeCost: 'mul',
  // research
  researchCost: 'mul',
  moonshotCost: 'mul',
  breakthroughChance: 'mul',
  observedDiscount: 'add',
  moonshotChance: 'add',
  researchSlots: 'add',
  // events
  outageChance: 'mul',
  breachChance: 'mul',
  privacyRisk: 'mul',
  // finance
  fundingValuation: 'mul',
  interestRate: 'mul',
  boardPressure: 'mul',
  // rivals
  rivalCopySpeed: 'mul',
  poachChance: 'mul',
  // development
  devSpeed: 'mul',
  techDebtGain: 'mul',
  debtPaydown: 'mul',
  brooksOverhead: 'mul',
  qualityBonus: 'add',
  updateCost: 'mul',
  // market (computeNeed is also read by research)
  computeNeed: 'mul',
  marketingEff: 'mul',
  salesEff: 'mul',
  unitCost: 'mul',
  priceSensitivity: 'mul',
  obsolescence: 'mul',
  churn: 'mul',
  networkEffect: 'mul',
  platformAttract: 'mul',
  adRevenue: 'mul',
  dataGain: 'mul',
  brandConsumer: 'add',
  brandEnterprise: 'add',
  platformFee: 'add',
  // market fulfillment capacity (market.md §5.6b)
  opsCapacity: 'mul',
  supportCapacity: 'mul',
  // M39 G (m39-living-market.md §I): × the fulfilment contracts' fee and retainer (what bought-in service costs).
  serviceOverflowCost: 'mul',
  // M39 G (m39-living-market.md §G, dear outsourcing in the garage): × the booked revenue of the owner's software
  // products (dealers and distributors keep the rest). 1 for everyone else, so the market is unchanged.
  softwareRevenueShare: 'mul',
  // M39 B1 (m39-living-market.md §B, §I): × market.frontier.frac, how close to the state of the art buyers expect.
  frontierFrac: 'mul',
} as const satisfies Record<string, ModifierKind>;

export type ModifierKey = keyof typeof MODIFIER_KINDS;

/** Every modifier key, in table order (stable iteration for folding and serialization). */
export const MODIFIER_KEYS = Object.keys(MODIFIER_KINDS) as ModifierKey[];

/**
 * Folded modifier values for every key, cached in `research.modifiers`: the owned techs and doctrines
 * combined with the timed event modifiers (`events.tempMods`).
 */
export type ModifierTable = Record<ModifierKey, number>;

/**
 * +1: a higher value is better for the owner; −1: a lower value is better. Events scale harmful timed
 * modifiers by difficulty with it (events-eras.md §3); the data validator judges content with it.
 */
export const MODIFIER_GOOD_DIRECTION = {
  'rp.hardware': 1, 'rp.software': 1, 'rp.networking': 1, 'rp.data': 1, 'rp.design': 1, 'rp.all': 1,
  salaryCost: -1, hiringCost: -1, rentCost: -1, moraleTarget: 1,
  burnoutGain: -1, crunchOutput: 1, quitChance: -1, skillGrowth: 1,
  managerSpan: 1, candidateSkill: 1, computeCost: -1,
  researchCost: -1, moonshotCost: -1, breakthroughChance: 1,
  observedDiscount: 1, moonshotChance: 1, researchSlots: 1,
  outageChance: -1, breachChance: -1, privacyRisk: -1,
  fundingValuation: 1, interestRate: -1, boardPressure: -1,
  rivalCopySpeed: -1, poachChance: -1,
  devSpeed: 1, techDebtGain: -1, debtPaydown: 1, brooksOverhead: -1, qualityBonus: 1, updateCost: -1,
  computeNeed: -1, marketingEff: 1, salesEff: 1, unitCost: -1, priceSensitivity: -1, obsolescence: -1, churn: -1,
  networkEffect: 1, platformAttract: 1, adRevenue: 1, dataGain: 1,
  brandConsumer: 1, brandEnterprise: 1, platformFee: 1,
  opsCapacity: 1, supportCapacity: 1, serviceOverflowCost: -1, softwareRevenueShare: 1, frontierFrac: -1,
} as const satisfies Record<ModifierKey, 1 | -1>;
