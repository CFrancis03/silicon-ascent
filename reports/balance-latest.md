# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 0a2aeed (working tree has uncommitted changes) · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `0878dbf0e19b38b4` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 97.0% (95% CI 93.6%–98.6%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 48%, platform 54%, moonshot 56%, hardware 57% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 9.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: hardware 57%; lead over #4 strategy: 9.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 30/30 doctrines covered | 30/30 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2853 (n=437 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | sold 103, bankruptcy 97 |
| naive | baseline | 200 | 3.0% (1.4%–6.4%) | 6 / 194 | 308 (1983) | 2374 (2023) | legacy 6 | bankruptcy 173, fired 20, timeout 1 |
| hardware | strategy | 200 | 57.0% (50.1%–63.7%) | 114 / 86 | 2499 (2025) | 2093 (2018) | legacy 114 | timeout 84, bankruptcy 1, fired 1 |
| platform | strategy | 200 | 53.5% (46.6%–60.3%) | 107 / 93 | 3329 (2041) | 2749 (2030) | legacy 98, dominance 6, marketCap 3 | timeout 92, fired 1 |
| saas | strategy | 200 | 48.0% (41.2%–54.9%) | 96 / 104 | 3339 (2041) | 3339 (2041) | marketCap 95, legacy 1 | bankruptcy 52, timeout 52 |
| moonshot | strategy | 200 | 55.5% (48.6%–62.2%) | 111 / 89 | 3176 (2038) | 3160 (2038) | moonshot 68, marketCap 28, dominance 14, legacy 1 | timeout 55, bankruptcy 29, fired 5 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 282 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 185 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 425 (1986) | — | — | bankruptcy 198, fired 2 |
| probe-poach | probe | 200 | 1.5% (0.5%–4.3%) | 3 / 197 | 118 (1980) | 2011 (2016) | legacy 3 | bankruptcy 191, timeout 6 |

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
| dominance | 20 | 2906 (2033) | moonshot 14, platform 6 |
| legacy | 223 | 2134 (2018) | hardware 114, platform 98, naive 6, probe-poach 3, moonshot 1, saas 1 |
| marketCap | 126 | 3352 (2042) | saas 95, moonshot 28, platform 3 |
| moonshot | 68 | 3070 (2036) | moonshot 68 |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 97 (49%) | — | 103 (52%) | — |
| naive | 173 (89%) | 20 (10%) | — | 1 (1%) |
| hardware | 1 (1%) | 1 (1%) | — | 84 (98%) |
| platform | — | 1 (1%) | — | 92 (99%) |
| saas | 52 (50%) | — | — | 52 (50%) |
| moonshot | 29 (33%) | 5 (6%) | — | 55 (62%) |
| probe-garage | — | — | — | 200 (100%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 198 (99%) | 2 (1%) | — | — |
| probe-poach | 191 (97%) | — | — | 6 (3%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | 100% (100%) | 0% (0%) | 68% (71%) | 17% (17%) | 34% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | 0% (0%) | 100% (100%) | 32% (30%) | 83% (83%) | 66% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (54%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | 0% (0%) | 54% (55%) | 89% (83%) | 4% (7%) | 41% (42%) | — (47%) | — (0%) | — (1%) | — (44%) | 33% (28%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | 100% (70%) | 46% (45%) | 11% (17%) | 96% (94%) | 59% (56%) | — (48%) | — (0%) | — (2%) | — (56%) | 67% (30%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | 0% (0%) | 10% (10%) | 9% (14%) | 58% (53%) | 84% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 33% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | 100% (69%) | 72% (69%) | 15% (21%) | 38% (36%) | 16% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 33% (35%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | 0% (0%) | 18% (21%) | 76% (65%) | 4% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (16%) | 33% (10%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | 50% (19%) | 44% (63%) | 0% (0%) | 21% (17%) | 41% (39%) | — (20%) | — (0%) | — (0%) | — (25%) | 67% (8%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | 50% (5%) | 56% (37%) | 100% (100%) | 79% (57%) | 59% (50%) | — (9%) | — (0%) | — (0%) | — (12%) | 33% (4%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | 100% (53%) | 46% (42%) | 64% (66%) | 7% (6%) | 38% (34%) | — (19%) | — (0%) | — (0%) | — (7%) | 33% (6%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | 0% (0%) | 54% (57%) | 36% (34%) | 93% (68%) | 62% (55%) | — (21%) | — (0%) | — (0%) | — (13%) | 67% (6%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | 0% (0%) | 74% (76%) | 100% (100%) | 11% (17%) | 35% (32%) | — (33%) | — (0%) | — (0%) | — (14%) | 100% (8%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | 100% (52%) | 26% (24%) | 0% (0%) | 89% (59%) | 65% (59%) | — (16%) | — (0%) | — (0%) | — (8%) | 0% (4%) |
| Pricing | Premium (`ds_premium`) | — (0%) | 0% (0%) | 57% (55%) | 0% (0%) | 65% (46%) | 49% (44%) | — (20%) | — (0%) | — (0%) | — (37%) | 33% (5%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | 0% (0%) | 43% (45%) | 17% (17%) | 14% (13%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (28%) | 67% (5%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | 100% (54%) | 0% (0%) | 83% (83%) | 22% (19%) | 51% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | 0% (0%) | 0% (0%) | 8% (13%) | 11% (8%) | 87% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | 100% (51%) | 100% (100%) | 92% (88%) | 89% (74%) | 13% (19%) | — (0%) | — (0%) | — (0%) | — (27%) | 100% (14%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | 0% (0%) | 44% (50%) | 0% (0%) | 73% (62%) | 26% (26%) | — (0%) | — (0%) | — (0%) | — (15%) | 33% (4%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | 100% (53%) | 56% (50%) | 100% (100%) | 27% (28%) | 74% (73%) | — (0%) | — (0%) | — (0%) | — (14%) | 67% (6%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | 100% (12%) | 0% (0%) | 100% (100%) | 0% (0%) | 57% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | 0% (0%) | 67% (70%) | 0% (0%) | 100% (74%) | 43% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (4%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | 33% (2%) | 47% (52%) | 0% (0%) | 17% (14%) | 86% (75%) | — (5%) | — (0%) | — (0%) | — (3%) | 0% (2%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | 67% (10%) | 53% (48%) | 67% (57%) | 26% (26%) | 14% (10%) | — (7%) | — (0%) | — (0%) | — (3%) | 100% (3%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | 100% (6%) | 34% (36%) | 8% (10%) | 8% (7%) | 92% (77%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (3%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | 0% (0%) | 26% (41%) | 59% (73%) | 92% (67%) | 8% (7%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (2%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | 0% (0%) | 36% (49%) | 9% (12%) | 36% (30%) | 23% (20%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | 0% (2%) | 63% (50%) | 90% (88%) | 17% (11%) | 45% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (2%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | 0% (0%) | 0% (0%) | 6% (9%) | 78% (59%) | 50% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | 0% (0%) | 0% (0%) | 61% (73%) | 22% (16%) | 50% (38%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 68% | 0.97 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.01 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 89% | 1.07 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 96% | 1.02 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 84% | 1.03 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 69% | 72% | 1.04 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 76% | 1.17 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.60) | 63% | 44% | 0.70 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 64% | 0.98 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 68% | 93% | 1.36 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 59% | 89% | 1.50 |
| Premium (`ds_premium`) | saas (0.60) | 46% | 65% | 1.42 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 43% | 0.97 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 83% | 1.00 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 87% | 1.12 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 62% | 73% | 1.19 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 74% | 100% | 1.35 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 75% | 86% | 1.16 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 67% | 1.18 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 77% | 92% | 1.19 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 73% | 59% | 0.81 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 49% | 36% | 0.73 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 88% | 90% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 59% | 78% | 1.34 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 73% | 61% | 0.83 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | 0/6 | 0/114 | 0/107 | 0/96 | 0/111 | — | — | — | — | 0/3 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | 0/6 | 0/114 | 0/107 | 0/96 | 0/111 | — | — | — | — | 0/3 |
| Research everything | purchasedCount > 0.6 × nodes | naive | — | 0/6 | 10/114 | 69/107 **WARN** | 96/96 **WARN** | 111/111 **WARN** | — | — | — | — | 0/3 |
| Single-product spam | maxLiveProducts ≥ 15 ∧ medianProductLifeWeeks < 26, or productsLaunched > 60 | probe-spam | — | 0/6 | 114/114 **WARN** | 107/107 **WARN** | 78/96 **WARN** | 50/111 **WARN** | — | — | — | — | 3/3 **WARN** |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | 0/6 | 0/114 | 0/107 | 0/96 | 0/111 | — | — | — | — | 0/3 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | 0/6 | 0/114 | 1/107 | 91/96 **WARN** | 6/111 | — | — | — | — | 0/3 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 3 | 1.5% | OK |

- WARN hardware: 100% of wins flagged "Single-product spam"
- WARN platform: 64% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Single-product spam"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 81% of wins flagged "Single-product spam"
- WARN saas: 95% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN moonshot: 45% of wins flagged "Single-product spam"
- WARN probe-poach: 100% of wins flagged "Single-product spam"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 57.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 55.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 53.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 48.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 49 | 54.4% |
| hardware | archetype | hardware_premium | 110 | 65 | 59.1% |
| hardware | path | dominance | 105 | 104 | 99.0% |
| hardware | path | marketCap | 95 | 10 | 10.5% |
| hardware | pivoted | no | 105 | 104 | 99.0% |
| hardware | pivoted | yes | 95 | 10 | 10.5% |
| platform | archetype | platform_ads | 200 | 107 | 53.5% |
| platform | path | legacy | 51 | 50 | 98.0% |
| platform | path | marketCap | 149 | 57 | 38.3% |
| platform | pivoted | no | 51 | 50 | 98.0% |
| platform | pivoted | yes | 149 | 57 | 38.3% |
| saas | archetype | enterprise_saas | 200 | 96 | 48.0% |
| saas | path | legacy | 148 | 96 | 64.9% |
| saas | path | marketCap | 52 | 0 | 0.0% |
| saas | pivoted | no | 52 | 0 | 0.0% |
| saas | pivoted | yes | 148 | 96 | 64.9% |
| moonshot | archetype | ai_agi | 89 | 61 | 68.5% |
| moonshot | archetype | ai_scale_fusion | 62 | 33 | 53.2% |
| moonshot | archetype | quantum_hardware | 49 | 17 | 34.7% |
| moonshot | path | marketCap | 162 | 107 | 66.0% |
| moonshot | path | moonshot | 38 | 4 | 10.5% |
| moonshot | pivoted | no | 38 | 4 | 10.5% |
| moonshot | pivoted | yes | 162 | 107 | 66.0% |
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
| probe-poach | archetype | hardware_mass | 101 | 2 | 2.0% |
| probe-poach | archetype | hardware_premium | 99 | 1 | 1.0% |
| probe-poach | path | dominance | 194 | 3 | 1.5% |
| probe-poach | path | marketCap | 6 | 0 | 0.0% |
| probe-poach | pivoted | no | 194 | 3 | 1.5% |
| probe-poach | pivoted | yes | 6 | 0 | 0.0% |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 72% | 15 (1978) · 47% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$894 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 119 (1980) · 84% | 260 (1982) · 55% | 730 (1991) · 12% | 1252 (2001) · 12% | 1982 (2015) · 6% | 2608 (2027) · 2% | 129 | $3,962,924 | $28,588,556 | -$53,497 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1867 (2013) · 100% | 2608 (2027) · 47% | 400 | $272,124,546,654 | $7,905,626,925,040 | $2,085,685,774,528 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2608 (2027) · 81% | 400 | $1,475,105,543,532 | $28,126,788,588,969 | $13,243,334,425,507 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 206 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 74% | 1252 (2001) · 74% | 1982 (2015) · 74% | 2608 (2027) · 74% | 400 | $1,246,914,248,983 | $56,535,144,729,821 | $16,575,541,343,845 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 89% | 1252 (2001) · 85% | 1894 (2014) · 84% | 2408 (2024) · 83% | 400 | $1,576,423,131,181 | $33,728,127,187,502 | $15,488,971,263,181 |
| probe-garage | — | 4 (1978) · 100% | 651 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1418 (2005) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,236,532,444 | $949,174,536 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 260 (1982) · 23% | 260 (1982) · 76% | 730 (1991) · 8% | — | — | — | 4 | $154,304 | $1,028,696 | -$2,090 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 13% | — | — | — | — | 2 | $7,609 | $256,577 | -$535 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 156 (1980) · 100% | 260 (1982) · 99% | 730 (1991) · 13% | 1252 (2001) · 2% | — | — | 30 | $2,049,914 | $15,956,553 | -$52,707 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 33% | 260 (1982) · 17% | 730 (1991) · 5% | 1252 (2001) · 5% | 1773 (2011) · 5% | 2608 (2027) · 3% | 9 | $312,000 | $2,218,008 | -$8,318 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4887 | 0 | — |
| naive | 130883 | 0 | — |
| hardware | 5196034 | 0 | — |
| platform | 6217619 | 0 | — |
| saas | 5573698 | 0 | — |
| moonshot | 5422979 | 0 | — |
| probe-garage | 97307 | 0 | — |
| probe-notree | 20641 | 0 | — |
| probe-spam | 24962 | 0 | — |
| probe-money | 65955 | 0 | — |
| probe-poach | 196710 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3284408 ticks in 543.7 s on 4 worker(s) → 247.2 ms of wall time per game, 6040 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 15.7 | 11.0 | 45.9 | 678.7 |
| naive | 344.3 | 132.0 | 1636.3 | 719.5 |
| hardware | 2343.9 | 2135.2 | 3678.8 | 862.3 |
| platform | 2845.9 | 3023.6 | 4255.7 | 949.1 |
| saas | 2010.0 | 2508.7 | 3193.8 | 769.4 |
| moonshot | 1945.8 | 2178.1 | 2971.3 | 694.2 |
| probe-garage | 903.4 | 866.4 | 1196.6 | 258.5 |
| probe-notree | 68.8 | 55.1 | 173.1 | 207.1 |
| probe-spam | 48.5 | 43.8 | 88.8 | 250.3 |
| probe-money | 149.4 | 114.8 | 392.9 | 300.7 |
| probe-poach | 157.1 | 32.4 | 130.7 | 579.9 |

