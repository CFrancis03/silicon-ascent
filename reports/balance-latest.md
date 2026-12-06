# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 4179cd0 (working tree has uncommitted changes) · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `45ed146f9cb315bd` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 44%, platform 46%, saas 52%, moonshot 53% | **PASS** | 4 in band; tightest group: 4 bot(s), spread 9.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 53%; lead over #4 strategy: 9.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2981 (n=390 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 22 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 169 (1981) | — | — | bankruptcy 191, fired 6, timeout 3 |
| hardware | strategy | 200 | 43.5% (36.8%–50.4%) | 87 / 113 | 3495 (2044) | 2236 (2020) | legacy 87 | timeout 113 |
| platform | strategy | 200 | 45.5% (38.7%–52.4%) | 91 / 109 | 3495 (2044) | 2424 (2024) | legacy 90, dominance 1 | timeout 109 |
| saas | strategy | 200 | 51.5% (44.6%–58.3%) | 103 / 97 | 3364 (2042) | 3339 (2041) | marketCap 103 | timeout 58, bankruptcy 39 |
| moonshot | strategy | 200 | 53.0% (46.1%–59.8%) | 106 / 94 | 3208 (2039) | 3134 (2038) | moonshot 66, dominance 34, marketCap 5, legacy 1 | timeout 80, bankruptcy 14 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 286 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 503 (1987) | — | — | bankruptcy 194, fired 6 |
| probe-poach | probe | 200 | 1.5% (0.5%–4.3%) | 3 / 197 | 181 (1981) | 3078 (2036) | legacy 3 | bankruptcy 192, timeout 5 |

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
| dominance | 35 | 2909 (2033) | moonshot 34, platform 1 |
| legacy | 181 | 2333 (2022) | platform 90, hardware 87, probe-poach 3, moonshot 1 |
| marketCap | 108 | 3350 (2042) | saas 103, moonshot 5 |
| moonshot | 66 | 3164 (2038) | moonshot 66 |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — |
| naive | 191 (96%) | 6 (3%) | — | 3 (2%) |
| hardware | — | — | — | 113 (100%) |
| platform | — | — | — | 109 (100%) |
| saas | 39 (40%) | — | — | 58 (60%) |
| moonshot | 14 (15%) | — | — | 80 (85%) |
| probe-garage | — | — | — | 200 (100%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 194 (97%) | 6 (3%) | — | — |
| probe-poach | 192 (97%) | — | — | 5 (3%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 70% (71%) | 20% (17%) | 36% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 30% (30%) | 80% (83%) | 64% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (63%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 51% (55%) | 87% (83%) | 5% (7%) | 36% (42%) | — (51%) | — (0%) | — (1%) | — (43%) | 33% (37%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (49%) | 49% (45%) | 13% (17%) | 95% (93%) | 64% (57%) | — (49%) | — (0%) | — (1%) | — (56%) | 67% (34%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 18% (14%) | 55% (52%) | 77% (82%) | — (6%) | — (0%) | — (0%) | — (9%) | 0% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (47%) | 74% (70%) | 18% (21%) | 42% (36%) | 23% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 100% (44%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 15% (21%) | 65% (65%) | 3% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 0% (12%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (1%) | 34% (63%) | 0% (0%) | 25% (20%) | 41% (42%) | — (2%) | — (0%) | — (0%) | — (43%) | 33% (18%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 66% (38%) | 100% (100%) | 75% (61%) | 59% (54%) | — (2%) | — (0%) | — (0%) | — (22%) | 67% (10%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (38%) | 46% (42%) | 66% (66%) | 6% (9%) | 33% (34%) | — (0%) | — (0%) | — (0%) | — (14%) | 33% (9%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 54% (58%) | 34% (34%) | 94% (72%) | 67% (61%) | — (0%) | — (0%) | — (0%) | — (22%) | 67% (18%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 70% (76%) | 100% (100%) | 14% (16%) | 33% (37%) | — (29%) | — (0%) | — (0%) | — (33%) | 100% (19%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (38%) | 30% (25%) | 0% (0%) | 86% (66%) | 67% (59%) | — (13%) | — (0%) | — (0%) | — (13%) | 0% (10%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 52% (55%) | 0% (0%) | 66% (48%) | 47% (45%) | — (1%) | — (0%) | — (0%) | — (44%) | 67% (18%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 48% (45%) | 23% (17%) | 21% (14%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (39%) | 33% (8%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (38%) | 0% (0%) | 77% (83%) | 13% (19%) | 53% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 18% (13%) | 13% (7%) | 86% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (38%) | 100% (100%) | 82% (88%) | 87% (75%) | 14% (18%) | — (0%) | — (0%) | — (0%) | — (20%) | 100% (36%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 49% (51%) | 0% (0%) | 70% (56%) | 24% (27%) | — (0%) | — (0%) | — (0%) | — (12%) | 0% (16%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (41%) | 51% (49%) | 100% (100%) | 30% (28%) | 76% (73%) | — (0%) | — (0%) | — (0%) | — (16%) | 100% (17%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (3%) | 0% (0%) | 100% (100%) | 0% (0%) | 57% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 17% (28%) | 0% (0%) | 100% (81%) | 43% (38%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (1%) | 46% (52%) | 0% (0%) | 21% (17%) | 87% (83%) | — (0%) | — (0%) | — (0%) | — (2%) | 33% (2%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 54% (48%) | 63% (57%) | 24% (28%) | 13% (11%) | — (0%) | — (0%) | — (0%) | — (1%) | 67% (2%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (3%) | 51% (47%) | 12% (10%) | 11% (8%) | 87% (84%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (3%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 30% (40%) | 79% (87%) | 89% (73%) | 13% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 28% (50%) | 12% (12%) | 37% (28%) | 20% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 72% (50%) | 88% (89%) | 16% (12%) | 42% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (1%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 8% (11%) | 82% (65%) | 51% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 78% (83%) | 18% (16%) | 49% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 51% (55%) | 84% (84%) | 14% (10%) | 42% (37%) | — (0%) | — (0%) | — (0%) | — (20%) | 67% (3%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (8%) | 49% (46%) | 16% (17%) | 86% (71%) | 58% (57%) | — (0%) | — (0%) | — (0%) | — (16%) | 33% (2%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 72% (69%) | 37% (42%) | 14% (13%) | 54% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (4%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (3%) | 28% (32%) | 63% (58%) | 86% (68%) | 46% (44%) | — (0%) | — (0%) | — (0%) | — (1%) | 0% (1%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (3%) | 80% (81%) | 7% (10%) | 50% (38%) | 42% (39%) | — (0%) | — (0%) | — (0%) | — (18%) | 100% (4%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 20% (20%) | 93% (90%) | 50% (43%) | 58% (55%) | — (0%) | — (0%) | — (0%) | — (3%) | 0% (1%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 48% (53%) | 59% (53%) | 0% (0%) | 42% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (2%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (3%) | 51% (47%) | 0% (0%) | 59% (47%) | 58% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (3%) | 3% (14%) | 83% (69%) | 55% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 18% (50%) | 11% (9%) | 41% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 5% (26%) | 42% (35%) | 23% (18%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 5% (34%) | 14% (12%) | 62% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 70% | 1.00 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 87% | 1.05 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 93% | 95% | 1.02 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 77% | 0.94 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 74% | 1.06 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 65% | 1.01 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.60) | 63% | 34% | 0.55 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 66% | 1.00 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 72% | 94% | 1.31 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 66% | 86% | 1.32 |
| Premium (`ds_premium`) | saas (0.60) | 48% | 66% | 1.38 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 48% | 1.07 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 77% | 0.93 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 86% | 1.07 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 56% | 70% | 1.24 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 81% | 100% | 1.24 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 83% | 87% | 1.05 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 63% | 1.10 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 84% | 87% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 87% | 79% | 0.91 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 28% | 0.55 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 88% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 65% | 82% | 1.26 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 83% | 78% | 0.94 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 84% | 1.00 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 71% | 86% | 1.22 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 72% | 1.06 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 68% | 86% | 1.27 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 1.00 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 93% | 1.04 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 48% | 0.92 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 47% | 59% | 1.27 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 69% | 83% | 1.22 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 50% | 18% | 0.36 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 35% | 42% | 1.21 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 50% | 62% | 1.25 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/87 | 0/91 | 0/103 | 0/106 | — | — | — | — | 0/3 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/87 | 0/91 | 0/103 | 0/106 | — | — | — | — | 0/3 |
| Research everything | purchasedCount > 121 | naive | — | — | 31/87 **WARN** | 57/91 **WARN** | 103/103 **WARN** | 106/106 **WARN** | — | — | — | — | 3/3 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/87 | 0/91 | 0/103 | 0/106 | — | — | — | — | 0/3 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/87 | 0/91 | 0/103 | 0/106 | — | — | — | — | 0/3 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/87 | 0/91 | 101/103 **WARN** | 1/106 | — | — | — | — | 0/3 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 3 | 1.5% | OK |

- WARN hardware: 36% of wins flagged "Research everything"
- WARN platform: 63% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 98% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 43.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 53.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 45.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 51.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 42 | 46.7% |
| hardware | archetype | hardware_premium | 110 | 45 | 40.9% |
| hardware | path | dominance | 78 | 78 | 100.0% |
| hardware | path | marketCap | 122 | 9 | 7.4% |
| hardware | pivoted | no | 78 | 78 | 100.0% |
| hardware | pivoted | yes | 122 | 9 | 7.4% |
| platform | archetype | platform_ads | 200 | 91 | 45.5% |
| platform | path | legacy | 72 | 72 | 100.0% |
| platform | path | marketCap | 128 | 19 | 14.8% |
| platform | pivoted | no | 72 | 72 | 100.0% |
| platform | pivoted | yes | 128 | 19 | 14.8% |
| saas | archetype | enterprise_saas | 200 | 103 | 51.5% |
| saas | path | legacy | 161 | 103 | 64.0% |
| saas | path | marketCap | 39 | 0 | 0.0% |
| saas | pivoted | no | 39 | 0 | 0.0% |
| saas | pivoted | yes | 161 | 103 | 64.0% |
| moonshot | archetype | ai_agi | 89 | 72 | 80.9% |
| moonshot | archetype | ai_scale_fusion | 62 | 20 | 32.3% |
| moonshot | archetype | quantum_hardware | 49 | 14 | 28.6% |
| moonshot | path | marketCap | 186 | 106 | 57.0% |
| moonshot | path | moonshot | 14 | 0 | 0.0% |
| moonshot | pivoted | no | 14 | 0 | 0.0% |
| moonshot | pivoted | yes | 186 | 106 | 57.0% |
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
| probe-poach | archetype | hardware_premium | 99 | 2 | 2.0% |
| probe-poach | path | dominance | 193 | 1 | 0.5% |
| probe-poach | path | marketCap | 7 | 2 | 28.6% |
| probe-poach | pivoted | no | 193 | 1 | 0.5% |
| probe-poach | pivoted | yes | 7 | 2 | 28.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.52 | 0.00 | 0.52 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 46% (0.24/yr), recession_hits 38% (0.19/yr), mentor_offer 8% (0.04/yr), hiring_fair 4% (0.02/yr), rival_acquisition_offer 4% (0.02/yr) |
| naive | 3.39 | 0.79 | 2.61 | 2.31 | 14% / 19% | 0.08 | 0.19 | star_poached 7% (0.19/yr), bad_review 7% (0.18/yr), viral_hit 6% (0.16/yr), offsite_request 6% (0.15/yr), hiring_fair 6% (0.15/yr) |
| hardware | 5.84 | 3.01 | 2.84 | 2.83 | 9% / 16% | 0.09 | 0.26 | star_poached 9% (0.26/yr), bad_review 6% (0.17/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr) |
| platform | 6.17 | 2.88 | 3.30 | 3.29 | 8% / 14% | 0.08 | 0.24 | star_poached 7% (0.24/yr), outage_minor 6% (0.19/yr), critical_bug 5% (0.17/yr), bad_review 5% (0.16/yr), viral_hit 4% (0.15/yr) |
| saas | 5.89 | 2.90 | 2.99 | 2.96 | 8% / 24% | 0.02 | 0.22 | star_poached 7% (0.22/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.90 | 2.77 | 3.13 | 3.11 | 8% / 20% | 0.02 | 0.22 | outage_minor 7% (0.23/yr), star_poached 7% (0.22/yr), critical_bug 5% (0.16/yr), bad_review 5% (0.15/yr), viral_hit 4% (0.14/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.46 | 16% / 23% | 0.12 | 0.00 | bad_review 13% (0.20/yr), critical_bug 13% (0.19/yr), viral_hit 12% (0.18/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.47 | 0.00 | 1.47 | 1.47 | 21% / 27% | 0.00 | 0.01 | bad_review 14% (0.21/yr), trade_show 12% (0.18/yr), critical_bug 11% (0.16/yr), viral_hit 11% (0.16/yr), era2_dawn 9% (0.14/yr) |
| probe-spam | 1.31 | 0.00 | 1.31 | 1.34 | — | 0.01 | 0.01 | bad_review 18% (0.24/yr), critical_bug 17% (0.23/yr), trade_show 12% (0.16/yr), viral_hit 11% (0.15/yr), supplier_shortage 10% (0.14/yr) |
| probe-money | 2.51 | 0.35 | 2.15 | 2.14 | 13% / 25% | 0.09 | 0.17 | bad_review 8% (0.18/yr), critical_bug 8% (0.17/yr), star_poached 8% (0.17/yr), viral_hit 8% (0.16/yr), trade_show 7% (0.16/yr) |
| probe-poach | 3.89 | 1.44 | 2.46 | 2.01 | 14% / 15% | 0.11 | 0.30 | star_poached 12% (0.30/yr), bad_review 7% (0.17/yr), critical_bug 6% (0.16/yr), hiring_fair 6% (0.14/yr), viral_hit 6% (0.14/yr) |
| all bots | 4.70 | 2.06 | 2.64 | 2.29 | 10% / 27% | 0.07 | 0.18 | star_poached 7% (0.18/yr), bad_review 6% (0.17/yr), critical_bug 6% (0.16/yr), viral_hit 6% (0.15/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,741 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 81% | 260 (1982) · 41% | 730 (1991) · 3% | 1252 (2001) · 3% | 2087 (2018) · 3% | 2608 (2027) · 3% | 64 | $1,018,172 | $6,081,980 | -$55,665 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 138 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1801 (2012) · 100% | 2608 (2027) · 60% | 400 | $280,497,028,092 | $8,902,598,833,631 | $3,287,672,190,974 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1794 (2012) · 100% | 2608 (2027) · 65% | 400 | $677,161,690,262 | $13,873,547,256,659 | $5,722,787,083,591 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 206 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 81% | 1252 (2001) · 81% | 2002 (2016) · 81% | 2608 (2027) · 81% | 400 | $1,707,765,340,386 | $71,776,985,388,579 | $21,290,181,926,879 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 95% | 1252 (2001) · 94% | 1931 (2015) · 93% | 2541 (2026) · 93% | 400 | $1,556,978,228,758 | $30,361,655,387,121 | $13,784,417,739,717 |
| probe-garage | — | 4 (1978) · 100% | 787 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1415 (2005) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,447,978,350 | $1,157,960,139 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 256 (1982) · 29% | 260 (1982) · 83% | 730 (1991) · 4% | — | — | — | 4 | $155,509 | $1,102,092 | -$2,080 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 8% | — | — | — | — | 2 | $7,687 | $259,272 | -$599 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 159 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 28% | 1252 (2001) · 1% | — | — | 39 | $3,168,350 | $25,808,662 | -$77,871 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 137 (1980) · 49% | 260 (1982) · 42% | 730 (1991) · 4% | 1252 (2001) · 4% | 1773 (2011) · 4% | 2608 (2027) · 4% | 11 | $549,891 | $3,108,800 | -$12,603 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5010 | 0 | — |
| naive | 74320 | 0 | — |
| hardware | 6289671 | 0 | — |
| platform | 5948871 | 0 | — |
| saas | 6259683 | 0 | — |
| moonshot | 5438257 | 0 | — |
| probe-garage | 82506 | 0 | — |
| probe-notree | 20432 | 0 | — |
| probe-spam | 20842 | 0 | — |
| probe-money | 93476 | 0 | — |
| probe-poach | 142543 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3441376 ticks in 884.0 s on 4 worker(s) → 401.8 ms of wall time per game, 3893 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 29.3 | 21.8 | 76.1 | 1220.7 |
| naive | 357.4 | 163.8 | 728.4 | 1070.7 |
| hardware | 4097.7 | 4557.4 | 5591.1 | 1371.8 |
| platform | 4294.8 | 4766.9 | 5748.1 | 1401.4 |
| saas | 3591.4 | 4286.8 | 5097.2 | 1276.5 |
| moonshot | 3154.0 | 3364.5 | 4185.4 | 1024.2 |
| probe-garage | 1419.7 | 1406.2 | 1657.1 | 406.2 |
| probe-notree | 108.3 | 99.2 | 199.4 | 340.4 |
| probe-spam | 60.9 | 55.3 | 110.5 | 357.3 |
| probe-money | 301.2 | 238.6 | 571.5 | 492.8 |
| probe-poach | 219.0 | 73.5 | 180.7 | 707.1 |

