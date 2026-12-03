// Public API of the simulation core (docs/specs/architecture.md, "Core API").
export { ACTION_TYPES, applyAction } from './actions';
export { makeContext } from './context';
export { createGame, initialMarket } from './create';
export type { NewGameOptions } from './create';
export { quitTerms, quotedAsk } from './economy';
export type { QuitTerms } from './economy';
export { formatInt, formatMoney } from './format';
export {
  awarenessDrivers,
  buildMarketView,
  choosePlatform,
  constUtility,
  featureScore,
  hostFeeRate,
  logitShares,
  nextAwareness,
  ownerServes,
  poolBreakdown,
  segmentParams,
  segmentSize,
  computeSegmentViews,
  utilityParts,
} from './market';
export type {
  AwarenessDrivers,
  ConstUtility,
  MarketEntry,
  MarketView,
  OwnerView,
  PoolBreakdown,
  SegmentParams,
  SegmentView,
  UtilityParts,
} from './market';
export { mod, neutralModifiers } from './modifiers';
export {
  blockReasons,
  breakthroughChance,
  costBreakdown,
  deriveResearchCache,
  isStartable,
  moonshotChance,
  nodeById,
  nodeCost,
  recomputeResearchCache,
  researchSlotCount,
  techIndex,
} from './research';
export type { BlockReason, CostBreakdown, TechIndex } from './research';
export {
  PLAYER_ID,
  activeProductCount,
  brooksFactor,
  categoryInEra,
  channelLoadFactor,
  channelOf,
  componentsOf,
  contentIndex,
  designCoverage,
  designError,
  devRequiredFor,
  devWork,
  effectivePrice,
  eraFraction,
  featureDims,
  findLiveProduct,
  hostCandidates,
  isLiveStage,
  isUserStock,
  launchQuality,
  lifecycleStage,
  maintenanceRevenue,
  obsFactor,
  platformFeeRate,
  revenuePerUserWeek,
  unitCostOf,
  updateRequired,
} from './products';
export type { ContentIndex, DevWork, HostInfo } from './products';
export * from './productSelectors';
export * from './rivalSelectors';
export { RIVAL_ARCHETYPES } from './rivalCore';
export { austerity, copyDelay, nextCapacity, poachWeight, rivalNetBurn, rivalRunway } from './systems/rivals';
export { playerValuation, valuationOf } from './valuation';
export type { ValuationInput, ValuationParts } from './valuation';
export { eraScale } from './scale';
export { createRng, seedRngState } from './rng';
export { SAVE_VERSION, deserialize, serialize } from './save';
export * from './selectors';
export { PIPELINE, step } from './tick';
export type * from './types';
export {
  BUSINESS_MODELS,
  CHANNELS,
  DEV_MODES,
  DIFFICULTY_LEVELS,
  DISCIPLINES,
  FEATURE_DIMS,
  FEATURE_FLAGS,
  MODIFIER_KEYS,
  MODIFIER_KINDS,
  PRODUCT_STAGES,
  ROLES,
} from './types';
