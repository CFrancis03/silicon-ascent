# Balance report

Command: `npm run balance -- --runs 400 --difficulty normal --seed 1 --bots hardware`
Commit: unknown · difficulty **normal** · 400 runs per bot · base seed 1
Results fingerprint: `1fb315c3d36db109` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | 1 strategy bot(s) run | **NO DATA** | needs ≥ 4 strategy bots in the run |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: hardware 65% | **FAIL** | over 60%: hardware; lead check skipped (< 4 strategy bots) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 32/42 covered | **FAIL** | missing: sw_open_source, ds_freemium_first, ai_blue_sky_lab, ai_data_maximalism, ai_safety_first, ai_race_to_scale, nw_defense_in_depth, nw_ship_and_patch, +2 more |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2614 (n=260 wins, all bots) | **PASS** | — |

**Overall: FAIL** (1/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 400 | 65.0% (60.2%–69.5%) | 260 / 140 | 2921 (2033) | 2614 (2028) | legacy 246, dominance 14 | timeout 140 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 14 | 2896 (2033) | hardware 14 |
| legacy | 246 | 2602 (2027) | hardware 246 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 1.12, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 300 | $15,507,784,842,726 | $10,334,940,266,558 | $21,726,741,300,750 | 0 (0.0%) |

## Contract research and the Dominance clock (M35)

Labs: Σ contract research spend ÷ Σ revenue over every finished run's weeks in era 4+ and in eras 5–6; "using labs" = runs that spent on labs in eras 5–6, and their share. Dominance: the median over runs of each run's era-6 median x (5th-best qualifying share ÷ the bar; p25–p75) and the median longest run of weeks at x ≥ 1 (era 5+).

| Bot | Runs | Labs ÷ revenue, era 4+ | Era 5–6 | Using labs (era 5–6) · share | Era-6 median x | Longest at bar (wk) | Dominance wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 400 | 9.28% | 9.29% | 400 · 9.29% | 0.62 (n 305; 0.51–0.72) | 0 | 14 |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.271 (n 400; 0.209–0.329) | 0.314 | 0 (0%) | 0.635 (n 400; 0.512–0.793) | 6.237 | 394 (99%) | 1.083 (n 400; 0.883–1.317) | 6.189 | 178 (45%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 400; 0.000–0.000) | 0.000 | 18 (5%) | 1.000 (n 400; 0.000–1.000) | 1.000 | 319 (80%) | 0.000 (n 400; 0.000–1.000) | 3.000 | 355 (89%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 400; 0.000–0.000) | 0.000 | 18 (5%) | 0.000 (n 400; 0.000–0.000) | 0.000 | 0 (0%) | 1.091 (n 400; 0.779–1.281) | 1.191 | 345 (86%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 7.402 (n 400; 6.751–7.936) | 7.337 | 400 (100%) | 5.517 (n 400; 5.188–5.851) | 7.164 | 395 (99%) | 6.279 (n 400; 5.830–7.002) | 7.959 | 362 (91%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | — | — | — | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | — | — | — | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | — | — | — | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 69.6% (integrated 63.9%; minThirdParty × legacyThirdPartyMult 0.94).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 246 | 7 | 218 (89%) | 4 | 208 (85%) | 26% | 207 (84%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 202 | 98 | 48.5% | legacy 86, dominance 12 | 2871 (2033) |
| hardware | Platform Ecosystem × Open Platform | 107 | 57 | 53.3% | legacy 50, dominance 7 | 2908 (2033) |
| hardware | Platform Ecosystem × Walled Garden | 95 | 41 | 43.2% | legacy 36, dominance 5 | 2816 (2031) |
| hardware | Vertical Integration | 198 | 162 | 81.8% | legacy 160, dominance 2 | 2526 (2026) |
| hardware | Vertical Integration × Open Platform | 89 | 61 | 68.5% | legacy 61 | 2759 (2030) |
| hardware | Vertical Integration × Walled Garden | 108 | 100 | 92.6% | legacy 99, dominance 1 | 2394 (2023) |
| hardware | Vertical Integration × none | 1 | 1 | 100.0% | dominance 1 | 1901 (2014) |

## Causes of defeat

| Bot | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk | Top bankruptcy causes |
| --- | ---: | ---: | ---: | --- |
| hardware | 140 (100%) | — | — | — |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware |
| --- | --- | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) |
| Velocity | Move Fast (`ds_move_fast`) | 52% (51%) |
| Velocity | Five Nines (`ds_five_nines`) | 48% (49%) |
| Talent | Hire Stars (`nw_hire_stars`) | 12% (11%) |
| Talent | Grow Talent (`nw_grow_talent`) | 69% (69%) |
| Talent | Mercenaries (`nw_mercenaries`) | 19% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 62% (50%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 38% (51%) |
| Culture | Hustle (`nw_hustle`) | 40% (43%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 60% (57%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 73% (72%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 27% (28%) |
| Pricing | Premium (`ds_premium`) | 49% (56%) |
| Pricing | Mass Market (`ds_mass_market`) | 51% (44%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 55% (52%) |
| Capital | Blitzscale (`ai_blitzscale`) | 45% (48%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | 71% (72%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 55% (50%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 45% (50%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 48% (48%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 51% (51%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 54% (51%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 45% (49%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 51% (51%) |
| Customer Service | Customer Success (`ds_customer_success`) | 49% (50%) |
| Architecture | Monolith (`sw_monolith`) | 70% (69%) |
| Architecture | Modular Services (`sw_modular_services`) | 30% (32%) |
| Design Ethos | Craft (`ds_craft`) | 80% (81%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 20% (19%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 58% (57%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 42% (43%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 8% (20%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 8% (19%) |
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
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 69% | 69% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | — | — | — |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 50% | 62% | 1.26 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | — | — | — |
| Hustle (`nw_hustle`) | platform (0.70) | — | — | — |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | — | — | — |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | — | — | — |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | — | — | — |
| Premium (`ds_premium`) | saas (0.60) | — | — | — |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 44% | 51% | 1.16 |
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
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 51% | 54% | 1.07 |
| Open Platform (`sw_open_platform`) | platform (0.90) | — | — | — |
| Safety-First (`ai_safety_first`) | saas (0.80) | — | — | — |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | — | — | — |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | — | — | — |
| Customer Success (`ds_customer_success`) | saas (0.90) | — | — | — |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 70% | 1.02 |
| Modular Services (`sw_modular_services`) | saas (0.80) | — | — | — |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | — | — | — |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 57% | 58% | 1.02 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | — | — | — |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | — | — | — |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | — | — | — |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | — | — | — |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | — | — | — |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware |
| --- | --- | --- | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/260 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/260 |
| Research everything | purchasedCount > 121 | naive | 260/260 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/260 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/260 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/260 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 65.0% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 175 | 132 | 75.4% |
| hardware | archetype | hardware_premium | 225 | 128 | 56.9% |
| hardware | path | dominance | 128 | 128 | 100.0% |
| hardware | path | marketCap | 272 | 132 | 48.5% |
| hardware | pivoted | no | 128 | 128 | 100.0% |
| hardware | pivoted | yes | 272 | 132 | 48.5% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 5.69 | 2.95 | 2.75 | 2.74 | 8% / 15% | 0.05 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 4% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| all bots | 5.69 | 2.95 | 2.75 | 2.74 | 8% / 15% | 0.05 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 4% (0.12/yr), supplier_shortage 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 118 (1980) · 100% | 260 (1982) · 100% | 860 (1994) · 100% | 1445 (2005) · 100% | 1865 (2013) · 100% | 2461 (2025) · 76% | 400 | $823,793,416,490 | $13,292,503,682,001 | $6,343,378,952,007 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 12386618 | 0 | — |

## Timing (wall clock; varies between machines and runs)

400 games, 1185402 ticks in 584.3 s on 2 worker(s) → 1460.8 ms of wall time per game, 2029 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 2916.5 | 2938.2 | 3987.8 | 984.1 |

