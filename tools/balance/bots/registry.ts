// Every bot the harness can play, in default report order. Baselines first, then the strategy bots
// (GAME_DESIGN "Strategy depth requirements": ≥ 4 distinct strategies, one per victory path).
import { naiveBotDef } from './naive';
import { randomBotDef } from './random';
import { DEFAULT_STRATEGY_TUNING, strategyBotDef } from './strategy';
import type { BotDef } from './types';

/**
 * Strategy bots ↔ archetypes (src/data/archetypes.ts) ↔ victory paths (docs/specs/victory.md §5). A bot with
 * several archetypes picks one per run, which is how the hardware bot covers both Premium and Mass Market
 * doctrines and the AI bot covers AGI, Fusion and Quantum.
 * All four are scaffolds (research + staffing only) until products/market/rivals/finance/events land.
 */
export const STRATEGY_BOTS: BotDef[] = [
  strategyBotDef({
    ...DEFAULT_STRATEGY_TUNING,
    id: 'hardware',
    name: 'Hardware vertical',
    description: 'Kit computer → PC → console → smartphone → robotics; aims for Dominance. Archetypes: hardware_premium | hardware_mass.',
    archetypes: ['hardware_premium', 'hardware_mass'],
  }),
  strategyBotDef({
    ...DEFAULT_STRATEGY_TUNING,
    id: 'platform',
    name: 'Platform + ads',
    description: 'OS → browser → search + ads → app store / social; aims for Legacy. Archetype: platform_ads.',
    archetypes: ['platform_ads'],
  }),
  strategyBotDef({
    ...DEFAULT_STRATEGY_TUNING,
    id: 'saas',
    name: 'Enterprise SaaS',
    description: 'Dev tools → business DB / office → SaaS + cloud → enterprise AI; aims for Market Cap. Archetype: enterprise_saas.',
    archetypes: ['enterprise_saas'],
  }),
  strategyBotDef({
    ...DEFAULT_STRATEGY_TUNING,
    id: 'moonshot',
    name: 'AI moonshot',
    description: 'Data + compute → foundation models → a victory moonshot. Archetypes: ai_agi | ai_scale_fusion | quantum_hardware.',
    archetypes: ['ai_agi', 'ai_scale_fusion', 'quantum_hardware'],
  }),
];

export const BASELINE_BOTS: BotDef[] = [randomBotDef, naiveBotDef];

export const BOTS: readonly BotDef[] = [...BASELINE_BOTS, ...STRATEGY_BOTS];

export function botById(id: string): BotDef | null {
  return BOTS.find((b) => b.id === id) ?? null;
}

/** Resolves `--bots` (null = all). Throws on unknown ids, listing the valid ones. */
export function resolveBots(ids: readonly string[] | null): BotDef[] {
  if (ids === null) return [...BOTS];
  return ids.map((id) => {
    const def = botById(id);
    if (!def) throw new Error(`Unknown bot "${id}". Known bots: ${BOTS.map((b) => b.id).join(', ')}`);
    return def;
  });
}
