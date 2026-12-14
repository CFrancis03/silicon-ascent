# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1`
Commit: 8d641c6 · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `df39ad1b69dacb3c` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 59%, hardware 64%, saas 66%, moonshot 70% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 70%; lead over #4 strategy: 11.0 pp | **FAIL** | over 60%: hardware, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 7% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3031 (n=529 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 24 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 361 (1984) | — | — | bankruptcy 189, timeout 7, fired 4 |
| hardware | strategy | 200 | 63.5% (56.6%–69.9%) | 127 / 73 | 3044 (2036) | 2619 (2028) | legacy 127 | timeout 73 |
| platform | strategy | 200 | 58.5% (51.6%–65.1%) | 117 / 83 | 3033 (2036) | 2839 (2032) | legacy 112, dominance 5 | timeout 82, bankruptcy 1 |
| saas | strategy | 200 | 66.0% (59.2%–72.2%) | 132 / 68 | 3371 (2042) | 3339 (2041) | marketCap 132 | timeout 47, bankruptcy 21 |
| moonshot | strategy | 200 | 69.5% (62.8%–75.5%) | 139 / 61 | 3178 (2038) | 3145 (2038) | moonshot 61, dominance 46, legacy 25, marketCap 7 | timeout 49, bankruptcy 12 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 269 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 170 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 740 (1992) | — | — | bankruptcy 193, fired 7 |
| probe-poach | probe | 200 | 7.0% (4.2%–11.4%) | 14 / 186 | 286 (1983) | 2968 (2034) | legacy 14 | bankruptcy 178, timeout 8 |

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
| dominance | 51 | 2889 (2033) | moonshot 46, platform 5 |
| legacy | 278 | 2825 (2032) | hardware 127, platform 112, moonshot 25, probe-poach 14 |
| marketCap | 139 | 3339 (2041) | saas 132, moonshot 7 |
| moonshot | 61 | 3175 (2038) | moonshot 61 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above today's bar ($38,400,000,000,000).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 10 | $727,641,033,325 | $670,048,192,035 | $775,093,648,412 | 0 (0.0%) |
| hardware | 136 | $6,570,306,793,480 | $4,603,703,700,250 | $9,569,753,244,978 | 0 (0.0%) |
| platform | 168 | $11,281,870,102,747 | $10,040,697,061,964 | $12,744,989,159,573 | 0 (0.0%) |
| saas | 179 | $38,608,098,011,177 | $37,883,475,867,788 | $39,048,051,844,927 | 132 (66.0%) |
| moonshot | 188 | $22,670,675,298,848 | $18,659,119,870,395 | $25,332,480,994,101 | 7 (3.5%) |
| probe-poach | 20 | $4,997,620,496,712 | $4,227,514,754,542 | $7,833,454,678,483 | 0 (0.0%) |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 127 | 5 | 91 (72%) | 3 | 87 (69%) | 24% | 78 (61%) |
| moonshot | 25 | 2 | 17 (68%) | 2 | 16 (64%) | 59% | 17 (68%) |
| platform | 112 | 6 | 111 (99%) | 1 | 53 (47%) | 75% | 91 (81%) |
| probe-poach | 14 | 7 | 10 (71%) | 3.5 | 10 (71%) | 19% | 9 (64%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 50 | 52.6% | legacy 50 | 2534 (2026) |
| hardware | Platform Ecosystem × Open Platform | 51 | 29 | 56.9% | legacy 29 | 2508 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 21 | 47.7% | legacy 21 | 2540 (2026) |
| hardware | Vertical Integration | 105 | 77 | 73.3% | legacy 77 | 2786 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 32 | 65.3% | legacy 32 | 2748 (2030) |
| hardware | Vertical Integration × Walled Garden | 56 | 45 | 80.4% | legacy 45 | 2790 (2031) |
| platform | Platform Ecosystem | 200 | 117 | 58.5% | legacy 112, dominance 5 | 2839 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 104 | 58.8% | legacy 99, dominance 5 | 2841 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 13 | 56.5% | legacy 13 | 2743 (2030) |
| saas | Platform Ecosystem | 139 | 106 | 76.3% | marketCap 106 | 3350 (2042) |
| saas | Platform Ecosystem × Open Platform | 15 | 14 | 93.3% | marketCap 14 | 3309 (2041) |
| saas | Platform Ecosystem × Walled Garden | 57 | 42 | 73.7% | marketCap 42 | 3363 (2042) |
| saas | Platform Ecosystem × none | 67 | 50 | 74.6% | marketCap 50 | 3352 (2042) |
| saas | Vertical Integration | 40 | 26 | 65.0% | marketCap 26 | 3307 (2041) |
| saas | Vertical Integration × Open Platform | 11 | 7 | 63.6% | marketCap 7 | 3261 (2040) |
| saas | Vertical Integration × Walled Garden | 14 | 9 | 64.3% | marketCap 9 | 3348 (2042) |
| saas | Vertical Integration × none | 15 | 10 | 66.7% | marketCap 10 | 3277 (2040) |
| saas | none | 21 | 0 | 0.0% | — | — |
| saas | none × none | 21 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 108 | 74 | 68.5% | moonshot 35, dominance 24, legacy 10, marketCap 5 | 3170 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 46 | 28 | 60.9% | dominance 11, moonshot 11, marketCap 4, legacy 2 | 3086 (2037) |
| moonshot | Platform Ecosystem × Walled Garden | 29 | 22 | 75.9% | moonshot 12, legacy 6, dominance 4 | 3185 (2039) |
| moonshot | Platform Ecosystem × none | 33 | 24 | 72.7% | moonshot 12, dominance 9, legacy 2, marketCap 1 | 3177 (2038) |
| moonshot | Vertical Integration | 81 | 65 | 80.2% | moonshot 26, dominance 22, legacy 15, marketCap 2 | 3011 (2035) |
| moonshot | Vertical Integration × Open Platform | 39 | 32 | 82.1% | moonshot 13, legacy 9, dominance 8, marketCap 2 | 3051 (2036) |
| moonshot | Vertical Integration × Walled Garden | 15 | 12 | 80.0% | dominance 6, moonshot 6 | 3016 (2035) |
| moonshot | Vertical Integration × none | 27 | 21 | 77.8% | dominance 8, moonshot 7, legacy 6 | 2904 (2033) |
| moonshot | none | 11 | 0 | 0.0% | — | — |
| moonshot | none × none | 11 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — | 121 (60.5%, 33 (1978)) |
| naive | 189 (95%) | 4 (2%) | — | 7 (4%) | 189 (94.5%, 352 (1984)) |
| hardware | — | — | — | 73 (100%) | — |
| platform | 1 (1%) | — | — | 82 (99%) | — |
| saas | 21 (31%) | — | — | 47 (69%) | 21 (10.5%, 451 (1986)) |
| moonshot | 12 (20%) | — | — | 49 (80%) | 12 (6.0%, 526 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 269 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 170 (1981)) |
| probe-money | 193 (97%) | 7 (4%) | — | — | 158 (79.0%, 631 (1990)) |
| probe-poach | 178 (96%) | — | — | 8 (4%) | 178 (89.0%, 278 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 75% (71%) | 17% (17%) | 34% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 25% (30%) | 83% (83%) | 66% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (84%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 51% (55%) | 85% (83%) | 3% (7%) | 35% (42%) | — (52%) | — (0%) | — (8%) | — (44%) | 50% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (73%) | 49% (45%) | 15% (17%) | 97% (94%) | 65% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 50% (46%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 9% (10%) | 11% (14%) | 57% (53%) | 79% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 7% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (72%) | 69% (70%) | 26% (21%) | 37% (36%) | 21% (18%) | — (71%) | — (0%) | — (3%) | — (74%) | 64% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 21% (21%) | 63% (65%) | 6% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 29% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (14%) | 61% (53%) | 0% (0%) | 20% (20%) | 47% (41%) | — (44%) | — (0%) | — (0%) | — (49%) | 86% (26%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 39% (48%) | 100% (100%) | 80% (70%) | 53% (54%) | — (40%) | — (0%) | — (0%) | — (39%) | 14% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (64%) | 41% (42%) | 72% (66%) | 11% (10%) | 38% (38%) | — (16%) | — (0%) | — (0%) | — (30%) | 36% (23%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 59% (58%) | 28% (34%) | 89% (80%) | 62% (59%) | — (16%) | — (0%) | — (0%) | — (44%) | 64% (33%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 76% (76%) | 100% (100%) | 14% (19%) | 35% (36%) | — (51%) | — (0%) | — (0%) | — (62%) | 57% (40%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (64%) | 24% (25%) | 0% (0%) | 86% (74%) | 65% (62%) | — (21%) | — (0%) | — (0%) | — (18%) | 43% (13%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 45% (55%) | 0% (0%) | 65% (55%) | 47% (45%) | — (45%) | — (0%) | — (0%) | — (49%) | 50% (25%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 55% (45%) | 17% (17%) | 14% (14%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (47%) | 50% (29%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (64%) | 0% (0%) | 83% (83%) | 20% (23%) | 53% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 14% (13%) | 11% (9%) | 85% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (63%) | 100% (100%) | 86% (88%) | 89% (85%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (53%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 43% (51%) | 0% (0%) | 67% (65%) | 25% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 14% (28%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (65%) | 57% (50%) | 100% (100%) | 33% (31%) | 75% (73%) | — (0%) | — (0%) | — (0%) | — (32%) | 86% (32%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (5%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 36% (37%) | 0% (0%) | 100% (90%) | 38% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (8%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (5%) | 50% (52%) | 0% (0%) | 20% (19%) | 86% (83%) | — (18%) | — (0%) | — (0%) | — (4%) | 50% (6%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (0%) | 50% (48%) | 64% (57%) | 25% (31%) | 14% (11%) | — (21%) | — (0%) | — (0%) | — (5%) | 50% (5%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (5%) | 43% (48%) | 11% (10%) | 10% (8%) | 88% (84%) | — (0%) | — (0%) | — (0%) | — (0%) | 86% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 51% (48%) | 89% (91%) | 90% (82%) | 12% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 14% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 52% (50%) | 11% (12%) | 39% (36%) | 24% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 43% (6%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (5%) | 48% (50%) | 89% (89%) | 16% (13%) | 43% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (6%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (12%) | 77% (71%) | 53% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 90% (88%) | 23% (19%) | 47% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 57% (55%) | 85% (84%) | 14% (12%) | 42% (39%) | — (18%) | — (0%) | — (0%) | — (42%) | 71% (8%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (18%) | 43% (46%) | 15% (17%) | 86% (78%) | 58% (56%) | — (21%) | — (0%) | — (0%) | — (30%) | 29% (6%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 69% (69%) | 42% (42%) | 11% (13%) | 53% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 79% (10%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (5%) | 31% (32%) | 58% (58%) | 89% (77%) | 47% (45%) | — (0%) | — (0%) | — (0%) | — (1%) | 21% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (6%) | 81% (81%) | 9% (10%) | 46% (42%) | 47% (40%) | — (31%) | — (0%) | — (0%) | — (34%) | 79% (8%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 19% (20%) | 91% (90%) | 54% (48%) | 53% (55%) | — (6%) | — (0%) | — (0%) | — (9%) | 21% (3%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 48% (53%) | 48% (53%) | 0% (0%) | 39% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (7%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (5%) | 51% (47%) | 0% (0%) | 61% (53%) | 61% (58%) | — (0%) | — (0%) | — (0%) | — (0%) | 43% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (1%) | 4% (7%) | 16% (20%) | 86% (77%) | 56% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 7% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 1% (3%) | 53% (62%) | 13% (13%) | 42% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 14% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 14% (28%) | 67% (63%) | 17% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 13% (28%) | 24% (20%) | 59% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 75% | 1.07 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 85% | 1.02 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.97 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 69% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 63% | 0.98 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 61% | 1.15 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 72% | 1.09 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 80% | 89% | 1.12 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 74% | 86% | 1.16 |
| Premium (`ds_premium`) | saas (0.60) | 55% | 65% | 1.18 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 55% | 1.22 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 83% | 1.00 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 85% | 1.05 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 65% | 67% | 1.05 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 90% | 100% | 1.12 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 83% | 86% | 1.04 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 64% | 1.12 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 84% | 88% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 89% | 0.98 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 52% | 1.04 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.00 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 71% | 77% | 1.09 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 88% | 90% | 1.02 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.02 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 78% | 86% | 1.11 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.01 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 77% | 89% | 1.15 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 81% | 1.01 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 91% | 1.01 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 48% | 0.91 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 53% | 61% | 1.16 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 77% | 86% | 1.13 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 62% | 53% | 0.86 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 63% | 67% | 1.06 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 53% | 59% | 1.11 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/127 | 0/117 | 0/132 | 0/139 | — | — | — | — | 0/14 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/127 | 0/117 | 0/132 | 0/139 | — | — | — | — | 0/14 |
| Research everything | purchasedCount > 121 | naive | — | — | 119/127 **WARN** | 116/117 **WARN** | 132/132 **WARN** | 139/139 **WARN** | — | — | — | — | 14/14 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/127 | 0/117 | 0/132 | 0/139 | — | — | — | — | 0/14 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/127 | 0/117 | 0/132 | 0/139 | — | — | — | — | 0/14 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/127 | 0/117 | 0/132 | 0/139 | — | — | — | — | 0/14 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 14 | 7.0% | **WARN** (Hard decides) |

- WARN hardware: 94% of wins flagged "Research everything"
- WARN platform: 99% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 63.5% | 48.0% | OK | — |
| moonshot | 69.5% | 53.5% | OK | — |
| platform | 58.5% | 47.5% | OK | — |
| saas | 66.0% | 43.5% | OK | — |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 70 | 77.8% |
| hardware | archetype | hardware_premium | 110 | 57 | 51.8% |
| hardware | path | dominance | 59 | 59 | 100.0% |
| hardware | path | marketCap | 141 | 68 | 48.2% |
| hardware | pivoted | no | 59 | 59 | 100.0% |
| hardware | pivoted | yes | 141 | 68 | 48.2% |
| platform | archetype | platform_ads | 200 | 117 | 58.5% |
| platform | path | legacy | 45 | 44 | 97.8% |
| platform | path | marketCap | 155 | 73 | 47.1% |
| platform | pivoted | no | 45 | 44 | 97.8% |
| platform | pivoted | yes | 155 | 73 | 47.1% |
| saas | archetype | enterprise_saas | 200 | 132 | 66.0% |
| saas | path | legacy | 179 | 132 | 73.7% |
| saas | path | marketCap | 21 | 0 | 0.0% |
| saas | pivoted | no | 21 | 0 | 0.0% |
| saas | pivoted | yes | 179 | 132 | 73.7% |
| moonshot | archetype | ai_agi | 89 | 73 | 82.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 33 | 53.2% |
| moonshot | archetype | quantum_hardware | 49 | 33 | 67.3% |
| moonshot | path | marketCap | 188 | 139 | 73.9% |
| moonshot | path | moonshot | 12 | 0 | 0.0% |
| moonshot | pivoted | no | 12 | 0 | 0.0% |
| moonshot | pivoted | yes | 188 | 139 | 73.9% |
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
| probe-poach | archetype | hardware_mass | 101 | 7 | 6.9% |
| probe-poach | archetype | hardware_premium | 99 | 7 | 7.1% |
| probe-poach | path | dominance | 181 | 3 | 1.7% |
| probe-poach | path | marketCap | 19 | 11 | 57.9% |
| probe-poach | pivoted | no | 181 | 3 | 1.7% |
| probe-poach | pivoted | yes | 19 | 11 | 57.9% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.57 | 0.00 | 0.57 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 46% (0.26/yr), recession_hits 10% (0.06/yr), burnout_wave 7% (0.04/yr), landlord_power_bill 7% (0.04/yr), local_paper_story 7% (0.04/yr) |
| naive | 3.81 | 1.17 | 2.64 | 2.46 | 11% / 24% | 0.07 | 0.16 | star_poached 6% (0.16/yr), offsite_request 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.11/yr) |
| hardware | 5.68 | 3.00 | 2.67 | 2.68 | 9% / 15% | 0.06 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| platform | 5.90 | 2.81 | 3.09 | 3.09 | 7% / 11% | 0.03 | 0.19 | star_poached 6% (0.19/yr), outage_minor 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 4% (0.13/yr), security_breach 4% (0.13/yr) |
| saas | 5.70 | 2.89 | 2.81 | 2.80 | 7% / 24% | 0.01 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.59 | 2.68 | 2.91 | 2.92 | 8% / 15% | 0.01 | 0.18 | outage_minor 7% (0.20/yr), star_poached 6% (0.18/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.14/yr) |
| probe-garage | 1.32 | 0.00 | 1.32 | 1.33 | 15% / 21% | 0.07 | 0.00 | viral_hit 13% (0.18/yr), critical_bug 12% (0.16/yr), distribution_deal 9% (0.12/yr), bad_review 8% (0.11/yr), platform_policy_change 6% (0.07/yr) |
| probe-notree | 1.66 | 0.00 | 1.66 | 1.64 | 13% / 24% | 0.00 | 0.02 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), distribution_deal 8% (0.13/yr), era2_dawn 7% (0.12/yr), hiring_fair 7% (0.12/yr) |
| probe-spam | 1.37 | 0.00 | 1.37 | 1.35 | — | 0.01 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), distribution_deal 10% (0.13/yr), supplier_shortage 9% (0.12/yr), trade_show 7% (0.10/yr) |
| probe-money | 2.80 | 0.55 | 2.25 | 2.23 | 12% / 20% | 0.08 | 0.15 | viral_hit 7% (0.16/yr), star_poached 7% (0.15/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.12/yr) |
| probe-poach | 4.72 | 2.15 | 2.57 | 2.33 | 11% / 17% | 0.07 | 0.27 | star_poached 11% (0.27/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.10/yr) |
| all bots | 4.55 | 2.05 | 2.49 | 2.41 | 9% / 24% | 0.04 | 0.15 | viral_hit 6% (0.16/yr), star_poached 6% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 8 (1978) · 79% | 16 (1978) · 52% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,935 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 118 (1980) · 94% | 260 (1982) · 65% | 730 (1991) · 6% | 1252 (2001) · 5% | 1992 (2016) · 5% | 2608 (2027) · 5% | 158 | $6,036,471 | $33,569,780 | -$128,206 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2608 (2027) · 70% | 400 | $318,619,706,950 | $5,248,800,557,872 | $3,233,119,784,779 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1793 (2012) · 100% | 2608 (2027) · 85% | 400 | $756,903,185,488 | $11,661,152,574,761 | $5,132,426,508,722 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 232 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 90% | 1252 (2001) · 90% | 1999 (2016) · 90% | 2608 (2027) · 90% | 400 | $2,114,356,547,166 | $40,793,755,244,491 | $24,310,325,986,857 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 208 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 95% | 1252 (2001) · 94% | 1900 (2014) · 94% | 2529 (2026) · 94% | 400 | $1,637,767,628,705 | $23,977,844,194,790 | $15,187,878,820,822 |
| probe-garage | — | 4 (1978) · 100% | 649 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1556 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,360,073,735 | $1,031,650,070 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 248 (1982) · 28% | 260 (1982) · 67% | 730 (1991) · 3% | — | — | — | 5 | $213,221 | $1,414,985 | -$3,416 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $7,719 | $268,671 | -$584 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 53% | 1286 (2002) · 1% | — | — | 42 | $4,104,472 | $32,982,160 | -$126,804 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 73% | 260 (1982) · 63% | 730 (1991) · 11% | 1252 (2001) · 11% | 1773 (2011) · 11% | 2608 (2027) · 10% | 45 | $3,657,719 | $21,101,688 | -$98,356 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5583 | 0 | — |
| naive | 113570 | 0 | — |
| hardware | 6522934 | 0 | — |
| platform | 6090845 | 0 | — |
| saas | 6768775 | 0 | — |
| moonshot | 4913655 | 0 | — |
| probe-garage | 75664 | 0 | — |
| probe-notree | 19864 | 0 | — |
| probe-spam | 22580 | 0 | — |
| probe-money | 119316 | 0 | — |
| probe-poach | 337806 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3595215 ticks in 1569.2 s on 2 worker(s) → 713.3 ms of wall time per game, 2291 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 23.3 | 16.0 | 61.0 | 868.8 |
| naive | 406.6 | 237.5 | 734.2 | 841.1 |
| hardware | 3478.3 | 3556.8 | 4705.5 | 1156.4 |
| platform | 3666.6 | 3682.6 | 4832.8 | 1183.6 |
| saas | 3329.1 | 3596.5 | 4556.9 | 1083.9 |
| moonshot | 2666.7 | 2758.9 | 3647.3 | 881.3 |
| probe-garage | 1224.0 | 1239.1 | 1447.1 | 350.2 |
| probe-notree | 74.0 | 66.9 | 133.7 | 265.7 |
| probe-spam | 63.3 | 54.3 | 121.1 | 352.2 |
| probe-money | 314.0 | 295.0 | 566.2 | 415.1 |
| probe-poach | 426.5 | 111.1 | 3147.6 | 770.8 |

