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
} as const satisfies Record<string, ModifierKind>;

export type ModifierKey = keyof typeof MODIFIER_KINDS;

/** Every modifier key, in table order (stable iteration for folding and serialization). */
export const MODIFIER_KEYS = Object.keys(MODIFIER_KINDS) as ModifierKey[];

/** Folded modifier values for every key (cached in `research.modifiers`). */
export type ModifierTable = Record<ModifierKey, number>;
