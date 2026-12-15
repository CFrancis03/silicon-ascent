# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: da1cd43 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `86a8176a9745c4a1` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 41%, hardware 42%, saas 42%, moonshot 51% | **PASS** | 4 in band; tightest group: 4 bot(s), spread 10.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 51%; lead over #4 strategy: 10.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3028 (n=356 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 114, sold 86 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 363 (1984) | — | — | bankruptcy 186, fired 11, timeout 3 |
| hardware | strategy | 200 | 42.0% (35.4%–48.9%) | 84 / 116 | 3495 (2044) | 2538 (2026) | legacy 84 | timeout 116 |
| platform | strategy | 200 | 40.5% (33.9%–47.4%) | 81 / 119 | 3495 (2044) | 2846 (2032) | legacy 81 | timeout 119 |
| saas | strategy | 200 | 42.0% (35.4%–48.9%) | 84 / 116 | 3380 (2042) | 3365 (2042) | marketCap 84 | timeout 67, bankruptcy 49 |
| moonshot | strategy | 200 | 51.0% (44.1%–57.8%) | 102 / 98 | 3228 (2039) | 3155 (2038) | moonshot 54, dominance 25, legacy 18, marketCap 5 | timeout 83, bankruptcy 14, fired 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 270 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 159 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 510 (1987) | — | — | bankruptcy 192, fired 8 |
| probe-poach | probe | 200 | 2.5% (1.1%–5.7%) | 5 / 195 | 154 (1980) | 2818 (2032) | legacy 5 | bankruptcy 192, timeout 3 |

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
| dominance | 25 | 3089 (2037) | moonshot 25 |
| legacy | 188 | 2653 (2028) | hardware 84, platform 81, moonshot 18, probe-poach 5 |
| marketCap | 89 | 3365 (2042) | saas 84, moonshot 5 |
| moonshot | 54 | 3174 (2038) | moonshot 54 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 4 | $476,968,191,337 | $397,096,712,967 | $589,697,496,728 | 0 (0.0%) |
| hardware | 139 | $4,032,054,999,281 | $3,249,263,250,378 | $4,944,822,562,585 | 0 (0.0%) |
| platform | 172 | $10,733,270,736,452 | $9,388,654,414,216 | $11,865,198,837,197 | 0 (0.0%) |
| saas | 151 | $44,464,102,607,578 | $41,167,656,268,260 | $45,708,174,671,379 | 84 (42.0%) |
| moonshot | 185 | $26,954,781,001,245 | $21,814,870,081,050 | $32,982,610,916,713 | 5 (2.5%) |
| probe-poach | 7 | $4,555,020,572,248 | $3,807,386,081,677 | $5,501,907,497,193 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.697 (n 7; 0.507–0.730) | 0.000 | 0 (0%) | 0.226 (n 5; 0.205–0.272) | 2.153 | 3 (2%) | 0.094 (n 4; 0.084–0.099) | 2.223 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.311) | 0.000 | 0 (0%) | 0.320 (n 200; 0.273–0.386) | 3.549 | 141 (71%) | 0.361 (n 200; 0.289–0.435) | 2.514 | 0 (0%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.350 (n 200; 0.282–0.454) | 1.361 | 1 (1%) | 0.336 (n 200; 0.280–0.416) | 0.716 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 151; 0.000–0.000) | 0.000 | 0 (0%) | 0.720 (n 151; 0.617–0.825) | 2.387 | 70 (35%) | 1.034 (n 151; 0.863–1.180) | 6.485 | 75 (38%) |
| moonshot | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 0.243 (n 187; 0.043–0.431) | 0.817 | 6 (3%) | 0.380 (n 185; 0.184–0.728) | 1.571 | 2 (1%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 4; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 56; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.806 | 0 (0%) | — | — | 0 (0%) |
| probe-poach | 0.475 (n 8; 0.336–0.591) | 0.000 | 0 (0%) | 0.320 (n 8; 0.293–0.378) | 6.731 | 8 (4%) | 0.286 (n 8; 0.253–0.321) | 3.122 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 7; 0.000–0.000) | 0.000 | 1 (1%) | 1.000 (n 5; 1.000–1.000) | 1.000 | 5 (3%) | 0.000 (n 4; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 4 (2%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 89 (45%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 27 (14%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 14 (7%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 151; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 151; 1.000–1.000) | 2.000 | 151 (76%) | 0.000 (n 151; 0.000–0.000) | 3.000 | 135 (68%) |
| moonshot | 0.000 (n 187; 0.000–0.000) | 0.000 | 9 (5%) | 1.000 (n 187; 0.000–1.000) | 1.000 | 100 (50%) | 0.000 (n 185; 0.000–0.000) | 1.000 | 29 (14%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 4; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 56; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-poach | 0.000 (n 8; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 8; 0.000–1.000) | 3.000 | 8 (4%) | 0.000 (n 8; 0.000–0.000) | 2.500 | 5 (3%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 7; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 4; 0.000–0.000) | 0.000 | 2 (1%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 3 (2%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–1.339) | 1.210 | 111 (56%) |
| **platform** (calibrates) | 0.233 (n 200; 0.000–0.591) | 0.009 | 75 (38%) | 0.133 (n 200; 0.071–0.255) | 0.861 | 104 (52%) | 0.232 (n 200; 0.131–0.368) | 0.268 | 99 (50%) |
| saas | 0.000 (n 151; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 151; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 151; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 185; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 4; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 56; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-poach | 0.092 (n 8; 0.000–0.275) | 0.000 | 1 (1%) | 0.000 (n 8; 0.000–0.000) | 0.049 | 0 (0%) | 0.428 (n 8; 0.000–0.901) | 1.278 | 6 (3%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.038 (n 7; 6.868–7.528) | 9.307 | 119 (60%) | 3.882 (n 5; 3.868–4.040) | 6.802 | 6 (3%) | 2.839 (n 4; 2.814–2.879) | 5.183 | 0 (0%) |
| hardware | 5.644 (n 200; 4.950–6.399) | 5.643 | 171 (86%) | 5.243 (n 200; 4.818–5.534) | 5.962 | 142 (71%) | 4.419 (n 200; 4.122–4.678) | 5.696 | 2 (1%) |
| platform | 5.507 (n 200; 4.813–6.045) | 5.449 | 179 (90%) | 5.533 (n 200; 5.176–5.935) | 6.506 | 195 (98%) | 4.892 (n 200; 4.591–5.500) | 7.461 | 170 (85%) |
| saas | 4.455 (n 151; 3.820–5.126) | 4.331 | 58 (29%) | 4.371 (n 151; 4.153–4.580) | 5.548 | 63 (32%) | 4.021 (n 151; 3.819–4.209) | 6.006 | 9 (5%) |
| **moonshot** (calibrates) | 4.239 (n 187; 3.528–5.253) | 4.763 | 96 (48%) | 5.068 (n 187; 4.793–5.437) | 5.681 | 92 (46%) | 4.737 (n 185; 4.560–4.933) | 6.889 | 91 (46%) |
| probe-garage | 0.182 (n 200; 0.171–0.184) | 0.343 | 0 (0%) | 0.092 (n 200; 0.082–0.093) | 0.161 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.171 (n 4; 0.171–0.171) | 0.352 | 0 (0%) | — | 0.149 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 3.949 (n 56; 3.454–4.532) | 4.498 | 63 (32%) | — | 5.233 | 8 (4%) | — | — | 0 (0%) |
| probe-poach | 22.8 (n 8; 20.6–25.2) | 15.1 | 55 (28%) | 12.1 (n 8; 11.0–13.2) | 18.8 | 8 (4%) | 7.566 (n 8; 6.700–8.090) | 13.6 | 8 (4%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 0.720 | 1.034 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.233 | 0.133 | 0.232 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.239 | 5.068 | 4.737 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 84 | 5 | 70 (83%) | 4 | 70 (83%) | 28% | 61 (73%) |
| moonshot | 18 | 2 | 13 (72%) | 2 | 13 (72%) | 53% | 12 (67%) |
| platform | 81 | 6 | 81 (100%) | 1 | 38 (47%) | 72% | 75 (93%) |
| probe-poach | 5 | 1 | 2 (40%) | 1 | 2 (40%) | 19% | 2 (40%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 50 | 52.6% | legacy 50 | 2538 (2026) |
| hardware | Platform Ecosystem × Open Platform | 51 | 35 | 68.6% | legacy 35 | 2549 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 15 | 34.1% | legacy 15 | 2535 (2026) |
| hardware | Vertical Integration | 105 | 34 | 32.4% | legacy 34 | 2537 (2026) |
| hardware | Vertical Integration × Open Platform | 49 | 17 | 34.7% | legacy 17 | 2534 (2026) |
| hardware | Vertical Integration × Walled Garden | 56 | 17 | 30.4% | legacy 17 | 2603 (2027) |
| platform | Platform Ecosystem | 200 | 81 | 40.5% | legacy 81 | 2846 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 73 | 41.2% | legacy 73 | 2842 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 8 | 34.8% | legacy 8 | 3026 (2035) |
| saas | Platform Ecosystem | 112 | 64 | 57.1% | marketCap 64 | 3358 (2042) |
| saas | Platform Ecosystem × Open Platform | 14 | 10 | 71.4% | marketCap 10 | 3346 (2042) |
| saas | Platform Ecosystem × Walled Garden | 44 | 23 | 52.3% | marketCap 23 | 3364 (2042) |
| saas | Platform Ecosystem × none | 54 | 31 | 57.4% | marketCap 31 | 3365 (2042) |
| saas | Vertical Integration | 39 | 20 | 51.3% | marketCap 20 | 3386 (2042) |
| saas | Vertical Integration × Open Platform | 9 | 5 | 55.6% | marketCap 5 | 3388 (2042) |
| saas | Vertical Integration × Walled Garden | 15 | 8 | 53.3% | marketCap 8 | 3345 (2042) |
| saas | Vertical Integration × none | 15 | 7 | 46.7% | marketCap 7 | 3400 (2043) |
| saas | none | 49 | 0 | 0.0% | — | — |
| saas | none × none | 49 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 47 | 43.1% | moonshot 31, dominance 15, legacy 1 | 3164 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 44 | 21 | 47.7% | moonshot 13, dominance 8 | 3115 (2037) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 12 | 40.0% | moonshot 10, dominance 2 | 3205 (2039) |
| moonshot | Platform Ecosystem × none | 35 | 14 | 40.0% | moonshot 8, dominance 5, legacy 1 | 3170 (2038) |
| moonshot | Vertical Integration | 79 | 55 | 69.6% | moonshot 23, legacy 17, dominance 10, marketCap 5 | 3111 (2037) |
| moonshot | Vertical Integration × Open Platform | 38 | 24 | 63.2% | moonshot 11, legacy 8, dominance 4, marketCap 1 | 3068 (2036) |
| moonshot | Vertical Integration × Walled Garden | 15 | 8 | 53.3% | moonshot 5, dominance 2, marketCap 1 | 3143 (2038) |
| moonshot | Vertical Integration × none | 26 | 23 | 88.5% | legacy 9, moonshot 7, dominance 4, marketCap 3 | 3036 (2036) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 114 (57%) | — | 86 (43%) | — | 114 (57.0%, 29 (1978)) |
| naive | 186 (93%) | 11 (6%) | — | 3 (2%) | 186 (93.0%, 354 (1984)) |
| hardware | — | — | — | 116 (100%) | — |
| platform | — | — | — | 119 (100%) | — |
| saas | 49 (42%) | — | — | 67 (58%) | 49 (24.5%, 438 (1986)) |
| moonshot | 14 (14%) | 1 (1%) | — | 83 (85%) | 13 (6.5%, 494 (1987)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 270 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 159 (1981)) |
| probe-money | 192 (96%) | 8 (4%) | — | — | 172 (86.0%, 491 (1987)) |
| probe-poach | 192 (98%) | — | — | 3 (2%) | 192 (96.0%, 151 (1980)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 14% (17%) | 31% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 86% (83%) | 69% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (60%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 51% (55%) | 84% (83%) | 2% (7%) | 32% (41%) | — (52%) | — (0%) | — (2%) | — (44%) | 40% (35%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (67%) | 49% (45%) | 16% (17%) | 98% (94%) | 68% (57%) | — (48%) | — (0%) | — (2%) | — (56%) | 60% (35%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 16% (14%) | 60% (51%) | 79% (82%) | — (5%) | — (0%) | — (0%) | — (9%) | 0% (3%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (67%) | 62% (70%) | 17% (21%) | 37% (36%) | 21% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 60% (43%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 26% (21%) | 67% (65%) | 4% (11%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 40% (12%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (2%) | 40% (53%) | 0% (0%) | 24% (20%) | 54% (40%) | — (3%) | — (0%) | — (0%) | — (38%) | 60% (11%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (10%) | 60% (48%) | 100% (100%) | 76% (56%) | 46% (55%) | — (2%) | — (0%) | — (0%) | — (25%) | 40% (13%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (57%) | 45% (42%) | 68% (66%) | 7% (8%) | 35% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 60% (12%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 55% (58%) | 32% (34%) | 93% (68%) | 65% (57%) | — (0%) | — (0%) | — (0%) | — (21%) | 40% (15%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 74% (76%) | 100% (100%) | 10% (16%) | 38% (36%) | — (30%) | — (0%) | — (0%) | — (31%) | 100% (20%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (57%) | 26% (25%) | 0% (0%) | 90% (63%) | 62% (60%) | — (12%) | — (0%) | — (0%) | — (14%) | 0% (7%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 52% (55%) | 0% (0%) | 64% (45%) | 46% (44%) | — (2%) | — (0%) | — (0%) | — (42%) | 80% (16%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 48% (45%) | 20% (17%) | 20% (13%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (35%) | 20% (8%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (59%) | 0% (0%) | 80% (83%) | 15% (19%) | 54% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 17% (13%) | 13% (8%) | 85% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (57%) | 100% (100%) | 83% (88%) | 87% (72%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (19%) | 100% (32%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 52% (51%) | 0% (0%) | 69% (57%) | 21% (27%) | — (0%) | — (0%) | — (0%) | — (14%) | 20% (15%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (59%) | 48% (49%) | 100% (100%) | 31% (26%) | 79% (72%) | — (0%) | — (0%) | — (0%) | — (18%) | 80% (15%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (3%) | 0% (0%) | 100% (100%) | 0% (0%) | 56% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 6% (7%) | 0% (0%) | 100% (76%) | 44% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 60% (3%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (1%) | 57% (52%) | 0% (0%) | 18% (14%) | 89% (84%) | — (0%) | — (0%) | — (0%) | — (2%) | 60% (3%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 43% (48%) | 58% (57%) | 21% (27%) | 11% (10%) | — (1%) | — (0%) | — (0%) | — (1%) | 40% (2%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (2%) | 42% (48%) | 12% (10%) | 7% (7%) | 90% (83%) | — (0%) | — (0%) | — (0%) | — (0%) | 20% (2%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 27% (26%) | 85% (90%) | 93% (69%) | 10% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 80% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 38% (50%) | 10% (12%) | 37% (30%) | 20% (23%) | — (0%) | — (0%) | — (0%) | — (0%) | 80% (3%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 62% (50%) | 90% (89%) | 18% (12%) | 44% (41%) | — (0%) | — (0%) | — (0%) | — (0%) | 20% (2%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 10% (12%) | 79% (62%) | 51% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 85% (87%) | 20% (14%) | 49% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 54% (55%) | 83% (84%) | 18% (10%) | 39% (38%) | — (1%) | — (0%) | — (0%) | — (21%) | 40% (2%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (15%) | 46% (46%) | 17% (17%) | 82% (66%) | 61% (56%) | — (0%) | — (0%) | — (0%) | — (17%) | 60% (3%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 63% (69%) | 40% (42%) | 14% (13%) | 54% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 40% (3%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (3%) | 37% (32%) | 60% (58%) | 86% (63%) | 46% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 60% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (3%) | 75% (81%) | 11% (10%) | 45% (34%) | 44% (38%) | — (1%) | — (0%) | — (0%) | — (18%) | 100% (4%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 25% (20%) | 89% (90%) | 55% (42%) | 56% (56%) | — (0%) | — (0%) | — (0%) | — (6%) | 0% (1%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 46% (53%) | 59% (53%) | 0% (0%) | 34% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (4%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (2%) | 54% (47%) | 0% (0%) | 54% (43%) | 66% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (0%) | 16% (20%) | 81% (62%) | 47% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 49% (66%) | 8% (9%) | 48% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 12% (31%) | 52% (44%) | 21% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 17% (41%) | 30% (16%) | 57% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.01 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 98% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.97 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 62% | 0.89 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 67% | 1.03 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 40% | 0.77 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 68% | 1.03 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 68% | 93% | 1.37 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 63% | 90% | 1.45 |
| Premium (`ds_premium`) | saas (0.60) | 45% | 64% | 1.44 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 48% | 1.06 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.97 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 78% | 85% | 1.10 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 57% | 69% | 1.20 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 76% | 100% | 1.32 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 84% | 89% | 1.07 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 58% | 1.02 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 83% | 90% | 1.09 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 85% | 0.95 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 38% | 0.76 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 90% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 62% | 79% | 1.28 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 87% | 85% | 0.98 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 83% | 0.99 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 66% | 82% | 1.24 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 63% | 0.92 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 63% | 86% | 1.36 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 75% | 0.93 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 89% | 0.99 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 46% | 0.88 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 43% | 54% | 1.26 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 62% | 81% | 1.32 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 66% | 49% | 0.75 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 44% | 52% | 1.20 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 52% | 57% | 1.10 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/84 | 0/81 | 0/84 | 0/102 | — | — | — | — | 0/5 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/84 | 0/81 | 0/84 | 0/102 | — | — | — | — | 0/5 |
| Research everything | purchasedCount > 121 | naive | — | — | 0/84 | 70/81 **WARN** | 83/84 **WARN** | 102/102 **WARN** | — | — | — | — | 5/5 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/84 | 0/81 | 0/84 | 0/102 | — | — | — | — | 0/5 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/84 | 0/81 | 0/84 | 0/102 | — | — | — | — | 0/5 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/84 | 0/81 | 0/84 | 0/102 | — | — | — | — | 0/5 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 5 | 2.5% | OK |

- WARN platform: 86% of wins flagged "Research everything"
- WARN saas: 99% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 42.0% | NO DATA | no Normal run saved |
| moonshot | — | 51.0% | NO DATA | no Normal run saved |
| platform | — | 40.5% | NO DATA | no Normal run saved |
| saas | — | 42.0% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 40 | 44.4% |
| hardware | archetype | hardware_premium | 110 | 44 | 40.0% |
| hardware | path | dominance | 59 | 59 | 100.0% |
| hardware | path | marketCap | 141 | 25 | 17.7% |
| hardware | pivoted | no | 59 | 59 | 100.0% |
| hardware | pivoted | yes | 141 | 25 | 17.7% |
| platform | archetype | platform_ads | 200 | 81 | 40.5% |
| platform | path | legacy | 28 | 28 | 100.0% |
| platform | path | marketCap | 172 | 53 | 30.8% |
| platform | pivoted | no | 28 | 28 | 100.0% |
| platform | pivoted | yes | 172 | 53 | 30.8% |
| saas | archetype | enterprise_saas | 200 | 84 | 42.0% |
| saas | path | legacy | 151 | 84 | 55.6% |
| saas | path | marketCap | 49 | 0 | 0.0% |
| saas | pivoted | no | 49 | 0 | 0.0% |
| saas | pivoted | yes | 151 | 84 | 55.6% |
| moonshot | archetype | ai_agi | 89 | 60 | 67.4% |
| moonshot | archetype | ai_scale_fusion | 62 | 21 | 33.9% |
| moonshot | archetype | quantum_hardware | 49 | 21 | 42.9% |
| moonshot | path | marketCap | 185 | 102 | 55.1% |
| moonshot | path | moonshot | 15 | 0 | 0.0% |
| moonshot | pivoted | no | 15 | 0 | 0.0% |
| moonshot | pivoted | yes | 185 | 102 | 55.1% |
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
| probe-money | path | dominance | 200 | 0 | 0.0% |
| probe-money | pivoted | no | 200 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 1 | 1.0% |
| probe-poach | archetype | hardware_premium | 99 | 4 | 4.0% |
| probe-poach | path | dominance | 193 | 1 | 0.5% |
| probe-poach | path | marketCap | 7 | 4 | 57.1% |
| probe-poach | pivoted | no | 193 | 1 | 0.5% |
| probe-poach | pivoted | yes | 7 | 4 | 57.1% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.44 | 0.00 | 0.44 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 42% (0.18/yr), recession_hits 29% (0.13/yr), burnout_wave 11% (0.05/yr), bank_manager_visit 5% (0.02/yr), rival_acquisition_offer 5% (0.02/yr) |
| naive | 3.41 | 0.62 | 2.79 | 2.69 | 12% / 18% | 0.08 | 0.20 | star_poached 7% (0.20/yr), viral_hit 6% (0.16/yr), hiring_fair 6% (0.15/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.14/yr) |
| hardware | 5.89 | 3.04 | 2.85 | 2.84 | 10% / 15% | 0.09 | 0.27 | star_poached 9% (0.27/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.26 | 2.94 | 3.31 | 3.33 | 8% / 11% | 0.04 | 0.25 | star_poached 7% (0.25/yr), outage_minor 6% (0.19/yr), critical_bug 4% (0.15/yr), security_breach 4% (0.15/yr), viral_hit 4% (0.15/yr) |
| saas | 5.84 | 2.86 | 2.98 | 2.96 | 8% / 24% | 0.02 | 0.23 | star_poached 8% (0.23/yr), critical_bug 5% (0.14/yr), viral_hit 5% (0.14/yr), platform_policy_change 4% (0.13/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.95 | 2.78 | 3.18 | 3.17 | 8% / 19% | 0.01 | 0.23 | outage_minor 7% (0.23/yr), star_poached 7% (0.23/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.14/yr), outage_major 4% (0.13/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.41 | 15% / 23% | 0.12 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 13% (0.18/yr), bad_review 9% (0.12/yr), distribution_deal 9% (0.12/yr), patent_suit 8% (0.12/yr) |
| probe-notree | 1.73 | 0.00 | 1.73 | 1.71 | 16% / 20% | 0.00 | 0.01 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), supplier_shortage 8% (0.13/yr), era2_dawn 7% (0.11/yr), distribution_deal 6% (0.11/yr) |
| probe-spam | 1.51 | 0.00 | 1.51 | 1.49 | — | 0.00 | 0.01 | critical_bug 15% (0.23/yr), viral_hit 10% (0.14/yr), supplier_shortage 9% (0.14/yr), bad_review 9% (0.14/yr), distribution_deal 8% (0.11/yr) |
| probe-money | 2.75 | 0.37 | 2.37 | 2.30 | 12% / 25% | 0.11 | 0.16 | viral_hit 7% (0.17/yr), star_poached 7% (0.16/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.15/yr), supplier_shortage 6% (0.13/yr) |
| probe-poach | 4.04 | 1.42 | 2.62 | 2.31 | 15% / 29% | 0.09 | 0.31 | star_poached 12% (0.31/yr), critical_bug 6% (0.16/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 4.74 | 2.08 | 2.67 | 2.53 | 10% / 29% | 0.06 | 0.18 | star_poached 7% (0.18/yr), viral_hit 6% (0.15/yr), critical_bug 6% (0.15/yr), hiring_fair 4% (0.10/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 66% | 15 (1978) · 53% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,616 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 95% | 260 (1982) · 60% | 730 (1991) · 4% | 1252 (2001) · 3% | 2016 (2016) · 2% | 2608 (2027) · 2% | 161 | $5,735,928 | $31,757,201 | -$77,741 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 134 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1874 (2013) · 100% | 2608 (2027) · 70% | 400 | $242,000,193,010 | $3,944,576,286,993 | $2,441,454,340,019 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1847 (2013) · 100% | 2608 (2027) · 86% | 400 | $801,094,467,868 | $11,212,861,378,418 | $7,029,268,422,683 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 206 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 76% | 1252 (2001) · 76% | 1976 (2015) · 76% | 2608 (2027) · 76% | 400 | $2,298,374,504,562 | $45,711,036,467,518 | $26,979,042,742,234 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 185 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 94% | 1897 (2014) · 93% | 2519 (2026) · 93% | 400 | $2,062,542,327,300 | $28,570,679,531,392 | $18,944,924,912,484 |
| probe-garage | — | 4 (1978) · 100% | 783 (1993) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1462 (2006) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,335,134,355 | $1,038,583,902 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 242 (1982) · 24% | 260 (1982) · 68% | 730 (1991) · 2% | — | — | — | 4 | $182,690 | $1,180,885 | -$2,102 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 7% | — | — | — | — | 2 | $7,960 | $259,311 | -$595 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 156 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 28% | — | — | — | 39 | $3,009,381 | $24,554,723 | -$74,878 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 48% | 260 (1982) · 36% | 730 (1991) · 4% | 1252 (2001) · 4% | 1773 (2011) · 4% | 2608 (2027) · 4% | 12 | $611,222 | $3,436,875 | -$12,790 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4827 | 0 | — |
| naive | 89447 | 0 | — |
| hardware | 6263536 | 0 | — |
| platform | 6490588 | 0 | — |
| saas | 5922193 | 0 | — |
| moonshot | 5290908 | 0 | — |
| probe-garage | 82660 | 0 | — |
| probe-notree | 19682 | 0 | — |
| probe-spam | 20423 | 0 | — |
| probe-money | 89951 | 0 | — |
| probe-poach | 140775 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3475199 ticks in 1763.4 s on 2 worker(s) → 801.5 ms of wall time per game, 1971 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 19.0 | 15.6 | 50.2 | 837.2 |
| naive | 351.6 | 256.4 | 718.4 | 867.5 |
| hardware | 3870.6 | 4086.4 | 5155.3 | 1246.7 |
| platform | 4400.9 | 4537.8 | 5609.2 | 1364.4 |
| saas | 3299.9 | 4019.7 | 5068.5 | 1228.6 |
| moonshot | 3484.2 | 3634.0 | 4869.7 | 1132.9 |
| probe-garage | 1516.0 | 1498.5 | 2128.0 | 433.8 |
| probe-notree | 106.0 | 91.6 | 182.6 | 365.5 |
| probe-spam | 60.4 | 54.1 | 106.4 | 361.3 |
| probe-money | 311.1 | 245.9 | 622.8 | 507.5 |
| probe-poach | 193.4 | 55.5 | 185.9 | 663.0 |

