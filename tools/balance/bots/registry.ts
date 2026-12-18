// Every bot the harness can play, in default report order: baselines, the strategy bots (GAME_DESIGN "Strategy
// depth requirements": ≥ 4 distinct strategies, one per victory path), then the degenerate-strategy probes.
import { naiveBotDef } from './naive';
import { noviceBotDef } from './novice';
import { PROBE_CONFIGS } from './probes';
import { randomBotDef } from './random';
import { strategyBotDef, strategyConfig } from './strategy';
import type { BotDef } from './types';

/**
 * Strategy bots ↔ archetypes (src/data/archetypes.ts) ↔ victory paths (docs/specs/victory.md §5). The HW bot's
 * Pricing doctrine draw picks hardware_premium | hardware_mass; the AI bot draws ai_agi | ai_scale_fusion |
 * quantum_hardware first (docs/specs/bots.md §3–4).
 */
export const STRATEGY_BOTS: BotDef[] = [
  strategyBotDef(
    strategyConfig('hardware', 'Hardware vertical', 'Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).'),
  ),
  strategyBotDef(strategyConfig('platform', 'Platform + ads', 'OS → browser → search + ads → app store / social → foundation model; aims for Legacy (platform_ads).')),
  strategyBotDef(strategyConfig('saas', 'Enterprise SaaS', 'Dev tools → business DB / office → network gear → SaaS + cloud → enterprise AI; aims for Market Cap.')),
  strategyBotDef(strategyConfig('moonshot', 'AI moonshot', 'Dev tools → search (data) → cloud → foundation model → a victory moonshot (ai_agi | ai_scale_fusion | quantum_hardware).')),
];

export const BASELINE_BOTS: BotDef[] = [randomBotDef, naiveBotDef, noviceBotDef];

export const PROBE_BOTS: BotDef[] = PROBE_CONFIGS.map(strategyBotDef);

export const BOTS: readonly BotDef[] = [...BASELINE_BOTS, ...STRATEGY_BOTS, ...PROBE_BOTS];

/** `--bots` group aliases. */
export const BOT_GROUPS: Readonly<Record<string, readonly BotDef[]>> = {
  all: BOTS,
  baselines: BASELINE_BOTS,
  strategy: STRATEGY_BOTS,
  probes: PROBE_BOTS,
};

export function botById(id: string): BotDef | null {
  return BOTS.find((b) => b.id === id) ?? null;
}

/** Resolves `--bots` (null = all) with group aliases (all, baselines, strategy, probes). Throws on unknown ids. */
export function resolveBots(ids: readonly string[] | null): BotDef[] {
  if (ids === null) return [...BOTS];
  const out: BotDef[] = [];
  for (const id of ids) {
    const group = BOT_GROUPS[id];
    const defs = group ? [...group] : [botById(id)];
    for (const def of defs) {
      if (!def) {
        throw new Error(`Unknown bot "${id}". Known bots: ${BOTS.map((b) => b.id).join(', ')}; groups: ${Object.keys(BOT_GROUPS).join(', ')}`);
      }
      if (!out.includes(def)) out.push(def);
    }
  }
  return out;
}
