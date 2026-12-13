# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1`
Commit: c30109f (working tree has uncommitted changes) · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `737fb779e2e883a1` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 23%, hardware 28%, platform 37%, moonshot 41% | **FAIL (marginal)** | 3 in band; tightest group: 3 bot(s), spread 12.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 41%; lead over #4 strategy: 17.5 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 5% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2920 (n=267 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 119, sold 81 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 359 (1984) | — | — | bankruptcy 175, fired 25 |
| hardware | strategy | 200 | 28.5% (22.7%–35.1%) | 57 / 143 | 3495 (2044) | 2489 (2025) | legacy 57 | timeout 143 |
| platform | strategy | 200 | 36.5% (30.1%–43.4%) | 73 / 127 | 3495 (2044) | 2820 (2032) | legacy 73 | timeout 125, bankruptcy 2 |
| saas | strategy | 200 | 23.0% (17.7%–29.3%) | 46 / 154 | 3495 (2044) | 3396 (2043) | marketCap 45, legacy 1 | timeout 140, bankruptcy 14 |
| moonshot | strategy | 200 | 40.5% (33.9%–47.4%) | 81 / 119 | 3262 (2040) | 3164 (2038) | moonshot 52, legacy 25, dominance 3, marketCap 1 | timeout 91, bankruptcy 26, fired 2 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 271 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 738 (1992) | — | — | bankruptcy 186, fired 14 |
| probe-poach | probe | 200 | 5.0% (2.7%–9.0%) | 10 / 190 | 292 (1983) | 2914 (2033) | legacy 10 | bankruptcy 174, timeout 16 |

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
| dominance | 3 | 3371 (2042) | moonshot 3 |
| legacy | 166 | 2583 (2027) | platform 73, hardware 57, moonshot 25, probe-poach 10, saas 1 |
| marketCap | 46 | 3396 (2043) | saas 45, moonshot 1 |
| moonshot | 52 | 3184 (2039) | moonshot 52 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 57 | 6 | 47 (82%) | 4 | 44 (77%) | 26% | 44 (77%) |
| moonshot | 25 | 3 | 25 (100%) | 3 | 25 (100%) | 51% | 23 (92%) |
| platform | 73 | 7 | 73 (100%) | 1 | 36 (49%) | 74% | 56 (77%) |
| probe-poach | 10 | 9 | 7 (70%) | 2.5 | 6 (60%) | 23% | 7 (70%) |
| saas | 1 | 7 | 1 (100%) | 6 | 1 (100%) | 21% | 1 (100%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 33 | 34.7% | legacy 33 | 2449 (2024) |
| hardware | Platform Ecosystem × Open Platform | 51 | 22 | 43.1% | legacy 22 | 2451 (2024) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 11 | 25.0% | legacy 11 | 2449 (2024) |
| hardware | Vertical Integration | 105 | 24 | 22.9% | legacy 24 | 2633 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 15 | 30.6% | legacy 15 | 2506 (2026) |
| hardware | Vertical Integration × Walled Garden | 56 | 9 | 16.1% | legacy 9 | 2825 (2032) |
| platform | Platform Ecosystem | 200 | 73 | 36.5% | legacy 73 | 2820 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 66 | 37.3% | legacy 66 | 2828 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 7 | 30.4% | legacy 7 | 2425 (2024) |
| saas | Platform Ecosystem | 145 | 40 | 27.6% | marketCap 39, legacy 1 | 3404 (2043) |
| saas | Platform Ecosystem × Open Platform | 16 | 6 | 37.5% | marketCap 6 | 3383 (2042) |
| saas | Platform Ecosystem × Walled Garden | 54 | 16 | 29.6% | marketCap 15, legacy 1 | 3398 (2043) |
| saas | Platform Ecosystem × none | 75 | 18 | 24.0% | marketCap 18 | 3430 (2043) |
| saas | Vertical Integration | 41 | 6 | 14.6% | marketCap 6 | 3316 (2041) |
| saas | Vertical Integration × Open Platform | 10 | 1 | 10.0% | marketCap 1 | 3370 (2042) |
| saas | Vertical Integration × Walled Garden | 12 | 3 | 25.0% | marketCap 3 | 3222 (2039) |
| saas | Vertical Integration × none | 19 | 2 | 10.5% | marketCap 2 | 3326 (2041) |
| saas | none | 14 | 0 | 0.0% | — | — |
| saas | none × none | 14 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 106 | 37 | 34.9% | moonshot 31, legacy 4, dominance 2 | 3177 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 35 | 19 | 54.3% | moonshot 14, legacy 3, dominance 2 | 3164 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 28 | 7 | 25.0% | moonshot 7 | 3185 (2039) |
| moonshot | Platform Ecosystem × none | 43 | 11 | 25.6% | moonshot 10, legacy 1 | 3184 (2039) |
| moonshot | Vertical Integration | 82 | 44 | 53.7% | legacy 21, moonshot 21, dominance 1, marketCap 1 | 2847 (2032) |
| moonshot | Vertical Integration × Open Platform | 36 | 23 | 63.9% | legacy 13, moonshot 10 | 2773 (2031) |
| moonshot | Vertical Integration × Walled Garden | 14 | 4 | 28.6% | moonshot 4 | 3161 (2038) |
| moonshot | Vertical Integration × none | 32 | 17 | 53.1% | legacy 8, moonshot 7, dominance 1, marketCap 1 | 2765 (2030) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 119 (60%) | — | 81 (41%) | — | 119 (59.5%, 28 (1978)) |
| naive | 175 (88%) | 25 (13%) | — | — | 175 (87.5%, 337 (1984)) |
| hardware | — | — | — | 143 (100%) | — |
| platform | 2 (2%) | — | — | 125 (98%) | — |
| saas | 14 (9%) | — | — | 140 (91%) | 14 (7.0%, 458 (1986)) |
| moonshot | 26 (22%) | 2 (2%) | — | 91 (76%) | 14 (7.0%, 542 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 271 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 160 (1981)) |
| probe-money | 186 (93%) | 14 (7%) | — | — | 161 (80.5%, 607 (1989)) |
| probe-poach | 174 (92%) | — | — | 16 (8%) | 174 (87.0%, 286 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 66% (71%) | 24% (17%) | 42% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 34% (30%) | 76% (83%) | 58% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (83%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 56% (55%) | 84% (83%) | 0% (7%) | 35% (42%) | — (52%) | — (0%) | — (6%) | — (44%) | 20% (44%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | 44% (45%) | 16% (17%) | 100% (94%) | 65% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 80% (43%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 16% (10%) | 10% (14%) | 59% (53%) | 77% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 10% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (73%) | 67% (70%) | 18% (21%) | 39% (36%) | 23% (18%) | — (71%) | — (0%) | — (2%) | — (74%) | 70% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 18% (21%) | 73% (65%) | 2% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 20% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (11%) | 42% (53%) | 0% (0%) | 13% (21%) | 54% (41%) | — (6%) | — (0%) | — (0%) | — (49%) | 80% (27%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (4%) | 58% (48%) | 100% (100%) | 87% (73%) | 46% (53%) | — (6%) | — (0%) | — (0%) | — (38%) | 20% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (62%) | 42% (42%) | 67% (66%) | 7% (10%) | 37% (37%) | — (0%) | — (0%) | — (0%) | — (28%) | 30% (28%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 58% (58%) | 33% (34%) | 93% (84%) | 63% (58%) | — (0%) | — (0%) | — (0%) | — (46%) | 70% (34%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 86% (76%) | 100% (100%) | 4% (20%) | 35% (37%) | — (0%) | — (0%) | — (0%) | — (57%) | 70% (45%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (61%) | 14% (25%) | 0% (0%) | 96% (76%) | 65% (62%) | — (0%) | — (0%) | — (0%) | — (19%) | 30% (17%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 46% (55%) | 0% (0%) | 70% (55%) | 53% (45%) | — (0%) | — (0%) | — (0%) | — (48%) | 80% (33%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 54% (45%) | 18% (17%) | 13% (16%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (48%) | 20% (28%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (63%) | 0% (0%) | 82% (83%) | 17% (24%) | 47% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 14% (13%) | 28% (10%) | 81% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (62%) | 100% (98%) | 86% (88%) | 72% (86%) | 19% (19%) | — (0%) | — (0%) | — (0%) | — (42%) | 100% (67%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 49% (50%) | 0% (0%) | 70% (66%) | 21% (27%) | — (0%) | — (0%) | — (0%) | — (31%) | 30% (31%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (64%) | 49% (48%) | 100% (100%) | 30% (31%) | 79% (73%) | — (0%) | — (0%) | — (0%) | — (28%) | 70% (35%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (1%) | 0% (0%) | 100% (100%) | 0% (0%) | 59% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (1%) | 39% (27%) | 0% (0%) | 100% (93%) | 41% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 70% (10%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 47% (52%) | 0% (0%) | 24% (19%) | 90% (79%) | — (0%) | — (0%) | — (0%) | — (1%) | 60% (7%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 53% (48%) | 67% (57%) | 15% (33%) | 10% (11%) | — (0%) | — (0%) | — (0%) | — (1%) | 40% (7%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (1%) | 39% (44%) | 11% (9%) | 7% (8%) | 90% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 33% (36%) | 82% (89%) | 93% (85%) | 10% (9%) | — (0%) | — (0%) | — (0%) | — (0%) | 70% (5%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 35% (50%) | 10% (12%) | 41% (33%) | 14% (21%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (5%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 65% (50%) | 90% (89%) | 15% (13%) | 52% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 70% (9%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 5% (10%) | 74% (75%) | 47% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 45% (73%) | 26% (19%) | 53% (39%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 61% (55%) | 88% (84%) | 11% (11%) | 46% (39%) | — (0%) | — (0%) | — (0%) | — (37%) | 20% (7%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (16%) | 39% (46%) | 12% (17%) | 89% (82%) | 54% (55%) | — (0%) | — (0%) | — (0%) | — (31%) | 80% (8%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (1%) | 74% (69%) | 45% (42%) | 2% (16%) | 49% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (9%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (1%) | 26% (32%) | 55% (58%) | 98% (78%) | 51% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (5%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (3%) | 82% (81%) | 7% (10%) | 43% (43%) | 44% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 100% (12%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 18% (20%) | 93% (90%) | 57% (50%) | 56% (54%) | — (0%) | — (0%) | — (0%) | — (4%) | 0% (2%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 49% (53%) | 49% (53%) | 0% (0%) | 33% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 70% (9%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (1%) | 51% (47%) | 0% (0%) | 67% (53%) | 67% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (2%) | 23% (19%) | 87% (80%) | 57% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 10% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 36% (64%) | 11% (11%) | 35% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 10% (27%) | 4% (9%) | 11% (14%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 7% (40%) | 4% (4%) | 56% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 66% | 0.93 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.01 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 100% | 1.07 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 77% | 0.93 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 67% | 0.96 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 73% | 1.13 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 42% | 0.80 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 67% | 1.02 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 84% | 93% | 1.11 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 76% | 96% | 1.27 |
| Premium (`ds_premium`) | saas (0.60) | 55% | 70% | 1.26 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 54% | 1.21 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 82% | 0.99 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 81% | 1.01 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 98% | 100% | 1.02 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 66% | 70% | 1.06 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 93% | 100% | 1.08 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 79% | 90% | 1.14 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 67% | 1.18 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 78% | 90% | 1.16 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 89% | 82% | 0.93 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 35% | 0.70 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 90% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 75% | 74% | 0.99 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 73% | 45% | 0.62 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 88% | 1.05 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 82% | 89% | 1.09 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 74% | 1.08 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 78% | 98% | 1.26 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 82% | 1.02 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 93% | 1.04 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 49% | 0.93 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 53% | 67% | 1.27 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 80% | 87% | 1.09 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 64% | 36% | 0.56 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 9% | 4% | 0.51 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 43% | 56% | 1.29 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/57 | 0/73 | 0/46 | 0/81 | — | — | — | — | 0/10 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/57 | 0/73 | 0/46 | 0/81 | — | — | — | — | 0/10 |
| Research everything | purchasedCount > 121 | naive | — | — | 27/57 **WARN** | 52/73 **WARN** | 46/46 **WARN** | 81/81 **WARN** | — | — | — | — | 10/10 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/57 | 0/73 | 0/46 | 0/81 | — | — | — | — | 0/10 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/57 | 0/73 | 0/46 | 0/81 | — | — | — | — | 0/10 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/57 | 0/73 | 45/46 **WARN** | 1/81 | — | — | — | — | 0/10 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 10 | 5.0% | **WARN** (Hard decides) |

- WARN hardware: 47% of wins flagged "Research everything"
- WARN platform: 71% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 98% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 31 | 34.4% |
| hardware | archetype | hardware_premium | 110 | 26 | 23.6% |
| hardware | path | dominance | 43 | 43 | 100.0% |
| hardware | path | marketCap | 157 | 14 | 8.9% |
| hardware | pivoted | no | 43 | 43 | 100.0% |
| hardware | pivoted | yes | 157 | 14 | 8.9% |
| platform | archetype | platform_ads | 200 | 73 | 36.5% |
| platform | path | legacy | 35 | 33 | 94.3% |
| platform | path | marketCap | 165 | 40 | 24.2% |
| platform | pivoted | no | 35 | 33 | 94.3% |
| platform | pivoted | yes | 165 | 40 | 24.2% |
| saas | archetype | enterprise_saas | 200 | 46 | 23.0% |
| saas | path | legacy | 186 | 46 | 24.7% |
| saas | path | marketCap | 14 | 0 | 0.0% |
| saas | pivoted | no | 14 | 0 | 0.0% |
| saas | pivoted | yes | 186 | 46 | 24.7% |
| moonshot | archetype | ai_agi | 89 | 50 | 56.2% |
| moonshot | archetype | ai_scale_fusion | 62 | 18 | 29.0% |
| moonshot | archetype | quantum_hardware | 49 | 13 | 26.5% |
| moonshot | path | marketCap | 155 | 63 | 40.6% |
| moonshot | path | moonshot | 45 | 18 | 40.0% |
| moonshot | pivoted | no | 45 | 18 | 40.0% |
| moonshot | pivoted | yes | 155 | 63 | 40.6% |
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
| probe-poach | archetype | hardware_premium | 99 | 8 | 8.1% |
| probe-poach | path | dominance | 178 | 4 | 2.2% |
| probe-poach | path | marketCap | 22 | 6 | 27.3% |
| probe-poach | pivoted | no | 178 | 4 | 2.2% |
| probe-poach | pivoted | yes | 22 | 6 | 27.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.51 | 0.00 | 0.51 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 50% (0.25/yr), recession_hits 16% (0.08/yr), local_paper_story 9% (0.05/yr), mentor_offer 7% (0.03/yr), landlord_power_bill 5% (0.02/yr) |
| naive | 3.03 | 0.37 | 2.65 | 2.53 | 12% / 22% | 0.07 | 0.18 | star_poached 7% (0.18/yr), viral_hit 6% (0.16/yr), hiring_fair 6% (0.16/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.13/yr) |
| hardware | 6.04 | 3.07 | 2.97 | 2.96 | 10% / 16% | 0.10 | 0.31 | star_poached 10% (0.31/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.36 | 2.93 | 3.43 | 3.42 | 8% / 13% | 0.04 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.21/yr), security_breach 4% (0.15/yr), critical_bug 4% (0.14/yr), viral_hit 4% (0.14/yr) |
| saas | 6.14 | 2.96 | 3.18 | 3.18 | 9% / 17% | 0.03 | 0.28 | star_poached 9% (0.28/yr), critical_bug 5% (0.14/yr), viral_hit 5% (0.14/yr), platform_policy_change 4% (0.14/yr), hiring_fair 4% (0.12/yr) |
| moonshot | 5.94 | 2.70 | 3.24 | 3.24 | 9% / 15% | 0.02 | 0.25 | star_poached 8% (0.25/yr), outage_minor 7% (0.23/yr), critical_bug 5% (0.16/yr), outage_major 4% (0.14/yr), viral_hit 4% (0.14/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.43 | 14% / 22% | 0.10 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 12% (0.17/yr), bad_review 9% (0.13/yr), distribution_deal 8% (0.12/yr), platform_policy_change 8% (0.11/yr) |
| probe-notree | 1.63 | 0.00 | 1.63 | 1.63 | 16% / 18% | 0.00 | 0.01 | viral_hit 10% (0.17/yr), critical_bug 8% (0.13/yr), era2_dawn 7% (0.12/yr), supplier_shortage 7% (0.12/yr), trade_show 6% (0.11/yr) |
| probe-spam | 1.35 | 0.00 | 1.35 | 1.28 | — | 0.00 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), supplier_shortage 9% (0.12/yr), distribution_deal 8% (0.11/yr), bad_review 8% (0.10/yr) |
| probe-money | 2.70 | 0.44 | 2.26 | 2.23 | 12% / 19% | 0.09 | 0.16 | star_poached 7% (0.16/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.14/yr), supplier_shortage 5% (0.11/yr) |
| probe-poach | 5.17 | 2.30 | 2.86 | 2.38 | 13% / 18% | 0.08 | 0.36 | star_poached 12% (0.36/yr), viral_hit 6% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.88 | 2.12 | 2.76 | 2.52 | 10% / 22% | 0.06 | 0.22 | star_poached 8% (0.22/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.15/yr), bad_review 4% (0.11/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 16 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,674 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 117 (1980) · 92% | 260 (1982) · 65% | 730 (1991) · 4% | 1252 (2001) · 2% | 1900 (2014) · 1% | 2608 (2027) · 1% | 153 | $5,471,367 | $29,364,119 | -$81,109 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1781 (2012) · 100% | 2608 (2027) · 79% | 400 | $193,477,995,081 | $6,709,765,972,160 | $2,496,726,187,567 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1782 (2012) · 100% | 2608 (2027) · 85% | 400 | $672,114,320,959 | $14,587,001,717,877 | $6,521,169,484,263 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 243 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 93% | 1906 (2014) · 93% | 2548 (2026) · 93% | 400 | $1,631,505,954,475 | $75,181,854,040,156 | $22,883,776,111,177 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 219 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 93% | 1800 (2012) · 87% | 2319 (2022) · 87% | 400 | $1,126,102,552,060 | $27,633,121,050,605 | $13,081,593,883,626 |
| probe-garage | — | 4 (1978) · 100% | 646 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1335 (2003) · 100% | 1988 (2016) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,419,928,402 | $1,093,274,833 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 251 (1982) · 25% | 260 (1982) · 67% | 730 (1991) · 3% | — | — | — | 4 | $204,205 | $1,399,695 | -$3,353 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $7,694 | $265,084 | -$603 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 51% | — | — | — | 39 | $3,949,942 | $30,273,129 | -$80,546 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 77% | 260 (1982) · 70% | 730 (1991) · 13% | 1252 (2001) · 13% | 1773 (2011) · 13% | 2608 (2027) · 11% | 45 | $3,662,437 | $21,140,786 | -$110,733 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4716 | 0 | — |
| naive | 79227 | 0 | — |
| hardware | 7255900 | 0 | — |
| platform | 6427265 | 0 | — |
| saas | 7460686 | 0 | — |
| moonshot | 4921870 | 0 | — |
| probe-garage | 78168 | 0 | — |
| probe-notree | 19535 | 0 | — |
| probe-spam | 21629 | 0 | — |
| probe-money | 106178 | 0 | — |
| probe-poach | 430713 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3669409 ticks in 1012.7 s on 4 worker(s) → 460.3 ms of wall time per game, 3623 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 28.0 | 22.7 | 64.1 | 1241.4 |
| naive | 423.5 | 300.3 | 979.2 | 1150.1 |
| hardware | 5191.3 | 5382.6 | 6710.2 | 1606.9 |
| platform | 4458.1 | 4784.8 | 5414.3 | 1385.3 |
| saas | 4064.1 | 4355.6 | 4823.3 | 1248.4 |
| moonshot | 3181.0 | 3471.3 | 4532.7 | 1079.4 |
| probe-garage | 1668.8 | 1648.7 | 1931.6 | 477.5 |
| probe-notree | 93.9 | 88.5 | 141.9 | 331.6 |
| probe-spam | 67.6 | 60.4 | 128.9 | 392.1 |
| probe-money | 397.5 | 368.2 | 625.3 | 548.2 |
| probe-poach | 605.4 | 141.5 | 4217.7 | 962.0 |

