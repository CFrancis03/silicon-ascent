// BOT_POLICY: the strategy bots' behaviour constants (docs/specs/bots.md §3.0, §3.1–3.4, §4). These describe how a
// competent player plays each strategy, not game rules, so they live here and not in src/data/balance.ts
// (architecture.md lead decision). M6 tunes BALANCE; a row here changes only to fix incompetence, with the
// before/after win rates logged in docs/PROGRESS.md.
import type { BusinessModel, VictoryPath } from '../../../src/sim';

export type StrategyId = 'hardware' | 'platform' | 'saas' | 'moonshot';
export const STRATEGY_IDS: readonly StrategyId[] = ['hardware', 'platform', 'saas', 'moonshot'];

/** 0 garage · 1 small office · 2 office floor/HQ · 3 campus (or era ≥ 4 with HQ) · 4 victory push (§2.1). */
export type Phase = 0 | 1 | 2 | 3 | 4;

/** Builder hiring mix (engineer / researcher / designer / manager), normalized when used. */
export interface BuilderMix {
  engineer: number;
  researcher: number;
  designer: number;
  manager: number;
}

const mix = (engineer: number, researcher: number, designer: number, manager: number): BuilderMix => ({
  engineer,
  researcher,
  designer,
  manager,
});

/** When the bot crunches (§3.0 "crunch"). */
export type CrunchRule = 'launch' | 'target' | 'moonshot';

/** Per-variant overrides (HW Premium vs Mass Market, §3.0). */
export interface VariantPolicy {
  quality: readonly [number, number, number, number];
  priceGrid: readonly number[];
  costAversion: number;
}

export interface PolicyRow {
  path: VictoryPath;
  /** In order of preference after a pivot (§2.8). */
  fallbacks: readonly VictoryPath[];
  /**
   * M35b: how the pivot picks among `fallbacks`: 'order' = the first one; 'progress' = the one with the most victory
   * progress at the pivot (ties → list order), so a run that already sits near a bar commits to it.
   */
  pivotPick: 'order' | 'progress';
  /**
   * Milestone paths the bot claims (M27 §5): the routes it actually wins on in the gates, not every met milestone.
   * A claim costs +claimGrudge with every rival, so a bot that banks paths it never finishes only angers them.
   */
  claimPaths: readonly VictoryPath[];
  minRunway: number;
  bufferWeeks: number;
  targetRunway: number;
  /**
   * M31: layoffs a week at the cut tier with no term sheet open (people.ts cutLayoffs); 0 = wait for the critical tier.
   * SaaS only: its research-heavy era-2 payroll waits years for revenue (Hard: 10.5% bankrupt before tick 1,000 on
   * the M30 rules). On the hardware bot it kept probe-poach alive (21% → 39.5% on Hard, 11.5 pp under its parent).
   */
  cutLayoffsPerWeek: number;
  /** Builder mix for P0, P1, P2, P3+ (P4 uses the P3 row). */
  mix: readonly [BuilderMix, BuilderMix, BuilderMix, BuilderMix];
  /** Ops + Sales + Support + Marketing at most this share of staff. */
  fulfillMax: number;
  /** Default quality / grid / cost aversion; `variants` override them per archetype id. */
  quality: readonly [number, number, number, number];
  priceGrid: readonly number[];
  costAversion: number;
  variants: Readonly<Record<string, VariantPolicy>>;
  /** σ in argmax share^(1+σ) × margin (0 = profit, 1 = share). */
  shareAppetite: number;
  /** σ for platform host products (os, app_store, foundation_model, cloud_infra after a pivot); null = shareAppetite. */
  hostShareAppetite: number | null;
  /** Share of voice by phase P0–P4. */
  sov: readonly [number, number, number, number, number];
  mktRevFrac: number;
  launchCapFrac: number;
  planAwareness: readonly [number, number, number, number, number];
  paybackWeeks: number;
  maxTeam: number;
  maintEng: number;
  /** Max dev weeks for a new design, by era E1–E6. */
  maxDevWeeks: readonly [number, number, number, number, number, number];
  equityFloor: number;
  ipoFloat: number;
  maxDebtRev: number;
  acqCashFrac: number;
  riskAversion: number;
  repW: { consumer: number; enterprise: number; investor: number };
  /** Modifier keys whose timed event modifiers this strategy cares about (event scorer ×8 instead of ×2). */
  careKeys: readonly string[];
  crunch: CrunchRule;
}

const PLAN_AWARENESS = [0.05, 0.15, 0.25, 0.35, 0.4] as const;

export const BOT_POLICY: Readonly<Record<StrategyId, PolicyRow>> = {
  hardware: {
    path: 'dominance',
    fallbacks: ['marketCap'],
    pivotPick: 'order',
    claimPaths: ['legacy', 'dominance'],
    minRunway: 30,
    bufferWeeks: 8,
    targetRunway: 78,
    cutLayoffsPerWeek: 0,
    mix: [mix(0.67, 0, 0.33, 0), mix(0.5, 0.2, 0.2, 0.1), mix(0.45, 0.25, 0.15, 0.15), mix(0.4, 0.3, 0.15, 0.15)],
    fulfillMax: 0.5,
    quality: [70, 75, 80, 85],
    priceGrid: [0.9, 1, 1.1, 1.2, 1.35, 1.5],
    costAversion: 0.5,
    variants: {
      hardware_premium: { quality: [70, 75, 80, 85], priceGrid: [0.9, 1, 1.1, 1.2, 1.35, 1.5], costAversion: 0.5 },
      hardware_mass: { quality: [55, 60, 65, 70], priceGrid: [0.6, 0.7, 0.8, 0.9, 1, 1.1], costAversion: 2 },
    },
    shareAppetite: 0.6,
    hostShareAppetite: null,
    sov: [0.02, 0.05, 0.1, 0.2, 0.3],
    mktRevFrac: 0.08,
    launchCapFrac: 0.35,
    planAwareness: PLAN_AWARENESS,
    paybackWeeks: 78,
    maxTeam: 12,
    maintEng: 1,
    maxDevWeeks: [26, 30, 39, 39, 52, 52],
    equityFloor: 0.55,
    ipoFloat: 0.12,
    maxDebtRev: 0.5,
    acqCashFrac: 0.3,
    riskAversion: 0.3,
    repW: { consumer: 1, enterprise: 0.3, investor: 0.5 },
    careKeys: ['unitCost', 'qualityBonus', 'obsolescence', 'priceSensitivity', 'opsCapacity', 'marketingEff'],
    crunch: 'launch',
  },
  platform: {
    path: 'legacy',
    fallbacks: ['marketCap'],
    pivotPick: 'order',
    claimPaths: ['legacy'],
    minRunway: 26,
    bufferWeeks: 8,
    targetRunway: 104,
    cutLayoffsPerWeek: 0,
    mix: [mix(1, 0, 0, 0), mix(0.55, 0.2, 0.15, 0.1), mix(0.45, 0.25, 0.15, 0.15), mix(0.4, 0.3, 0.15, 0.15)],
    fulfillMax: 0.45,
    quality: [55, 60, 65, 70],
    priceGrid: [0.3, 0.45, 0.6, 0.75, 0.9, 1],
    costAversion: 0,
    variants: {},
    shareAppetite: 1,
    hostShareAppetite: 1.5,
    sov: [0.03, 0.08, 0.15, 0.3, 0.4],
    mktRevFrac: 0.15,
    launchCapFrac: 0.5,
    planAwareness: PLAN_AWARENESS,
    paybackWeeks: 130,
    maxTeam: 10,
    maintEng: 2,
    maxDevWeeks: [20, 26, 30, 39, 39, 52],
    equityFloor: 0.45,
    ipoFloat: 0.1,
    maxDebtRev: 0.3,
    acqCashFrac: 0.3,
    riskAversion: 0.2,
    repW: { consumer: 1, enterprise: 0.2, investor: 0.6 },
    careKeys: ['networkEffect', 'platformAttract', 'platformFee', 'adRevenue', 'dataGain', 'churn', 'marketingEff'],
    crunch: 'launch',
  },
  saas: {
    path: 'marketCap',
    fallbacks: ['legacy'],
    pivotPick: 'order',
    claimPaths: ['marketCap'],
    minRunway: 30,
    bufferWeeks: 8,
    targetRunway: 78,
    cutLayoffsPerWeek: 1,
    mix: [mix(1, 0, 0, 0), mix(0.6, 0.15, 0.1, 0.15), mix(0.5, 0.2, 0.1, 0.2), mix(0.45, 0.25, 0.1, 0.2)],
    fulfillMax: 0.55,
    quality: [60, 70, 75, 80],
    priceGrid: [0.8, 0.9, 1, 1.1, 1.25, 1.4],
    costAversion: 0,
    variants: {},
    shareAppetite: 0.2,
    hostShareAppetite: null,
    sov: [0.01, 0.02, 0.04, 0.06, 0.08],
    mktRevFrac: 0.05,
    launchCapFrac: 0.25,
    planAwareness: PLAN_AWARENESS,
    paybackWeeks: 78,
    maxTeam: 12,
    maintEng: 1,
    maxDevWeeks: [26, 30, 39, 39, 39, 52],
    equityFloor: 0.55,
    ipoFloat: 0.15,
    maxDebtRev: 0.5,
    acqCashFrac: 0.5,
    riskAversion: 0.4,
    repW: { consumer: 0.3, enterprise: 1.2, investor: 0.8 },
    careKeys: ['salesEff', 'brandEnterprise', 'churn', 'supportCapacity', 'outageChance', 'fundingValuation'],
    crunch: 'target',
  },
  moonshot: {
    path: 'moonshot',
    fallbacks: ['dominance', 'marketCap'],
    pivotPick: 'progress',
    claimPaths: ['moonshot', 'dominance'],
    minRunway: 26,
    bufferWeeks: 8,
    targetRunway: 104,
    cutLayoffsPerWeek: 0,
    mix: [mix(0.5, 0.5, 0, 0), mix(0.35, 0.5, 0.05, 0.1), mix(0.3, 0.55, 0.05, 0.1), mix(0.25, 0.6, 0.05, 0.1)],
    fulfillMax: 0.35,
    quality: [60, 65, 70, 75],
    priceGrid: [0.7, 0.8, 0.9, 1, 1.1, 1.2],
    costAversion: 0,
    variants: {},
    shareAppetite: 0.3,
    hostShareAppetite: null,
    sov: [0.01, 0.03, 0.05, 0.08, 0.1],
    mktRevFrac: 0.06,
    launchCapFrac: 0.3,
    planAwareness: PLAN_AWARENESS,
    paybackWeeks: 104,
    maxTeam: 10,
    maintEng: 1,
    maxDevWeeks: [26, 30, 39, 39, 52, 52],
    equityFloor: 0.4,
    ipoFloat: 0.15,
    maxDebtRev: 0.5,
    acqCashFrac: 0.3,
    riskAversion: 0.1,
    repW: { consumer: 0.4, enterprise: 0.6, investor: 1 },
    careKeys: ['rp.data', 'rp.all', 'breakthroughChance', 'moonshotChance', 'moonshotCost', 'computeCost', 'computeNeed'],
    crunch: 'moonshot',
  },
};

/** Archetype variants (src/data/archetypes.ts) per bot. HW: decided by the Pricing draw. AI: drawn first (§3.4). */
export const VARIANTS: Readonly<Record<StrategyId, readonly (readonly [string, number])[]>> = {
  hardware: [
    ['hardware_premium', 0.5],
    ['hardware_mass', 0.5],
  ],
  platform: [['platform_ads', 1]],
  saas: [['enterprise_saas', 1]],
  moonshot: [
    ['ai_agi', 0.45],
    ['ai_scale_fusion', 0.3],
    ['quantum_hardware', 0.25],
  ],
};

/** The HW bot's Pricing draw selects its variant (§3.1). */
export const HW_PRICING_VARIANT: Readonly<Record<string, string>> = {
  ds_premium: 'hardware_premium',
  ds_mass_market: 'hardware_mass',
};

/**
 * Doctrine draws (§4): per bot, per doctrine group, `[option id | null (skip the group), weight]`. Every row sums
 * to 1 (tested). The bold "carrier" of each option (p ≥ 0.5) is derived by `doctrineCarrier`.
 */
export type DoctrineDraw = readonly (readonly [string | null, number])[];

export const DOCTRINE_DRAWS: Readonly<Record<StrategyId, Readonly<Record<string, DoctrineDraw>>>> = {
  hardware: {
    licensing: [['sw_open_source', 0], ['sw_proprietary_moat', 1]],
    velocity: [['ds_move_fast', 0.5], ['ds_five_nines', 0.5]],
    talent: [['nw_hire_stars', 0.1], ['nw_grow_talent', 0.7], ['nw_mercenaries', 0.2]],
    integration: [['hw_vertical_integration', 0.5], ['hw_platform_ecosystem', 0.5]],
    culture: [['nw_hustle', 0.4], ['nw_sustainable_pace', 0.6]],
    gotomarket: [['sw_product_led', 0.7], ['sw_enterprise_sales', 0.3]],
    pricing: [['ds_premium', 0.5], ['ds_mass_market', 0.5], ['ds_freemium_first', 0]],
    rnd: [['ai_blue_sky_lab', 0], ['ai_applied_engineering', 1]],
    capital: [['ai_bootstrapped', 0.5], ['ai_blitzscale', 0.5]],
    data: [['ai_data_maximalism', 0], ['ai_privacy_first', 0.7], [null, 0.3]],
    silicon: [['hw_custom_silicon', 0.5], ['hw_commodity_parts', 0.5]],
    infrastructure: [['nw_own_the_metal', 0.5], ['nw_asset_light', 0.5]],
    governance: [['sw_walled_garden', 0.5], ['sw_open_platform', 0.5]],
    aiposture: [[null, 1]],
    service: [['ds_ticket_factory', 0.5], ['ds_customer_success', 0.5]],
    architecture: [['sw_monolith', 0.7], ['sw_modular_services', 0.3]],
    designethos: [['ds_craft', 0.8], ['ds_data_driven', 0.2]],
    manufacturing: [['hw_volume_fabs', 0.6], ['hw_precision_lines', 0.4]],
    security: [['nw_defense_in_depth', 0.5], ['nw_ship_and_patch', 0.5]],
    automation: [['ai_augment_workers', 0.4], ['ai_automate_roles', 0.6]],
  },
  platform: {
    licensing: [['sw_open_source', 0.7], ['sw_proprietary_moat', 0.3]],
    velocity: [['ds_move_fast', 0.8], ['ds_five_nines', 0.2]],
    talent: [['nw_hire_stars', 0.1], ['nw_grow_talent', 0.2], ['nw_mercenaries', 0.7]],
    integration: [['hw_vertical_integration', 0], ['hw_platform_ecosystem', 1]],
    culture: [['nw_hustle', 0.7], ['nw_sustainable_pace', 0.3]],
    gotomarket: [['sw_product_led', 1], ['sw_enterprise_sales', 0]],
    pricing: [['ds_premium', 0], ['ds_mass_market', 0.2], ['ds_freemium_first', 0.8]],
    rnd: [['ai_blue_sky_lab', 0.1], ['ai_applied_engineering', 0.9]],
    capital: [['ai_bootstrapped', 0], ['ai_blitzscale', 1]],
    data: [['ai_data_maximalism', 1], ['ai_privacy_first', 0]],
    silicon: [['hw_custom_silicon', 0], ['hw_commodity_parts', 0.6], [null, 0.4]],
    infrastructure: [['nw_own_the_metal', 0.1], ['nw_asset_light', 0.9]],
    governance: [['sw_walled_garden', 0.1], ['sw_open_platform', 0.9]],
    aiposture: [['ai_safety_first', 0.1], ['ai_race_to_scale', 0.9]],
    service: [['ds_ticket_factory', 0.8], ['ds_customer_success', 0.2]],
    architecture: [['sw_monolith', 0.4], ['sw_modular_services', 0.6]],
    designethos: [['ds_craft', 0.1], ['ds_data_driven', 0.9]],
    manufacturing: [['hw_volume_fabs', 0.5], ['hw_precision_lines', 0], [null, 0.5]],
    security: [['nw_defense_in_depth', 0.2], ['nw_ship_and_patch', 0.8]],
    automation: [['ai_augment_workers', 0.5], ['ai_automate_roles', 0.5]],
  },
  saas: {
    licensing: [['sw_open_source', 0.15], ['sw_proprietary_moat', 0.85]],
    velocity: [['ds_move_fast', 0.1], ['ds_five_nines', 0.9]],
    talent: [['nw_hire_stars', 0.6], ['nw_grow_talent', 0.3], ['nw_mercenaries', 0.1]],
    integration: [['hw_vertical_integration', 0.2], ['hw_platform_ecosystem', 0.8]],
    culture: [['nw_hustle', 0.1], ['nw_sustainable_pace', 0.9]],
    gotomarket: [['sw_product_led', 0.2], ['sw_enterprise_sales', 0.8]],
    pricing: [['ds_premium', 0.6], ['ds_mass_market', 0.15], ['ds_freemium_first', 0.25]],
    rnd: [['ai_blue_sky_lab', 0.1], ['ai_applied_engineering', 0.9]],
    capital: [['ai_bootstrapped', 0.7], ['ai_blitzscale', 0.3]],
    data: [['ai_data_maximalism', 0], ['ai_privacy_first', 1]],
    silicon: [['hw_custom_silicon', 0.2], ['hw_commodity_parts', 0.3], [null, 0.5]],
    infrastructure: [['nw_own_the_metal', 0.1], ['nw_asset_light', 0.9]],
    governance: [['sw_walled_garden', 0.35], ['sw_open_platform', 0.15], [null, 0.5]],
    aiposture: [['ai_safety_first', 0.8], ['ai_race_to_scale', 0.2]],
    service: [['ds_ticket_factory', 0.1], ['ds_customer_success', 0.9]],
    architecture: [['sw_monolith', 0.2], ['sw_modular_services', 0.8]],
    designethos: [['ds_craft', 0.5], ['ds_data_driven', 0.5]],
    manufacturing: [['hw_volume_fabs', 0], ['hw_precision_lines', 0.6], [null, 0.4]],
    security: [['nw_defense_in_depth', 0.9], ['nw_ship_and_patch', 0.1]],
    automation: [['ai_augment_workers', 0.7], ['ai_automate_roles', 0.3]],
  },
  moonshot: {
    licensing: [['sw_open_source', 0.35], ['sw_proprietary_moat', 0.65]],
    velocity: [['ds_move_fast', 0.4], ['ds_five_nines', 0.6]],
    talent: [['nw_hire_stars', 0.8], ['nw_grow_talent', 0.2], ['nw_mercenaries', 0]],
    integration: [['hw_vertical_integration', 0.5], ['hw_platform_ecosystem', 0.5]],
    culture: [['nw_hustle', 0.4], ['nw_sustainable_pace', 0.6]],
    gotomarket: [['sw_product_led', 0.4], ['sw_enterprise_sales', 0.6]],
    pricing: [['ds_premium', 0.5], ['ds_mass_market', 0], ['ds_freemium_first', 0.5]],
    rnd: [['ai_blue_sky_lab', 0.75], ['ai_applied_engineering', 0.25]],
    capital: [['ai_bootstrapped', 0.3], ['ai_blitzscale', 0.7]],
    data: [['ai_data_maximalism', 0.6], ['ai_privacy_first', 0.4]],
    silicon: [['hw_custom_silicon', 0.8], ['hw_commodity_parts', 0.2]],
    infrastructure: [['nw_own_the_metal', 0.9], ['nw_asset_light', 0.1]],
    governance: [['sw_walled_garden', 0.2], ['sw_open_platform', 0.5], [null, 0.3]],
    aiposture: [['ai_safety_first', 0.5], ['ai_race_to_scale', 0.5]],
    service: [['ds_ticket_factory', 0.4], ['ds_customer_success', 0.6]],
    architecture: [['sw_monolith', 0.5], ['sw_modular_services', 0.5]],
    designethos: [['ds_craft', 0.4], ['ds_data_driven', 0.6]],
    manufacturing: [['hw_volume_fabs', 0.4], ['hw_precision_lines', 0.6]],
    security: [['nw_defense_in_depth', 0.5], ['nw_ship_and_patch', 0.5]],
    automation: [['ai_augment_workers', 0.3], ['ai_automate_roles', 0.7]],
  },
};

/**
 * Conditional draws (§4): when the bot already drew `given` (an earlier group in `doctrineGroups` order), the group's
 * row is `row` instead of the DOCTRINE_DRAWS row. M19: a Vertical Integration hardware company kept its platform
 * open (.1 · .9), since Integrated Legacy needs rivals on its platforms (victory.md §13). M20: Closed Legacy (§14)
 * gives VI × Walled Garden its own route, so the row is back to .5 · .5.
 */
export const DOCTRINE_DRAWS_GIVEN: Readonly<Partial<Record<StrategyId, Readonly<Record<string, { given: string; row: DoctrineDraw }>>>>> = {
  hardware: {
    governance: { given: 'hw_vertical_integration', row: [['sw_walled_garden', 0.5], ['sw_open_platform', 0.5]] },
  },
};

/** The bot most likely to pick a doctrine (the §4 carrier): highest draw probability, ties by STRATEGY_IDS order. */
export function doctrineCarrier(doctrineId: string): { bot: StrategyId; p: number } | null {
  let best: { bot: StrategyId; p: number } | null = null;
  for (const bot of STRATEGY_IDS) {
    for (const draw of Object.values(DOCTRINE_DRAWS[bot])) {
      for (const [id, p] of draw) if (id === doctrineId && p > (best?.p ?? 0)) best = { bot, p };
    }
  }
  return best;
}

/**
 * Research lists per bot and era (§3.1–3.4), on top of the archetype targets. The moonshot bot's era-6 list
 * depends on its variant. Node ids are checked against the tree by a test.
 */
export const RESEARCH_LISTS: Readonly<Record<StrategyId, Readonly<Record<number, readonly string[]>>>> = {
  hardware: {
    1: ['ds_case_design', 'ds_manuals', 'nw_user_groups', 'ds_pixel_art', 'hw_dram_chips', 'hw_keyboard_printer'],
    2: ['hw_16bit_cpu', 'hw_floppy', 'sw_disk_os', 'hw_pc_platform', 'hw_mono_display', 'hw_console_hw', 'hw_surface_mount', 'sw_sprite_engine', 'ds_usability_labs'],
    3: ['hw_32bit_cpu', 'hw_hdd', 'hw_color_display', 'hw_memory_modules', 'hw_fab_yield', 'nw_dev_programs', 'nw_corp_dev', 'sw_3d_engine'],
    4: ['hw_multicore', 'hw_lowpower_soc', 'hw_touch_glass', 'nw_cellular_data', 'hw_smartphone', 'hw_flash', 'hw_supply_chain', 'sw_mobile_kernel', 'sw_app_framework', 'sw_app_store'],
    5: ['hw_accel_soc', 'hw_oled_hdr', 'hw_stacked_mem', 'hw_biometrics', 'nw_5g'],
    6: ['hw_lidar', 'hw_actuators', 'ai_robot_policy', 'ds_robot_platform'],
  },
  platform: {
    1: ['sw_monitor_rom', 'sw_sprite_engine', 'ds_pixel_art', 'ds_manuals', 'nw_user_groups'],
    2: ['hw_floppy', 'sw_disk_os', 'sw_windowed_gui', 'sw_game_engine_2d', 'nw_dialup_modems', 'nw_packet_switching'],
    3: ['nw_hypertext', 'sw_html_engine', 'sw_3d_engine', 'nw_banner_ads', 'ai_expert_shells', 'ai_web_indexing', 'ai_link_analysis', 'nw_dev_programs', 'ai_data_warehousing', 'ds_web_design', 'nw_corp_dev'],
    4: ['ai_collab_filtering', 'nw_ad_exchange', 'sw_script_vm', 'nw_broadband_edge', 'nw_social_graph', 'hw_smartphone', 'sw_mobile_kernel', 'sw_app_framework', 'sw_app_store', 'ds_app_guidelines', 'ds_engagement_loops'],
    5: ['nw_cloud_virtualization', 'nw_cdn_edge', 'nw_5g', 'ds_behavioral_testing', 'ai_deep_learning'],
    6: ['ai_transformers', 'ai_llm_assist'],
  },
  saas: {
    1: ['sw_assembler', 'ai_record_keeping', 'ds_manuals', 'nw_user_groups'],
    2: ['sw_compiler_suite', 'sw_disk_os', 'sw_productivity_apps', 'sw_relational_db', 'nw_dialup_modems', 'nw_lan', 'ds_usability_labs'],
    3: ['sw_ide', 'sw_version_control', 'nw_routers', 'nw_isp_hosting', 'sw_sec_crypto', 'ds_accessibility', 'ai_data_warehousing', 'nw_corp_dev'],
    4: ['sw_continuous_delivery', 'nw_broadband_edge', 'hw_multicore'],
    5: ['nw_cloud_virtualization', 'sw_multitenant', 'sw_container', 'sw_zero_trust', 'sw_sre', 'nw_object_storage', 'sw_analytics_suite'],
    6: ['ai_gpu_clusters', 'ai_transformers', 'ai_llm_assist', 'sw_agent_runtime', 'sw_formal_verification'],
  },
  moonshot: {
    1: ['ai_numerical_libs', 'ai_pattern_heuristics', 'ai_text_parser', 'ai_record_keeping', 'sw_assembler', 'nw_user_groups'],
    2: ['ai_expert_shells', 'ai_statistical_qc', 'ai_backprop', 'sw_compiler_suite', 'hw_16bit_cpu'],
    3: ['nw_hypertext', 'ai_web_indexing', 'ai_link_analysis', 'nw_banner_ads', 'nw_isp_hosting', 'ai_data_warehousing', 'ai_statistical_learning', 'ai_research_division', 'hw_32bit_cpu', 'nw_corp_dev'],
    4: ['ai_collab_filtering', 'ai_ml_ranking', 'ai_big_data_batch', 'ai_gpu_compute', 'nw_broadband_edge', 'hw_multicore'],
    5: ['nw_cloud_virtualization', 'hw_datacenter_hw', 'hw_green_dc', 'ai_deep_learning', 'ai_gpu_clusters', 'nw_object_storage', 'ai_data_lake', 'ai_ml_ops', 'ai_reinforcement'],
  },
};

/** The AI bot's era-6 list by variant (the last entry is the victory moonshot). */
export const MOONSHOT_E6: Readonly<Record<string, readonly string[]>> = {
  ai_agi: ['ai_transformers', 'ai_scaling_laws', 'ai_rlhf', 'ai_reasoning_models', 'ai_llm_assist', 'ai_agent_systems', 'ai_agi'],
  ai_scale_fusion: ['hw_accel_soc', 'hw_stacked_mem', 'hw_cryo', 'hw_magnets', 'nw_traffic_peering', 'nw_grid_contracts', 'ai_plasma_control', 'hw_fusion'],
  quantum_hardware: ['hw_accel_soc', 'hw_stacked_mem', 'hw_cryo', 'ai_scaling_laws', 'hw_qec', 'hw_quantum'],
};

/** Conditional extras (§3.1/3.2): queued only when the condition in the bot holds. */
export const CONDITIONAL_NODES = {
  /** HW: once robotics is ≥ 15% of revenue. */
  hwRobotics: 'ds_robotics_fleet',
  /** PL: once legacyShare ≥ 0.25. */
  plMesh: 'nw_planetary_mesh',
} as const;

/** How a hosted product picks its host (§2.3 step 6). */
export type HostRule = 'own' | 'ownOrBest';

/** One line of a playbook's product table (§3.1–3.4): sell `category` into each of `segments` from `minPhase`. */
export interface ProductIntent {
  category: string;
  segments: readonly string[];
  minPhase: Phase;
  /** Business models in preference order (first allowed + unlocked wins); empty = the category's first unlocked. */
  models: readonly BusinessModel[];
  /** Strategic products get double payback and are never retired for losses (§2.3 step 4, §2.4). */
  strategic: boolean;
  host: HostRule | null;
  /** Only for these archetype variants (null = all). */
  variants: readonly string[] | null;
}

const intent = (
  category: string,
  segments: readonly string[],
  minPhase: Phase,
  opts: Partial<Pick<ProductIntent, 'models' | 'strategic' | 'host' | 'variants'>> = {},
): ProductIntent => ({
  category,
  segments,
  minPhase,
  models: opts.models ?? [],
  strategic: opts.strategic ?? false,
  host: opts.host ?? null,
  variants: opts.variants ?? null,
});

/** Product tables per bot (§3.1–3.4), in priority order. */
export const PRODUCT_PLANS: Readonly<Record<StrategyId, readonly ProductIntent[]>> = {
  hardware: [
    intent('kit_computer', ['hobbyist'], 0, { models: ['oneTime'] }),
    intent('peripheral', ['creators'], 1, { models: ['oneTime'] }),
    intent('kit_computer', ['home'], 1, { models: ['oneTime'] }),
    intent('pc', ['home', 'students', 'creators'], 2, { models: ['oneTime'] }),
    intent('console', ['gamers', 'home'], 2, { models: ['oneTime'], strategic: true }),
    intent('game', ['gamers'], 2, { models: ['oneTime'], host: 'own' }),
    intent('pda', ['creators', 'home', 'students'], 2, { models: ['oneTime'] }),
    intent('smartphone', ['home', 'students', 'creators', 'gamers'], 3, { models: ['oneTime'], strategic: true }),
    intent('app_store', ['home'], 3, { models: ['freemium', 'ads'], host: 'own', strategic: true, variants: ['hardware_premium'] }),
    intent('wearable', ['home', 'students', 'creators'], 3, { models: ['oneTime'], host: 'ownOrBest' }),
    intent('robotics', ['home'], 4, { models: ['oneTime'] }),
  ],
  platform: [
    intent('os', ['developers', 'hobbyist'], 0, { models: ['licensing', 'oneTime'], strategic: true }),
    intent('game', ['home'], 0, { models: ['oneTime'], host: 'own' }),
    intent('os', ['home', 'smb'], 1, { models: ['licensing', 'oneTime'], strategic: true }),
    intent('game', ['gamers', 'students'], 1, { models: ['oneTime'], host: 'own' }),
    intent('browser', ['home', 'students'], 2, { models: ['freemium', 'ads'], strategic: true }),
    intent('search', ['home', 'students', 'creators'], 2, { models: ['ads'] }),
    intent('app_store', ['home'], 3, { models: ['freemium'], host: 'ownOrBest', strategic: true }),
    intent('social_network', ['home', 'students'], 3, { models: ['ads'] }),
    intent('ad_network', ['creators'], 3, { models: ['ads'] }),
    intent('foundation_model', ['developers'], 4, { models: ['freemium'], strategic: true }),
  ],
  saas: [
    intent('dev_tools', ['developers'], 0, { models: ['licensing', 'oneTime'] }),
    intent('dev_tools', ['enterprise'], 1, { models: ['licensing', 'oneTime'] }),
    intent('business_db', ['enterprise', 'smb'], 1, { models: ['licensing', 'subscription'] }),
    intent('office_suite', ['smb'], 1, { models: ['licensing', 'oneTime'] }),
    intent('network_gear', ['enterprise', 'government'], 2, { models: ['licensing', 'oneTime'] }),
    intent('security_suite', ['enterprise', 'government'], 2, { models: ['subscription', 'licensing'] }),
    intent('cloud_infra', ['enterprise', 'developers'], 3, { models: ['subscription'], strategic: true }),
    intent('saas_app', ['smb', 'enterprise', 'government'], 3, { models: ['subscription'], host: 'ownOrBest' }),
    intent('ai_app', ['enterprise', 'smb'], 4, { models: ['subscription'], host: 'ownOrBest' }),
  ],
  moonshot: [
    intent('dev_tools', ['developers'], 0, { models: ['licensing', 'oneTime'] }),
    intent('business_db', ['enterprise'], 1, { models: ['licensing', 'subscription'], variants: ['quantum_hardware'] }),
    intent('dev_tools', ['enterprise'], 1, { models: ['licensing', 'oneTime'] }),
    intent('search', ['creators', 'developers', 'home'], 2, { models: ['ads'], strategic: true }),
    intent('network_gear', ['enterprise'], 2, { models: ['licensing', 'oneTime'], variants: ['ai_scale_fusion', 'quantum_hardware'] }),
    intent('cloud_infra', ['developers', 'enterprise'], 3, { models: ['subscription'], strategic: true }),
    intent('foundation_model', ['developers', 'enterprise'], 4, { models: ['subscription'], strategic: true }),
    intent('ai_app', ['enterprise'], 4, { models: ['subscription'], host: 'own' }),
  ],
};

/**
 * M39 G weekly sprints: intents appended to a strategy's plan in a sprint only, while the world era is in `eras`
 * (research targets: the sprint's start era). A sprint has no victory to build toward, so a plan that waits for its
 * victory lines left two bots with nothing to sell for years. Normal runs never read it.
 * - moonshot, every era: its plan has nothing but dev tools before the era-3 search line, so in the garage sprint it
 *   was a one-product company (Hard median ~300 vs ~1,000; spread 3.6×), and its AI lines pay after a sprint ends.
 *   It also sells the enterprise software an AI lab would (databases, office tools, network gear). Off from era 3
 *   it fell to the lowest median in the pocket sprint (361 vs 1,180, spread 3.3×).
 * - hardware, eras 3+: from 2001 its consumer line (PCs, consoles, PDAs) held a third of the PC pool at thin margins
 *   while the software bot's routers earned the most of any line (crash Hard median ~360 vs ~1,070; spread 3.0×).
 *   A hardware maker of the time also sells network gear to business.
 */
export const SPRINT_PLAN_EXTRAS: Readonly<Partial<Record<StrategyId, { readonly eras: readonly [number, number]; readonly intents: readonly ProductIntent[] }>>> = {
  moonshot: {
    eras: [1, 6],
    intents: [
      intent('business_db', ['enterprise', 'smb'], 1, { models: ['licensing', 'subscription'] }),
      intent('office_suite', ['smb'], 1, { models: ['licensing', 'oneTime'] }),
      intent('network_gear', ['enterprise'], 2, { models: ['licensing', 'oneTime'] }),
    ],
  },
  hardware: {
    eras: [3, 6],
    intents: [intent('network_gear', ['enterprise', 'government'], 2, { models: ['licensing', 'oneTime'] })],
  },
};

/** The sprint extras of `bot` in `era` (empty outside its window). */
export function sprintExtras(bot: StrategyId, era: number): readonly ProductIntent[] {
  const x = SPRINT_PLAN_EXTRAS[bot];
  return x && era >= x.eras[0] && era <= x.eras[1] ? x.intents : [];
}

/** Max hires per week by phase (§2.1 step 7). */
export const HIRES_PER_WEEK: readonly [number, number, number, number, number] = [1, 1, 2, 4, 4];

/** Debt paydown by debt ratio (§2.1): [ratio upper bound, frac]; Move Fast adds 0.1 to each threshold. */
export const DEBT_PAYDOWN: readonly (readonly [number, number])[] = [
  [0.3, 0],
  [0.6, 0.15],
  [1, 0.3],
  [Number.POSITIVE_INFINITY, 0.5],
];

/** Shared framework constants (§2). */
export const FRAMEWORK = {
  /** Product module, design search and teams run every this many weeks. */
  cycleWeeks: 4,
  /** ≤ designs evaluated per cycle (§2 budget). */
  designsPerCycle: 3,
  /** Runway tiers (§2.2). */
  cutRunway: 13,
  criticalRunway: 6,
  /** Critical layoffs stop at this runway. */
  criticalTargetRunway: 8,
  /** At most this many critical layoffs per week (severance is paid up front). */
  criticalLayoffsPerWeek: 3,
  /** First builder hire in P0 uses this minRunway. */
  firstHireMinRunway: 20,
  /** Builder hires without a product in development need this many weeks of queued research at the current RP rate (M6). */
  researchBacklogWeeks: 26,
  /** Researchers moved onto the queued victory moonshot's discipline per 4-week cycle (M6). */
  moonshotMovesPerCycle: 8,
  /** Quality step-down (§2.3 step 2). */
  qualityStep: 10,
  qualityFloor: 40,
  /** Optional slot filled iff it raises the slot sum by ≥ this fraction, and (hardware) adds ≤ this frac of ref to unit cost. */
  optionalGain: 0.1,
  optionalCostFrac: 0.1,
  /** Team sizing (§2.4). */
  teamDevFrac: 0.6,
  designerFrac: 0.25,
  designerMinQuality: 60,
  managerPer: 8,
  /** Lifecycle (§2.4). */
  updateFreshness: 0.45,
  platformUpdateFreshness: 0.6,
  updateMinLiveWeeks: 13,
  newVersionFeatureGain: 1.2,
  newVersionRelFloor: 0.8,
  retireLossWeeks: 13,
  launchMarketingWeeks: 26,
  /** Marketing is only re-set when it moves by more than this fraction. */
  marketingDeadband: 0.1,
  /** Reprice only if the objective improves by ≥ this; subscription raises ≤ this per step. */
  repriceGain: 0.05,
  subRaiseMax: 0.1,
  /** Capacity controller (§2.5). */
  capBand: [0.6, 1.0] as const,
  capBandPush: [0.6, 0.9] as const,
  capOverWeeks: 3,
  /** Fulfillment hires per channel per week while over capacity. */
  capHiresPerWeek: 4,
  /** Ceiling on fulfillment staff share for self-funding hires against excess load (soft cap is `P.fulfillMax`). */
  fulfillHardMax: 0.8,
  /** Over-capacity marketing is scaled by 1/utilization, but never below this fraction of the target. */
  overCapMarketingFloor: 0.5,
  capUnderWeeks: 26,
  capFireGrow: 0.35,
  stockoutHire: 0.25,
  capHireMargin: 1.2,
  /**
   * Fulfilment contracts (midlate-game.md §5): when a channel is over band and hires cannot cover the load beyond
   * in-house capacity, contract `contractHeadroom` × that unmet load (up to the limit) if the channel's margin before
   * contract fees exceeds fee + retainer. Targets move only when they change by more than `contractDeadband` ×
   * min(channel load, contract limit).
   */
  contractHeadroom: 1.1,
  contractDeadband: 0.1,
  /** The platform bot contracts no support while its own apps carry more than this share of its hosted revenue. */
  contractOwnAppMax: 0.2,
  /** Self-funding fulfillment hires need only this many weeks of burn in the bank. */
  selfFundingBuffer: 2,
  /** Builders and office moves wait at most this long while a channel is over capacity. */
  capacityFirstWeeks: 13,
  /** Filler research (plain nodes) keeps at most this many queued once the plan's reachable targets are done. */
  fillerDepth: 2,
  /**
   * Filler only takes nodes at most this many eras behind the world (M15). Research cost grows with every node owned
   * (`1 + k·purchasedCount`), so a cheap leftover from an old era costs little RP itself but raises the price of every
   * later node by k × its base; with 300 nodes there are always dozens of such leftovers, and buying them taxed the
   * plan (moonshot path +34%). M14 filler was already ≥ 98% frontier nodes, so this keeps M14 behaviour.
   */
  fillerMaxEraLag: 1,
  /**
   * Filler skips tech nodes that unlock nothing the archetype can use (a component for one of its categories, one of
   * its categories, models or segments, or a feature). Processes stay eligible. M15: with 300 nodes the filler bought
   * every era 1–3 node by 2000 (+36–47 nodes vs M14), raising all later research costs by ~28%.
   */
  fillerUsefulTechOnly: true,
  /** Researcher focus: the first this-many queued nodes count in full, the rest at `queueTailWeight`. */
  queueHeadNodes: 1,
  queueTailWeight: 0.25,
  /** Round sizing trusts this fraction of the planned revenue (live products + R̂ of designs in development). */
  planRevenueTrust: 0.6,
  /** Loans: none smaller than this many weeks of burn, at most one per `loanGapWeeks`. */
  minLoanBurnWeeks: 4,
  /** Renewing a declining product needs F ≥ this × current F, or a quality target this much above its quality. */
  renewFeatureGain: 1.02,
  renewQualityGap: 5,
  loanGapWeeks: 13,
  aheadWeeks: 4,
  aheadCapFrac: 0.8,
  marketingPerProducts: 4,
  /** Compute (§2.5). */
  computeRentHeadroom: 1.1,
  computeBuyPayback: 60,
  computeEmaWeeks: 26,
  /** Salary review (§2.1). */
  raiseBelowRatio: 0.95,
  raiseTo: 1.05,
  raiseSkill: 70,
  raiseMorale: 55,
  starSkill: 80,
  starPayRatio: 1.1,
  /** Office: move up at ≥ this fraction of the cap. */
  officeFullFrac: 0.9,
  /** Crunch (§2.1): only staff with burnout below this; cooldown after a crunch. */
  crunchMaxBurnout: 40,
  crunchCooldown: 8,
  crunchLaunchWeeks: 4,
  crunchHustleWeeks: 6,
  crunchTargetWeeks: 8,
  /** Research (§4): a doctrine is queued if its path costs ≤ this many weeks of the discipline's RP; else retried. */
  doctrineRpWeeks: 26,
  doctrineRetryWeeks: 26,
  queueDepth: 6,
  /** Moonshot gating (§3.4). */
  moonshotSlackWeeks: 104,
  moonshotRollGate: 0.6,
  moonshotLastTick: 3150,
  /** Pivot (§2.8). */
  pivotMinTick: 2600,
  /** M35b: σ (shareAppetite) at least this after a pivot to Dominance: price for share in the segments it holds. */
  dominancePivotAppetite: 0.6,
  pivotEndSlack: 26,
  hardBlockTick: 2900,
  progressHistory: 9,
  /** Revenue EMA weight per week (product contribution tracking). */
  revenueEmaAlpha: 1 / 13,
  /** A product counts as "own host revenue" etc. only above this weekly revenue. */
  minRevenue: 1,
  /**
   * M30 D15 contract research (design-m30-b.md §1 Bots): at each quarter close in the grow tier, spend
   * spare / labHorizonWeeks a week, spare = cash − max(excessCashYears × annual revenue, labReserveWeeks ×
   * burn), capped at the budget that buys labCapFrac of the most the labs can add (average price 2.6 p0 at 0.9).
   * Set to 0 as soon as the tier drops. M30 balance round 1: labCapFrac 0.5 → 0.9 with research.contract.maxMult
   * 1 → 0.3: past era 4 the spend is a rounding error against a strategy bot's cash, so a sensible player buys
   * close to the ceiling; the bots now do too, and the ceiling (not the bots' restraint) bounds the labs.
   */
  labHorizonWeeks: 104,
  labReserveWeeks: 52,
  labCapFrac: 0.9,
  /** A standing contract research budget is only re-set when it moves by more than this fraction. */
  labDeadband: 0.2,
} as const;

/**
 * M31 novice bot (first-hour-m31.md §5): the naive bot plus the advisor. A hold (e.g. "Hold: hiring") stays in force
 * this many weeks after the advisor last showed it: a player who heeded a warning stops hiring for a quarter.
 */
export const NOVICE = {
  holdWeeks: 13,
} as const;
