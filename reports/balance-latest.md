# Balance report

Command: `npm run balance -- --runs 20 --difficulty hard --seed 1 --bots all`
Commit: dfe7723 (working tree has uncommitted changes) · difficulty **hard** · 20 runs per bot · base seed 1
Results fingerprint: `cd5a941c3979c42b` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 83.9%–100.0%, n=20) | **PASS (marginal)** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 83.9%–100.0%, n=20) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 0%, moonshot 0%, platform 0%, saas 0% | **FAIL** | 0 in band; tightest group: 0 bot(s) |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: hardware 0%; lead over #4 strategy: 0.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 30/30 doctrines covered | 0/30 covered | **FAIL** | no strategy-bot wins |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | no victories | **NO DATA** | — |

**Overall: FAIL** (3/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 22 (1978) | — | — | sold 11, bankruptcy 9 |
| naive | baseline | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 151 (1980) | — | — | bankruptcy 20 |
| hardware | strategy | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 3495 (2044) | — | — | timeout 19, bankruptcy 1 |
| platform | strategy | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 3495 (2044) | — | — | timeout 20 |
| saas | strategy | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 3495 (2044) | — | — | timeout 18, bankruptcy 2 |
| moonshot | strategy | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 3495 (2044) | — | — | timeout 15, bankruptcy 5 |
| probe-garage | probe | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 348 (1984) | — | — | bankruptcy 13, timeout 7 |
| probe-notree | probe | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 296 (1983) | — | — | bankruptcy 14, timeout 6 |
| probe-spam | probe | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 207 (1981) | — | — | bankruptcy 20 |
| probe-money | probe | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 3495 (2044) | — | — | timeout 20 |
| probe-poach | probe | 20 | 0.0% (0.0%–16.1%) | 0 / 20 | 307 (1983) | — | — | bankruptcy 20 |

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

No victories.

## Causes of defeat

| Bot | bankruptcy | sold | timeout |
| --- | ---: | ---: | ---: |
| random | 9 (45%) | 11 (55%) | — |
| naive | 20 (100%) | — | — |
| hardware | 1 (5%) | — | 19 (95%) |
| platform | — | — | 20 (100%) |
| saas | 2 (10%) | — | 18 (90%) |
| moonshot | 5 (25%) | — | 15 (75%) |
| probe-garage | 13 (65%) | — | 7 (35%) |
| probe-notree | 14 (70%) | — | 6 (30%) |
| probe-spam | 20 (100%) | — | — |
| probe-money | — | — | 20 (100%) |
| probe-poach | 20 (100%) | — | — |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | — (0%) | — (60%) | — (25%) | — (25%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | — (100%) | — (40%) | — (75%) | — (70%) | — (55%) | — (0%) | — (5%) | — (100%) | — (80%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | — (55%) | — (85%) | — (5%) | — (60%) | — (20%) | — (0%) | — (5%) | — (40%) | — (25%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (50%) | — (45%) | — (15%) | — (95%) | — (20%) | — (10%) | — (0%) | — (0%) | — (60%) | — (60%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | — (20%) | — (20%) | — (60%) | — (60%) | — (15%) | — (0%) | — (0%) | — (5%) | — (0%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (50%) | — (55%) | — (35%) | — (40%) | — (30%) | — (20%) | — (0%) | — (0%) | — (75%) | — (65%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | — (25%) | — (45%) | — (0%) | — (0%) | — (5%) | — (0%) | — (0%) | — (15%) | — (15%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 60% | — | — |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | — | — |
| Move Fast (`ds_move_fast`) | platform (0.80) | 85% | — | — |
| Five Nines (`ds_five_nines`) | saas (0.90) | 95% | — | — |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 60% | — | — |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 55% | — | — |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 45% | — | — |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.60) | 0% | — | — |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 0% | — | — |
| Hustle (`nw_hustle`) | platform (0.70) | 0% | — | — |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 0% | — | — |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 0% | — | — |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 0% | — | — |
| Premium (`ds_premium`) | saas (0.60) | 0% | — | — |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 0% | — | — |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 0% | — | — |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 0% | — | — |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 0% | — | — |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 0% | — | — |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 0% | — | — |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 0% | — | — |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 0% | — | — |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 0% | — | — |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 0% | — | — |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 0% | — | — |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 0% | — | — |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 0% | — | — |
| Open Platform (`sw_open_platform`) | platform (0.90) | 0% | — | — |
| Safety-First (`ai_safety_first`) | saas (0.80) | 0% | — | — |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 0% | — | — |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | — | — | — | — | — | — | — | — | — |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | — | — | — | — | — | — | — | — | — |
| Research everything | purchasedCount > 0.6 × nodes | naive | — | — | — | — | — | — | — | — | — | — | — |
| Single-product spam | maxLiveProducts ≥ 15 ∧ medianProductLifeWeeks < 26, or productsLaunched > 60 | probe-spam | — | — | — | — | — | — | — | — | — | — | — |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | — | — | — | — | — | — | — | — | — |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | — | — | — | — | — | — | — | — | — |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 20 | 0 | 0.0% | OK |
| probe-notree | 20 | 0 | 0.0% | OK |
| probe-spam | 20 | 0 | 0.0% | OK |
| probe-money | 20 | 0 | 0.0% | OK |
| probe-poach | 20 | 0 | 0.0% | OK |

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 0.0% | 0.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 0.0% | 0.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| platform | 0.0% | 0.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 0.0% | 0.0% | **WARN** | Normal < 35%; Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 12 | 0 | 0.0% |
| hardware | archetype | hardware_premium | 8 | 0 | 0.0% |
| hardware | path | dominance | 20 | 0 | 0.0% |
| hardware | pivoted | no | 20 | 0 | 0.0% |
| platform | archetype | platform_ads | 20 | 0 | 0.0% |
| platform | path | legacy | 20 | 0 | 0.0% |
| platform | pivoted | no | 20 | 0 | 0.0% |
| saas | archetype | enterprise_saas | 20 | 0 | 0.0% |
| saas | path | marketCap | 20 | 0 | 0.0% |
| saas | pivoted | no | 20 | 0 | 0.0% |
| moonshot | archetype | ai_agi | 5 | 0 | 0.0% |
| moonshot | archetype | ai_scale_fusion | 7 | 0 | 0.0% |
| moonshot | archetype | quantum_hardware | 8 | 0 | 0.0% |
| moonshot | path | moonshot | 20 | 0 | 0.0% |
| moonshot | pivoted | no | 20 | 0 | 0.0% |
| probe-garage | archetype | hardware_mass | 12 | 0 | 0.0% |
| probe-garage | archetype | hardware_premium | 8 | 0 | 0.0% |
| probe-garage | path | dominance | 20 | 0 | 0.0% |
| probe-garage | pivoted | no | 20 | 0 | 0.0% |
| probe-notree | archetype | hardware_mass | 6 | 0 | 0.0% |
| probe-notree | archetype | hardware_premium | 14 | 0 | 0.0% |
| probe-notree | path | dominance | 20 | 0 | 0.0% |
| probe-notree | pivoted | no | 20 | 0 | 0.0% |
| probe-spam | archetype | hardware_mass | 10 | 0 | 0.0% |
| probe-spam | archetype | hardware_premium | 10 | 0 | 0.0% |
| probe-spam | path | dominance | 20 | 0 | 0.0% |
| probe-spam | pivoted | no | 20 | 0 | 0.0% |
| probe-money | archetype | hardware_mass | 10 | 0 | 0.0% |
| probe-money | archetype | hardware_premium | 10 | 0 | 0.0% |
| probe-money | path | dominance | 20 | 0 | 0.0% |
| probe-money | pivoted | no | 20 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 12 | 0 | 0.0% |
| probe-poach | archetype | hardware_premium | 8 | 0 | 0.0% |
| probe-poach | path | dominance | 20 | 0 | 0.0% |
| probe-poach | pivoted | no | 20 | 0 | 0.0% |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- |
| random | 6 (1978) · 60% | 11 (1978) · 45% | — | 2 | $0 | $152,461 | -$214 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 110 (1980) · 90% | 56 | $973,336 | $6,555,157 | -$67,580 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 119 (1980) · 100% | 93 | $84,328,765 | $1,645,771,042 | $1,289,473,719 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 80 (1979) · 100% | 80 | $191,036,682 | $6,192,725,979 | $5,201,882,576 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 204 (1981) · 90% | 58 | $84,218,844 | $2,626,874,295 | $2,189,613,435 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 232 (1982) · 75% | 58 | $75,958,945 | $2,433,923,508 | $2,077,166,096 |
| probe-garage | — | 4 (1978) · 100% | 359 (1984) · 45% | 1 | $309,897 | $2,693,822 | -$4,291 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 204 (1981) · 70% | 14 | $624,363 | $3,659,557 | -$4,301 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 3 | $7,947 | $257,346 | -$549 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 115 (1980) · 100% | 88 | $75,927,238 | $1,138,446,851 | $774,051,411 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 118 (1980) · 80% | 57 | $5,253,457 | $28,669,935 | -$319,588 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 429 | 0 | — |
| naive | 9268 | 0 | — |
| hardware | 173957 | 0 | — |
| platform | 186876 | 0 | — |
| saas | 106038 | 0 | — |
| moonshot | 83383 | 0 | — |
| probe-garage | 2286 | 0 | — |
| probe-notree | 73013 | 0 | — |
| probe-spam | 2451 | 0 | — |
| probe-money | 146360 | 0 | — |
| probe-poach | 11366 | 0 | — |

## Timing (wall clock; varies between machines and runs)

220 games, 404537 ticks in 40.0 s on 4 worker(s) → 181.9 ms of wall time per game, 10108 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 26.6 | 21.6 | 63.2 | 1371.6 |
| naive | 860.1 | 297.3 | 3211.6 | 1145.4 |
| hardware | 1487.3 | 1330.9 | 2560.0 | 442.3 |
| platform | 1334.9 | 1369.8 | 1617.8 | 381.9 |
| saas | 1008.8 | 1032.2 | 1548.8 | 318.7 |
| moonshot | 1118.2 | 1184.9 | 2154.6 | 419.1 |
| probe-garage | 419.1 | 145.5 | 1219.5 | 294.8 |
| probe-notree | 696.9 | 144.1 | 2431.8 | 560.1 |
| probe-spam | 77.6 | 70.0 | 119.1 | 392.1 |
| probe-money | 719.4 | 706.9 | 887.1 | 205.8 |
| probe-poach | 124.9 | 93.6 | 225.1 | 308.0 |

