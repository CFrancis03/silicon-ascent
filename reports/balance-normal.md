# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1`
Commit: 343b920 (working tree has uncommitted changes) · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `570c3b808fd64eca` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 54%, hardware 66%, moonshot 67%, saas 70% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: saas 70%; lead over #4 strategy: 15.5 pp | **FAIL** | over 60%: hardware, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 11% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3013 (n=533 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 24 (1978) | — | — | bankruptcy 122, sold 78 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 169 (1981) | — | — | bankruptcy 197, timeout 3 |
| hardware | strategy | 200 | 65.5% (58.7%–71.7%) | 131 / 69 | 3006 (2035) | 2579 (2027) | legacy 131 | timeout 68, bankruptcy 1 |
| platform | strategy | 200 | 54.0% (47.1%–60.8%) | 108 / 92 | 3386 (2042) | 2852 (2032) | legacy 108 | timeout 92 |
| saas | strategy | 200 | 69.5% (62.8%–75.5%) | 139 / 61 | 3391 (2042) | 3365 (2042) | marketCap 139 | timeout 49, bankruptcy 12 |
| moonshot | strategy | 200 | 66.5% (59.7%–72.7%) | 133 / 67 | 3181 (2038) | 3126 (2037) | moonshot 63, dominance 40, legacy 29, marketCap 1 | timeout 60, bankruptcy 7 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 268 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 173 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 748 (1992) | — | — | bankruptcy 194, fired 6 |
| probe-poach | probe | 200 | 11.0% (7.4%–16.1%) | 22 / 178 | 288 (1983) | 2781 (2031) | legacy 22 | bankruptcy 167, timeout 11 |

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
| dominance | 40 | 2864 (2032) | moonshot 40 |
| legacy | 290 | 2812 (2031) | hardware 131, platform 108, moonshot 29, probe-poach 22 |
| marketCap | 140 | 3365 (2042) | saas 139, moonshot 1 |
| moonshot | 63 | 3174 (2038) | moonshot 63 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 131 | 6 | 107 (82%) | 3 | 99 (76%) | 30% | 98 (75%) |
| moonshot | 29 | 1 | 11 (38%) | 1 | 10 (34%) | 100% | 10 (34%) |
| platform | 108 | 6 | 108 (100%) | 1 | 42 (39%) | 77% | 83 (77%) |
| probe-poach | 22 | 4 | 13 (59%) | 2 | 12 (55%) | 20% | 13 (59%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 65 | 68.4% | legacy 65 | 2517 (2026) |
| hardware | Platform Ecosystem × Open Platform | 51 | 38 | 74.5% | legacy 38 | 2516 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 27 | 61.4% | legacy 27 | 2521 (2026) |
| hardware | Vertical Integration | 104 | 66 | 63.5% | legacy 66 | 2792 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 33 | 67.3% | legacy 33 | 2570 (2027) |
| hardware | Vertical Integration × Walled Garden | 55 | 33 | 60.0% | legacy 33 | 2796 (2031) |
| hardware | none | 1 | 0 | 0.0% | — | — |
| hardware | none × none | 1 | 0 | 0.0% | — | — |
| platform | Platform Ecosystem | 200 | 108 | 54.0% | legacy 108 | 2852 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 96 | 54.2% | legacy 96 | 2851 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 12 | 52.2% | legacy 12 | 2866 (2032) |
| saas | Platform Ecosystem | 146 | 108 | 74.0% | marketCap 108 | 3384 (2042) |
| saas | Platform Ecosystem × Open Platform | 18 | 16 | 88.9% | marketCap 16 | 3378 (2042) |
| saas | Platform Ecosystem × Walled Garden | 57 | 35 | 61.4% | marketCap 35 | 3365 (2042) |
| saas | Platform Ecosystem × none | 71 | 57 | 80.3% | marketCap 57 | 3390 (2042) |
| saas | Vertical Integration | 42 | 31 | 73.8% | marketCap 31 | 3339 (2041) |
| saas | Vertical Integration × Open Platform | 11 | 10 | 90.9% | marketCap 10 | 3378 (2042) |
| saas | Vertical Integration × Walled Garden | 15 | 8 | 53.3% | marketCap 8 | 3326 (2041) |
| saas | Vertical Integration × none | 16 | 13 | 81.3% | marketCap 13 | 3297 (2041) |
| saas | none | 12 | 0 | 0.0% | — | — |
| saas | none × none | 12 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 111 | 79 | 71.2% | moonshot 37, dominance 30, legacy 12 | 3157 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 34 | 72.3% | moonshot 15, dominance 13, legacy 6 | 3157 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 31 | 20 | 64.5% | moonshot 13, dominance 7 | 3181 (2038) |
| moonshot | Platform Ecosystem × none | 33 | 25 | 75.8% | dominance 10, moonshot 9, legacy 6 | 2964 (2034) |
| moonshot | Vertical Integration | 84 | 54 | 64.3% | moonshot 26, legacy 17, dominance 10, marketCap 1 | 3035 (2036) |
| moonshot | Vertical Integration × Open Platform | 40 | 26 | 65.0% | moonshot 11, legacy 10, dominance 5 | 2928 (2034) |
| moonshot | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | moonshot 8, dominance 2, marketCap 1 | 3196 (2039) |
| moonshot | Vertical Integration × none | 27 | 17 | 63.0% | legacy 7, moonshot 7, dominance 3 | 3051 (2036) |
| moonshot | none | 5 | 0 | 0.0% | — | — |
| moonshot | none × none | 5 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 122 (61%) | — | 78 (39%) | — | 122 (61.0%, 33 (1978)) |
| naive | 197 (99%) | — | — | 3 (2%) | 197 (98.5%, 167 (1981)) |
| hardware | 1 (1%) | — | — | 68 (99%) | 1 (0.5%, 333 (1984)) |
| platform | — | — | — | 92 (100%) | — |
| saas | 12 (20%) | — | — | 49 (80%) | 12 (6.0%, 455 (1986)) |
| moonshot | 7 (10%) | — | — | 60 (90%) | 5 (2.5%, 532 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 268 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 173 (1981)) |
| probe-money | 194 (97%) | 6 (3%) | — | — | 157 (78.5%, 646 (1990)) |
| probe-poach | 167 (94%) | — | — | 11 (6%) | 167 (83.5%, 271 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 74% (71%) | 14% (17%) | 33% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (1%) | — (0%) | 100% (100%) | 26% (30%) | 86% (83%) | 67% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (83%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 49% (55%) | 80% (83%) | 4% (7%) | 38% (42%) | — (52%) | — (0%) | — (7%) | — (44%) | 73% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (52%) | 51% (45%) | 20% (17%) | 96% (94%) | 62% (57%) | — (49%) | — (0%) | — (11%) | — (56%) | 27% (44%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 10% (10%) | 14% (14%) | 53% (53%) | 77% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 5% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (51%) | 72% (70%) | 19% (21%) | 41% (36%) | 23% (18%) | — (71%) | — (0%) | — (2%) | — (74%) | 82% (58%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 18% (21%) | 68% (65%) | 6% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 14% (17%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (9%) | 50% (52%) | 0% (0%) | 22% (21%) | 41% (42%) | — (46%) | — (0%) | — (0%) | — (53%) | 77% (30%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (2%) | 50% (48%) | 100% (100%) | 78% (73%) | 59% (56%) | — (34%) | — (0%) | — (0%) | — (41%) | 23% (19%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (45%) | 42% (42%) | 67% (66%) | 10% (10%) | 35% (37%) | — (13%) | — (0%) | — (0%) | — (29%) | 50% (22%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 58% (58%) | 33% (34%) | 90% (85%) | 65% (61%) | — (18%) | — (0%) | — (0%) | — (51%) | 50% (34%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 78% (76%) | 100% (100%) | 12% (20%) | 39% (37%) | — (55%) | — (0%) | — (0%) | — (61%) | 64% (39%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (44%) | 22% (24%) | 0% (0%) | 88% (75%) | 61% (62%) | — (20%) | — (0%) | — (0%) | — (21%) | 36% (17%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 51% (55%) | 0% (0%) | 63% (56%) | 44% (46%) | — (45%) | — (0%) | — (0%) | — (48%) | 45% (28%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 49% (45%) | 19% (17%) | 17% (14%) | 0% (0%) | — (3%) | — (0%) | — (0%) | — (50%) | 55% (27%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (45%) | 0% (0%) | 81% (83%) | 19% (25%) | 56% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 14% (13%) | 11% (9%) | 82% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (44%) | 100% (100%) | 86% (88%) | 89% (87%) | 18% (19%) | — (0%) | — (0%) | — (0%) | — (51%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 49% (51%) | 0% (0%) | 68% (67%) | 25% (27%) | — (0%) | — (0%) | — (0%) | — (33%) | 23% (27%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (45%) | 51% (49%) | 100% (100%) | 32% (30%) | 75% (73%) | — (0%) | — (0%) | — (0%) | — (36%) | 77% (30%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (2%) | 0% (0%) | 100% (100%) | 0% (0%) | 60% (60%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 38% (39%) | 0% (0%) | 100% (94%) | 40% (38%) | — (0%) | — (0%) | — (0%) | — (0%) | 59% (11%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (1%) | 55% (52%) | 0% (0%) | 20% (19%) | 87% (84%) | — (18%) | — (0%) | — (0%) | — (5%) | 64% (9%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 45% (48%) | 63% (57%) | 29% (34%) | 13% (13%) | — (24%) | — (0%) | — (0%) | — (3%) | 36% (8%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (2%) | 41% (48%) | 7% (10%) | 9% (9%) | 89% (87%) | — (0%) | — (0%) | — (0%) | — (0%) | 45% (8%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 53% (48%) | 92% (90%) | 91% (85%) | 11% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 55% (9%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 46% (50%) | 11% (12%) | 31% (36%) | 23% (24%) | — (0%) | — (0%) | — (0%) | — (0%) | 68% (11%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (2%) | 54% (50%) | 89% (89%) | 19% (14%) | 45% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 32% (6%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 12% (12%) | 81% (75%) | 56% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 83% (86%) | 19% (20%) | 44% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 51% (55%) | 81% (84%) | 14% (12%) | 43% (40%) | — (23%) | — (0%) | — (0%) | — (40%) | 32% (8%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (15%) | 49% (45%) | 19% (17%) | 86% (82%) | 57% (58%) | — (19%) | — (0%) | — (0%) | — (37%) | 68% (11%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 67% (68%) | 34% (42%) | 14% (14%) | 56% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 82% (14%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (2%) | 33% (32%) | 66% (58%) | 86% (80%) | 44% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 18% (3%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (2%) | 82% (80%) | 12% (10%) | 48% (45%) | 37% (41%) | — (33%) | — (0%) | — (0%) | — (32%) | 95% (15%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 18% (20%) | 88% (90%) | 52% (50%) | 63% (56%) | — (7%) | — (0%) | — (0%) | — (9%) | 5% (2%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 47% (52%) | 56% (53%) | 0% (0%) | 38% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 73% (10%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (2%) | 52% (47%) | 0% (0%) | 63% (56%) | 62% (60%) | — (0%) | — (0%) | — (0%) | — (0%) | 27% (7%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (1%) | 3% (6%) | 14% (21%) | 88% (83%) | 56% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 23% (5%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 1% (2%) | 56% (64%) | 12% (11%) | 43% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 18% (3%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 7% (27%) | 69% (67%) | 18% (19%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 13% (30%) | 26% (22%) | 56% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 74% | 1.05 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 80% | 0.96 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 96% | 1.02 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 77% | 0.94 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 72% | 1.03 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 68% | 1.05 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 52% | 50% | 0.97 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 67% | 1.01 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 85% | 90% | 1.06 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 75% | 88% | 1.19 |
| Premium (`ds_premium`) | saas (0.60) | 56% | 63% | 1.13 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 49% | 1.10 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 81% | 0.98 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 82% | 1.02 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 67% | 68% | 1.01 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 94% | 100% | 1.06 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 84% | 87% | 1.04 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 63% | 1.10 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 87% | 89% | 1.03 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 92% | 1.02 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 46% | 0.93 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.00 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 75% | 81% | 1.08 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 86% | 83% | 0.97 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 81% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 82% | 86% | 1.04 |
| Monolith (`sw_monolith`) | hardware (0.70) | 68% | 67% | 0.99 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 80% | 86% | 1.08 |
| Craft (`ds_craft`) | hardware (0.80) | 80% | 82% | 1.03 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 88% | 0.98 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 52% | 47% | 0.91 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 56% | 63% | 1.13 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 83% | 88% | 1.06 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 64% | 56% | 0.89 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 67% | 69% | 1.04 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 54% | 56% | 1.05 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/131 | 0/108 | 0/139 | 0/133 | — | — | — | — | 0/22 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/131 | 0/108 | 0/139 | 0/133 | — | — | — | — | 0/22 |
| Research everything | purchasedCount > 121 | naive | — | — | 123/131 **WARN** | 107/108 **WARN** | 139/139 **WARN** | 133/133 **WARN** | — | — | — | — | 22/22 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/131 | 0/108 | 0/139 | 0/133 | — | — | — | — | 0/22 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/131 | 0/108 | 0/139 | 0/133 | — | — | — | — | 0/22 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/131 | 0/108 | 136/139 **WARN** | 0/133 | — | — | — | — | 0/22 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 22 | 11.0% | **WARN** (Hard decides) |

- WARN hardware: 94% of wins flagged "Research everything"
- WARN platform: 99% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 98% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 65.5% | 51.0% | OK | — |
| moonshot | 66.5% | 53.5% | OK | — |
| platform | 54.0% | 48.5% | **WARN** | Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 69.5% | 52.0% | OK | — |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 64 | 71.1% |
| hardware | archetype | hardware_premium | 110 | 67 | 60.9% |
| hardware | path | dominance | 72 | 71 | 98.6% |
| hardware | path | marketCap | 128 | 60 | 46.9% |
| hardware | pivoted | no | 72 | 71 | 98.6% |
| hardware | pivoted | yes | 128 | 60 | 46.9% |
| platform | archetype | platform_ads | 200 | 108 | 54.0% |
| platform | path | legacy | 35 | 35 | 100.0% |
| platform | path | marketCap | 165 | 73 | 44.2% |
| platform | pivoted | no | 35 | 35 | 100.0% |
| platform | pivoted | yes | 165 | 73 | 44.2% |
| saas | archetype | enterprise_saas | 200 | 139 | 69.5% |
| saas | path | legacy | 188 | 139 | 73.9% |
| saas | path | marketCap | 12 | 0 | 0.0% |
| saas | pivoted | no | 12 | 0 | 0.0% |
| saas | pivoted | yes | 188 | 139 | 73.9% |
| moonshot | archetype | ai_agi | 89 | 69 | 77.5% |
| moonshot | archetype | ai_scale_fusion | 62 | 30 | 48.4% |
| moonshot | archetype | quantum_hardware | 49 | 34 | 69.4% |
| moonshot | path | marketCap | 192 | 132 | 68.8% |
| moonshot | path | moonshot | 8 | 1 | 12.5% |
| moonshot | pivoted | no | 8 | 1 | 12.5% |
| moonshot | pivoted | yes | 192 | 132 | 68.8% |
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
| probe-poach | archetype | hardware_mass | 101 | 12 | 11.9% |
| probe-poach | archetype | hardware_premium | 99 | 10 | 10.1% |
| probe-poach | path | dominance | 173 | 6 | 3.5% |
| probe-poach | path | marketCap | 27 | 16 | 59.3% |
| probe-poach | pivoted | no | 173 | 6 | 3.5% |
| probe-poach | pivoted | yes | 27 | 16 | 59.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.55 | 0.00 | 0.55 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 41% (0.22/yr), recession_hits 14% (0.07/yr), mentor_offer 12% (0.06/yr), burnout_wave 7% (0.04/yr), hiring_fair 7% (0.04/yr) |
| naive | 2.83 | 0.56 | 2.27 | 2.08 | 14% / 25% | 0.08 | 0.17 | star_poached 7% (0.17/yr), bad_review 7% (0.16/yr), viral_hit 7% (0.16/yr), platform_policy_change 6% (0.14/yr), hiring_fair 6% (0.14/yr) |
| hardware | 5.63 | 2.99 | 2.64 | 2.63 | 9% / 17% | 0.05 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.15/yr), bad_review 6% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr) |
| platform | 5.89 | 2.82 | 3.07 | 3.08 | 7% / 12% | 0.03 | 0.19 | star_poached 6% (0.19/yr), outage_minor 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), bad_review 5% (0.14/yr) |
| saas | 5.72 | 2.92 | 2.80 | 2.80 | 7% / 17% | 0.01 | 0.18 | star_poached 7% (0.18/yr), viral_hit 5% (0.15/yr), bad_review 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr) |
| moonshot | 5.60 | 2.69 | 2.91 | 2.91 | 8% / 22% | 0.01 | 0.17 | outage_minor 7% (0.21/yr), star_poached 6% (0.17/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), bad_review 5% (0.14/yr) |
| probe-garage | 1.37 | 0.00 | 1.37 | 1.37 | 15% / 24% | 0.07 | 0.00 | bad_review 13% (0.18/yr), critical_bug 13% (0.18/yr), viral_hit 12% (0.17/yr), distribution_deal 9% (0.12/yr), platform_policy_change 6% (0.08/yr) |
| probe-notree | 1.39 | 0.00 | 1.39 | 1.37 | 25% / 25% | 0.00 | 0.02 | bad_review 12% (0.17/yr), viral_hit 12% (0.17/yr), trade_show 12% (0.16/yr), critical_bug 11% (0.15/yr), distribution_deal 9% (0.13/yr) |
| probe-spam | 1.18 | 0.00 | 1.18 | 1.17 | — | 0.00 | 0.00 | trade_show 16% (0.19/yr), bad_review 16% (0.19/yr), viral_hit 13% (0.16/yr), critical_bug 13% (0.16/yr), distribution_deal 10% (0.12/yr) |
| probe-money | 2.58 | 0.54 | 2.04 | 1.99 | 14% / 29% | 0.07 | 0.16 | viral_hit 9% (0.17/yr), trade_show 8% (0.17/yr), star_poached 8% (0.16/yr), bad_review 7% (0.15/yr), critical_bug 7% (0.14/yr) |
| probe-poach | 5.03 | 2.45 | 2.57 | 2.11 | 11% / 24% | 0.07 | 0.29 | star_poached 11% (0.29/yr), viral_hit 6% (0.16/yr), bad_review 6% (0.15/yr), critical_bug 6% (0.14/yr), hiring_fair 5% (0.14/yr) |
| all bots | 4.55 | 2.07 | 2.47 | 2.22 | 9% / 29% | 0.04 | 0.15 | viral_hit 6% (0.16/yr), bad_review 6% (0.15/yr), star_poached 6% (0.15/yr), critical_bug 6% (0.15/yr), hiring_fair 4% (0.11/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 8 (1978) · 79% | 16 (1978) · 53% | 245 (1982) · 1% | 260 (1982) · 1% | — | — | — | — | 2 | $0 | $157,463 | -$1,898 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 116 (1980) · 79% | 260 (1982) · 46% | 730 (1991) · 2% | 1252 (2001) · 2% | 2015 (2016) · 2% | 2608 (2027) · 2% | 64 | $1,116,177 | $7,007,329 | -$67,335 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2608 (2027) · 63% | 400 | $316,970,796,444 | $8,923,129,291,085 | $2,958,537,506,491 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 70 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1780 (2012) · 100% | 2608 (2027) · 85% | 400 | $779,026,826,546 | $16,294,388,841,687 | $7,163,073,914,232 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 233 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 94% | 2004 (2016) · 94% | 2608 (2027) · 94% | 400 | $2,148,815,432,401 | $85,625,869,849,566 | $24,801,631,326,044 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 212 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 98% | 1252 (2001) · 97% | 1898 (2014) · 97% | 2523 (2026) · 97% | 400 | $1,663,316,525,956 | $33,983,856,812,721 | $15,133,723,745,961 |
| probe-garage | — | 4 (1978) · 100% | 668 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1559 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,353,075,060 | $1,023,845,430 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 250 (1982) · 22% | 260 (1982) · 67% | 730 (1991) · 2% | — | — | — | 5 | $200,295 | $1,461,384 | -$3,387 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 9% | — | — | — | — | 2 | $7,504 | $270,097 | -$607 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 152 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 57% | 1252 (2001) · 1% | — | — | 42 | $4,568,008 | $40,165,602 | -$236,066 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 73% | 260 (1982) · 62% | 730 (1991) · 17% | 1252 (2001) · 17% | 1773 (2011) · 17% | 2608 (2027) · 14% | 47 | $3,889,113 | $23,632,521 | -$56,757 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5842 | 0 | — |
| naive | 67684 | 0 | — |
| hardware | 6278018 | 0 | — |
| platform | 6089882 | 0 | — |
| saas | 6972423 | 0 | — |
| moonshot | 5067336 | 0 | — |
| probe-garage | 76066 | 0 | — |
| probe-notree | 19650 | 0 | — |
| probe-spam | 22828 | 0 | — |
| probe-money | 121933 | 0 | — |
| probe-poach | 491687 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3634881 ticks in 773.6 s on 4 worker(s) → 351.6 ms of wall time per game, 4699 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 25.3 | 17.7 | 54.5 | 899.8 |
| naive | 251.8 | 169.2 | 504.9 | 794.5 |
| hardware | 3152.0 | 3223.0 | 4509.1 | 1067.6 |
| platform | 3643.1 | 3668.5 | 4873.1 | 1161.5 |
| saas | 3349.9 | 3461.9 | 4267.6 | 1040.7 |
| moonshot | 2818.8 | 2838.7 | 3766.6 | 907.5 |
| probe-garage | 1251.9 | 1224.8 | 1540.0 | 358.2 |
| probe-notree | 78.8 | 73.7 | 118.1 | 285.7 |
| probe-spam | 54.9 | 50.3 | 93.7 | 298.8 |
| probe-money | 288.8 | 276.8 | 475.6 | 373.2 |
| probe-poach | 511.5 | 109.6 | 3021.4 | 744.6 |

