# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 8d641c6 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `9674f6b022fe9a87` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 44%, platform 48%, hardware 48%, moonshot 54% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 10.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 54%; lead over #4 strategy: 10.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3019 (n=392 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 23 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 363 (1984) | — | — | bankruptcy 186, fired 11, timeout 3 |
| hardware | strategy | 200 | 48.0% (41.2%–54.9%) | 96 / 104 | 3495 (2044) | 2531 (2026) | legacy 96 | timeout 104 |
| platform | strategy | 200 | 47.5% (40.7%–54.4%) | 95 / 105 | 3495 (2044) | 2866 (2032) | legacy 95 | timeout 105 |
| saas | strategy | 200 | 43.5% (36.8%–50.4%) | 87 / 113 | 3382 (2042) | 3363 (2042) | marketCap 87 | timeout 64, bankruptcy 49 |
| moonshot | strategy | 200 | 53.5% (46.6%–60.3%) | 107 / 93 | 3255 (2040) | 3167 (2038) | moonshot 60, legacy 21, dominance 15, marketCap 11 | timeout 78, bankruptcy 14, fired 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 270 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 159 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 510 (1987) | — | — | bankruptcy 192, fired 8 |
| probe-poach | probe | 200 | 3.5% (1.7%–7.0%) | 7 / 193 | 154 (1980) | 2715 (2030) | legacy 7 | bankruptcy 193 |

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
| dominance | 15 | 3071 (2036) | moonshot 15 |
| legacy | 219 | 2783 (2031) | hardware 96, platform 95, moonshot 21, probe-poach 7 |
| marketCap | 98 | 3365 (2042) | saas 87, moonshot 11 |
| moonshot | 60 | 3172 (2038) | moonshot 60 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above today's bar ($38,400,000,000,000).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 4 | $476,968,191,337 | $397,096,712,967 | $589,697,496,728 | 0 (0.0%) |
| hardware | 138 | $5,038,059,167,986 | $3,425,556,251,487 | $7,785,440,069,702 | 0 (0.0%) |
| platform | 171 | $10,366,469,449,188 | $9,016,776,834,006 | $11,818,470,294,422 | 0 (0.0%) |
| saas | 151 | $38,520,759,325,549 | $34,449,034,473,050 | $38,921,429,389,807 | 87 (43.5%) |
| moonshot | 185 | $21,613,334,842,571 | $17,674,586,551,258 | $28,796,122,555,368 | 11 (5.5%) |
| probe-poach | 5 | $6,049,932,341,102 | $4,987,716,337,876 | $7,136,935,349,788 | 0 (0.0%) |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 96 | 4.5 | 71 (74%) | 3 | 70 (73%) | 25% | 59 (61%) |
| moonshot | 21 | 2 | 14 (67%) | 2 | 14 (67%) | 53% | 13 (62%) |
| platform | 95 | 6 | 95 (100%) | 2 | 54 (57%) | 68% | 84 (88%) |
| probe-poach | 7 | 3 | 4 (57%) | 2 | 4 (57%) | 29% | 3 (43%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 54 | 56.8% | legacy 54 | 2474 (2025) |
| hardware | Platform Ecosystem × Open Platform | 51 | 37 | 72.5% | legacy 37 | 2509 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 17 | 38.6% | legacy 17 | 2422 (2024) |
| hardware | Vertical Integration | 105 | 42 | 40.0% | legacy 42 | 2774 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 16 | 32.7% | legacy 16 | 2536 (2026) |
| hardware | Vertical Integration × Walled Garden | 56 | 26 | 46.4% | legacy 26 | 2792 (2031) |
| platform | Platform Ecosystem | 200 | 95 | 47.5% | legacy 95 | 2866 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 88 | 49.7% | legacy 88 | 2858 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 7 | 30.4% | legacy 7 | 3017 (2035) |
| saas | Platform Ecosystem | 112 | 66 | 58.9% | marketCap 66 | 3365 (2042) |
| saas | Platform Ecosystem × Open Platform | 14 | 10 | 71.4% | marketCap 10 | 3304 (2041) |
| saas | Platform Ecosystem × Walled Garden | 44 | 23 | 52.3% | marketCap 23 | 3378 (2042) |
| saas | Platform Ecosystem × none | 54 | 33 | 61.1% | marketCap 33 | 3378 (2042) |
| saas | Vertical Integration | 39 | 21 | 53.8% | marketCap 21 | 3352 (2042) |
| saas | Vertical Integration × Open Platform | 9 | 6 | 66.7% | marketCap 6 | 3385 (2042) |
| saas | Vertical Integration × Walled Garden | 14 | 8 | 57.1% | marketCap 8 | 3352 (2042) |
| saas | Vertical Integration × none | 16 | 7 | 43.8% | marketCap 7 | 3352 (2042) |
| saas | none | 49 | 0 | 0.0% | — | — |
| saas | none × none | 49 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 54 | 49.5% | moonshot 35, dominance 8, legacy 6, marketCap 5 | 3180 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 44 | 19 | 43.2% | moonshot 11, dominance 4, legacy 3, marketCap 1 | 3176 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 16 | 53.3% | moonshot 11, legacy 2, marketCap 2, dominance 1 | 3184 (2039) |
| moonshot | Platform Ecosystem × none | 35 | 19 | 54.3% | moonshot 13, dominance 3, marketCap 2, legacy 1 | 3188 (2039) |
| moonshot | Vertical Integration | 79 | 53 | 67.1% | moonshot 25, legacy 15, dominance 7, marketCap 6 | 3108 (2037) |
| moonshot | Vertical Integration × Open Platform | 39 | 24 | 61.5% | moonshot 11, legacy 9, dominance 2, marketCap 2 | 3025 (2035) |
| moonshot | Vertical Integration × Walled Garden | 15 | 9 | 60.0% | moonshot 5, dominance 3, marketCap 1 | 3168 (2038) |
| moonshot | Vertical Integration × none | 25 | 20 | 80.0% | moonshot 9, legacy 6, marketCap 3, dominance 2 | 3148 (2038) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — | 121 (60.5%, 29 (1978)) |
| naive | 186 (93%) | 11 (6%) | — | 3 (2%) | 186 (93.0%, 354 (1984)) |
| hardware | — | — | — | 104 (100%) | — |
| platform | — | — | — | 105 (100%) | — |
| saas | 49 (43%) | — | — | 64 (57%) | 49 (24.5%, 438 (1986)) |
| moonshot | 14 (15%) | 1 (1%) | — | 78 (84%) | 13 (6.5%, 494 (1987)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 270 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 159 (1981)) |
| probe-money | 192 (96%) | 8 (4%) | — | — | 172 (86.0%, 491 (1987)) |
| probe-poach | 193 (100%) | — | — | — | 193 (96.5%, 151 (1980)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 76% (71%) | 17% (17%) | 35% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 24% (30%) | 83% (83%) | 65% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (60%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 50% (55%) | 85% (83%) | 3% (7%) | 38% (41%) | — (52%) | — (0%) | — (2%) | — (44%) | 29% (35%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (67%) | 50% (45%) | 15% (17%) | 97% (94%) | 62% (57%) | — (48%) | — (0%) | — (2%) | — (56%) | 71% (35%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 17% (14%) | 55% (51%) | 82% (82%) | — (5%) | — (0%) | — (0%) | — (9%) | 0% (3%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (67%) | 70% (70%) | 17% (21%) | 40% (36%) | 18% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 57% (43%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 19% (21%) | 66% (65%) | 5% (11%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 43% (12%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (2%) | 44% (53%) | 0% (0%) | 24% (20%) | 50% (40%) | — (3%) | — (0%) | — (0%) | — (38%) | 57% (11%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (10%) | 56% (48%) | 100% (100%) | 76% (56%) | 50% (55%) | — (2%) | — (0%) | — (0%) | — (25%) | 43% (13%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (57%) | 49% (42%) | 65% (66%) | 9% (8%) | 37% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 43% (11%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 51% (58%) | 35% (34%) | 91% (68%) | 63% (57%) | — (0%) | — (0%) | — (0%) | — (21%) | 57% (15%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 76% (76%) | 100% (100%) | 11% (16%) | 38% (36%) | — (30%) | — (0%) | — (0%) | — (31%) | 100% (20%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (57%) | 24% (25%) | 0% (0%) | 89% (63%) | 62% (60%) | — (12%) | — (0%) | — (0%) | — (14%) | 0% (7%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 48% (55%) | 0% (0%) | 67% (45%) | 47% (44%) | — (2%) | — (0%) | — (0%) | — (42%) | 71% (16%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 52% (45%) | 19% (17%) | 18% (13%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (35%) | 29% (8%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (59%) | 0% (0%) | 81% (83%) | 15% (19%) | 53% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 16% (13%) | 13% (8%) | 83% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (57%) | 100% (100%) | 84% (88%) | 87% (72%) | 17% (19%) | — (0%) | — (0%) | — (0%) | — (19%) | 100% (32%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 56% (51%) | 0% (0%) | 68% (57%) | 25% (27%) | — (0%) | — (0%) | — (0%) | — (14%) | 29% (14%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (59%) | 44% (50%) | 100% (100%) | 32% (26%) | 75% (72%) | — (0%) | — (0%) | — (0%) | — (18%) | 71% (15%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (3%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 31% (32%) | 0% (0%) | 100% (76%) | 38% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (2%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (1%) | 54% (52%) | 0% (0%) | 17% (14%) | 90% (84%) | — (0%) | — (0%) | — (0%) | — (2%) | 57% (2%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 46% (48%) | 63% (57%) | 23% (27%) | 10% (10%) | — (1%) | — (0%) | — (0%) | — (1%) | 43% (2%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (2%) | 45% (47%) | 11% (10%) | 8% (7%) | 89% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 29% (1%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 40% (42%) | 89% (91%) | 92% (69%) | 11% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 71% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 45% (50%) | 7% (12%) | 36% (29%) | 23% (23%) | — (0%) | — (0%) | — (0%) | — (0%) | 71% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 55% (50%) | 93% (89%) | 18% (12%) | 40% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 29% (1%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (11%) | 84% (62%) | 56% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 78% (84%) | 16% (14%) | 44% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 56% (55%) | 80% (84%) | 16% (10%) | 40% (38%) | — (1%) | — (0%) | — (0%) | — (21%) | 43% (2%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (15%) | 44% (46%) | 20% (17%) | 84% (66%) | 60% (56%) | — (0%) | — (0%) | — (0%) | — (17%) | 57% (3%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 69% (69%) | 38% (42%) | 17% (13%) | 50% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 57% (2%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (3%) | 31% (32%) | 62% (58%) | 83% (63%) | 50% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 43% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (3%) | 79% (81%) | 9% (10%) | 48% (34%) | 39% (38%) | — (1%) | — (0%) | — (0%) | — (18%) | 100% (4%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 21% (20%) | 91% (90%) | 52% (42%) | 61% (56%) | — (0%) | — (0%) | — (0%) | — (6%) | 0% (0%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 47% (53%) | 56% (53%) | 0% (0%) | 43% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (4%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (2%) | 53% (47%) | 0% (0%) | 53% (43%) | 57% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (2%) | 18% (19%) | 84% (64%) | 50% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 29% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 48% (63%) | 11% (10%) | 40% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 14% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 21% (33%) | 32% (25%) | 19% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 12% (35%) | 17% (12%) | 54% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 76% | 1.08 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 85% | 1.03 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.03 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 82% | 1.00 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 66% | 1.03 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 44% | 0.83 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 65% | 0.99 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 68% | 91% | 1.34 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 63% | 89% | 1.42 |
| Premium (`ds_premium`) | saas (0.60) | 45% | 67% | 1.50 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 52% | 1.16 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 81% | 0.98 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 83% | 1.07 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 57% | 68% | 1.18 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 76% | 100% | 1.32 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 84% | 90% | 1.07 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 63% | 1.11 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 83% | 89% | 1.08 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 89% | 0.99 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 45% | 0.90 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 93% | 1.05 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 62% | 84% | 1.35 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 84% | 78% | 0.93 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 80% | 0.96 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 66% | 84% | 1.27 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.00 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 63% | 83% | 1.31 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 79% | 0.98 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 91% | 1.01 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 47% | 0.88 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 43% | 53% | 1.24 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 64% | 84% | 1.32 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 63% | 48% | 0.77 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 25% | 32% | 1.29 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 51% | 54% | 1.07 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/96 | 0/95 | 0/87 | 0/107 | — | — | — | — | 0/7 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/96 | 0/95 | 0/87 | 0/107 | — | — | — | — | 0/7 |
| Research everything | purchasedCount > 121 | naive | — | — | 62/96 **WARN** | 86/95 **WARN** | 87/87 **WARN** | 107/107 **WARN** | — | — | — | — | 7/7 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/96 | 0/95 | 0/87 | 0/107 | — | — | — | — | 0/7 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/96 | 0/95 | 0/87 | 0/107 | — | — | — | — | 0/7 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/96 | 0/95 | 0/87 | 0/107 | — | — | — | — | 0/7 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 7 | 3.5% | OK |

- WARN hardware: 65% of wins flagged "Research everything"
- WARN platform: 91% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 48.0% | NO DATA | no Normal run saved |
| moonshot | — | 53.5% | NO DATA | no Normal run saved |
| platform | — | 47.5% | NO DATA | no Normal run saved |
| saas | — | 43.5% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 50 | 55.6% |
| hardware | archetype | hardware_premium | 110 | 46 | 41.8% |
| hardware | path | dominance | 61 | 61 | 100.0% |
| hardware | path | marketCap | 139 | 35 | 25.2% |
| hardware | pivoted | no | 61 | 61 | 100.0% |
| hardware | pivoted | yes | 139 | 35 | 25.2% |
| platform | archetype | platform_ads | 200 | 95 | 47.5% |
| platform | path | legacy | 33 | 33 | 100.0% |
| platform | path | marketCap | 167 | 62 | 37.1% |
| platform | pivoted | no | 33 | 33 | 100.0% |
| platform | pivoted | yes | 167 | 62 | 37.1% |
| saas | archetype | enterprise_saas | 200 | 87 | 43.5% |
| saas | path | legacy | 151 | 87 | 57.6% |
| saas | path | marketCap | 49 | 0 | 0.0% |
| saas | pivoted | no | 49 | 0 | 0.0% |
| saas | pivoted | yes | 151 | 87 | 57.6% |
| moonshot | archetype | ai_agi | 89 | 60 | 67.4% |
| moonshot | archetype | ai_scale_fusion | 62 | 23 | 37.1% |
| moonshot | archetype | quantum_hardware | 49 | 24 | 49.0% |
| moonshot | path | marketCap | 185 | 107 | 57.8% |
| moonshot | path | moonshot | 15 | 0 | 0.0% |
| moonshot | pivoted | no | 15 | 0 | 0.0% |
| moonshot | pivoted | yes | 185 | 107 | 57.8% |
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
| probe-poach | archetype | hardware_premium | 99 | 5 | 5.1% |
| probe-poach | path | dominance | 195 | 2 | 1.0% |
| probe-poach | path | marketCap | 5 | 5 | 100.0% |
| probe-poach | pivoted | no | 195 | 2 | 1.0% |
| probe-poach | pivoted | yes | 5 | 5 | 100.0% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.65 | 0.00 | 0.65 | 0.80 | — | 0.00 | 0.00 | angel_cold_call 45% (0.29/yr), recession_hits 33% (0.22/yr), bank_manager_visit 5% (0.03/yr), rival_acquisition_offer 5% (0.03/yr), engineer_outside_offer 3% (0.02/yr) |
| naive | 3.41 | 0.62 | 2.79 | 2.69 | 12% / 18% | 0.08 | 0.20 | star_poached 7% (0.20/yr), viral_hit 6% (0.16/yr), hiring_fair 6% (0.15/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.14/yr) |
| hardware | 5.89 | 3.03 | 2.86 | 2.84 | 9% / 16% | 0.09 | 0.27 | star_poached 9% (0.27/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| platform | 6.26 | 2.94 | 3.32 | 3.32 | 8% / 12% | 0.04 | 0.25 | star_poached 8% (0.25/yr), outage_minor 6% (0.19/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 5.82 | 2.86 | 2.96 | 2.95 | 8% / 24% | 0.02 | 0.22 | star_poached 7% (0.22/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.94 | 2.77 | 3.17 | 3.15 | 8% / 19% | 0.01 | 0.22 | outage_minor 7% (0.23/yr), star_poached 7% (0.22/yr), critical_bug 5% (0.14/yr), viral_hit 5% (0.14/yr), outage_major 4% (0.14/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.41 | 15% / 23% | 0.12 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 13% (0.18/yr), bad_review 9% (0.12/yr), distribution_deal 9% (0.12/yr), patent_suit 8% (0.12/yr) |
| probe-notree | 1.73 | 0.00 | 1.73 | 1.71 | 16% / 20% | 0.00 | 0.01 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), supplier_shortage 8% (0.13/yr), era2_dawn 7% (0.11/yr), distribution_deal 6% (0.11/yr) |
| probe-spam | 1.51 | 0.00 | 1.51 | 1.49 | — | 0.00 | 0.01 | critical_bug 15% (0.23/yr), viral_hit 10% (0.14/yr), supplier_shortage 9% (0.14/yr), bad_review 9% (0.14/yr), distribution_deal 8% (0.11/yr) |
| probe-money | 2.75 | 0.37 | 2.37 | 2.30 | 12% / 25% | 0.11 | 0.16 | viral_hit 7% (0.17/yr), star_poached 7% (0.16/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.15/yr), supplier_shortage 6% (0.13/yr) |
| probe-poach | 3.76 | 1.19 | 2.57 | 2.31 | 14% / 29% | 0.10 | 0.29 | star_poached 11% (0.29/yr), critical_bug 6% (0.15/yr), hiring_fair 5% (0.14/yr), viral_hit 5% (0.13/yr), supplier_shortage 5% (0.13/yr) |
| all bots | 4.73 | 2.07 | 2.67 | 2.54 | 10% / 29% | 0.06 | 0.18 | star_poached 7% (0.18/yr), viral_hit 6% (0.15/yr), critical_bug 6% (0.15/yr), hiring_fair 4% (0.10/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,796 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 95% | 260 (1982) · 60% | 730 (1991) · 4% | 1252 (2001) · 3% | 2016 (2016) · 2% | 2608 (2027) · 2% | 161 | $5,735,928 | $31,757,201 | -$77,741 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 134 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1792 (2012) · 100% | 2608 (2027) · 69% | 400 | $247,745,986,383 | $3,850,804,943,956 | $2,817,959,869,168 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1821 (2012) · 100% | 2608 (2027) · 86% | 400 | $738,588,655,558 | $10,736,477,558,915 | $7,138,508,898,396 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 206 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 76% | 1252 (2001) · 76% | 1978 (2015) · 76% | 2608 (2027) · 76% | 400 | $1,958,534,869,147 | $38,922,867,378,047 | $23,387,080,558,269 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 185 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 94% | 1894 (2014) · 93% | 2501 (2025) · 93% | 400 | $1,559,567,181,004 | $22,927,228,423,406 | $14,873,712,038,362 |
| probe-garage | — | 4 (1978) · 100% | 783 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1462 (2006) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,335,134,355 | $1,038,583,902 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 242 (1982) · 24% | 260 (1982) · 68% | 730 (1991) · 2% | — | — | — | 4 | $182,690 | $1,180,885 | -$2,102 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 7% | — | — | — | — | 2 | $7,960 | $259,311 | -$595 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 156 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 28% | — | — | — | 39 | $3,009,381 | $24,554,723 | -$74,878 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 48% | 260 (1982) · 36% | 730 (1991) · 4% | 1252 (2001) · 4% | 1773 (2011) · 4% | 2553 (2026) · 3% | 12 | $611,222 | $3,436,875 | -$12,937 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5021 | 0 | — |
| naive | 89447 | 0 | — |
| hardware | 6612341 | 0 | — |
| platform | 6449031 | 0 | — |
| saas | 5892583 | 0 | — |
| moonshot | 5339458 | 0 | — |
| probe-garage | 82660 | 0 | — |
| probe-notree | 19682 | 0 | — |
| probe-spam | 20423 | 0 | — |
| probe-money | 89951 | 0 | — |
| probe-poach | 118986 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3457977 ticks in 1911.1 s on 2 worker(s) → 868.7 ms of wall time per game, 1809 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 22.7 | 16.1 | 66.9 | 939.0 |
| naive | 328.1 | 228.0 | 604.7 | 809.5 |
| hardware | 4926.2 | 4629.6 | 8701.2 | 1605.7 |
| platform | 5263.0 | 4776.9 | 8967.2 | 1643.1 |
| saas | 3204.6 | 3660.3 | 5328.5 | 1192.2 |
| moonshot | 3364.8 | 3387.9 | 5070.8 | 1096.1 |
| probe-garage | 1364.6 | 1351.2 | 1655.1 | 390.4 |
| probe-notree | 90.5 | 81.2 | 166.1 | 312.1 |
| probe-spam | 55.2 | 50.8 | 103.1 | 330.1 |
| probe-money | 298.1 | 238.8 | 633.1 | 486.3 |
| probe-poach | 171.8 | 55.8 | 218.8 | 644.1 |

