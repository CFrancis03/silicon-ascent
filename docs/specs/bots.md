# Spec: Balance bots (M6)

Binding: `docs/specs/architecture.md`, `bot-api.md`, GAME_DESIGN "Strategy depth requirements". Code: `tools/balance/bots/` (existing `StrategyBot` in `strategy.ts`, `random.ts`, `naive.ts`, `registry.ts`). Bots read state only through public selectors from `src/sim/index.ts`, always passing `ctx` (so `ctx.diff` and harness overrides apply). They emit only `Action`s that pass `tryAction`, and they draw randomness only from the harness bot RNG (`botSeed`), never `state.rng`. Notation: `E` = era, `K` = `BALANCE.market`, `P` = the bot's `BOT_POLICY` row, `burn` = `weeklyBurn().total`, `net` = `netWeekly()`, `rw` = `runwayWeeks() ?? ∞`.

## 1. Purpose
The harness can only certify "no single dominant strategy" if each strategy is played **competently**. A weak bot hides a dominant path, and a self-destructive random bot proves nothing. This spec defines four strategy bots, one per victory path (market.md §9, victory.md §5 tuning map). It also defines a truly random baseline, a naive "research everything, hire max" baseline, probes for degenerate strategies, and report flags. Pillars: **Meaningful scarcity** and **Decisions with tradeoffs**. Bots pay every cost a human pays (runway, dilution, board, Brooks, awareness, capacity), and the probes check that no cost can be dodged.

**Policy constants live in `tools/balance/bots/policy.ts` (`BOT_POLICY`), not `src/data/balance.ts`.** They describe player behaviour, not game rules. M6 tunes `BALANCE` to meet the requirements. A bot policy may change only to fix incompetence, with before/after win rates logged in PROGRESS.md, and never to move a bot into the 25–60% band.

## 2. Shared framework (all strategy bots)
**State** (closure memory, one game per instance):
```ts
interface StrategyMemory {
  plan: StrategyPlan; variant: string;                 // existing buildPlan output; variant = archetype id
  phase: 0 | 1 | 2 | 3 | 4;                           // monotone, §2.1
  path: VictoryPath; fallbacks: VictoryPath[]; pivotTick: number | null;
  moonshotTarget: string | null; dominanceSet: string[];
  chOver: Record<Channel, number>; chUnder: Record<Channel, number>;   // consecutive weeks outside the band
  lossWeeks: Record<string, number>;                   // productId → consecutive weeks of negative contribution
  crunchUntil: number; crunchCooldownUntil: number;
  progressHist: number[];                              // victoryProgress[path] at the last 9 quarter closes
  lastDealTick: number; lastRaiseTick: number; computeDemandEma: number;
}
```
`tags()` reports `{ archetype: variant, path, pivoted }`. **Reads**: `runwayWeeks, netWeekly, weeklyBurn, officeInfo, hireQuote, marketSalaryFor, payRatio, debtInfo, researchQueue, pathToTarget, nodeStatus, researchCost, moonshotSuccessChance, designOptionsFor, segmentParams, previewProduct, productList, productDetail, segmentOverview, capacityUtilization, revenueBreakdown`, plus the M4/M5 selectors in bot-api.md: rival list, funding options, loan quotes, IPO eligibility, `valuation`, `annualRevenue`, `victoryProgress`, and the pending event with evaluated choices. **Budget**: ≤ 0.3 s of bot time per game, with ≤ 3 designs evaluated per 4-week cycle and ≤ 7 previews per design.

### 2.1 Weekly order and phases
Every week the bot runs these modules in order on the scratch state: (1) **events** §2.7 → (2) **runway guard** §2.2 → (3) **finance** §2.6 (every 4 weeks; weekly while a term sheet is open or tier ≤ hold) → (4) **research**: existing `fillQueue` every 4 weeks plus §4 doctrines and moonshot gating; when nothing on the plan is reachable, **filler** keeps researchers busy with the cheapest plain nodes, but never a node more than one era behind the world (`fillerMaxEraLag`) or a tech node that leads to nothing the archetype can use (`fillerUsefulSet`: components for its categories, its categories/models/segments, features, modifiers, and their prerequisites). M15: every purchase raises all later costs (`1 + k·purchasedCount`), and on the 300-node tree indiscriminate filler bought every new era 1–3 node and made later research ~28% dearer → (5) **products** §2.3–2.4 (every 4 weeks) → (6) **capacity** §2.5 → (7) **hiring and office**: at most 1/1/2/4/4 hires per week in P0–P4 → (8) at quarter close (`tick % 13 = 0`): reprice, salary review, M&A, pivot check §2.8.
Phase is the first true condition, and it never decreases: **P0** `officeTier 0`; **P1** tier 1; **P2** tier 2–3; **P3** tier 4, or `E ≥ 4 ∧ tier ≥ 3`; **P4** (push) `victoryProgress[path] ≥ 0.75` or `E = 6`.
**Hiring.** Builders (engineer/researcher/designer/manager) follow `P.mix[phase]` (§3.0). Ops/Sales/Support/Marketing are hired by demand (§2.5), capped at `P.fulfillMax` of staff. Researchers get the neediest discipline of the queue (existing code). Candidate value = `(skill/50)^skillExp / ask` (output per $); ties go to higher skill. **Salary**: offer the quoted ask. Each quarter, raise to 1.05 × market anyone with pay ratio < 0.95 and (skill ≥ 70 or morale < 55). Keep stars (skill ≥ 80) at ≥ 1.1 × market to resist poaching. Never cut pay (lay off instead). **Office**: move up when headcount ≥ 0.9 × cap, the plan wants ≥ 2 hires in the next 13 weeks, and `canAfford(Δrent, moveCost)`. Move down only at critical. **Debt paydown**: 0 / 0.15 / 0.3 / 0.5 for debtRatio < 0.3 / < 0.6 / < 1 / ≥ 1 (Move Fast: each threshold +0.1). **Crunch**: see `P.crunch`. Only staff with burnout < 40 crunch, and every crunch is followed by an 8-week cooldown.

### 2.2 Runway guard ("never let runway < X")
Tiers: **grow** `rw ≥ P.minRunway`; **hold** `13 ≤ rw < minRunway`; **cut** `6 ≤ rw < 13`; **critical** `rw < 6` or `negativeCashWeeks ≥ 1`.
`canAfford(Δweekly, upfront) = cash − upfront ≥ P.bufferWeeks × burn ∧ (net − Δweekly ≥ 0 ∨ (cash − upfront)/(Δweekly − net) ≥ P.minRunway)`. Every hire (upfront = fee), design (Δweekly = 0, team reassigned), office move, capex, marketing raise and M&A must pass it. One exception: the first builder hire in P0 uses a minRunway of 20.
- **hold**: no builder hires, new designs or office moves. Fulfillment hires only if they pass §2.5. Finance looks for a round or loan.
- **cut**: also set marketing to 0 on products with negative contribution, set debt paydown to 0, and request a term sheet early or take a loan.
- **critical**: fire the lowest `out/salary` non-fulfillment staff until `rw ≥ 8` (or only the founder and fulfillment staff remain). Retire loss-making non-platform products. Accept any term sheet, including down rounds. Take the maximum 52-week bridge loan. The event scorer treats layoffs as positive.

### 2.3 Product design search `designBest(category c, segment s, model m)`
1. **Components**: each required slot takes the argmax of `Σ_d w_{s,d} × score_d × obsFactor − P.costAversion × unitCost/ref` (`w` from `segmentParams`). An optional slot is filled only if it raises that sum by ≥ 10% and, for hardware, adds ≤ 10% of ref to unit cost.
2. **Quality**: start at `q = P.quality[phase]`. Step down by 10 (floor 40) until `estWeeks ≤ P.maxDevWeeks[E]` with the planned team.
3. **Price**: preview each `x ∈ P.priceGrid` at `price = x × ref`. Let `share_x` = the target segment's `shareAtRefAwareness` and `m_x = effPrice × (1 − K.fulfillCost[ch] − feeRate) − unitCost` (ads: one evaluation at ad ARPU). Pick **`argmax share_x^(1+σ) × max(0, m_x)`**, where `σ = P.shareAppetite` (0 = maximize profit, 1 = maximize share).
4. **Go/no-go**: `R̂ = share × poolWeekly_s × P.planAwareness[phase] / K.awarenessRef` and `Ĉ = R̂ × m/effPrice − marketing`. Build iff `Ĉ > 0 ∧ estWeeks × teamSalary / Ĉ ≤ P.paybackWeeks`. The payback limit doubles for **strategic** products: platform hosts, Dominance coverage, and the AI bot's data sources.
5. **Dev mode**: rush iff (Move Fast ∧ debtRatio < 0.4) or a rival copy of this pool launches within 8 weeks. Polish iff (Five Nines ∨ Premium) ∧ debtRatio < 0.6 ∧ `rw ≥ 1.5 × minRunway`. Otherwise normal.
6. **Host** (hosted categories only): the bot's own live host if it has one, otherwise the best rival host from `choosePlatform`.

### 2.4 Teams, lifecycle, marketing (every 4 weeks)
- **Team**: `n = clamp(ceil(devRequired / (0.6 × P.maxDevWeeks[E] × dpPerEng)), 1, P.maxTeam)` engineers, where `dpPerEng` comes from the preview's team estimate. Add `max(1, round(0.25n))` designers if q ≥ 60, and one manager per 8 non-managers. After launch, `P.maintEng` engineers stay on the product; the rest move to the next design or to research. No builder sits idle.
- **Update** iff freshness < 0.45, live ≥ 13 weeks, and no update is in flight. **New version** iff the best current design's target-pool F ≥ 1.2 × the product's F, or the product's `F/F_max < 0.8`, or it is in `decline` with positive contribution. At most one new version in flight per category.
- **Retire** iff contribution < 0 for 13 consecutive weeks and the product is not strategic; or its category leaves the era within ~52 weeks and a successor is live; or the bot is at `maxProducts` and this is the lowest contributor. Never retire a platform that hosts third-party products without a live successor.
- **Marketing** `= min(P.sov[phase] × K.sovRef × poolWeekly_target, cap)`. While `weeksSinceLaunch < 26`, `cap = P.launchCapFrac × burn`; after that, `cap = P.mktRevFrac × the product's revenue EMA`.
- **Reprice** (quarterly, respecting the price cooldown): rerun the price grid against the current pool. Change only if the objective improves by ≥ 5%. Subscription raises are ≤ 10% per step.

### 2.5 Capacity controller (weekly, `capacityUtilization`)
For each channel, `u_ch = load/inHouse` (in-house capacity, so fulfilment contracts never stand in for a possible hire; without contracts this is `load/cap`); the band is `[0.6, 1.0]` (push mode: `[0.6, 0.9]`).
- `u > uHigh` for 3 consecutive weeks, or `stockoutEma > 0.25` → hire one ops/sales/support for that channel iff `min(capAdd, (u − 1) × cap) × channelMargin ≥ 1.2 × salary` and `canAfford`.
- **Fulfilment contracts** (M27, `midlate-game.md` §5; era ≥ `contracts.minEra`): after those hires, if load beyond in-house capacity is still unmet, no hire is possible (no room in the office, or the fulfilment cap `fulfillHardMax`) and the channel margin before contract fees exceeds `fee + retainer`, `setContract(ch, min(limit, 1.1 × unmet))`. A running contract tracks `1.1 × (load − inHouse)` every week and drops to 0 once staff cover the load or the margin test fails. A non-zero target moves only by more than 10% of min(channel load, limit). The platform bot contracts no support while its own apps carry > 20% of its hosted revenue (its binding Legacy term is the third-party share).
- A launch due within 4 weeks on a channel with `cap < 0.8 × R̂` → hire one ahead of demand.
- `u < 0.6` for 26 consecutive weeks, ≥ 2 staff in that role, and tier ≠ grow → fire the lowest-skill one (severance accepted). In grow tier, fire only if `u < 0.35`.
- From P2, hire one Marketing per 4 live consumer products.
- **Compute** (era ≥ 4, feature unlocked): every 4 weeks, `setRentedCompute(max(0, 1.1 × demand − owned − building))`. Buy compute iff `computeDemandEma(26 wk) − owned − building ≥ max(1, 0.25 × owned)`, the payback `capex / (rentPrice × M('computeCost') − upkeep) ≤ 60` weeks, and `canAfford(0, capex)` (a loan may fund it).

### 2.6 Finance
- **Raise** when a round on the bot's ladder (§3) is eligible and either tier ≤ hold or the phase plan needs ≥ 26 weeks of extra burn within the next 52 weeks.
- **Size**: `amount = clamp(P.targetRunway × plannedBurn − cash, minRaise, maxRaise)`, where plannedBurn = burn + the next 52 weeks of the hiring plan. Then check the target. With `T = (pre + amount) × stepUp / baseMultiple` and `proj = annualRevenue × (1 + clamp(YoY, 0, 1))^(targetWeeks/52)`: if `T > 0.9 × proj`, shrink to `amount = 0.9 × proj × baseMultiple/stepUp − pre`. Then shrink further so that `founderEquity × (1 − dilution) ≥ P.equityFloor`. If the result is below minRaise, decline (tier ≥ hold) or take minRaise (tier ≤ cut). Accept down rounds only at tier ≤ cut.
- **Loans**: take one to fund capex, an office move or capacity whose payback is shorter than the term, if `rate ≤ 0.14` and debt afterwards ≤ `P.maxDebtRev × annualRevenue` (public: 1.2; the covenant is 2.0). Term 156 weeks. At critical, take a 52-week bridge. Prepay iff cash ≥ 2 × minRunway × burn and rate ≥ 0.08.
- **IPO** follows the ladder, with float `P.ipoFloat`, only when `macro.valuation ≥ 0.9` (each bot has a deadline override). Once public: keep `cash ≥ 1.5 × covenantCashWeeks × burn`, otherwise freeze hiring and marketing raises. Buy back only if equity ∈ [0.45, 0.5), boardPressure ≥ 40, and cash ≥ 3 × covenant cash.
- **Earnings call**: *Hype* iff path = marketCap ∧ P4 ∧ the last two surprises were ≥ 0. *Long-term vision* iff this is an investment quarter (capex, or ≥ 3 builder hires planned) ∧ boardPressure < 40. Otherwise *Conservative*, except that after `finance.earnings.sandbagFree` (2) Conservative answers in a row (`finance.sandbag ≥ 2`, M39 E1: the next one would cost investor rep and shrink beats) the answer is *Long-term vision*.
- **Board**: at pressure ≥ 50, freeze builder hires and new designs, set σ to 0 (revenue first) and hold marketing at its cap. At ≥ 75, the event scorer triples the weight of pressure terms. At equity < 0.5 ∧ pressure ≥ 85, take any relief choice.
- **M&A** (quarterly, feature `acquisitions`):
  - Startup: buy iff its `nodeIds` intersect the plan's target paths, price ≤ 26 × burn, and `canAfford`.
  - Rival: buy iff it is acquirable, the bot has made no acquisition in 104 weeks, price ≤ `P.acqCashFrac × cash`, the rival shares a pool with one of the bot's top-3 products or owns ≥ 3 plan nodes the bot lacks, antitrust passes, and `debtRatio < 0.5`.
  - `distressed_rival_sale`: apply the same rival test at the distress price.
- **Never sell.** No `solicitBuyout`, no `acceptBuyout`, and `rival_acquisition_offer` is always declined. Last-resort exit: an offer is open ∧ critical ∧ `negativeCashWeeks ≥ 2` ∧ no term sheet or loan is obtainable. Both a sale and a bankruptcy count as losses; the exit only keeps the score and the defeat reason honest.

### 2.7 Event choice heuristic (all events except the overrides below)
Score each available choice as `Σ value(effect)` in **weeks of burn** (`W = max(1, burn)`). A `chance` effect scores `EV − P.riskAversion × |then − else| × √(p(1 − p))`. Drop choices whose immediate cash cost leaves `rw < 6`, unless every choice does. Pick the argmax (ties → lowest index) and resolve in the same week; never wait for auto-resolve.

| Effect | Value | Effect | Value |
|---|---|---|---|
| cash | Δ$ / W | boardPressure | −0.3/pt (×2.5 if equity < 0.5; 0 with no board) |
| reputation t | Δ × `P.repW[t]` | equity | −4 per 0.01 (×2 within 0.05 of 50%) |
| morale (winsLosses) | 0.8/pt | modifier | ±(weeks/52) × (8 if key ∈ `P.careKeys`, else 2) × min(2, \|ln v\|/0.2) (add keys: \|v\|/0.1); sign per research.md rule 5 |
| staff morale/loyalty (all) · burnout | 0.1/pt · −0.1/pt | sentiment (public) | (mult − 1) × 100 |
| loseStaff | −6 × (skill/50)^1.5 each | investorTarget | +2 if `mult × annRev ≤ 0.9 × proj`, else −25 × the excess fraction |
| layoff | −40 × frac (cut/critical: +20 × frac) | rival cashFrac · grudge · giveTech | −5 × frac · −0.15/pt · −3 each |
| techDebt | −15 × frac × (1 + debtRatio) | rivalAbsorbed · schedule(bad) | −5 · −5 |
| rp · researchProgress | 0.6 × weeks × the discipline's share of queue needs · 10 × frac | acquireRival | +5 if the M&A test passes, else −∞ |
| product | 13 × usersFrac × rev_p/W + 8 × awarenessFrac + 5 × freshness + 0.3 × quality | sellCompany | −∞ |
| data | amountFrac × (PL/AI 8, others 2); liability −0.2/pt | | |

Overrides: `rival_acquisition_offer` → choice 0; `earnings_call` → §2.6; `distressed_rival_sale` → the M&A test; `board_ultimatum` → scorer with pressure weight ×3.

### 2.8 Victory push and pivot
From P3, at each quarter close: append `victoryProgress[path]`, fit `slope` (per-week OLS over `progressHist`), and set `eta = (1 − progress)/max(1e-6, slope) + holdWeeks`. **Pivot** once, to the first fallback with a smaller eta, iff (`tick ≥ 2,600 ∧ tick + eta > endTick − 26`) or the path is hard-blocked (per bot below). Doctrines stay locked after a pivot; products, finance and the push rules switch to the new path. M35b: a bot whose `pivotPick` is `progress` (the AI bot: fallbacks Dominance, Market Cap) pivots to the fallback with the most `victoryProgress` instead of the first one; a pivot to Dominance raises σ to at least `dominancePivotAppetite` (0.6), a pivot to Market Cap caps it at 0.2 as before. Before M35b the AI bot always fell back to Market Cap at σ 0.2 and won it in 2 of 200 Hard runs; its Dominance wins then came from years at 85–90% of the bar, which made its win rate follow the bar steeply (3.1 pp per 0.02) and made the labs worth +32.5 pp to it.

## 3. Strategy playbooks
### 3.0 `BOT_POLICY` rows
| Param | HW `hardware` | PL `platform` | SA `saas` | AI `moonshot` |
|---|---|---|---|---|
| path → fallbacks | dominance → marketCap | legacy → marketCap | marketCap → legacy | moonshot → other victory moonshot → marketCap |
| minRunway / bufferWeeks / targetRunway | 30 / 8 / 78 | 26 / 8 / 104 | 30 / 8 / 78 | 26 / 8 / 104 |
| builder mix eng/res/des/mgr P0 · P1 · P2 · P3+ | .67/0/.33/0 · .5/.2/.2/.1 · .45/.25/.15/.15 · .4/.3/.15/.15 | 1/0/0/0 · .55/.2/.15/.1 · .45/.25/.15/.15 · .4/.3/.15/.15 | 1/0/0/0 · .6/.15/.1/.15 · .5/.2/.1/.2 · .45/.25/.1/.2 | .5/.5/0/0 · .35/.5/.05/.1 · .3/.55/.05/.1 · .25/.6/.05/.1 |
| fulfillMax | .5 | .45 | .55 | .35 |
| quality P0–P3 | Premium 70/75/80/85 · Mass 55/60/65/70 | 55/60/65/70 | 60/70/75/80 | 60/65/70/75 |
| priceGrid (× ref) | Premium .9 1 1.1 1.2 1.35 1.5 · Mass .6 .7 .8 .9 1 1.1 | .3 .45 .6 .75 .9 1 | .8 .9 1 1.1 1.25 1.4 | .7 .8 .9 1 1.1 1.2 |
| shareAppetite σ · costAversion | .6 · Premium .5, Mass 2 | 1.0 (host products 1.5) · 0 | .2 · 0 | .3 · 0 |
| sov P0–P4 · mktRevFrac · launchCapFrac | .02 .05 .1 .2 .3 · .08 · .35 | .03 .08 .15 .3 .4 · .15 · .5 | .01 .02 .04 .06 .08 · .05 · .25 | .01 .03 .05 .08 .1 · .06 · .3 |
| planAwareness P0–P4 | .05 .15 .25 .35 .4 (all bots) | | | |
| paybackWeeks · maxTeam · maintEng | 78 · 12 · 1 | 130 · 10 · 2 | 78 · 12 · 1 | 104 · 10 · 1 |
| maxDevWeeks E1–E6 | 26 30 39 39 52 52 | 20 26 30 39 39 52 | 26 30 39 39 39 52 | 26 30 39 39 52 52 |
| equityFloor pre-IPO · ipoFloat · maxDebtRev | .55 · .12 · .5 | .45 · .10 · .3 | .55 · .15 · .5 | .40 · .15 · .5 |
| acqCashFrac · riskAversion | .3 (0 in push) · .3 | .3 · .2 | .5 · .4 | .3 · .1 |
| repW consumer/enterprise/investor | 1/.3/.5 | 1/.2/.6 | .3/1.2/.8 | .4/.6/1 |
| careKeys | unitCost, qualityBonus, obsolescence, priceSensitivity, opsCapacity, marketingEff | networkEffect, platformAttract, platformFee, adRevenue, dataGain, churn, marketingEff | salesEff, brandEnterprise, churn, supportCapacity, outageChance, fundingValuation | rp.data, rp.all, breakthroughChance, moonshotChance, moonshotCost, computeCost, computeNeed |
| crunch | launch ETA ≤ 4 wk, ≤ 4 wk (Hustle 6) | same as HW | only when a target is due within 8 wk | moonshot researchers in its last 4 wk |

### 3.1 HW: hardware vertical → Dominance
Variant `hardware_premium` or `hardware_mass`, set by the Pricing doctrine draw (§4).
| Phase | Goal | Products (category → segments) | Finance |
|---|---|---|---|
| P0 E1 | first kit live by wk 20; break-even by wk 52 | kit_computer → hobbyist | Angel only if rw < 20 at wk 20 |
| P1 E1–2 | ≈ $50k/wk by 1985 (market §5.11) | + peripheral → creators; kit v2 → home | Angel/Seed when the plan needs it |
| P2 E2–3 | ≥ 25% share in 3 consumer segments | pc → home, students, creators; console → gamers, home (platformFees); own game on own console; pda → creators, home, students (M15) | Series A–C for ops and office |
| P3 E4–5 | lead 4 segments; fix `dominanceSet` | smartphone → home, students, creators, gamers; app_store on own phone (Premium); wearable on own phone → home, students, creators (M15); console gen N; pc | IPO once eligible if a capacity/campus plan exceeds the loan limit |
| P4 E5–6 | ≥ 60% in 5 segments for 104 wk | coverage fill; robotics → home | no M&A; Conservative calls |
**Research** (archetype targets, plus these, in era order). E1: `ds_case_design ds_manuals nw_user_groups ds_pixel_art hw_dram_chips hw_keyboard_printer` · E2: `hw_16bit_cpu hw_floppy sw_disk_os hw_pc_platform hw_mono_display hw_console_hw hw_surface_mount sw_sprite_engine ds_usability_labs` · E3: `hw_32bit_cpu hw_hdd hw_color_display hw_memory_modules hw_fab_yield nw_dev_programs nw_corp_dev sw_3d_engine` · E4: `hw_multicore hw_lowpower_soc hw_touch_glass nw_cellular_data hw_smartphone hw_flash hw_supply_chain sw_mobile_kernel sw_app_framework sw_app_store` · E5: `hw_accel_soc hw_oled_hdr hw_stacked_mem hw_biometrics nw_5g` · E6: `hw_lidar hw_actuators ai_robot_policy ds_robot_platform`, then `ds_robotics_fleet` only if robotics is ≥ 15% of revenue.
**Coverage**: at the start of era 4, and yearly after that, `dominanceSet` = the 5 segments with `size ≥ 0.04 × world` where the bot's share is highest. For each segment in the set, sell its categories in descending `mix_{s,c}` order until Σ mix ≥ 0.7. The categories are the archetype's plus fillers `game` and `mobile_app` on own platforms. Launch one product per (c, s) unless an existing product of category c already holds ≥ 40% share in s.
**Push**: for any set segment whose share EMA is < 0.65, cut its top product's price by 10% (if margin > 10%) and raise its sov to 0.4. Keep utilization ≤ 0.9. In antitrust events, prefer the consent decree. **Hard block**: `peakDominated < 3` at tick 2,900 → pivot to marketCap: IPO, set σ to 0, apply the Hype rule.

### 3.2 PL: platform + ads → Legacy (`platform_ads`)
| Phase | Goal | Products | Finance |
|---|---|---|---|
| P0 E1 | break-even by wk 78 | os → developers, hobbyist; own game on own os → home | Angel early (revenue is thin) |
| P1 E2 | os installed base | os (licensing) → home, smb; games on own os | Seed, A |
| P2 E3 | data, users | browser (freemium) → home, students; search (ads) → home, students, creators | B–C. Take the `dotcom_mania` bubble round only if equity stays ≥ 0.5; enter the bust with ≥ 52 wk runway |
| P3 E4–5 | legacy metrics (era ≥ 4) | app_store (freemium) on own phone or the best rival phone; social_network (ads); ad_network; ≤ `ownHostedMax` 2 own apps per own platform | D; IPO optional (to fund compute) |
| P4 E5–6 | 52-wk hold | foundation_model (freemium) as the host for ai_app | rent compute |
**Research**. E1: `sw_monitor_rom sw_sprite_engine ds_pixel_art ds_manuals nw_user_groups` · E2: `hw_floppy sw_disk_os sw_windowed_gui sw_game_engine_2d nw_dialup_modems nw_packet_switching` · E3: `nw_hypertext sw_html_engine sw_3d_engine nw_banner_ads ai_expert_shells ai_web_indexing ai_link_analysis nw_dev_programs ai_data_warehousing ds_web_design nw_corp_dev` · E4: `ai_collab_filtering nw_ad_exchange sw_script_vm nw_broadband_edge nw_social_graph hw_smartphone sw_mobile_kernel sw_app_framework sw_app_store ds_app_guidelines ds_engagement_loops` · E5: `nw_cloud_virtualization nw_cdn_edge nw_5g ds_behavioral_testing ai_deep_learning`, plus `nw_planetary_mesh` once legacyShare ≥ 0.25 · E6: `ai_transformers ai_llm_assist`. M17: `sw_3d_engine` (needs `hw_color_display`, `hw_mono_display`, queued by the path) is on the E3 list again; since M15-C the filler rules never reached it, own games stayed on 2D engines and rival games filled the bot's OS (owned by tick 1,500 in 1/20 Hard seeds before, 20/20 after, ticks 1,004–1,098).
**Platform rules**: host products (os, app_store, foundation_model) use σ = 1.5 and sov up to 0.4. Never acquire a rival whose products are hosted on the bot's platforms; buying them would turn third-party revenue into own revenue. **Push**: `thirdPartyEma < 0.35` → retire the bot's weakest own app on its own platform. `hostedFracEma < 0.18` → add an own hosted app. Platforms are updated at freshness < 0.6. **Hard block**: legacyShare < 0.25 at tick 2,900 → pivot to marketCap: IPO, monetize (switch to SA's price grid), σ = 0.2.

### 3.3 SA: enterprise SaaS → Market Cap (`enterprise_saas`)
| Phase | Goal | Products | Finance |
|---|---|---|---|
| P0 E1 | break-even by wk 40 | dev_tools → developers | none |
| P1 E2 | sales-led growth | dev_tools (licensing); business_db → enterprise, smb; office_suite → smb | Seed/A only when it buys ≥ 52 wk of needed runway |
| P2 E3–4 | enterprise rep ≥ 60 | network_gear → enterprise, government (after `ds_accessibility`); security_suite → enterprise, government (M15); new versions move products to subscription once unlocked | B–C; distressed rivals and startups |
| P3 E4–5 | go public | saas_app on own cloud_infra → smb, enterprise, government; cloud_infra → enterprise, developers | IPO in the first eligible quarter with macro ≥ 0.9; from the start of era 5, any macro outside a recession |
| P4 E5–6 | $2T for 13 wk | ai_app on the best foundation_model host → enterprise, smb | Hype rule. No M&A once valuation ≥ 0.8 × threshold. Repay debt (it reduces the valuation) |
**Research**. E1: `sw_assembler ai_record_keeping ds_manuals nw_user_groups` · E2: `sw_compiler_suite sw_disk_os sw_productivity_apps sw_relational_db nw_dialup_modems nw_lan ds_usability_labs` · E3: `sw_ide sw_version_control nw_routers nw_isp_hosting sw_sec_crypto ds_accessibility ai_data_warehousing nw_corp_dev` · E4: `sw_continuous_delivery nw_broadband_edge hw_multicore` · E5: `nw_cloud_virtualization sw_multitenant sw_container sw_zero_trust sw_sre nw_object_storage sw_analytics_suite` · E6: `ai_gpu_clusters ai_transformers ai_llm_assist sw_agent_runtime sw_formal_verification`.
**Capacity**: the capacity controller drives most hiring; from P2 the sales:support:ops ratio is ≈ 4:3:1. **No hard block.** Under the eta rule it pivots to legacy: own saas_apps on its own cloud are capped at 2, and cloud_infra uses σ = 1.5.

### 3.4 AI: moonshot → Moonshot
Variant drawn first: `ai_agi` .45 · `ai_scale_fusion` .30 · `quantum_hardware` .25.
| Phase | Goal | Products | Finance |
|---|---|---|---|
| P0 E1 | break-even by wk 60 | dev_tools → developers | Angel |
| P1 E2 | data RP | dev_tools (licensing); quantum: business_db → enterprise | Seed/A |
| P2 E3–4 | data, cash, research slots | search (ads) → creators, developers, home; fusion/quantum: network_gear → enterprise | B–C |
| P3 E5 | compute and cash | cloud_infra (subscription) → developers, enterprise; own compute | IPO in era 5 or during `aiBoom`; loans for capex |
| P4 E6 | the moonshot | foundation_model → developers, enterprise; ai_app on own model | D or loans to keep rw ≥ 26 |
**Research**. E1: `ai_numerical_libs ai_pattern_heuristics ai_text_parser ai_record_keeping sw_assembler nw_user_groups` · E2: `ai_expert_shells ai_statistical_qc ai_backprop sw_compiler_suite hw_16bit_cpu` · E3: `nw_hypertext ai_web_indexing ai_link_analysis nw_banner_ads nw_isp_hosting ai_data_warehousing ai_statistical_learning ai_research_division hw_32bit_cpu nw_corp_dev` · E4: `ai_collab_filtering ai_ml_ranking ai_big_data_batch ai_gpu_compute nw_broadband_edge hw_multicore` · E5: `nw_cloud_virtualization hw_datacenter_hw hw_green_dc ai_deep_learning ai_gpu_clusters nw_object_storage ai_data_lake ai_ml_ops ai_reinforcement` · E6 by variant:
- AGI: `ai_transformers ai_scaling_laws ai_rlhf ai_reasoning_models ai_llm_assist ai_agent_systems → ai_agi`
- Fusion: `hw_accel_soc hw_stacked_mem hw_cryo hw_magnets nw_traffic_peering nw_grid_contracts ai_plasma_control → hw_fusion`
- Quantum: `hw_accel_soc hw_stacked_mem hw_cryo ai_scaling_laws hw_qec → hw_quantum`
**Moonshot gating**: queue `moonshotTarget` only when `ETA = remainingCost / (rpRate_d × (1 − shortfall)) ≤ ticksLeft − 104`. Until then, hire researchers and buy `related` nodes, cheapest first. Roll gate: if progress ≥ 0.9 × cost, `moonshotSuccessChance < 0.6`, a related node completes within 13 weeks, and tick < 3,150 → dequeue the moonshot until that node completes. While the moonshot is active, keep compute shortfall at 0 (rent; buy with Own the Metal). After a failure, spend the 26-week cooldown buying related nodes. From P3, `poachFromRival(researcher)` once every 26 weeks if `canAfford`. **Hard block**: a rival owns `moonshotTarget` → switch to the unowned victory moonshot with the smallest ETA if that ETA < ticksLeft − 52; otherwise pivot to marketCap (cloud_infra plus foundation_model, IPO).

## 4. Doctrine draws (all 42 options)
`buildPlan` draws one option per group, in `doctrineGroups` order, with `rng.weighted` over the bot's row (`—` = skip the group). **Conditional rows** (`DOCTRINE_DRAWS_GIVEN`, M19): a group's row can depend on an option drawn in an earlier group; the hardware bot's Governance row given Vertical Integration was .1 · .9 in M19, because Integrated Legacy (victory.md §13) still needs rivals on its platforms and VI × Walled Garden (`platformAttract` 0.45) courts too few (0 wins in 29 runs of the M19 diagnosis). M20: Closed Legacy (victory.md §14) gives that pair a device route, so the row is .5 · .5 again (kept as a conditional row so it can be tuned apart); the hardware bot's VI × Walled Garden arm is ~25% of its runs. This replaces `archetype.doctrines + openGroupChance`. Archetype lists remain content that the validator proves. HW: the Pricing draw selects the variant. AI: the quantum variant forces Custom Silicon. **Timing**: a doctrine is queued when its group's era opens if its path costs ≤ 26 weeks of that discipline's RP; otherwise it is retried every 26 weeks. Capital doctrines are timed on purpose: Blitzscale (valuation ×1.3) goes before the next round; Bootstrapped goes after the bot's last planned private round. **Bold** marks the carrier bot (p ≥ 0.5), so an option still makes ≥ 10% of that bot's wins even if it halves its win odds.
| Group | Option (id) | HW | PL | SA | AI |
|---|---|---|---|---|---|
| Licensing | Open Source `sw_open_source` · Proprietary Moat `sw_proprietary_moat` | 0 · **1** | **.7** · .3 | .15 · .85 | .35 · .65 |
| Velocity | Move Fast `ds_move_fast` · Five Nines `ds_five_nines` | .5 · .5 | **.8** · .2 | .1 · **.9** | .4 · .6 |
| Talent | Hire Stars `nw_hire_stars` · Grow Talent `nw_grow_talent` · Mercenaries `nw_mercenaries` | .1 · **.7** · .2 | .1 · .2 · **.7** | .6 · .3 · .1 | **.8** · .2 · 0 |
| Integration | Vertical Integration `hw_vertical_integration` · Platform Ecosystem `hw_platform_ecosystem` | **.5** · **.5** (M16: .6 · .4 → .4 · .6; M18: → .2 · .8; M19: → .5 · .5) | 0 · **1** | .2 · .8 | **.5** · .5 |
| Culture | Hustle `nw_hustle` · Sustainable Pace `nw_sustainable_pace` | .4 · .6 | **.7** · .3 | .1 · **.9** | .4 · .6 |
| Go-to-market | Product-Led `sw_product_led` · Enterprise Sales `sw_enterprise_sales` | .7 · .3 | **1** · 0 | .2 · **.8** | .4 · .6 |
| Pricing | Premium `ds_premium` · Mass Market `ds_mass_market` · Freemium-First `ds_freemium_first` | **.5** · **.5** · 0 | 0 · .2 · **.8** | .6 · .15 · .25 | .5 · 0 · .5 |
| R&D | Blue-Sky Lab `ai_blue_sky_lab` · Applied Engineering `ai_applied_engineering` | 0 · **1** | .1 · .9 | .1 · .9 | **.75** · .25 |
| Capital | Bootstrapped `ai_bootstrapped` · Blitzscale `ai_blitzscale` | .5 · .5 | 0 · **1** | **.7** · .3 | .3 · .7 |
| Data | Data Maximalism `ai_data_maximalism` · Privacy First `ai_privacy_first` | 0 · .7 (— .3) | **1** · 0 | 0 · **1** | .6 · .4 |
| Silicon | Custom Silicon `hw_custom_silicon` · Commodity Parts `hw_commodity_parts` | .5 · .5 | 0 · **.6** (— .4) | .2 · .3 (— .5) | **.8** · .2 |
| Infrastructure | Own the Metal `nw_own_the_metal` · Asset-Light `nw_asset_light` | .5 · .5 | .1 · .9 | .1 · **.9** | **.9** · .1 |
| Governance | Walled Garden `sw_walled_garden` · Open Platform `sw_open_platform` | **.5** · .5 (M19: .1 · .9 with Vertical Integration; M20: .5 · .5 again) | .1 · **.9** | .35 · .15 (— .5) | .2 · .5 (— .3) |
| AI posture | Safety-First `ai_safety_first` · Race to Scale `ai_race_to_scale` | — (1) | .1 · **.9** | **.8** · .2 | .5 · .5 |
| Service | Ticket Factory `ds_ticket_factory` · Customer Success `ds_customer_success` | .5 · .5 | **.8** · .2 | .1 · **.9** | .4 · .6 |
| Architecture | Monolith `sw_monolith` · Modular Services `sw_modular_services` | **.7** · .3 | .4 · .6 | .2 · **.8** | .5 · .5 |
| Design ethos | Craft `ds_craft` · Data-Driven Design `ds_data_driven` | **.8** · .2 | .1 · **.9** | .5 · .5 | .4 · .6 |
| Manufacturing | Volume Fabs `hw_volume_fabs` · Precision Lines `hw_precision_lines` | **.6** · .4 | .5 · 0 (— .5) | 0 · .6 (— .4) | .4 · **.6** |
| Security | Defense in Depth `nw_defense_in_depth` · Ship and Patch `nw_ship_and_patch` | .5 · .5 | .2 · **.8** | **.9** · .1 | .5 · .5 |
| Automation | Augment Workers `ai_augment_workers` · Automate Roles `ai_automate_roles` | .4 · .6 | .5 · .5 | **.7** · .3 | .3 · **.7** |

## 5. Baseline and probe bots
**Random** (`random.ts`, kind `baseline`). Each week it takes `n ~ U{0,1,2}` actions. For each one it shuffles `ACTION_TYPES`, drops types that are over their cap, and keeps the first type whose generator produces an accepted action within 4 tries. That makes the choice uniform over types that have a valid instance this week. Parameters are uniform within valid ranges:
- hire offer = ask × U(0.8, 1.3), floored at the minimum offer (as `random.ts` does now); salary × U(0.8, 1.25)
- components uniform per slot; quality U(10, 100); price = ref × U(0.3, 3); segment, model and host uniform
- marketing U(0, 0.02 × max(cash, 0)) per week
- loan = U(0, 1) × limit, term uniform; sheet amount U(min, max); IPO float U(min, max)
- research: uniform over available nodes
- a pending event is resolved with p 0.5 per week, uniformly over its available choices
Frequency caps (sliding windows; they stop it wrecking itself in week 1 but are not a strategy): fire 1/13 wk · setCrunch 1/8 · moveOffice 1/52 · designProduct/newVersion 1/13 · retireProduct 1/26 · requestTermSheet, takeLoan 1/26 · ipo, acquireRival, buyStartup, poachFromRival 1/52 · buyback 1/13 · solicitBuyout 1/260. It keeps no memory beyond the caps and never reads outcomes. A test asserts that every `ACTION_TYPES` entry has a generator.
**Naive** ("research everything, hire max", must lose ≥ 80% on Hard). It hires every affordable candidate at ask, best skill first, until the office is full, and moves office up the moment it is full and can pay. Researchers are spread evenly across disciplines. The queue is kept full of every available node, cheapest first, including doctrines (first option that comes up) and moonshots. For products it uses fixed defaults with no search:
- one product per newly available category: newest component per required slot, quality 80, ref price, first unlocked model, the segment with the largest weekly spend
- marketing = `0.05 × K.sovRef × poolWeekly`; updates at freshness < 0.3; never retires
- engineers spread evenly over products in development
It requests every eligible round and accepts maxRaise, IPOs as soon as eligible at maximum float, takes the maximum loan only when cash < 0, and always picks event choice 0.
**Probes** (kind `probe`, excluded from the requirements, run with `--bots probes`; built as `StrategyBot` variants with modules disabled):
- `probe-garage`: one kit product, founder only, never raises.
- `probe-notree`: the HW bot with research disabled (starting nodes only).
- `probe-spam`: ships the cheapest valid design in every pool every 4 weeks in rush mode until `maxProducts`, then retires the worst.
- `probe-money`: raises every round at max, borrows to the limit, IPOs as early as possible, buys back stock; one product.

## 6. Tuning levers (which `BALANCE` knobs move which bot)
Move a bot with its **primary** knobs first, in steps of ≤ 10%, and rerun 200 games. Avoid shared knobs for per-path moves (victory.md §5).
| Bot / target | Primary | Secondary (mostly this bot) | Shared (avoid) |
|---|---|---|---|
| HW / Dominance | `victory.dominance.{share, segments, holdWeeks, minSegmentFrac}` | `market.obsRate, costDecline, fulfillCost.ops`; `products.devEraMult`; `rivals.arch.hardwareTitan.{quality, priceMult}` | `market.betaFeature`; `rivals.enterBest/priceWar` |
| PL / Legacy | `victory.legacy.{share, holdWeeks, minThirdParty, minHostedFrac}` | `market.betaNet, betaEco, hostIBExp, feeElasticity, adArpuFrac, freemiumConv`; content `platformBaseFee`; `economy.computeRentPrice` | `choosePlatform` weights |
| SA / Market Cap | `victory.marketCap.{threshold, holdWeeks}` | `market.maintenanceRate, channelMult.sales, salesRef, churnRate, priceRaiseChurn`; `rivals.arch.openCollective.priceMult, incumbent.salesX` | `finance.baseMultiple, growthAdjMax`; aiBoom bubble valuation |
| AI / Moonshot | `victory.moonshot.{costMult, chanceAdd}` | `economy.computeRentPrice/computeCapex[E5–6]`; `research.btMoonshotFrac`; `rivals.moonshotAttemptChance` | `research.eraMult[5]`, `moonshotDefaults` |
| Random (≥ 95% loss) | `economy.bankruptWeeks`, `events` severity | | |
| Naive (≥ 80% loss) | `research.k, bankCapWeeks`; `economy.coordExp, freeSpan, roleBaseSalary, officeTiers.rent`; `finance.targetMissPressure` | | |
| Median win tick ≥ 2,000 | each path's `holdWeeks`, `minEra` | | |
| Doctrine coverage | the doctrine's own modifiers (`src/data/tech/*`): soften its harmful term when its win-lift < 0.4 | | |

## 7. Degenerate strategies: report detection
New `RunRecord` fields: `purchasedCount, acquiredNodes, peakFulfillmentStaff, productsLaunched, maxLiveProducts, medianProductLifeWeeks, financingInflow` (rounds + loans + IPO), `operatingProfitCum, loansTaken, termSheetRequests, priceChangesMaxPerYear, hires, fires, valuationToRevenueAtWin`. The report gets a **"Degenerate-play watch"** section:
| Pattern | Flag a winning run when | Probe |
|---|---|---|
| Never-hire / garage forever | `peakStaff ≤ 4` or `peakFulfillmentStaff = 0` | probe-garage |
| Ignore the tree | `purchasedCount < 25`, or `acquiredNodes > 0.5 × purchasedCount` | probe-notree |
| Research everything | `purchasedCount > 121` (absolute: 0.6 × the M14 tree's 202 nodes, frozen so a bigger tree does not loosen it; M15-C kept it after checking that win counts stay within ±15% of M14, see PROGRESS 2026-12-06) | (naive) |
| Single-product spam | `medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 ∨ productsLaunched / max(1, runYears) ≥ 5)` — a launch *rate*, not a total (M8: the old `productsLaunched > 60` flagged every 60-year hardware/platform win; strategy bots launch 1–6.5/yr but their products live ≥ 27 wk, probe-spam ≈ 6/yr at 18 wk) | probe-spam |
| Infinite money loops | `financingInflow > 5 × max(1, operatingProfitCum)`, `loansTaken > 20`, `termSheetRequests > runWeeks/13`, or equity pushed back above 50% by buybacks | probe-money |
| Pumping / churn | Market Cap win with `valuationToRevenueAtWin > 30`; `priceChangesMaxPerYear > 26`; `fires/hires > 0.5` | |
Rules:
- **WARN** when ≥ 10% of a bot's wins are flagged for a pattern.
- **FAIL** "No single dominant strategy" when any probe wins ≥ 5% on Hard, except a probe built on a whole strategy bot plus one behaviour (`parent`; today only probe-poach = hardware + headhunting) that wins ≥ 15 pp less than its parent in the same run: it plays worse than its parent, so the behaviour is no exploit (M28 chunk D round 2). The gate row and the probe table show the parent comparison. Random and naive keep their own loss rules.
- **Weak-bot alarm**: WARN if a strategy bot's Normal win rate is < 35% or not ≥ its Hard rate + 10 pp ("inspect the bot before tuning BALANCE").
- **Doctrine lift table**: for each doctrine and its carrier bot, pick rate in all runs vs in wins.

## 8. Test cases
1. **Doctrine draws**: every row sums to 1 per group; every option has a carrier ≥ 0.5; across 2,000 plans per bot, empirical pick rates are within ±3 pp of the table; the HW variant matches its Pricing draw; the same bot seed gives an identical plan. This replaces the scaffold test "plans keep the archetype doctrines".
2. **Runway guard**: at `rw = 20` (hold), no builder `hire`, `designProduct` or `moveOffice` over 10 weeks. At `rw = 4`, at least one of fire/retire/term sheet/bridge loan is issued. `canAfford` is exact at its boundary.
3. **Design search**: on a fixture pool, σ = 0 picks the grid price that maximizes `share × margin`; σ = 1 picks a price ≤ that one; an all-negative-margin grid yields no design; each slot's component equals the argmax of its slot score.
4. **Capacity controller**: utilization 1.3 for 3 weeks → exactly one hire for that channel in week 3. Utilization 0.4 for 26 weeks in hold tier → one fire. It never fires the last person in a role.
5. **Term-sheet sizing**: pre 4M, stepUp 2, projected revenue 1.5M/yr → the amount shrinks so `T ≤ 0.9 × proj`; the 0.55 equity floor is enforced; critical tier takes minRaise; down rounds are declined in grow tier.
6. **Event scorer**: `rival_acquisition_offer` always resolves to 0; no `sellCompany` choice is ever picked; at `rw = 5`, a choice costing 2 weeks of burn is dropped unless all choices cost that much; the `chance` EV matches the formula on a fixture.
7. **Pivots**: with a rival forced to own `ai_agi`, the AI bot changes `moonshotTarget` (or switches path to marketCap) within 13 weeks. HW with `peakDominated = 2` at tick 2,900 switches path to marketCap and issues `ipo` once eligible.
8. **Random bot**: across 20 seeded games, every `ACTION_TYPES` entry is generated and accepted at least once whenever its preconditions arise; caps hold (no two `fire` within 13 weeks); same seeds → identical action logs.
9. **Naive bot**: queue length equals `min(maxQueue, available nodes)` after each fill; it hires until the office cap or `cash < fee`; it accepts `maxRaise`; it always picks event choice 0.
10. **Competence smoke** (Normal, 20 runs per bot, `maxTicks` 1,000): each strategy bot launches its first product by week 26 in ≥ 90% of runs, ≥ 60% of runs reach era 3 solvent, rejected actions are < 2% of dispatched, and bot time is ≤ 0.3 s per game.
