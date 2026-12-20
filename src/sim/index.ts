// Public API of the simulation core (docs/specs/architecture.md, "Core API").
export { ACTION_TYPES, applyAction } from './actions';
export { planAssignMany } from './economyActions';
export { makeContext } from './context';
export { PLAYER_ID_RE, createGame, initialMarket } from './create';
export type { NewGameOptions } from './create';
export { assignmentError, computeHandoffQuote, eraValue, quitTerms, quotedAsk } from './economy';
export type { ComputeHandoffQuote, QuitTerms } from './economy';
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
  victoryMoonshotKnobs,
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
export { acquirePreview, acquirePreviews } from './acquirePreview';
export type { AcquireBlockKind, AcquirePreview } from './acquirePreview';
export { hostComparison, platformInfo } from './platformSelectors';
export type { HostComparisonRow, HostedProduct, PlatformInfo } from './platformSelectors';
export { segmentDetail } from './segmentDetail';
export type { GapTerm, ProductCompare, SegmentDetail } from './segmentDetail';
export * from './rivalSelectors';
export { RIVAL_ARCHETYPES } from './rivalCore';
export { austerity, copyDelay, nextCapacity, poachWeight, rivalAggression, rivalNetBurn, rivalRunway } from './systems/rivals';
export { cashValueOf, debtOf, markParts, marketCapOf, playerFundamental, playerNetMargin, playerValuation, valuationOf } from './valuation';
export type { ValuationInput } from './valuation';
export {
  addPressure,
  annualRevenueOf,
  boardPressure,
  creditLimit,
  hasBoard,
  isFired,
  isPublic,
  loanRate,
  macroLevels,
  queueEvent,
  relievePressure,
  stageIndex,
  streetGrowth,
  trailingGrowth,
} from './finance';
export type { FinanceEventParams, MacroLevels } from './finance';
export { applyFinanceEffect, financeEffectBlocked, isFinanceEffect } from './financeEffects';
export type { FinanceEffect, FinanceEffectKind } from './financeEffects';
export {
  absorbRivalByStrongest,
  acquireRivalBlocked,
  acquireRivalDeal,
  acquisitionQuote,
  buyoutQuote,
  proFormaRevenue,
  proFormaValue,
  sellBlocked,
  saleBanned,
  sellCompany,
  toPlayerProduct,
  hasBoardSeat,
  isStakeStep,
  stakeIn,
  stakeQuote,
  stakeSaleQuote,
  startupPriceTerm,
} from './mna';
export type { AcquireTerms, StakeQuote } from './mna';
export { buybackRoom, expectedPreMoney, ipoBlockers, ipoQuote, termSheetBlocked } from './financeActions';
export { investorRelationsView, irAdjOf, irTarget } from './investorRelations';
export type { InvestorRelationsView } from './investorRelations';
export * from './boardWarning';
export * from './cashFlow';
export * from './moneyView';
export * from './financeSelectors';
// M31 the first hour (docs/specs/first-hour-m31.md): advisor, garage goals, bankruptcy post-mortem.
export * from './advisor';
export * from './postMortem';
export {
  MILESTONE_LABEL,
  endRun,
  frontRunnerLead,
  frontRunnerPressure,
  legacyBars,
  milestoneMetrics,
  milestoneTarget,
  playerRpRate,
  referenceRp,
  victoryBars,
  victoryMetrics,
} from './systems/victory';
export type { LegacyBars, VictoryBars, VictoryMetrics } from './systems/victory';
export { claimBlocked, claimPreview, milestoneCards, milestoneStatus, milestonesVisible, newlyMetMilestones, pressureView } from './milestones';
export type { ClaimPreview, MilestoneCardView, MilestoneEraView, PressureView } from './milestones';
export { calmFounderWealth, exitGrowth, exitMultOf, scoreRun, sprintPoints, startValueRealOf } from './score';
// M39 G weekly sprint (docs/specs/m39-living-market.md §G): the run end and the sprint's bans.
export { SPRINT_NO_RETIRE, SPRINT_NO_SALE, contractBanned, runEndTick, sprintOf } from './sprint';
export { addFollowers, followersOf } from './meta/sprintStart';
export { eventHistory, exitPointsText, pendingEvent, retireView, saleView, victoryPaths, victoryProgress, victoryReach } from './victorySelectors';
export { pathMetrics } from './systems/victory';
export type { EventChoiceView, EventHistoryView, PendingEventView, RetireView, SaleView, VictoryPathView } from './victorySelectors';
export type { PathReachRule, VictoryReach } from './retire';
export { calmCompanyValue } from './score';
export { withFounderEquity } from './equityLog';
export { marketMood } from './marketMood';
export type { MarketMoodView } from './marketMood';
export { cashBaseAmount, cashEffectAmount, eventBurn, eventFlatScale, eventOfEffect, eventRevenueBase, unitUsersCash, NO_PARAMS, ROLL_LOG_PREFIX, choiceCashHint, choiceStatus, eventChance, eventEligible, renderEventText, statValue, waitingEvents } from './events';
export { eraProgressOf } from './systems/world';
export * from './researchExplain';
export * from './eventExplain';
export { fillEventText, fillTokens, tokenMatches, tokensIn, tokenHarmful, TOKEN_KINDS } from './eventText';
export * from './moraleExplain';
export * from './productExplain';
export * from './eraExplain';
export * from './eraCosts';
export { contractResearchQuote, contractResearchRp, contractRpPrice, inHouseRp } from './contractResearch';
export type { ContractResearchQuote } from './contractResearch';
export { grantQuote } from './moonshotGrant';
export type { GrantQuote } from './moonshotGrant';
export { driveActive, driveBlocked, driveCost, driveLabel } from './recruiting';
export { claimRpBurst } from './milestones';
export { bankCap, laneProjects } from './research';
export * from './launchImpact';
export type { MarketingPreview } from './marketingExplain';
export { channelRoom, meanRevenue, projectRevenue } from './demandEstimate';
export type { ChannelRoom, EstimateOptions, WeekEstimate } from './demandEstimate';
export * from './estimateSelectors';
export * from './staffImpact';
export * from './capacityExplain';
export * from './productAge';
export { eraScale } from './scale';
export { createRng, keyedRngState, seedRngState } from './rng';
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
  DRIVE_KINDS,
  FEATURE_DIMS,
  FINANCE_STAGES,
  FEATURE_FLAGS,
  MODIFIER_KEYS,
  MODIFIER_KINDS,
  PRODUCT_STAGES,
  ROLES,
  ROUND_IDS,
  VICTORY_PATHS,
} from './types';
// Meta-progression (docs/specs/progression.md): start bonuses, scenarios, achievements, the profile.
export { founderIndex, isHarmfulEffect, rawImpact, resolveEffects, resolveStartBonuses } from './meta/bonuses';
export { scenarioErrors, scenarioOwnedNodes, scenarioYear } from './meta/scenario';
export { achConditionHolds, achievementEligible, achievementIndex, achievementTiming, isBrutalGated, runStat } from './meta/achievements';
export type { AchievementIndex, ProfileStats } from './meta/achievements';
export {
  PROFILE_KIND,
  PROFILE_VERSION,
  applyRunToProfile,
  beginRun,
  buyNode,
  buyNodeError,
  buyScenario,
  checkIronmanLoad,
  lpBreakdownOf,
  lpFromScoreOf,
  newProfile,
  passiveSlots,
  recordIronmanSave,
  refundRemovedContent,
  sanitizeLoadout,
  setLoadout,
  trimWeeklyRecords,
  validateLoadout,
} from './meta/profile';
export type { LpBreakdown } from './meta/profile';
export { PROFILE_MIGRATIONS, PROFILE_STORAGE_KEY, exportProfile, freeProfileKey, importProfile, resolveStoredProfile } from './meta/profileSave';
export type { ProfileLoad, StoredProfile } from './meta/profileSave';
export { neutralBonuses } from './meta/runMeta';
// M37 hooks (docs/specs/hooks-m37.md): personal bests, the next founder perk, the goal bar and the year report.
export { bestBeforeOf, bestDeltas, bestKey, bestsEligible, bestsFor, bestsTooShort, creditBests, deltaText, dropShortBests, emptyBest, nextPerk, nextPerkText, seedBestsFromHistory, weeksPlayed } from './meta/bests';
export type { BestDelta, BestDeltas, NextPerk } from './meta/bests';
export * from './hooks';
// Weekly challenge (docs/specs/weekly-m36.md): rotation, clock helpers (the UI passes Date.now()), mutators.
export {
  WEEKLY_EVENT_PREFIX,
  applyMutators,
  challengeSprint,
  sprintsOn,
  weeklySprintOf,
  eligibleMutators,
  isBannedPair,
  legalMutatorSets,
  mutatorsByIds,
  weekIndexAt,
  weekStartMs,
  weeklyActiveMods,
  weeklyBansOf,
  weeklyBudget,
  weeklyChallenge,
  withSprintStart,
  weeklyDeck,
  weeklyMutatorIdOf,
} from './meta/weekly';
// Replay log and verification (docs/specs/leaderboard.md).
export { ACTION_CODE_ORDER, writeRawEntries } from './replay/codec';
export { replayOptsOf } from './replay/log';
export { canonicalJson, fnv1a64hex, rulesHash } from './replay/rules';
export { claimMatches, isReplayLog, outcomeKey, replayRun, scoreClaimOf } from './replay/replayRun';
export type { ReplayResult, ReplayRunOptions, ScoreClaim } from './replay/replayRun';
export { GAME_VERSION } from './version';
export { EASED_DIFFICULTY_KEYS, easedDifficulty, runDifficulty } from './easeIn';
