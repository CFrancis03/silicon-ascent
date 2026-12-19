// Bot interface for the balance harness. Bots play through the same public sim API as the UI: they read
// GameState through selectors and return Actions; the harness dispatches them with `applyAction` and then
// steps the week. Bots never mutate state and never touch the game's RNG (they get their own).
import type { Action, GameState, Rng, TickContext } from '../../../src/sim';

/**
 * `baseline`: random / naive bots that should lose. `strategy`: coherent strategies that should win sometimes.
 * `probe`: degenerate-strategy detectors (docs/specs/bots.md §5), excluded from the strategy requirements.
 */
export type BotKind = 'baseline' | 'strategy' | 'probe';

/**
 * `ready`: plays the whole game as designed. `scaffold`: plays only the systems that exist so far (staffing and
 * research); counted in the report but flagged, since its results say nothing about the strategy yet.
 */
export type BotStatus = 'ready' | 'scaffold';

/** One instance plays exactly one game, so a bot may keep per-run memory in its closure. */
export interface Bot {
  readonly id: string;
  readonly name: string;
  /**
   * Called once per week (before the tick runs) with the current state, the run's context (for validation via
   * `applyAction` and for content/balance lookups) and the bot's private seeded RNG. Returns the actions to
   * dispatch, in order. Actions the sim rejects are counted in the report as bot errors.
   */
  act(state: GameState, ctx: TickContext, rng: Rng): Action[];
  /** Per-run labels for the report, e.g. `{ archetype: 'hardware_mass' }`. Read once at the end of the run. */
  tags?(): Record<string, string>;
}

export interface BotDef {
  readonly id: string;
  readonly name: string;
  readonly kind: BotKind;
  readonly status: BotStatus;
  /** One line for the report. */
  readonly description: string;
  /**
   * Probes built on a full strategy bot plus one extra behaviour (probe-poach = hardware + headhunting): that bot's id.
   * The probe gate also passes when such a probe wins ≥ PROBE_PARENT_MARGIN less than its parent in the same run.
   */
  readonly parent?: string;
  create(options?: BotOptions): Bot;
}

/** Harness switches a bot honours (absent = off). */
export interface BotOptions {
  /** M35 `--no-labs`: strategy bots never call setContractResearch (the labs A/B check, m35-leftovers.md §7). */
  noLabs?: boolean;
}
