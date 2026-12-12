# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1`
Commit: 343b920 (working tree has uncommitted changes) · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `0f86a8c6dab28f3a` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 23%, hardware 27%, moonshot 37%, platform 41% | **FAIL (marginal)** | 3 in band; tightest group: 3 bot(s), spread 14.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: platform 41%; lead over #4 strategy: 18.0 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 6% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2858 (n=265 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 20 (1978) | — | — | bankruptcy 119, sold 81 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 167 (1981) | — | — | bankruptcy 184, fired 16 |
| hardware | strategy | 200 | 26.5% (20.9%–33.0%) | 53 / 147 | 3495 (2044) | 2490 (2025) | legacy 53 | timeout 147 |
| platform | strategy | 200 | 40.5% (33.9%–47.4%) | 81 / 119 | 3495 (2044) | 2796 (2031) | legacy 80, dominance 1 | timeout 119 |
| saas | strategy | 200 | 22.5% (17.3%–28.8%) | 45 / 155 | 3495 (2044) | 3404 (2043) | marketCap 44, legacy 1 | timeout 139, bankruptcy 16 |
| moonshot | strategy | 200 | 37.0% (30.6%–43.9%) | 74 / 126 | 3495 (2044) | 3139 (2038) | moonshot 44, legacy 23, dominance 7 | timeout 105, bankruptcy 20, fired 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 269 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 163 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 745 (1992) | — | — | bankruptcy 170, fired 30 |
| probe-poach | probe | 200 | 6.0% (3.5%–10.2%) | 12 / 188 | 296 (1983) | 2700 (2029) | legacy 12 | bankruptcy 166, timeout 22 |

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
| dominance | 8 | 3327 (2041) | moonshot 7, platform 1 |
| legacy | 169 | 2576 (2027) | platform 80, hardware 53, moonshot 23, probe-poach 12, saas 1 |
| marketCap | 44 | 3411 (2043) | saas 44 |
| moonshot | 44 | 3178 (2038) | moonshot 44 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 53 | 6 | 47 (89%) | 4 | 46 (87%) | 27% | 46 (87%) |
| moonshot | 23 | 3 | 19 (83%) | 3 | 19 (83%) | 53% | 17 (74%) |
| platform | 80 | 7 | 80 (100%) | 1 | 38 (48%) | 73% | 66 (83%) |
| probe-poach | 12 | 3 | 7 (58%) | 1.5 | 6 (50%) | 24% | 7 (58%) |
| saas | 1 | 6 | 1 (100%) | 4 | 1 (100%) | 41% | 1 (100%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 34 | 35.8% | legacy 34 | 2470 (2025) |
| hardware | Platform Ecosystem × Open Platform | 51 | 20 | 39.2% | legacy 20 | 2465 (2025) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 14 | 31.8% | legacy 14 | 2492 (2025) |
| hardware | Vertical Integration | 105 | 19 | 18.1% | legacy 19 | 2536 (2026) |
| hardware | Vertical Integration × Open Platform | 49 | 10 | 20.4% | legacy 10 | 2499 (2025) |
| hardware | Vertical Integration × Walled Garden | 56 | 9 | 16.1% | legacy 9 | 2781 (2031) |
| platform | Platform Ecosystem | 200 | 81 | 40.5% | legacy 80, dominance 1 | 2796 (2031) |
| platform | Platform Ecosystem × Open Platform | 177 | 74 | 41.8% | legacy 73, dominance 1 | 2796 (2031) |
| platform | Platform Ecosystem × Walled Garden | 23 | 7 | 30.4% | legacy 7 | 2828 (2032) |
| saas | Platform Ecosystem | 145 | 35 | 24.1% | marketCap 34, legacy 1 | 3417 (2043) |
| saas | Platform Ecosystem × Open Platform | 18 | 5 | 27.8% | marketCap 5 | 3417 (2043) |
| saas | Platform Ecosystem × Walled Garden | 52 | 13 | 25.0% | marketCap 13 | 3417 (2043) |
| saas | Platform Ecosystem × none | 75 | 17 | 22.7% | marketCap 16, legacy 1 | 3404 (2043) |
| saas | Vertical Integration | 39 | 10 | 25.6% | marketCap 10 | 3391 (2042) |
| saas | Vertical Integration × Open Platform | 6 | 2 | 33.3% | marketCap 2 | 3359 (2042) |
| saas | Vertical Integration × Walled Garden | 12 | 3 | 25.0% | marketCap 3 | 3443 (2043) |
| saas | Vertical Integration × none | 21 | 5 | 23.8% | marketCap 5 | 3404 (2043) |
| saas | none | 16 | 0 | 0.0% | — | — |
| saas | none × none | 16 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 38 | 34.9% | moonshot 32, legacy 4, dominance 2 | 3169 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 41 | 15 | 36.6% | moonshot 12, legacy 2, dominance 1 | 3160 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 27 | 9 | 33.3% | moonshot 9 | 3193 (2039) |
| moonshot | Platform Ecosystem × none | 41 | 14 | 34.1% | moonshot 11, legacy 2, dominance 1 | 3140 (2038) |
| moonshot | Vertical Integration | 82 | 36 | 43.9% | legacy 19, moonshot 12, dominance 5 | 2828 (2032) |
| moonshot | Vertical Integration × Open Platform | 32 | 14 | 43.8% | legacy 8, dominance 3, moonshot 3 | 2804 (2031) |
| moonshot | Vertical Integration × Walled Garden | 16 | 3 | 18.8% | moonshot 3 | 3186 (2039) |
| moonshot | Vertical Integration × none | 34 | 19 | 55.9% | legacy 11, moonshot 6, dominance 2 | 2786 (2031) |
| moonshot | none | 9 | 0 | 0.0% | — | — |
| moonshot | none × none | 9 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 119 (60%) | — | 81 (41%) | — | 119 (59.5%, 27 (1978)) |
| naive | 184 (92%) | 16 (8%) | — | — | 184 (92.0%, 157 (1981)) |
| hardware | — | — | — | 147 (100%) | — |
| platform | — | — | — | 119 (100%) | — |
| saas | 16 (10%) | — | — | 139 (90%) | 16 (8.0%, 448 (1986)) |
| moonshot | 20 (16%) | 1 (1%) | — | 105 (83%) | 10 (5.0%, 533 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 269 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 163 (1981)) |
| probe-money | 170 (85%) | 30 (15%) | — | — | 150 (75.0%, 609 (1989)) |
| probe-poach | 166 (88%) | — | — | 22 (12%) | 166 (83.0%, 280 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 72% (71%) | 24% (17%) | 39% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 28% (30%) | 76% (83%) | 61% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (83%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 45% (55%) | 90% (83%) | 2% (7%) | 35% (41%) | — (52%) | — (0%) | — (7%) | — (44%) | 58% (47%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (49%) | 55% (45%) | 10% (17%) | 98% (94%) | 65% (56%) | — (49%) | — (0%) | — (8%) | — (56%) | 42% (43%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 13% (10%) | 14% (14%) | 60% (53%) | 77% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 0% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (48%) | 64% (70%) | 22% (21%) | 40% (36%) | 23% (18%) | — (70%) | — (0%) | — (2%) | — (74%) | 83% (57%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 23% (21%) | 64% (65%) | 0% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 17% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (10%) | 36% (53%) | 0% (0%) | 22% (20%) | 49% (41%) | — (4%) | — (0%) | — (0%) | — (53%) | 50% (25%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 64% (48%) | 100% (100%) | 78% (73%) | 51% (55%) | — (5%) | — (0%) | — (0%) | — (39%) | 50% (25%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (44%) | 38% (42%) | 68% (66%) | 4% (9%) | 35% (36%) | — (0%) | — (0%) | — (0%) | — (27%) | 50% (27%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 62% (58%) | 32% (34%) | 96% (83%) | 65% (60%) | — (0%) | — (0%) | — (0%) | — (47%) | 50% (32%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 77% (76%) | 100% (100%) | 7% (20%) | 41% (37%) | — (0%) | — (0%) | — (0%) | — (57%) | 75% (43%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (44%) | 23% (25%) | 0% (0%) | 93% (74%) | 59% (61%) | — (0%) | — (0%) | — (0%) | — (21%) | 25% (16%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 42% (55%) | 0% (0%) | 69% (57%) | 53% (44%) | — (0%) | — (0%) | — (0%) | — (48%) | 75% (28%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 58% (45%) | 21% (17%) | 27% (15%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (50%) | 25% (30%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (45%) | 0% (0%) | 79% (83%) | 4% (23%) | 47% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 22% (9%) | 92% (79%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (44%) | 96% (97%) | 88% (88%) | 78% (86%) | 8% (19%) | — (0%) | — (0%) | — (0%) | — (40%) | 100% (62%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 53% (50%) | 0% (0%) | 64% (66%) | 22% (27%) | — (0%) | — (0%) | — (0%) | — (29%) | 8% (27%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (45%) | 43% (49%) | 100% (100%) | 36% (31%) | 78% (72%) | — (0%) | — (0%) | — (0%) | — (32%) | 92% (34%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (0%) | 0% (0%) | 100% (100%) | 0% (0%) | 58% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (1%) | 28% (28%) | 0% (0%) | 100% (92%) | 42% (38%) | — (0%) | — (0%) | — (0%) | — (0%) | 25% (9%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 49% (52%) | 0% (0%) | 22% (18%) | 92% (80%) | — (0%) | — (0%) | — (0%) | — (1%) | 50% (11%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 51% (48%) | 60% (57%) | 13% (34%) | 8% (12%) | — (0%) | — (0%) | — (0%) | — (1%) | 50% (6%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | 42% (46%) | 12% (10%) | 2% (9%) | 89% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (10%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 32% (38%) | 83% (89%) | 98% (83%) | 11% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (8%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 43% (50%) | 9% (12%) | 36% (32%) | 16% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (11%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 57% (50%) | 91% (89%) | 16% (12%) | 39% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (6%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 10% (11%) | 84% (74%) | 41% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 41% (69%) | 13% (18%) | 59% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 60% (55%) | 93% (84%) | 11% (12%) | 46% (38%) | — (0%) | — (0%) | — (0%) | — (38%) | 33% (9%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (14%) | 40% (46%) | 7% (17%) | 89% (80%) | 54% (57%) | — (0%) | — (0%) | — (0%) | — (35%) | 67% (11%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 75% (69%) | 46% (42%) | 13% (14%) | 46% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (13%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (1%) | 25% (32%) | 54% (58%) | 87% (78%) | 54% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (4%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (2%) | 83% (81%) | 12% (10%) | 47% (43%) | 46% (39%) | — (0%) | — (0%) | — (0%) | — (16%) | 100% (14%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 17% (20%) | 88% (90%) | 53% (50%) | 54% (54%) | — (0%) | — (0%) | — (0%) | — (4%) | 0% (3%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 43% (53%) | 54% (53%) | 0% (0%) | 36% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (10%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (1%) | 57% (47%) | 0% (0%) | 51% (53%) | 64% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (7%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (0%) | 10% (19%) | 76% (78%) | 46% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (3%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 47% (63%) | 13% (9%) | 38% (32%) | — (0%) | — (0%) | — (0%) | — (0%) | 8% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 10% (30%) | 9% (7%) | 16% (17%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 7% (37%) | 7% (3%) | 42% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 72% | 1.02 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 90% | 1.09 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 98% | 1.05 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 77% | 0.94 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 64% | 0.92 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 64% | 1.00 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 36% | 0.68 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 68% | 1.03 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 83% | 96% | 1.15 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 74% | 93% | 1.26 |
| Premium (`ds_premium`) | saas (0.60) | 57% | 69% | 1.21 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 58% | 1.30 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 79% | 0.95 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 79% | 92% | 1.16 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 97% | 96% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 66% | 64% | 0.98 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 92% | 100% | 1.09 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 80% | 92% | 1.15 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 60% | 1.06 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 80% | 89% | 1.11 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 89% | 83% | 0.93 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 43% | 0.87 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.03 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 74% | 84% | 1.14 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 69% | 41% | 0.59 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 93% | 1.11 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 80% | 89% | 1.11 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 75% | 1.10 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 78% | 87% | 1.12 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 83% | 1.03 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 88% | 0.97 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 43% | 0.82 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 53% | 51% | 0.96 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 78% | 76% | 0.97 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 63% | 47% | 0.75 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 7% | 9% | 1.37 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 45% | 42% | 0.94 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/53 | 0/81 | 0/45 | 0/74 | — | — | — | — | 0/12 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/53 | 0/81 | 0/45 | 0/74 | — | — | — | — | 0/12 |
| Research everything | purchasedCount > 121 | naive | — | — | 23/53 **WARN** | 58/81 **WARN** | 45/45 **WARN** | 73/74 **WARN** | — | — | — | — | 12/12 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/53 | 0/81 | 0/45 | 0/74 | — | — | — | — | 0/12 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/53 | 0/81 | 0/45 | 0/74 | — | — | — | — | 0/12 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/53 | 0/81 | 44/45 **WARN** | 0/74 | — | — | — | — | 0/12 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 12 | 6.0% | **WARN** (Hard decides) |

- WARN hardware: 43% of wins flagged "Research everything"
- WARN platform: 72% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 98% of wins flagged "Pumping / churn"
- WARN moonshot: 99% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 51.0% | NO DATA | no Normal run saved |
| moonshot | — | 53.5% | NO DATA | no Normal run saved |
| platform | — | 48.5% | NO DATA | no Normal run saved |
| saas | — | 52.0% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 31 | 34.4% |
| hardware | archetype | hardware_premium | 110 | 22 | 20.0% |
| hardware | path | dominance | 40 | 40 | 100.0% |
| hardware | path | marketCap | 160 | 13 | 8.1% |
| hardware | pivoted | no | 40 | 40 | 100.0% |
| hardware | pivoted | yes | 160 | 13 | 8.1% |
| platform | archetype | platform_ads | 200 | 81 | 40.5% |
| platform | path | legacy | 41 | 41 | 100.0% |
| platform | path | marketCap | 159 | 40 | 25.2% |
| platform | pivoted | no | 41 | 41 | 100.0% |
| platform | pivoted | yes | 159 | 40 | 25.2% |
| saas | archetype | enterprise_saas | 200 | 45 | 22.5% |
| saas | path | legacy | 184 | 45 | 24.5% |
| saas | path | marketCap | 16 | 0 | 0.0% |
| saas | pivoted | no | 16 | 0 | 0.0% |
| saas | pivoted | yes | 184 | 45 | 24.5% |
| moonshot | archetype | ai_agi | 89 | 39 | 43.8% |
| moonshot | archetype | ai_scale_fusion | 62 | 16 | 25.8% |
| moonshot | archetype | quantum_hardware | 49 | 19 | 38.8% |
| moonshot | path | marketCap | 165 | 60 | 36.4% |
| moonshot | path | moonshot | 35 | 14 | 40.0% |
| moonshot | pivoted | no | 35 | 14 | 40.0% |
| moonshot | pivoted | yes | 165 | 60 | 36.4% |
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
| probe-poach | archetype | hardware_mass | 101 | 3 | 3.0% |
| probe-poach | archetype | hardware_premium | 99 | 9 | 9.1% |
| probe-poach | path | dominance | 170 | 4 | 2.4% |
| probe-poach | path | marketCap | 30 | 8 | 26.7% |
| probe-poach | pivoted | no | 170 | 4 | 2.4% |
| probe-poach | pivoted | yes | 30 | 8 | 26.7% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.46 | 0.00 | 0.46 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 55% (0.25/yr), recession_hits 18% (0.08/yr), mentor_offer 15% (0.07/yr), hiring_fair 5% (0.02/yr), rival_acquisition_offer 5% (0.02/yr) |
| naive | 2.52 | 0.26 | 2.27 | 2.12 | 13% / 21% | 0.07 | 0.14 | viral_hit 7% (0.16/yr), trade_show 7% (0.16/yr), platform_policy_change 7% (0.15/yr), bad_review 7% (0.15/yr), hiring_fair 6% (0.14/yr) |
| hardware | 6.05 | 3.07 | 2.98 | 2.98 | 10% / 17% | 0.10 | 0.31 | star_poached 11% (0.31/yr), bad_review 6% (0.17/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.15/yr), hiring_fair 5% (0.14/yr) |
| platform | 6.31 | 2.92 | 3.39 | 3.39 | 9% / 13% | 0.04 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.20/yr), critical_bug 5% (0.17/yr), bad_review 5% (0.16/yr), security_breach 4% (0.14/yr) |
| saas | 6.13 | 2.96 | 3.17 | 3.17 | 9% / 18% | 0.03 | 0.27 | star_poached 9% (0.27/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.16/yr), viral_hit 4% (0.14/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.95 | 2.72 | 3.23 | 3.24 | 9% / 16% | 0.02 | 0.25 | star_poached 8% (0.25/yr), outage_minor 7% (0.23/yr), critical_bug 5% (0.17/yr), bad_review 5% (0.16/yr), viral_hit 5% (0.15/yr) |
| probe-garage | 1.49 | 0.00 | 1.49 | 1.50 | 16% / 23% | 0.09 | 0.00 | bad_review 14% (0.21/yr), critical_bug 14% (0.20/yr), viral_hit 12% (0.17/yr), platform_policy_change 8% (0.11/yr), distribution_deal 8% (0.11/yr) |
| probe-notree | 1.39 | 0.00 | 1.39 | 1.36 | 22% / 25% | 0.00 | 0.01 | trade_show 14% (0.20/yr), bad_review 12% (0.17/yr), critical_bug 11% (0.15/yr), viral_hit 11% (0.15/yr), era2_dawn 9% (0.12/yr) |
| probe-spam | 1.21 | 0.00 | 1.21 | 1.18 | — | 0.01 | 0.00 | critical_bug 16% (0.20/yr), trade_show 15% (0.19/yr), bad_review 15% (0.18/yr), viral_hit 14% (0.17/yr), distribution_deal 10% (0.13/yr) |
| probe-money | 2.56 | 0.46 | 2.10 | 2.06 | 13% / 27% | 0.08 | 0.16 | viral_hit 8% (0.17/yr), trade_show 8% (0.17/yr), star_poached 8% (0.16/yr), bad_review 8% (0.16/yr), hiring_fair 7% (0.14/yr) |
| probe-poach | 5.39 | 2.55 | 2.85 | 2.13 | 13% / 23% | 0.09 | 0.37 | star_poached 13% (0.37/yr), bad_review 6% (0.18/yr), critical_bug 6% (0.16/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr) |
| all bots | 4.88 | 2.14 | 2.75 | 2.23 | 10% / 27% | 0.06 | 0.22 | star_poached 8% (0.22/yr), bad_review 6% (0.17/yr), critical_bug 6% (0.17/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 16 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,658 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 115 (1980) · 76% | 260 (1982) · 45% | 730 (1991) · 2% | 1252 (2001) · 1% | 1901 (2014) · 1% | 2608 (2027) · 1% | 64 | $1,123,608 | $6,948,568 | -$60,871 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 132 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1778 (2012) · 100% | 2608 (2027) · 80% | 400 | $200,728,348,476 | $7,137,885,451,875 | $2,808,650,718,247 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 70 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1785 (2012) · 100% | 2608 (2027) · 84% | 400 | $666,251,967,128 | $13,903,977,924,409 | $6,113,979,030,024 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 238 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 92% | 1252 (2001) · 92% | 1907 (2014) · 92% | 2546 (2026) · 92% | 400 | $1,581,960,384,671 | $72,600,882,849,017 | $22,981,979,692,745 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 224 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 96% | 1252 (2001) · 94% | 1801 (2012) · 90% | 2326 (2022) · 90% | 400 | $1,176,901,791,083 | $29,142,020,354,810 | $13,942,078,238,155 |
| probe-garage | — | 4 (1978) · 100% | 670 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1338 (2003) · 100% | 1989 (2016) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,439,256,220 | $1,119,153,422 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 251 (1982) · 23% | 260 (1982) · 66% | 730 (1991) · 3% | — | — | — | 4 | $198,311 | $1,399,066 | -$2,815 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 8% | — | — | — | — | 2 | $7,457 | $265,897 | -$599 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 152 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 56% | — | — | — | 42 | $4,509,922 | $38,046,479 | -$82,718 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 132 (1980) · 71% | 260 (1982) · 65% | 730 (1991) · 17% | 1252 (2001) · 17% | 1773 (2011) · 17% | 2608 (2027) · 15% | 45 | $3,850,691 | $25,974,125 | -$60,677 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4716 | 0 | — |
| naive | 60762 | 0 | — |
| hardware | 7258354 | 0 | — |
| platform | 6453324 | 0 | — |
| saas | 7334352 | 0 | — |
| moonshot | 5046887 | 0 | — |
| probe-garage | 79206 | 0 | — |
| probe-notree | 19765 | 0 | — |
| probe-spam | 21467 | 0 | — |
| probe-money | 115127 | 0 | — |
| probe-poach | 505093 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3692155 ticks in 929.1 s on 4 worker(s) → 422.3 ms of wall time per game, 3974 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 21.1 | 16.9 | 53.3 | 935.2 |
| naive | 232.7 | 165.9 | 654.5 | 800.1 |
| hardware | 4027.3 | 4229.2 | 5035.4 | 1239.1 |
| platform | 3930.2 | 4100.3 | 5095.9 | 1231.5 |
| saas | 4034.0 | 4328.2 | 5216.5 | 1250.5 |
| moonshot | 3214.3 | 3417.7 | 4501.7 | 1056.3 |
| probe-garage | 1676.3 | 1661.7 | 2189.4 | 479.6 |
| probe-notree | 123.0 | 112.1 | 225.0 | 428.5 |
| probe-spam | 65.5 | 61.2 | 110.5 | 383.4 |
| probe-money | 444.4 | 407.4 | 739.8 | 593.7 |
| probe-poach | 771.3 | 124.6 | 4503.1 | 1048.8 |

