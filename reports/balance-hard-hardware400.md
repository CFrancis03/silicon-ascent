# Balance report

Command: `npm run balance -- --runs 400 --difficulty hard --seed 1 --bots hardware`
Commit: 1bd87ef · difficulty **hard** · 400 runs per bot · base seed 1
Results fingerprint: `cf92363d354ab8b1` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | 1 strategy bot(s) run | **NO DATA** | needs ≥ 4 strategy bots in the run |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: hardware 51% | **PASS** | lead check skipped (< 4 strategy bots) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 32/42 covered | **FAIL** | missing: sw_open_source, ds_freemium_first, ai_blue_sky_lab, ai_data_maximalism, ai_safety_first, ai_race_to_scale, nw_defense_in_depth, nw_ship_and_patch, +2 more |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2772 (n=205 wins, all bots) | **PASS** | — |

**Overall: FAIL** (2/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 400 | 51.2% (46.4%–56.1%) | 205 / 195 | 3386 (2042) | 2772 (2031) | legacy 204, dominance 1 | timeout 194, bankruptcy 1 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 1 | 1996 (2016) | hardware 1 |
| legacy | 204 | 2773 (2031) | hardware 204 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 334 | $8,479,396,540,413 | $6,214,551,388,714 | $11,771,025,153,450 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.251 (n 399; 0.201–0.297) | 0.330 | 0 (0%) | 0.585 (n 399; 0.488–0.705) | 5.904 | 398 (100%) | 0.717 (n 399; 0.600–0.838) | 5.832 | 117 (29%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 399; 0.000–0.000) | 0.000 | 12 (3%) | 0.000 (n 399; 0.000–0.000) | 0.000 | 159 (40%) | 0.000 (n 399; 0.000–0.000) | 2.000 | 272 (68%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 399; 0.000–0.000) | 0.000 | 20 (5%) | 0.000 (n 399; 0.000–0.000) | 0.000 | 0 (0%) | 1.087 (n 399; 0.000–1.291) | 1.253 | 299 (75%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 8.157 (n 399; 7.477–8.730) | 8.094 | 400 (100%) | 6.080 (n 399; 5.685–6.476) | 7.625 | 397 (99%) | 4.960 (n 399; 4.299–5.979) | 6.627 | 145 (36%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | — | — | — | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | — | — | — | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | — | — | — | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 74.0% (integrated 68.0%; minThirdParty × legacyThirdPartyMult 1).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 204 | 6 | 166 (81%) | 4 | 165 (81%) | 30% | 144 (71%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 202 | 103 | 51.0% | legacy 102, dominance 1 | 2803 (2031) |
| hardware | Platform Ecosystem × Open Platform | 106 | 53 | 50.0% | legacy 53 | 2935 (2034) |
| hardware | Platform Ecosystem × Walled Garden | 95 | 49 | 51.6% | legacy 49 | 2777 (2031) |
| hardware | Platform Ecosystem × none | 1 | 1 | 100.0% | dominance 1 | 1996 (2016) |
| hardware | Vertical Integration | 198 | 102 | 51.5% | legacy 102 | 2768 (2031) |
| hardware | Vertical Integration × Open Platform | 90 | 43 | 47.8% | legacy 43 | 2910 (2033) |
| hardware | Vertical Integration × Walled Garden | 107 | 59 | 55.1% | legacy 59 | 2673 (2029) |
| hardware | Vertical Integration × none | 1 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: |
| hardware | 1 (1%) | 194 (99%) | 1 (0.3%, 414 (1985)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware |
| --- | --- | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) |
| Velocity | Move Fast (`ds_move_fast`) | 50% (51%) |
| Velocity | Five Nines (`ds_five_nines`) | 50% (49%) |
| Talent | Hire Stars (`nw_hire_stars`) | 13% (11%) |
| Talent | Grow Talent (`nw_grow_talent`) | 66% (69%) |
| Talent | Mercenaries (`nw_mercenaries`) | 21% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 50% (50%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 50% (51%) |
| Culture | Hustle (`nw_hustle`) | 40% (43%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 60% (56%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 71% (72%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 29% (28%) |
| Pricing | Premium (`ds_premium`) | 52% (56%) |
| Pricing | Mass Market (`ds_mass_market`) | 48% (44%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 50% (52%) |
| Capital | Blitzscale (`ai_blitzscale`) | 50% (48%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | 75% (71%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 50% (50%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 50% (50%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 48% (47%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 42% (48%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 53% (51%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 47% (49%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 49% (50%) |
| Customer Service | Customer Success (`ds_customer_success`) | 51% (50%) |
| Architecture | Monolith (`sw_monolith`) | 70% (68%) |
| Architecture | Modular Services (`sw_modular_services`) | 30% (32%) |
| Design Ethos | Craft (`ds_craft`) | 85% (81%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 15% (19%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 55% (57%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 44% (42%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 0% (3%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 0% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | — | — | — |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | — | — | — |
| Five Nines (`ds_five_nines`) | saas (0.90) | — | — | — |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | — | — | — |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 69% | 66% | 0.95 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | — | — | — |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 50% | 50% | 1.01 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | — | — | — |
| Hustle (`nw_hustle`) | platform (0.70) | — | — | — |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | — | — | — |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | — | — | — |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | — | — | — |
| Premium (`ds_premium`) | saas (0.60) | — | — | — |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 44% | 48% | 1.10 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | — | — | — |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | — | — | — |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | — | — | — |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | — | — | — |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | — | — | — |
| Privacy First (`ai_privacy_first`) | saas (1.00) | — | — | — |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | — | — | — |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | — | — | — |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | — | — | — |
| Asset-Light (`nw_asset_light`) | platform (0.90) | — | — | — |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 51% | 53% | 1.04 |
| Open Platform (`sw_open_platform`) | platform (0.90) | — | — | — |
| Safety-First (`ai_safety_first`) | saas (0.80) | — | — | — |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | — | — | — |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | — | — | — |
| Customer Success (`ds_customer_success`) | saas (0.90) | — | — | — |
| Monolith (`sw_monolith`) | hardware (0.70) | 68% | 70% | 1.03 |
| Modular Services (`sw_modular_services`) | saas (0.80) | — | — | — |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 85% | 1.05 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | — | — | — |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 57% | 55% | 0.95 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | — | — | — |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | — | — | — |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | — | — | — |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | — | — | — |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | — | — | — |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware |
| --- | --- | --- | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/205 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/205 |
| Research everything | purchasedCount > 121 | naive | 202/205 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/205 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/205 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/205 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 99% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 51.2% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 175 | 99 | 56.6% |
| hardware | archetype | hardware_premium | 225 | 106 | 47.1% |
| hardware | path | dominance | 61 | 60 | 98.4% |
| hardware | path | marketCap | 339 | 145 | 42.8% |
| hardware | pivoted | no | 61 | 60 | 98.4% |
| hardware | pivoted | yes | 339 | 145 | 42.8% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 5.91 | 3.01 | 2.91 | 2.92 | 9% / 15% | 0.08 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 5.91 | 3.01 | 2.91 | 2.92 | 9% / 15% | 0.08 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 915 (1995) · 100% | 1522 (2007) · 100% | 2068 (2017) · 100% | 2608 (2027) · 85% | 400 | $525,761,895,426 | $8,330,457,754,608 | $5,058,823,352,251 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 13052644 | 0 | — |

## Timing (wall clock; varies between machines and runs)

400 games, 1255130 ticks in 971.9 s on 2 worker(s) → 2429.8 ms of wall time per game, 1291 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 4849.5 | 4428.0 | 8595.7 | 1545.5 |

