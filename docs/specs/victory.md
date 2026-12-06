# Spec: Victory, Defeat & Score (M5)

Binding: `docs/specs/architecture.md` ("Victory paths ↔ strategies", Lead decisions on bankruptcy, Legacy and Moonshot). Owns pipeline step 10 and the shared `endRun` used by every system that can end a run. Reads `economy.md` (`negativeCashWeeks`), `finance.md` (`valuation`, `public`, `boardPressure`, `founderEquity`), `market.md` (`segmentShares`, `legacyShare`, live products), `research.md` (`victoryMoonshot`), `events-eras.md` (`world.era`). Numbers: `BALANCE.victory` (`V`), score in `V.score` (`S`).

## 1. Purpose
Pillars: **Decisions with tradeoffs** (each path demands a different company: going public, owning hardware, betting on research, or building an ecosystem, and committing to one costs the others) and the pitch's **"Losing is common. Winning feels earned."** Player decision: *which path do I commit to, and when do I abandon it?* For balance, each path maps to one strategy archetype (market.md §9) and has its own knobs, so the harness can tune them independently.

## 2. State
```ts
type VictoryPath = 'marketCap' | 'dominance' | 'moonshot' | 'legacy';                 // exists
type DefeatReason = 'bankruptcy' | 'fired' | 'timeout' | 'sold';                      // 'sold' added: exit, counts as a loss
type Outcome = { kind: 'victory'; path: VictoryPath; tick: number } | { kind: 'defeat'; reason: DefeatReason; tick: number };
interface ScoreBreakdown {
  outcome: number; wealth: number; tech: number; market: number; speed: number;
  subtotal: number; difficultyMult: number; total: number; legacyPoints: number;
  founderWealth: number;                                   // $ shown on the end screen
}
interface VictoryState {                                   // new top-level slice `GameState.victory`
  marketCapWeeks: number;                                  // consecutive weeks the Market Cap condition held
  dominanceWeeks: number; dominated: string[];             // consecutive weeks; segment ids dominated this tick
  legacyWeeks: number; thirdPartyEma: number; hostedFracEma: number;
  ecosystemEma: number;                                    // M15-E: EMA of third-party $/week on the player's platforms
  progress: Record<VictoryPath, number>;                   // 0..1 for the UI and bots
  stats: { peakValuation: number; peakAnnualRevenue: number; segmentWeeksLed: number;
           peakLegacyShare: number; peakDominated: number; moonshotsCompleted: number };
  score: ScoreBreakdown | null;                            // set by endRun
}
```

## 3. Per-tick logic (pipeline step 10)
0. If `status !== 'running'` return.
1. **Defeats first** (you must be solvent and in charge to win):
   - *Bankruptcy*: `company.negativeCashWeeks ≥ BALANCE.economy.bankruptWeeks` (Lead decision: cash ≤ 0 at end of week, 4 consecutive weeks).
   - *Fired*: `finance.boardPressure ≥ BALANCE.finance.maxPressure && finance.founderEquity < BALANCE.finance.controlEquity`.
2. **Trackers** (one pass over segments and live products; `E = world.era`, `worldSize = Σ_s market.segments[s].size`, `α = BALANCE.market.shareEma`):
   - *Market Cap*: `held = E ≥ V.marketCap.minEra ∧ (V.marketCap.requirePublic ? finance.public ≠ null : true) ∧ finance.valuation ≥ V.marketCap.threshold`; `marketCapWeeks = held ? +1 : 0`.
   - *Dominance*: `dominated = { s : segmentShares[s].player ≥ V.dominance.share ∧ size_s ≥ V.dominance.minSegmentFrac × worldSize }`; `held = E ≥ V.dominance.minEra ∧ |dominated| ≥ V.dominance.segments`; `dominanceWeeks = held ? +1 : 0`. ("At once for 2 years" = 104 consecutive weeks; the 13-week share EMA already smooths single bad weeks.)
   - *Legacy* (Lead decision: share of **revenue** of products sold that run on your platform): over live products (player + rivals) in categories with non-empty `hostCategories`: `onPlayer` = Σ revenue with `platformId` owned by the player, `thirdParty` = the part of it owned by rivals, `hostedAll` = Σ revenue; `allRev` = Σ revenue of all live products. `thirdPartyEma += α × (thirdParty / max(1, onPlayer) − thirdPartyEma)`; `hostedFracEma += α × (hostedAll / max(1, allRev) − hostedFracEma)`; `ecosystemEma += α × (thirdParty − ecosystemEma)` ($/week). `held = E ≥ V.legacy.minEra ∧ market.legacyShare.player ≥ V.legacy.share ∧ thirdPartyEma ≥ V.legacy.minThirdParty ∧ hostedFracEma ≥ V.legacy.minHostedFrac ∧ ecosystemEma × weeksPerYear ≥ V.legacy.minEcosystem`; `legacyWeeks = held ? +1 : 0`. The last term (M15-E, §9) is an **absolute** size: the other companies building on your platforms must earn at least `minEcosystem` a year. The share terms saturate as soon as a platform leads its niche; the ecosystem keeps growing with the world economy, so it is a condition the leader has to keep earning, not one that holds by default from the first week of the era.
   - *Stats*: peaks of `finance.valuation`, `finance.revenueEma × 52`, `legacyShare.player`, `|dominated|`; `segmentWeeksLed += #segments where the player has the top share and ≥ S.leadMinShare`; `moonshotsCompleted` = owned moonshot nodes.
   - *Progress* (UI/bots): `progress[p] = V.progressMetricWeight × min(1, metric_p) + (1 − V.progressMetricWeight) × min(1, weeks_p / hold_p)` with metrics `valuation / threshold` (× 0.5 while private if `requirePublic`), `Σ top-5 min(1, share_s / share) / segments`, `min(legacyShare / share, ecosystemEma × weeksPerYear / minEcosystem)` (M15-E; the ecosystem term is 1 when `minEcosystem = 0`), and for moonshot the best `progress / cost` over unowned victory moonshots (`weeks/hold` term = 0).
3. **Victories**, first satisfied in `V.order` (`['moonshot', 'marketCap', 'dominance', 'legacy']`):
   moonshot `research.victoryMoonshot ≠ null ∧ E ≥ V.moonshot.minEra` (research never sets it for a node a rival completed first, rivals.md §3.4; the progress metric skips such nodes); marketCap `marketCapWeeks ≥ V.marketCap.holdWeeks`; dominance `dominanceWeeks ≥ V.dominance.holdWeeks`; legacy `legacyWeeks ≥ V.legacy.holdWeeks` → `endRun(victory)`.
4. **Timeout**: `tick + 1 ≥ BALANCE.time.endTick` (3496 = 2045-01-02) → `endRun(defeat 'timeout')` (existing M0 rule; a victory on the final tick still counts because step 3 runs first).

**`endRun(state, outcome, ctx, salePrice: number | null): GameState`** (exported; used here, by finance `acceptBuyout`, and by the `sellCompany` event effect): `status = victory ? 'won' : 'lost'`, `outcome`, `events.pending = null`, score (below), log entry. When called during step 1, `step` already returns early on a non-running status (tick.ts).

**Score** (also the input to meta-progression, M7):
```
founderWealth = reason = 'sold'       ? salePrice × founderEquity
              : reason = 'bankruptcy' ? 0
              : founderEquity × max(0, finance.valuation)
outcome = S.outcomeBase[victory ? 'victory' : reason]
wealth  = S.wealthPts × log10(1 + founderWealth / S.wealthRef)
tech    = S.perTech × research.purchasedCount + S.perMoonshot × stats.moonshotsCompleted
market  = min(S.marketCap, S.perSegmentYearLed × stats.segmentWeeksLed / 52 + S.legacyPeakPts × stats.peakLegacyShare)
speed   = victory ? S.perYearEarly × max(0, (endTick − tick) / 52) : 0
total   = round((outcome + wealth + tech + market + speed) × ctx.diff.scoreMult);  legacyPoints = floor(total / S.scorePerLegacyPoint)
```
Example (Hard, Market Cap win at tick 2,713 ≈ 2030, 30% of $2T, 70 nodes, capped market 2,000): `(5000 + 5778 + 700 + 2000 + 1506) × 1.6 ≈ 23,974`, 47 LP. A $50B sale at 25% equity on Hard: `(1000 + 4097 + 500 + 800) × 1.6 ≈ 10,235`. Every victory outscores any exit or timeout with the same wealth.

## 4. Player actions
None of its own: victory is evaluated, not claimed. The only voluntary ending is selling the company (finance `solicitBuyout`/`acceptBuyout`, or accepting `rival_acquisition_offer`), which is a scored **loss** by design so "sell at the peak" never beats winning.

## 5. Tuning knobs (`BALANCE.victory`)
```ts
order: ['moonshot', 'marketCap', 'dominance', 'legacy'], progressMetricWeight: 0.8,
marketCap: { threshold: 2e12, holdWeeks: 13, requirePublic: true, minEra: 1 },
dominance: { share: 0.6, segments: 5, holdWeeks: 104, minSegmentFrac: 0.04, minEra: 4 },
moonshot:  { minEra: 1, costMult: 1, chanceAdd: 0 },      // applied by research to victory moonshots only (§6)
legacy:    { share: 0.5, holdWeeks: 52, minThirdParty: 0.3, minHostedFrac: 0.15, minEra: 4, minEcosystem: 0 },  // reference values; live numbers in balance.ts (§9)
score: { outcomeBase: { victory: 5000, timeout: 1500, sold: 1000, fired: 500, bankruptcy: 0 },
         wealthPts: 1000, wealthRef: 1e6, perTech: 10, perMoonshot: 400,
         perSegmentYearLed: 25, leadMinShare: 0.3, legacyPeakPts: 1000, marketCap: 2000,
         perYearEarly: 100, scorePerLegacyPoint: 500 },
```
**Difficulty**: `scoreMult`* 0.5 / 1 / 1.6 / 2.2 (story/normal/hard/brutal). Thresholds are **identical across difficulties** so win rates stay comparable; difficulty acts through rivals, markets, events and the board.

**Per-path tuning map** (the balance harness should change only a path's *primary* knobs to move that path; monotone: higher threshold/hold/minEra → fewer and later wins):
| Path | Archetype / bot (market.md §9) | Primary knobs (`BALANCE.victory`) | Shared levers (avoid for per-path tuning) | Hard target |
|---|---|---|---|---|
| Market Cap | Enterprise SaaS (hardware secondary) | `marketCap.threshold`, `holdWeeks`, `requirePublic`, `minEra` | `finance.baseMultiple/growthAdjMax`, `world.episodes.aiBoom.bubble.valuation` (a bubble lifts every public company) | win rate 25–60%, median win tick 2,600–3,100 |
| Dominance | Hardware vertical | `dominance.share`, `segments`, `holdWeeks`, `minSegmentFrac`, `minEra` | market `betaFeature`, rivals `enterBest`/`priceWar` | median 2,100–2,900 |
| Moonshot | AI moonshot | `moonshot.costMult`, `chanceAdd`, `minEra` | research `moonshotDefaults`, `eraMult[5]`, compute prices | median 2,600–3,300 |
| Legacy | Platform + ads | `legacy.share`, `holdWeeks`, `minThirdParty`, `minHostedFrac`, `minEra`, `minEcosystem` (the timing knob: higher → later wins) | market `betaNet/betaEco/feeElasticity`, rivals' `choosePlatform` | median 2,100–2,900 |
Separation: `requirePublic` keeps a private hardware vertical off the Market Cap path (going public brings quarterly expectations, covenants and listing costs); Dominance needs 5 of 9 segments, out of reach for the 4-segment SaaS mix; Legacy needs ≥ 30% third-party hosted revenue, so a walled garden full of its own apps doesn't qualify; Moonshot gating is cost and compute. The `minEra` gates (Dominance/Legacy era 4 ≈ tick 1,408 at the earliest) are hard floors under the ≥ 2,000-tick median requirement; the hold windows supply the rest. The harness report should list per path: win rate, median win tick, and which bot won.

## 6. Interactions
**Reads**: `company.negativeCashWeeks`; `finance.valuation/public/boardPressure/founderEquity/revenueEma`; `market.segments/segmentShares/legacyShare`; live player and rival products (`platformId`, `ownerId`, `last.revenue`, category `hostCategories`); `research.victoryMoonshot/purchasedCount/owned`; `world.era`; `ctx.diff.scoreMult`. **Writes**: `victory.*`, `status`, `outcome`, `events.pending` (cleared), `log`. **Requires of research**: the cost formula gains `× V.moonshot.costMult` and the success chance `+ V.moonshot.chanceAdd` for nodes whose `moonshot.victory ≠ null` (defaults are neutral; this lets the harness tune the Moonshot path without touching accelerator moonshots). **Counter-pressure owned elsewhere**: antitrust (events-eras.md, M&A block at 70% in finance.md) bites Dominance and Legacy; board/covenants bite Market Cap; failed rolls and compute bite Moonshot.

## 7. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Dominate tiny or dying segments | Only segments ≥ 4% of world spend count; obsolete-era segments shrink. |
| Spike market cap for a week (hype guidance, bubble) | 13 consecutive weeks; sentiment mean-reverts; hype raises the next quarter's bar. A long bubble is a real timing window, and its knob is listed above. |
| Legacy from your own apps on your own walled platform | ≥ 30% of hosted revenue must come from rivals; walled-garden fees push rivals to other hosts (`feeElasticity`). |
| Legacy from an early niche platform | `minEra` and hosted categories must be ≥ 15% of all product revenue. |
| Legacy the week the era opens (shares saturate at 1.0 in a niche the platform already owns) | `minEcosystem`: third parties must earn an absolute amount on your platforms each year, which only a platform at world scale reaches (M15-E). |
| Buy rivals to reach 60% shares | M&A blocked at 70% combined share, antitrust event at 50%, acquired techs raise research costs. |
| Sell at the peak for points | Exit base 1,000 vs 5,000 for a victory, no speed bonus, counted as a loss by the harness. |
| Stall to 2045 for a safe score | Timeout base 1,500 and no speed bonus; the speed term rewards earlier wins. |
| Save-scum the moonshot roll | The roll uses `state.rng`: the same save and actions give the same result. |
| Research-spam for tech points | 10 points per node, against 5,000 for winning; spreading RP thin loses runs. |

## 8. Test cases
1. **Bankruptcy**: `negativeCashWeeks` 3 → running; 4 → `lost/bankruptcy`; a same-tick `victoryMoonshot` still ends as bankruptcy (defeats first).
2. **Fired**: pressure 100, equity 0.49 → `lost/fired`; equity 0.50 or pressure 99.9 → running.
3. **Timeout**: running at tick 3,495 → `lost/timeout` with tick 3,495; if a victory condition is met that same tick → `won`.
4. **Market Cap**: public, `valuation ≥ 2e12` for 12 weeks then one week below → counter resets; 13 consecutive → `won/marketCap` on the 13th; a private company at 3e12 never wins (`requirePublic`).
5. **Dominance**: 5 qualifying segments for 103 weeks → running, 104th → won; a dominated segment under 4% of world size doesn't count; in era 3 the counter stays 0.
6. **Legacy**: `legacyShare` 0.55 with `thirdPartyEma` 0.2 → never; with 0.35 and `hostedFracEma` ≥ 0.15 for 52 weeks → won; EMA math checked on a 2-product fixture (incl. `ecosystemEma`, own apps excluded). `minEcosystem` above the fixture's third-party $/year → never, and progress = 0.8 × ecosystem ratio; below → won as before; a one-week drop of third-party revenue does not reset the hold, a lasting one does.
7. **Moonshot & order**: `victoryMoonshot = 'agi'` → `won/moonshot` the same tick; moonshot and Market Cap satisfied together → path `moonshot`.
8. **Score**: fixed inputs reproduce the Hard Market Cap example (±1); a sale uses `salePrice × founderEquity`; bankruptcy wealth 0; `legacyPoints = floor(total / 500)`; story halves the total.
9. **endRun from an action**: `acceptBuyout` in step 1 → `step` returns with status `lost`, outcome `{defeat, sold}`, `score` set, `events.pending` null, tick not advanced.
10. **Progress & determinism**: `progress` stays in [0, 1] for all paths over a 3,500-tick seeded run and is identical across two runs; the victory step costs < 10 ms per full game.
