# Balance report

Command: `npm run balance -- --runs 400 --difficulty normal --seed 1 --bots hardware`
Commit: 1bd87ef · difficulty **normal** · 400 runs per bot · base seed 1
Results fingerprint: `1d9db40a6840e1e4` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | 1 strategy bot(s) run | **NO DATA** | needs ≥ 4 strategy bots in the run |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: hardware 59% | **PASS** | lead check skipped (< 4 strategy bots) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 32/42 covered | **FAIL** | missing: sw_open_source, ds_freemium_first, ai_blue_sky_lab, ai_data_maximalism, ai_safety_first, ai_race_to_scale, nw_defense_in_depth, nw_ship_and_patch, +2 more |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2661 (n=237 wins, all bots) | **PASS** | — |

**Overall: FAIL** (2/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 400 | 59.3% (54.4%–64.0%) | 237 / 163 | 3175 (2038) | 2661 (2029) | legacy 232, dominance 5 | timeout 163 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 5 | 2080 (2017) | hardware 5 |
| legacy | 232 | 2663 (2029) | hardware 232 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1.2, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 294 | $11,860,474,280,642 | $8,296,899,480,403 | $17,263,795,470,501 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.265 (n 400; 0.207–0.331) | 0.320 | 0 (0%) | 0.627 (n 400; 0.511–0.760) | 6.301 | 398 (100%) | 0.811 (n 400; 0.643–1.016) | 6.132 | 164 (41%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 400; 0.000–0.000) | 0.000 | 42 (11%) | 1.000 (n 400; 0.000–1.000) | 1.000 | 363 (91%) | 0.000 (n 400; 0.000–0.000) | 3.000 | 366 (92%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 400; 0.000–0.000) | 0.000 | 21 (5%) | 0.000 (n 400; 0.000–0.000) | 0.000 | 0 (0%) | 1.095 (n 400; 0.000–1.284) | 1.224 | 328 (82%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 7.428 (n 400; 6.888–8.126) | 7.421 | 396 (99%) | 5.565 (n 400; 5.185–5.871) | 7.232 | 398 (100%) | 5.114 (n 400; 4.678–5.793) | 6.360 | 87 (22%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | — | — | — | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | — | — | — | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | — | — | — | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 70.3% (integrated 64.6%; minThirdParty × legacyThirdPartyMult 0.95).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 232 | 6 | 189 (81%) | 4 | 179 (77%) | 30% | 171 (74%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 202 | 90 | 44.6% | legacy 85, dominance 5 | 2691 (2029) |
| hardware | Platform Ecosystem × Open Platform | 107 | 55 | 51.4% | legacy 55 | 2921 (2033) |
| hardware | Platform Ecosystem × Walled Garden | 95 | 35 | 36.8% | legacy 30, dominance 5 | 2630 (2028) |
| hardware | Vertical Integration | 198 | 147 | 74.2% | legacy 147 | 2618 (2028) |
| hardware | Vertical Integration × Open Platform | 90 | 58 | 64.4% | legacy 58 | 2711 (2029) |
| hardware | Vertical Integration × Walled Garden | 108 | 89 | 82.4% | legacy 89 | 2546 (2026) |

## Causes of defeat

| Bot | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: |
| hardware | 163 (100%) | — | — |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware |
| --- | --- | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) |
| Velocity | Move Fast (`ds_move_fast`) | 50% (51%) |
| Velocity | Five Nines (`ds_five_nines`) | 50% (49%) |
| Talent | Hire Stars (`nw_hire_stars`) | 11% (11%) |
| Talent | Grow Talent (`nw_grow_talent`) | 68% (69%) |
| Talent | Mercenaries (`nw_mercenaries`) | 21% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 62% (50%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 38% (51%) |
| Culture | Hustle (`nw_hustle`) | 43% (43%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 57% (57%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 73% (72%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 27% (28%) |
| Pricing | Premium (`ds_premium`) | 50% (56%) |
| Pricing | Mass Market (`ds_mass_market`) | 50% (44%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 53% (52%) |
| Capital | Blitzscale (`ai_blitzscale`) | 47% (48%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | 72% (72%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 51% (50%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 49% (50%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 48% (48%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 48% (50%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 52% (51%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 48% (49%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 51% (51%) |
| Customer Service | Customer Success (`ds_customer_success`) | 49% (50%) |
| Architecture | Monolith (`sw_monolith`) | 70% (69%) |
| Architecture | Modular Services (`sw_modular_services`) | 30% (32%) |
| Design Ethos | Craft (`ds_craft`) | 80% (81%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 20% (19%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 59% (57%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 40% (42%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 0% (7%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 0% (2%) |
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
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 69% | 68% | 0.98 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | — | — | — |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 50% | 62% | 1.25 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | — | — | — |
| Hustle (`nw_hustle`) | platform (0.70) | — | — | — |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | — | — | — |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | — | — | — |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | — | — | — |
| Premium (`ds_premium`) | saas (0.60) | — | — | — |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 44% | 50% | 1.15 |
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
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 51% | 52% | 1.03 |
| Open Platform (`sw_open_platform`) | platform (0.90) | — | — | — |
| Safety-First (`ai_safety_first`) | saas (0.80) | — | — | — |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | — | — | — |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | — | — | — |
| Customer Success (`ds_customer_success`) | saas (0.90) | — | — | — |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 70% | 1.02 |
| Modular Services (`sw_modular_services`) | saas (0.80) | — | — | — |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.98 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | — | — | — |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 57% | 59% | 1.04 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | — | — | — |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | — | — | — |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | — | — | — |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | — | — | — |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | — | — | — |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware |
| --- | --- | --- | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/237 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/237 |
| Research everything | purchasedCount > 121 | naive | 236/237 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/237 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/237 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/237 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 59.3% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 175 | 119 | 68.0% |
| hardware | archetype | hardware_premium | 225 | 118 | 52.4% |
| hardware | path | dominance | 101 | 101 | 100.0% |
| hardware | path | marketCap | 299 | 136 | 45.5% |
| hardware | pivoted | no | 101 | 101 | 100.0% |
| hardware | pivoted | yes | 299 | 136 | 45.5% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 5.68 | 2.98 | 2.70 | 2.69 | 8% / 14% | 0.05 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| all bots | 5.68 | 2.98 | 2.70 | 2.69 | 8% / 14% | 0.05 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 117 (1980) · 100% | 260 (1982) · 100% | 859 (1994) · 100% | 1443 (2005) · 100% | 1973 (2015) · 100% | 2608 (2027) · 74% | 400 | $638,935,806,774 | $10,340,832,662,556 | $5,915,254,886,720 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 12403453 | 0 | — |

## Timing (wall clock; varies between machines and runs)

400 games, 1218370 ticks in 863.7 s on 2 worker(s) → 2159.3 ms of wall time per game, 1411 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 4311.8 | 3882.4 | 7666.6 | 1415.6 |

