# Balance report

Command: `npm run balance -- --runs 400 --difficulty hard --seed 1 --bots hardware`
Commit: unknown · difficulty **hard** · 400 runs per bot · base seed 1
Results fingerprint: `1744ab4508ceda29` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | 1 strategy bot(s) run | **NO DATA** | needs ≥ 4 strategy bots in the run |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: hardware 58% | **PASS** | lead check skipped (< 4 strategy bots) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 31/42 covered | **FAIL** | missing: sw_open_source, nw_hire_stars, ds_freemium_first, ai_blue_sky_lab, ai_data_maximalism, ai_safety_first, ai_race_to_scale, nw_defense_in_depth, +3 more |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2729 (n=231 wins, all bots) | **PASS** | — |

**Overall: FAIL** (2/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 400 | 57.8% (52.9%–62.5%) | 231 / 169 | 3232 (2039) | 2729 (2030) | legacy 231 | timeout 169 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| legacy | 231 | 2729 (2030) | hardware 231 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 0.96, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 312 | $10,130,247,076,434 | $7,149,274,854,531 | $15,439,392,773,188 | 0 (0.0%) |

## Contract research and the Dominance clock (M35)

Labs: Σ contract research spend ÷ Σ revenue over every finished run's weeks in era 4+ and in eras 5–6; "using labs" = runs that spent on labs in eras 5–6, and their share. Dominance: the median over runs of each run's era-6 median x (5th-best qualifying share ÷ the bar; p25–p75) and the median longest run of weeks at x ≥ 1 (era 5+).

| Bot | Runs | Labs ÷ revenue, era 4+ | Era 5–6 | Using labs (era 5–6) · share | Era-6 median x | Longest at bar (wk) | Dominance wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 400 | 9.41% | 9.42% | 400 · 9.42% | 0.53 (n 317; 0.42–0.61) | 0 | 0 |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.245 (n 400; 0.205–0.296) | 0.328 | 0 (0%) | 0.567 (n 400; 0.481–0.700) | 5.799 | 397 (99%) | 0.818 (n 400; 0.675–0.987) | 6.217 | 166 (42%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 400; 0.000–0.000) | 0.000 | 2 (1%) | 0.000 (n 400; 0.000–0.000) | 0.000 | 42 (11%) | 0.000 (n 400; 0.000–0.000) | 2.000 | 204 (51%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 400; 0.000–0.000) | 0.000 | 16 (4%) | 0.000 (n 400; 0.000–0.000) | 0.000 | 0 (0%) | 1.090 (n 400; 0.000–1.277) | 1.242 | 322 (81%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 8.088 (n 400; 7.302–8.756) | 8.072 | 400 (100%) | 6.095 (n 400; 5.715–6.445) | 7.655 | 397 (99%) | 6.637 (n 400; 5.967–7.480) | 8.406 | 380 (95%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | — | — | — | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | — | — | — | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | — | — | — | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 72.5% (integrated 66.6%; minThirdParty × legacyThirdPartyMult 0.98).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 231 | 6 | 194 (84%) | 4 | 186 (81%) | 27% | 181 (78%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 202 | 92 | 45.5% | legacy 92 | 2957 (2034) |
| hardware | Platform Ecosystem × Open Platform | 107 | 48 | 44.9% | legacy 48 | 3129 (2037) |
| hardware | Platform Ecosystem × Walled Garden | 95 | 44 | 46.3% | legacy 44 | 2722 (2030) |
| hardware | Vertical Integration | 198 | 139 | 70.2% | legacy 139 | 2647 (2028) |
| hardware | Vertical Integration × Open Platform | 90 | 52 | 57.8% | legacy 52 | 2873 (2033) |
| hardware | Vertical Integration × Walled Garden | 108 | 87 | 80.6% | legacy 87 | 2561 (2027) |

## Causes of defeat

| Bot | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk | Top bankruptcy causes |
| --- | ---: | ---: | ---: | --- |
| hardware | 169 (100%) | — | — | — |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware |
| --- | --- | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) |
| Velocity | Move Fast (`ds_move_fast`) | 51% (51%) |
| Velocity | Five Nines (`ds_five_nines`) | 49% (49%) |
| Talent | Hire Stars (`nw_hire_stars`) | 10% (11%) |
| Talent | Grow Talent (`nw_grow_talent`) | 68% (69%) |
| Talent | Mercenaries (`nw_mercenaries`) | 23% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 60% (50%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 40% (51%) |
| Culture | Hustle (`nw_hustle`) | 39% (43%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 61% (57%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 69% (72%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 31% (28%) |
| Pricing | Premium (`ds_premium`) | 49% (56%) |
| Pricing | Mass Market (`ds_mass_market`) | 51% (44%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 52% (52%) |
| Capital | Blitzscale (`ai_blitzscale`) | 48% (48%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | 74% (72%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 48% (50%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 52% (50%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 44% (48%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 52% (50%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 57% (51%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 43% (49%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 50% (51%) |
| Customer Service | Customer Success (`ds_customer_success`) | 50% (50%) |
| Architecture | Monolith (`sw_monolith`) | 69% (69%) |
| Architecture | Modular Services (`sw_modular_services`) | 31% (32%) |
| Design Ethos | Craft (`ds_craft`) | 82% (81%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 18% (19%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 57% (57%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 42% (42%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 2% (14%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 5% (15%) |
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
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 50% | 60% | 1.22 |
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
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 51% | 57% | 1.12 |
| Open Platform (`sw_open_platform`) | platform (0.90) | — | — | — |
| Safety-First (`ai_safety_first`) | saas (0.80) | — | — | — |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | — | — | — |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | — | — | — |
| Customer Success (`ds_customer_success`) | saas (0.90) | — | — | — |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.01 |
| Modular Services (`sw_modular_services`) | saas (0.80) | — | — | — |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 82% | 1.01 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | — | — | — |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 57% | 57% | 0.99 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | — | — | — |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | — | — | — |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | — | — | — |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | — | — | — |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | — | — | — |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware |
| --- | --- | --- | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/231 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/231 |
| Research everything | purchasedCount > 121 | naive | 231/231 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/231 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/231 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/231 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 57.8% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 175 | 117 | 66.9% |
| hardware | archetype | hardware_premium | 225 | 114 | 50.7% |
| hardware | path | dominance | 88 | 88 | 100.0% |
| hardware | path | marketCap | 312 | 143 | 45.8% |
| hardware | pivoted | no | 88 | 88 | 100.0% |
| hardware | pivoted | yes | 312 | 143 | 45.8% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 5.92 | 2.99 | 2.93 | 2.90 | 9% / 17% | 0.07 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 5.92 | 2.99 | 2.93 | 2.90 | 9% / 17% | 0.07 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.11/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 920 (1995) · 100% | 1529 (2007) · 100% | 2003 (2016) · 100% | 2608 (2027) · 79% | 400 | $625,274,325,166 | $9,427,309,612,306 | $5,082,081,981,203 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 13136652 | 0 | — |

## Timing (wall clock; varies between machines and runs)

400 games, 1233043 ticks in 708.3 s on 2 worker(s) → 1770.6 ms of wall time per game, 1741 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 3535.4 | 3518.1 | 4866.1 | 1146.9 |

