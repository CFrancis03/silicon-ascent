# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1`
Commit: 8d641c6 · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `35f7e64b17b2c823` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 17%, hardware 28%, platform 41%, moonshot 43% | **FAIL (marginal)** | 3 in band; tightest group: 3 bot(s), spread 14.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 43%; lead over #4 strategy: 26.0 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 5% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2866 (n=268 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 119, sold 81 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 359 (1984) | — | — | bankruptcy 175, fired 25 |
| hardware | strategy | 200 | 28.5% (22.7%–35.1%) | 57 / 143 | 3495 (2044) | 2536 (2026) | legacy 57 | timeout 143 |
| platform | strategy | 200 | 40.5% (33.9%–47.4%) | 81 / 119 | 3495 (2044) | 2740 (2030) | legacy 81 | timeout 118, bankruptcy 1 |
| saas | strategy | 200 | 17.0% (12.4%–22.8%) | 34 / 166 | 3495 (2044) | 3411 (2043) | marketCap 34 | timeout 152, bankruptcy 14 |
| moonshot | strategy | 200 | 43.0% (36.3%–49.9%) | 86 / 114 | 3210 (2039) | 3161 (2038) | moonshot 55, legacy 27, dominance 3, marketCap 1 | timeout 88, bankruptcy 24, fired 2 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 271 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 738 (1992) | — | — | bankruptcy 184, fired 16 |
| probe-poach | probe | 200 | 5.0% (2.7%–9.0%) | 10 / 190 | 292 (1983) | 2544 (2026) | legacy 10 | bankruptcy 174, timeout 16 |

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
| dominance | 3 | 3023 (2035) | moonshot 3 |
| legacy | 175 | 2575 (2027) | platform 81, hardware 57, moonshot 27, probe-poach 10 |
| marketCap | 35 | 3408 (2043) | saas 34, moonshot 1 |
| moonshot | 55 | 3188 (2039) | moonshot 55 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above today's bar ($38,400,000,000,000).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 161 | $3,592,777,941,544 | $2,451,443,996,635 | $5,356,395,197,312 | 0 (0.0%) |
| platform | 160 | $9,444,148,477,636 | $8,288,789,020,863 | $10,825,889,798,748 | 0 (0.0%) |
| saas | 186 | $31,186,936,082,790 | $25,575,008,729,244 | $36,238,222,548,667 | 34 (17.0%) |
| moonshot | 175 | $17,044,969,383,546 | $14,085,520,165,010 | $23,845,509,549,304 | 1 (0.5%) |
| probe-poach | 20 | $4,586,799,575,049 | $3,366,367,020,453 | $6,568,890,359,689 | 0 (0.0%) |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 57 | 7 | 46 (81%) | 3 | 45 (79%) | 24% | 43 (75%) |
| moonshot | 27 | 3 | 25 (93%) | 3 | 25 (93%) | 48% | 23 (85%) |
| platform | 81 | 6 | 81 (100%) | 1 | 36 (44%) | 75% | 62 (77%) |
| probe-poach | 10 | 7 | 8 (80%) | 3.5 | 6 (60%) | 21% | 6 (60%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 32 | 33.7% | legacy 32 | 2529 (2026) |
| hardware | Platform Ecosystem × Open Platform | 51 | 24 | 47.1% | legacy 24 | 2524 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 8 | 18.2% | legacy 8 | 2568 (2027) |
| hardware | Vertical Integration | 105 | 25 | 23.8% | legacy 25 | 2770 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 12 | 24.5% | legacy 12 | 2901 (2033) |
| hardware | Vertical Integration × Walled Garden | 56 | 13 | 23.2% | legacy 13 | 2265 (2021) |
| platform | Platform Ecosystem | 200 | 81 | 40.5% | legacy 81 | 2740 (2030) |
| platform | Platform Ecosystem × Open Platform | 177 | 70 | 39.5% | legacy 70 | 2787 (2031) |
| platform | Platform Ecosystem × Walled Garden | 23 | 11 | 47.8% | legacy 11 | 2400 (2024) |
| saas | Platform Ecosystem | 145 | 28 | 19.3% | marketCap 28 | 3411 (2043) |
| saas | Platform Ecosystem × Open Platform | 16 | 5 | 31.3% | marketCap 5 | 3380 (2042) |
| saas | Platform Ecosystem × Walled Garden | 55 | 7 | 12.7% | marketCap 7 | 3352 (2042) |
| saas | Platform Ecosystem × none | 74 | 16 | 21.6% | marketCap 16 | 3413 (2043) |
| saas | Vertical Integration | 41 | 6 | 14.6% | marketCap 6 | 3411 (2043) |
| saas | Vertical Integration × Open Platform | 9 | 2 | 22.2% | marketCap 2 | 3356 (2042) |
| saas | Vertical Integration × Walled Garden | 12 | 1 | 8.3% | marketCap 1 | 3332 (2041) |
| saas | Vertical Integration × none | 20 | 3 | 15.0% | marketCap 3 | 3417 (2043) |
| saas | none | 14 | 0 | 0.0% | — | — |
| saas | none × none | 14 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 106 | 43 | 40.6% | moonshot 36, dominance 3, legacy 3, marketCap 1 | 3182 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 37 | 21 | 56.8% | moonshot 17, legacy 2, dominance 1, marketCap 1 | 3182 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 27 | 5 | 18.5% | moonshot 5 | 3152 (2038) |
| moonshot | Platform Ecosystem × none | 42 | 17 | 40.5% | moonshot 14, dominance 2, legacy 1 | 3184 (2039) |
| moonshot | Vertical Integration | 82 | 43 | 52.4% | legacy 24, moonshot 19 | 2746 (2030) |
| moonshot | Vertical Integration × Open Platform | 37 | 19 | 51.4% | legacy 11, moonshot 8 | 2678 (2029) |
| moonshot | Vertical Integration × Walled Garden | 13 | 5 | 38.5% | moonshot 5 | 3161 (2038) |
| moonshot | Vertical Integration × none | 32 | 19 | 59.4% | legacy 13, moonshot 6 | 2647 (2028) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 119 (60%) | — | 81 (41%) | — | 119 (59.5%, 28 (1978)) |
| naive | 175 (88%) | 25 (13%) | — | — | 175 (87.5%, 337 (1984)) |
| hardware | — | — | — | 143 (100%) | — |
| platform | 1 (1%) | — | — | 118 (99%) | — |
| saas | 14 (8%) | — | — | 152 (92%) | 14 (7.0%, 458 (1986)) |
| moonshot | 24 (21%) | 2 (2%) | — | 88 (77%) | 14 (7.0%, 542 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 271 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 160 (1981)) |
| probe-money | 184 (92%) | 16 (8%) | — | — | 160 (80.0%, 606 (1989)) |
| probe-poach | 174 (92%) | — | — | 16 (8%) | 174 (87.0%, 286 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 70% (71%) | 24% (17%) | 41% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 30% (30%) | 76% (83%) | 59% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (83%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 58% (55%) | 88% (83%) | 3% (7%) | 38% (42%) | — (52%) | — (0%) | — (6%) | — (44%) | 30% (44%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | 42% (45%) | 12% (17%) | 97% (94%) | 62% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 70% (43%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 18% (10%) | 14% (14%) | 53% (53%) | 80% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 10% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (73%) | 70% (70%) | 22% (21%) | 44% (36%) | 20% (18%) | — (71%) | — (0%) | — (2%) | — (74%) | 80% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 12% (21%) | 64% (65%) | 3% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 10% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (11%) | 44% (53%) | 0% (0%) | 18% (21%) | 50% (41%) | — (6%) | — (0%) | — (0%) | — (49%) | 80% (27%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (4%) | 56% (48%) | 100% (100%) | 82% (73%) | 50% (53%) | — (6%) | — (0%) | — (0%) | — (38%) | 20% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (62%) | 40% (42%) | 65% (66%) | 6% (10%) | 34% (37%) | — (0%) | — (0%) | — (0%) | — (28%) | 40% (28%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 60% (58%) | 35% (34%) | 94% (84%) | 66% (58%) | — (0%) | — (0%) | — (0%) | — (46%) | 60% (34%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 81% (76%) | 100% (100%) | 6% (20%) | 42% (37%) | — (0%) | — (0%) | — (0%) | — (57%) | 60% (45%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (61%) | 19% (25%) | 0% (0%) | 94% (76%) | 58% (62%) | — (0%) | — (0%) | — (0%) | — (19%) | 40% (17%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 44% (55%) | 0% (0%) | 74% (55%) | 53% (45%) | — (0%) | — (0%) | — (0%) | — (48%) | 80% (33%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 56% (45%) | 14% (17%) | 18% (16%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (48%) | 20% (28%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (63%) | 0% (0%) | 86% (83%) | 9% (24%) | 47% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 11% (13%) | 32% (10%) | 84% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (62%) | 98% (99%) | 89% (88%) | 68% (86%) | 16% (19%) | — (0%) | — (0%) | — (0%) | — (42%) | 100% (67%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 47% (50%) | 0% (0%) | 56% (66%) | 28% (27%) | — (0%) | — (0%) | — (0%) | — (31%) | 30% (31%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (64%) | 51% (49%) | 100% (100%) | 44% (31%) | 72% (73%) | — (0%) | — (0%) | — (0%) | — (28%) | 70% (35%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (0%) | 0% (0%) | 100% (100%) | 0% (0%) | 58% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (1%) | 30% (28%) | 0% (0%) | 100% (93%) | 42% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 70% (10%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 54% (52%) | 0% (0%) | 24% (19%) | 92% (80%) | — (0%) | — (0%) | — (0%) | — (2%) | 70% (7%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 46% (48%) | 63% (57%) | 12% (33%) | 8% (11%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (7%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | 37% (46%) | 9% (10%) | 9% (8%) | 92% (79%) | — (0%) | — (0%) | — (0%) | — (0%) | 40% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 33% (41%) | 88% (89%) | 91% (85%) | 8% (9%) | — (0%) | — (0%) | — (0%) | — (0%) | 60% (5%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 37% (50%) | 14% (12%) | 24% (34%) | 12% (20%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (5%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 63% (50%) | 86% (89%) | 21% (13%) | 47% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 70% (9%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 5% (10%) | 76% (75%) | 47% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 40% (68%) | 24% (19%) | 53% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 60% (55%) | 85% (84%) | 15% (11%) | 48% (39%) | — (0%) | — (0%) | — (0%) | — (37%) | 50% (7%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (16%) | 40% (46%) | 15% (17%) | 85% (82%) | 52% (55%) | — (0%) | — (0%) | — (0%) | — (31%) | 50% (8%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 70% (69%) | 40% (42%) | 9% (16%) | 57% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (9%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (1%) | 30% (32%) | 60% (58%) | 91% (78%) | 43% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (5%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (4%) | 77% (81%) | 15% (10%) | 53% (43%) | 44% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 100% (12%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 23% (20%) | 85% (90%) | 47% (50%) | 56% (54%) | — (0%) | — (0%) | — (0%) | — (4%) | 0% (2%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 56% (53%) | 0% (0%) | 42% (34%) | — (0%) | — (0%) | — (0%) | — (0%) | 70% (9%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (0%) | 49% (47%) | 0% (0%) | 62% (54%) | 58% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (0%) | 10% (20%) | 79% (80%) | 49% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 41% (59%) | 18% (9%) | 40% (34%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 5% (32%) | 12% (11%) | 10% (12%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 5% (31%) | 3% (4%) | 50% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 70% | 1.00 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 88% | 1.06 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 80% | 0.98 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.01 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 64% | 1.00 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 44% | 0.84 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 65% | 0.99 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 84% | 94% | 1.12 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 76% | 94% | 1.25 |
| Premium (`ds_premium`) | saas (0.60) | 55% | 74% | 1.34 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 56% | 1.25 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 86% | 1.04 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 84% | 1.03 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 99% | 98% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 66% | 56% | 0.85 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 93% | 100% | 1.08 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 80% | 92% | 1.16 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 63% | 1.10 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 79% | 92% | 1.17 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 89% | 88% | 0.98 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 37% | 0.74 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 86% | 0.98 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 75% | 76% | 1.03 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 68% | 40% | 0.59 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.02 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 82% | 85% | 1.04 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 70% | 1.02 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 78% | 91% | 1.18 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 77% | 0.96 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 85% | 0.95 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.96 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 54% | 62% | 1.14 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 80% | 79% | 1.00 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 59% | 41% | 0.69 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 11% | 12% | 1.07 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 47% | 50% | 1.08 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/57 | 0/81 | 0/34 | 0/86 | — | — | — | — | 0/10 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/57 | 0/81 | 0/34 | 0/86 | — | — | — | — | 0/10 |
| Research everything | purchasedCount > 121 | naive | — | — | 25/57 **WARN** | 55/81 **WARN** | 34/34 **WARN** | 86/86 **WARN** | — | — | — | — | 10/10 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/57 | 0/81 | 0/34 | 0/86 | — | — | — | — | 0/10 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/57 | 0/81 | 0/34 | 0/86 | — | — | — | — | 0/10 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/57 | 0/81 | 0/34 | 0/86 | — | — | — | — | 0/10 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 10 | 5.0% | **WARN** (Hard decides) |

- WARN hardware: 44% of wins flagged "Research everything"
- WARN platform: 68% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 32 | 35.6% |
| hardware | archetype | hardware_premium | 110 | 25 | 22.7% |
| hardware | path | dominance | 39 | 39 | 100.0% |
| hardware | path | marketCap | 161 | 18 | 11.2% |
| hardware | pivoted | no | 39 | 39 | 100.0% |
| hardware | pivoted | yes | 161 | 18 | 11.2% |
| platform | archetype | platform_ads | 200 | 81 | 40.5% |
| platform | path | legacy | 42 | 41 | 97.6% |
| platform | path | marketCap | 158 | 40 | 25.3% |
| platform | pivoted | no | 42 | 41 | 97.6% |
| platform | pivoted | yes | 158 | 40 | 25.3% |
| saas | archetype | enterprise_saas | 200 | 34 | 17.0% |
| saas | path | legacy | 186 | 34 | 18.3% |
| saas | path | marketCap | 14 | 0 | 0.0% |
| saas | pivoted | no | 14 | 0 | 0.0% |
| saas | pivoted | yes | 186 | 34 | 18.3% |
| moonshot | archetype | ai_agi | 89 | 48 | 53.9% |
| moonshot | archetype | ai_scale_fusion | 62 | 20 | 32.3% |
| moonshot | archetype | quantum_hardware | 49 | 18 | 36.7% |
| moonshot | path | marketCap | 158 | 69 | 43.7% |
| moonshot | path | moonshot | 42 | 17 | 40.5% |
| moonshot | pivoted | no | 42 | 17 | 40.5% |
| moonshot | pivoted | yes | 158 | 69 | 43.7% |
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
| probe-poach | path | dominance | 180 | 6 | 3.3% |
| probe-poach | path | marketCap | 20 | 4 | 20.0% |
| probe-poach | pivoted | no | 180 | 6 | 3.3% |
| probe-poach | pivoted | yes | 20 | 4 | 20.0% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.51 | 0.00 | 0.51 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 50% (0.25/yr), recession_hits 16% (0.08/yr), local_paper_story 9% (0.05/yr), mentor_offer 7% (0.03/yr), landlord_power_bill 5% (0.02/yr) |
| naive | 2.85 | 0.25 | 2.60 | 2.54 | 12% / 22% | 0.07 | 0.17 | star_poached 6% (0.17/yr), viral_hit 6% (0.17/yr), hiring_fair 6% (0.16/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.13/yr) |
| hardware | 6.08 | 3.07 | 3.01 | 2.99 | 10% / 17% | 0.10 | 0.32 | star_poached 10% (0.32/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.34 | 2.91 | 3.43 | 3.42 | 8% / 13% | 0.04 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.22/yr), critical_bug 4% (0.15/yr), security_breach 4% (0.14/yr), viral_hit 4% (0.14/yr) |
| saas | 6.14 | 2.96 | 3.18 | 3.18 | 9% / 17% | 0.02 | 0.28 | star_poached 9% (0.28/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), platform_policy_change 4% (0.13/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.95 | 2.70 | 3.25 | 3.23 | 9% / 14% | 0.02 | 0.26 | star_poached 8% (0.26/yr), outage_minor 7% (0.23/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), outage_major 4% (0.14/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.43 | 14% / 22% | 0.10 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 12% (0.17/yr), bad_review 9% (0.13/yr), distribution_deal 8% (0.12/yr), platform_policy_change 8% (0.11/yr) |
| probe-notree | 1.63 | 0.00 | 1.63 | 1.63 | 16% / 18% | 0.00 | 0.01 | viral_hit 10% (0.17/yr), critical_bug 8% (0.13/yr), era2_dawn 7% (0.12/yr), supplier_shortage 7% (0.12/yr), trade_show 6% (0.11/yr) |
| probe-spam | 1.35 | 0.00 | 1.35 | 1.28 | — | 0.00 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), supplier_shortage 9% (0.12/yr), distribution_deal 8% (0.11/yr), bad_review 8% (0.10/yr) |
| probe-money | 2.71 | 0.44 | 2.27 | 2.21 | 11% / 19% | 0.09 | 0.16 | star_poached 7% (0.16/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), supplier_shortage 5% (0.11/yr) |
| probe-poach | 5.17 | 2.28 | 2.89 | 2.38 | 14% / 18% | 0.09 | 0.37 | star_poached 13% (0.37/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.13/yr), hiring_fair 4% (0.13/yr), bad_review 4% (0.10/yr) |
| all bots | 4.88 | 2.11 | 2.77 | 2.52 | 10% / 22% | 0.06 | 0.22 | star_poached 8% (0.22/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), bad_review 4% (0.11/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 76% | 16 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,674 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 117 (1980) · 92% | 260 (1982) · 65% | 730 (1991) · 4% | 1252 (2001) · 2% | — | — | 153 | $5,471,367 | $29,364,119 | -$81,109 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1781 (2012) · 100% | 2608 (2027) · 81% | 400 | $209,915,400,120 | $3,540,641,319,832 | $2,706,152,774,008 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1788 (2012) · 100% | 2608 (2027) · 81% | 400 | $650,348,919,526 | $9,589,406,554,569 | $5,905,554,686,635 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 243 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 93% | 1906 (2014) · 93% | 2539 (2026) · 93% | 400 | $1,601,853,240,179 | $32,549,942,867,794 | $22,866,450,828,907 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 219 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 92% | 1800 (2012) · 88% | 2327 (2022) · 88% | 400 | $1,173,785,908,983 | $17,740,319,217,261 | $12,238,289,451,206 |
| probe-garage | — | 4 (1978) · 100% | 646 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1335 (2003) · 100% | 1988 (2016) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,419,928,402 | $1,093,274,833 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 251 (1982) · 25% | 260 (1982) · 67% | 730 (1991) · 3% | — | — | — | 4 | $204,205 | $1,399,695 | -$3,353 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $7,694 | $265,084 | -$603 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 51% | 1252 (2001) · 1% | — | — | 39 | $3,949,942 | $30,273,129 | -$80,880 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 77% | 260 (1982) · 70% | 730 (1991) · 13% | 1252 (2001) · 13% | 1773 (2011) · 13% | 2608 (2027) · 10% | 45 | $3,662,437 | $21,140,786 | -$110,733 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4716 | 0 | — |
| naive | 75070 | 0 | — |
| hardware | 7237691 | 0 | — |
| platform | 6395464 | 0 | — |
| saas | 7387809 | 0 | — |
| moonshot | 4910773 | 0 | — |
| probe-garage | 78168 | 0 | — |
| probe-notree | 19535 | 0 | — |
| probe-spam | 21629 | 0 | — |
| probe-money | 105858 | 0 | — |
| probe-poach | 424469 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3657132 ticks in 1984.8 s on 2 worker(s) → 902.2 ms of wall time per game, 1843 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 21.4 | 16.8 | 62.3 | 949.1 |
| naive | 281.1 | 242.2 | 668.2 | 790.2 |
| hardware | 6008.7 | 5601.0 | 9756.3 | 1858.1 |
| platform | 4408.8 | 4372.0 | 7769.9 | 1392.7 |
| saas | 3689.9 | 3852.7 | 4845.0 | 1130.0 |
| moonshot | 2866.7 | 3169.8 | 4051.7 | 972.9 |
| probe-garage | 1495.8 | 1466.8 | 1856.5 | 428.0 |
| probe-notree | 99.3 | 93.3 | 157.7 | 350.8 |
| probe-spam | 55.5 | 49.8 | 100.8 | 322.2 |
| probe-money | 349.2 | 335.4 | 567.0 | 481.1 |
| probe-poach | 550.1 | 124.2 | 3859.2 | 887.5 |

