# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 98e1414 (working tree has uncommitted changes) · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `9413dead6ffbe482` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 36%, hardware 46%, saas 47%, moonshot 50% | **PASS** | 4 in band; tightest group: 4 bot(s), spread 13.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 50%; lead over #4 strategy: 13.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3160 (n=359 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 22 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 170 (1981) | — | — | bankruptcy 195, fired 3, timeout 2 |
| hardware | strategy | 200 | 45.5% (38.7%–52.4%) | 91 / 109 | 3495 (2044) | 2501 (2025) | legacy 91 | timeout 109 |
| platform | strategy | 200 | 36.0% (29.7%–42.9%) | 72 / 128 | 3495 (2044) | 3306 (2041) | legacy 70, dominance 2 | timeout 128 |
| saas | strategy | 200 | 47.0% (40.2%–53.9%) | 94 / 106 | 3417 (2043) | 3385 (2042) | marketCap 93, legacy 1 | timeout 67, bankruptcy 39 |
| moonshot | strategy | 200 | 49.5% (42.6%–56.4%) | 99 / 101 | 3214 (2039) | 3076 (2036) | moonshot 65, dominance 29, legacy 4, marketCap 1 | timeout 86, bankruptcy 14, fired 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 286 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 484 (1987) | — | — | bankruptcy 190, fired 10 |
| probe-poach | probe | 200 | 1.5% (0.5%–4.3%) | 3 / 197 | 181 (1981) | 2752 (2030) | legacy 3 | bankruptcy 193, timeout 4 |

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
| dominance | 31 | 3004 (2035) | moonshot 29, platform 2 |
| legacy | 169 | 2842 (2032) | hardware 91, platform 70, moonshot 4, probe-poach 3, saas 1 |
| marketCap | 94 | 3385 (2042) | saas 93, moonshot 1 |
| moonshot | 65 | 3157 (2038) | moonshot 65 |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — |
| naive | 195 (98%) | 3 (2%) | — | 2 (1%) |
| hardware | — | — | — | 109 (100%) |
| platform | — | — | — | 128 (100%) |
| saas | 39 (37%) | — | — | 67 (63%) |
| moonshot | 14 (14%) | 1 (1%) | — | 86 (85%) |
| probe-garage | — | — | — | 200 (100%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 190 (95%) | 10 (5%) | — | — |
| probe-poach | 193 (98%) | — | — | 4 (2%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 68% (71%) | 19% (17%) | 39% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 32% (30%) | 81% (83%) | 61% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (63%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 49% (55%) | 81% (83%) | 3% (7%) | 40% (42%) | — (51%) | — (0%) | — (1%) | — (43%) | 33% (37%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (49%) | 51% (45%) | 19% (17%) | 97% (93%) | 60% (58%) | — (49%) | — (0%) | — (1%) | — (56%) | 67% (34%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 14% (14%) | 55% (52%) | 76% (82%) | — (6%) | — (0%) | — (0%) | — (9%) | 0% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (47%) | 74% (70%) | 36% (21%) | 41% (36%) | 24% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 100% (44%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 15% (21%) | 50% (65%) | 3% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 0% (12%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (1%) | 13% (42%) | 0% (0%) | 23% (20%) | 43% (41%) | — (3%) | — (0%) | — (0%) | — (25%) | 33% (14%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 87% (58%) | 100% (100%) | 77% (61%) | 57% (53%) | — (2%) | — (0%) | — (0%) | — (37%) | 67% (12%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (39%) | 45% (42%) | 68% (66%) | 6% (9%) | 41% (34%) | — (0%) | — (0%) | — (0%) | — (11%) | 33% (10%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 55% (58%) | 32% (34%) | 94% (72%) | 59% (60%) | — (0%) | — (0%) | — (0%) | — (20%) | 67% (17%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 74% (76%) | 100% (100%) | 12% (15%) | 37% (37%) | — (30%) | — (0%) | — (0%) | — (27%) | 100% (18%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (39%) | 26% (25%) | 0% (0%) | 88% (67%) | 63% (58%) | — (13%) | — (0%) | — (0%) | — (9%) | 0% (9%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 45% (55%) | 0% (0%) | 69% (47%) | 45% (44%) | — (2%) | — (0%) | — (0%) | — (42%) | 33% (18%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 55% (45%) | 15% (17%) | 16% (14%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (37%) | 67% (7%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (39%) | 0% (0%) | 85% (83%) | 15% (20%) | 55% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 18% (13%) | 13% (8%) | 89% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (39%) | 100% (100%) | 82% (88%) | 87% (74%) | 11% (18%) | — (0%) | — (0%) | — (0%) | — (16%) | 100% (35%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 45% (51%) | 0% (0%) | 64% (57%) | 25% (27%) | — (0%) | — (0%) | — (0%) | — (12%) | 33% (16%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (41%) | 55% (50%) | 100% (100%) | 36% (27%) | 75% (71%) | — (0%) | — (0%) | — (0%) | — (14%) | 67% (17%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (2%) | 0% (0%) | 100% (100%) | 0% (0%) | 64% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 25% (28%) | 0% (0%) | 100% (81%) | 36% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (1%) | 49% (52%) | 0% (0%) | 18% (17%) | 85% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 51% (48%) | 56% (57%) | 24% (28%) | 15% (11%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (2%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (1%) | 45% (47%) | 15% (10%) | 7% (9%) | 89% (84%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 42% (43%) | 85% (91%) | 93% (72%) | 11% (9%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (2%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 29% (50%) | 11% (12%) | 35% (31%) | 23% (23%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (1%) | 71% (50%) | 89% (89%) | 15% (11%) | 51% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (1%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 18% (12%) | 83% (64%) | 46% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 81% (88%) | 17% (17%) | 54% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 56% (55%) | 82% (84%) | 16% (10%) | 42% (37%) | — (1%) | — (0%) | — (0%) | — (14%) | 67% (3%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (7%) | 44% (46%) | 18% (17%) | 84% (71%) | 58% (56%) | — (0%) | — (0%) | — (0%) | — (12%) | 33% (2%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 67% (69%) | 47% (42%) | 12% (13%) | 57% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (3%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (2%) | 33% (32%) | 53% (58%) | 88% (68%) | 43% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (1%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (2%) | 77% (81%) | 10% (10%) | 46% (37%) | 45% (40%) | — (1%) | — (0%) | — (0%) | — (11%) | 67% (3%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 23% (20%) | 90% (90%) | 54% (44%) | 55% (54%) | — (0%) | — (0%) | — (0%) | — (3%) | 33% (1%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 41% (53%) | 51% (53%) | 0% (0%) | 40% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (1%) | 59% (47%) | 0% (0%) | 60% (48%) | 60% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (2%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (1%) | 0% (1%) | 22% (23%) | 81% (68%) | 54% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 75% (74%) | 16% (11%) | 40% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 36% (47%) | 44% (34%) | 24% (18%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 47% (48%) | 15% (11%) | 63% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 68% | 0.97 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 81% | 0.97 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 93% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 76% | 0.93 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 74% | 1.06 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 50% | 0.78 |
| Vertical Integration (`hw_vertical_integration`) | moonshot (0.50) | 41% | 43% | 1.06 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 68% | 1.03 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 72% | 94% | 1.30 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 67% | 88% | 1.33 |
| Premium (`ds_premium`) | saas (0.60) | 47% | 69% | 1.47 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 55% | 1.22 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 85% | 1.02 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 89% | 1.14 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 57% | 64% | 1.12 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 81% | 100% | 1.24 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 83% | 85% | 1.03 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 56% | 0.97 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 84% | 89% | 1.06 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 85% | 0.94 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 29% | 0.57 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.00 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 64% | 83% | 1.31 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 88% | 81% | 0.92 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 82% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 71% | 84% | 1.18 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 67% | 0.98 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 68% | 88% | 1.31 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 77% | 0.96 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 90% | 1.00 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 41% | 0.77 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 48% | 60% | 1.25 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 68% | 81% | 1.19 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 74% | 75% | 1.02 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 34% | 44% | 1.28 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 51% | 63% | 1.23 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/91 | 0/72 | 0/94 | 0/99 | — | — | — | — | 0/3 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/91 | 0/72 | 0/94 | 0/99 | — | — | — | — | 0/3 |
| Research everything | purchasedCount > 121 | naive | — | — | 52/91 **WARN** | 72/72 **WARN** | 94/94 **WARN** | 99/99 **WARN** | — | — | — | — | 3/3 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/91 | 0/72 | 0/94 | 0/99 | — | — | — | — | 0/3 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/91 | 0/72 | 0/94 | 0/99 | — | — | — | — | 0/3 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/91 | 0/72 | 90/94 **WARN** | 0/99 | — | — | — | — | 0/3 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 3 | 1.5% | OK |

- WARN hardware: 57% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 96% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 45.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 49.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 36.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 47.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 50 | 55.6% |
| hardware | archetype | hardware_premium | 110 | 41 | 37.3% |
| hardware | path | dominance | 72 | 72 | 100.0% |
| hardware | path | marketCap | 128 | 19 | 14.8% |
| hardware | pivoted | no | 72 | 72 | 100.0% |
| hardware | pivoted | yes | 128 | 19 | 14.8% |
| platform | archetype | platform_ads | 200 | 72 | 36.0% |
| platform | path | legacy | 1 | 1 | 100.0% |
| platform | path | marketCap | 199 | 71 | 35.7% |
| platform | pivoted | no | 1 | 1 | 100.0% |
| platform | pivoted | yes | 199 | 71 | 35.7% |
| saas | archetype | enterprise_saas | 200 | 94 | 47.0% |
| saas | path | legacy | 161 | 94 | 58.4% |
| saas | path | marketCap | 39 | 0 | 0.0% |
| saas | pivoted | no | 39 | 0 | 0.0% |
| saas | pivoted | yes | 161 | 94 | 58.4% |
| moonshot | archetype | ai_agi | 89 | 65 | 73.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 22 | 35.5% |
| moonshot | archetype | quantum_hardware | 49 | 12 | 24.5% |
| moonshot | path | marketCap | 185 | 99 | 53.5% |
| moonshot | path | moonshot | 15 | 0 | 0.0% |
| moonshot | pivoted | no | 15 | 0 | 0.0% |
| moonshot | pivoted | yes | 185 | 99 | 53.5% |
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
| probe-poach | path | dominance | 194 | 1 | 0.5% |
| probe-poach | path | marketCap | 6 | 2 | 33.3% |
| probe-poach | pivoted | no | 194 | 1 | 0.5% |
| probe-poach | pivoted | yes | 6 | 2 | 33.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.52 | 0.00 | 0.52 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 46% (0.24/yr), recession_hits 38% (0.19/yr), mentor_offer 8% (0.04/yr), hiring_fair 4% (0.02/yr), rival_acquisition_offer 4% (0.02/yr) |
| naive | 2.96 | 0.45 | 2.51 | 2.38 | 14% / 25% | 0.08 | 0.21 | star_poached 8% (0.21/yr), bad_review 7% (0.18/yr), viral_hit 6% (0.16/yr), platform_policy_change 6% (0.16/yr), offsite_request 6% (0.15/yr) |
| hardware | 5.86 | 3.04 | 2.82 | 2.82 | 9% / 15% | 0.10 | 0.26 | star_poached 9% (0.26/yr), bad_review 6% (0.17/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr) |
| platform | 6.29 | 2.99 | 3.30 | 3.30 | 8% / 12% | 0.04 | 0.25 | star_poached 7% (0.25/yr), outage_minor 6% (0.19/yr), critical_bug 5% (0.17/yr), bad_review 5% (0.15/yr), security_breach 4% (0.14/yr) |
| saas | 5.90 | 2.90 | 3.00 | 2.99 | 8% / 29% | 0.02 | 0.22 | star_poached 8% (0.22/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr) |
| moonshot | 5.90 | 2.77 | 3.13 | 3.12 | 8% / 19% | 0.02 | 0.22 | star_poached 7% (0.22/yr), outage_minor 7% (0.22/yr), critical_bug 5% (0.16/yr), bad_review 5% (0.16/yr), viral_hit 5% (0.15/yr) |
| probe-garage | 1.46 | 0.00 | 1.46 | 1.46 | 16% / 22% | 0.12 | 0.00 | bad_review 13% (0.20/yr), critical_bug 13% (0.19/yr), viral_hit 12% (0.17/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.44 | 0.00 | 1.44 | 1.45 | 22% / 27% | 0.00 | 0.02 | bad_review 14% (0.21/yr), trade_show 12% (0.18/yr), critical_bug 11% (0.16/yr), viral_hit 11% (0.15/yr), era2_dawn 9% (0.13/yr) |
| probe-spam | 1.30 | 0.00 | 1.30 | 1.28 | 22% / 22% | 0.01 | 0.01 | bad_review 17% (0.23/yr), critical_bug 17% (0.22/yr), trade_show 12% (0.16/yr), viral_hit 11% (0.14/yr), supplier_shortage 10% (0.14/yr) |
| probe-money | 2.33 | 0.21 | 2.12 | 2.09 | 14% / 29% | 0.10 | 0.15 | bad_review 9% (0.19/yr), viral_hit 8% (0.18/yr), trade_show 8% (0.17/yr), critical_bug 8% (0.17/yr), hiring_fair 7% (0.15/yr) |
| probe-poach | 3.74 | 1.30 | 2.44 | 2.03 | 14% / 15% | 0.11 | 0.30 | star_poached 12% (0.30/yr), bad_review 6% (0.16/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 6% (0.14/yr) |
| all bots | 4.75 | 2.10 | 2.65 | 2.29 | 9% / 29% | 0.06 | 0.18 | star_poached 7% (0.18/yr), bad_review 6% (0.17/yr), critical_bug 6% (0.16/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,741 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 81% | 260 (1982) · 41% | 730 (1991) · 2% | 1252 (2001) · 2% | 2025 (2016) · 1% | 2608 (2027) · 1% | 64 | $1,102,564 | $6,121,960 | -$56,992 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 138 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1797 (2012) · 100% | 2608 (2027) · 64% | 400 | $288,134,390,690 | $9,763,915,609,978 | $3,459,687,910,023 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1802 (2012) · 100% | 2608 (2027) · 100% | 400 | $807,850,515,010 | $17,293,776,170,052 | $7,238,374,393,079 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 204 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 81% | 1252 (2001) · 81% | 1997 (2016) · 81% | 2608 (2027) · 81% | 400 | $1,841,210,055,257 | $79,807,554,749,349 | $23,095,775,520,900 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 94% | 1933 (2015) · 93% | 2543 (2026) · 93% | 400 | $1,603,568,435,484 | $32,400,248,681,540 | $14,006,053,742,072 |
| probe-garage | — | 4 (1978) · 100% | 787 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1415 (2005) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,413,693,201 | $1,121,359,081 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 256 (1982) · 28% | 260 (1982) · 84% | 730 (1991) · 5% | — | — | — | 4 | $154,357 | $1,102,097 | -$2,419 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 8% | 730 (1991) · 1% | — | — | — | 2 | $7,687 | $259,272 | -$601 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 159 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 18% | — | — | — | 39 | $3,141,289 | $25,090,444 | -$78,677 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 137 (1980) · 49% | 260 (1982) · 41% | 730 (1991) · 4% | 1252 (2001) · 4% | 1773 (2011) · 4% | 2608 (2027) · 3% | 11 | $549,889 | $3,108,916 | -$12,764 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5010 | 0 | — |
| naive | 63869 | 0 | — |
| hardware | 6617988 | 0 | — |
| platform | 7230517 | 0 | — |
| saas | 6441718 | 0 | — |
| moonshot | 5303627 | 0 | — |
| probe-garage | 81899 | 0 | — |
| probe-notree | 20493 | 0 | — |
| probe-spam | 20954 | 0 | — |
| probe-money | 73672 | 0 | — |
| probe-poach | 127130 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3510091 ticks in 941.8 s on 4 worker(s) → 428.1 ms of wall time per game, 3727 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 26.6 | 20.6 | 67.3 | 1107.7 |
| naive | 309.3 | 165.2 | 688.7 | 1023.7 |
| hardware | 4058.3 | 4354.7 | 5378.1 | 1318.4 |
| platform | 5089.9 | 5068.0 | 6234.6 | 1500.2 |
| saas | 3931.1 | 4668.2 | 5655.0 | 1383.3 |
| moonshot | 3320.4 | 3444.9 | 4490.4 | 1081.5 |
| probe-garage | 1449.0 | 1431.3 | 1815.5 | 414.6 |
| probe-notree | 114.9 | 102.9 | 239.0 | 354.9 |
| probe-spam | 62.2 | 56.2 | 110.4 | 363.2 |
| probe-money | 260.4 | 229.2 | 501.1 | 464.5 |
| probe-poach | 186.8 | 70.3 | 183.2 | 642.6 |

