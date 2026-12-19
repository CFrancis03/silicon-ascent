# Balance report

Command: `npm run balance -- --runs 400 --difficulty hard --seed 1 --bots saas`
Commit: unknown · difficulty **hard** · 400 runs per bot · base seed 1
Results fingerprint: `050926032fe3adf7` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | 1 strategy bot(s) run | **NO DATA** | needs ≥ 4 strategy bots in the run |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: saas 56% | **PASS** | lead check skipped (< 4 strategy bots) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 36/42 covered | **FAIL** | missing: ds_move_fast, nw_mercenaries, nw_hustle, ai_data_maximalism, nw_own_the_metal, hw_volume_fabs |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3357 (n=225 wins, all bots) | **PASS** | — |

**Overall: FAIL** (2/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| saas | strategy | 400 | 56.3% (51.4%–61.0%) | 225 / 175 | 3453 (2044) | 3357 (2042) | marketCap 225 | timeout 164, bankruptcy 11 |

- **saas** — Enterprise SaaS: Dev tools → business DB / office → network gear → SaaS + cloud → enterprise AI; aims for Market Cap.

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| marketCap | 225 | 3357 (2042) | saas 225 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 0.96, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| saas | 389 | $55,146,909,098,935 | $51,003,310,006,125 | $55,717,998,465,959 | 225 (56.3%) |

## Contract research and the Dominance clock (M35)

Labs: Σ contract research spend ÷ Σ revenue over every finished run's weeks in era 4+ and in eras 5–6; "using labs" = runs that spent on labs in eras 5–6, and their share. Dominance: the median over runs of each run's era-6 median x (5th-best qualifying share ÷ the bar; p25–p75) and the median longest run of weeks at x ≥ 1 (era 5+).

| Bot | Runs | Labs ÷ revenue, era 4+ | Era 5–6 | Using labs (era 5–6) · share | Era-6 median x | Longest at bar (wk) | Dominance wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| saas | 400 | 9.28% | 9.28% | 389 · 9.28% | 0.50 (n 389; 0.45–0.56) | 0 | 0 |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **saas** (calibrates) | 0.000 (n 389; 0.000–0.000) | 0.000 | 0 (0%) | 1.116 (n 389; 0.932–1.261) | 3.999 | 345 (86%) | 2.200 (n 389; 1.913–2.484) | 11.6 | 380 (95%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| saas | 0.000 (n 389; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 389; 1.000–1.000) | 1.000 | 386 (97%) | 0.000 (n 389; 0.000–0.000) | 3.000 | 320 (80%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| saas | 0.000 (n 389; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 389; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 389; 0.000–0.000) | 0.000 | 0 (0%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| saas | 5.888 (n 389; 5.211–6.513) | 6.184 | 356 (89%) | 4.519 (n 389; 4.251–4.797) | 7.162 | 373 (93%) | 6.845 (n 389; 6.286–7.295) | 9.808 | 388 (97%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.116 | 2.200 | — / 2.400 / 6.500 |
| dominance | hardware | — | — | — | 1.000 / 1.000 / 2.000 |
| legacy | platform | — | — | — | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | — | — | — | 4.800 / 5.700 / 6.900 |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| saas | Platform Ecosystem | 308 | 176 | 57.1% | marketCap 176 | 3358 (2042) |
| saas | Platform Ecosystem × Open Platform | 44 | 30 | 68.2% | marketCap 30 | 3378 (2042) |
| saas | Platform Ecosystem × Walled Garden | 117 | 63 | 53.8% | marketCap 63 | 3365 (2042) |
| saas | Platform Ecosystem × none | 147 | 83 | 56.5% | marketCap 83 | 3339 (2041) |
| saas | Vertical Integration | 81 | 49 | 60.5% | marketCap 49 | 3352 (2042) |
| saas | Vertical Integration × Open Platform | 13 | 10 | 76.9% | marketCap 10 | 3339 (2041) |
| saas | Vertical Integration × Walled Garden | 29 | 14 | 48.3% | marketCap 14 | 3362 (2042) |
| saas | Vertical Integration × none | 39 | 25 | 64.1% | marketCap 25 | 3339 (2041) |
| saas | none | 11 | 0 | 0.0% | — | — |
| saas | none × none | 11 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk | Top bankruptcy causes |
| --- | ---: | ---: | ---: | ---: | --- |
| saas | 11 (6%) | 164 (94%) | 11 (2.8%, 452 (1986)) | 0 (0%) | one-off 9, revenue-drop 2 |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | saas |
| --- | --- | ---: |
| Licensing | Open Source (`sw_open_source`) | 17% (16%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 83% (84%) |
| Velocity | Move Fast (`ds_move_fast`) | 3% (8%) |
| Velocity | Five Nines (`ds_five_nines`) | 97% (92%) |
| Talent | Hire Stars (`nw_hire_stars`) | 59% (57%) |
| Talent | Grow Talent (`nw_grow_talent`) | 39% (33%) |
| Talent | Mercenaries (`nw_mercenaries`) | 2% (10%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 22% (20%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 78% (77%) |
| Culture | Hustle (`nw_hustle`) | 8% (9%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 92% (88%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 13% (21%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 87% (76%) |
| Pricing | Premium (`ds_premium`) | 61% (59%) |
| Pricing | Mass Market (`ds_mass_market`) | 15% (14%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 24% (24%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 11% (8%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 89% (90%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 67% (68%) |
| Capital | Blitzscale (`ai_blitzscale`) | 33% (31%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | 100% (97%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 16% (17%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 26% (32%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 9% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 91% (89%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 34% (37%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 18% (14%) |
| AI Posture | Safety-First (`ai_safety_first`) | 80% (77%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 20% (21%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 12% (10%) |
| Customer Service | Customer Success (`ds_customer_success`) | 88% (87%) |
| Architecture | Monolith (`sw_monolith`) | 16% (17%) |
| Architecture | Modular Services (`sw_modular_services`) | 84% (81%) |
| Design Ethos | Craft (`ds_craft`) | 43% (46%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 57% (52%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 0% (0%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 56% (56%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 88% (87%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 12% (10%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | 72% (68%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | 24% (25%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | — | — | — |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | — | — | — |
| Move Fast (`ds_move_fast`) | platform (0.80) | — | — | — |
| Five Nines (`ds_five_nines`) | saas (0.90) | 92% | 97% | 1.05 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | — | — | — |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | — | — | — |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | — | — | — |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | — | — | — |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | — | — | — |
| Hustle (`nw_hustle`) | platform (0.70) | — | — | — |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 88% | 92% | 1.04 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | — | — | — |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 76% | 87% | 1.14 |
| Premium (`ds_premium`) | saas (0.60) | 59% | 61% | 1.04 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | — | — | — |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | — | — | — |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | — | — | — |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | — | — | — |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 68% | 67% | 0.99 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | — | — | — |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | — | — | — |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 97% | 100% | 1.03 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | — | — | — |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | — | — | — |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | — | — | — |
| Asset-Light (`nw_asset_light`) | platform (0.90) | — | — | — |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | — | — | — |
| Open Platform (`sw_open_platform`) | platform (0.90) | — | — | — |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 80% | 1.04 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | — | — | — |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | — | — | — |
| Customer Success (`ds_customer_success`) | saas (0.90) | 87% | 88% | 1.01 |
| Monolith (`sw_monolith`) | hardware (0.70) | — | — | — |
| Modular Services (`sw_modular_services`) | saas (0.80) | 81% | 84% | 1.05 |
| Craft (`ds_craft`) | hardware (0.80) | — | — | — |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | — | — | — |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | — | — | — |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 56% | 56% | 1.00 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 87% | 88% | 1.02 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | — | — | — |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 68% | 72% | 1.07 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | — | — | — |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | saas |
| --- | --- | --- | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/225 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/225 |
| Research everything | purchasedCount > 121 | naive | 225/225 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/225 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/225 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/225 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN saas: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| saas | — | 56.3% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| saas | archetype | enterprise_saas | 400 | 225 | 56.3% |
| saas | path | legacy | 389 | 225 | 57.8% |
| saas | path | marketCap | 11 | 0 | 0.0% |
| saas | pivoted | no | 11 | 0 | 0.0% |
| saas | pivoted | yes | 389 | 225 | 57.8% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| saas | 5.93 | 2.83 | 3.10 | 3.11 | 8% / 21% | 0.01 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| all bots | 5.93 | 2.83 | 3.10 | 3.11 | 8% / 21% | 0.01 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 200 (1981) · 100% | 260 (1982) · 100% | 887 (1995) · 97% | 1456 (2005) · 97% | 2026 (2016) · 97% | 2452 (2024) · 97% | 400 | $3,296,529,974,801 | $57,915,849,983,145 | $35,384,442,843,125 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| saas | 13648831 | 0 | — |

## Timing (wall clock; varies between machines and runs)

400 games, 1327676 ticks in 560.2 s on 2 worker(s) → 1400.4 ms of wall time per game, 2370 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| saas | 2795.5 | 2821.5 | 3435.6 | 842.2 |

