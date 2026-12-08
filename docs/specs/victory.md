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

## 9. M15-E: Legacy timing (as built)
**Problem.** After M15-C the platform and hardware bots won Legacy at median ticks 1,995 and 2,058 (M14: 2,750 and 2,151), i.e. at era 5 (opens at its window start, tick ≈ 1,775, for every bot) + the 175-week hold. In those runs the three relative conditions (`legacyShare ≥ share`, `thirdPartyEma ≥ minThirdParty`, `hostedFracEma ≥ minHostedFrac`) were already true before era 5 and stayed true, so `minEra` + `holdWeeks` set the win tick and a longer hold only moved it 1:1 while costing the hardware bot, whose holds are short.
**Why platform's third-party share rose (0.76 → 0.91 median peak).** The platform bot's own games fell behind: on the 300-node tree its filler no longer buys `sw_3d_engine` (era 3, not on the platform research list; M14 filler bought it in era 3, M15-C's `fillerMaxEraLag`/`fillerUsefulSet` rules and the larger era-3 frontier crowd it out), so its games stayed on 2D engines while more rival games, priced ~2.7× higher, moved onto its OS. Measured on the first 10 Hard platform seeds: `sw_3d_engine` owned by tick 1,500 in 8/10 runs in M14 (ticks 1,145–1,301), 1/10 in M15-C, 0/10 after M15-E. Seed 1912100001 at tick 1,300: M14 own games $37M/week vs rivals $1M; M15-C $9M vs $21M. The legacy share was already 1.0 in era 4 in both. The bot competence gap is listed for the bots owner (adding `sw_3d_engine` to the platform era-3 list would restore M14 behaviour and lower its third-party share, making Legacy harder for it).
**Rule.** `minEcosystem`: third-party revenue on the player's platforms, EMA × weeks/year, must reach an absolute bar (§3). It grows with the world economy (platform median ~$40B/yr at era 5 start, ~$100B at 2,300, ~$230B by 2,600), so it is earned rather than inherited, and it ends the "win at era 5 + hold" pattern. Hardware's ecosystem (rival games on its consoles/phones) peaks at a median ~$120B in era 5 and is lost to the incumbent's OS as it grows (rivals pick the single host with the largest installed base, `choosePlatform`, and the hardware bot's base is split across 4–6 SKUs), so the bar and the hold are set where the hardware bot still wins ~40%.
**Numbers** (`BALANCE.victory.legacy`): `share 0.85 → 0.8`, `holdWeeks 175 → 117`, `minEcosystem 0 → 1e11`; `minThirdParty 0.7`, `minHostedFrac 0.09`, `minEra 5` unchanged. Options measured on 80 Hard runs (platform / hardware win %, median win tick): M15-C 56/1,983, 46/2,058; `minEra 6` (offline model) platform 25–38%, hardware 0–13% (era 6 opens at its window cap 2,608, where foundation-model hosting breaks most ecosystems); hold 350–700 (model) hardware 7–25%; `minEcosystem 1e11, hold 104, share .85` 44/2,387, 38/2,225; `0.8e11, 130, .85` 40/2,372, 41/2,185; `1.1e11, 130, .75` 56/2,519, 38/2,284; `1.3e11, 104, .65` 65/2,551, 36/2,325; `1.1e11, 130, .8` 50/2,508, 33/2,268; `0.9e11, 104, .8` 56/2,371, 46/2,194; **built `1e11, 117, .8` 53/2,429, 40/2,239**. 200-run Hard (fingerprint 45ed146f9cb315bd): platform 45.5% at median 2,424, hardware 43.5% at 2,236; all 6 gates pass (PROGRESS.md, M15-E).
**Open (structural, for the lead).** Hardware Legacy cannot land much later than ~2,250 without losing most of its wins; pushing it to 2,500 needs one of: host choice by the owner's *total* installed base in the host category (a platform family, not a SKU), installed base carried to a successor version, or a hardware Dominance path that the bot can reach (its peak is 3 of 5 segments).

## 10. M16: hardware Legacy timing (host families)
**Problem.** §9's open item: the hardware bot's Legacy wins landed at a median ~2,236 (200-run Hard), because its ecosystem (rival games on its consoles and phones) peaked at ~$120B/yr in era 5 and then drifted to the incumbent's OS. Rivals chose the single host product with the largest installed base, and the hardware bot splits its base across 4–6 SKUs, so a later bar or a longer hold cost most of its wins.
**Rule change (market.md §5 step 7).** `choosePlatform` scores **host families** (one owner's live products of one host category) by their summed `installedBase + users`, then hosts on that family's biggest member. A multi-SKU console or phone line now competes for third-party software as one platform, as real console and phone families do. Installed base is still per SKU (no carry-over to successors), and the market's network/host utility terms are unchanged.
**What the diagnosis found.** Host families alone barely moved hardware at the M15-E numbers (80 Hard runs, seed 1: 40%/2,239 → 40%/2,240; peak ecosystem median $124B → $129B). The hardware ecosystem is usually one big rival game, and it leaves when (i) a rival OS family outgrows the bot's phone line (OS bases keep growing in era 5, phone bases plateau), (ii) the game's owner ships its own OS (no fee to itself), or (iii) the bot's doctrines make its phones unattractive: Vertical Integration (`platformAttract` ×0.6) × Walled Garden (×0.75) = 0.45 vs Platform Ecosystem × Open Platform = 2.1. Hardware win rate with Platform Ecosystem 70% vs Vertical Integration 28%; Open Platform 62% vs Walled Garden 17%. Late in the run its hold also fails on `share` (rival app stores, clouds and models grow the hosted pool) rather than on the ecosystem. Host families do pay off once the hold is longer and the bar higher: at the final Legacy numbers, 80 runs, old rule → new rule: hardware 32.5% → 41%, platform 45% → 45%, SaaS 47.5% → 57.5% (rival SaaS apps now pool on the SaaS bot's cloud SKUs).
**Numbers (M16).** `legacy.share 0.8 → 0.65`, `minThirdParty 0.7 → 0.6`, `holdWeeks 117 → 143`, `minEcosystem 1e11 → 1.7e11`; `marketCap.threshold 6.2e13 → 7.0e13` (SaaS); `moonshot.costMult 1.6 → 1.7` (AI bot); hardware bot Integration draw `.6/.4 → .4/.6` (bots.md §4; Vertical Integration keeps a carrier: the AI bot at .5). Measured, 80 Hard runs (HW / PL win %, median win tick): share .65, hold 130, 1.6e11, tp .7: 31/2,441, 48/2,578; share .5: 36/2,460 (tp .7), 39/2,466 (tp .6) but the AI bot takes ~15 Legacy wins (60%); share .6: 33/2,443; hold 104 + 1.8e11: 33/2,494; `feeElasticity 4`: 35/2,479, 54/2,930; + `hostIBExp 0.5`: 36/2,444; `rehostWeeks 104`: 33/2,444 (all reverted). With the HW Integration draw: .65/130/1.6e11/.6: 44/2,445; 1.8e11: 40/2,520, 43/2,605; **built .65/143/1.7e11/.6: 41/2,504, 45/2,603**.
**200-run Hard (seed 1, rules hash 89062295e1675ecf, fingerprint b5139cc3246244f2), 6/6 PASS:** hardware 45.5% (Legacy, median 2,501), platform 41.5% (Legacy, 2,602), SaaS 47% (Market Cap 93 at 3,391, Legacy 1), AI 51.5% (Moonshot 66 at 3,157, Dominance 32 at 2,998, Legacy 4 at 2,882, Market Cap 1); spread 10 pp.

## 11. M17: platform bot researches `sw_3d_engine` again
**Bot change (bots.md §3.2).** `sw_3d_engine` is third on the platform bot's E3 list (the path queues `hw_mono_display` and `hw_color_display`). Owned by tick 1,500 on the first 20 Hard platform seeds: 1/20 before, 20/20 after (ticks 1,004–1,098; M14 8/10). Own games at tick 1,300: median ~$19M/week → ~$26M/week. Placing it last on the E3 list instead: 31% wins on 80 runs (vs 37.5%), so it stays third.
**Effect.** Platform Legacy needs rival games on its OS: its app store cannot launch until a rival ships a smartphone (none in the world until ~tick 2,600 in the traced runs, era 6), so the era-5 ecosystem is rival games, and stronger own games take their share. Peak ecosystem median $232B → $111B/yr, peak third-party 0.91 → 0.74. 200-run Hard with the bot change alone: platform 41.5% → 36.5%, Legacy median 2,602 → 3,310; AI 51.5%, spread exactly 15.0 pp (PASS with no margin).
**Measured, 80 Hard runs** (platform win %, Legacy median): bot change 37.5/3,300; + `minThirdParty 0.5` 37.5/3,291; + `minEcosystem 1.4e11` 37.5/3,290 (hardware 2,504 → 2,416); + `minHostedFrac 0.06` 37.5/3,300 (the conditions bind together, on the app-store/rival-game ecosystem); talent draw grow .5 / mercenaries .4: 37.5; own games to gamers only: 25; own games + creators: 25 (all reverted). AI bot: `costMult 1.8` 47.5% (wins move to Dominance), `dominance.holdWeeks 104` 43.8%, + `chanceAdd -0.22` 42.5% (from 46.2%).
**Numbers (M17).** `dominance.holdWeeks 78 → 104`, `moonshot.chanceAdd -0.15 → -0.22`. **200-run Hard (seed 1, rules hash 0ed1a2b859ca8a59, fingerprint 9413dead6ffbe482), 6/6 PASS:** hardware 45.5% (Legacy 91, median 2,501), platform 36% (Legacy 70 at 3,310, Dominance 2 at 3,028), SaaS 47% (Market Cap 93 at 3,391, Legacy 1), AI 49.5% (Moonshot 65 at 3,157, Dominance 29 at 3,004, Legacy 4 at 2,882, Market Cap 1); spread 13.5 pp.
**Open.** Platform Legacy wins now cluster late (half after 3,300 of 3,496). Lifting them needs a structural change: rivals ship smartphones in era 4–5 (so the platform bot's app store can host third-party mobile apps), or a platform-bot phone line.

## 12. M18: mobile-era ecosystem
**Rival smartphones (rivals.md §3.6 b′, §8.13–14).** No rival phone shipped before ~tick 2,600: Hardware Titans and Fast Followers researched `nw_cellular_data` behind `nw_broadband_edge`/`nw_own_the_metal` on a 10–15% networking budget (`hw_smartphone` owned ~2,150–2,350), and their 8 product slots stayed full of PCs, consoles and peripherals until era 6 retired the PCs. Fix: phone-first priority lists, networking share .2, and new-category rotation for hardware categories. 20 Hard seeds (`tools/balance/trace-rivals.ts`), a rival phone live before era 5: 0/20 → 16/20 (platform-bot seeds) and 0/20 → 14/20 (hardware-bot seeds). The platform bot's app store now has mobile hosts in era 4–5: platform 37.5% → 68.8% on 80 runs, Legacy median 3,300 → 2,971; hardware 41.3% → 32.5% (rival phone families compete for its games and app stores).
**Hardware ecosystem breadth.** Measured with the harness stat `thirdPartyAtWin` (report table "Legacy ecosystem at the win"). Before M18, hardware Legacy wins already had ≥ 2 third-party products in 33/33 runs (80 runs; ≥ 2 with ≥ 10% of third-party revenue in 33/33, ≥ 2 rival owners in 27/33, median top share 29%): the "one big game" of §10 is usually one rival's several games, and the fragility is over the hold, not at the win. **Rule tried and rejected (split host choice):** rival products spread over host families ∝ score², fixed per-product draw (FNV of the product id), argmax kept for previews. It broadens every platform's ecosystem, but with rival phones in the world it halved the hardware bot's wins (32.5% → 16.3%, ≥ 2 owners 9/13) and lifted platform to 78.8%, so it was reverted (reports/balance-log.md pass 2). Also rejected: Vertical Integration `platformAttract` ×0.6 → ×0.75 (Titan phone families gained more than the hardware bot: 21.3%).
**Numbers (M18).** `legacy.share 0.65 → 0.68`, `minThirdParty 0.6 → 0.72`, `holdWeeks 143 → 156`, `minEcosystem 1.7e11 → 1.45e11`; `marketCap.threshold 7.0e13 → 7.2e13`; `moonshot.costMult 1.7 → 1.75`, `chanceAdd −0.22 → −0.26`; hardware bot Integration draw VI/PE `.4/.6 → .2/.8` (bots.md §4; VI arms won 7% vs PE 56%; Vertical Integration keeps its carrier, the AI bot at .5). Passes 0–9 in reports/balance-log.md; 80 Hard runs at the built numbers: hardware 42.5% (Legacy median 2,484; ≥ 2 third-party products 34/34, ≥ 2 owners 28/34), platform 46.3% (2,848), SaaS 50%, AI 47.5%; spread 7.5 pp.
**200-run Hard (seed 1, rules hash 252a800b300a84a6, fingerprint 8a58bf619e5ad37f), 6/6 PASS:** hardware 45.5% (Legacy 91, median 2,468; ≥ 2 third-party products at the win 91/91, ≥ 2 material 89/91, ≥ 2 rival owners 78/91, median top share 31%), platform 48.5% (Legacy 97, median 2,858), SaaS 52% (Market Cap 104 at 3,391), AI 48.5% (Moonshot 66 at 3,176, Dominance 15, Legacy 12, Market Cap 4); spread 6.5 pp (M17 13.5).
**Open.** The hardware bot still loses most Vertical Integration runs (VI × Walled Garden attract 0.45); its lost runs fail on the ecosystem bar (peak ~$148B/yr). Platform Legacy wins rest on one big third-party product (median top share 77%, ≥ 2 material in 44%).
