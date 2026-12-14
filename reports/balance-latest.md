# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: c30109f · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `9b3203f05558c71e` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 44%, platform 48%, hardware 51%, moonshot 52% | **PASS** | 4 in band; tightest group: 4 bot(s), spread 8.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 52%; lead over #4 strategy: 8.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3021 (n=391 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 23 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 363 (1984) | — | — | bankruptcy 186, fired 12, timeout 2 |
| hardware | strategy | 200 | 50.5% (43.6%–57.4%) | 101 / 99 | 3334 (2041) | 2516 (2026) | legacy 101 | timeout 99 |
| platform | strategy | 200 | 48.0% (41.2%–54.9%) | 96 / 104 | 3495 (2044) | 2875 (2033) | legacy 96 | timeout 104 |
| saas | strategy | 200 | 43.5% (36.8%–50.4%) | 87 / 113 | 3391 (2042) | 3378 (2042) | marketCap 87 | timeout 64, bankruptcy 49 |
| moonshot | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3224 (2039) | 3168 (2038) | moonshot 61, legacy 25, dominance 13, marketCap 5 | timeout 80, bankruptcy 14, fired 2 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 270 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 159 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 510 (1987) | — | — | bankruptcy 194, fired 6 |
| probe-poach | probe | 200 | 1.5% (0.5%–4.3%) | 3 / 197 | 154 (1980) | 2756 (2030) | legacy 3 | bankruptcy 193, timeout 4 |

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
| dominance | 13 | 3142 (2038) | moonshot 13 |
| legacy | 225 | 2811 (2031) | hardware 101, platform 96, moonshot 25, probe-poach 3 |
| marketCap | 92 | 3378 (2042) | saas 87, moonshot 5 |
| moonshot | 61 | 3176 (2038) | moonshot 61 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 101 | 4 | 75 (74%) | 3 | 74 (73%) | 25% | 59 (58%) |
| moonshot | 25 | 2 | 17 (68%) | 2 | 15 (60%) | 54% | 17 (68%) |
| platform | 96 | 6 | 96 (100%) | 2 | 49 (51%) | 72% | 76 (79%) |
| probe-poach | 3 | 0 | 1 (33%) | 0 | 1 (33%) | 0% | 1 (33%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 56 | 58.9% | legacy 56 | 2463 (2025) |
| hardware | Platform Ecosystem × Open Platform | 51 | 35 | 68.6% | legacy 35 | 2445 (2024) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 21 | 47.7% | legacy 21 | 2497 (2025) |
| hardware | Vertical Integration | 105 | 45 | 42.9% | legacy 45 | 2778 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 23 | 46.9% | legacy 23 | 2478 (2025) |
| hardware | Vertical Integration × Walled Garden | 56 | 22 | 39.3% | legacy 22 | 2814 (2031) |
| platform | Platform Ecosystem | 200 | 96 | 48.0% | legacy 96 | 2875 (2033) |
| platform | Platform Ecosystem × Open Platform | 177 | 88 | 49.7% | legacy 88 | 2868 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 8 | 34.8% | legacy 8 | 2937 (2034) |
| saas | Platform Ecosystem | 112 | 68 | 60.7% | marketCap 68 | 3378 (2042) |
| saas | Platform Ecosystem × Open Platform | 14 | 10 | 71.4% | marketCap 10 | 3403 (2043) |
| saas | Platform Ecosystem × Walled Garden | 43 | 26 | 60.5% | marketCap 26 | 3378 (2042) |
| saas | Platform Ecosystem × none | 55 | 32 | 58.2% | marketCap 32 | 3372 (2042) |
| saas | Vertical Integration | 39 | 19 | 48.7% | marketCap 19 | 3378 (2042) |
| saas | Vertical Integration × Open Platform | 8 | 5 | 62.5% | marketCap 5 | 3404 (2043) |
| saas | Vertical Integration × Walled Garden | 15 | 7 | 46.7% | marketCap 7 | 3378 (2042) |
| saas | Vertical Integration × none | 16 | 7 | 43.8% | marketCap 7 | 3365 (2042) |
| saas | none | 49 | 0 | 0.0% | — | — |
| saas | none × none | 49 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 59 | 54.1% | moonshot 43, dominance 7, legacy 7, marketCap 2 | 3177 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 44 | 25 | 56.8% | moonshot 19, dominance 3, legacy 2, marketCap 1 | 3173 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 29 | 14 | 48.3% | moonshot 9, dominance 2, legacy 2, marketCap 1 | 3217 (2039) |
| moonshot | Platform Ecosystem × none | 36 | 20 | 55.6% | moonshot 15, legacy 3, dominance 2 | 3180 (2038) |
| moonshot | Vertical Integration | 79 | 45 | 57.0% | legacy 18, moonshot 18, dominance 6, marketCap 3 | 3068 (2036) |
| moonshot | Vertical Integration × Open Platform | 39 | 25 | 64.1% | legacy 12, moonshot 10, dominance 2, marketCap 1 | 3028 (2036) |
| moonshot | Vertical Integration × Walled Garden | 15 | 5 | 33.3% | marketCap 2, moonshot 2, dominance 1 | 3221 (2039) |
| moonshot | Vertical Integration × none | 25 | 15 | 60.0% | legacy 6, moonshot 6, dominance 3 | 2972 (2034) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — | 121 (60.5%, 29 (1978)) |
| naive | 186 (93%) | 12 (6%) | — | 2 (1%) | 186 (93.0%, 354 (1984)) |
| hardware | — | — | — | 99 (100%) | — |
| platform | — | — | — | 104 (100%) | — |
| saas | 49 (43%) | — | — | 64 (57%) | 49 (24.5%, 438 (1986)) |
| moonshot | 14 (15%) | 2 (2%) | — | 80 (83%) | 13 (6.5%, 494 (1987)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 270 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 159 (1981)) |
| probe-money | 194 (97%) | 6 (3%) | — | — | 179 (89.5%, 495 (1987)) |
| probe-poach | 193 (98%) | — | — | 4 (2%) | 193 (96.5%, 151 (1980)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 71% (71%) | 16% (17%) | 38% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 29% (30%) | 84% (83%) | 63% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (60%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 53% (55%) | 90% (83%) | 6% (7%) | 38% (41%) | — (52%) | — (0%) | — (2%) | — (44%) | 33% (35%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (67%) | 47% (45%) | 10% (17%) | 94% (94%) | 63% (57%) | — (48%) | — (0%) | — (2%) | — (56%) | 67% (35%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 17% (14%) | 59% (51%) | 79% (82%) | — (5%) | — (0%) | — (0%) | — (9%) | 0% (3%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (67%) | 69% (70%) | 18% (21%) | 38% (36%) | 21% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 67% (43%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 19% (21%) | 66% (65%) | 3% (11%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 33% (12%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (2%) | 45% (53%) | 0% (0%) | 22% (20%) | 43% (40%) | — (3%) | — (0%) | — (0%) | — (38%) | 67% (11%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (10%) | 55% (48%) | 100% (100%) | 78% (56%) | 57% (55%) | — (2%) | — (0%) | — (0%) | — (25%) | 33% (13%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (57%) | 48% (42%) | 69% (66%) | 8% (8%) | 39% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 67% (11%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 52% (58%) | 31% (34%) | 92% (68%) | 61% (57%) | — (0%) | — (0%) | — (0%) | — (21%) | 33% (15%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 73% (76%) | 100% (100%) | 14% (16%) | 35% (36%) | — (30%) | — (0%) | — (0%) | — (31%) | 100% (20%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (57%) | 27% (25%) | 0% (0%) | 86% (63%) | 65% (60%) | — (12%) | — (0%) | — (0%) | — (14%) | 0% (7%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 48% (55%) | 0% (0%) | 66% (45%) | 45% (44%) | — (2%) | — (0%) | — (0%) | — (42%) | 67% (16%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 52% (45%) | 18% (17%) | 21% (13%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (35%) | 33% (8%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (59%) | 0% (0%) | 82% (83%) | 14% (19%) | 55% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 13% (13%) | 14% (8%) | 88% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (57%) | 100% (100%) | 88% (88%) | 86% (72%) | 13% (19%) | — (0%) | — (0%) | — (0%) | — (20%) | 100% (32%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 53% (51%) | 0% (0%) | 66% (57%) | 23% (27%) | — (0%) | — (0%) | — (0%) | — (14%) | 33% (14%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (59%) | 47% (50%) | 100% (100%) | 34% (26%) | 77% (72%) | — (0%) | — (0%) | — (0%) | — (18%) | 67% (15%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (2%) | 0% (0%) | 100% (100%) | 0% (0%) | 61% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 36% (34%) | 0% (0%) | 100% (76%) | 39% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 50% (52%) | 0% (0%) | 18% (14%) | 91% (84%) | — (0%) | — (0%) | — (0%) | — (1%) | 67% (2%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 50% (48%) | 55% (57%) | 21% (27%) | 9% (10%) | — (1%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (2%) | 39% (46%) | 10% (10%) | 9% (7%) | 86% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 41% (41%) | 89% (90%) | 91% (69%) | 14% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 43% (50%) | 8% (12%) | 38% (29%) | 18% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 57% (50%) | 92% (89%) | 17% (11%) | 48% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 14% (12%) | 80% (62%) | 50% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 79% (85%) | 20% (14%) | 50% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 57% (55%) | 89% (84%) | 13% (10%) | 40% (38%) | — (1%) | — (0%) | — (0%) | — (21%) | 33% (2%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (15%) | 43% (46%) | 11% (17%) | 87% (66%) | 60% (56%) | — (0%) | — (0%) | — (0%) | — (17%) | 67% (3%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 68% (69%) | 47% (42%) | 17% (13%) | 49% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (2%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (2%) | 32% (32%) | 53% (58%) | 83% (63%) | 51% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (3%) | 77% (81%) | 7% (10%) | 45% (34%) | 43% (38%) | — (1%) | — (0%) | — (0%) | — (18%) | 100% (4%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 23% (20%) | 93% (90%) | 55% (42%) | 57% (56%) | — (0%) | — (0%) | — (0%) | — (6%) | 0% (0%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 48% (53%) | 49% (53%) | 0% (0%) | 39% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (4%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (2%) | 52% (47%) | 0% (0%) | 59% (43%) | 61% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (1%) | 14% (18%) | 83% (63%) | 52% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 57% (67%) | 15% (12%) | 38% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 11% (28%) | 34% (27%) | 20% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 13% (35%) | 18% (12%) | 56% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 71% | 1.00 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 90% | 1.08 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 94% | 1.01 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 69% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 66% | 1.02 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 45% | 0.85 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 69% | 1.04 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 68% | 92% | 1.35 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 63% | 86% | 1.38 |
| Premium (`ds_premium`) | saas (0.60) | 45% | 66% | 1.47 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 52% | 1.17 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 82% | 0.99 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 88% | 1.13 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 57% | 66% | 1.14 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 76% | 100% | 1.32 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 84% | 91% | 1.09 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 55% | 0.97 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 83% | 86% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 89% | 0.98 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 43% | 0.85 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 92% | 1.04 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 62% | 80% | 1.30 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 85% | 79% | 0.93 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 89% | 1.06 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 66% | 87% | 1.32 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 68% | 1.00 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 63% | 83% | 1.31 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 77% | 0.96 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 93% | 1.03 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 48% | 0.90 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 43% | 59% | 1.36 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 63% | 83% | 1.31 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 67% | 57% | 0.86 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 27% | 34% | 1.28 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 53% | 56% | 1.06 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/101 | 0/96 | 0/87 | 0/104 | — | — | — | — | 0/3 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/101 | 0/96 | 0/87 | 0/104 | — | — | — | — | 0/3 |
| Research everything | purchasedCount > 121 | naive | — | — | 64/101 **WARN** | 93/96 **WARN** | 87/87 **WARN** | 104/104 **WARN** | — | — | — | — | 3/3 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/101 | 0/96 | 0/87 | 0/104 | — | — | — | — | 0/3 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/101 | 0/96 | 0/87 | 0/104 | — | — | — | — | 0/3 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/101 | 0/96 | 85/87 **WARN** | 3/104 | — | — | — | — | 0/3 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 3 | 1.5% | OK |

- WARN hardware: 63% of wins flagged "Research everything"
- WARN platform: 97% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 98% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 64.5% | 50.5% | OK | — |
| moonshot | 71.5% | 52.0% | OK | — |
| platform | 58.0% | 48.0% | OK | — |
| saas | 69.5% | 43.5% | OK | — |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 53 | 58.9% |
| hardware | archetype | hardware_premium | 110 | 48 | 43.6% |
| hardware | path | dominance | 62 | 62 | 100.0% |
| hardware | path | marketCap | 138 | 39 | 28.3% |
| hardware | pivoted | no | 62 | 62 | 100.0% |
| hardware | pivoted | yes | 138 | 39 | 28.3% |
| platform | archetype | platform_ads | 200 | 96 | 48.0% |
| platform | path | legacy | 32 | 32 | 100.0% |
| platform | path | marketCap | 168 | 64 | 38.1% |
| platform | pivoted | no | 32 | 32 | 100.0% |
| platform | pivoted | yes | 168 | 64 | 38.1% |
| saas | archetype | enterprise_saas | 200 | 87 | 43.5% |
| saas | path | legacy | 151 | 87 | 57.6% |
| saas | path | marketCap | 49 | 0 | 0.0% |
| saas | pivoted | no | 49 | 0 | 0.0% |
| saas | pivoted | yes | 151 | 87 | 57.6% |
| moonshot | archetype | ai_agi | 89 | 61 | 68.5% |
| moonshot | archetype | ai_scale_fusion | 62 | 20 | 32.3% |
| moonshot | archetype | quantum_hardware | 49 | 23 | 46.9% |
| moonshot | path | marketCap | 185 | 104 | 56.2% |
| moonshot | path | moonshot | 15 | 0 | 0.0% |
| moonshot | pivoted | no | 15 | 0 | 0.0% |
| moonshot | pivoted | yes | 185 | 104 | 56.2% |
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
| probe-poach | path | dominance | 194 | 1 | 0.5% |
| probe-poach | path | marketCap | 6 | 2 | 33.3% |
| probe-poach | pivoted | no | 194 | 1 | 0.5% |
| probe-poach | pivoted | yes | 6 | 2 | 33.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.65 | 0.00 | 0.65 | 0.80 | — | 0.00 | 0.00 | angel_cold_call 45% (0.29/yr), recession_hits 33% (0.22/yr), bank_manager_visit 5% (0.03/yr), rival_acquisition_offer 5% (0.03/yr), engineer_outside_offer 3% (0.02/yr) |
| naive | 3.31 | 0.53 | 2.79 | 2.71 | 12% / 18% | 0.09 | 0.19 | star_poached 7% (0.19/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.15/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.13/yr) |
| hardware | 5.88 | 3.03 | 2.85 | 2.86 | 10% / 15% | 0.09 | 0.27 | star_poached 9% (0.27/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.24 | 2.93 | 3.31 | 3.32 | 8% / 12% | 0.04 | 0.25 | star_poached 7% (0.25/yr), outage_minor 6% (0.19/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 5.84 | 2.86 | 2.97 | 2.96 | 8% / 24% | 0.02 | 0.22 | star_poached 7% (0.22/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.92 | 2.77 | 3.14 | 3.14 | 8% / 19% | 0.01 | 0.22 | outage_minor 7% (0.23/yr), star_poached 7% (0.22/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.14/yr), outage_major 4% (0.14/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.41 | 15% / 23% | 0.12 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 13% (0.18/yr), bad_review 9% (0.12/yr), distribution_deal 9% (0.12/yr), patent_suit 8% (0.12/yr) |
| probe-notree | 1.73 | 0.00 | 1.73 | 1.71 | 16% / 20% | 0.00 | 0.01 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), supplier_shortage 8% (0.13/yr), era2_dawn 7% (0.11/yr), distribution_deal 6% (0.11/yr) |
| probe-spam | 1.51 | 0.00 | 1.51 | 1.49 | — | 0.00 | 0.01 | critical_bug 15% (0.23/yr), viral_hit 10% (0.14/yr), supplier_shortage 9% (0.14/yr), bad_review 9% (0.14/yr), distribution_deal 8% (0.11/yr) |
| probe-money | 2.69 | 0.33 | 2.36 | 2.31 | 12% / 25% | 0.11 | 0.16 | viral_hit 7% (0.17/yr), star_poached 7% (0.16/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.15/yr), supplier_shortage 6% (0.13/yr) |
| probe-poach | 3.95 | 1.33 | 2.62 | 2.31 | 15% / 29% | 0.09 | 0.30 | star_poached 12% (0.30/yr), critical_bug 6% (0.15/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.13/yr), bad_review 5% (0.12/yr) |
| all bots | 4.72 | 2.06 | 2.66 | 2.53 | 10% / 29% | 0.06 | 0.18 | star_poached 7% (0.18/yr), viral_hit 6% (0.15/yr), critical_bug 6% (0.15/yr), bad_review 4% (0.10/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,796 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 95% | 260 (1982) · 60% | 730 (1991) · 3% | 1252 (2001) · 2% | 2023 (2016) · 2% | 2608 (2027) · 2% | 161 | $5,735,928 | $31,757,201 | -$77,741 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 134 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1797 (2012) · 100% | 2608 (2027) · 69% | 400 | $258,528,943,432 | $8,208,760,484,618 | $2,767,159,606,498 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1822 (2012) · 100% | 2608 (2027) · 87% | 400 | $734,351,125,811 | $15,013,109,810,808 | $6,366,052,604,488 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 206 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 76% | 1252 (2001) · 76% | 1978 (2015) · 76% | 2608 (2027) · 76% | 400 | $1,891,211,017,384 | $81,864,104,450,899 | $24,172,108,738,278 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 185 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 94% | 1895 (2014) · 93% | 2500 (2025) · 93% | 400 | $1,563,296,083,474 | $34,367,377,428,161 | $15,455,874,790,210 |
| probe-garage | — | 4 (1978) · 100% | 783 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1462 (2006) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,335,134,355 | $1,038,583,902 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 242 (1982) · 24% | 260 (1982) · 68% | 730 (1991) · 2% | — | — | — | 4 | $182,690 | $1,180,885 | -$2,102 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 7% | — | — | — | — | 2 | $7,960 | $259,311 | -$595 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 156 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 28% | 1252 (2001) · 1% | — | — | 39 | $3,009,381 | $24,554,723 | -$75,334 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 48% | 260 (1982) · 36% | 730 (1991) · 4% | 1252 (2001) · 4% | 1773 (2011) · 4% | 2608 (2027) · 3% | 12 | $611,222 | $3,436,875 | -$12,937 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5021 | 0 | — |
| naive | 85923 | 0 | — |
| hardware | 6531429 | 0 | — |
| platform | 6455903 | 0 | — |
| saas | 5939655 | 0 | — |
| moonshot | 5196199 | 0 | — |
| probe-garage | 82660 | 0 | — |
| probe-notree | 19682 | 0 | — |
| probe-spam | 20423 | 0 | — |
| probe-money | 86841 | 0 | — |
| probe-poach | 125250 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3455853 ticks in 1039.9 s on 4 worker(s) → 472.7 ms of wall time per game, 3323 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 28.2 | 22.0 | 66.0 | 1169.0 |
| naive | 406.4 | 301.6 | 943.4 | 1030.7 |
| hardware | 6734.7 | 6473.7 | 10256.1 | 2202.7 |
| platform | 4359.9 | 4577.4 | 5360.1 | 1364.6 |
| saas | 3415.8 | 4285.2 | 5024.3 | 1267.9 |
| moonshot | 3711.4 | 3818.8 | 5168.1 | 1207.1 |
| probe-garage | 1453.9 | 1448.3 | 1641.4 | 416.0 |
| probe-notree | 96.2 | 89.2 | 158.4 | 331.7 |
| probe-spam | 64.2 | 60.6 | 112.6 | 383.9 |
| probe-money | 286.0 | 235.8 | 527.2 | 471.8 |
| probe-poach | 188.2 | 56.2 | 170.9 | 668.5 |

