# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1`
Commit: c30109f (working tree has uncommitted changes) · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `aa32c489c105514e` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 58%, hardware 65%, saas 70%, moonshot 72% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 72%; lead over #4 strategy: 13.5 pp | **FAIL** | over 60%: hardware, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 7% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3008 (n=540 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 24 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 361 (1984) | — | — | bankruptcy 189, timeout 10, fired 1 |
| hardware | strategy | 200 | 64.5% (57.7%–70.8%) | 129 / 71 | 2905 (2033) | 2520 (2026) | legacy 129 | timeout 71 |
| platform | strategy | 200 | 58.0% (51.1%–64.6%) | 116 / 84 | 3065 (2036) | 2854 (2032) | legacy 114, dominance 2 | timeout 84 |
| saas | strategy | 200 | 69.5% (62.8%–75.5%) | 139 / 61 | 3378 (2042) | 3363 (2042) | marketCap 139 | timeout 40, bankruptcy 21 |
| moonshot | strategy | 200 | 71.5% (64.9%–77.3%) | 143 / 57 | 3171 (2038) | 3109 (2037) | moonshot 67, dominance 49, legacy 26, marketCap 1 | timeout 45, bankruptcy 12 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 269 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 170 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 740 (1992) | — | — | bankruptcy 195, fired 5 |
| probe-poach | probe | 200 | 6.5% (3.8%–10.8%) | 13 / 187 | 286 (1983) | 2920 (2033) | legacy 13 | bankruptcy 178, timeout 9 |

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
| dominance | 51 | 2902 (2033) | moonshot 49, platform 2 |
| legacy | 282 | 2814 (2031) | hardware 129, platform 114, moonshot 26, probe-poach 13 |
| marketCap | 140 | 3364 (2042) | saas 139, moonshot 1 |
| moonshot | 67 | 3179 (2038) | moonshot 67 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 129 | 6 | 98 (76%) | 3 | 92 (71%) | 26% | 88 (68%) |
| moonshot | 26 | 2 | 15 (58%) | 2 | 15 (58%) | 58% | 15 (58%) |
| platform | 114 | 6.5 | 114 (100%) | 1 | 54 (47%) | 74% | 94 (82%) |
| probe-poach | 13 | 5 | 9 (69%) | 4 | 9 (69%) | 21% | 9 (69%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 59 | 62.1% | legacy 59 | 2475 (2025) |
| hardware | Platform Ecosystem × Open Platform | 51 | 35 | 68.6% | legacy 35 | 2465 (2025) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 24 | 54.5% | legacy 24 | 2485 (2025) |
| hardware | Vertical Integration | 105 | 70 | 66.7% | legacy 70 | 2770 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 31 | 63.3% | legacy 31 | 2471 (2025) |
| hardware | Vertical Integration × Walled Garden | 56 | 39 | 69.6% | legacy 39 | 2780 (2031) |
| platform | Platform Ecosystem | 200 | 116 | 58.0% | legacy 114, dominance 2 | 2854 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 102 | 57.6% | legacy 100, dominance 2 | 2854 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 14 | 60.9% | legacy 14 | 2867 (2032) |
| saas | Platform Ecosystem | 139 | 108 | 77.7% | marketCap 108 | 3364 (2042) |
| saas | Platform Ecosystem × Open Platform | 15 | 13 | 86.7% | marketCap 13 | 3287 (2040) |
| saas | Platform Ecosystem × Walled Garden | 57 | 43 | 75.4% | marketCap 43 | 3374 (2042) |
| saas | Platform Ecosystem × none | 67 | 52 | 77.6% | marketCap 52 | 3339 (2041) |
| saas | Vertical Integration | 40 | 31 | 77.5% | marketCap 31 | 3351 (2042) |
| saas | Vertical Integration × Open Platform | 11 | 9 | 81.8% | marketCap 9 | 3417 (2043) |
| saas | Vertical Integration × Walled Garden | 14 | 9 | 64.3% | marketCap 9 | 3351 (2042) |
| saas | Vertical Integration × none | 15 | 13 | 86.7% | marketCap 13 | 3313 (2041) |
| saas | none | 21 | 0 | 0.0% | — | — |
| saas | none × none | 21 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 108 | 77 | 71.3% | moonshot 41, dominance 27, legacy 8, marketCap 1 | 3153 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 46 | 35 | 76.1% | moonshot 18, dominance 13, legacy 4 | 3155 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 29 | 18 | 62.1% | moonshot 10, dominance 6, legacy 2 | 3170 (2038) |
| moonshot | Platform Ecosystem × none | 33 | 24 | 72.7% | moonshot 13, dominance 8, legacy 2, marketCap 1 | 3058 (2036) |
| moonshot | Vertical Integration | 81 | 66 | 81.5% | moonshot 26, dominance 22, legacy 18 | 3083 (2037) |
| moonshot | Vertical Integration × Open Platform | 39 | 31 | 79.5% | moonshot 14, legacy 11, dominance 6 | 3067 (2036) |
| moonshot | Vertical Integration × Walled Garden | 15 | 13 | 86.7% | dominance 8, moonshot 5 | 3079 (2037) |
| moonshot | Vertical Integration × none | 27 | 22 | 81.5% | dominance 8, legacy 7, moonshot 7 | 3110 (2037) |
| moonshot | none | 11 | 0 | 0.0% | — | — |
| moonshot | none × none | 11 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — | 121 (60.5%, 33 (1978)) |
| naive | 189 (95%) | 1 (1%) | — | 10 (5%) | 189 (94.5%, 352 (1984)) |
| hardware | — | — | — | 71 (100%) | — |
| platform | — | — | — | 84 (100%) | — |
| saas | 21 (34%) | — | — | 40 (66%) | 21 (10.5%, 451 (1986)) |
| moonshot | 12 (21%) | — | — | 45 (79%) | 12 (6.0%, 526 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 269 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 170 (1981)) |
| probe-money | 195 (98%) | 5 (3%) | — | — | 158 (79.0%, 631 (1990)) |
| probe-poach | 178 (95%) | — | — | 9 (5%) | 178 (89.0%, 278 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 74% (71%) | 16% (17%) | 33% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 26% (30%) | 84% (83%) | 67% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (84%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 53% (55%) | 84% (83%) | 4% (7%) | 39% (42%) | — (52%) | — (0%) | — (8%) | — (44%) | 77% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (73%) | 47% (45%) | 16% (17%) | 96% (94%) | 61% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 23% (46%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 10% (10%) | 15% (14%) | 52% (53%) | 80% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 8% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (72%) | 71% (70%) | 24% (21%) | 41% (36%) | 20% (18%) | — (71%) | — (0%) | — (3%) | — (74%) | 62% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 19% (21%) | 61% (65%) | 7% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 31% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (14%) | 54% (53%) | 0% (0%) | 22% (20%) | 46% (41%) | — (44%) | — (0%) | — (0%) | — (49%) | 77% (26%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 46% (48%) | 100% (100%) | 78% (70%) | 54% (54%) | — (40%) | — (0%) | — (0%) | — (39%) | 23% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (64%) | 45% (42%) | 68% (66%) | 9% (10%) | 38% (38%) | — (16%) | — (0%) | — (0%) | — (30%) | 38% (23%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 55% (58%) | 32% (34%) | 91% (80%) | 62% (59%) | — (16%) | — (0%) | — (0%) | — (44%) | 62% (33%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 77% (76%) | 100% (100%) | 14% (19%) | 31% (36%) | — (51%) | — (0%) | — (0%) | — (62%) | 69% (40%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (64%) | 23% (25%) | 0% (0%) | 86% (74%) | 69% (62%) | — (21%) | — (0%) | — (0%) | — (18%) | 31% (13%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 65% (55%) | 48% (45%) | — (45%) | — (0%) | — (0%) | — (49%) | 54% (25%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 15% (17%) | 16% (14%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (47%) | 46% (29%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (64%) | 0% (0%) | 85% (83%) | 19% (23%) | 52% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 19% (13%) | 10% (9%) | 83% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (63%) | 100% (100%) | 81% (88%) | 90% (85%) | 17% (19%) | — (0%) | — (0%) | — (0%) | — (53%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 51% (51%) | 0% (0%) | 65% (65%) | 23% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 15% (28%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (65%) | 49% (50%) | 100% (100%) | 35% (31%) | 77% (73%) | — (0%) | — (0%) | — (0%) | — (32%) | 85% (32%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (6%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 36% (35%) | 0% (0%) | 100% (90%) | 38% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 69% (8%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (5%) | 57% (52%) | 0% (0%) | 19% (19%) | 87% (83%) | — (18%) | — (0%) | — (0%) | — (3%) | 62% (6%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 43% (48%) | 60% (57%) | 29% (31%) | 13% (11%) | — (21%) | — (0%) | — (0%) | — (5%) | 38% (5%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (5%) | 45% (48%) | 9% (10%) | 10% (8%) | 89% (84%) | — (0%) | — (0%) | — (0%) | — (0%) | 92% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (1%) | 44% (45%) | 91% (91%) | 90% (82%) | 11% (10%) | — (0%) | — (0%) | — (0%) | — (1%) | 8% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 49% (50%) | 12% (12%) | 37% (36%) | 22% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 46% (6%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (5%) | 51% (50%) | 88% (89%) | 16% (13%) | 46% (43%) | — (0%) | — (0%) | — (0%) | — (1%) | 54% (6%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (11%) | 77% (71%) | 54% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 89% (88%) | 23% (19%) | 46% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 58% (55%) | 83% (84%) | 12% (12%) | 46% (39%) | — (18%) | — (0%) | — (0%) | — (42%) | 54% (8%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (18%) | 42% (46%) | 17% (17%) | 88% (78%) | 54% (56%) | — (21%) | — (0%) | — (0%) | — (30%) | 46% (6%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 67% (69%) | 41% (42%) | 14% (13%) | 54% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (10%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (6%) | 33% (32%) | 59% (58%) | 86% (77%) | 46% (45%) | — (0%) | — (0%) | — (0%) | — (1%) | 0% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (6%) | 81% (81%) | 9% (10%) | 47% (42%) | 42% (40%) | — (31%) | — (0%) | — (0%) | — (33%) | 69% (8%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 19% (20%) | 91% (90%) | 53% (48%) | 58% (55%) | — (6%) | — (0%) | — (0%) | — (8%) | 31% (3%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 55% (53%) | 0% (0%) | 40% (36%) | — (0%) | — (0%) | — (0%) | — (1%) | 69% (7%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (6%) | 49% (47%) | 0% (0%) | 60% (53%) | 60% (58%) | — (0%) | — (0%) | — (0%) | — (0%) | 31% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (1%) | 4% (5%) | 16% (19%) | 84% (76%) | 54% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 8% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 3% (4%) | 56% (65%) | 15% (13%) | 45% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 8% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 14% (27%) | 71% (63%) | 17% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 11% (30%) | 23% (20%) | 58% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 74% | 1.05 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.01 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 96% | 1.03 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 80% | 0.97 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.02 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 61% | 0.95 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 54% | 1.03 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 68% | 1.03 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 80% | 91% | 1.14 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 74% | 86% | 1.16 |
| Premium (`ds_premium`) | saas (0.60) | 55% | 65% | 1.18 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.05 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 85% | 1.03 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 83% | 1.02 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 65% | 65% | 1.02 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 90% | 100% | 1.12 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 83% | 87% | 1.04 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 60% | 1.06 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 84% | 89% | 1.06 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 91% | 1.00 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 49% | 0.98 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 88% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 71% | 77% | 1.08 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 88% | 89% | 1.01 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 83% | 0.99 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 78% | 88% | 1.13 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 67% | 0.98 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 77% | 86% | 1.11 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 81% | 1.00 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 91% | 1.02 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.97 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 53% | 60% | 1.14 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 76% | 84% | 1.11 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 65% | 56% | 0.87 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 63% | 71% | 1.13 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 54% | 58% | 1.08 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/129 | 0/116 | 0/139 | 0/143 | — | — | — | — | 0/13 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/129 | 0/116 | 0/139 | 0/143 | — | — | — | — | 0/13 |
| Research everything | purchasedCount > 121 | naive | — | — | 118/129 **WARN** | 116/116 **WARN** | 139/139 **WARN** | 143/143 **WARN** | — | — | — | — | 13/13 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/129 | 0/116 | 0/139 | 0/143 | — | — | — | — | 0/13 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/129 | 0/116 | 0/139 | 0/143 | — | — | — | — | 0/13 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/129 | 0/116 | 134/139 **WARN** | 0/143 | — | — | — | — | 0/13 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 13 | 6.5% | **WARN** (Hard decides) |

- WARN hardware: 91% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 96% of wins flagged "Pumping / churn"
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
| hardware | archetype | hardware_mass | 90 | 61 | 67.8% |
| hardware | archetype | hardware_premium | 110 | 68 | 61.8% |
| hardware | path | dominance | 76 | 76 | 100.0% |
| hardware | path | marketCap | 124 | 53 | 42.7% |
| hardware | pivoted | no | 76 | 76 | 100.0% |
| hardware | pivoted | yes | 124 | 53 | 42.7% |
| platform | archetype | platform_ads | 200 | 116 | 58.0% |
| platform | path | legacy | 39 | 39 | 100.0% |
| platform | path | marketCap | 161 | 77 | 47.8% |
| platform | pivoted | no | 39 | 39 | 100.0% |
| platform | pivoted | yes | 161 | 77 | 47.8% |
| saas | archetype | enterprise_saas | 200 | 139 | 69.5% |
| saas | path | legacy | 179 | 139 | 77.7% |
| saas | path | marketCap | 21 | 0 | 0.0% |
| saas | pivoted | no | 21 | 0 | 0.0% |
| saas | pivoted | yes | 179 | 139 | 77.7% |
| moonshot | archetype | ai_agi | 89 | 70 | 78.7% |
| moonshot | archetype | ai_scale_fusion | 62 | 38 | 61.3% |
| moonshot | archetype | quantum_hardware | 49 | 35 | 71.4% |
| moonshot | path | marketCap | 187 | 142 | 75.9% |
| moonshot | path | moonshot | 13 | 1 | 7.7% |
| moonshot | pivoted | no | 13 | 1 | 7.7% |
| moonshot | pivoted | yes | 187 | 142 | 75.9% |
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
| probe-money | path | dominance | 199 | 0 | 0.0% |
| probe-money | path | marketCap | 1 | 0 | 0.0% |
| probe-money | pivoted | no | 199 | 0 | 0.0% |
| probe-money | pivoted | yes | 1 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 6 | 5.9% |
| probe-poach | archetype | hardware_premium | 99 | 7 | 7.1% |
| probe-poach | path | dominance | 181 | 3 | 1.7% |
| probe-poach | path | marketCap | 19 | 10 | 52.6% |
| probe-poach | pivoted | no | 181 | 3 | 1.7% |
| probe-poach | pivoted | yes | 19 | 10 | 52.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.57 | 0.00 | 0.57 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 46% (0.26/yr), recession_hits 10% (0.06/yr), burnout_wave 7% (0.04/yr), landlord_power_bill 7% (0.04/yr), local_paper_story 7% (0.04/yr) |
| naive | 3.93 | 1.28 | 2.66 | 2.46 | 11% / 24% | 0.07 | 0.17 | star_poached 6% (0.17/yr), offsite_request 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.12/yr) |
| hardware | 5.62 | 2.98 | 2.63 | 2.63 | 9% / 17% | 0.06 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| platform | 5.90 | 2.81 | 3.09 | 3.08 | 7% / 11% | 0.03 | 0.20 | star_poached 6% (0.20/yr), outage_minor 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 4% (0.14/yr), security_breach 4% (0.13/yr) |
| saas | 5.69 | 2.89 | 2.80 | 2.80 | 7% / 24% | 0.01 | 0.18 | star_poached 6% (0.18/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.58 | 2.67 | 2.91 | 2.92 | 8% / 16% | 0.01 | 0.18 | outage_minor 7% (0.20/yr), star_poached 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr) |
| probe-garage | 1.32 | 0.00 | 1.32 | 1.33 | 15% / 21% | 0.07 | 0.00 | viral_hit 13% (0.18/yr), critical_bug 12% (0.16/yr), distribution_deal 9% (0.12/yr), bad_review 8% (0.11/yr), platform_policy_change 6% (0.07/yr) |
| probe-notree | 1.66 | 0.00 | 1.66 | 1.64 | 13% / 24% | 0.00 | 0.02 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), distribution_deal 8% (0.13/yr), era2_dawn 7% (0.12/yr), hiring_fair 7% (0.12/yr) |
| probe-spam | 1.37 | 0.00 | 1.37 | 1.35 | — | 0.01 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), distribution_deal 10% (0.13/yr), supplier_shortage 9% (0.12/yr), trade_show 7% (0.10/yr) |
| probe-money | 2.81 | 0.57 | 2.24 | 2.21 | 12% / 20% | 0.08 | 0.15 | viral_hit 7% (0.16/yr), star_poached 7% (0.15/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 4.67 | 2.14 | 2.53 | 2.32 | 12% / 18% | 0.07 | 0.27 | star_poached 11% (0.27/yr), viral_hit 7% (0.17/yr), hiring_fair 5% (0.12/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.53 | 2.05 | 2.48 | 2.40 | 9% / 24% | 0.04 | 0.15 | viral_hit 6% (0.16/yr), star_poached 6% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 8 (1978) · 79% | 16 (1978) · 52% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,935 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 118 (1980) · 94% | 260 (1982) · 65% | 730 (1991) · 6% | 1252 (2001) · 6% | 1977 (2015) · 6% | 2608 (2027) · 6% | 158 | $6,036,471 | $33,569,780 | -$128,206 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2608 (2027) · 62% | 400 | $296,637,683,420 | $8,559,367,484,482 | $2,847,809,099,014 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1780 (2012) · 100% | 2608 (2027) · 86% | 400 | $766,023,923,079 | $14,924,601,498,940 | $4,881,470,697,743 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 232 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 90% | 1252 (2001) · 90% | 2004 (2016) · 90% | 2608 (2027) · 90% | 400 | $2,104,755,809,737 | $85,413,322,738,998 | $24,475,433,006,157 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 208 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 95% | 1252 (2001) · 94% | 1900 (2014) · 94% | 2530 (2026) · 94% | 400 | $1,645,979,052,122 | $34,846,130,174,004 | $14,802,997,703,340 |
| probe-garage | — | 4 (1978) · 100% | 649 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1556 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,360,073,735 | $1,031,650,070 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 248 (1982) · 28% | 260 (1982) · 67% | 730 (1991) · 3% | — | — | — | 5 | $213,221 | $1,414,985 | -$3,416 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $7,719 | $268,671 | -$584 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 53% | 1280 (2002) · 1% | 1888 (2014) · 1% | 2608 (2027) · 1% | 42 | $4,104,472 | $32,982,160 | -$165,612 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 73% | 260 (1982) · 63% | 730 (1991) · 11% | 1252 (2001) · 11% | 1773 (2011) · 11% | 2608 (2027) · 10% | 45 | $3,657,719 | $21,101,688 | -$98,356 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5583 | 0 | — |
| naive | 118696 | 0 | — |
| hardware | 6241386 | 0 | — |
| platform | 6031157 | 0 | — |
| saas | 6798089 | 0 | — |
| moonshot | 4843184 | 0 | — |
| probe-garage | 75664 | 0 | — |
| probe-notree | 19864 | 0 | — |
| probe-spam | 22580 | 0 | — |
| probe-money | 140366 | 0 | — |
| probe-poach | 336752 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3587036 ticks in 996.6 s on 4 worker(s) → 453.0 ms of wall time per game, 3599 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 31.7 | 24.4 | 74.2 | 1180.6 |
| naive | 631.0 | 350.3 | 4423.5 | 1256.4 |
| hardware | 4300.7 | 4238.9 | 7374.6 | 1460.0 |
| platform | 4228.6 | 4276.2 | 5329.8 | 1359.8 |
| saas | 3924.7 | 4278.3 | 4931.8 | 1275.7 |
| moonshot | 3618.3 | 3775.1 | 5059.2 | 1202.6 |
| probe-garage | 1970.5 | 1969.2 | 2408.8 | 563.8 |
| probe-notree | 125.4 | 120.1 | 188.9 | 450.3 |
| probe-spam | 89.1 | 83.2 | 161.4 | 495.4 |
| probe-money | 462.0 | 406.3 | 784.4 | 606.9 |
| probe-poach | 511.1 | 143.9 | 3707.8 | 927.7 |

