# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 8d8459b · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `adc33c45ba65aa08` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | moonshot 49%, hardware 54%, saas 55%, platform 56% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 7.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: platform 56%; lead over #4 strategy: 7.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2769 (n=432 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 22 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 169 (1981) | — | — | bankruptcy 192, fired 5, timeout 3 |
| hardware | strategy | 200 | 53.5% (46.6%–60.3%) | 107 / 93 | 2252 (2021) | 2058 (2017) | legacy 107 | timeout 93 |
| platform | strategy | 200 | 56.0% (49.1%–62.7%) | 112 / 88 | 2573 (2027) | 1995 (2016) | legacy 112 | timeout 88 |
| saas | strategy | 200 | 55.0% (48.1%–61.7%) | 110 / 90 | 3413 (2043) | 3378 (2042) | marketCap 110 | timeout 58, bankruptcy 32 |
| moonshot | strategy | 200 | 48.5% (41.7%–55.4%) | 97 / 103 | 3216 (2039) | 3037 (2036) | moonshot 50, dominance 46, marketCap 1 | timeout 88, bankruptcy 15 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 288 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 529 (1988) | — | — | bankruptcy 190, fired 10 |
| probe-poach | probe | 200 | 3.0% (1.4%–6.4%) | 6 / 194 | 177 (1981) | 2024 (2016) | legacy 6 | bankruptcy 188, timeout 6 |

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
| dominance | 46 | 2923 (2034) | moonshot 46 |
| legacy | 225 | 2027 (2016) | platform 112, hardware 107, probe-poach 6 |
| marketCap | 111 | 3378 (2042) | saas 110, moonshot 1 |
| moonshot | 50 | 3099 (2037) | moonshot 50 |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — |
| naive | 192 (96%) | 5 (3%) | — | 3 (2%) |
| hardware | — | — | — | 93 (100%) |
| platform | — | — | — | 88 (100%) |
| saas | 32 (36%) | — | — | 58 (64%) |
| moonshot | 15 (15%) | — | — | 88 (85%) |
| probe-garage | — | — | — | 200 (100%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 190 (95%) | 10 (5%) | — | — |
| probe-poach | 188 (97%) | — | — | 6 (3%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 70% (71%) | 23% (17%) | 41% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 30% (30%) | 77% (83%) | 59% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (62%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 51% (55%) | 87% (83%) | 6% (7%) | 36% (42%) | — (51%) | — (0%) | — (1%) | — (43%) | 17% (37%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (49%) | 49% (45%) | 13% (17%) | 94% (94%) | 64% (57%) | — (49%) | — (0%) | — (1%) | — (56%) | 83% (34%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 9% (10%) | 14% (14%) | 58% (52%) | 82% (82%) | — (6%) | — (0%) | — (0%) | — (9%) | 0% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (47%) | 70% (70%) | 21% (21%) | 37% (36%) | 18% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 83% (44%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 21% (21%) | 64% (65%) | 5% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 17% (11%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (3%) | 45% (63%) | 0% (0%) | 21% (21%) | 40% (40%) | — (3%) | — (0%) | — (0%) | — (49%) | 0% (14%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 55% (38%) | 100% (100%) | 79% (64%) | 60% (53%) | — (1%) | — (0%) | — (0%) | — (23%) | 100% (14%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (40%) | 46% (42%) | 64% (66%) | 7% (9%) | 36% (35%) | — (0%) | — (0%) | — (0%) | — (18%) | 50% (10%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 54% (58%) | 36% (34%) | 93% (75%) | 64% (59%) | — (0%) | — (0%) | — (0%) | — (27%) | 50% (19%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 74% (76%) | 100% (100%) | 13% (17%) | 36% (37%) | — (30%) | — (0%) | — (0%) | — (38%) | 50% (18%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (40%) | 26% (25%) | 0% (0%) | 87% (69%) | 64% (58%) | — (14%) | — (0%) | — (0%) | — (15%) | 50% (10%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 61% (50%) | 41% (43%) | — (1%) | — (0%) | — (0%) | — (43%) | 83% (19%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 20% (17%) | 19% (14%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (43%) | 17% (7%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (40%) | 0% (0%) | 80% (83%) | 20% (21%) | 59% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 10% (13%) | 10% (8%) | 88% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (40%) | 100% (100%) | 90% (88%) | 90% (78%) | 12% (18%) | — (0%) | — (0%) | — (0%) | — (23%) | 100% (35%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 43% (51%) | 0% (0%) | 65% (59%) | 24% (27%) | — (0%) | — (0%) | — (0%) | — (15%) | 17% (16%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (42%) | 57% (49%) | 100% (100%) | 35% (28%) | 76% (71%) | — (0%) | — (0%) | — (0%) | — (17%) | 83% (16%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (2%) | 0% (0%) | 100% (100%) | 0% (0%) | 63% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 8% (22%) | 0% (0%) | 100% (84%) | 37% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (4%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 45% (52%) | 0% (0%) | 25% (18%) | 87% (83%) | — (1%) | — (0%) | — (0%) | — (1%) | 50% (3%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 55% (48%) | 59% (57%) | 18% (31%) | 13% (11%) | — (0%) | — (0%) | — (0%) | — (1%) | 50% (3%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (1%) | 50% (47%) | 10% (9%) | 11% (8%) | 90% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (3%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 23% (35%) | 12% (47%) | 89% (76%) | 10% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (4%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 33% (50%) | 13% (12%) | 34% (30%) | 21% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (4%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 67% (50%) | 85% (88%) | 14% (13%) | 47% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 1% (5%) | 81% (67%) | 47% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 12% (47%) | 19% (18%) | 53% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 48% (55%) | 82% (84%) | 13% (10%) | 48% (37%) | — (0%) | — (0%) | — (0%) | — (23%) | 67% (5%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (6%) | 52% (46%) | 18% (17%) | 87% (74%) | 52% (56%) | — (1%) | — (0%) | — (0%) | — (19%) | 33% (2%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 64% (69%) | 40% (42%) | 13% (13%) | 54% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (4%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (2%) | 36% (32%) | 60% (58%) | 87% (71%) | 46% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (3%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (2%) | 82% (81%) | 11% (10%) | 45% (38%) | 46% (40%) | — (0%) | — (0%) | — (0%) | — (21%) | 67% (5%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 18% (20%) | 89% (90%) | 55% (47%) | 54% (54%) | — (1%) | — (0%) | — (0%) | — (4%) | 33% (1%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 54% (53%) | 0% (0%) | 40% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 83% (5%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (2%) | 39% (43%) | 0% (0%) | 60% (49%) | 60% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 17% (1%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (3%) | 2% (11%) | 85% (71%) | 56% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 17% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 8% (38%) | 11% (11%) | 40% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 4% (23%) | 52% (39%) | 22% (17%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 6% (27%) | 13% (10%) | 69% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 70% | 0.99 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 87% | 1.04 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 94% | 1.00 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 82% | 1.01 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.01 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 64% | 1.00 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.60) | 63% | 45% | 0.72 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 64% | 0.97 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 75% | 93% | 1.24 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 69% | 87% | 1.26 |
| Premium (`ds_premium`) | saas (0.60) | 50% | 61% | 1.23 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.04 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.97 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 88% | 1.10 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 59% | 65% | 1.10 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 84% | 100% | 1.19 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 83% | 87% | 1.05 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.03 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 83% | 90% | 1.08 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 47% | 12% | 0.25 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 33% | 0.65 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 88% | 85% | 0.97 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 67% | 81% | 1.22 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 47% | 12% | 0.25 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 82% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 74% | 87% | 1.18 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 64% | 0.93 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 71% | 87% | 1.23 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 82% | 1.02 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 89% | 0.99 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.98 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 49% | 60% | 1.22 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 71% | 85% | 1.20 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 38% | 8% | 0.21 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 39% | 52% | 1.33 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 51% | 69% | 1.37 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/107 | 0/112 | 0/110 | 0/97 | — | — | — | — | 0/6 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/107 | 0/112 | 0/110 | 0/97 | — | — | — | — | 0/6 |
| Research everything | purchasedCount > 121 | naive | — | — | 13/107 **WARN** | 16/112 **WARN** | 110/110 **WARN** | 97/97 **WARN** | — | — | — | — | 6/6 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/107 | 0/112 | 0/110 | 0/97 | — | — | — | — | 0/6 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/107 | 0/112 | 0/110 | 0/97 | — | — | — | — | 0/6 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/107 | 0/112 | 104/110 **WARN** | 0/97 | — | — | — | — | 0/6 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 6 | 3.0% | OK |

- WARN hardware: 12% of wins flagged "Research everything"
- WARN platform: 14% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 95% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 53.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 48.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 56.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 55.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 50 | 55.6% |
| hardware | archetype | hardware_premium | 110 | 57 | 51.8% |
| hardware | path | dominance | 107 | 107 | 100.0% |
| hardware | path | marketCap | 93 | 0 | 0.0% |
| hardware | pivoted | no | 107 | 107 | 100.0% |
| hardware | pivoted | yes | 93 | 0 | 0.0% |
| platform | archetype | platform_ads | 200 | 112 | 56.0% |
| platform | path | legacy | 101 | 101 | 100.0% |
| platform | path | marketCap | 99 | 11 | 11.1% |
| platform | pivoted | no | 101 | 101 | 100.0% |
| platform | pivoted | yes | 99 | 11 | 11.1% |
| saas | archetype | enterprise_saas | 200 | 110 | 55.0% |
| saas | path | legacy | 168 | 110 | 65.5% |
| saas | path | marketCap | 32 | 0 | 0.0% |
| saas | pivoted | no | 32 | 0 | 0.0% |
| saas | pivoted | yes | 168 | 110 | 65.5% |
| moonshot | archetype | ai_agi | 89 | 69 | 77.5% |
| moonshot | archetype | ai_scale_fusion | 62 | 20 | 32.3% |
| moonshot | archetype | quantum_hardware | 49 | 8 | 16.3% |
| moonshot | path | marketCap | 185 | 97 | 52.4% |
| moonshot | path | moonshot | 15 | 0 | 0.0% |
| moonshot | pivoted | no | 15 | 0 | 0.0% |
| moonshot | pivoted | yes | 185 | 97 | 52.4% |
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
| probe-poach | archetype | hardware_mass | 101 | 1 | 1.0% |
| probe-poach | archetype | hardware_premium | 99 | 5 | 5.1% |
| probe-poach | path | dominance | 193 | 5 | 2.6% |
| probe-poach | path | marketCap | 7 | 1 | 14.3% |
| probe-poach | pivoted | no | 193 | 5 | 2.6% |
| probe-poach | pivoted | yes | 7 | 1 | 14.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.52 | 0.00 | 0.52 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 46% (0.24/yr), recession_hits 38% (0.19/yr), mentor_offer 8% (0.04/yr), hiring_fair 4% (0.02/yr), rival_acquisition_offer 4% (0.02/yr) |
| naive | 3.14 | 0.57 | 2.57 | 2.36 | 13% / 32% | 0.08 | 0.20 | star_poached 8% (0.20/yr), bad_review 7% (0.18/yr), platform_policy_change 6% (0.16/yr), viral_hit 6% (0.16/yr), hiring_fair 6% (0.15/yr) |
| hardware | 5.71 | 2.92 | 2.79 | 2.76 | 9% / 18% | 0.09 | 0.26 | star_poached 9% (0.26/yr), bad_review 6% (0.17/yr), viral_hit 6% (0.16/yr), critical_bug 5% (0.15/yr), hiring_fair 5% (0.14/yr) |
| platform | 5.97 | 2.75 | 3.22 | 3.23 | 8% / 13% | 0.09 | 0.24 | star_poached 8% (0.24/yr), critical_bug 5% (0.17/yr), outage_minor 5% (0.17/yr), bad_review 5% (0.16/yr), viral_hit 4% (0.14/yr) |
| saas | 5.90 | 2.92 | 2.98 | 2.96 | 8% / 24% | 0.02 | 0.22 | star_poached 7% (0.22/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.86 | 2.77 | 3.09 | 3.07 | 8% / 19% | 0.02 | 0.22 | star_poached 7% (0.22/yr), outage_minor 7% (0.21/yr), critical_bug 5% (0.16/yr), bad_review 5% (0.16/yr), viral_hit 5% (0.14/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.47 | 15% / 28% | 0.12 | 0.00 | critical_bug 13% (0.19/yr), bad_review 13% (0.19/yr), viral_hit 12% (0.17/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.46 | 0.00 | 1.46 | 1.47 | 19% / 27% | 0.00 | 0.01 | bad_review 14% (0.20/yr), trade_show 12% (0.18/yr), critical_bug 12% (0.17/yr), viral_hit 12% (0.17/yr), era2_dawn 9% (0.13/yr) |
| probe-spam | 1.31 | 0.00 | 1.31 | 1.32 | — | 0.01 | 0.01 | bad_review 18% (0.24/yr), critical_bug 17% (0.22/yr), trade_show 12% (0.15/yr), viral_hit 11% (0.15/yr), supplier_shortage 10% (0.14/yr) |
| probe-money | 2.55 | 0.38 | 2.17 | 2.11 | 13% / 25% | 0.08 | 0.18 | bad_review 8% (0.18/yr), star_poached 8% (0.18/yr), viral_hit 8% (0.17/yr), trade_show 7% (0.16/yr), critical_bug 7% (0.15/yr) |
| probe-poach | 4.19 | 1.66 | 2.53 | 1.97 | 15% / 21% | 0.09 | 0.32 | star_poached 13% (0.32/yr), bad_review 7% (0.17/yr), critical_bug 6% (0.16/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr) |
| all bots | 4.60 | 2.00 | 2.60 | 2.32 | 10% / 32% | 0.07 | 0.18 | star_poached 7% (0.18/yr), bad_review 7% (0.17/yr), critical_bug 6% (0.17/yr), viral_hit 6% (0.15/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,741 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 81% | 260 (1982) · 42% | 730 (1991) · 2% | 1252 (2001) · 2% | 2087 (2018) · 2% | 2608 (2027) · 2% | 64 | $1,026,578 | $6,081,980 | -$57,457 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 138 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1794 (2012) · 100% | 2608 (2027) · 47% | 400 | $184,682,770,859 | $4,308,246,635,892 | $849,976,902,433 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1794 (2012) · 100% | 2608 (2027) · 50% | 400 | $281,337,080,388 | $5,985,739,359,163 | $949,904,668,198 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 207 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 84% | 1252 (2001) · 84% | 2009 (2016) · 84% | 2608 (2027) · 84% | 400 | $1,881,906,988,544 | $80,783,703,356,365 | $23,534,943,054,654 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 93% | 1933 (2015) · 93% | 2545 (2026) · 93% | 400 | $1,661,282,390,053 | $33,604,698,922,571 | $14,123,503,825,806 |
| probe-garage | — | 4 (1978) · 100% | 790 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1414 (2005) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,432,867,959 | $1,136,464,721 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 256 (1982) · 28% | 260 (1982) · 81% | 730 (1991) · 5% | — | — | — | 4 | $155,509 | $1,102,180 | -$2,346 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 8% | — | — | — | — | 2 | $7,687 | $259,272 | -$596 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 159 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 33% | 1253 (2002) · 1% | — | — | 41 | $3,305,404 | $27,139,153 | -$79,620 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 47% | 260 (1982) · 39% | 730 (1991) · 6% | 1252 (2001) · 6% | 1773 (2011) · 6% | 2608 (2027) · 4% | 10 | $479,768 | $3,071,109 | -$10,388 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5010 | 0 | — |
| naive | 67091 | 0 | — |
| hardware | 5325022 | 0 | — |
| platform | 4741243 | 0 | — |
| saas | 6682590 | 0 | — |
| moonshot | 5458184 | 0 | — |
| probe-garage | 82586 | 0 | — |
| probe-notree | 20643 | 0 | — |
| probe-spam | 20711 | 0 | — |
| probe-money | 97415 | 0 | — |
| probe-poach | 167691 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3352845 ticks in 848.8 s on 4 worker(s) → 385.8 ms of wall time per game, 3950 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 27.2 | 22.9 | 69.8 | 1130.8 |
| naive | 338.1 | 154.6 | 736.0 | 1068.2 |
| hardware | 3471.4 | 2749.6 | 5359.6 | 1268.2 |
| platform | 3809.1 | 3271.0 | 6077.8 | 1395.6 |
| saas | 3892.3 | 4480.7 | 5226.5 | 1323.7 |
| moonshot | 3118.2 | 3200.3 | 4232.6 | 1022.0 |
| probe-garage | 1495.7 | 1474.6 | 1700.5 | 428.0 |
| probe-notree | 117.4 | 102.2 | 253.0 | 365.8 |
| probe-spam | 67.4 | 60.0 | 124.5 | 397.6 |
| probe-money | 326.9 | 268.3 | 579.5 | 511.8 |
| probe-poach | 263.0 | 69.6 | 2008.9 | 770.3 |

