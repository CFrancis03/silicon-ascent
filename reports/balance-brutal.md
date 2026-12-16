# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1 --bots all`
Commit: 8a55579 · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `f23476318b2e4bd6` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 19%, moonshot 40%, platform 45%, hardware 47% | **FAIL** | 3 in band; tightest group: 3 bot(s), spread 7.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: hardware 47%; lead over #4 strategy: 28.5 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 14% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2853 (n=329 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | bankruptcy 113, sold 87 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 365 (1984) | — | — | bankruptcy 164, fired 34, timeout 2 |
| hardware | strategy | 200 | 47.0% (40.2%–53.9%) | 94 / 106 | 3495 (2044) | 2705 (2029) | legacy 94 | timeout 106 |
| platform | strategy | 200 | 45.0% (38.3%–51.9%) | 90 / 110 | 3495 (2044) | 2840 (2032) | legacy 90 | timeout 110 |
| saas | strategy | 200 | 18.5% (13.7%–24.5%) | 37 / 163 | 3495 (2044) | 3412 (2043) | marketCap 36, legacy 1 | timeout 159, bankruptcy 4 |
| moonshot | strategy | 200 | 40.0% (33.5%–46.9%) | 80 / 120 | 3495 (2044) | 3153 (2038) | moonshot 49, legacy 19, dominance 9, marketCap 3 | timeout 115, bankruptcy 4, fired 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 293 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 169 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1214 (2001) | — | — | bankruptcy 171, fired 29 |
| probe-poach | probe | 200 | 14.0% (9.9%–19.5%) | 28 / 172 | 322 (1984) | 2469 (2025) | legacy 28 | bankruptcy 125, timeout 46, fired 1 |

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
| dominance | 9 | 3073 (2036) | moonshot 9 |
| legacy | 232 | 2716 (2030) | hardware 94, platform 90, probe-poach 28, moonshot 19, saas 1 |
| marketCap | 39 | 3417 (2043) | saas 36, moonshot 3 |
| moonshot | 49 | 3172 (2038) | moonshot 49 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 4 | $4,448,916,277,568 | $3,328,485,534,480 | $5,034,246,529,704 | 0 (0.0%) |
| hardware | 161 | $5,451,391,773,317 | $4,018,364,552,611 | $7,420,941,428,995 | 0 (0.0%) |
| platform | 171 | $10,770,219,202,194 | $9,517,022,324,303 | $12,494,224,588,870 | 0 (0.0%) |
| saas | 196 | $35,517,964,318,899 | $29,923,346,572,152 | $41,975,230,176,319 | 36 (18.0%) |
| moonshot | 196 | $23,812,985,471,310 | $18,143,269,488,455 | $31,366,200,386,522 | 3 (1.5%) |
| probe-money | 2 | $162,210,034,057 | $93,286,820,236 | $231,133,247,879 | 0 (0.0%) |
| probe-poach | 51 | $5,143,625,010,713 | $4,393,824,559,983 | $7,194,051,036,720 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.576 (n 14; 0.541–0.677) | 0.000 | 0 (0%) | 0.284 (n 8; 0.247–0.329) | 3.836 | 11 (6%) | 0.163 (n 5; 0.160–0.186) | 1.992 | 0 (0%) |
| hardware | 0.276 (n 200; 0.213–0.347) | 0.344 | 0 (0%) | 0.650 (n 200; 0.536–0.780) | 6.006 | 199 (100%) | 0.656 (n 200; 0.524–0.792) | 5.024 | 23 (12%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.575 (n 200; 0.457–0.885) | 1.930 | 28 (14%) | 0.514 (n 200; 0.455–0.635) | 1.975 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 1.299 (n 196; 1.112–1.526) | 4.060 | 173 (87%) | 1.749 (n 196; 1.480–2.062) | 11.6 | 190 (95%) |
| moonshot | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.482 (n 196; 0.241–0.730) | 1.044 | 37 (19%) | 0.618 (n 196; 0.416–1.121) | 2.287 | 7 (4%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 159; 0.000–0.015) | 0.000 | 0 (0%) | 0.077 (n 43; 0.026–0.175) | 0.550 | 3 (2%) | 0.052 (n 6; 0.034–0.070) | 0.041 | 0 (0%) |
| probe-poach | 0.478 (n 75; 0.378–0.611) | 0.000 | 0 (0%) | 0.383 (n 75; 0.318–0.494) | 6.291 | 75 (38%) | 0.350 (n 75; 0.304–0.406) | 2.581 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 14; 0.000–0.000) | 0.000 | 1 (1%) | 1.000 (n 8; 1.000–1.000) | 1.000 | 13 (7%) | 0.000 (n 5; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 15 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 86 (43%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 73 (37%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 16 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 196; 0.000–0.000) | 0.000 | 6 (3%) | 1.000 (n 196; 1.000–1.000) | 2.000 | 196 (98%) | 0.000 (n 196; 0.000–0.000) | 4.000 | 189 (95%) |
| moonshot | 0.000 (n 196; 0.000–0.000) | 0.000 | 10 (5%) | 1.000 (n 196; 0.000–1.000) | 1.000 | 107 (54%) | 0.000 (n 196; 0.000–0.000) | 1.000 | 19 (10%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 159; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 43; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 6; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 75; 0.000–0.000) | 0.000 | 34 (17%) | 1.000 (n 75; 0.000–1.000) | 4.000 | 75 (38%) | 0.000 (n 75; 0.000–0.000) | 2.000 | 47 (24%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 14; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 8; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 15 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.220 (n 200; 0.000–1.307) | 1.275 | 147 (74%) |
| **platform** (calibrates) | 0.653 (n 200; 0.450–0.788) | 0.725 | 184 (92%) | 0.178 (n 200; 0.116–0.286) | 0.723 | 42 (21%) | 0.179 (n 200; 0.106–0.297) | 0.249 | 87 (44%) |
| saas | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 159; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 43; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 6; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 75; 0.000–0.314) | 0.000 | 20 (10%) | 0.000 (n 75; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 75; 0.000–0.527) | 0.000 | 22 (11%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.964 (n 14; 7.765–8.420) | 10.5 | 135 (68%) | 4.875 (n 8; 4.576–5.043) | 8.116 | 14 (7%) | 4.421 (n 5; 4.295–4.425) | 7.057 | 5 (3%) |
| hardware | 7.561 (n 200; 6.854–8.347) | 7.568 | 199 (100%) | 6.370 (n 200; 5.929–6.770) | 7.484 | 199 (100%) | 4.671 (n 200; 4.120–5.719) | 6.892 | 99 (50%) |
| platform | 6.844 (n 200; 6.207–7.516) | 7.110 | 200 (100%) | 5.751 (n 200; 5.470–6.138) | 8.350 | 200 (100%) | 4.841 (n 200; 4.556–5.394) | 8.241 | 199 (100%) |
| saas | 5.341 (n 196; 4.541–5.910) | 5.633 | 144 (72%) | 5.025 (n 196; 4.741–5.306) | 7.053 | 188 (94%) | 5.517 (n 196; 5.066–6.014) | 8.544 | 185 (93%) |
| **moonshot** (calibrates) | 3.855 (n 196; 3.300–4.654) | 5.109 | 120 (60%) | 7.794 (n 196; 7.351–8.251) | 8.110 | 196 (98%) | 7.748 (n 196; 7.436–8.000) | 11.5 | 196 (98%) |
| probe-garage | 0.212 (n 200; 0.186–0.213) | 0.347 | 0 (0%) | 0.094 (n 200; 0.082–0.094) | 0.174 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.275 (n 29; 0.201–0.318) | 0.351 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.055 (n 159; 3.481–5.075) | 4.613 | 84 (42%) | 5.357 (n 43; 4.991–5.555) | 5.542 | 69 (35%) | 3.816 (n 6; 3.693–4.451) | 4.941 | 0 (0%) |
| probe-poach | 22.6 (n 75; 21.3–23.7) | 18.6 | 160 (80%) | 12.0 (n 75; 11.5–12.5) | 19.5 | 75 (38%) | 7.918 (n 75; 7.160–9.813) | 13.6 | 75 (38%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.299 | 1.749 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.653 | 0.178 | 0.179 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.855 | 7.794 | 7.748 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 94 | 8 | 85 (90%) | 4 | 79 (84%) | 26% | 84 (89%) |
| moonshot | 19 | 3 | 18 (95%) | 3 | 18 (95%) | 46% | 17 (89%) |
| platform | 90 | 7 | 90 (100%) | 2 | 54 (60%) | 55% | 82 (91%) |
| probe-poach | 28 | 7.5 | 26 (93%) | 2 | 17 (61%) | 41% | 25 (89%) |
| saas | 1 | 7 | 1 (100%) | 5 | 1 (100%) | 28% | 1 (100%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 56 | 58.9% | legacy 56 | 2716 (2030) |
| hardware | Platform Ecosystem × Open Platform | 51 | 35 | 68.6% | legacy 35 | 2667 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 21 | 47.7% | legacy 21 | 2728 (2030) |
| hardware | Vertical Integration | 105 | 38 | 36.2% | legacy 38 | 2677 (2029) |
| hardware | Vertical Integration × Open Platform | 49 | 24 | 49.0% | legacy 24 | 2830 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 14 | 25.0% | legacy 14 | 2493 (2025) |
| platform | Platform Ecosystem | 200 | 90 | 45.0% | legacy 90 | 2840 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 82 | 46.3% | legacy 82 | 2840 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 8 | 34.8% | legacy 8 | 2819 (2032) |
| saas | Platform Ecosystem | 152 | 29 | 19.1% | marketCap 29 | 3417 (2043) |
| saas | Platform Ecosystem × Open Platform | 16 | 3 | 18.8% | marketCap 3 | 3482 (2044) |
| saas | Platform Ecosystem × Walled Garden | 54 | 9 | 16.7% | marketCap 9 | 3424 (2043) |
| saas | Platform Ecosystem × none | 82 | 17 | 20.7% | marketCap 17 | 3401 (2043) |
| saas | Vertical Integration | 44 | 8 | 18.2% | marketCap 7, legacy 1 | 3352 (2042) |
| saas | Vertical Integration × Open Platform | 9 | 2 | 22.2% | marketCap 2 | 3430 (2043) |
| saas | Vertical Integration × Walled Garden | 13 | 3 | 23.1% | marketCap 3 | 3326 (2041) |
| saas | Vertical Integration × none | 22 | 3 | 13.6% | marketCap 2, legacy 1 | 3326 (2041) |
| saas | none | 4 | 0 | 0.0% | — | — |
| saas | none × none | 4 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 110 | 41 | 37.3% | moonshot 27, dominance 8, legacy 4, marketCap 2 | 3160 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 20 | 42.6% | moonshot 12, dominance 5, legacy 2, marketCap 1 | 3089 (2037) |
| moonshot | Platform Ecosystem × Walled Garden | 29 | 11 | 37.9% | moonshot 8, legacy 2, dominance 1 | 3165 (2038) |
| moonshot | Platform Ecosystem × none | 34 | 10 | 29.4% | moonshot 7, dominance 2, marketCap 1 | 3187 (2039) |
| moonshot | Vertical Integration | 86 | 39 | 45.3% | moonshot 22, legacy 15, dominance 1, marketCap 1 | 2997 (2035) |
| moonshot | Vertical Integration × Open Platform | 41 | 21 | 51.2% | moonshot 10, legacy 9, dominance 1, marketCap 1 | 2977 (2035) |
| moonshot | Vertical Integration × Walled Garden | 17 | 4 | 23.5% | moonshot 4 | 3174 (2038) |
| moonshot | Vertical Integration × none | 28 | 14 | 50.0% | moonshot 8, legacy 6 | 2883 (2033) |
| moonshot | none | 4 | 0 | 0.0% | — | — |
| moonshot | none × none | 4 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 113 (56%) | — | 87 (44%) | — | 113 (56.5%, 28 (1978)) | 0 (0%) |
| naive | 164 (82%) | 34 (17%) | — | 2 (1%) | 164 (82.0%, 329 (1984)) | 0 (0%) |
| hardware | — | — | — | 106 (100%) | — | — |
| platform | — | — | — | 110 (100%) | — | — |
| saas | 4 (2%) | — | — | 159 (98%) | 4 (2.0%, 541 (1988)) | 0 (0%) |
| moonshot | 4 (3%) | 1 (1%) | — | 115 (96%) | 4 (2.0%, 552 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 171 (85.5%, 288 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 169 (1981)) | 0 (0%) |
| probe-money | 171 (86%) | 29 (14%) | — | — | 44 (22.0%, 511 (1987)) | 0 (0%) |
| probe-poach | 125 (73%) | 1 (1%) | — | 46 (27%) | 125 (62.5%, 296 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 68% (71%) | 22% (17%) | 40% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 32% (30%) | 78% (83%) | 60% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (90%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 50% (55%) | 83% (83%) | 0% (7%) | 31% (42%) | — (52%) | — (0%) | — (9%) | — (44%) | 46% (46%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (77%) | 50% (45%) | 17% (17%) | 100% (94%) | 69% (57%) | — (49%) | — (0%) | — (10%) | — (56%) | 54% (46%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 11% (14%) | 54% (53%) | 76% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 4% (6%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (76%) | 72% (70%) | 18% (21%) | 46% (36%) | 24% (18%) | — (71%) | — (0%) | — (2%) | — (74%) | 75% (64%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 16% (21%) | 71% (65%) | 0% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 21% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (3%) | 40% (53%) | 0% (0%) | 22% (22%) | 49% (43%) | — (7%) | — (0%) | — (0%) | — (51%) | 57% (43%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (19%) | 60% (48%) | 100% (100%) | 78% (76%) | 51% (55%) | — (8%) | — (0%) | — (0%) | — (42%) | 43% (29%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (65%) | 44% (42%) | 73% (66%) | 8% (11%) | 31% (38%) | — (0%) | — (0%) | — (0%) | — (32%) | 39% (34%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 56% (58%) | 27% (34%) | 92% (88%) | 69% (60%) | — (0%) | — (0%) | — (0%) | — (55%) | 61% (44%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 70% (76%) | 100% (100%) | 16% (20%) | 34% (38%) | — (0%) | — (0%) | — (0%) | — (67%) | 57% (56%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (65%) | 30% (25%) | 0% (0%) | 84% (78%) | 66% (62%) | — (0%) | — (0%) | — (0%) | — (21%) | 43% (23%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 65% (59%) | 46% (46%) | — (0%) | — (0%) | — (0%) | — (48%) | 54% (39%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 12% (17%) | 14% (16%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (50%) | 46% (36%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (66%) | 0% (0%) | 88% (83%) | 22% (25%) | 54% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 35% (9%) | 91% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (65%) | 100% (100%) | 88% (88%) | 65% (90%) | 9% (19%) | — (0%) | — (0%) | — (0%) | — (69%) | 100% (82%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 44% (51%) | 0% (0%) | 54% (68%) | 24% (27%) | — (0%) | — (0%) | — (0%) | — (37%) | 50% (41%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (67%) | 56% (50%) | 100% (100%) | 46% (31%) | 76% (73%) | — (0%) | — (0%) | — (0%) | — (39%) | 50% (38%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (4%) | 0% (0%) | 100% (100%) | 0% (0%) | 60% (60%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 69% (71%) | 0% (0%) | 100% (98%) | 40% (39%) | — (0%) | — (0%) | — (0%) | — (2%) | 89% (26%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 61% (52%) | 0% (0%) | 8% (21%) | 88% (87%) | — (0%) | — (0%) | — (0%) | — (13%) | 46% (20%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (4%) | 39% (48%) | 58% (57%) | 16% (35%) | 13% (12%) | — (0%) | — (0%) | — (0%) | — (11%) | 54% (18%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | 50% (46%) | 4% (10%) | 5% (10%) | 91% (88%) | — (0%) | — (0%) | — (0%) | — (1%) | 57% (22%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (2%) | 32% (43%) | 92% (89%) | 95% (89%) | 9% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 43% (16%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 37% (50%) | 9% (12%) | 32% (34%) | 19% (23%) | — (0%) | — (0%) | — (0%) | — (1%) | 11% (20%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (2%) | 63% (50%) | 91% (89%) | 14% (13%) | 51% (44%) | — (0%) | — (0%) | — (0%) | — (2%) | 89% (18%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 4% (10%) | 84% (77%) | 53% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (1%) | 0% (0%) | 44% (67%) | 16% (21%) | 48% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 53% (55%) | 89% (84%) | 11% (12%) | 41% (40%) | — (0%) | — (0%) | — (0%) | — (45%) | 39% (20%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (25%) | 47% (46%) | 11% (17%) | 89% (87%) | 59% (58%) | — (0%) | — (0%) | — (0%) | — (40%) | 61% (22%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (2%) | 70% (69%) | 54% (42%) | 14% (16%) | 55% (52%) | — (0%) | — (0%) | — (0%) | — (2%) | 64% (26%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (2%) | 30% (32%) | 46% (58%) | 86% (82%) | 45% (46%) | — (0%) | — (0%) | — (0%) | — (2%) | 36% (12%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (7%) | 80% (81%) | 14% (10%) | 35% (45%) | 36% (41%) | — (0%) | — (0%) | — (0%) | — (30%) | 82% (32%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 20% (20%) | 86% (90%) | 65% (53%) | 64% (57%) | — (0%) | — (0%) | — (0%) | — (5%) | 18% (6%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 50% (53%) | 57% (53%) | 0% (0%) | 41% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 68% (26%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (3%) | 48% (46%) | 0% (0%) | 54% (56%) | 59% (61%) | — (0%) | — (0%) | — (0%) | — (1%) | 32% (12%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (1%) | 0% (2%) | 12% (19%) | 81% (81%) | 53% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 50% (64%) | 3% (12%) | 35% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 2% (30%) | 49% (49%) | 18% (15%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 6% (29%) | 27% (18%) | 50% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 68% | 0.96 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 83% | 1.00 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 100% | 1.07 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 76% | 0.93 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 72% | 1.04 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 71% | 1.10 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 40% | 0.77 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 73% | 1.11 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 88% | 92% | 1.05 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 78% | 84% | 1.07 |
| Premium (`ds_premium`) | saas (0.60) | 59% | 65% | 1.10 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.04 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 88% | 1.06 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 91% | 1.13 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 68% | 54% | 0.79 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 98% | 100% | 1.02 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 88% | 1.01 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 58% | 1.01 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 88% | 91% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 89% | 92% | 1.04 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 37% | 0.74 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.03 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 84% | 1.09 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 67% | 44% | 0.66 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 89% | 1.06 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 87% | 89% | 1.03 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 70% | 1.03 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 82% | 86% | 1.05 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 86% | 0.95 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 50% | 0.94 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 56% | 54% | 0.97 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 81% | 81% | 1.00 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 64% | 50% | 0.79 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 49% | 49% | 1.00 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 51% | 50% | 0.98 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/94 | 0/90 | 0/37 | 0/80 | — | — | — | — | 0/28 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/94 | 0/90 | 0/37 | 0/80 | — | — | — | — | 0/28 |
| Research everything | purchasedCount > 121 | naive | — | — | 88/94 **WARN** | 57/90 **WARN** | 37/37 **WARN** | 80/80 **WARN** | — | — | — | — | 28/28 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/94 | 0/90 | 0/37 | 0/80 | — | — | — | — | 0/28 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/94 | 0/90 | 0/37 | 0/80 | — | — | — | — | 1/28 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/94 | 0/90 | 0/37 | 0/80 | — | — | — | — | 0/28 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 28 | 14.0% | **WARN** (Hard decides) |

- WARN hardware: 94% of wins flagged "Research everything"
- WARN platform: 63% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 44 | 48.9% |
| hardware | archetype | hardware_premium | 110 | 50 | 45.5% |
| hardware | path | dominance | 37 | 37 | 100.0% |
| hardware | path | marketCap | 163 | 57 | 35.0% |
| hardware | pivoted | no | 37 | 37 | 100.0% |
| hardware | pivoted | yes | 163 | 57 | 35.0% |
| platform | archetype | platform_ads | 200 | 90 | 45.0% |
| platform | path | legacy | 33 | 33 | 100.0% |
| platform | path | marketCap | 167 | 57 | 34.1% |
| platform | pivoted | no | 33 | 33 | 100.0% |
| platform | pivoted | yes | 167 | 57 | 34.1% |
| saas | archetype | enterprise_saas | 200 | 37 | 18.5% |
| saas | path | legacy | 196 | 37 | 18.9% |
| saas | path | marketCap | 4 | 0 | 0.0% |
| saas | pivoted | no | 4 | 0 | 0.0% |
| saas | pivoted | yes | 196 | 37 | 18.9% |
| moonshot | archetype | ai_agi | 89 | 46 | 51.7% |
| moonshot | archetype | ai_scale_fusion | 62 | 17 | 27.4% |
| moonshot | archetype | quantum_hardware | 49 | 17 | 34.7% |
| moonshot | path | marketCap | 189 | 73 | 38.6% |
| moonshot | path | moonshot | 11 | 7 | 63.6% |
| moonshot | pivoted | no | 11 | 7 | 63.6% |
| moonshot | pivoted | yes | 189 | 73 | 38.6% |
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
| probe-money | path | dominance | 198 | 0 | 0.0% |
| probe-money | path | marketCap | 2 | 0 | 0.0% |
| probe-money | pivoted | no | 198 | 0 | 0.0% |
| probe-money | pivoted | yes | 2 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 13 | 12.9% |
| probe-poach | archetype | hardware_premium | 99 | 15 | 15.2% |
| probe-poach | path | dominance | 149 | 24 | 16.1% |
| probe-poach | path | marketCap | 51 | 4 | 7.8% |
| probe-poach | pivoted | no | 149 | 24 | 16.1% |
| probe-poach | pivoted | yes | 51 | 4 | 7.8% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.36 | 0.00 | 0.36 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 50% (0.18/yr), recession_hits 27% (0.10/yr), bank_manager_visit 13% (0.05/yr), burnout_wave 3% (0.01/yr), local_paper_story 3% (0.01/yr) |
| naive | 3.30 | 0.79 | 2.51 | 2.27 | 12% / 24% | 0.08 | 0.18 | star_poached 7% (0.18/yr), viral_hit 7% (0.16/yr), offsite_request 6% (0.14/yr), hiring_fair 5% (0.14/yr), platform_policy_change 5% (0.13/yr) |
| hardware | 6.00 | 2.98 | 3.02 | 3.01 | 11% / 17% | 0.10 | 0.32 | star_poached 11% (0.32/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.15/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.13/yr) |
| platform | 6.21 | 2.84 | 3.37 | 3.38 | 9% / 14% | 0.04 | 0.30 | star_poached 9% (0.30/yr), outage_minor 6% (0.19/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.13/yr) |
| saas | 6.05 | 2.82 | 3.23 | 3.23 | 9% / 25% | 0.03 | 0.29 | star_poached 9% (0.29/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.96 | 2.62 | 3.34 | 3.32 | 9% / 17% | 0.02 | 0.28 | star_poached 8% (0.28/yr), outage_minor 7% (0.22/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), outage_major 4% (0.14/yr) |
| probe-garage | 1.49 | 0.00 | 1.49 | 1.49 | 15% / 21% | 0.12 | 0.00 | critical_bug 14% (0.21/yr), viral_hit 12% (0.17/yr), bad_review 8% (0.12/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.58 | 0.00 | 1.58 | 1.62 | 15% / 21% | 0.00 | 0.01 | viral_hit 10% (0.16/yr), critical_bug 9% (0.15/yr), supplier_shortage 7% (0.12/yr), distribution_deal 7% (0.11/yr), era2_dawn 7% (0.11/yr) |
| probe-spam | 1.35 | 0.00 | 1.35 | 1.33 | — | 0.00 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 11% (0.15/yr), supplier_shortage 9% (0.13/yr), bad_review 8% (0.11/yr), distribution_deal 8% (0.11/yr) |
| probe-money | 3.25 | 0.79 | 2.46 | 2.45 | 10% / 20% | 0.09 | 0.21 | star_poached 8% (0.21/yr), viral_hit 6% (0.15/yr), hiring_fair 6% (0.15/yr), critical_bug 6% (0.14/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 5.98 | 2.95 | 3.03 | 2.63 | 14% / 21% | 0.09 | 0.40 | star_poached 13% (0.40/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.14/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 4.89 | 2.08 | 2.80 | 2.56 | 10% / 25% | 0.06 | 0.24 | star_poached 8% (0.24/yr), critical_bug 6% (0.16/yr), viral_hit 5% (0.15/yr), bad_review 4% (0.11/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 64% | 13 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,582 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 116 (1980) · 96% | 260 (1982) · 68% | 730 (1991) · 7% | 1302 (2002) · 4% | 1914 (2014) · 3% | 2608 (2027) · 2% | 162 | $5,869,371 | $35,331,645 | -$72,234 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 100% | 260 (1982) · 100% | 909 (1995) · 100% | 1477 (2006) · 100% | 2025 (2016) · 100% | 2608 (2027) · 81% | 400 | $357,880,258,582 | $5,473,208,143,947 | $3,035,712,315,779 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 862 (1994) · 100% | 1284 (2002) · 100% | 1846 (2013) · 100% | 2608 (2027) · 86% | 400 | $801,260,450,474 | $11,395,524,619,502 | $7,006,896,683,324 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 243 (1982) · 100% | 260 (1982) · 100% | 917 (1995) · 98% | 1450 (2005) · 98% | 2067 (2017) · 98% | 2608 (2027) · 98% | 400 | $1,947,347,058,304 | $37,733,124,395,420 | $23,877,278,497,976 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 218 (1982) · 100% | 260 (1982) · 100% | 905 (1995) · 98% | 1353 (2003) · 98% | 1877 (2013) · 98% | 2395 (2023) · 98% | 400 | $1,830,905,532,333 | $25,100,061,976,573 | $19,204,175,013,879 |
| probe-garage | — | 4 (1978) · 100% | 592 (1989) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,330,945,829 | $1,032,364,431 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 253 (1982) · 33% | 260 (1982) · 87% | 1043 (1997) · 14% | — | — | — | 4 | $202,967 | $1,437,912 | -$2,062 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 11% | — | — | — | — | 2 | $7,696 | $265,224 | -$637 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 1028 (1997) · 80% | 1565 (2007) · 22% | 2087 (2018) · 3% | 2608 (2027) · 1% | 119 | $111,111,949 | $2,856,614,545 | -$2,266,706 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 87% | 260 (1982) · 85% | 730 (1991) · 38% | 1252 (2001) · 38% | 1773 (2011) · 38% | 2608 (2027) · 26% | 59 | $5,214,321 | $29,766,836 | -$8,357 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4632 | 0 | — |
| naive | 100661 | 0 | — |
| hardware | 6558151 | 0 | — |
| platform | 5776130 | 0 | — |
| saas | 7297872 | 0 | — |
| moonshot | 5130577 | 0 | — |
| probe-garage | 85918 | 0 | — |
| probe-notree | 27168 | 0 | — |
| probe-spam | 22249 | 0 | — |
| probe-money | 269413 | 0 | — |
| probe-poach | 1088820 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4003672 ticks in 3582.2 s on 2 worker(s) → 1628.3 ms of wall time per game, 1118 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 33.0 | 24.6 | 81.8 | 1518.9 |
| naive | 663.5 | 429.1 | 1878.2 | 1549.9 |
| hardware | 7162.2 | 7287.9 | 9722.6 | 2293.8 |
| platform | 7690.8 | 7780.3 | 10392.7 | 2421.6 |
| saas | 7243.4 | 7238.6 | 8895.3 | 2119.7 |
| moonshot | 5848.8 | 6001.9 | 7606.7 | 1799.0 |
| probe-garage | 3495.9 | 3444.8 | 4507.3 | 1000.3 |
| probe-notree | 338.0 | 240.6 | 968.3 | 795.3 |
| probe-spam | 154.5 | 142.2 | 290.9 | 838.2 |
| probe-money | 1129.4 | 1023.6 | 2321.5 | 969.8 |
| probe-poach | 2014.4 | 227.9 | 6400.4 | 1511.0 |

