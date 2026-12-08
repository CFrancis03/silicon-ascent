# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 3ec4971 (working tree has uncommitted changes) · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `8a58bf619e5ad37f` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 46%, moonshot 49%, platform 49%, saas 52% | **PASS** | 4 in band; tightest group: 4 bot(s), spread 6.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: saas 52%; lead over #4 strategy: 6.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3052 (n=395 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 22 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 165 (1981) | — | — | bankruptcy 190, fired 8, timeout 2 |
| hardware | strategy | 200 | 45.5% (38.7%–52.4%) | 91 / 109 | 3495 (2044) | 2468 (2025) | legacy 91 | timeout 109 |
| platform | strategy | 200 | 48.5% (41.7%–55.4%) | 97 / 103 | 3495 (2044) | 2858 (2032) | legacy 97 | timeout 103 |
| saas | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3417 (2043) | 3391 (2042) | marketCap 104 | timeout 62, bankruptcy 34 |
| moonshot | strategy | 200 | 48.5% (41.7%–55.4%) | 97 / 103 | 3295 (2041) | 3168 (2038) | moonshot 66, dominance 15, legacy 12, marketCap 4 | timeout 88, bankruptcy 15 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 276 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 497 (1987) | — | — | bankruptcy 195, fired 5 |
| probe-poach | probe | 200 | 3.0% (1.4%–6.4%) | 6 / 194 | 173 (1981) | 2973 (2034) | legacy 6 | bankruptcy 190, timeout 4 |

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
| dominance | 15 | 2980 (2035) | moonshot 15 |
| legacy | 206 | 2614 (2028) | platform 97, hardware 91, moonshot 12, probe-poach 6 |
| marketCap | 108 | 3391 (2042) | saas 104, moonshot 4 |
| moonshot | 66 | 3176 (2038) | moonshot 66 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 91 | 6 | 91 (100%) | 4 | 89 (98%) | 31% | 78 (86%) |
| moonshot | 12 | 2 | 10 (83%) | 2 | 10 (83%) | 54% | 10 (83%) |
| platform | 97 | 6 | 97 (100%) | 1 | 43 (44%) | 77% | 76 (78%) |
| probe-poach | 6 | 9 | 6 (100%) | 4 | 5 (83%) | 27% | 5 (83%) |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout |
| --- | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — |
| naive | 190 (95%) | 8 (4%) | — | 2 (1%) |
| hardware | — | — | — | 109 (100%) |
| platform | — | — | — | 103 (100%) |
| saas | 34 (35%) | — | — | 62 (65%) |
| moonshot | 15 (15%) | — | — | 88 (85%) |
| probe-garage | — | — | — | 200 (100%) |
| probe-notree | 200 (100%) | — | — | — |
| probe-spam | 200 (100%) | — | — | — |
| probe-money | 195 (98%) | 5 (3%) | — | — |
| probe-poach | 190 (98%) | — | — | 4 (2%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 19% (17%) | 39% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 81% (83%) | 61% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (64%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 53% (55%) | 85% (83%) | 3% (7%) | 40% (42%) | — (52%) | — (0%) | — (1%) | — (43%) | 17% (38%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (49%) | 47% (45%) | 15% (17%) | 97% (94%) | 60% (57%) | — (49%) | — (0%) | — (2%) | — (56%) | 83% (31%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 9% (10%) | 16% (14%) | 48% (53%) | 76% (82%) | — (4%) | — (0%) | — (0%) | — (9%) | 0% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (48%) | 73% (70%) | 25% (21%) | 46% (36%) | 24% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 100% (46%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 19% (21%) | 59% (65%) | 6% (11%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 0% (10%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (0%) | 7% (22%) | 0% (0%) | 23% (19%) | 45% (41%) | — (1%) | — (0%) | — (0%) | — (14%) | 17% (7%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (4%) | 93% (78%) | 100% (100%) | 77% (64%) | 55% (52%) | — (2%) | — (0%) | — (0%) | — (49%) | 83% (18%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (40%) | 45% (42%) | 67% (66%) | 8% (8%) | 35% (35%) | — (0%) | — (0%) | — (0%) | — (12%) | 50% (10%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 55% (58%) | 33% (34%) | 92% (75%) | 65% (58%) | — (0%) | — (0%) | — (0%) | — (18%) | 50% (15%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 76% (76%) | 100% (100%) | 8% (18%) | 39% (37%) | — (32%) | — (0%) | — (0%) | — (25%) | 83% (22%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (39%) | 24% (25%) | 0% (0%) | 92% (69%) | 61% (58%) | — (12%) | — (0%) | — (0%) | — (12%) | 17% (5%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 41% (55%) | 0% (0%) | 63% (49%) | 42% (44%) | — (0%) | — (0%) | — (0%) | — (42%) | 67% (12%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 59% (45%) | 21% (17%) | 15% (14%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (39%) | 33% (8%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (40%) | 0% (0%) | 79% (83%) | 21% (22%) | 58% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 12% (8%) | 88% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (39%) | 100% (100%) | 88% (88%) | 88% (76%) | 12% (19%) | — (0%) | — (0%) | — (0%) | — (14%) | 100% (32%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 45% (51%) | 0% (0%) | 69% (59%) | 25% (26%) | — (0%) | — (0%) | — (0%) | — (11%) | 17% (10%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (41%) | 55% (50%) | 100% (100%) | 31% (28%) | 75% (72%) | — (0%) | — (0%) | — (0%) | — (11%) | 83% (17%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (1%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (58%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 30% (30%) | 0% (0%) | 100% (83%) | 38% (35%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 47% (52%) | 0% (0%) | 20% (15%) | 85% (81%) | — (0%) | — (0%) | — (0%) | — (1%) | 50% (3%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 53% (48%) | 59% (57%) | 26% (31%) | 15% (12%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (1%) | 40% (46%) | 8% (10%) | 8% (8%) | 91% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 35% (39%) | 90% (90%) | 92% (76%) | 9% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 29% (50%) | 7% (12%) | 36% (32%) | 22% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 71% (50%) | 93% (89%) | 16% (12%) | 44% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (2%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (11%) | 80% (66%) | 47% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 76% (82%) | 20% (17%) | 53% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 55% (55%) | 81% (84%) | 15% (10%) | 40% (37%) | — (0%) | — (0%) | — (0%) | — (14%) | 50% (2%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (9%) | 45% (46%) | 19% (17%) | 85% (73%) | 60% (56%) | — (0%) | — (0%) | — (0%) | — (13%) | 50% (3%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 69% (69%) | 45% (42%) | 16% (14%) | 52% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (1%) | 31% (32%) | 55% (58%) | 84% (70%) | 48% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (3%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (2%) | 84% (81%) | 11% (10%) | 43% (40%) | 41% (39%) | — (0%) | — (0%) | — (0%) | — (9%) | 100% (5%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 16% (20%) | 89% (90%) | 57% (44%) | 59% (54%) | — (0%) | — (0%) | — (0%) | — (2%) | 0% (0%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 49% (53%) | 46% (53%) | 0% (0%) | 31% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (4%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (1%) | 51% (47%) | 0% (0%) | 60% (51%) | 69% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (3%) | 18% (19%) | 79% (68%) | 60% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 53% (65%) | 16% (12%) | 37% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 11% (32%) | 39% (32%) | 20% (18%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 12% (31%) | 18% (14%) | 61% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 85% | 1.02 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 76% | 0.93 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 73% | 1.04 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 59% | 0.91 |
| Vertical Integration (`hw_vertical_integration`) | moonshot (0.50) | 41% | 45% | 1.12 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 67% | 1.02 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 75% | 92% | 1.23 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 69% | 92% | 1.35 |
| Premium (`ds_premium`) | saas (0.60) | 49% | 63% | 1.30 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 59% | 1.32 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 79% | 0.96 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 88% | 1.12 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 59% | 69% | 1.17 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 83% | 100% | 1.20 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 81% | 85% | 1.04 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.03 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 83% | 91% | 1.10 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 90% | 1.00 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 29% | 0.57 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 93% | 1.05 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 66% | 80% | 1.21 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 82% | 76% | 0.93 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 81% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 73% | 85% | 1.16 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.01 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 70% | 84% | 1.20 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 84% | 1.04 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 89% | 0.99 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 49% | 0.93 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 51% | 60% | 1.18 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 68% | 79% | 1.16 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 65% | 53% | 0.81 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 32% | 39% | 1.23 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 51% | 61% | 1.20 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/91 | 0/97 | 0/104 | 0/97 | — | — | — | — | 0/6 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/91 | 0/97 | 0/104 | 0/97 | — | — | — | — | 0/6 |
| Research everything | purchasedCount > 121 | naive | — | — | 47/91 **WARN** | 94/97 **WARN** | 104/104 **WARN** | 97/97 **WARN** | — | — | — | — | 6/6 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/91 | 0/97 | 0/104 | 0/97 | — | — | — | — | 0/6 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/91 | 0/97 | 0/104 | 0/97 | — | — | — | — | 0/6 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/91 | 0/97 | 101/104 **WARN** | 2/97 | — | — | — | — | 0/6 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 6 | 3.0% | OK |

- WARN hardware: 52% of wins flagged "Research everything"
- WARN platform: 97% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 97% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 45.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 48.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 48.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 52.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 54 | 60.0% |
| hardware | archetype | hardware_premium | 110 | 37 | 33.6% |
| hardware | path | dominance | 75 | 75 | 100.0% |
| hardware | path | marketCap | 125 | 16 | 12.8% |
| hardware | pivoted | no | 75 | 75 | 100.0% |
| hardware | pivoted | yes | 125 | 16 | 12.8% |
| platform | archetype | platform_ads | 200 | 97 | 48.5% |
| platform | path | legacy | 32 | 32 | 100.0% |
| platform | path | marketCap | 168 | 65 | 38.7% |
| platform | pivoted | no | 32 | 32 | 100.0% |
| platform | pivoted | yes | 168 | 65 | 38.7% |
| saas | archetype | enterprise_saas | 200 | 104 | 52.0% |
| saas | path | legacy | 166 | 104 | 62.7% |
| saas | path | marketCap | 34 | 0 | 0.0% |
| saas | pivoted | no | 34 | 0 | 0.0% |
| saas | pivoted | yes | 166 | 104 | 62.7% |
| moonshot | archetype | ai_agi | 89 | 65 | 73.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 16 | 25.8% |
| moonshot | archetype | quantum_hardware | 49 | 16 | 32.7% |
| moonshot | path | marketCap | 184 | 96 | 52.2% |
| moonshot | path | moonshot | 16 | 1 | 6.3% |
| moonshot | pivoted | no | 16 | 1 | 6.3% |
| moonshot | pivoted | yes | 184 | 96 | 52.2% |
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
| probe-poach | archetype | hardware_premium | 99 | 4 | 4.0% |
| probe-poach | path | dominance | 192 | 2 | 1.0% |
| probe-poach | path | marketCap | 8 | 4 | 50.0% |
| probe-poach | pivoted | no | 192 | 2 | 1.0% |
| probe-poach | pivoted | yes | 8 | 4 | 50.0% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.52 | 0.00 | 0.52 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 46% (0.24/yr), recession_hits 38% (0.19/yr), mentor_offer 8% (0.04/yr), hiring_fair 4% (0.02/yr), rival_acquisition_offer 4% (0.02/yr) |
| naive | 2.86 | 0.39 | 2.47 | 2.28 | 14% / 22% | 0.09 | 0.19 | star_poached 8% (0.19/yr), bad_review 7% (0.17/yr), viral_hit 7% (0.16/yr), platform_policy_change 6% (0.15/yr), hiring_fair 6% (0.14/yr) |
| hardware | 5.87 | 3.04 | 2.84 | 2.84 | 9% / 15% | 0.09 | 0.26 | star_poached 9% (0.26/yr), bad_review 6% (0.16/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr) |
| platform | 6.21 | 2.92 | 3.28 | 3.29 | 8% / 13% | 0.04 | 0.25 | star_poached 7% (0.25/yr), outage_minor 6% (0.19/yr), critical_bug 5% (0.17/yr), bad_review 4% (0.15/yr), viral_hit 4% (0.14/yr) |
| saas | 5.93 | 2.92 | 3.01 | 2.99 | 8% / 23% | 0.02 | 0.23 | star_poached 8% (0.23/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.92 | 2.78 | 3.14 | 3.14 | 8% / 20% | 0.01 | 0.22 | outage_minor 7% (0.23/yr), star_poached 7% (0.22/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.16/yr), viral_hit 5% (0.15/yr) |
| probe-garage | 1.46 | 0.00 | 1.46 | 1.45 | 15% / 23% | 0.12 | 0.00 | bad_review 13% (0.20/yr), critical_bug 13% (0.19/yr), viral_hit 12% (0.17/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.49 | 0.00 | 1.49 | 1.50 | 18% / 25% | 0.00 | 0.02 | bad_review 13% (0.20/yr), trade_show 12% (0.19/yr), critical_bug 12% (0.18/yr), viral_hit 11% (0.16/yr), supplier_shortage 9% (0.13/yr) |
| probe-spam | 1.30 | 0.00 | 1.30 | 1.22 | — | 0.00 | 0.01 | critical_bug 17% (0.22/yr), bad_review 16% (0.21/yr), viral_hit 12% (0.16/yr), supplier_shortage 12% (0.15/yr), trade_show 12% (0.15/yr) |
| probe-money | 2.27 | 0.18 | 2.09 | 2.06 | 14% / 24% | 0.09 | 0.16 | bad_review 9% (0.19/yr), viral_hit 8% (0.16/yr), trade_show 8% (0.16/yr), star_poached 7% (0.16/yr), critical_bug 7% (0.15/yr) |
| probe-poach | 4.05 | 1.61 | 2.44 | 1.94 | 13% / 20% | 0.08 | 0.30 | star_poached 12% (0.30/yr), bad_review 7% (0.17/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.14/yr), hiring_fair 6% (0.14/yr) |
| all bots | 4.74 | 2.09 | 2.65 | 2.28 | 9% / 25% | 0.06 | 0.18 | star_poached 7% (0.18/yr), bad_review 6% (0.17/yr), critical_bug 6% (0.16/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,741 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 81% | 260 (1982) · 41% | 730 (1991) · 2% | 1252 (2001) · 1% | 2014 (2016) · 1% | 2608 (2027) · 1% | 63 | $988,250 | $6,208,879 | -$58,580 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 138 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1791 (2012) · 100% | 2608 (2027) · 62% | 400 | $231,677,047,444 | $7,289,587,413,047 | $2,644,951,105,163 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1818 (2012) · 100% | 2608 (2027) · 89% | 400 | $731,536,608,485 | $15,338,996,130,982 | $6,801,466,645,728 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 199 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 83% | 1252 (2001) · 83% | 1978 (2015) · 83% | 2608 (2027) · 83% | 400 | $1,974,558,805,207 | $82,371,914,454,858 | $24,444,519,134,892 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 179 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 93% | 1893 (2014) · 93% | 2501 (2025) · 93% | 400 | $1,597,183,465,225 | $35,523,570,038,234 | $16,185,948,857,417 |
| probe-garage | — | 4 (1978) · 100% | 788 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1465 (2006) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,352,550,615 | $1,091,912,887 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 244 (1982) · 18% | 260 (1982) · 70% | 730 (1991) · 4% | — | — | — | 4 | $154,598 | $1,102,242 | -$1,905 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 7% | — | — | — | — | 2 | $7,736 | $259,264 | -$608 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 157 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 16% | — | — | — | 38 | $2,979,582 | $24,992,533 | -$69,725 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 139 (1980) · 53% | 260 (1982) · 37% | 730 (1991) · 5% | 1252 (2001) · 5% | 1773 (2011) · 5% | 2608 (2027) · 4% | 15 | $911,281 | $6,235,164 | -$16,983 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5007 | 0 | — |
| naive | 64015 | 0 | — |
| hardware | 6571597 | 0 | — |
| platform | 6539478 | 0 | — |
| saas | 6550569 | 0 | — |
| moonshot | 5216694 | 0 | — |
| probe-garage | 83117 | 0 | — |
| probe-notree | 19331 | 0 | — |
| probe-spam | 20601 | 0 | — |
| probe-money | 71009 | 0 | — |
| probe-poach | 159157 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3483435 ticks in 816.6 s on 4 worker(s) → 371.2 ms of wall time per game, 4266 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 21.2 | 16.8 | 57.4 | 881.0 |
| naive | 253.4 | 132.1 | 541.7 | 831.2 |
| hardware | 3446.0 | 3702.2 | 4596.4 | 1128.8 |
| platform | 3991.7 | 4072.3 | 5443.5 | 1252.6 |
| saas | 3434.9 | 3752.8 | 5414.5 | 1179.2 |
| moonshot | 3252.1 | 3322.4 | 4815.1 | 1052.9 |
| probe-garage | 1307.8 | 1258.7 | 1704.4 | 374.2 |
| probe-notree | 87.3 | 77.2 | 172.5 | 288.3 |
| probe-spam | 62.5 | 57.0 | 117.5 | 368.6 |
| probe-money | 220.7 | 189.0 | 442.0 | 399.5 |
| probe-poach | 206.7 | 59.9 | 283.6 | 631.7 |

