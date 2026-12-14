# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 04c84ad · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `a18edd6e36025141` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 41%, platform 44%, moonshot 53%, hardware 54% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 13.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: hardware 54%; lead over #4 strategy: 13.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2970 (n=387 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 114, sold 86 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 363 (1984) | — | — | bankruptcy 186, fired 11, timeout 3 |
| hardware | strategy | 200 | 54.0% (47.1%–60.8%) | 108 / 92 | 3010 (2035) | 2478 (2025) | legacy 108 | timeout 91, fired 1 |
| platform | strategy | 200 | 44.0% (37.3%–50.9%) | 88 / 112 | 3495 (2044) | 2917 (2033) | legacy 88 | timeout 112 |
| saas | strategy | 200 | 40.5% (33.9%–47.4%) | 81 / 119 | 3380 (2042) | 3358 (2042) | marketCap 81 | timeout 70, bankruptcy 49 |
| moonshot | strategy | 200 | 52.5% (45.6%–59.3%) | 105 / 95 | 3202 (2039) | 3120 (2037) | moonshot 48, dominance 28, legacy 24, marketCap 5 | timeout 80, bankruptcy 14, fired 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 270 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 159 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 510 (1987) | — | — | bankruptcy 192, fired 8 |
| probe-poach | probe | 200 | 2.5% (1.1%–5.7%) | 5 / 195 | 154 (1980) | 2770 (2031) | legacy 5 | bankruptcy 192, timeout 3 |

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
| dominance | 28 | 3063 (2036) | moonshot 28 |
| legacy | 225 | 2768 (2031) | hardware 108, platform 88, moonshot 24, probe-poach 5 |
| marketCap | 86 | 3364 (2042) | saas 81, moonshot 5 |
| moonshot | 48 | 3168 (2038) | moonshot 48 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above today's bar ($46,500,000,000,000).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 4 | $476,968,191,337 | $397,096,712,967 | $589,697,496,728 | 0 (0.0%) |
| hardware | 121 | $5,428,015,025,173 | $3,913,049,573,735 | $7,602,293,174,387 | 0 (0.0%) |
| platform | 179 | $10,662,300,256,773 | $9,068,703,412,500 | $12,026,360,330,280 | 0 (0.0%) |
| saas | 151 | $46,563,378,203,633 | $41,784,796,604,166 | $47,464,515,326,300 | 81 (40.5%) |
| moonshot | 185 | $27,236,081,797,850 | $22,057,131,982,460 | $32,797,716,568,532 | 5 (2.5%) |
| probe-poach | 7 | $6,521,446,401,555 | $4,449,555,576,575 | $7,449,271,648,457 | 0 (0.0%) |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 108 | 5 | 87 (81%) | 4 | 85 (79%) | 28% | 76 (70%) |
| moonshot | 24 | 3 | 18 (75%) | 3 | 18 (75%) | 53% | 17 (71%) |
| platform | 88 | 6 | 88 (100%) | 2 | 55 (63%) | 62% | 73 (83%) |
| probe-poach | 5 | 0 | 2 (40%) | 0 | 2 (40%) | 0% | 2 (40%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 57 | 60.0% | legacy 57 | 2474 (2025) |
| hardware | Platform Ecosystem × Open Platform | 51 | 36 | 70.6% | legacy 36 | 2501 (2025) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 21 | 47.7% | legacy 21 | 2466 (2025) |
| hardware | Vertical Integration | 105 | 51 | 48.6% | legacy 51 | 2481 (2025) |
| hardware | Vertical Integration × Open Platform | 49 | 25 | 51.0% | legacy 25 | 2473 (2025) |
| hardware | Vertical Integration × Walled Garden | 56 | 26 | 46.4% | legacy 26 | 2767 (2031) |
| platform | Platform Ecosystem | 200 | 88 | 44.0% | legacy 88 | 2917 (2033) |
| platform | Platform Ecosystem × Open Platform | 177 | 83 | 46.9% | legacy 83 | 2912 (2033) |
| platform | Platform Ecosystem × Walled Garden | 23 | 5 | 21.7% | legacy 5 | 3061 (2036) |
| saas | Platform Ecosystem | 112 | 61 | 54.5% | marketCap 61 | 3351 (2042) |
| saas | Platform Ecosystem × Open Platform | 14 | 9 | 64.3% | marketCap 9 | 3300 (2041) |
| saas | Platform Ecosystem × Walled Garden | 44 | 23 | 52.3% | marketCap 23 | 3352 (2042) |
| saas | Platform Ecosystem × none | 54 | 29 | 53.7% | marketCap 29 | 3358 (2042) |
| saas | Vertical Integration | 39 | 20 | 51.3% | marketCap 20 | 3391 (2042) |
| saas | Vertical Integration × Open Platform | 9 | 8 | 88.9% | marketCap 8 | 3391 (2042) |
| saas | Vertical Integration × Walled Garden | 15 | 6 | 40.0% | marketCap 6 | 3352 (2042) |
| saas | Vertical Integration × none | 15 | 6 | 40.0% | marketCap 6 | 3387 (2042) |
| saas | none | 49 | 0 | 0.0% | — | — |
| saas | none × none | 49 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 52 | 47.7% | moonshot 25, dominance 21, legacy 5, marketCap 1 | 3155 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 44 | 24 | 54.5% | moonshot 12, dominance 11, legacy 1 | 3125 (2037) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 11 | 36.7% | dominance 5, moonshot 4, legacy 2 | 3160 (2038) |
| moonshot | Platform Ecosystem × none | 35 | 17 | 48.6% | moonshot 9, dominance 5, legacy 2, marketCap 1 | 3168 (2038) |
| moonshot | Vertical Integration | 79 | 53 | 67.1% | moonshot 23, legacy 19, dominance 7, marketCap 4 | 2995 (2035) |
| moonshot | Vertical Integration × Open Platform | 39 | 26 | 66.7% | legacy 12, moonshot 8, dominance 4, marketCap 2 | 2999 (2035) |
| moonshot | Vertical Integration × Walled Garden | 15 | 8 | 53.3% | moonshot 7, dominance 1 | 3158 (2038) |
| moonshot | Vertical Integration × none | 25 | 19 | 76.0% | moonshot 8, legacy 7, dominance 2, marketCap 2 | 2928 (2034) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 114 (57%) | — | 86 (43%) | — | 114 (57.0%, 29 (1978)) |
| naive | 186 (93%) | 11 (6%) | — | 3 (2%) | 186 (93.0%, 354 (1984)) |
| hardware | — | 1 (1%) | — | 91 (99%) | — |
| platform | — | — | — | 112 (100%) | — |
| saas | 49 (41%) | — | — | 70 (59%) | 49 (24.5%, 438 (1986)) |
| moonshot | 14 (15%) | 1 (1%) | — | 80 (84%) | 13 (6.5%, 494 (1987)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 270 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 159 (1981)) |
| probe-money | 192 (96%) | 8 (4%) | — | — | 172 (86.0%, 491 (1987)) |
| probe-poach | 192 (98%) | — | — | 3 (2%) | 192 (96.0%, 151 (1980)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 74% (71%) | 12% (17%) | 35% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 26% (30%) | 88% (83%) | 65% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (60%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 53% (55%) | 83% (83%) | 5% (7%) | 33% (41%) | — (52%) | — (0%) | — (2%) | — (44%) | 40% (35%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (67%) | 47% (45%) | 17% (17%) | 95% (94%) | 67% (57%) | — (48%) | — (0%) | — (2%) | — (56%) | 60% (35%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 15% (14%) | 64% (51%) | 79% (82%) | — (5%) | — (0%) | — (0%) | — (9%) | 0% (3%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (67%) | 71% (70%) | 19% (21%) | 33% (36%) | 21% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 80% (43%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 18% (21%) | 66% (65%) | 2% (11%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 20% (12%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (2%) | 47% (53%) | 0% (0%) | 25% (20%) | 50% (40%) | — (3%) | — (0%) | — (0%) | — (38%) | 60% (11%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (10%) | 53% (48%) | 100% (100%) | 75% (56%) | 50% (55%) | — (2%) | — (0%) | — (0%) | — (25%) | 40% (13%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (57%) | 44% (42%) | 67% (66%) | 9% (8%) | 37% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 60% (12%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 56% (58%) | 33% (34%) | 91% (68%) | 63% (57%) | — (0%) | — (0%) | — (0%) | — (21%) | 40% (15%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 75% (76%) | 100% (100%) | 10% (16%) | 32% (36%) | — (30%) | — (0%) | — (0%) | — (31%) | 100% (20%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (57%) | 25% (25%) | 0% (0%) | 90% (63%) | 68% (60%) | — (12%) | — (0%) | — (0%) | — (14%) | 0% (7%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 68% (45%) | 44% (44%) | — (2%) | — (0%) | — (0%) | — (42%) | 80% (16%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 18% (17%) | 20% (13%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (35%) | 20% (8%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (59%) | 0% (0%) | 82% (83%) | 12% (19%) | 56% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 13% (13%) | 14% (8%) | 88% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (57%) | 100% (100%) | 88% (88%) | 86% (72%) | 12% (19%) | — (0%) | — (0%) | — (0%) | — (19%) | 100% (32%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 50% (51%) | 0% (0%) | 68% (57%) | 28% (27%) | — (0%) | — (0%) | — (0%) | — (14%) | 20% (15%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (59%) | 50% (50%) | 100% (100%) | 32% (26%) | 72% (72%) | — (0%) | — (0%) | — (0%) | — (18%) | 80% (15%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (3%) | 0% (0%) | 100% (100%) | 0% (0%) | 52% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 31% (33%) | 0% (0%) | 100% (76%) | 48% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 40% (3%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (1%) | 53% (52%) | 0% (0%) | 21% (14%) | 90% (84%) | — (0%) | — (0%) | — (0%) | — (2%) | 60% (3%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 47% (48%) | 61% (57%) | 21% (27%) | 10% (10%) | — (1%) | — (0%) | — (0%) | — (1%) | 40% (2%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (2%) | 43% (47%) | 7% (10%) | 12% (7%) | 88% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 20% (2%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 37% (38%) | 92% (90%) | 88% (69%) | 12% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 80% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 44% (50%) | 6% (12%) | 36% (30%) | 18% (23%) | — (0%) | — (0%) | — (0%) | — (0%) | 80% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 56% (50%) | 94% (89%) | 21% (12%) | 48% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 20% (2%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (11%) | 84% (62%) | 53% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 82% (85%) | 16% (14%) | 47% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 52% (55%) | 86% (84%) | 16% (10%) | 43% (38%) | — (1%) | — (0%) | — (0%) | — (21%) | 40% (2%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (15%) | 48% (46%) | 14% (17%) | 84% (66%) | 57% (56%) | — (0%) | — (0%) | — (0%) | — (17%) | 60% (3%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 69% (69%) | 43% (42%) | 17% (13%) | 52% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 40% (3%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (3%) | 31% (32%) | 57% (58%) | 83% (63%) | 48% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 60% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (3%) | 80% (81%) | 7% (10%) | 44% (34%) | 46% (38%) | — (1%) | — (0%) | — (0%) | — (18%) | 100% (4%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 20% (20%) | 93% (90%) | 56% (42%) | 54% (56%) | — (0%) | — (0%) | — (0%) | — (6%) | 0% (1%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 50% (53%) | 59% (53%) | 0% (0%) | 38% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (4%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (2%) | 49% (47%) | 0% (0%) | 60% (43%) | 62% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 1% (5%) | 18% (20%) | 81% (64%) | 55% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 57% (68%) | 12% (10%) | 38% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 20% (33%) | 46% (33%) | 21% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 15% (38%) | 16% (10%) | 58% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 74% | 1.05 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 83% | 1.00 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 95% | 1.02 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.03 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 66% | 1.02 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 47% | 0.90 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 67% | 1.02 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 68% | 91% | 1.34 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 63% | 90% | 1.44 |
| Premium (`ds_premium`) | saas (0.60) | 45% | 68% | 1.53 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.05 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 82% | 0.99 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 88% | 1.13 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 57% | 68% | 1.18 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 76% | 100% | 1.32 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 84% | 90% | 1.07 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 61% | 1.08 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 83% | 88% | 1.06 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 92% | 1.02 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 44% | 0.87 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 94% | 1.07 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 62% | 84% | 1.35 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 85% | 82% | 0.96 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 86% | 1.03 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 66% | 84% | 1.27 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.01 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 63% | 83% | 1.31 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 93% | 1.04 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 50% | 0.95 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 43% | 60% | 1.42 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 64% | 81% | 1.28 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 68% | 57% | 0.84 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 33% | 46% | 1.41 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 51% | 58% | 1.14 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/108 | 0/88 | 0/81 | 0/105 | — | — | — | — | 0/5 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/108 | 0/88 | 0/81 | 0/105 | — | — | — | — | 0/5 |
| Research everything | purchasedCount > 121 | naive | — | — | 69/108 **WARN** | 79/88 **WARN** | 81/81 **WARN** | 105/105 **WARN** | — | — | — | — | 5/5 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/108 | 0/88 | 0/81 | 0/105 | — | — | — | — | 0/5 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/108 | 0/88 | 0/81 | 0/105 | — | — | — | — | 0/5 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/108 | 0/88 | 0/81 | 0/105 | — | — | — | — | 0/5 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 5 | 2.5% | OK |

- WARN hardware: 64% of wins flagged "Research everything"
- WARN platform: 90% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 54.0% | NO DATA | no Normal run saved |
| moonshot | — | 52.5% | NO DATA | no Normal run saved |
| platform | — | 44.0% | NO DATA | no Normal run saved |
| saas | — | 40.5% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 51 | 56.7% |
| hardware | archetype | hardware_premium | 110 | 57 | 51.8% |
| hardware | path | dominance | 77 | 77 | 100.0% |
| hardware | path | marketCap | 123 | 31 | 25.2% |
| hardware | pivoted | no | 77 | 77 | 100.0% |
| hardware | pivoted | yes | 123 | 31 | 25.2% |
| platform | archetype | platform_ads | 200 | 88 | 44.0% |
| platform | path | legacy | 24 | 24 | 100.0% |
| platform | path | marketCap | 176 | 64 | 36.4% |
| platform | pivoted | no | 24 | 24 | 100.0% |
| platform | pivoted | yes | 176 | 64 | 36.4% |
| saas | archetype | enterprise_saas | 200 | 81 | 40.5% |
| saas | path | legacy | 151 | 81 | 53.6% |
| saas | path | marketCap | 49 | 0 | 0.0% |
| saas | pivoted | no | 49 | 0 | 0.0% |
| saas | pivoted | yes | 151 | 81 | 53.6% |
| moonshot | archetype | ai_agi | 89 | 64 | 71.9% |
| moonshot | archetype | ai_scale_fusion | 62 | 24 | 38.7% |
| moonshot | archetype | quantum_hardware | 49 | 17 | 34.7% |
| moonshot | path | marketCap | 185 | 105 | 56.8% |
| moonshot | path | moonshot | 15 | 0 | 0.0% |
| moonshot | pivoted | no | 15 | 0 | 0.0% |
| moonshot | pivoted | yes | 185 | 105 | 56.8% |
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
| probe-poach | archetype | hardware_premium | 99 | 4 | 4.0% |
| probe-poach | path | dominance | 193 | 1 | 0.5% |
| probe-poach | path | marketCap | 7 | 4 | 57.1% |
| probe-poach | pivoted | no | 193 | 1 | 0.5% |
| probe-poach | pivoted | yes | 7 | 4 | 57.1% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.44 | 0.00 | 0.44 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 42% (0.18/yr), recession_hits 29% (0.13/yr), burnout_wave 11% (0.05/yr), bank_manager_visit 5% (0.02/yr), rival_acquisition_offer 5% (0.02/yr) |
| naive | 3.41 | 0.62 | 2.79 | 2.69 | 12% / 18% | 0.08 | 0.20 | star_poached 7% (0.20/yr), viral_hit 6% (0.16/yr), hiring_fair 6% (0.15/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.14/yr) |
| hardware | 5.85 | 3.00 | 2.85 | 2.81 | 9% / 17% | 0.08 | 0.27 | star_poached 10% (0.27/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.27 | 2.95 | 3.33 | 3.33 | 8% / 12% | 0.04 | 0.25 | star_poached 8% (0.25/yr), outage_minor 6% (0.19/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 5.84 | 2.86 | 2.98 | 2.96 | 8% / 24% | 0.02 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.14/yr), platform_policy_change 4% (0.13/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.93 | 2.77 | 3.16 | 3.15 | 8% / 19% | 0.02 | 0.22 | outage_minor 7% (0.23/yr), star_poached 7% (0.22/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), outage_major 4% (0.13/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.41 | 15% / 23% | 0.12 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 13% (0.18/yr), bad_review 9% (0.12/yr), distribution_deal 9% (0.12/yr), patent_suit 8% (0.12/yr) |
| probe-notree | 1.73 | 0.00 | 1.73 | 1.71 | 16% / 20% | 0.00 | 0.01 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), supplier_shortage 8% (0.13/yr), era2_dawn 7% (0.11/yr), distribution_deal 6% (0.11/yr) |
| probe-spam | 1.51 | 0.00 | 1.51 | 1.49 | — | 0.00 | 0.01 | critical_bug 15% (0.23/yr), viral_hit 10% (0.14/yr), supplier_shortage 9% (0.14/yr), bad_review 9% (0.14/yr), distribution_deal 8% (0.11/yr) |
| probe-money | 2.75 | 0.37 | 2.37 | 2.30 | 12% / 25% | 0.11 | 0.16 | viral_hit 7% (0.17/yr), star_poached 7% (0.16/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.15/yr), supplier_shortage 6% (0.13/yr) |
| probe-poach | 4.02 | 1.41 | 2.62 | 2.31 | 15% / 29% | 0.09 | 0.31 | star_poached 12% (0.31/yr), critical_bug 6% (0.16/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), supplier_shortage 5% (0.13/yr) |
| all bots | 4.73 | 2.06 | 2.67 | 2.54 | 10% / 29% | 0.06 | 0.18 | star_poached 7% (0.18/yr), viral_hit 6% (0.15/yr), critical_bug 6% (0.15/yr), bad_review 4% (0.10/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 66% | 15 (1978) · 53% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,616 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 95% | 260 (1982) · 60% | 730 (1991) · 4% | 1252 (2001) · 3% | 2016 (2016) · 2% | 2608 (2027) · 2% | 161 | $5,735,928 | $31,757,201 | -$77,741 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 134 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1792 (2012) · 100% | 2608 (2027) · 62% | 400 | $277,114,843,026 | $4,733,105,640,108 | $2,854,131,330,891 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1821 (2012) · 100% | 2608 (2027) · 90% | 400 | $813,861,928,748 | $11,132,200,144,489 | $7,385,931,388,237 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 206 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 76% | 1252 (2001) · 76% | 1978 (2015) · 76% | 2608 (2027) · 76% | 400 | $2,408,367,829,473 | $46,315,138,878,762 | $28,494,148,116,507 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 185 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 94% | 1894 (2014) · 93% | 2501 (2025) · 93% | 400 | $2,054,866,299,326 | $27,492,995,204,605 | $18,266,392,206,541 |
| probe-garage | — | 4 (1978) · 100% | 783 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1462 (2006) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,335,134,355 | $1,038,583,902 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 242 (1982) · 24% | 260 (1982) · 68% | 730 (1991) · 2% | — | — | — | 4 | $182,690 | $1,180,885 | -$2,102 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 7% | — | — | — | — | 2 | $7,960 | $259,311 | -$595 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 156 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 28% | — | — | — | 39 | $3,009,381 | $24,554,723 | -$74,878 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 48% | 260 (1982) · 36% | 730 (1991) · 4% | 1252 (2001) · 4% | 1773 (2011) · 4% | 2608 (2027) · 4% | 12 | $611,222 | $3,436,875 | -$12,790 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4827 | 0 | — |
| naive | 89447 | 0 | — |
| hardware | 6390283 | 0 | — |
| platform | 6592367 | 0 | — |
| saas | 6057934 | 0 | — |
| moonshot | 5320014 | 0 | — |
| probe-garage | 82660 | 0 | — |
| probe-notree | 19682 | 0 | — |
| probe-spam | 20423 | 0 | — |
| probe-money | 89951 | 0 | — |
| probe-poach | 145334 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3450801 ticks in 3079.9 s on 2 worker(s) → 1400.0 ms of wall time per game, 1120 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 53.8 | 42.0 | 139.0 | 2374.3 |
| naive | 1185.5 | 737.6 | 2573.7 | 2924.7 |
| hardware | 7667.0 | 7388.8 | 11335.7 | 2567.6 |
| platform | 8370.9 | 8480.2 | 10916.8 | 2586.4 |
| saas | 5159.6 | 5888.4 | 9048.8 | 1916.6 |
| moonshot | 5138.9 | 5291.6 | 7403.2 | 1681.5 |
| probe-garage | 2193.8 | 2198.3 | 2809.5 | 627.7 |
| probe-notree | 153.4 | 142.1 | 307.9 | 529.3 |
| probe-spam | 94.8 | 86.1 | 179.9 | 567.2 |
| probe-money | 437.3 | 369.6 | 883.6 | 713.4 |
| probe-poach | 284.5 | 84.6 | 297.2 | 979.8 |

