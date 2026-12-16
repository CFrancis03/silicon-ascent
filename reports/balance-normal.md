# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1 --bots all`
Commit: 8a55579 · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `e911bcef33ceff1a` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 52%, hardware 61%, moonshot 69%, saas 85% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: saas 85%; lead over #4 strategy: 32.5 pp | **FAIL** | over 60%: hardware, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 18% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3064 (n=566 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 107, sold 93 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 377 (1985) | — | — | bankruptcy 171, timeout 23, fired 6 |
| hardware | strategy | 200 | 60.5% (53.6%–67.0%) | 121 / 79 | 3232 (2039) | 2587 (2027) | legacy 119, dominance 2 | timeout 79 |
| platform | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3230 (2039) | 2848 (2032) | legacy 104 | timeout 96 |
| saas | strategy | 200 | 84.5% (78.8%–88.9%) | 169 / 31 | 3274 (2040) | 3261 (2040) | marketCap 169 | timeout 25, bankruptcy 6 |
| moonshot | strategy | 200 | 68.5% (61.8%–74.5%) | 137 / 63 | 3171 (2038) | 3060 (2036) | dominance 64, moonshot 53, legacy 20 | timeout 60, bankruptcy 3 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 294 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 176 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1247 (2001) | — | — | bankruptcy 189, fired 11 |
| probe-poach | probe | 200 | 17.5% (12.9%–23.4%) | 35 / 165 | 308 (1983) | 2546 (2026) | legacy 35 | bankruptcy 139, timeout 26 |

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
| dominance | 66 | 2958 (2034) | moonshot 64, hardware 2 |
| legacy | 278 | 2818 (2032) | hardware 119, platform 104, probe-poach 35, moonshot 20 |
| marketCap | 169 | 3261 (2040) | saas 169 |
| moonshot | 53 | 3180 (2038) | moonshot 53 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 23 | $7,794,084,164,101 | $6,595,200,098,104 | $8,536,241,116,380 | 0 (0.0%) |
| hardware | 132 | $10,554,952,242,079 | $8,157,252,082,779 | $13,305,672,098,516 | 0 (0.0%) |
| platform | 180 | $14,395,521,225,353 | $12,538,907,042,466 | $16,732,141,568,352 | 0 (0.0%) |
| saas | 194 | $44,236,506,339,010 | $43,809,649,300,482 | $45,229,185,519,122 | 169 (84.5%) |
| moonshot | 197 | $24,763,317,582,586 | $21,112,322,722,884 | $31,171,138,451,964 | 0 (0.0%) |
| probe-money | 5 | $134,863,605,756 | $117,668,218,519 | $184,677,150,869 | 0 (0.0%) |
| probe-poach | 43 | $7,500,872,096,155 | $6,608,877,190,434 | $10,331,230,477,396 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.711 (n 29; 0.533–0.845) | 0.000 | 0 (0%) | 0.410 (n 23; 0.363–0.515) | 4.324 | 28 (14%) | 0.177 (n 23; 0.165–0.210) | 3.091 | 0 (0%) |
| hardware | 0.282 (n 200; 0.225–0.344) | 0.328 | 0 (0%) | 0.686 (n 200; 0.596–0.823) | 6.449 | 199 (100%) | 0.889 (n 200; 0.737–1.062) | 6.523 | 103 (52%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.521 (n 200; 0.466–0.801) | 2.291 | 74 (37%) | 0.782 (n 200; 0.668–0.919) | 1.933 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 1.342 (n 194; 1.123–1.552) | 4.182 | 178 (89%) | 1.903 (n 194; 1.623–2.269) | 12.8 | 193 (97%) |
| moonshot | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) | 0.565 (n 197; 0.268–0.811) | 0.885 | 43 (22%) | 0.785 (n 197; 0.474–1.253) | 3.591 | 37 (19%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 164; 0.000–0.014) | 0.000 | 0 (0%) | 0.180 (n 63; 0.121–0.285) | 0.613 | 4 (2%) | 0.067 (n 20; 0.048–0.099) | 0.140 | 0 (0%) |
| probe-poach | 0.464 (n 61; 0.393–0.564) | 0.000 | 0 (0%) | 0.391 (n 61; 0.322–0.477) | 6.799 | 61 (31%) | 0.477 (n 61; 0.379–0.605) | 3.466 | 2 (1%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 23; 1.000–1.000) | 1.000 | 27 (14%) | 0.000 (n 23; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 13 (7%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 184 (92%) | 0.000 (n 200; 0.000–0.000) | 3.000 | 193 (97%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 23 (12%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 0 (0%) |
| saas | 0.000 (n 194; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 194; 1.000–1.000) | 2.000 | 194 (97%) | 0.000 (n 194; 0.000–0.000) | 4.000 | 187 (94%) |
| moonshot | 0.000 (n 197; 0.000–0.000) | 0.000 | 13 (7%) | 1.000 (n 197; 0.000–1.000) | 1.000 | 108 (54%) | 0.000 (n 197; 0.000–0.000) | 1.000 | 51 (26%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 164; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 63; 0.000–0.000) | 0.000 | 5 (3%) | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 61; 0.000–0.000) | 0.000 | 30 (15%) | 1.000 (n 61; 1.000–1.000) | 5.000 | 61 (31%) | 0.000 (n 61; 0.000–0.000) | 4.000 | 58 (29%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 23; 0.000–0.000) | 0.789 | 15 (8%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 19 (10%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.026 (n 200; 0.000–1.207) | 1.168 | 171 (86%) |
| **platform** (calibrates) | 0.541 (n 200; 0.399–0.691) | 0.648 | 178 (89%) | 0.092 (n 200; 0.048–0.216) | 0.558 | 6 (3%) | 0.140 (n 200; 0.068–0.241) | 0.192 | 57 (28%) |
| saas | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 164; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 63; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 61; 0.000–0.278) | 0.000 | 21 (11%) | 0.000 (n 61; 0.000–0.000) | 0.000 | 2 (1%) | 0.982 (n 61; 0.000–1.239) | 1.229 | 50 (25%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 8.481 (n 29; 8.173–8.638) | 10.7 | 133 (67%) | 6.081 (n 23; 5.849–6.226) | 8.049 | 29 (14%) | 5.209 (n 23; 4.931–5.463) | 7.929 | 23 (12%) |
| hardware | 7.479 (n 200; 6.751–8.062) | 7.375 | 199 (100%) | 5.494 (n 200; 5.192–5.810) | 7.211 | 200 (100%) | 5.039 (n 200; 4.681–5.763) | 6.294 | 30 (15%) |
| platform | 6.790 (n 200; 6.208–7.426) | 7.160 | 199 (100%) | 4.882 (n 200; 4.451–5.448) | 7.417 | 199 (100%) | 5.274 (n 200; 4.995–5.582) | 7.371 | 163 (82%) |
| saas | 5.453 (n 194; 4.682–6.065) | 5.621 | 151 (76%) | 4.381 (n 194; 4.060–4.687) | 6.560 | 172 (86%) | 5.049 (n 194; 4.525–5.553) | 7.580 | 165 (83%) |
| **moonshot** (calibrates) | 3.730 (n 197; 3.139–4.815) | 5.089 | 114 (57%) | 7.079 (n 197; 6.756–7.482) | 7.441 | 197 (99%) | 6.925 (n 197; 6.591–7.259) | 10.3 | 197 (99%) |
| probe-garage | 0.212 (n 200; 0.186–0.213) | 0.347 | 0 (0%) | 0.094 (n 200; 0.082–0.094) | 0.174 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.223 (n 23; 0.187–0.263) | 0.350 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.383 (n 164; 3.643–5.243) | 4.692 | 94 (47%) | 4.521 (n 63; 4.237–4.785) | 5.312 | 40 (20%) | 4.810 (n 20; 4.452–5.020) | 4.919 | 0 (0%) |
| probe-poach | 22.4 (n 61; 21.6–23.8) | 16.3 | 156 (78%) | 12.0 (n 61; 11.4–12.4) | 18.3 | 61 (31%) | 8.641 (n 61; 7.225–9.948) | 13.4 | 61 (31%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.342 | 1.903 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.541 | 0.092 | 0.140 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.730 | 7.079 | 6.925 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 119 | 7 | 106 (89%) | 3 | 90 (76%) | 32% | 100 (84%) |
| moonshot | 20 | 2 | 15 (75%) | 2 | 15 (75%) | 58% | 15 (75%) |
| platform | 104 | 6 | 104 (100%) | 1 | 44 (42%) | 77% | 86 (83%) |
| probe-poach | 35 | 7 | 30 (86%) | 3 | 26 (74%) | 34% | 27 (77%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 47 | 49.5% | legacy 45, dominance 2 | 2595 (2027) |
| hardware | Platform Ecosystem × Open Platform | 51 | 24 | 47.1% | legacy 23, dominance 1 | 2583 (2027) |
| hardware | Platform Ecosystem × Walled Garden | 43 | 22 | 51.2% | legacy 22 | 2813 (2031) |
| hardware | Platform Ecosystem × none | 1 | 1 | 100.0% | dominance 1 | 1886 (2014) |
| hardware | Vertical Integration | 105 | 74 | 70.5% | legacy 74 | 2574 (2027) |
| hardware | Vertical Integration × Open Platform | 49 | 29 | 59.2% | legacy 29 | 2842 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 45 | 80.4% | legacy 45 | 2517 (2026) |
| platform | Platform Ecosystem | 200 | 104 | 52.0% | legacy 104 | 2848 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 95 | 53.7% | legacy 95 | 2850 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 9 | 39.1% | legacy 9 | 2819 (2032) |
| saas | Platform Ecosystem | 150 | 129 | 86.0% | marketCap 129 | 3261 (2040) |
| saas | Platform Ecosystem × Open Platform | 18 | 16 | 88.9% | marketCap 16 | 3274 (2040) |
| saas | Platform Ecosystem × Walled Garden | 58 | 46 | 79.3% | marketCap 46 | 3258 (2040) |
| saas | Platform Ecosystem × none | 74 | 67 | 90.5% | marketCap 67 | 3261 (2040) |
| saas | Vertical Integration | 44 | 40 | 90.9% | marketCap 40 | 3241 (2040) |
| saas | Vertical Integration × Open Platform | 10 | 8 | 80.0% | marketCap 8 | 3254 (2040) |
| saas | Vertical Integration × Walled Garden | 16 | 15 | 93.8% | marketCap 15 | 3222 (2039) |
| saas | Vertical Integration × none | 18 | 17 | 94.4% | marketCap 17 | 3270 (2040) |
| saas | none | 6 | 0 | 0.0% | — | — |
| saas | none × none | 6 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 111 | 74 | 66.7% | dominance 37, moonshot 31, legacy 6 | 3067 (2036) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 33 | 67.3% | dominance 18, moonshot 12, legacy 3 | 3079 (2037) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 19 | 63.3% | moonshot 10, dominance 9 | 2977 (2035) |
| moonshot | Platform Ecosystem × none | 32 | 22 | 68.8% | dominance 10, moonshot 9, legacy 3 | 3075 (2036) |
| moonshot | Vertical Integration | 86 | 63 | 73.3% | dominance 27, moonshot 22, legacy 14 | 3056 (2036) |
| moonshot | Vertical Integration × Open Platform | 41 | 30 | 73.2% | dominance 12, legacy 9, moonshot 9 | 3074 (2036) |
| moonshot | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | moonshot 7, dominance 4 | 3152 (2038) |
| moonshot | Vertical Integration × none | 28 | 22 | 78.6% | dominance 11, moonshot 6, legacy 5 | 2898 (2033) |
| moonshot | none | 3 | 0 | 0.0% | — | — |
| moonshot | none × none | 3 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 107 (54%) | — | 93 (47%) | — | 107 (53.5%, 33 (1978)) | 0 (0%) |
| naive | 171 (86%) | 6 (3%) | — | 23 (12%) | 171 (85.5%, 345 (1984)) | 0 (0%) |
| hardware | — | — | — | 79 (100%) | — | — |
| platform | — | — | — | 96 (100%) | — | — |
| saas | 6 (19%) | — | — | 25 (81%) | 6 (3.0%, 471 (1987)) | 0 (0%) |
| moonshot | 3 (5%) | — | — | 60 (95%) | 3 (1.5%, 575 (1989)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 177 (88.5%, 288 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 176 (1981)) | 0 (0%) |
| probe-money | 189 (95%) | 11 (6%) | — | — | 40 (20.0%, 507 (1987)) | 0 (0%) |
| probe-poach | 139 (84%) | — | — | 26 (16%) | 139 (69.5%, 290 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 72% (71%) | 18% (17%) | 36% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 28% (30%) | 82% (83%) | 64% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (92%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 55% (55%) | 87% (83%) | 5% (7%) | 38% (42%) | — (52%) | — (0%) | — (9%) | — (44%) | 43% (47%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (77%) | 45% (45%) | 13% (17%) | 95% (94%) | 62% (57%) | — (49%) | — (0%) | — (12%) | — (56%) | 57% (47%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 19% (14%) | 53% (53%) | 79% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 6% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (77%) | 69% (70%) | 22% (21%) | 41% (36%) | 21% (18%) | — (71%) | — (0%) | — (3%) | — (74%) | 77% (66%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 21% (21%) | 59% (65%) | 6% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 17% (21%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (5%) | 61% (53%) | 0% (0%) | 24% (22%) | 46% (43%) | — (49%) | — (0%) | — (0%) | — (53%) | 43% (38%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (22%) | 39% (48%) | 100% (100%) | 76% (75%) | 54% (56%) | — (46%) | — (0%) | — (0%) | — (40%) | 57% (26%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (64%) | 39% (42%) | 70% (66%) | 9% (11%) | 39% (38%) | — (24%) | — (0%) | — (0%) | — (35%) | 46% (33%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 61% (58%) | 30% (34%) | 91% (87%) | 61% (61%) | — (35%) | — (0%) | — (0%) | — (56%) | 54% (44%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 79% (76%) | 100% (100%) | 18% (20%) | 34% (37%) | — (47%) | — (0%) | — (0%) | — (69%) | 63% (53%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (64%) | 21% (25%) | 0% (0%) | 82% (77%) | 66% (62%) | — (19%) | — (0%) | — (0%) | — (22%) | 37% (21%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 59% (55%) | 0% (0%) | 60% (58%) | 42% (46%) | — (43%) | — (0%) | — (0%) | — (48%) | 63% (38%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 41% (45%) | 14% (17%) | 17% (16%) | 0% (0%) | — (30%) | — (0%) | — (0%) | — (50%) | 37% (33%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (65%) | 0% (0%) | 86% (83%) | 24% (24%) | 58% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 17% (13%) | 11% (10%) | 81% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (63%) | 100% (100%) | 83% (88%) | 89% (88%) | 19% (19%) | — (0%) | — (0%) | — (0%) | — (83%) | 100% (77%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 51% (51%) | 0% (0%) | 67% (67%) | 23% (27%) | — (0%) | — (0%) | — (0%) | — (45%) | 51% (39%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (65%) | 49% (50%) | 100% (100%) | 33% (31%) | 77% (73%) | — (0%) | — (0%) | — (0%) | — (42%) | 49% (36%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (12%) | 0% (0%) | 100% (100%) | 0% (0%) | 64% (61%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 75% (71%) | 0% (0%) | 100% (97%) | 36% (38%) | — (0%) | — (0%) | — (0%) | — (7%) | 57% (20%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (12%) | 53% (52%) | 0% (0%) | 20% (20%) | 85% (86%) | — (4%) | — (0%) | — (0%) | — (20%) | 51% (15%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (0%) | 47% (48%) | 61% (57%) | 34% (35%) | 15% (13%) | — (4%) | — (0%) | — (0%) | — (17%) | 49% (16%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (12%) | 47% (47%) | 12% (10%) | 8% (9%) | 87% (89%) | — (0%) | — (0%) | — (0%) | — (3%) | 46% (17%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 47% (50%) | 88% (91%) | 92% (89%) | 13% (10%) | — (0%) | — (0%) | — (0%) | — (4%) | 54% (14%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 55% (50%) | 9% (12%) | 36% (37%) | 22% (24%) | — (0%) | — (0%) | — (0%) | — (6%) | 43% (18%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (12%) | 44% (50%) | 91% (89%) | 14% (14%) | 46% (45%) | — (0%) | — (0%) | — (0%) | — (4%) | 57% (13%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 11% (12%) | 80% (77%) | 47% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (12%) | 0% (0%) | 87% (87%) | 19% (20%) | 53% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 60% (55%) | 82% (84%) | 13% (12%) | 45% (40%) | — (9%) | — (0%) | — (0%) | — (46%) | 37% (14%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (28%) | 40% (46%) | 18% (17%) | 87% (85%) | 55% (59%) | — (0%) | — (0%) | — (0%) | — (41%) | 63% (19%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 68% (69%) | 42% (42%) | 15% (16%) | 51% (53%) | — (0%) | — (0%) | — (0%) | — (10%) | 66% (20%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (12%) | 32% (32%) | 58% (58%) | 85% (82%) | 49% (46%) | — (1%) | — (0%) | — (0%) | — (4%) | 34% (11%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (14%) | 79% (81%) | 10% (10%) | 49% (44%) | 44% (42%) | — (5%) | — (0%) | — (0%) | — (58%) | 86% (27%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 21% (20%) | 90% (90%) | 51% (53%) | 56% (57%) | — (3%) | — (0%) | — (0%) | — (13%) | 14% (4%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 54% (53%) | 53% (53%) | 0% (0%) | 38% (38%) | — (0%) | — (0%) | — (0%) | — (6%) | 60% (21%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (12%) | 46% (47%) | 0% (0%) | 60% (57%) | 62% (61%) | — (0%) | — (0%) | — (0%) | — (4%) | 40% (10%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (11%) | 1% (3%) | 20% (19%) | 84% (82%) | 53% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 17% (8%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 60% (71%) | 15% (14%) | 47% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 26% (12%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 13% (30%) | 67% (68%) | 17% (18%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 18% (34%) | 26% (24%) | 63% (55%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 72% | 1.02 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 87% | 1.04 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 95% | 1.02 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 69% | 0.99 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 59% | 0.91 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 61% | 1.16 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 70% | 1.06 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 91% | 1.05 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 77% | 82% | 1.06 |
| Premium (`ds_premium`) | saas (0.60) | 58% | 60% | 1.03 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 41% | 0.92 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 86% | 1.03 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 81% | 1.00 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 67% | 67% | 1.01 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 97% | 100% | 1.03 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 86% | 85% | 0.99 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 61% | 1.06 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 89% | 87% | 0.98 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 88% | 0.98 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 55% | 1.12 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.03 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 80% | 1.05 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 87% | 87% | 0.99 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 82% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 85% | 87% | 1.02 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 68% | 0.99 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 82% | 85% | 1.04 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 79% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 90% | 1.00 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 54% | 1.01 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 57% | 60% | 1.04 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 82% | 84% | 1.03 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 71% | 60% | 0.84 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 68% | 67% | 1.00 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 55% | 63% | 1.15 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/121 | 0/104 | 0/169 | 0/137 | — | — | — | — | 0/35 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/121 | 0/104 | 0/169 | 0/137 | — | — | — | — | 0/35 |
| Research everything | purchasedCount > 121 | naive | — | — | 120/121 **WARN** | 104/104 **WARN** | 169/169 **WARN** | 137/137 **WARN** | — | — | — | — | 35/35 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/121 | 0/104 | 0/169 | 0/137 | — | — | — | — | 0/35 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/121 | 0/104 | 0/169 | 0/137 | — | — | — | — | 0/35 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/121 | 0/104 | 1/169 | 0/137 | — | — | — | — | 0/35 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 35 | 17.5% | **WARN** (Hard decides) |

- WARN hardware: 99% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 60.5% | — | OK | no Hard run saved |
| moonshot | 68.5% | — | OK | no Hard run saved |
| platform | 52.0% | — | OK | no Hard run saved |
| saas | 84.5% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 50 | 55.6% |
| hardware | archetype | hardware_premium | 110 | 71 | 64.5% |
| hardware | path | dominance | 63 | 63 | 100.0% |
| hardware | path | marketCap | 137 | 58 | 42.3% |
| hardware | pivoted | no | 63 | 63 | 100.0% |
| hardware | pivoted | yes | 137 | 58 | 42.3% |
| platform | archetype | platform_ads | 200 | 104 | 52.0% |
| platform | path | legacy | 30 | 30 | 100.0% |
| platform | path | marketCap | 170 | 74 | 43.5% |
| platform | pivoted | no | 30 | 30 | 100.0% |
| platform | pivoted | yes | 170 | 74 | 43.5% |
| saas | archetype | enterprise_saas | 200 | 169 | 84.5% |
| saas | path | legacy | 194 | 169 | 87.1% |
| saas | path | marketCap | 6 | 0 | 0.0% |
| saas | pivoted | no | 6 | 0 | 0.0% |
| saas | pivoted | yes | 194 | 169 | 87.1% |
| moonshot | archetype | ai_agi | 89 | 70 | 78.7% |
| moonshot | archetype | ai_scale_fusion | 62 | 43 | 69.4% |
| moonshot | archetype | quantum_hardware | 49 | 24 | 49.0% |
| moonshot | path | marketCap | 196 | 136 | 69.4% |
| moonshot | path | moonshot | 4 | 1 | 25.0% |
| moonshot | pivoted | no | 4 | 1 | 25.0% |
| moonshot | pivoted | yes | 196 | 136 | 69.4% |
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
| probe-money | path | dominance | 195 | 0 | 0.0% |
| probe-money | path | marketCap | 5 | 0 | 0.0% |
| probe-money | pivoted | no | 195 | 0 | 0.0% |
| probe-money | pivoted | yes | 5 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 13 | 12.9% |
| probe-poach | archetype | hardware_premium | 99 | 22 | 22.2% |
| probe-poach | path | dominance | 157 | 18 | 11.5% |
| probe-poach | path | marketCap | 43 | 17 | 39.5% |
| probe-poach | pivoted | no | 157 | 18 | 11.5% |
| probe-poach | pivoted | yes | 43 | 17 | 39.5% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.32 | 0.00 | 0.32 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 47% (0.15/yr), recession_hits 27% (0.09/yr), bank_manager_visit 13% (0.04/yr), burnout_wave 3% (0.01/yr), engineer_outside_offer 3% (0.01/yr) |
| naive | 4.62 | 1.98 | 2.64 | 2.24 | 11% / 23% | 0.07 | 0.18 | star_poached 7% (0.18/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), offsite_request 5% (0.14/yr), supplier_shortage 4% (0.11/yr) |
| hardware | 5.65 | 2.96 | 2.69 | 2.69 | 8% / 14% | 0.06 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| platform | 5.82 | 2.79 | 3.03 | 3.04 | 7% / 12% | 0.02 | 0.20 | star_poached 7% (0.20/yr), outage_minor 5% (0.16/yr), viral_hit 5% (0.15/yr), security_breach 4% (0.13/yr), critical_bug 4% (0.13/yr) |
| saas | 5.58 | 2.73 | 2.85 | 2.87 | 7% / 20% | 0.00 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 4% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.44 | 2.46 | 2.97 | 2.98 | 8% / 19% | 0.01 | 0.18 | outage_minor 6% (0.19/yr), star_poached 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| probe-garage | 1.39 | 0.00 | 1.39 | 1.38 | 14% / 23% | 0.10 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 13% (0.17/yr), distribution_deal 8% (0.12/yr), bad_review 7% (0.10/yr), patent_suit 7% (0.10/yr) |
| probe-notree | 1.59 | 0.00 | 1.59 | 1.64 | 15% / 20% | 0.00 | 0.01 | critical_bug 10% (0.16/yr), viral_hit 9% (0.15/yr), supplier_shortage 8% (0.12/yr), distribution_deal 7% (0.12/yr), era2_dawn 7% (0.11/yr) |
| probe-spam | 1.37 | 0.00 | 1.37 | 1.37 | — | 0.00 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 11% (0.15/yr), distribution_deal 10% (0.14/yr), supplier_shortage 9% (0.12/yr), trade_show 7% (0.10/yr) |
| probe-money | 3.42 | 1.11 | 2.31 | 2.31 | 10% / 20% | 0.07 | 0.16 | star_poached 7% (0.16/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 5.45 | 2.78 | 2.67 | 2.47 | 12% / 18% | 0.06 | 0.31 | star_poached 12% (0.31/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.55 | 2.03 | 2.52 | 2.44 | 9% / 23% | 0.04 | 0.16 | star_poached 6% (0.16/yr), viral_hit 6% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 68% | 15 (1978) · 52% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,596 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 117 (1980) · 95% | 260 (1982) · 67% | 730 (1991) · 14% | 1252 (2001) · 12% | 1948 (2015) · 12% | 2608 (2027) · 12% | 168 | $6,247,296 | $34,941,367 | -$80,381 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 100% | 260 (1982) · 100% | 871 (1994) · 100% | 1448 (2005) · 100% | 1983 (2016) · 100% | 2608 (2027) · 68% | 400 | $586,089,710,972 | $9,096,768,104,316 | $6,006,173,364,996 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 844 (1994) · 100% | 1252 (2001) · 100% | 1803 (2012) · 100% | 2608 (2027) · 91% | 400 | $1,015,288,423,728 | $15,206,391,315,676 | $8,158,706,926,448 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 233 (1982) · 100% | 260 (1982) · 100% | 870 (1994) · 97% | 1417 (2005) · 97% | 2087 (2018) · 97% | 2608 (2027) · 97% | 400 | $2,563,883,632,263 | $47,310,533,765,330 | $25,873,652,305,571 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 208 (1981) · 100% | 260 (1982) · 100% | 884 (1994) · 99% | 1364 (2004) · 99% | 1971 (2015) · 99% | 2593 (2027) · 99% | 400 | $2,007,951,559,375 | $27,127,240,802,953 | $15,675,194,588,629 |
| probe-garage | — | 4 (1978) · 100% | 592 (1989) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,422,360,617 | $1,089,860,145 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 247 (1982) · 36% | 260 (1982) · 89% | 1043 (1997) · 12% | — | — | — | 4 | $203,995 | $1,426,838 | -$2,187 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 11% | — | — | — | — | 2 | $7,699 | $268,828 | -$618 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 1005 (1997) · 82% | 1565 (2007) · 32% | 2087 (2018) · 10% | 2608 (2027) · 3% | 111 | $153,435,180 | $4,183,386,065 | -$3,173,493 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 134 (1980) · 88% | 260 (1982) · 86% | 730 (1991) · 31% | 1252 (2001) · 31% | 1773 (2011) · 31% | 2608 (2027) · 22% | 53 | $4,719,611 | $27,830,138 | -$16,378 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5096 | 0 | — |
| naive | 185451 | 0 | — |
| hardware | 6070234 | 0 | — |
| platform | 5752659 | 0 | — |
| saas | 6304205 | 0 | — |
| moonshot | 4604587 | 0 | — |
| probe-garage | 81122 | 0 | — |
| probe-notree | 26581 | 0 | — |
| probe-spam | 22815 | 0 | — |
| probe-money | 417435 | 0 | — |
| probe-poach | 921607 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3951519 ticks in 3309.2 s on 2 worker(s) → 1504.2 ms of wall time per game, 1194 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 33.2 | 24.0 | 83.0 | 1375.3 |
| naive | 1245.7 | 472.3 | 7026.7 | 1775.2 |
| hardware | 6219.9 | 6330.2 | 8671.5 | 2051.3 |
| platform | 7307.6 | 7252.6 | 10042.8 | 2312.6 |
| saas | 6254.2 | 6265.8 | 8139.1 | 1954.5 |
| moonshot | 4988.6 | 4996.6 | 6545.3 | 1587.1 |
| probe-garage | 2573.9 | 2548.4 | 3251.9 | 736.4 |
| probe-notree | 293.5 | 203.2 | 871.8 | 710.1 |
| probe-spam | 129.2 | 122.7 | 205.2 | 686.1 |
| probe-money | 1618.5 | 1438.1 | 3741.4 | 1260.1 |
| probe-poach | 2383.2 | 345.2 | 8560.3 | 2135.9 |

