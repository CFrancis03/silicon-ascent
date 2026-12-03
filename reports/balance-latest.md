# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 38c7268 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `75b7544abc8fed4c` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 96.0% (95% CI 92.3%–98.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 46%, platform 54%, hardware 56%, moonshot 56% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 11.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 56%; lead over #4 strategy: 11.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 30/30 doctrines covered | 30/30 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2873 (n=439 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 23 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 4.0% (2.0%–7.7%) | 8 / 192 | 369 (1985) | 2352 (2023) | legacy 8 | bankruptcy 168, fired 16, timeout 8 |
| hardware | strategy | 200 | 56.0% (49.1%–62.7%) | 112 / 88 | 2580 (2027) | 2151 (2019) | legacy 112 | timeout 88 |
| platform | strategy | 200 | 54.0% (47.1%–60.8%) | 108 / 92 | 3376 (2042) | 2753 (2030) | legacy 100, dominance 8 | timeout 92 |
| saas | strategy | 200 | 45.5% (38.7%–52.4%) | 91 / 109 | 3385 (2042) | 3326 (2041) | marketCap 90, legacy 1 | timeout 67, bankruptcy 42 |
| moonshot | strategy | 200 | 56.5% (49.6%–63.2%) | 113 / 87 | 3229 (2039) | 3176 (2038) | moonshot 66, marketCap 33, dominance 14 | timeout 63, bankruptcy 24 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 286 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 186 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 457 (1986) | — | — | bankruptcy 200 |
| probe-poach | probe | 200 | 3.5% (1.7%–7.0%) | 7 / 193 | 221 (1982) | 1947 (2015) | legacy 7 | bankruptcy 176, timeout 17 |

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
| dominance | 22 | 2872 (2033) | moonshot 14, platform 8 |
| legacy | 228 | 2179 (2019) | hardware 112, platform 100, naive 8, probe-poach 7, saas 1 |
| marketCap | 123 | 3352 (2042) | saas 90, moonshot 33 |
| moonshot | 66 | 3045 (2036) | moonshot 66 |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — |
| naive | 168 (88%) | 16 (8%) | — | 8 (4%) |
| hardware | — | — | — | 88 (100%) |
| platform | — | — | — | 92 (100%) |
| saas | 42 (39%) | — | — | 67 (61%) |
| moonshot | 24 (28%) | — | — | 63 (72%) |
| probe-garage | — | — | — | 200 (100%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 200 (100%) | — | — | — |
| probe-poach | 176 (91%) | — | — | 17 (9%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | 100% (100%) | 0% (0%) | 71% (71%) | 20% (17%) | 41% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | 0% (0%) | 100% (100%) | 29% (30%) | 80% (83%) | 59% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (74%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | 0% (0%) | 52% (55%) | 84% (83%) | 3% (7%) | 38% (42%) | — (49%) | — (0%) | — (1%) | — (44%) | 29% (39%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | 100% (71%) | 48% (45%) | 16% (17%) | 97% (93%) | 62% (57%) | — (47%) | — (0%) | — (3%) | — (56%) | 71% (37%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | 0% (0%) | 12% (10%) | 12% (14%) | 60% (52%) | 80% (81%) | — (8%) | — (0%) | — (0%) | — (9%) | 0% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | 100% (69%) | 72% (70%) | 17% (21%) | 35% (36%) | 20% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 100% (54%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | 0% (0%) | 16% (21%) | 71% (65%) | 4% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 0% (14%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | 50% (18%) | 46% (63%) | 0% (0%) | 23% (18%) | 38% (40%) | — (20%) | — (0%) | — (0%) | — (32%) | 57% (15%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | 50% (14%) | 54% (38%) | 100% (100%) | 77% (62%) | 62% (49%) | — (10%) | — (0%) | — (0%) | — (14%) | 43% (9%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | 100% (61%) | 45% (42%) | 69% (66%) | 10% (8%) | 35% (34%) | — (18%) | — (0%) | — (0%) | — (13%) | 71% (14%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | 0% (0%) | 55% (58%) | 31% (34%) | 90% (71%) | 65% (55%) | — (20%) | — (0%) | — (0%) | — (13%) | 29% (11%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | 0% (0%) | 76% (76%) | 100% (100%) | 10% (18%) | 37% (33%) | — (37%) | — (0%) | — (0%) | — (22%) | 57% (21%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | 100% (61%) | 24% (25%) | 0% (0%) | 90% (63%) | 63% (57%) | — (14%) | — (0%) | — (0%) | — (8%) | 43% (10%) |
| Pricing | Premium (`ds_premium`) | — (0%) | 0% (0%) | 52% (55%) | 0% (0%) | 63% (47%) | 44% (43%) | — (19%) | — (0%) | — (0%) | — (38%) | 14% (12%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | 0% (0%) | 48% (45%) | 20% (17%) | 18% (13%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (33%) | 86% (13%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | 100% (61%) | 0% (0%) | 80% (83%) | 20% (21%) | 56% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | 0% (0%) | 0% (0%) | 10% (13%) | 12% (8%) | 85% (79%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | 100% (60%) | 100% (100%) | 90% (88%) | 88% (77%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (30%) | 100% (33%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | 0% (0%) | 46% (51%) | 0% (0%) | 68% (63%) | 19% (27%) | — (0%) | — (0%) | — (0%) | — (21%) | 29% (14%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | 100% (61%) | 54% (50%) | 100% (100%) | 32% (27%) | 81% (73%) | — (0%) | — (0%) | — (0%) | — (16%) | 71% (14%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | 100% (14%) | 0% (0%) | 100% (100%) | 0% (0%) | 59% (55%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | 0% (0%) | 68% (71%) | 0% (0%) | 100% (79%) | 41% (34%) | — (0%) | — (0%) | — (0%) | — (1%) | 57% (7%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | 50% (5%) | 54% (52%) | 0% (0%) | 19% (16%) | 88% (79%) | — (6%) | — (0%) | — (0%) | — (5%) | 29% (7%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | 50% (10%) | 46% (48%) | 65% (57%) | 18% (27%) | 12% (9%) | — (5%) | — (0%) | — (0%) | — (5%) | 71% (5%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | 100% (9%) | 36% (40%) | 5% (9%) | 11% (8%) | 89% (79%) | — (0%) | — (0%) | — (0%) | — (0%) | 43% (7%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | 0% (0%) | 36% (44%) | 58% (72%) | 89% (72%) | 11% (9%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (6%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | 0% (0%) | 33% (50%) | 9% (12%) | 38% (32%) | 25% (20%) | — (0%) | — (0%) | — (0%) | — (0%) | 29% (6%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | 0% (4%) | 67% (50%) | 89% (88%) | 20% (14%) | 40% (40%) | — (0%) | — (0%) | — (0%) | — (1%) | 71% (6%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | 0% (0%) | 0% (0%) | 7% (9%) | 81% (62%) | 51% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | 0% (0%) | 0% (0%) | 56% (72%) | 19% (17%) | 49% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 71% | 1.01 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.02 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 93% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 81% | 80% | 0.98 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 72% | 1.04 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 71% | 1.11 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.60) | 63% | 46% | 0.74 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 69% | 1.04 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 71% | 90% | 1.27 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 63% | 90% | 1.43 |
| Premium (`ds_premium`) | saas (0.60) | 47% | 63% | 1.33 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 48% | 1.07 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.96 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 79% | 85% | 1.08 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 63% | 68% | 1.08 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 79% | 100% | 1.27 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 79% | 88% | 1.11 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 65% | 1.14 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 79% | 89% | 1.13 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 72% | 58% | 0.82 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 33% | 0.66 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 88% | 89% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 62% | 81% | 1.31 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 72% | 56% | 0.78 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | 0/8 | 0/112 | 0/108 | 0/91 | 0/113 | — | — | — | — | 0/7 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | 0/8 | 0/112 | 0/108 | 0/91 | 0/113 | — | — | — | — | 0/7 |
| Research everything | purchasedCount > 0.6 × nodes | naive | — | 0/8 | 4/112 | 66/108 **WARN** | 91/91 **WARN** | 113/113 **WARN** | — | — | — | — | 0/7 |
| Single-product spam | maxLiveProducts ≥ 15 ∧ medianProductLifeWeeks < 26, or productsLaunched > 60 | probe-spam | — | 0/8 | 112/112 **WARN** | 108/108 **WARN** | 56/91 **WARN** | 42/113 **WARN** | — | — | — | — | 7/7 **WARN** |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | 0/8 | 0/112 | 0/108 | 0/91 | 0/113 | — | — | — | — | 0/7 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | 0/8 | 0/112 | 0/108 | 84/91 **WARN** | 8/113 | — | — | — | — | 0/7 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 7 | 3.5% | OK |

- WARN hardware: 100% of wins flagged "Single-product spam"
- WARN platform: 61% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Single-product spam"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 62% of wins flagged "Single-product spam"
- WARN saas: 92% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN moonshot: 37% of wins flagged "Single-product spam"
- WARN probe-poach: 100% of wins flagged "Single-product spam"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 56.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 56.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 54.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 45.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 54 | 60.0% |
| hardware | archetype | hardware_premium | 110 | 58 | 52.7% |
| hardware | path | dominance | 101 | 101 | 100.0% |
| hardware | path | marketCap | 99 | 11 | 11.1% |
| hardware | pivoted | no | 101 | 101 | 100.0% |
| hardware | pivoted | yes | 99 | 11 | 11.1% |
| platform | archetype | platform_ads | 200 | 108 | 54.0% |
| platform | path | legacy | 50 | 50 | 100.0% |
| platform | path | marketCap | 150 | 58 | 38.7% |
| platform | pivoted | no | 50 | 50 | 100.0% |
| platform | pivoted | yes | 150 | 58 | 38.7% |
| saas | archetype | enterprise_saas | 200 | 91 | 45.5% |
| saas | path | legacy | 158 | 91 | 57.6% |
| saas | path | marketCap | 42 | 0 | 0.0% |
| saas | pivoted | no | 42 | 0 | 0.0% |
| saas | pivoted | yes | 158 | 91 | 57.6% |
| moonshot | archetype | ai_agi | 89 | 68 | 76.4% |
| moonshot | archetype | ai_scale_fusion | 62 | 29 | 46.8% |
| moonshot | archetype | quantum_hardware | 49 | 16 | 32.7% |
| moonshot | path | marketCap | 170 | 107 | 62.9% |
| moonshot | path | moonshot | 30 | 6 | 20.0% |
| moonshot | pivoted | no | 30 | 6 | 20.0% |
| moonshot | pivoted | yes | 170 | 107 | 62.9% |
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
| probe-poach | archetype | hardware_mass | 101 | 6 | 5.9% |
| probe-poach | archetype | hardware_premium | 99 | 1 | 1.0% |
| probe-poach | path | dominance | 182 | 6 | 3.3% |
| probe-poach | path | marketCap | 18 | 1 | 5.6% |
| probe-poach | pivoted | no | 182 | 6 | 3.3% |
| probe-poach | pivoted | yes | 18 | 1 | 5.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.50 | 0.00 | 0.50 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 50% (0.25/yr), recession_hits 37% (0.19/yr), mentor_offer 7% (0.03/yr), rival_acquisition_offer 4% (0.02/yr), hiring_fair 2% (0.01/yr) |
| naive | 4.64 | 1.83 | 2.81 | 2.49 | 11% / 24% | 0.08 | 0.22 | star_poached 8% (0.22/yr), bad_review 6% (0.16/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), offsite_request 5% (0.13/yr) |
| hardware | 5.74 | 2.91 | 2.83 | 2.80 | 9% / 16% | 0.08 | 0.26 | star_poached 9% (0.26/yr), bad_review 6% (0.17/yr), viral_hit 6% (0.16/yr), critical_bug 5% (0.15/yr), hiring_fair 5% (0.14/yr) |
| platform | 6.16 | 2.87 | 3.29 | 3.29 | 8% / 14% | 0.06 | 0.23 | star_poached 7% (0.23/yr), outage_minor 6% (0.21/yr), critical_bug 5% (0.17/yr), bad_review 5% (0.16/yr), viral_hit 4% (0.14/yr) |
| saas | 5.83 | 2.87 | 2.96 | 2.95 | 8% / 20% | 0.05 | 0.23 | star_poached 8% (0.23/yr), bad_review 6% (0.17/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.14/yr) |
| moonshot | 5.89 | 2.73 | 3.16 | 3.16 | 8% / 25% | 0.04 | 0.23 | star_poached 7% (0.23/yr), outage_minor 7% (0.22/yr), critical_bug 5% (0.16/yr), bad_review 5% (0.16/yr), viral_hit 4% (0.14/yr) |
| probe-garage | 1.45 | 0.00 | 1.45 | 1.44 | 16% / 24% | 0.10 | 0.00 | bad_review 14% (0.20/yr), critical_bug 13% (0.19/yr), viral_hit 12% (0.17/yr), distribution_deal 8% (0.12/yr), platform_policy_change 7% (0.10/yr) |
| probe-notree | 1.47 | 0.00 | 1.47 | 1.46 | 33% / 43% | 0.00 | 0.02 | bad_review 13% (0.20/yr), critical_bug 12% (0.17/yr), trade_show 11% (0.17/yr), viral_hit 10% (0.15/yr), supplier_shortage 9% (0.14/yr) |
| probe-spam | 1.28 | 0.00 | 1.28 | 1.27 | — | 0.00 | 0.01 | critical_bug 19% (0.24/yr), bad_review 17% (0.22/yr), trade_show 13% (0.17/yr), supplier_shortage 10% (0.13/yr), distribution_deal 10% (0.12/yr) |
| probe-money | 2.44 | 0.37 | 2.06 | 2.00 | 14% / 24% | 0.08 | 0.14 | bad_review 10% (0.20/yr), critical_bug 8% (0.17/yr), viral_hit 8% (0.16/yr), trade_show 8% (0.16/yr), star_poached 7% (0.14/yr) |
| probe-poach | 5.03 | 2.34 | 2.69 | 2.17 | 13% / 19% | 0.08 | 0.34 | star_poached 13% (0.34/yr), bad_review 6% (0.16/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.13/yr) |
| all bots | 4.68 | 2.05 | 2.63 | 2.30 | 9% / 43% | 0.07 | 0.18 | star_poached 7% (0.18/yr), bad_review 7% (0.17/yr), critical_bug 6% (0.17/yr), viral_hit 6% (0.15/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 75% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,752 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 118 (1980) · 86% | 260 (1982) · 61% | 730 (1991) · 15% | 1252 (2001) · 14% | 1959 (2015) · 9% | 2608 (2027) · 4% | 152 | $5,316,950 | $33,480,299 | -$57,180 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1913 (2014) · 100% | 2608 (2027) · 50% | 400 | $291,287,231,153 | $7,789,860,925,698 | $2,092,605,078,563 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 73 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2608 (2027) · 79% | 400 | $1,541,022,982,435 | $30,675,457,094,377 | $15,288,381,603,859 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 201 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 79% | 1252 (2001) · 79% | 1995 (2016) · 79% | 2608 (2027) · 79% | 400 | $1,399,061,555,936 | $63,309,496,379,035 | $18,738,075,678,619 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 178 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 89% | 1252 (2001) · 88% | 1900 (2014) · 88% | 2410 (2024) · 88% | 400 | $1,749,063,131,554 | $40,282,648,159,316 | $19,515,503,768,868 |
| probe-garage | — | 4 (1978) · 100% | 670 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1419 (2005) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,345,119,044 | $1,079,397,571 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 252 (1982) · 26% | 260 (1982) · 71% | 730 (1991) · 5% | — | — | — | 4 | $143,116 | $956,568 | -$1,951 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 13% | — | — | — | — | 2 | $7,619 | $256,584 | -$527 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 157 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 15% | 1252 (2001) · 4% | 1960 (2015) · 1% | — | 32 | $2,157,815 | $17,992,189 | -$54,348 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 132 (1980) · 62% | 260 (1982) · 41% | 730 (1991) · 12% | 1252 (2001) · 12% | 1773 (2011) · 12% | 2608 (2027) · 9% | 30 | $2,007,537 | $12,484,255 | -$20,391 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4982 | 0 | — |
| naive | 162472 | 0 | — |
| hardware | 5204104 | 0 | — |
| platform | 6273148 | 0 | — |
| saas | 6044983 | 0 | — |
| moonshot | 5602452 | 0 | — |
| probe-garage | 84110 | 0 | — |
| probe-notree | 19774 | 0 | — |
| probe-spam | 25315 | 0 | — |
| probe-money | 87283 | 0 | — |
| probe-poach | 313053 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3438268 ticks in 467.0 s on 4 worker(s) → 212.3 ms of wall time per game, 7363 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 14.5 | 11.5 | 40.6 | 608.4 |
| naive | 386.5 | 160.7 | 1706.9 | 655.3 |
| hardware | 2112.5 | 1899.6 | 3178.9 | 760.4 |
| platform | 2326.2 | 2616.8 | 3068.3 | 772.2 |
| saas | 1642.3 | 2004.2 | 2302.4 | 592.6 |
| moonshot | 1658.8 | 1862.6 | 2302.5 | 567.9 |
| probe-garage | 701.6 | 697.6 | 794.8 | 200.7 |
| probe-notree | 53.7 | 48.5 | 120.2 | 169.6 |
| probe-spam | 39.0 | 34.9 | 72.7 | 199.4 |
| probe-money | 125.9 | 97.6 | 315.6 | 230.6 |
| probe-poach | 245.6 | 47.3 | 1972.9 | 453.8 |

