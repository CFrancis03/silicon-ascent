# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1 --bots naive,novice`
Commit: 450c4ba · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `d4447ce50d4e19d0` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | 0 strategy bot(s) run | **NO DATA** | needs ≥ 4 strategy bots in the run |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: naive 0% | **PASS** | lead check skipped (< 4 strategy bots) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | — | **NO DATA** | no strategy bots run |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | no victories | **NO DATA** | — |

**Overall: FAIL** (2/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 475 (1987) | — | — | bankruptcy 130, timeout 67, fired 3 |
| novice | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 170, fired 16, bankruptcy 14 |

- **naive** — Naive (research everything, hire max): Hires every affordable candidate, upgrades the office when full, queues every available node cheapest-first, ships one default product per category, raises every round at max.
- **novice** — Novice (naive + advisor): The naive bot that heeds the advisor: holds what the shown advice says to hold for a quarter, and applies the top item's fix each week.

## Victory paths

No victories.

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 1.2, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 67 | $8,529,134,907,286 | $7,289,330,894,653 | $9,290,851,236,704 | 0 (0.0%) |
| novice | 177 | $17,521,564,740,434 | $9,866,272,967,537 | $19,561,558,855,750 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| naive | 0.552 (n 68; 0.447–0.685) | 0.000 | 0 (0%) | 0.375 (n 67; 0.325–0.449) | 4.080 | 66 (33%) | 0.179 (n 67; 0.154–0.217) | 3.367 | 0 (0%) |
| novice | 0.512 (n 185; 0.411–0.629) | 0.931 | 0 (0%) | 0.419 (n 179; 0.377–0.482) | 3.644 | 175 (88%) | 0.323 (n 178; 0.266–0.403) | 3.610 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| naive | 0.000 (n 68; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 67; 1.000–1.000) | 1.000 | 67 (34%) | 0.000 (n 67; 0.000–0.000) | 1.000 | 1 (1%) |
| novice | 0.000 (n 185; 0.000–0.000) | 0.000 | 10 (5%) | 1.000 (n 179; 1.000–1.000) | 1.000 | 181 (91%) | 0.000 (n 178; 0.000–0.000) | 1.000 | 1 (1%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| naive | 0.000 (n 68; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 67; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 67; 0.000–0.000) | 0.264 | 33 (17%) |
| novice | 0.000 (n 185; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 179; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 178; 0.000–0.000) | 0.000 | 74 (37%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| naive | 8.394 (n 68; 7.992–8.732) | 10.6 | 166 (83%) | 6.002 (n 67; 5.858–6.343) | 8.189 | 68 (34%) | 5.219 (n 67; 4.895–5.479) | 8.062 | 67 (34%) |
| novice | 7.969 (n 185; 7.317–8.530) | 9.834 | 200 (100%) | 6.712 (n 179; 6.506–6.914) | 7.626 | 185 (93%) | 5.053 (n 178; 4.909–5.241) | 8.181 | 177 (89%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | — | — | — | — / 2.400 / 6.500 |
| dominance | hardware | — | — | — | 1.000 / 1.000 / 2.000 |
| legacy | platform | — | — | — | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | — | — | — | 4.800 / 5.700 / 6.900 |

## Causes of defeat

| Bot | bankruptcy | fired | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk | Top bankruptcy causes |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| naive | 130 (65%) | 3 (2%) | 67 (34%) | 130 (65.0%, 397 (1985)) | 0 (0%) | one-off 99, era-costs 31 |
| novice | 14 (7%) | 16 (8%) | 170 (85%) | 14 (7.0%, 534 (1988)) | 0 (0%) | one-off 12, revenue-drop 2 |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | naive | novice |
| --- | --- | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (100%) | — (100%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) |
| Velocity | Five Nines (`ds_five_nines`) | — (90%) | — (100%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (89%) | — (100%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (13%) | — (25%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (36%) | — (74%) |
| Culture | Hustle (`nw_hustle`) | — (83%) | — (100%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (83%) | — (100%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (83%) | — (100%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (83%) | — (100%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (83%) | — (100%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (34%) | — (92%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (32%) | — (69%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (2%) | — (21%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (34%) | — (5%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (84%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (34%) | — (89%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (34%) | — (89%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (49%) | — (100%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) |
| Architecture | Modular Services (`sw_modular_services`) | — (34%) | — (90%) |
| Design Ethos | Craft (`ds_craft`) | — (34%) | — (93%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (34%) | — (89%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (29%) | — (85%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (11%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | — | — | — |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | — | — | — |
| Move Fast (`ds_move_fast`) | platform (0.80) | — | — | — |
| Five Nines (`ds_five_nines`) | saas (0.90) | — | — | — |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | — | — | — |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | — | — | — |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | — | — | — |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | — | — | — |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | — | — | — |
| Hustle (`nw_hustle`) | platform (0.70) | — | — | — |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | — | — | — |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | — | — | — |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | — | — | — |
| Premium (`ds_premium`) | saas (0.60) | — | — | — |
| Mass Market (`ds_mass_market`) | hardware (0.50) | — | — | — |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | — | — | — |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | — | — | — |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | — | — | — |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | — | — | — |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | — | — | — |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | — | — | — |
| Privacy First (`ai_privacy_first`) | saas (1.00) | — | — | — |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | — | — | — |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | — | — | — |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | — | — | — |
| Asset-Light (`nw_asset_light`) | platform (0.90) | — | — | — |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | — | — | — |
| Open Platform (`sw_open_platform`) | platform (0.90) | — | — | — |
| Safety-First (`ai_safety_first`) | saas (0.80) | — | — | — |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | — | — | — |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | — | — | — |
| Customer Success (`ds_customer_success`) | saas (0.90) | — | — | — |
| Monolith (`sw_monolith`) | hardware (0.70) | — | — | — |
| Modular Services (`sw_modular_services`) | saas (0.80) | — | — | — |
| Craft (`ds_craft`) | hardware (0.80) | — | — | — |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | — | — | — |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | — | — | — |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | — | — | — |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | — | — | — |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | — | — | — |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | — | — | — |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | — | — | — |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | naive | novice |
| --- | --- | --- | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — |
| Research everything | purchasedCount > 121 | naive | — | — |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — |

No probes in this run (add `--bots probes` or `--bots all`).

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| naive | 5.68 | 2.78 | 2.89 | 2.38 | 8% / 20% | 0.06 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.14/yr), offsite_request 4% (0.13/yr), hiring_fair 4% (0.13/yr), distribution_deal 4% (0.10/yr) |
| novice | 6.39 | 3.30 | 3.09 | 3.09 | 7% / 17% | 0.07 | 0.20 | star_poached 6% (0.20/yr), viral_hit 4% (0.14/yr), hiring_fair 4% (0.13/yr), offsite_request 4% (0.13/yr), union_drive 4% (0.12/yr) |
| all bots | 6.17 | 3.14 | 3.03 | 2.99 | 7% / 20% | 0.06 | 0.20 | star_poached 6% (0.20/yr), viral_hit 5% (0.14/yr), hiring_fair 4% (0.13/yr), offsite_request 4% (0.13/yr), union_drive 4% (0.11/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 105 (1980) · 100% | 260 (1982) · 83% | 730 (1991) · 34% | 1252 (2001) · 34% | 1953 (2015) · 34% | 2608 (2027) · 34% | 232 | $8,624,494 | $45,118,408 | -$71,963 |
| novice | 0 (1978) · 100% | 5 (1978) · 100% | 115 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 90% | 1773 (2011) · 89% | 2295 (2021) · 89% | 400 | $987,168,392,698 | $18,076,228,983,476 | $9,906,884,955,878 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| naive | 416795 | 0 | — |
| novice | 1006133 | 0 | — |

## Timing (wall clock; varies between machines and runs)

400 games, 914594 ticks in 629.6 s on 4 worker(s) → 1574.0 ms of wall time per game, 1453 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| naive | 3667.8 | 842.7 | 9868.7 | 2586.4 |
| novice | 8879.7 | 9687.7 | 11769.0 | 2814.6 |

