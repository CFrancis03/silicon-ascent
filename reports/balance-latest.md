# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 343b920 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `1891e876e6af04fe` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 49%, hardware 51%, saas 52%, moonshot 54% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 5.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 54%; lead over #4 strategy: 5.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3012 (n=418 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 22 (1978) | — | — | bankruptcy 121, sold 79 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 165 (1981) | — | — | bankruptcy 190, fired 8, timeout 2 |
| hardware | strategy | 200 | 51.0% (44.1%–57.8%) | 102 / 98 | 3450 (2044) | 2489 (2025) | legacy 102 | timeout 98 |
| platform | strategy | 200 | 48.5% (41.7%–55.4%) | 97 / 103 | 3495 (2044) | 2858 (2032) | legacy 97 | timeout 103 |
| saas | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3417 (2043) | 3391 (2042) | marketCap 104 | timeout 62, bankruptcy 34 |
| moonshot | strategy | 200 | 53.5% (46.6%–60.3%) | 107 / 93 | 3203 (2039) | 3161 (2038) | moonshot 62, legacy 26, dominance 15, marketCap 4 | timeout 78, bankruptcy 15 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 276 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 507 (1987) | — | — | bankruptcy 195, fired 5 |
| probe-poach | probe | 200 | 4.0% (2.0%–7.7%) | 8 / 192 | 173 (1981) | 2890 (2033) | legacy 8 | bankruptcy 190, timeout 2 |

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
| legacy | 233 | 2792 (2031) | hardware 102, platform 97, moonshot 26, probe-poach 8 |
| marketCap | 108 | 3391 (2042) | saas 104, moonshot 4 |
| moonshot | 62 | 3176 (2038) | moonshot 62 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 102 | 5 | 82 (80%) | 4 | 79 (77%) | 28% | 70 (69%) |
| moonshot | 26 | 2 | 19 (73%) | 2 | 19 (73%) | 53% | 19 (73%) |
| platform | 97 | 6 | 97 (100%) | 1 | 43 (44%) | 77% | 76 (78%) |
| probe-poach | 8 | 7.5 | 5 (63%) | 1.5 | 4 (50%) | 30% | 4 (50%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 52 | 54.7% | legacy 52 | 2465 (2025) |
| hardware | Platform Ecosystem × Open Platform | 51 | 36 | 70.6% | legacy 36 | 2464 (2025) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 16 | 36.4% | legacy 16 | 2465 (2025) |
| hardware | Vertical Integration | 105 | 50 | 47.6% | legacy 50 | 2783 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 26 | 53.1% | legacy 26 | 2706 (2029) |
| hardware | Vertical Integration × Walled Garden | 56 | 24 | 42.9% | legacy 24 | 2783 (2031) |
| platform | Platform Ecosystem | 200 | 97 | 48.5% | legacy 97 | 2858 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 90 | 50.8% | legacy 90 | 2860 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 7 | 30.4% | legacy 7 | 2848 (2032) |
| saas | Platform Ecosystem | 128 | 80 | 62.5% | marketCap 80 | 3385 (2042) |
| saas | Platform Ecosystem × Open Platform | 13 | 9 | 69.2% | marketCap 9 | 3352 (2042) |
| saas | Platform Ecosystem × Walled Garden | 52 | 32 | 61.5% | marketCap 32 | 3378 (2042) |
| saas | Platform Ecosystem × none | 63 | 39 | 61.9% | marketCap 39 | 3391 (2042) |
| saas | Vertical Integration | 38 | 24 | 63.2% | marketCap 24 | 3404 (2043) |
| saas | Vertical Integration × Open Platform | 10 | 8 | 80.0% | marketCap 8 | 3407 (2043) |
| saas | Vertical Integration × Walled Garden | 12 | 5 | 41.7% | marketCap 5 | 3404 (2043) |
| saas | Vertical Integration × none | 16 | 11 | 68.8% | marketCap 11 | 3390 (2042) |
| saas | none | 34 | 0 | 0.0% | — | — |
| saas | none × none | 34 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 104 | 53 | 51.0% | moonshot 37, dominance 8, legacy 8 | 3168 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 46 | 24 | 52.2% | moonshot 18, legacy 4, dominance 2 | 3172 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 27 | 10 | 37.0% | moonshot 7, legacy 2, dominance 1 | 3176 (2038) |
| moonshot | Platform Ecosystem × none | 31 | 19 | 61.3% | moonshot 12, dominance 5, legacy 2 | 3154 (2038) |
| moonshot | Vertical Integration | 81 | 54 | 66.7% | moonshot 25, legacy 18, dominance 7, marketCap 4 | 3024 (2035) |
| moonshot | Vertical Integration × Open Platform | 36 | 25 | 69.4% | moonshot 13, legacy 10, dominance 2 | 3152 (2038) |
| moonshot | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | moonshot 7, dominance 2, marketCap 2 | 3155 (2038) |
| moonshot | Vertical Integration × none | 28 | 18 | 64.3% | legacy 8, moonshot 5, dominance 3, marketCap 2 | 2937 (2034) |
| moonshot | none | 15 | 0 | 0.0% | — | — |
| moonshot | none × none | 15 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 121 (61%) | — | 79 (40%) | — | 121 (60.5%, 29 (1978)) |
| naive | 190 (95%) | 8 (4%) | — | 2 (1%) | 190 (95.0%, 160 (1981)) |
| hardware | — | — | — | 98 (100%) | — |
| platform | — | — | — | 103 (100%) | — |
| saas | 34 (35%) | — | — | 62 (65%) | 34 (17.0%, 423 (1986)) |
| moonshot | 15 (16%) | — | — | 78 (84%) | 15 (7.5%, 512 (1987)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 276 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 160 (1981)) |
| probe-money | 195 (98%) | 5 (3%) | — | — | 176 (88.0%, 489 (1987)) |
| probe-poach | 190 (99%) | — | — | 2 (1%) | 190 (95.0%, 163 (1981)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 19% (17%) | 37% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 81% (83%) | 63% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (64%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 54% (55%) | 85% (83%) | 3% (7%) | 36% (42%) | — (52%) | — (0%) | — (1%) | — (43%) | 38% (38%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (49%) | 46% (45%) | 15% (17%) | 97% (94%) | 64% (57%) | — (49%) | — (0%) | — (2%) | — (56%) | 63% (31%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 16% (14%) | 48% (53%) | 77% (82%) | — (4%) | — (0%) | — (0%) | — (9%) | 0% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (48%) | 73% (70%) | 25% (21%) | 46% (36%) | 23% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 100% (46%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 17% (21%) | 59% (65%) | 6% (11%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 0% (10%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (0%) | 49% (53%) | 0% (0%) | 23% (19%) | 50% (41%) | — (2%) | — (0%) | — (0%) | — (40%) | 50% (14%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (4%) | 51% (48%) | 100% (100%) | 77% (64%) | 50% (52%) | — (1%) | — (0%) | — (0%) | — (26%) | 50% (10%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (40%) | 36% (42%) | 67% (66%) | 8% (8%) | 36% (35%) | — (0%) | — (0%) | — (0%) | — (16%) | 38% (10%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 64% (58%) | 33% (34%) | 92% (75%) | 64% (58%) | — (0%) | — (0%) | — (0%) | — (24%) | 63% (15%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 80% (76%) | 100% (100%) | 8% (18%) | 38% (37%) | — (32%) | — (0%) | — (0%) | — (30%) | 88% (22%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (39%) | 20% (25%) | 0% (0%) | 92% (69%) | 62% (58%) | — (12%) | — (0%) | — (0%) | — (14%) | 13% (5%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 46% (55%) | 0% (0%) | 63% (49%) | 44% (44%) | — (0%) | — (0%) | — (0%) | — (42%) | 63% (12%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 54% (45%) | 21% (17%) | 15% (14%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (39%) | 38% (8%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (40%) | 0% (0%) | 79% (83%) | 21% (22%) | 56% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 12% (8%) | 85% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (39%) | 100% (100%) | 88% (88%) | 88% (76%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (20%) | 100% (32%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 48% (51%) | 0% (0%) | 69% (59%) | 25% (26%) | — (0%) | — (0%) | — (0%) | — (14%) | 25% (10%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (41%) | 52% (50%) | 100% (100%) | 31% (28%) | 75% (72%) | — (0%) | — (0%) | — (0%) | — (15%) | 75% (17%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (1%) | 0% (0%) | 100% (100%) | 0% (0%) | 60% (58%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 29% (28%) | 0% (0%) | 100% (83%) | 40% (35%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (3%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 44% (52%) | 0% (0%) | 20% (15%) | 85% (81%) | — (0%) | — (0%) | — (0%) | — (1%) | 63% (3%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 56% (48%) | 59% (57%) | 26% (31%) | 15% (12%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (3%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (1%) | 40% (46%) | 8% (10%) | 8% (8%) | 90% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 41% (39%) | 90% (90%) | 92% (76%) | 10% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 39% (50%) | 7% (12%) | 36% (32%) | 20% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 63% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 61% (50%) | 93% (89%) | 16% (12%) | 46% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (2%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (11%) | 80% (66%) | 47% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 76% (82%) | 20% (17%) | 53% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 56% (55%) | 81% (84%) | 15% (10%) | 38% (37%) | — (0%) | — (0%) | — (0%) | — (20%) | 50% (2%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (9%) | 44% (46%) | 19% (17%) | 85% (73%) | 62% (56%) | — (0%) | — (0%) | — (0%) | — (18%) | 50% (3%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 71% (69%) | 45% (42%) | 16% (14%) | 50% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (2%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (1%) | 29% (32%) | 55% (58%) | 84% (70%) | 50% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 63% (3%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (2%) | 81% (81%) | 11% (10%) | 43% (40%) | 43% (39%) | — (0%) | — (0%) | — (0%) | — (18%) | 100% (5%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 19% (20%) | 89% (90%) | 57% (44%) | 57% (54%) | — (0%) | — (0%) | — (0%) | — (5%) | 0% (0%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 47% (53%) | 46% (53%) | 0% (0%) | 33% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 63% (4%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (1%) | 52% (47%) | 0% (0%) | 60% (51%) | 67% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (2%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 1% (3%) | 18% (19%) | 79% (68%) | 58% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 53% (65%) | 16% (12%) | 36% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 11% (32%) | 39% (32%) | 19% (18%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 12% (31%) | 18% (14%) | 54% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 85% | 1.02 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 77% | 0.93 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 73% | 1.04 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 59% | 0.91 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 49% | 0.93 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 67% | 1.02 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 75% | 92% | 1.23 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 69% | 92% | 1.35 |
| Premium (`ds_premium`) | saas (0.60) | 49% | 63% | 1.30 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 54% | 1.20 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 79% | 0.96 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 85% | 1.09 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 59% | 69% | 1.17 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 83% | 100% | 1.20 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 81% | 85% | 1.05 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.03 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 83% | 90% | 1.09 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 90% | 1.00 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 39% | 0.78 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 93% | 1.05 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 66% | 80% | 1.21 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 82% | 76% | 0.93 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 81% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 73% | 85% | 1.16 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 71% | 1.03 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 70% | 84% | 1.20 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 81% | 1.01 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 89% | 0.99 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 47% | 0.89 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 51% | 60% | 1.18 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 68% | 79% | 1.16 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 65% | 53% | 0.81 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 32% | 39% | 1.23 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 49% | 54% | 1.11 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/102 | 0/97 | 0/104 | 0/107 | — | — | — | — | 0/8 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/102 | 0/97 | 0/104 | 0/107 | — | — | — | — | 0/8 |
| Research everything | purchasedCount > 121 | naive | — | — | 60/102 **WARN** | 94/97 **WARN** | 104/104 **WARN** | 107/107 **WARN** | — | — | — | — | 8/8 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/102 | 0/97 | 0/104 | 0/107 | — | — | — | — | 0/8 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/102 | 0/97 | 0/104 | 0/107 | — | — | — | — | 0/8 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/102 | 0/97 | 101/104 **WARN** | 2/107 | — | — | — | — | 0/8 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 8 | 4.0% | OK |

- WARN hardware: 59% of wins flagged "Research everything"
- WARN platform: 97% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN saas: 97% of wins flagged "Pumping / churn"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 51.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 53.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 48.5% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 52.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 55 | 61.1% |
| hardware | archetype | hardware_premium | 110 | 47 | 42.7% |
| hardware | path | dominance | 69 | 69 | 100.0% |
| hardware | path | marketCap | 131 | 33 | 25.2% |
| hardware | pivoted | no | 69 | 69 | 100.0% |
| hardware | pivoted | yes | 131 | 33 | 25.2% |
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
| moonshot | archetype | ai_agi | 89 | 66 | 74.2% |
| moonshot | archetype | ai_scale_fusion | 62 | 17 | 27.4% |
| moonshot | archetype | quantum_hardware | 49 | 24 | 49.0% |
| moonshot | path | marketCap | 184 | 106 | 57.6% |
| moonshot | path | moonshot | 16 | 1 | 6.3% |
| moonshot | pivoted | no | 16 | 1 | 6.3% |
| moonshot | pivoted | yes | 184 | 106 | 57.6% |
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
| probe-poach | archetype | hardware_premium | 99 | 5 | 5.1% |
| probe-poach | path | dominance | 193 | 3 | 1.6% |
| probe-poach | path | marketCap | 7 | 5 | 71.4% |
| probe-poach | pivoted | no | 193 | 3 | 1.6% |
| probe-poach | pivoted | yes | 7 | 5 | 71.4% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.52 | 0.00 | 0.52 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 46% (0.24/yr), recession_hits 38% (0.19/yr), mentor_offer 8% (0.04/yr), hiring_fair 4% (0.02/yr), rival_acquisition_offer 4% (0.02/yr) |
| naive | 2.86 | 0.39 | 2.47 | 2.28 | 14% / 22% | 0.09 | 0.19 | star_poached 8% (0.19/yr), bad_review 7% (0.17/yr), viral_hit 7% (0.16/yr), platform_policy_change 6% (0.15/yr), hiring_fair 6% (0.14/yr) |
| hardware | 5.85 | 3.02 | 2.83 | 2.83 | 9% / 15% | 0.09 | 0.27 | star_poached 9% (0.27/yr), bad_review 6% (0.16/yr), viral_hit 6% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr) |
| platform | 6.21 | 2.92 | 3.28 | 3.29 | 8% / 13% | 0.04 | 0.25 | star_poached 7% (0.25/yr), outage_minor 6% (0.19/yr), critical_bug 5% (0.17/yr), bad_review 4% (0.15/yr), viral_hit 4% (0.14/yr) |
| saas | 5.93 | 2.92 | 3.01 | 2.99 | 8% / 23% | 0.02 | 0.23 | star_poached 8% (0.23/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.89 | 2.76 | 3.13 | 3.13 | 8% / 20% | 0.01 | 0.22 | outage_minor 7% (0.23/yr), star_poached 7% (0.22/yr), bad_review 5% (0.16/yr), critical_bug 5% (0.16/yr), viral_hit 5% (0.15/yr) |
| probe-garage | 1.46 | 0.00 | 1.46 | 1.45 | 15% / 23% | 0.12 | 0.00 | bad_review 13% (0.20/yr), critical_bug 13% (0.19/yr), viral_hit 12% (0.17/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.49 | 0.00 | 1.49 | 1.50 | 18% / 25% | 0.00 | 0.02 | bad_review 13% (0.20/yr), trade_show 12% (0.19/yr), critical_bug 12% (0.18/yr), viral_hit 11% (0.16/yr), supplier_shortage 9% (0.13/yr) |
| probe-spam | 1.30 | 0.00 | 1.30 | 1.22 | — | 0.00 | 0.01 | critical_bug 17% (0.22/yr), bad_review 16% (0.21/yr), viral_hit 12% (0.16/yr), supplier_shortage 12% (0.15/yr), trade_show 12% (0.15/yr) |
| probe-money | 2.50 | 0.36 | 2.14 | 2.08 | 14% / 24% | 0.09 | 0.17 | bad_review 9% (0.18/yr), star_poached 8% (0.17/yr), viral_hit 8% (0.16/yr), trade_show 7% (0.16/yr), critical_bug 7% (0.15/yr) |
| probe-poach | 4.02 | 1.57 | 2.45 | 1.93 | 15% / 20% | 0.08 | 0.31 | star_poached 13% (0.31/yr), bad_review 7% (0.17/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), viral_hit 6% (0.14/yr) |
| all bots | 4.72 | 2.08 | 2.64 | 2.29 | 10% / 25% | 0.06 | 0.18 | star_poached 7% (0.18/yr), bad_review 6% (0.17/yr), critical_bug 6% (0.16/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 15 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,741 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 81% | 260 (1982) · 41% | 730 (1991) · 2% | 1252 (2001) · 1% | 2014 (2016) · 1% | 2608 (2027) · 1% | 63 | $988,250 | $6,208,879 | -$58,580 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 138 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1791 (2012) · 100% | 2608 (2027) · 65% | 400 | $229,761,048,843 | $6,917,448,415,908 | $2,482,349,975,802 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1818 (2012) · 100% | 2608 (2027) · 89% | 400 | $731,536,608,485 | $15,338,996,130,982 | $6,801,466,645,728 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 199 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 83% | 1252 (2001) · 83% | 1978 (2015) · 83% | 2608 (2027) · 83% | 400 | $1,974,558,805,207 | $82,371,914,454,858 | $24,444,519,134,892 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 179 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 93% | 1893 (2014) · 93% | 2501 (2025) · 93% | 400 | $1,567,858,224,198 | $33,743,946,577,667 | $15,058,359,788,811 |
| probe-garage | — | 4 (1978) · 100% | 788 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1465 (2006) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,352,550,615 | $1,091,912,887 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 244 (1982) · 18% | 260 (1982) · 70% | 730 (1991) · 4% | — | — | — | 4 | $154,598 | $1,102,242 | -$1,905 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 7% | — | — | — | — | 2 | $7,736 | $259,264 | -$608 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 157 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 27% | — | — | — | 40 | $3,095,798 | $26,359,104 | -$78,291 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 139 (1980) · 53% | 260 (1982) · 37% | 730 (1991) · 5% | 1252 (2001) · 5% | 1773 (2011) · 5% | 2608 (2027) · 4% | 15 | $911,281 | $6,235,164 | -$16,983 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5007 | 0 | — |
| naive | 64015 | 0 | — |
| hardware | 6471613 | 0 | — |
| platform | 6539478 | 0 | — |
| saas | 6550569 | 0 | — |
| moonshot | 5066509 | 0 | — |
| probe-garage | 83117 | 0 | — |
| probe-notree | 19331 | 0 | — |
| probe-spam | 20601 | 0 | — |
| probe-money | 90837 | 0 | — |
| probe-poach | 156404 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3482062 ticks in 844.7 s on 4 worker(s) → 383.9 ms of wall time per game, 4122 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 22.4 | 18.9 | 55.7 | 932.7 |
| naive | 319.7 | 194.7 | 816.2 | 1048.7 |
| hardware | 3356.5 | 3533.4 | 4474.6 | 1105.0 |
| platform | 4363.2 | 4354.3 | 6011.1 | 1369.2 |
| saas | 3922.4 | 3684.0 | 8192.1 | 1346.6 |
| moonshot | 3187.4 | 3076.2 | 5609.9 | 1046.0 |
| probe-garage | 1098.0 | 1087.4 | 1247.2 | 314.2 |
| probe-notree | 75.2 | 66.8 | 152.0 | 248.3 |
| probe-spam | 47.5 | 44.3 | 86.8 | 279.7 |
| probe-money | 277.5 | 227.3 | 539.6 | 456.2 |
| probe-poach | 180.7 | 52.9 | 277.1 | 562.6 |

