# Architecture contract (studio lead)

Every subagent follows this. If something here blocks you, say so in your reply; don't silently diverge.

## Layers
- `src/sim/` — pure deterministic TS. No React/DOM/`Math.random`/`Date.now`/`performance.now`. Types in `src/sim/types/`.
- `src/data/` — content only (typed constants, no logic). `src/data/index.ts` exports `gameData: GameData`. `src/data/balance.ts` exports `BALANCE` (all tunable numbers, nested by system) and `DIFFICULTY` (per-level multipliers for story/normal/hard/brutal).
- `src/ui/` — React + Zustand. Reads state through selectors in `src/sim/selectors.ts` (pure functions), changes it only via `dispatch(action)`.
- `tools/validate/` — data validator (`npm run validate:data`). `tools/balance/` — bots + harness (`npm run balance`).

## Core API (`src/sim/index.ts` re-exports)
```ts
createGame(opts: { seed: number; difficulty: Difficulty; scenarioId?: string }, data?: GameData, balance?: Balance): GameState
applyAction(state, action: Action, ctx): { state: GameState; error: string | null }   // validates; invalid → unchanged state + error
step(state, actions: Action[], ctx): GameState    // apply actions in order, then run one tick (1 week) of systems
makeContext(state, data = gameData, balance = BALANCE): TickContext
serialize(state): string; deserialize(json): GameState  // versioned; save→load→save byte-identical
```
`TickContext = { rng: Rng; data: GameData; balance: Balance; diff: DifficultyMods }`. Systems read numbers from `ctx.balance`/`ctx.diff`, never import `balance.ts` directly (tests and the balance harness inject overrides).

## RNG
`src/sim/rng.ts`: small fast PRNG (e.g. sfc32) whose state (4×uint32) lives in `state.rng`. `step` builds an `Rng` from `state.rng`, systems draw from `ctx.rng`, and the final rng state is written back. API: `next() (0..1)`, `int(lo, hi)`, `chance(p)`, `pick(arr)`, `weighted(items, weightFn)`, `normal(mean, sd)`. Every random draw in the game goes through it.

## State rules
- `GameState` is plain JSON: no classes, Maps, Sets, functions, `undefined`, `NaN`, `Infinity`. Use `null` for "none". Collections are arrays (ordered) or `Record<string, T>` keyed by id.
- Systems are `(state, ctx) => GameState` and **never mutate their input**: copy what changes (spread). A test runs ticks on a deep-frozen state to enforce this.
- IDs come from `state.nextId` (counter), never random strings.
- Top-level shape (systems add fields inside their own slice; the save `version` stays at 1 until the first playable build (end of M5); after that, bump it + add a migration in `save.ts` on every shape change):
```ts
interface GameState {
  version: number; seed: number; rng: [number, number, number, number];
  tick: number;                 // weeks since 1978-01-02; tick 0 = start
  difficulty: Difficulty; status: 'running' | 'won' | 'lost'; outcome: Outcome | null;
  nextId: number;
  company: CompanyState;        // cash, staff, candidates, office, reputation{consumer,enterprise,investor}, techDebt, morale, compute, data
  research: ResearchState;      // owned techs, active projects, RP banks per discipline, doctrines chosen/locked
  products: ProductState[];     // player products (dev + live)
  market: MarketState;          // segments' current size/demand, per-segment shares
  rivals: RivalState[];         // aggregated AI companies (no individual staff)
  finance: FinanceState;        // equity, rounds, loans, IPO/stock, board pressure, quarterly ledger
  events: EventsState;          // pending choice (or null), cooldowns, fired-once flags
  world: WorldState;            // era (1-6), world tech progress, macro state (bubble/recession)
  history: HistoryState;        // bounded ring buffers for sparklines (weekly cash, revenue, RP, share…)
  log: LogEntry[];              // bounded (last ~200) player-facing messages
}
```

## Tick pipeline (`src/sim/tick.ts`, fixed order)
1. actions (player/bot) → 2. staff (morale, burnout, quits, RP output) → 3. research → 4. development (products in dev) → 5. market (demand, shares, unit sales, revenue) → 6. rivals → 7. finance (cash flow, burn, loans, funding, stock, board) → 8. events → 9. world/era → 10. victory/defeat → 11. history/log trim.
Each system lives in its own file `src/sim/systems/<name>.ts` with tests in `src/sim/systems/<name>.test.ts` (or `src/sim/__tests__/`).

## Actions
`Action` is a discriminated union in `src/sim/types/actions.ts` (`{ type: 'hire'; candidateId: string }`, …). The UI and the bots use exactly the same actions. Pending events are resolved with `{ type: 'resolveEvent'; choiceIndex }`; if a pending event is ignored for `BALANCE.events.autoResolveWeeks`, its first choice is applied automatically (so headless runs never stall).

## Performance budget
A full headless game (≈3,500 ticks, 5 rivals, late-game scale) must run in **≤ 0.5 s** in Node; the balance harness plays thousands. Rivals and the market are aggregate models; player headcount is individual employees but capped by office tier (top tier a few hundred), with later-era scale coming from productivity multipliers, not more objects. Avoid per-tick O(n²) work and deep clones.
Timing tests (names tagged `[perf]`: core full game, research integration, achievements, `market.perf.test.ts`) assert their wall-clock budget **only with `PERF_STRICT=1`**. `npm test` runs the same scenarios and their functional assertions but skips the elapsed-time `expect`, so the parallel suite stays deterministic on a loaded machine. `npm run test:perf` runs just the `[perf]` tests with `PERF_STRICT=1` and no file parallelism; run it on an idle machine before a perf-sensitive merge. New timing tests use `PERF_STRICT` / `PERF_TEST_TIMEOUT_MS` from `src/sim/test-utils.ts`.

## Victory paths ↔ strategies (for designers and balance)
Each victory path should map mainly to one strategy archetype so the balance tester can tune them independently:
Market Cap ($2T) ↔ enterprise SaaS / hardware; Dominance ↔ hardware vertical; Moonshot ↔ AI research; Legacy (platform hosts ≥50% of products sold) ↔ platform + ads. Every victory path's thresholds live in `BALANCE.victory`.
On Hard, a competent strategy should usually win (if at all) after tick 2,000 (≈2016).

## Lead decisions (log)
- Bankruptcy: cash **≤ 0** at end of week for `bankruptWeeks` (4) consecutive weeks.
- Legacy victory measures share of **revenue** of products sold that run on your platform (units aren't comparable across categories).
- Moonshot victory = AGI, Quantum Supremacy or Fusion-Powered Datacenters. Planetary Mesh / Autonomous Robotics Fleet are non-victory moonshots that accelerate Legacy / Dominance+Market Cap.
- Era-change salary step-up (unitSize ramp) is accepted.
- Content types (`TechNode`, `Component`, `ProductCategory`, `Segment`, `BusinessModel`, events, rivals archetypes, …) live in `src/sim/types/content.ts`; `GameData` in `src/sim/types/data.ts`.
- (M4/M5 specs, signed off) `mod(state, key)` = `research.modifiers` combined with `events.tempMods` (timed event modifiers), so every system picks them up unchanged. New top-level slice `victory: VictoryState`; `DefeatReason` gains `'sold'` (selling the company = scored exit, status `'lost'`); every run-ending path goes through victory.md's `endRun`. `finance.zeroCashWeeks` is dropped (economy's `company.negativeCashWeeks` is the bankruptcy counter).
- (M4/M5 specs, signed off) Shared helpers: `eraScale(E) = economy.wageIndex[E] × economy.unitSizeByEra[E]` (`src/sim/scale.ts`, era-agnostic money in content and knobs); finance's `valuationOf` is the one valuation formula for the player and rivals. At an era transition world sets `eraStartTick = tick + 1` and resets `market.segments[*].weeksInEra`. Research multiplies victory-moonshot cost by `BALANCE.victory.moonshot.costMult` and adds `chanceAdd` to their success chance (neutral defaults), so the Moonshot path can be tuned on its own.
- Selling the company = status `'lost'`, reason `'sold'` (scored exit; not a win for balance). Market Cap victory requires being public. Techs gained via acquisition count toward `purchasedCount` (that is the cost of buying). Difficulty field name is `researchCostMult` (code wins over spec).
- Rivals don't attempt moonshots for now; `BALANCE.rivals.moonshotAttemptChance` (default 0) exists as a balance lever for the AI path.
- **Money scale (structural, fix in M3):** world spend dwarfs garage burn, so a tiny share would be hugely profitable and break scarcity. Market revenue is therefore gated by (a) per-product **awareness** built by marketing and (b) company **fulfillment capacity** (Ops/Sales/Support headcount × unitSize × productivity, plus compute for hosted products). Growth requires hiring/capex → funding → dilution. See market.md §5 amendment.
- (M7, progression.md) The meta profile lives outside `GameState` and is never read by the tick pipeline. It reaches a run only through `createGame` options (`loadout`, `runId`, `profileId`). New top-level slice `meta: RunMetaState` (scenario, resolved and capped `bonuses`, earned achievements, trackers); `SAVE_VERSION` is bumped and the migration adds neutral `meta`. The player modifier table becomes techs ⊗ `meta.bonuses.mods` ⊗ `events.tempMods`, and every player-cache rebuild must include it (rivals never do). `scoreRun`'s `legacyPoints` is multiplied by `meta.lpMult` (the score total is unchanged). Pipeline step 11 gains the achievements check (every `BALANCE.meta.achievementCheckWeeks`). The harness always runs with neutral bonuses.
- Bot policy constants (hiring mix, price grid, payback, etc.) live in `tools/balance/bots/policy.ts` (`BOT_POLICY`), not `src/data/balance.ts`: they are player behaviour, not game rules. M6 tunes `BALANCE`; bots change only to fix incompetence. Probe bots (garage, no-tree, spam, money) detect degenerate strategies — any probe winning ≥ 5% on Hard fails "no dominant strategy".
