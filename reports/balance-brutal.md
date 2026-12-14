# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1`
Commit: 04c84ad · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `2cb110eb33c7a827` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 18%, hardware 36%, moonshot 42%, platform 42% | **FAIL** | 3 in band; tightest group: 3 bot(s), spread 6.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: platform 42%; lead over #4 strategy: 24.0 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 7% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2831 (n=287 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | bankruptcy 113, sold 87 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 359 (1984) | — | — | bankruptcy 175, fired 25 |
| hardware | strategy | 200 | 35.5% (29.2%–42.3%) | 71 / 129 | 3495 (2044) | 2475 (2025) | legacy 71 | timeout 129 |
| platform | strategy | 200 | 42.0% (35.4%–48.9%) | 84 / 116 | 3495 (2044) | 2786 (2031) | legacy 84 | timeout 116 |
| saas | strategy | 200 | 18.0% (13.3%–23.9%) | 36 / 164 | 3495 (2044) | 3404 (2043) | marketCap 36 | timeout 150, bankruptcy 14 |
| moonshot | strategy | 200 | 41.5% (34.9%–48.4%) | 83 / 117 | 3207 (2039) | 3054 (2036) | moonshot 57, legacy 18, dominance 6, marketCap 2 | timeout 90, bankruptcy 24, fired 3 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 271 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 738 (1992) | — | — | bankruptcy 184, fired 16 |
| probe-poach | probe | 200 | 6.5% (3.8%–10.8%) | 13 / 187 | 292 (1983) | 2630 (2028) | legacy 13 | bankruptcy 174, timeout 12, fired 1 |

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
| dominance | 6 | 2888 (2033) | moonshot 6 |
| legacy | 186 | 2560 (2027) | platform 84, hardware 71, moonshot 18, probe-poach 13 |
| marketCap | 38 | 3408 (2043) | saas 36, moonshot 2 |
| moonshot | 57 | 3177 (2038) | moonshot 57 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above today's bar ($46,500,000,000,000).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 142 | $3,926,379,187,160 | $2,692,030,776,031 | $5,800,837,294,440 | 0 (0.0%) |
| platform | 163 | $9,669,704,428,452 | $8,227,127,448,724 | $11,630,829,319,618 | 0 (0.0%) |
| saas | 186 | $39,330,793,597,306 | $33,417,953,188,636 | $45,435,679,274,159 | 36 (18.0%) |
| moonshot | 175 | $23,178,729,326,081 | $17,377,796,489,227 | $30,416,186,295,821 | 2 (1.0%) |
| probe-poach | 20 | $5,247,783,723,918 | $4,495,737,793,757 | $6,993,090,241,188 | 0 (0.0%) |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 71 | 6 | 61 (86%) | 4 | 61 (86%) | 28% | 60 (85%) |
| moonshot | 18 | 2 | 17 (94%) | 2 | 16 (89%) | 52% | 15 (83%) |
| platform | 84 | 8 | 84 (100%) | 2 | 44 (52%) | 65% | 78 (93%) |
| probe-poach | 13 | 6 | 11 (85%) | 2 | 10 (77%) | 33% | 11 (85%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 35 | 36.8% | legacy 35 | 2490 (2025) |
| hardware | Platform Ecosystem × Open Platform | 50 | 23 | 46.0% | legacy 23 | 2538 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 12 | 27.3% | legacy 12 | 2457 (2025) |
| hardware | Platform Ecosystem × none | 1 | 0 | 0.0% | — | — |
| hardware | Vertical Integration | 105 | 36 | 34.3% | legacy 36 | 2348 (2023) |
| hardware | Vertical Integration × Open Platform | 49 | 16 | 32.7% | legacy 16 | 2501 (2025) |
| hardware | Vertical Integration × Walled Garden | 56 | 20 | 35.7% | legacy 20 | 2199 (2020) |
| platform | Platform Ecosystem | 200 | 84 | 42.0% | legacy 84 | 2786 (2031) |
| platform | Platform Ecosystem × Open Platform | 177 | 76 | 42.9% | legacy 76 | 2800 (2031) |
| platform | Platform Ecosystem × Walled Garden | 23 | 8 | 34.8% | legacy 8 | 2411 (2024) |
| saas | Platform Ecosystem | 145 | 28 | 19.3% | marketCap 28 | 3397 (2043) |
| saas | Platform Ecosystem × Open Platform | 16 | 5 | 31.3% | marketCap 5 | 3456 (2044) |
| saas | Platform Ecosystem × Walled Garden | 56 | 11 | 19.6% | marketCap 11 | 3417 (2043) |
| saas | Platform Ecosystem × none | 73 | 12 | 16.4% | marketCap 12 | 3384 (2042) |
| saas | Vertical Integration | 41 | 8 | 19.5% | marketCap 8 | 3408 (2043) |
| saas | Vertical Integration × Open Platform | 10 | 3 | 30.0% | marketCap 3 | 3361 (2042) |
| saas | Vertical Integration × Walled Garden | 12 | 2 | 16.7% | marketCap 2 | 3426 (2043) |
| saas | Vertical Integration × none | 19 | 3 | 15.8% | marketCap 3 | 3443 (2043) |
| saas | none | 14 | 0 | 0.0% | — | — |
| saas | none × none | 14 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 106 | 45 | 42.5% | moonshot 34, dominance 5, legacy 4, marketCap 2 | 3152 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 38 | 18 | 47.4% | moonshot 15, dominance 1, legacy 1, marketCap 1 | 3077 (2036) |
| moonshot | Platform Ecosystem × Walled Garden | 27 | 8 | 29.6% | moonshot 7, dominance 1 | 3158 (2038) |
| moonshot | Platform Ecosystem × none | 41 | 19 | 46.3% | moonshot 12, dominance 3, legacy 3, marketCap 1 | 3177 (2038) |
| moonshot | Vertical Integration | 82 | 38 | 46.3% | moonshot 23, legacy 14, dominance 1 | 2917 (2033) |
| moonshot | Vertical Integration × Open Platform | 36 | 21 | 58.3% | moonshot 12, legacy 9 | 2967 (2034) |
| moonshot | Vertical Integration × Walled Garden | 14 | 4 | 28.6% | moonshot 3, dominance 1 | 3160 (2038) |
| moonshot | Vertical Integration × none | 32 | 13 | 40.6% | moonshot 8, legacy 5 | 2858 (2032) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 113 (56%) | — | 87 (44%) | — | 113 (56.5%, 28 (1978)) |
| naive | 175 (88%) | 25 (13%) | — | — | 175 (87.5%, 337 (1984)) |
| hardware | — | — | — | 129 (100%) | — |
| platform | — | — | — | 116 (100%) | — |
| saas | 14 (9%) | — | — | 150 (91%) | 14 (7.0%, 458 (1986)) |
| moonshot | 24 (21%) | 3 (3%) | — | 90 (77%) | 14 (7.0%, 542 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 271 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 160 (1981)) |
| probe-money | 184 (92%) | 16 (8%) | — | — | 160 (80.0%, 606 (1989)) |
| probe-poach | 174 (93%) | 1 (1%) | — | 12 (6%) | 174 (87.0%, 286 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 65% (71%) | 17% (17%) | 43% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 35% (30%) | 83% (83%) | 57% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (83%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 51% (55%) | 88% (83%) | 0% (7%) | 37% (42%) | — (52%) | — (0%) | — (6%) | — (44%) | 31% (44%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | 49% (45%) | 12% (17%) | 100% (94%) | 63% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 69% (43%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 13% (10%) | 13% (14%) | 56% (53%) | 78% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 8% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (73%) | 70% (70%) | 21% (21%) | 42% (36%) | 22% (18%) | — (71%) | — (0%) | — (2%) | — (74%) | 69% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 17% (21%) | 65% (65%) | 3% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 23% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (11%) | 51% (53%) | 0% (0%) | 22% (21%) | 46% (41%) | — (6%) | — (0%) | — (0%) | — (49%) | 92% (27%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (4%) | 49% (48%) | 100% (100%) | 78% (73%) | 54% (53%) | — (6%) | — (0%) | — (0%) | — (38%) | 8% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (62%) | 39% (42%) | 61% (66%) | 8% (10%) | 31% (37%) | — (0%) | — (0%) | — (0%) | — (28%) | 31% (28%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 61% (58%) | 39% (34%) | 92% (84%) | 69% (58%) | — (0%) | — (0%) | — (0%) | — (46%) | 69% (34%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 77% (76%) | 100% (100%) | 0% (20%) | 40% (37%) | — (0%) | — (0%) | — (0%) | — (57%) | 69% (45%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (61%) | 23% (25%) | 0% (0%) | 100% (76%) | 60% (62%) | — (0%) | — (0%) | — (0%) | — (19%) | 31% (17%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 49% (55%) | 0% (0%) | 72% (55%) | 54% (45%) | — (0%) | — (0%) | — (0%) | — (48%) | 85% (33%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 51% (45%) | 15% (17%) | 14% (16%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (48%) | 15% (28%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (63%) | 0% (0%) | 85% (83%) | 14% (24%) | 46% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 17% (13%) | 31% (10%) | 84% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (62%) | 100% (98%) | 83% (88%) | 69% (86%) | 16% (19%) | — (0%) | — (0%) | — (0%) | — (42%) | 100% (67%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 44% (50%) | 0% (0%) | 56% (66%) | 24% (27%) | — (0%) | — (0%) | — (0%) | — (31%) | 23% (31%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (64%) | 56% (48%) | 100% (100%) | 44% (31%) | 76% (73%) | — (0%) | — (0%) | — (0%) | — (28%) | 77% (35%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (0%) | 0% (0%) | 100% (100%) | 0% (0%) | 63% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (1%) | 24% (22%) | 0% (0%) | 100% (93%) | 37% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 77% (10%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 61% (52%) | 0% (0%) | 17% (19%) | 87% (80%) | — (0%) | — (0%) | — (0%) | — (2%) | 54% (7%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 39% (48%) | 62% (57%) | 6% (33%) | 13% (11%) | — (0%) | — (0%) | — (0%) | — (0%) | 46% (7%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | 35% (46%) | 11% (10%) | 6% (8%) | 88% (79%) | — (0%) | — (0%) | — (0%) | — (0%) | 62% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 30% (35%) | 89% (91%) | 94% (85%) | 12% (9%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (5%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 45% (50%) | 10% (12%) | 36% (34%) | 14% (21%) | — (0%) | — (0%) | — (0%) | — (0%) | 31% (5%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 55% (50%) | 90% (89%) | 22% (13%) | 47% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 69% (9%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 4% (10%) | 81% (75%) | 49% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 48% (70%) | 19% (19%) | 51% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 56% (55%) | 86% (84%) | 14% (11%) | 47% (39%) | — (0%) | — (0%) | — (0%) | — (37%) | 46% (7%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (16%) | 44% (46%) | 14% (17%) | 86% (82%) | 53% (55%) | — (0%) | — (0%) | — (0%) | — (31%) | 54% (8%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 63% (69%) | 46% (42%) | 14% (16%) | 52% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 54% (9%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (1%) | 37% (32%) | 54% (58%) | 86% (78%) | 48% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 46% (5%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (4%) | 82% (81%) | 12% (10%) | 47% (43%) | 42% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 100% (12%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 18% (20%) | 88% (90%) | 53% (50%) | 58% (54%) | — (0%) | — (0%) | — (0%) | — (4%) | 0% (2%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 55% (53%) | 0% (0%) | 37% (34%) | — (0%) | — (0%) | — (0%) | — (0%) | 62% (9%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (0%) | 49% (47%) | 0% (0%) | 64% (54%) | 63% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 38% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (2%) | 11% (20%) | 81% (79%) | 55% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 8% (1%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 40% (59%) | 11% (10%) | 37% (34%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 4% (34%) | 14% (8%) | 13% (14%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 10% (30%) | 3% (5%) | 59% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 65% | 0.93 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 88% | 1.06 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 100% | 1.07 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 78% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.01 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 65% | 1.02 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 51% | 0.97 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 61% | 0.92 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 84% | 92% | 1.09 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 76% | 100% | 1.32 |
| Premium (`ds_premium`) | saas (0.60) | 55% | 72% | 1.31 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 51% | 1.13 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 85% | 1.02 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 84% | 1.04 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 98% | 100% | 1.03 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 66% | 56% | 0.85 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 93% | 100% | 1.08 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 80% | 87% | 1.09 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 62% | 1.09 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 79% | 88% | 1.12 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 89% | 0.99 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 45% | 0.90 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 90% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 75% | 81% | 1.08 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 70% | 48% | 0.68 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 86% | 1.03 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 82% | 86% | 1.05 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 63% | 0.93 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 78% | 86% | 1.11 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 82% | 1.01 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 88% | 0.98 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.96 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 54% | 64% | 1.19 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 79% | 81% | 1.02 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 59% | 40% | 0.69 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 8% | 14% | 1.74 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 49% | 59% | 1.22 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/71 | 0/84 | 0/36 | 0/83 | — | — | — | — | 0/13 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/71 | 0/84 | 0/36 | 0/83 | — | — | — | — | 0/13 |
| Research everything | purchasedCount > 121 | naive | — | — | 29/71 **WARN** | 60/84 **WARN** | 36/36 **WARN** | 83/83 **WARN** | — | — | — | — | 13/13 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/71 | 0/84 | 0/36 | 0/83 | — | — | — | — | 0/13 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/71 | 0/84 | 0/36 | 0/83 | — | — | — | — | 0/13 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/71 | 0/84 | 0/36 | 0/83 | — | — | — | — | 0/13 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 13 | 6.5% | **WARN** (Hard decides) |

- WARN hardware: 41% of wins flagged "Research everything"
- WARN platform: 71% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 36 | 40.0% |
| hardware | archetype | hardware_premium | 110 | 35 | 31.8% |
| hardware | path | dominance | 56 | 56 | 100.0% |
| hardware | path | marketCap | 144 | 15 | 10.4% |
| hardware | pivoted | no | 56 | 56 | 100.0% |
| hardware | pivoted | yes | 144 | 15 | 10.4% |
| platform | archetype | platform_ads | 200 | 84 | 42.0% |
| platform | path | legacy | 41 | 41 | 100.0% |
| platform | path | marketCap | 159 | 43 | 27.0% |
| platform | pivoted | no | 41 | 41 | 100.0% |
| platform | pivoted | yes | 159 | 43 | 27.0% |
| saas | archetype | enterprise_saas | 200 | 36 | 18.0% |
| saas | path | legacy | 186 | 36 | 19.4% |
| saas | path | marketCap | 14 | 0 | 0.0% |
| saas | pivoted | no | 14 | 0 | 0.0% |
| saas | pivoted | yes | 186 | 36 | 19.4% |
| moonshot | archetype | ai_agi | 89 | 49 | 55.1% |
| moonshot | archetype | ai_scale_fusion | 62 | 17 | 27.4% |
| moonshot | archetype | quantum_hardware | 49 | 17 | 34.7% |
| moonshot | path | marketCap | 169 | 77 | 45.6% |
| moonshot | path | moonshot | 31 | 6 | 19.4% |
| moonshot | pivoted | no | 31 | 6 | 19.4% |
| moonshot | pivoted | yes | 169 | 77 | 45.6% |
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
| probe-poach | archetype | hardware_premium | 99 | 11 | 11.1% |
| probe-poach | path | dominance | 180 | 6 | 3.3% |
| probe-poach | path | marketCap | 20 | 7 | 35.0% |
| probe-poach | pivoted | no | 180 | 6 | 3.3% |
| probe-poach | pivoted | yes | 20 | 7 | 35.0% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.36 | 0.00 | 0.36 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 50% (0.18/yr), recession_hits 27% (0.10/yr), bank_manager_visit 13% (0.05/yr), burnout_wave 3% (0.01/yr), local_paper_story 3% (0.01/yr) |
| naive | 2.85 | 0.25 | 2.60 | 2.54 | 12% / 22% | 0.07 | 0.17 | star_poached 6% (0.17/yr), viral_hit 6% (0.17/yr), hiring_fair 6% (0.16/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.13/yr) |
| hardware | 6.04 | 3.04 | 3.00 | 2.99 | 11% / 16% | 0.09 | 0.32 | star_poached 11% (0.32/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.34 | 2.91 | 3.43 | 3.42 | 8% / 13% | 0.04 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.21/yr), critical_bug 4% (0.15/yr), security_breach 4% (0.14/yr), viral_hit 4% (0.14/yr) |
| saas | 6.13 | 2.96 | 3.17 | 3.16 | 9% / 17% | 0.03 | 0.28 | star_poached 9% (0.28/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), platform_policy_change 4% (0.13/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.95 | 2.70 | 3.24 | 3.24 | 9% / 15% | 0.02 | 0.26 | star_poached 8% (0.26/yr), outage_minor 7% (0.23/yr), critical_bug 5% (0.15/yr), outage_major 4% (0.14/yr), viral_hit 4% (0.13/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.43 | 14% / 22% | 0.10 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 12% (0.17/yr), bad_review 9% (0.13/yr), distribution_deal 8% (0.12/yr), platform_policy_change 8% (0.11/yr) |
| probe-notree | 1.63 | 0.00 | 1.63 | 1.63 | 16% / 18% | 0.00 | 0.01 | viral_hit 10% (0.17/yr), critical_bug 8% (0.13/yr), era2_dawn 7% (0.12/yr), supplier_shortage 7% (0.12/yr), trade_show 6% (0.11/yr) |
| probe-spam | 1.35 | 0.00 | 1.35 | 1.28 | — | 0.00 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), supplier_shortage 9% (0.12/yr), distribution_deal 8% (0.11/yr), bad_review 8% (0.10/yr) |
| probe-money | 2.71 | 0.44 | 2.27 | 2.21 | 11% / 19% | 0.09 | 0.16 | star_poached 7% (0.16/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), supplier_shortage 5% (0.11/yr) |
| probe-poach | 5.13 | 2.26 | 2.87 | 2.38 | 13% / 16% | 0.09 | 0.35 | star_poached 12% (0.35/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.14/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.86 | 2.10 | 2.76 | 2.52 | 10% / 22% | 0.06 | 0.22 | star_poached 8% (0.22/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), bad_review 4% (0.10/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 64% | 13 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,582 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 117 (1980) · 92% | 260 (1982) · 65% | 730 (1991) · 4% | 1252 (2001) · 2% | — | — | 153 | $5,471,367 | $29,364,119 | -$81,109 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1779 (2012) · 100% | 2608 (2027) · 72% | 400 | $239,938,468,410 | $3,783,444,633,111 | $2,714,560,260,155 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1788 (2012) · 100% | 2608 (2027) · 83% | 400 | $724,568,188,371 | $9,940,777,719,904 | $5,694,432,855,287 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 243 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 93% | 1904 (2014) · 93% | 2547 (2026) · 93% | 400 | $2,091,188,286,133 | $40,879,083,169,134 | $28,625,968,211,612 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 219 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 92% | 1801 (2012) · 88% | 2323 (2022) · 88% | 400 | $1,613,125,718,266 | $23,323,061,274,319 | $16,362,749,513,621 |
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
| random | 4632 | 0 | — |
| naive | 75070 | 0 | — |
| hardware | 6957516 | 0 | — |
| platform | 6416567 | 0 | — |
| saas | 7382157 | 0 | — |
| moonshot | 5045821 | 0 | — |
| probe-garage | 78168 | 0 | — |
| probe-notree | 19535 | 0 | — |
| probe-spam | 21629 | 0 | — |
| probe-money | 105858 | 0 | — |
| probe-poach | 408126 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3639979 ticks in 3245.0 s on 2 worker(s) → 1475.0 ms of wall time per game, 1122 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 38.6 | 28.0 | 113.2 | 1776.0 |
| naive | 512.4 | 420.3 | 1133.1 | 1440.3 |
| hardware | 7553.5 | 7847.4 | 10310.0 | 2405.9 |
| platform | 6867.7 | 7203.7 | 9258.1 | 2168.2 |
| saas | 6880.1 | 7210.7 | 9043.6 | 2106.0 |
| moonshot | 5456.1 | 5876.7 | 7986.6 | 1843.1 |
| probe-garage | 2933.0 | 2928.4 | 3746.0 | 839.2 |
| probe-notree | 180.1 | 155.0 | 328.7 | 635.9 |
| probe-spam | 116.2 | 111.8 | 209.6 | 674.5 |
| probe-money | 770.6 | 721.2 | 1362.9 | 1061.7 |
| probe-poach | 1080.4 | 251.2 | 7242.5 | 1766.0 |

