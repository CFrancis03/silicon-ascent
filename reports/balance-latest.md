# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 73b4b38 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `4db268910b3499ec` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 99.5% (95% CI 97.2%–99.9%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | moonshot 0%, saas 0%, platform 7%, hardware 20% | **FAIL (marginal)** | 0 in band; tightest group: 0 bot(s) |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: hardware 20%; lead over #4 strategy: 19.5 pp | **FAIL** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 30/30 doctrines covered | 28/30 covered | **FAIL** | missing: ai_blue_sky_lab, ai_safety_first |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2590 (n=54 wins, all bots) | **PASS** | — |

**Overall: FAIL** (3/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | sold 102, bankruptcy 98 |
| naive | baseline | 200 | 0.5% (0.1%–2.8%) | 1 / 199 | 117 (1980) | 2430 (2024) | legacy 1 | bankruptcy 199 |
| hardware | strategy | 200 | 19.5% (14.6%–25.5%) | 39 / 161 | 3495 (2044) | 2545 (2026) | legacy 39 | timeout 130, bankruptcy 31 |
| platform | strategy | 200 | 6.5% (3.8%–10.8%) | 13 / 187 | 3495 (2044) | 2707 (2029) | legacy 13 | timeout 185, bankruptcy 2 |
| saas | strategy | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 214 (1982) | — | — | bankruptcy 198, timeout 2 |
| moonshot | strategy | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 200 (1981) | — | — | bankruptcy 200 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 238 (1982) | — | — | bankruptcy 195, timeout 5 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 268 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 182 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 284 (1983) | — | — | bankruptcy 200 |
| probe-poach | probe | 200 | 0.5% (0.1%–2.8%) | 1 / 199 | 94 (1979) | 2688 (2029) | legacy 1 | bankruptcy 190, timeout 8, fired 1 |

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
| legacy | 54 | 2590 (2027) | hardware 39, platform 13, naive 1, probe-poach 1 |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 98 (49%) | — | 102 (51%) | — |
| naive | 199 (100%) | — | — | — |
| hardware | 31 (19%) | — | — | 130 (81%) |
| platform | 2 (1%) | — | — | 185 (99%) |
| saas | 198 (99%) | — | — | 2 (1%) |
| moonshot | 200 (100%) | — | — | — |
| probe-garage | 195 (98%) | — | — | 5 (3%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 200 (100%) | — | — | — |
| probe-poach | 190 (95%) | 1 (1%) | — | 8 (4%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | 100% (100%) | 0% (0%) | 77% (71%) | — (17%) | — (27%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | 0% (0%) | 100% (95%) | 23% (30%) | — (83%) | — (55%) | — (19%) | — (0%) | — (0%) | — (97%) | 100% (42%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | 0% (0%) | 54% (52%) | 92% (83%) | — (7%) | — (27%) | — (26%) | — (0%) | — (1%) | — (41%) | 100% (26%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | 100% (13%) | 46% (43%) | 8% (17%) | — (93%) | — (36%) | — (28%) | — (0%) | — (1%) | — (56%) | 0% (24%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | 0% (0%) | 5% (9%) | 23% (14%) | — (50%) | — (63%) | — (2%) | — (0%) | — (0%) | — (8%) | 0% (3%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | 100% (11%) | 56% (65%) | 8% (21%) | — (36%) | — (16%) | — (20%) | — (0%) | — (0%) | — (70%) | 100% (28%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | 0% (0%) | 38% (21%) | 69% (65%) | — (12%) | — (0%) | — (8%) | — (0%) | — (0%) | — (16%) | 0% (9%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | 0% (0%) | 36% (54%) | 0% (0%) | — (0%) | — (0%) | — (1%) | — (0%) | — (0%) | — (0%) | 0% (6%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | 100% (1%) | 64% (31%) | 100% (100%) | — (1%) | — (1%) | — (1%) | — (0%) | — (0%) | — (0%) | 100% (5%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | 100% (2%) | 51% (37%) | 69% (66%) | — (1%) | — (0%) | — (1%) | — (0%) | — (0%) | — (8%) | 0% (8%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | 0% (0%) | 49% (52%) | 31% (34%) | — (3%) | — (5%) | — (1%) | — (0%) | — (0%) | — (8%) | 100% (3%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | 0% (0%) | 82% (67%) | 100% (100%) | — (2%) | — (2%) | — (1%) | — (0%) | — (0%) | — (9%) | 100% (7%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | 100% (2%) | 18% (21%) | 0% (0%) | — (3%) | — (2%) | — (1%) | — (0%) | — (0%) | — (3%) | 0% (4%) |
| Pricing | Premium (`ds_premium`) | — (0%) | 0% (0%) | 82% (54%) | 0% (0%) | — (6%) | — (4%) | — (1%) | — (0%) | — (0%) | — (30%) | 0% (4%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | 0% (0%) | 18% (41%) | 31% (17%) | — (1%) | — (0%) | — (0%) | — (0%) | — (0%) | — (22%) | 100% (4%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | 100% (3%) | 0% (0%) | 69% (83%) | — (3%) | — (5%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | 0% (0%) | 0% (0%) | 8% (13%) | — (0%) | — (6%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | 100% (2%) | 100% (94%) | 92% (88%) | — (6%) | — (1%) | — (0%) | — (0%) | — (0%) | — (53%) | 100% (11%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | 0% (0%) | 49% (47%) | 0% (0%) | — (9%) | — (6%) | — (0%) | — (0%) | — (0%) | — (23%) | 0% (4%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | 100% (2%) | 51% (47%) | 100% (100%) | — (4%) | — (13%) | — (0%) | — (0%) | — (0%) | — (19%) | 100% (6%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | 100% (1%) | 0% (0%) | 100% (100%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | 0% (0%) | 74% (58%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | 100% (1%) | 46% (45%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (3%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | 0% (0%) | 54% (40%) | 77% (57%) | — (1%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | 100% (1%) | 46% (40%) | 23% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (3%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | 0% (0%) | 38% (42%) | 77% (91%) | — (1%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | 0% (0%) | 33% (40%) | 15% (12%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | 0% (0%) | 51% (42%) | 85% (89%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (2%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | 0% (0%) | 0% (0%) | 0% (12%) | — (1%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | 0% (0%) | 0% (0%) | 85% (88%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 77% | 1.09 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 95% | 100% | 1.05 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 92% | 1.11 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 93% | — | — |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 63% | — | — |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 65% | 56% | 0.87 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 69% | 1.07 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.60) | 54% | 36% | 0.66 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 69% | 1.05 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 3% | — | — |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 3% | — | — |
| Premium (`ds_premium`) | saas (0.60) | 6% | — | — |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 41% | 18% | 0.44 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 69% | 0.83 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 6% | — | — |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 94% | 100% | 1.06 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 9% | — | — |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 1% | — | — |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 0% | — | — |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 77% | 1.35 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 0% | — | — |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 77% | 0.85 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 40% | 33% | 0.84 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 85% | 0.96 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 1% | — | — |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 88% | 85% | 0.97 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | 0/1 | 0/39 | 0/13 | — | — | — | — | — | — | 0/1 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | 0/1 | 0/39 | 0/13 | — | — | — | — | — | — | 0/1 |
| Research everything | purchasedCount > 0.6 × nodes | naive | — | 0/1 | 9/39 **WARN** | 13/13 **WARN** | — | — | — | — | — | — | 0/1 |
| Single-product spam | maxLiveProducts ≥ 15 ∧ medianProductLifeWeeks < 26, or productsLaunched > 60 | probe-spam | — | 0/1 | 39/39 **WARN** | 13/13 **WARN** | — | — | — | — | — | — | 1/1 **WARN** |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | 0/1 | 0/39 | 0/13 | — | — | — | — | — | — | 0/1 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | 0/1 | 0/39 | 0/13 | — | — | — | — | — | — | 0/1 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 1 | 0.5% | OK |

- WARN hardware: 23% of wins flagged "Research everything"
- WARN hardware: 100% of wins flagged "Single-product spam"
- WARN platform: 100% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Single-product spam"
- WARN probe-poach: 100% of wins flagged "Single-product spam"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 19.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 0.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 6.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 0.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 7 | 7.8% |
| hardware | archetype | hardware_premium | 110 | 32 | 29.1% |
| hardware | path | dominance | 55 | 24 | 43.6% |
| hardware | path | marketCap | 145 | 15 | 10.3% |
| hardware | pivoted | no | 55 | 24 | 43.6% |
| hardware | pivoted | yes | 145 | 15 | 10.3% |
| platform | archetype | platform_ads | 200 | 13 | 6.5% |
| platform | path | legacy | 5 | 4 | 80.0% |
| platform | path | marketCap | 195 | 9 | 4.6% |
| platform | pivoted | no | 5 | 4 | 80.0% |
| platform | pivoted | yes | 195 | 9 | 4.6% |
| saas | archetype | enterprise_saas | 200 | 0 | 0.0% |
| saas | path | legacy | 2 | 0 | 0.0% |
| saas | path | marketCap | 198 | 0 | 0.0% |
| saas | pivoted | no | 198 | 0 | 0.0% |
| saas | pivoted | yes | 2 | 0 | 0.0% |
| moonshot | archetype | ai_agi | 89 | 0 | 0.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 0 | 0.0% |
| moonshot | archetype | quantum_hardware | 49 | 0 | 0.0% |
| moonshot | path | moonshot | 200 | 0 | 0.0% |
| moonshot | pivoted | no | 200 | 0 | 0.0% |
| probe-garage | archetype | hardware_mass | 92 | 0 | 0.0% |
| probe-garage | archetype | hardware_premium | 108 | 0 | 0.0% |
| probe-garage | path | dominance | 195 | 0 | 0.0% |
| probe-garage | path | marketCap | 5 | 0 | 0.0% |
| probe-garage | pivoted | no | 195 | 0 | 0.0% |
| probe-garage | pivoted | yes | 5 | 0 | 0.0% |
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
| probe-poach | archetype | hardware_mass | 101 | 1 | 1.0% |
| probe-poach | archetype | hardware_premium | 99 | 0 | 0.0% |
| probe-poach | path | dominance | 191 | 0 | 0.0% |
| probe-poach | path | marketCap | 9 | 1 | 11.1% |
| probe-poach | pivoted | no | 191 | 0 | 0.0% |
| probe-poach | pivoted | yes | 9 | 1 | 11.1% |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 73% | 15 (1978) · 48% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$700 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 126 (1980) · 16% | 260 (1982) · 3% | 730 (1991) · 1% | 1252 (2001) · 1% | 1977 (2015) · 1% | — | 44 | $436,117 | $3,099,242 | -$45,980 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 118 (1980) · 94% | 260 (1982) · 94% | 730 (1991) · 85% | 1252 (2001) · 85% | 1844 (2013) · 82% | 2608 (2027) · 72% | 400 | $369,425,550,565 | $6,484,543,648,530 | $4,906,995,073,808 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 87 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2582 (2027) · 99% | 400 | $1,139,143,834,874 | $19,072,655,480,185 | $13,276,928,181,063 |
| saas | 0 (1978) · 100% | 4 (1978) · 100% | 229 (1982) · 28% | 260 (1982) · 42% | 730 (1991) · 1% | 1252 (2001) · 1% | 1917 (2014) · 1% | 2608 (2027) · 1% | 15 | $314,954 | $2,856,411 | -$5,388 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 271 (1983) · 16% | 260 (1982) · 38% | 730 (1991) · 1% | — | — | — | 11 | $202,627 | $1,665,342 | -$7,631 |
| probe-garage | — | 4 (1978) · 100% | 339 (1984) · 9% | 260 (1982) · 43% | 730 (1991) · 5% | 1420 (2005) · 3% | 2087 (2018) · 3% | 2608 (2027) · 3% | 1 | $176,603 | $1,240,070 | -$11,953 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 227 (1982) · 23% | 260 (1982) · 65% | 730 (1991) · 2% | — | — | — | 4 | $148,584 | $1,018,498 | -$2,282 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 9% | — | — | — | — | 2 | $7,485 | $254,608 | -$517 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 81% | 260 (1982) · 70% | — | — | — | — | 23 | $1,200,654 | $7,629,898 | -$55,308 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 119 (1980) · 34% | 260 (1982) · 15% | 730 (1991) · 5% | 1252 (2001) · 5% | 1773 (2011) · 5% | 2608 (2027) · 5% | 9 | $289,352 | $1,937,186 | -$10,575 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4970 | 0 | — |
| naive | 25321 | 0 | — |
| hardware | 6309470 | 0 | — |
| platform | 8979938 | 0 | — |
| saas | 127411 | 0 | — |
| moonshot | 24745 | 0 | — |
| probe-garage | 13060 | 0 | — |
| probe-notree | 20383 | 0 | — |
| probe-spam | 24910 | 0 | — |
| probe-money | 33526 | 0 | — |
| probe-poach | 287287 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 1656405 ticks in 584.6 s on 4 worker(s) → 265.7 ms of wall time per game, 2834 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 16.6 | 11.3 | 42.7 | 703.0 |
| naive | 119.6 | 92.8 | 185.8 | 902.2 |
| hardware | 2888.8 | 2973.4 | 6046.8 | 1031.6 |
| platform | 7293.9 | 7228.2 | 11236.1 | 2123.4 |
| saas | 263.4 | 167.3 | 374.9 | 983.2 |
| moonshot | 120.0 | 105.0 | 236.2 | 528.3 |
| probe-garage | 142.6 | 84.3 | 215.0 | 389.0 |
| probe-notree | 140.3 | 126.1 | 275.3 | 495.0 |
| probe-spam | 101.2 | 94.2 | 197.7 | 534.6 |
| probe-money | 122.6 | 113.4 | 239.7 | 447.7 |
| probe-poach | 421.4 | 59.9 | 470.4 | 1494.2 |

