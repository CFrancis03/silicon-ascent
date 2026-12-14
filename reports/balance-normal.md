# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1`
Commit: 04c84ad · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `21749b6a892b1c5c` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 54%, hardware 68%, saas 69%, moonshot 70% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 70%; lead over #4 strategy: 16.0 pp | **FAIL** | over 60%: hardware, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 7% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3028 (n=536 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 107, sold 93 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 361 (1984) | — | — | bankruptcy 189, timeout 7, fired 4 |
| hardware | strategy | 200 | 68.0% (61.2%–74.1%) | 136 / 64 | 2765 (2030) | 2513 (2026) | legacy 136 | timeout 64 |
| platform | strategy | 200 | 54.0% (47.1%–60.8%) | 108 / 92 | 3144 (2038) | 2857 (2032) | legacy 107, dominance 1 | timeout 92 |
| saas | strategy | 200 | 69.0% (62.3%–75.0%) | 138 / 62 | 3339 (2041) | 3317 (2041) | marketCap 137, dominance 1 | timeout 42, bankruptcy 20 |
| moonshot | strategy | 200 | 70.0% (63.3%–75.9%) | 140 / 60 | 3169 (2038) | 3102 (2037) | moonshot 58, dominance 56, legacy 26 | timeout 48, bankruptcy 12 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 269 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 170 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 740 (1992) | — | — | bankruptcy 193, fired 7 |
| probe-poach | probe | 200 | 7.0% (4.2%–11.4%) | 14 / 186 | 286 (1983) | 2837 (2032) | legacy 14 | bankruptcy 178, timeout 8 |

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
| dominance | 58 | 2967 (2034) | moonshot 56, platform 1, saas 1 |
| legacy | 283 | 2766 (2031) | hardware 136, platform 107, moonshot 26, probe-poach 14 |
| marketCap | 137 | 3320 (2041) | saas 137 |
| moonshot | 58 | 3173 (2038) | moonshot 58 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above today's bar ($46,500,000,000,000).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 10 | $727,641,033,325 | $670,048,192,035 | $775,093,648,412 | 0 (0.0%) |
| hardware | 105 | $7,492,519,384,920 | $4,949,877,729,599 | $10,699,104,430,583 | 0 (0.0%) |
| platform | 169 | $11,742,849,431,927 | $10,217,041,280,717 | $13,416,516,040,240 | 0 (0.0%) |
| saas | 180 | $46,721,832,286,212 | $46,512,918,739,143 | $47,427,875,040,604 | 137 (68.5%) |
| moonshot | 188 | $25,992,409,651,060 | $22,230,445,739,727 | $30,932,004,181,036 | 0 (0.0%) |
| probe-poach | 18 | $7,576,210,638,841 | $5,525,260,695,254 | $10,503,780,445,895 | 0 (0.0%) |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 136 | 6 | 105 (77%) | 4 | 102 (75%) | 27% | 93 (68%) |
| moonshot | 26 | 2 | 14 (54%) | 2 | 14 (54%) | 61% | 14 (54%) |
| platform | 107 | 6 | 106 (99%) | 2 | 59 (55%) | 70% | 93 (87%) |
| probe-poach | 14 | 7 | 9 (64%) | 4 | 8 (57%) | 18% | 8 (57%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 54 | 56.8% | legacy 54 | 2531 (2026) |
| hardware | Platform Ecosystem × Open Platform | 51 | 34 | 66.7% | legacy 34 | 2523 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 20 | 45.5% | legacy 20 | 2554 (2026) |
| hardware | Vertical Integration | 105 | 82 | 78.1% | legacy 82 | 2483 (2025) |
| hardware | Vertical Integration × Open Platform | 49 | 39 | 79.6% | legacy 39 | 2498 (2025) |
| hardware | Vertical Integration × Walled Garden | 56 | 43 | 76.8% | legacy 43 | 2469 (2025) |
| platform | Platform Ecosystem | 200 | 108 | 54.0% | legacy 107, dominance 1 | 2857 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 98 | 55.4% | legacy 97, dominance 1 | 2855 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 10 | 43.5% | legacy 10 | 2907 (2033) |
| saas | Platform Ecosystem | 139 | 103 | 74.1% | marketCap 102, dominance 1 | 3321 (2041) |
| saas | Platform Ecosystem × Open Platform | 15 | 13 | 86.7% | marketCap 13 | 3311 (2041) |
| saas | Platform Ecosystem × Walled Garden | 57 | 37 | 64.9% | marketCap 37 | 3326 (2041) |
| saas | Platform Ecosystem × none | 67 | 53 | 79.1% | marketCap 52, dominance 1 | 3326 (2041) |
| saas | Vertical Integration | 41 | 35 | 85.4% | marketCap 35 | 3312 (2041) |
| saas | Vertical Integration × Open Platform | 11 | 10 | 90.9% | marketCap 10 | 3306 (2041) |
| saas | Vertical Integration × Walled Garden | 15 | 11 | 73.3% | marketCap 11 | 3325 (2041) |
| saas | Vertical Integration × none | 15 | 14 | 93.3% | marketCap 14 | 3303 (2041) |
| saas | none | 20 | 0 | 0.0% | — | — |
| saas | none × none | 20 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 108 | 76 | 70.4% | moonshot 34, dominance 30, legacy 12 | 3151 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 46 | 32 | 69.6% | moonshot 16, dominance 14, legacy 2 | 3149 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 29 | 20 | 69.0% | moonshot 8, dominance 6, legacy 6 | 3181 (2038) |
| moonshot | Platform Ecosystem × none | 33 | 24 | 72.7% | dominance 10, moonshot 10, legacy 4 | 3080 (2037) |
| moonshot | Vertical Integration | 81 | 64 | 79.0% | dominance 26, moonshot 24, legacy 14 | 3047 (2036) |
| moonshot | Vertical Integration × Open Platform | 39 | 29 | 74.4% | moonshot 11, dominance 10, legacy 8 | 3043 (2036) |
| moonshot | Vertical Integration × Walled Garden | 15 | 11 | 73.3% | dominance 6, moonshot 5 | 3004 (2035) |
| moonshot | Vertical Integration × none | 27 | 24 | 88.9% | dominance 10, moonshot 8, legacy 6 | 3069 (2036) |
| moonshot | none | 11 | 0 | 0.0% | — | — |
| moonshot | none × none | 11 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 107 (54%) | — | 93 (47%) | — | 107 (53.5%, 33 (1978)) |
| naive | 189 (95%) | 4 (2%) | — | 7 (4%) | 189 (94.5%, 352 (1984)) |
| hardware | — | — | — | 64 (100%) | — |
| platform | — | — | — | 92 (100%) | — |
| saas | 20 (32%) | — | — | 42 (68%) | 20 (10.0%, 445 (1986)) |
| moonshot | 12 (20%) | — | — | 48 (80%) | 12 (6.0%, 526 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 269 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 170 (1981)) |
| probe-money | 193 (97%) | 7 (4%) | — | — | 158 (79.0%, 631 (1990)) |
| probe-poach | 178 (96%) | — | — | 8 (4%) | 178 (89.0%, 278 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 78% (71%) | 15% (17%) | 35% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 22% (30%) | 85% (83%) | 65% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (84%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 56% (55%) | 86% (83%) | 1% (7%) | 41% (42%) | — (52%) | — (0%) | — (8%) | — (44%) | 50% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (73%) | 44% (45%) | 14% (17%) | 99% (94%) | 59% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 50% (46%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 11% (14%) | 54% (53%) | 83% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 7% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (72%) | 71% (70%) | 24% (21%) | 42% (36%) | 17% (18%) | — (71%) | — (0%) | — (3%) | — (74%) | 71% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 18% (21%) | 65% (65%) | 4% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 21% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (14%) | 60% (53%) | 0% (0%) | 25% (21%) | 46% (41%) | — (44%) | — (0%) | — (0%) | — (49%) | 79% (26%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 40% (48%) | 100% (100%) | 75% (70%) | 54% (54%) | — (40%) | — (0%) | — (0%) | — (39%) | 21% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (64%) | 43% (42%) | 71% (66%) | 9% (10%) | 39% (38%) | — (16%) | — (0%) | — (0%) | — (30%) | 43% (23%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 57% (58%) | 29% (34%) | 91% (81%) | 61% (59%) | — (16%) | — (0%) | — (0%) | — (44%) | 57% (33%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 73% (76%) | 100% (100%) | 15% (19%) | 34% (36%) | — (51%) | — (0%) | — (0%) | — (62%) | 57% (40%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (64%) | 27% (25%) | 0% (0%) | 85% (75%) | 66% (62%) | — (21%) | — (0%) | — (0%) | — (18%) | 43% (13%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 50% (55%) | 0% (0%) | 64% (56%) | 45% (45%) | — (45%) | — (0%) | — (0%) | — (49%) | 57% (25%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 50% (45%) | 17% (17%) | 15% (14%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (47%) | 43% (29%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (64%) | 0% (0%) | 83% (83%) | 21% (23%) | 55% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 9% (13%) | 10% (9%) | 84% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (63%) | 100% (100%) | 91% (88%) | 90% (85%) | 16% (19%) | — (0%) | — (0%) | — (0%) | — (53%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 48% (51%) | 0% (0%) | 67% (65%) | 24% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 0% (28%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (65%) | 52% (50%) | 100% (100%) | 33% (31%) | 76% (73%) | — (0%) | — (0%) | — (0%) | — (32%) | 100% (32%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (5%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 39% (38%) | 0% (0%) | 100% (90%) | 38% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 64% (8%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (5%) | 54% (52%) | 0% (0%) | 20% (19%) | 87% (83%) | — (18%) | — (0%) | — (0%) | — (4%) | 57% (6%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (0%) | 46% (48%) | 61% (57%) | 30% (31%) | 13% (11%) | — (21%) | — (0%) | — (0%) | — (5%) | 43% (5%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (5%) | 43% (47%) | 8% (10%) | 10% (8%) | 89% (84%) | — (0%) | — (0%) | — (0%) | — (0%) | 79% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 43% (43%) | 92% (91%) | 90% (82%) | 11% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 21% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 46% (50%) | 9% (12%) | 35% (36%) | 22% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (6%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (5%) | 54% (50%) | 91% (89%) | 17% (13%) | 44% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 43% (6%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 10% (12%) | 77% (72%) | 53% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 90% (89%) | 23% (19%) | 47% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 54% (55%) | 83% (84%) | 14% (12%) | 42% (39%) | — (18%) | — (0%) | — (0%) | — (42%) | 64% (8%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (18%) | 46% (46%) | 17% (17%) | 86% (79%) | 58% (56%) | — (21%) | — (0%) | — (0%) | — (30%) | 36% (6%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 68% (69%) | 44% (42%) | 14% (13%) | 51% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 86% (10%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (5%) | 32% (32%) | 56% (58%) | 86% (77%) | 49% (45%) | — (0%) | — (0%) | — (0%) | — (1%) | 14% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (6%) | 79% (81%) | 14% (10%) | 46% (42%) | 46% (40%) | — (31%) | — (0%) | — (0%) | — (34%) | 71% (8%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 21% (20%) | 86% (90%) | 54% (48%) | 54% (55%) | — (6%) | — (0%) | — (0%) | — (9%) | 29% (3%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 47% (53%) | 50% (53%) | 0% (0%) | 39% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (7%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (5%) | 52% (47%) | 0% (0%) | 62% (54%) | 61% (58%) | — (0%) | — (0%) | — (0%) | — (0%) | 43% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (1%) | 2% (7%) | 17% (20%) | 83% (77%) | 54% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 14% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 1% (1%) | 54% (64%) | 17% (14%) | 43% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 21% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 20% (30%) | 71% (63%) | 16% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 11% (34%) | 23% (22%) | 61% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 78% | 1.10 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 86% | 1.04 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 99% | 1.05 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 83% | 1.01 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.03 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 65% | 1.00 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 60% | 1.15 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 71% | 1.08 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 81% | 91% | 1.13 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 75% | 85% | 1.14 |
| Premium (`ds_premium`) | saas (0.60) | 56% | 64% | 1.15 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 50% | 1.11 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 83% | 1.00 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 84% | 1.04 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 65% | 67% | 1.04 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 90% | 100% | 1.11 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 83% | 87% | 1.05 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 61% | 1.07 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 84% | 89% | 1.06 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 92% | 1.01 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 46% | 0.93 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.03 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 72% | 77% | 1.07 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 89% | 90% | 1.01 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 83% | 1.00 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 79% | 86% | 1.10 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 68% | 0.99 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 77% | 86% | 1.11 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 79% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 86% | 0.96 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 47% | 0.89 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 54% | 62% | 1.15 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 77% | 83% | 1.09 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 64% | 54% | 0.84 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 63% | 71% | 1.13 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 54% | 61% | 1.14 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/136 | 0/108 | 0/138 | 0/140 | — | — | — | — | 0/14 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/136 | 0/108 | 0/138 | 0/140 | — | — | — | — | 0/14 |
| Research everything | purchasedCount > 121 | naive | — | — | 129/136 **WARN** | 108/108 **WARN** | 138/138 **WARN** | 140/140 **WARN** | — | — | — | — | 14/14 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/136 | 0/108 | 0/138 | 0/140 | — | — | — | — | 0/14 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/136 | 0/108 | 0/138 | 0/140 | — | — | — | — | 0/14 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/136 | 0/108 | 0/138 | 0/140 | — | — | — | — | 0/14 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 14 | 7.0% | **WARN** (Hard decides) |

- WARN hardware: 95% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 68.0% | — | OK | no Hard run saved |
| moonshot | 70.0% | — | OK | no Hard run saved |
| platform | 54.0% | — | OK | no Hard run saved |
| saas | 69.0% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 68 | 75.6% |
| hardware | archetype | hardware_premium | 110 | 68 | 61.8% |
| hardware | path | dominance | 91 | 91 | 100.0% |
| hardware | path | marketCap | 109 | 45 | 41.3% |
| hardware | pivoted | no | 91 | 91 | 100.0% |
| hardware | pivoted | yes | 109 | 45 | 41.3% |
| platform | archetype | platform_ads | 200 | 108 | 54.0% |
| platform | path | legacy | 39 | 39 | 100.0% |
| platform | path | marketCap | 161 | 69 | 42.9% |
| platform | pivoted | no | 39 | 39 | 100.0% |
| platform | pivoted | yes | 161 | 69 | 42.9% |
| saas | archetype | enterprise_saas | 200 | 138 | 69.0% |
| saas | path | legacy | 180 | 138 | 76.7% |
| saas | path | marketCap | 20 | 0 | 0.0% |
| saas | pivoted | no | 20 | 0 | 0.0% |
| saas | pivoted | yes | 180 | 138 | 76.7% |
| moonshot | archetype | ai_agi | 89 | 73 | 82.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 35 | 56.5% |
| moonshot | archetype | quantum_hardware | 49 | 32 | 65.3% |
| moonshot | path | marketCap | 187 | 139 | 74.3% |
| moonshot | path | moonshot | 13 | 1 | 7.7% |
| moonshot | pivoted | no | 13 | 1 | 7.7% |
| moonshot | pivoted | yes | 187 | 139 | 74.3% |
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
| probe-poach | archetype | hardware_mass | 101 | 6 | 5.9% |
| probe-poach | archetype | hardware_premium | 99 | 8 | 8.1% |
| probe-poach | path | dominance | 182 | 4 | 2.2% |
| probe-poach | path | marketCap | 18 | 10 | 55.6% |
| probe-poach | pivoted | no | 182 | 4 | 2.2% |
| probe-poach | pivoted | yes | 18 | 10 | 55.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.31 | 0.00 | 0.31 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 48% (0.15/yr), recession_hits 28% (0.09/yr), bank_manager_visit 14% (0.04/yr), burnout_wave 3% (0.01/yr), local_paper_story 3% (0.01/yr) |
| naive | 3.81 | 1.17 | 2.64 | 2.46 | 11% / 24% | 0.07 | 0.16 | star_poached 6% (0.16/yr), offsite_request 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.11/yr) |
| hardware | 5.62 | 2.96 | 2.66 | 2.66 | 9% / 15% | 0.06 | 0.23 | star_poached 8% (0.23/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.92 | 2.82 | 3.09 | 3.10 | 7% / 12% | 0.03 | 0.19 | star_poached 6% (0.19/yr), outage_minor 6% (0.17/yr), viral_hit 5% (0.15/yr), critical_bug 4% (0.14/yr), hiring_fair 4% (0.13/yr) |
| saas | 5.70 | 2.89 | 2.81 | 2.80 | 7% / 24% | 0.01 | 0.18 | star_poached 6% (0.18/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.59 | 2.68 | 2.91 | 2.91 | 8% / 15% | 0.01 | 0.17 | outage_minor 7% (0.20/yr), star_poached 6% (0.17/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.14/yr) |
| probe-garage | 1.32 | 0.00 | 1.32 | 1.33 | 15% / 21% | 0.07 | 0.00 | viral_hit 13% (0.18/yr), critical_bug 12% (0.16/yr), distribution_deal 9% (0.12/yr), bad_review 8% (0.11/yr), platform_policy_change 6% (0.07/yr) |
| probe-notree | 1.66 | 0.00 | 1.66 | 1.64 | 13% / 24% | 0.00 | 0.02 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), distribution_deal 8% (0.13/yr), era2_dawn 7% (0.12/yr), hiring_fair 7% (0.12/yr) |
| probe-spam | 1.37 | 0.00 | 1.37 | 1.35 | — | 0.01 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), distribution_deal 10% (0.13/yr), supplier_shortage 9% (0.12/yr), trade_show 7% (0.10/yr) |
| probe-money | 2.81 | 0.55 | 2.25 | 2.23 | 12% / 20% | 0.08 | 0.15 | viral_hit 7% (0.16/yr), star_poached 7% (0.15/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.12/yr) |
| probe-poach | 4.67 | 2.11 | 2.56 | 2.33 | 12% / 15% | 0.07 | 0.28 | star_poached 11% (0.28/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| all bots | 4.53 | 2.04 | 2.49 | 2.42 | 9% / 24% | 0.04 | 0.15 | viral_hit 6% (0.15/yr), star_poached 6% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 68% | 15 (1978) · 52% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,596 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 118 (1980) · 94% | 260 (1982) · 65% | 730 (1991) · 6% | 1252 (2001) · 5% | 1992 (2016) · 5% | 2608 (2027) · 5% | 158 | $6,036,471 | $33,569,780 | -$128,206 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2608 (2027) · 53% | 400 | $335,092,813,396 | $5,398,391,718,389 | $2,841,422,971,970 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1792 (2012) · 100% | 2608 (2027) · 85% | 400 | $855,508,615,139 | $12,056,850,885,325 | $6,063,028,150,925 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 232 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 90% | 1252 (2001) · 90% | 2004 (2016) · 90% | 2608 (2027) · 90% | 400 | $2,609,477,320,986 | $49,440,693,664,788 | $28,969,968,186,053 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 208 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 95% | 1252 (2001) · 94% | 1901 (2014) · 94% | 2526 (2026) · 94% | 400 | $1,975,551,482,516 | $27,782,692,091,313 | $17,488,327,981,664 |
| probe-garage | — | 4 (1978) · 100% | 649 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1556 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,360,073,735 | $1,031,650,070 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 248 (1982) · 28% | 260 (1982) · 67% | 730 (1991) · 3% | — | — | — | 5 | $213,221 | $1,414,985 | -$3,416 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $7,719 | $268,671 | -$584 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 53% | 1286 (2002) · 1% | — | — | 42 | $4,104,472 | $32,982,160 | -$126,804 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 73% | 260 (1982) · 63% | 730 (1991) · 11% | 1252 (2001) · 11% | 1773 (2011) · 11% | 2608 (2027) · 9% | 45 | $3,657,719 | $21,101,688 | -$98,356 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5095 | 0 | — |
| naive | 113570 | 0 | — |
| hardware | 6023941 | 0 | — |
| platform | 6162722 | 0 | — |
| saas | 6743712 | 0 | — |
| moonshot | 4933491 | 0 | — |
| probe-garage | 75664 | 0 | — |
| probe-notree | 19864 | 0 | — |
| probe-spam | 22580 | 0 | — |
| probe-money | 119490 | 0 | — |
| probe-poach | 333119 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3573251 ticks in 3108.0 s on 2 worker(s) → 1412.7 ms of wall time per game, 1150 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 57.6 | 48.4 | 147.5 | 2381.1 |
| naive | 1503.8 | 806.2 | 3088.9 | 3111.0 |
| hardware | 7026.9 | 6577.5 | 10196.8 | 2441.6 |
| platform | 8082.4 | 8169.4 | 10614.5 | 2578.2 |
| saas | 5869.2 | 6309.7 | 8851.1 | 1910.4 |
| moonshot | 4942.5 | 5034.4 | 7070.8 | 1635.4 |
| probe-garage | 2249.7 | 2278.8 | 2782.3 | 643.7 |
| probe-notree | 142.0 | 134.5 | 246.2 | 509.9 |
| probe-spam | 103.2 | 97.3 | 196.0 | 573.9 |
| probe-money | 540.7 | 514.8 | 946.6 | 714.7 |
| probe-poach | 508.7 | 127.3 | 3385.6 | 939.1 |

