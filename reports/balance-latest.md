# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: abb0ac5 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `bf9485e77f9649d8` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 99.5% (95% CI 97.2%–99.9%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 48%, platform 50%, moonshot 53%, hardware 60% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 12.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: hardware 60%; lead over #4 strategy: 12.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 30/30 doctrines covered | 30/30 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2840 (n=420 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | sold 103, bankruptcy 97 |
| naive | baseline | 200 | 0.5% (0.1%–2.8%) | 1 / 199 | 325 (1984) | 2428 (2024) | legacy 1 | bankruptcy 174, fired 25 |
| hardware | strategy | 200 | 59.5% (52.6%–66.1%) | 119 / 81 | 2439 (2024) | 2086 (2017) | legacy 119 | timeout 80, bankruptcy 1 |
| platform | strategy | 200 | 50.0% (43.1%–56.9%) | 100 / 100 | 3483 (2044) | 2732 (2030) | legacy 95, dominance 5 | timeout 100 |
| saas | strategy | 200 | 47.5% (40.7%–54.4%) | 95 / 105 | 3352 (2042) | 3326 (2041) | marketCap 95 | timeout 62, bankruptcy 43 |
| moonshot | strategy | 200 | 52.5% (45.6%–59.3%) | 105 / 95 | 3197 (2039) | 3158 (2038) | moonshot 64, marketCap 26, dominance 13, legacy 2 | timeout 63, bankruptcy 30, fired 2 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 277 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 186 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 425 (1986) | — | — | bankruptcy 199, fired 1 |
| probe-poach | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 114 (1980) | — | — | bankruptcy 198, timeout 2 |

- **random** — Random: Each week takes 0–2 random valid actions, uniform over the action types that have a valid instance (with frequency caps).
- **naive** — Naive (research everything, hire max): Hires every affordable candidate, upgrades the office when full, queues every available node cheapest-first, ships one default product per category, raises every round at max.
- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).
- **platform** — Platform + ads: OS → browser → search + ads → app store / social → foundation model; aims for Legacy (platform_ads).
- **saas** — Enterprise SaaS: Dev tools → business DB / office → network gear → SaaS + cloud → enterprise AI; aims for Market Cap.
- **moonshot** — AI moonshot: Dev tools → search (data) → cloud → foundation model → a victory moonshot (ai_agi | ai_scale_fusion | quantum_hardware).
- **probe-garage** — Probe: garage forever: One kit computer, founder only, never raises.
- **probe-notree** — Probe: ignore the tree: The hardware bot with research disabled (starting nodes only).
- **probe-spam** — Probe: product spam: Ships the cheapest valid design into every pool every 4 weeks in rush mode; retires the worst at the cap.
- **probe-money** — Probe: money loops: Raises every round at max, borrows to the limit, IPOs at once, buys back stock; one product.
- **probe-poach** — Probe: poach pipeline: The hardware bot plus a headhunt from every rival whenever the cooldown and cash allow.

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 18 | 2817 (2031) | moonshot 13, platform 5 |
| legacy | 217 | 2123 (2018) | hardware 119, platform 95, moonshot 2, naive 1 |
| marketCap | 121 | 3339 (2041) | saas 95, moonshot 26 |
| moonshot | 64 | 3005 (2035) | moonshot 64 |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 97 (49%) | — | 103 (52%) | — |
| naive | 174 (87%) | 25 (13%) | — | — |
| hardware | 1 (1%) | — | — | 80 (99%) |
| platform | — | — | — | 100 (100%) |
| saas | 43 (41%) | — | — | 62 (59%) |
| moonshot | 30 (32%) | 2 (2%) | — | 63 (66%) |
| probe-garage | — | — | — | 200 (100%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 199 (100%) | 1 (1%) | — | — |
| probe-poach | 198 (99%) | — | — | 2 (1%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | 100% (100%) | 0% (0%) | 75% (71%) | 17% (17%) | 37% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | 0% (0%) | 100% (100%) | 25% (30%) | 83% (83%) | 63% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | — (54%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | 0% (0%) | 53% (55%) | 86% (83%) | 2% (7%) | 35% (42%) | — (47%) | — (0%) | — (2%) | — (44%) | — (29%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | 100% (73%) | 47% (45%) | 14% (17%) | 98% (94%) | 65% (56%) | — (48%) | — (0%) | — (2%) | — (56%) | — (28%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | 0% (0%) | 10% (10%) | 12% (14%) | 58% (53%) | 79% (81%) | — (8%) | — (0%) | — (0%) | — (9%) | — (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | 100% (73%) | 68% (69%) | 14% (21%) | 38% (36%) | 21% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | — (34%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | 0% (0%) | 22% (21%) | 74% (65%) | 4% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (16%) | — (10%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | 100% (20%) | 52% (63%) | 0% (0%) | 23% (17%) | 40% (38%) | — (17%) | — (0%) | — (0%) | — (25%) | — (5%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | 0% (6%) | 48% (37%) | 100% (100%) | 77% (62%) | 60% (50%) | — (9%) | — (0%) | — (0%) | — (12%) | — (4%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | 100% (56%) | 49% (42%) | 66% (66%) | 5% (7%) | 38% (34%) | — (15%) | — (0%) | — (0%) | — (8%) | — (4%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | 0% (0%) | 51% (57%) | 34% (34%) | 95% (72%) | 62% (54%) | — (20%) | — (0%) | — (0%) | — (11%) | — (6%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | 0% (0%) | 76% (76%) | 100% (100%) | 11% (17%) | 31% (31%) | — (32%) | — (0%) | — (0%) | — (14%) | — (7%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | 100% (56%) | 24% (24%) | 0% (0%) | 89% (64%) | 69% (59%) | — (15%) | — (0%) | — (0%) | — (7%) | — (4%) |
| Pricing | Premium (`ds_premium`) | — (0%) | 0% (0%) | 56% (55%) | 0% (0%) | 65% (49%) | 50% (44%) | — (18%) | — (0%) | — (0%) | — (39%) | — (5%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | 0% (0%) | 44% (45%) | 16% (17%) | 16% (13%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (28%) | — (4%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | 100% (57%) | 0% (0%) | 84% (83%) | 19% (20%) | 50% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | 0% (0%) | 0% (0%) | 14% (13%) | 11% (8%) | 90% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | 100% (54%) | 100% (100%) | 86% (88%) | 89% (76%) | 10% (19%) | — (0%) | — (0%) | — (0%) | — (27%) | — (12%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | 0% (0%) | 48% (50%) | 0% (0%) | 78% (62%) | 24% (26%) | — (0%) | — (0%) | — (0%) | — (16%) | — (4%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | 100% (56%) | 52% (50%) | 100% (100%) | 22% (28%) | 76% (73%) | — (0%) | — (0%) | — (0%) | — (14%) | — (4%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | 100% (10%) | 0% (0%) | 100% (100%) | 0% (0%) | 49% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | 0% (0%) | 70% (70%) | 0% (0%) | 100% (79%) | 51% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | — (1%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | 0% (2%) | 48% (52%) | 0% (0%) | 17% (14%) | 86% (74%) | — (3%) | — (0%) | — (0%) | — (0%) | — (1%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | 100% (8%) | 52% (48%) | 66% (57%) | 24% (28%) | 14% (10%) | — (5%) | — (0%) | — (0%) | — (4%) | — (1%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | 100% (2%) | 34% (40%) | 6% (10%) | 11% (8%) | 91% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | — (1%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | 0% (0%) | 38% (44%) | 56% (72%) | 89% (71%) | 9% (7%) | — (0%) | — (0%) | — (0%) | — (0%) | — (1%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | 0% (0%) | 38% (50%) | 12% (12%) | 38% (31%) | 21% (21%) | — (0%) | — (0%) | — (0%) | — (0%) | — (1%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | 0% (1%) | 62% (50%) | 84% (87%) | 18% (12%) | 48% (38%) | — (0%) | — (0%) | — (0%) | — (0%) | — (1%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | 0% (0%) | 0% (0%) | 6% (10%) | 77% (62%) | 57% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | 0% (0%) | 0% (0%) | 54% (70%) | 23% (17%) | 43% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 75% | 1.06 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.01 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 86% | 1.04 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 98% | 1.05 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 81% | 79% | 0.98 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 69% | 68% | 0.99 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 74% | 1.15 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.60) | 63% | 52% | 0.83 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 66% | 1.00 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 72% | 95% | 1.32 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 64% | 89% | 1.41 |
| Premium (`ds_premium`) | saas (0.60) | 49% | 65% | 1.35 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 44% | 0.98 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 84% | 1.01 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 90% | 1.15 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 62% | 78% | 1.26 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 79% | 100% | 1.27 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 74% | 86% | 1.16 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 66% | 1.16 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 78% | 91% | 1.18 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 72% | 56% | 0.78 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 38% | 0.76 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 87% | 84% | 0.97 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 62% | 77% | 1.24 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 70% | 54% | 0.77 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | 0/1 | 0/119 | 0/100 | 0/95 | 0/105 | — | — | — | — | — |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | 0/1 | 0/119 | 0/100 | 0/95 | 0/105 | — | — | — | — | — |
| Research everything | purchasedCount > 0.6 × nodes | naive | — | 0/1 | 7/119 | 60/100 **WARN** | 95/95 **WARN** | 105/105 **WARN** | — | — | — | — | — |
| Single-product spam | maxLiveProducts ≥ 15 ∧ medianProductLifeWeeks < 26, or productsLaunched > 60 | probe-spam | — | 0/1 | 118/119 **WARN** | 100/100 **WARN** | 72/95 **WARN** | 47/105 **WARN** | — | — | — | — | — |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | 0/1 | 0/119 | 0/100 | 0/95 | 0/105 | — | — | — | — | — |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | 0/1 | 0/119 | 0/100 | 93/95 **WARN** | 5/105 | — | — | — | — | — |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 0 | 0.0% | OK |

- WARN hardware: 99% of wins flagged "Single-product spam"
- WARN platform: 60% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Single-product spam"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 76% of wins flagged "Single-product spam"
- WARN saas: 98% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN moonshot: 45% of wins flagged "Single-product spam"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 59.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 52.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 50.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 47.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 52 | 57.8% |
| hardware | archetype | hardware_premium | 110 | 67 | 60.9% |
| hardware | path | dominance | 113 | 112 | 99.1% |
| hardware | path | marketCap | 87 | 7 | 8.0% |
| hardware | pivoted | no | 113 | 112 | 99.1% |
| hardware | pivoted | yes | 87 | 7 | 8.0% |
| platform | archetype | platform_ads | 200 | 100 | 50.0% |
| platform | path | legacy | 48 | 48 | 100.0% |
| platform | path | marketCap | 152 | 52 | 34.2% |
| platform | pivoted | no | 48 | 48 | 100.0% |
| platform | pivoted | yes | 152 | 52 | 34.2% |
| saas | archetype | enterprise_saas | 200 | 95 | 47.5% |
| saas | path | legacy | 157 | 95 | 60.5% |
| saas | path | marketCap | 43 | 0 | 0.0% |
| saas | pivoted | no | 43 | 0 | 0.0% |
| saas | pivoted | yes | 157 | 95 | 60.5% |
| moonshot | archetype | ai_agi | 89 | 57 | 64.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 29 | 46.8% |
| moonshot | archetype | quantum_hardware | 49 | 19 | 38.8% |
| moonshot | path | marketCap | 159 | 96 | 60.4% |
| moonshot | path | moonshot | 41 | 9 | 22.0% |
| moonshot | pivoted | no | 41 | 9 | 22.0% |
| moonshot | pivoted | yes | 159 | 96 | 60.4% |
| probe-garage | archetype | hardware_mass | 92 | 0 | 0.0% |
| probe-garage | archetype | hardware_premium | 108 | 0 | 0.0% |
| probe-garage | path | marketCap | 200 | 0 | 0.0% |
| probe-garage | pivoted | yes | 200 | 0 | 0.0% |
| probe-notree | archetype | hardware_mass | 102 | 0 | 0.0% |
| probe-notree | archetype | hardware_premium | 98 | 0 | 0.0% |
| probe-notree | path | dominance | 200 | 0 | 0.0% |
| probe-notree | pivoted | no | 200 | 0 | 0.0% |
| probe-spam | archetype | hardware_mass | 104 | 0 | 0.0% |
| probe-spam | archetype | hardware_premium | 96 | 0 | 0.0% |
| probe-spam | path | dominance | 200 | 0 | 0.0% |
| probe-spam | pivoted | no | 200 | 0 | 0.0% |
| probe-money | archetype | hardware_mass | 103 | 0 | 0.0% |
| probe-money | archetype | hardware_premium | 97 | 0 | 0.0% |
| probe-money | path | dominance | 200 | 0 | 0.0% |
| probe-money | pivoted | no | 200 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 0 | 0.0% |
| probe-poach | archetype | hardware_premium | 99 | 0 | 0.0% |
| probe-poach | path | dominance | 198 | 0 | 0.0% |
| probe-poach | path | marketCap | 2 | 0 | 0.0% |
| probe-poach | pivoted | no | 198 | 0 | 0.0% |
| probe-poach | pivoted | yes | 2 | 0 | 0.0% |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 72% | 15 (1978) · 47% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$894 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 119 (1980) · 84% | 260 (1982) · 58% | 730 (1991) · 12% | 1252 (2001) · 10% | 1957 (2015) · 3% | 2608 (2027) · 1% | 131 | $4,673,389 | $30,608,733 | -$54,782 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1867 (2013) · 100% | 2608 (2027) · 44% | 400 | $269,131,136,629 | $6,796,769,528,377 | $1,535,140,959,105 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2608 (2027) · 80% | 400 | $1,592,295,109,140 | $33,662,413,553,020 | $16,959,325,973,350 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 204 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 79% | 1252 (2001) · 79% | 1984 (2016) · 79% | 2608 (2027) · 79% | 400 | $1,264,893,489,071 | $57,018,069,914,267 | $16,651,526,027,114 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 88% | 1252 (2001) · 84% | 1897 (2014) · 84% | 2418 (2024) · 84% | 400 | $1,514,732,118,401 | $32,224,353,497,531 | $15,244,932,036,404 |
| probe-garage | — | 4 (1978) · 100% | 647 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1418 (2005) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,231,265,113 | $949,339,653 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 260 (1982) · 24% | 260 (1982) · 74% | 730 (1991) · 6% | — | — | — | 4 | $147,383 | $1,041,048 | -$2,256 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 14% | — | — | — | — | 2 | $7,647 | $256,793 | -$530 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 157 (1981) · 100% | 260 (1982) · 99% | 730 (1991) · 11% | 1252 (2001) · 1% | — | — | 30 | $2,130,880 | $16,434,229 | -$51,369 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 133 (1980) · 32% | 260 (1982) · 14% | 730 (1991) · 1% | 1252 (2001) · 1% | 1773 (2011) · 1% | 2608 (2027) · 1% | 9 | $311,956 | $2,274,733 | -$9,818 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4892 | 0 | — |
| naive | 115170 | 0 | — |
| hardware | 4965628 | 0 | — |
| platform | 6257815 | 0 | — |
| saas | 5975087 | 0 | — |
| moonshot | 5272821 | 0 | — |
| probe-garage | 97010 | 0 | — |
| probe-notree | 20102 | 0 | — |
| probe-spam | 25232 | 0 | — |
| probe-money | 56465 | 0 | — |
| probe-poach | 84564 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3281635 ticks in 588.9 s on 4 worker(s) → 267.7 ms of wall time per game, 5572 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 18.3 | 14.2 | 54.6 | 788.1 |
| naive | 349.9 | 179.1 | 1504.2 | 798.3 |
| hardware | 2361.9 | 2001.0 | 3782.6 | 878.2 |
| platform | 3062.3 | 3298.7 | 4236.4 | 1012.9 |
| saas | 2337.2 | 2772.2 | 3546.3 | 851.9 |
| moonshot | 2218.0 | 2417.3 | 3423.1 | 785.6 |
| probe-garage | 992.9 | 959.3 | 1327.0 | 284.1 |
| probe-notree | 83.9 | 72.6 | 188.1 | 262.3 |
| probe-spam | 57.3 | 47.8 | 115.4 | 292.9 |
| probe-money | 155.5 | 129.7 | 366.0 | 323.2 |
| probe-poach | 83.1 | 37.8 | 141.9 | 472.6 |

