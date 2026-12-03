# Balance report

Command: `npm run balance -- --runs 50 --difficulty hard --seed 1`
Commit: f966f8b (working tree has uncommitted changes) · difficulty **hard** · 50 runs per bot · base seed 1
Results fingerprint: `470782eddb7dec35` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> **Scaffold bots:** hardware, platform, saas, moonshot only play the systems that exist so far (staffing + research). Their results say nothing about their strategy yet.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 92.9%–100.0%, n=50) | **PASS (marginal)** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 92.9%–100.0%, n=50) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 0%, moonshot 0%, platform 0%, saas 0% | **FAIL** | 0 in band; tightest group: 0 bot(s) |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best | top: hardware 0%; lead over #4 strategy: 0.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 30/30 doctrines covered | 0/30 covered | **FAIL** | no strategy-bot wins |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | no victories | **NO DATA** | — |

**Overall: FAIL** (3/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 50 | 0.0% (0.0%–7.1%) | 0 / 50 | 29 (1978) | — | — | bankruptcy 50 |
| naive | baseline | 50 | 0.0% (0.0%–7.1%) | 0 / 50 | 12 (1978) | — | — | bankruptcy 50 |
| hardware (scaffold) | strategy | 50 | 0.0% (0.0%–7.1%) | 0 / 50 | 62 (1979) | — | — | bankruptcy 50 |
| platform (scaffold) | strategy | 50 | 0.0% (0.0%–7.1%) | 0 / 50 | 62 (1979) | — | — | bankruptcy 50 |
| saas (scaffold) | strategy | 50 | 0.0% (0.0%–7.1%) | 0 / 50 | 62 (1979) | — | — | bankruptcy 50 |
| moonshot (scaffold) | strategy | 50 | 0.0% (0.0%–7.1%) | 0 / 50 | 61 (1979) | — | — | bankruptcy 50 |

- **random** — Random: Each week tries 0–2 random valid actions of a uniformly chosen type (hire, fire, pay, crunch, research…).
- **naive** — Naive (research everything, hire max): Hires every affordable candidate, upgrades the office when full, queues every available node cheapest-first.
- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance. Archetypes: hardware_premium | hardware_mass.
- **platform** — Platform + ads: OS → browser → search + ads → app store / social; aims for Legacy. Archetype: platform_ads.
- **saas** — Enterprise SaaS: Dev tools → business DB / office → SaaS + cloud → enterprise AI; aims for Market Cap. Archetype: enterprise_saas.
- **moonshot** — AI moonshot: Data + compute → foundation models → a victory moonshot. Archetypes: ai_agi | ai_scale_fusion | quantum_hardware.

## Victory paths

No victories.

## Causes of defeat

| Bot | bankruptcy |
| --- | ---: |
| random | 50 (100%) |
| naive | 50 (100%) |
| hardware | 50 (100%) |
| platform | 50 (100%) |
| saas | 50 (100%) |
| moonshot | 50 (100%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (0%) | — (0%) | — (54%) | — (0%) | — (20%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | — (36%) | — (0%) | — (38%) | — (28%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) | — (0%) |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 24 | 0 | 0.0% |
| hardware | archetype | hardware_premium | 26 | 0 | 0.0% |
| platform | archetype | platform_ads | 50 | 0 | 0.0% |
| saas | archetype | enterprise_saas | 50 | 0 | 0.0% |
| moonshot | archetype | ai_agi | 11 | 0 | 0.0% |
| moonshot | archetype | ai_scale_fusion | 19 | 0 | 0.0% |
| moonshot | archetype | quantum_hardware | 20 | 0 | 0.0% |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- |
| random | 3 (1978) · 100% | — | — | 3 | $0 | — | -$2,764 |
| naive | 0 (1978) · 100% | — | — | 7 | $0 | — | -$7,728 |
| hardware | 0 (1978) · 100% | — | — | 2 | $0 | — | -$1,486 |
| platform | 0 (1978) · 100% | — | — | 2 | $0 | — | -$1,463 |
| saas | 0 (1978) · 100% | — | — | 2 | $0 | — | -$1,505 |
| moonshot | 0 (1978) · 100% | — | — | 2 | $0 | — | -$1,520 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 1520 | 0 | — |
| naive | 1113 | 0 | — |
| hardware | 392 | 0 | — |
| platform | 391 | 0 | — |
| saas | 386 | 0 | — |
| moonshot | 389 | 0 | — |

## Timing (wall clock; varies between machines and runs)

300 games, 14870 ticks in 0.6 s on 4 worker(s) → 2.1 ms of wall time per game, 23895 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 4.4 | 2.5 | 15.5 | 145.7 |
| naive | 1.6 | 1.0 | 5.0 | 132.1 |
| hardware | 4.9 | 3.3 | 11.0 | 76.6 |
| platform | 3.9 | 2.8 | 9.0 | 60.2 |
| saas | 4.9 | 3.1 | 11.8 | 75.7 |
| moonshot | 3.6 | 2.6 | 8.8 | 58.0 |

