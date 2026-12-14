# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1`
Commit: da1cd43 · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `b1a541d17dbed060` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 20%, hardware 25%, moonshot 43%, platform 45% | **FAIL (marginal)** | 2 in band; tightest group: 2 bot(s), spread 2.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: platform 45%; lead over #4 strategy: 24.5 pp | **FAIL** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2842 (n=265 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | bankruptcy 113, sold 87 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 359 (1984) | — | — | bankruptcy 175, fired 25 |
| hardware | strategy | 200 | 24.5% (19.1%–30.9%) | 49 / 151 | 3495 (2044) | 2502 (2025) | legacy 49 | timeout 151 |
| platform | strategy | 200 | 44.5% (37.8%–51.4%) | 89 / 111 | 3495 (2044) | 2764 (2030) | legacy 89 | timeout 111 |
| saas | strategy | 200 | 20.0% (15.0%–26.1%) | 40 / 160 | 3495 (2044) | 3426 (2043) | marketCap 40 | timeout 146, bankruptcy 14 |
| moonshot | strategy | 200 | 42.5% (35.9%–49.4%) | 85 / 115 | 3215 (2039) | 3172 (2038) | moonshot 58, legacy 18, dominance 7, marketCap 2 | timeout 85, bankruptcy 26, fired 4 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 271 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 160 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 738 (1992) | — | — | bankruptcy 184, fired 16 |
| probe-poach | probe | 200 | 1.0% (0.3%–3.6%) | 2 / 198 | 292 (1983) | 2629 (2028) | legacy 2 | bankruptcy 174, timeout 22, fired 2 |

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
| dominance | 7 | 2802 (2031) | moonshot 7 |
| legacy | 158 | 2559 (2027) | platform 89, hardware 49, moonshot 18, probe-poach 2 |
| marketCap | 42 | 3430 (2043) | saas 40, moonshot 2 |
| moonshot | 58 | 3186 (2039) | moonshot 58 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 153 | $2,959,540,133,268 | $2,356,181,464,405 | $3,947,820,586,620 | 0 (0.0%) |
| platform | 158 | $9,452,129,556,362 | $8,098,240,907,525 | $10,984,572,254,694 | 0 (0.0%) |
| saas | 186 | $37,064,999,684,748 | $31,469,173,952,749 | $43,711,328,120,853 | 40 (20.0%) |
| moonshot | 173 | $22,267,708,479,469 | $16,552,893,191,328 | $28,968,117,678,270 | 2 (1.0%) |
| probe-poach | 25 | $3,125,974,029,375 | $2,844,197,846,994 | $4,045,432,516,663 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.685 (n 7; 0.512–0.930) | 0.000 | 0 (0%) | 0.365 (n 3; 0.316–0.367) | 3.150 | 6 (3%) | — | 2.046 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.357) | 0.000 | 0 (0%) | 0.393 (n 200; 0.332–0.470) | 3.853 | 152 (76%) | 0.409 (n 200; 0.351–0.489) | 2.571 | 0 (0%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.334 (n 200; 0.275–0.399) | 1.241 | 0 (0%) | 0.371 (n 200; 0.312–0.476) | 0.689 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 186; 0.000–0.000) | 0.000 | 0 (0%) | 0.821 (n 186; 0.686–0.928) | 2.475 | 104 (52%) | 1.240 (n 186; 1.028–1.420) | 6.699 | 99 (50%) |
| moonshot | 0.000 (n 188; 0.000–0.000) | 0.000 | 0 (0%) | 0.188 (n 184; 0.024–0.393) | 0.758 | 10 (5%) | 0.492 (n 173; 0.227–0.797) | 0.948 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 101; 0.000–0.000) | 0.000 | 0 (0%) | 0.068 (n 1; 0.068–0.068) | 0.833 | 0 (0%) | — | 0.046 | 0 (0%) |
| probe-poach | 0.490 (n 26; 0.352–0.653) | 0.000 | 0 (0%) | 0.359 (n 26; 0.315–0.481) | 7.090 | 26 (13%) | 0.369 (n 26; 0.286–0.397) | 2.191 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 7; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 3; 1.000–1.000) | 1.000 | 7 (4%) | — | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 15 (8%) | 0.000 (n 200; 0.000–0.000) | 2.000 | 159 (80%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 16 (8%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 26 (13%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 186; 0.000–0.000) | 0.000 | 6 (3%) | 1.000 (n 186; 1.000–1.000) | 2.000 | 186 (93%) | 0.000 (n 186; 0.000–0.000) | 3.000 | 168 (84%) |
| moonshot | 0.000 (n 188; 0.000–0.000) | 0.000 | 15 (8%) | 1.000 (n 184; 0.000–1.000) | 1.000 | 101 (51%) | 0.000 (n 173; 0.000–0.000) | 1.000 | 15 (8%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 101; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 1; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 26; 0.000–0.000) | 0.000 | 20 (10%) | 1.000 (n 26; 0.000–1.000) | 4.000 | 26 (13%) | 0.000 (n 26; 0.000–0.000) | 2.000 | 18 (9%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 7; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 3; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.021) | 0.000 | 13 (7%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.944 (n 200; 0.000–1.368) | 1.264 | 123 (62%) |
| **platform** (calibrates) | 0.544 (n 200; 0.292–0.734) | 0.534 | 124 (62%) | 0.161 (n 200; 0.092–0.307) | 0.910 | 135 (68%) | 0.201 (n 200; 0.122–0.319) | 0.276 | 103 (52%) |
| saas | 0.000 (n 186; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 186; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 186; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 188; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 184; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 173; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 101; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 1; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 26; 0.000–0.218) | 0.000 | 8 (4%) | 0.000 (n 26; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 26; 0.000–0.516) | 0.000 | 8 (4%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 6.825 (n 7; 6.621–7.321) | 8.742 | 130 (65%) | 4.078 (n 3; 3.929–4.226) | 6.585 | 7 (4%) | — | 4.977 | 0 (0%) |
| hardware | 5.547 (n 200; 4.746–6.288) | 5.515 | 145 (73%) | 4.997 (n 200; 4.631–5.295) | 5.994 | 128 (64%) | 4.057 (n 200; 3.651–4.485) | 5.804 | 2 (1%) |
| platform | 5.344 (n 200; 4.512–5.921) | 5.278 | 131 (66%) | 5.632 (n 200; 5.322–6.021) | 6.422 | 195 (98%) | 4.551 (n 200; 4.402–5.135) | 7.561 | 195 (98%) |
| saas | 3.813 (n 186; 3.144–4.481) | 3.831 | 33 (17%) | 4.510 (n 186; 4.230–4.772) | 5.404 | 59 (30%) | 4.164 (n 186; 3.959–4.362) | 6.211 | 12 (6%) |
| **moonshot** (calibrates) | 3.370 (n 188; 2.691–4.505) | 3.804 | 44 (22%) | 5.076 (n 184; 4.838–5.417) | 5.497 | 61 (31%) | 4.891 (n 173; 4.702–5.060) | 6.978 | 97 (49%) |
| probe-garage | 0.188 (n 200; 0.171–0.189) | 0.347 | 0 (0%) | 0.091 (n 200; 0.080–0.091) | 0.166 | 0 (0%) | 0.052 (n 200; 0.046–0.052) | 0.099 | 0 (0%) |
| probe-notree | 0.171 (n 5; 0.171–0.171) | 0.389 | 0 (0%) | — | 0.147 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 3.321 (n 101; 2.907–3.952) | 3.925 | 12 (6%) | 4.960 (n 1; 4.960–4.960) | 4.801 | 7 (4%) | — | 5.691 | 0 (0%) |
| probe-poach | 23.5 (n 26; 21.5–25.0) | 11.8 | 131 (66%) | 12.8 (n 26; 11.6–13.1) | 18.6 | 26 (13%) | 7.828 (n 26; 7.177–8.083) | 14.3 | 26 (13%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 0.821 | 1.240 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.544 | 0.161 | 0.201 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.370 | 5.076 | 4.891 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 49 | 6 | 46 (94%) | 4 | 44 (90%) | 30% | 38 (78%) |
| moonshot | 18 | 3 | 17 (94%) | 2.5 | 17 (94%) | 50% | 17 (94%) |
| platform | 89 | 6 | 89 (100%) | 1 | 42 (47%) | 70% | 71 (80%) |
| probe-poach | 2 | 3.5 | 1 (50%) | 2.5 | 1 (50%) | 23% | 1 (50%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 31 | 32.6% | legacy 31 | 2509 (2026) |
| hardware | Platform Ecosystem × Open Platform | 51 | 20 | 39.2% | legacy 20 | 2506 (2026) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 11 | 25.0% | legacy 11 | 2527 (2026) |
| hardware | Vertical Integration | 105 | 18 | 17.1% | legacy 18 | 2367 (2023) |
| hardware | Vertical Integration × Open Platform | 49 | 9 | 18.4% | legacy 9 | 2558 (2027) |
| hardware | Vertical Integration × Walled Garden | 56 | 9 | 16.1% | legacy 9 | 2238 (2020) |
| platform | Platform Ecosystem | 200 | 89 | 44.5% | legacy 89 | 2764 (2030) |
| platform | Platform Ecosystem × Open Platform | 177 | 81 | 45.8% | legacy 81 | 2778 (2031) |
| platform | Platform Ecosystem × Walled Garden | 23 | 8 | 34.8% | legacy 8 | 2491 (2025) |
| saas | Platform Ecosystem | 145 | 38 | 26.2% | marketCap 38 | 3426 (2043) |
| saas | Platform Ecosystem × Open Platform | 16 | 5 | 31.3% | marketCap 5 | 3422 (2043) |
| saas | Platform Ecosystem × Walled Garden | 51 | 13 | 25.5% | marketCap 13 | 3430 (2043) |
| saas | Platform Ecosystem × none | 78 | 20 | 25.6% | marketCap 20 | 3426 (2043) |
| saas | Vertical Integration | 41 | 2 | 4.9% | marketCap 2 | 3408 (2043) |
| saas | Vertical Integration × Open Platform | 9 | 1 | 11.1% | marketCap 1 | 3373 (2042) |
| saas | Vertical Integration × Walled Garden | 13 | 1 | 7.7% | marketCap 1 | 3443 (2043) |
| saas | Vertical Integration × none | 19 | 0 | 0.0% | — | — |
| saas | none | 14 | 0 | 0.0% | — | — |
| saas | none × none | 14 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 106 | 40 | 37.7% | moonshot 29, dominance 5, legacy 4, marketCap 2 | 3182 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 37 | 19 | 51.4% | moonshot 14, dominance 2, legacy 2, marketCap 1 | 3186 (2039) |
| moonshot | Platform Ecosystem × Walled Garden | 28 | 10 | 35.7% | moonshot 8, legacy 1, marketCap 1 | 3193 (2039) |
| moonshot | Platform Ecosystem × none | 41 | 11 | 26.8% | moonshot 7, dominance 3, legacy 1 | 3170 (2038) |
| moonshot | Vertical Integration | 82 | 45 | 54.9% | moonshot 29, legacy 14, dominance 2 | 3098 (2037) |
| moonshot | Vertical Integration × Open Platform | 35 | 18 | 51.4% | moonshot 11, legacy 6, dominance 1 | 2981 (2035) |
| moonshot | Vertical Integration × Walled Garden | 13 | 7 | 53.8% | moonshot 6, dominance 1 | 3203 (2039) |
| moonshot | Vertical Integration × none | 34 | 20 | 58.8% | moonshot 12, legacy 8 | 2870 (2033) |
| moonshot | none | 12 | 0 | 0.0% | — | — |
| moonshot | none × none | 12 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 113 (56%) | — | 87 (44%) | — | 113 (56.5%, 28 (1978)) |
| naive | 175 (88%) | 25 (13%) | — | — | 175 (87.5%, 337 (1984)) |
| hardware | — | — | — | 151 (100%) | — |
| platform | — | — | — | 111 (100%) | — |
| saas | 14 (9%) | — | — | 146 (91%) | 14 (7.0%, 458 (1986)) |
| moonshot | 26 (23%) | 4 (3%) | — | 85 (74%) | 14 (7.0%, 542 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 271 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 160 (1981)) |
| probe-money | 184 (92%) | 16 (8%) | — | — | 160 (80.0%, 606 (1989)) |
| probe-poach | 174 (88%) | 2 (1%) | — | 22 (11%) | 174 (87.0%, 286 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 23% (17%) | 36% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 78% (83%) | 64% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (83%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 47% (55%) | 92% (83%) | 3% (7%) | 39% (42%) | — (52%) | — (0%) | — (6%) | — (44%) | 50% (44%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | 53% (45%) | 8% (17%) | 98% (94%) | 61% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 50% (43%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 14% (10%) | 16% (14%) | 53% (53%) | 79% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 0% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (73%) | 61% (70%) | 18% (21%) | 43% (36%) | 21% (18%) | — (71%) | — (0%) | — (2%) | — (74%) | 100% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 24% (21%) | 66% (65%) | 5% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 0% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (11%) | 37% (53%) | 0% (0%) | 5% (21%) | 53% (41%) | — (6%) | — (0%) | — (0%) | — (49%) | 50% (27%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (4%) | 63% (48%) | 100% (100%) | 95% (73%) | 47% (53%) | — (6%) | — (0%) | — (0%) | — (38%) | 50% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (62%) | 37% (42%) | 57% (66%) | 5% (10%) | 31% (37%) | — (0%) | — (0%) | — (0%) | — (28%) | 50% (28%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 63% (58%) | 43% (34%) | 95% (84%) | 69% (58%) | — (0%) | — (0%) | — (0%) | — (46%) | 50% (34%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 76% (76%) | 100% (100%) | 8% (20%) | 29% (37%) | — (0%) | — (0%) | — (0%) | — (57%) | 100% (45%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (61%) | 24% (25%) | 0% (0%) | 93% (76%) | 71% (62%) | — (0%) | — (0%) | — (0%) | — (19%) | 0% (17%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 33% (55%) | 0% (0%) | 75% (55%) | 54% (45%) | — (0%) | — (0%) | — (0%) | — (48%) | 100% (33%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 67% (45%) | 13% (17%) | 15% (16%) | 0% (0%) | — (0%) | — (0%) | — (0%) | — (48%) | 0% (28%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (63%) | 0% (0%) | 87% (83%) | 10% (24%) | 46% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 17% (13%) | 35% (10%) | 89% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (62%) | 94% (97%) | 83% (88%) | 65% (86%) | 11% (19%) | — (0%) | — (0%) | — (0%) | — (42%) | 100% (67%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 51% (50%) | 0% (0%) | 70% (66%) | 20% (27%) | — (0%) | — (0%) | — (0%) | — (31%) | 50% (31%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (64%) | 47% (48%) | 100% (100%) | 30% (31%) | 80% (73%) | — (0%) | — (0%) | — (0%) | — (28%) | 50% (35%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (0%) | 0% (0%) | 100% (100%) | 0% (0%) | 67% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (1%) | 0% (0%) | 0% (0%) | 100% (93%) | 33% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (10%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 59% (52%) | 0% (0%) | 15% (19%) | 84% (80%) | — (0%) | — (0%) | — (0%) | — (2%) | 0% (7%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 41% (48%) | 60% (57%) | 15% (33%) | 16% (11%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (7%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | 47% (45%) | 15% (10%) | 3% (8%) | 87% (78%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 16% (22%) | 82% (89%) | 98% (85%) | 13% (9%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (5%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 41% (50%) | 9% (12%) | 35% (32%) | 20% (21%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (5%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (0%) | 59% (50%) | 91% (89%) | 15% (13%) | 44% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (9%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 3% (9%) | 83% (75%) | 51% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 56% (74%) | 18% (19%) | 49% (39%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 47% (55%) | 85% (84%) | 18% (11%) | 44% (39%) | — (0%) | — (0%) | — (0%) | — (37%) | 50% (7%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (16%) | 53% (46%) | 15% (17%) | 83% (82%) | 56% (55%) | — (0%) | — (0%) | — (0%) | — (31%) | 50% (8%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 69% (69%) | 45% (42%) | 15% (16%) | 55% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (9%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (1%) | 31% (32%) | 55% (58%) | 85% (78%) | 45% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (5%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (4%) | 84% (81%) | 10% (10%) | 40% (43%) | 40% (37%) | — (0%) | — (0%) | — (0%) | — (16%) | 50% (12%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 16% (20%) | 90% (90%) | 60% (50%) | 60% (54%) | — (0%) | — (0%) | — (0%) | — (4%) | 50% (2%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 49% (53%) | 55% (53%) | 0% (0%) | 40% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (9%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (0%) | 51% (47%) | 0% (0%) | 60% (51%) | 60% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (0%) | 0% (0%) | 8% (20%) | 80% (76%) | 49% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 44% (57%) | 13% (8%) | 44% (39%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 7% (30%) | 15% (14%) | 20% (14%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 3% (30%) | 3% (6%) | 51% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.97 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 92% | 1.11 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 98% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 61% | 0.88 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 66% | 1.03 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 37% | 0.70 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 57% | 0.87 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 84% | 95% | 1.13 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 76% | 93% | 1.23 |
| Premium (`ds_premium`) | saas (0.60) | 55% | 75% | 1.36 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 67% | 1.50 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 87% | 1.04 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 89% | 1.10 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 97% | 94% | 0.97 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 66% | 70% | 1.07 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 93% | 100% | 1.08 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 80% | 84% | 1.05 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 60% | 1.04 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 78% | 87% | 1.12 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 89% | 82% | 0.92 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 41% | 0.82 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.03 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 75% | 83% | 1.11 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 74% | 56% | 0.76 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.02 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 82% | 83% | 1.01 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.01 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 78% | 85% | 1.10 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 84% | 1.04 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 90% | 1.00 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 49% | 0.92 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 51% | 60% | 1.18 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 76% | 80% | 1.05 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 57% | 44% | 0.76 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 14% | 15% | 1.03 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 46% | 51% | 1.11 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/49 | 0/89 | 0/40 | 0/85 | — | — | — | — | 0/2 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/49 | 0/89 | 0/40 | 0/85 | — | — | — | — | 0/2 |
| Research everything | purchasedCount > 121 | naive | — | — | 0/49 | 49/89 **WARN** | 40/40 **WARN** | 85/85 **WARN** | — | — | — | — | 2/2 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/49 | 0/89 | 0/40 | 0/85 | — | — | — | — | 0/2 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/49 | 0/89 | 0/40 | 0/85 | — | — | — | — | 0/2 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/49 | 0/89 | 0/40 | 0/85 | — | — | — | — | 0/2 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 2 | 1.0% | OK |

- WARN platform: 55% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 33 | 36.7% |
| hardware | archetype | hardware_premium | 110 | 16 | 14.5% |
| hardware | path | dominance | 46 | 46 | 100.0% |
| hardware | path | marketCap | 154 | 3 | 1.9% |
| hardware | pivoted | no | 46 | 46 | 100.0% |
| hardware | pivoted | yes | 154 | 3 | 1.9% |
| platform | archetype | platform_ads | 200 | 89 | 44.5% |
| platform | path | legacy | 46 | 46 | 100.0% |
| platform | path | marketCap | 154 | 43 | 27.9% |
| platform | pivoted | no | 46 | 46 | 100.0% |
| platform | pivoted | yes | 154 | 43 | 27.9% |
| saas | archetype | enterprise_saas | 200 | 40 | 20.0% |
| saas | path | legacy | 186 | 40 | 21.5% |
| saas | path | marketCap | 14 | 0 | 0.0% |
| saas | pivoted | no | 14 | 0 | 0.0% |
| saas | pivoted | yes | 186 | 40 | 21.5% |
| moonshot | archetype | ai_agi | 89 | 42 | 47.2% |
| moonshot | archetype | ai_scale_fusion | 62 | 25 | 40.3% |
| moonshot | archetype | quantum_hardware | 49 | 18 | 36.7% |
| moonshot | path | marketCap | 166 | 78 | 47.0% |
| moonshot | path | moonshot | 34 | 7 | 20.6% |
| moonshot | pivoted | no | 34 | 7 | 20.6% |
| moonshot | pivoted | yes | 166 | 78 | 47.0% |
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
| probe-poach | archetype | hardware_mass | 101 | 0 | 0.0% |
| probe-poach | archetype | hardware_premium | 99 | 2 | 2.0% |
| probe-poach | path | dominance | 175 | 1 | 0.6% |
| probe-poach | path | marketCap | 25 | 1 | 4.0% |
| probe-poach | pivoted | no | 175 | 1 | 0.6% |
| probe-poach | pivoted | yes | 25 | 1 | 4.0% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.36 | 0.00 | 0.36 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 50% (0.18/yr), recession_hits 27% (0.10/yr), bank_manager_visit 13% (0.05/yr), burnout_wave 3% (0.01/yr), local_paper_story 3% (0.01/yr) |
| naive | 2.85 | 0.25 | 2.60 | 2.54 | 12% / 22% | 0.07 | 0.17 | star_poached 6% (0.17/yr), viral_hit 6% (0.17/yr), hiring_fair 6% (0.16/yr), platform_policy_change 5% (0.14/yr), offsite_request 5% (0.13/yr) |
| hardware | 6.05 | 3.07 | 2.98 | 2.98 | 10% / 16% | 0.10 | 0.31 | star_poached 10% (0.31/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.33 | 2.91 | 3.42 | 3.41 | 9% / 13% | 0.04 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.21/yr), critical_bug 4% (0.15/yr), security_breach 4% (0.15/yr), viral_hit 4% (0.14/yr) |
| saas | 6.16 | 2.96 | 3.20 | 3.18 | 9% / 17% | 0.03 | 0.28 | star_poached 9% (0.28/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), platform_policy_change 4% (0.13/yr), hiring_fair 4% (0.13/yr) |
| moonshot | 5.95 | 2.70 | 3.25 | 3.27 | 9% / 15% | 0.02 | 0.26 | star_poached 8% (0.26/yr), outage_minor 7% (0.24/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), outage_major 4% (0.14/yr) |
| probe-garage | 1.42 | 0.00 | 1.42 | 1.43 | 14% / 22% | 0.10 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 12% (0.17/yr), bad_review 9% (0.13/yr), distribution_deal 8% (0.12/yr), platform_policy_change 8% (0.11/yr) |
| probe-notree | 1.63 | 0.00 | 1.63 | 1.63 | 16% / 18% | 0.00 | 0.01 | viral_hit 10% (0.17/yr), critical_bug 8% (0.13/yr), era2_dawn 7% (0.12/yr), supplier_shortage 7% (0.12/yr), trade_show 6% (0.11/yr) |
| probe-spam | 1.35 | 0.00 | 1.35 | 1.28 | — | 0.00 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), supplier_shortage 9% (0.12/yr), distribution_deal 8% (0.11/yr), bad_review 8% (0.10/yr) |
| probe-money | 2.71 | 0.44 | 2.27 | 2.21 | 11% / 19% | 0.09 | 0.16 | star_poached 7% (0.16/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), supplier_shortage 5% (0.11/yr) |
| probe-poach | 5.22 | 2.36 | 2.85 | 2.38 | 13% / 17% | 0.09 | 0.35 | star_poached 12% (0.35/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.88 | 2.11 | 2.76 | 2.52 | 10% / 22% | 0.06 | 0.22 | star_poached 8% (0.22/yr), critical_bug 6% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.10/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 64% | 13 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,582 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 117 (1980) · 92% | 260 (1982) · 65% | 730 (1991) · 4% | 1252 (2001) · 2% | — | — | 153 | $5,471,367 | $29,364,119 | -$81,109 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1839 (2013) · 100% | 2608 (2027) · 77% | 400 | $217,431,566,314 | $3,303,124,877,716 | $2,028,354,785,549 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1808 (2012) · 100% | 2608 (2027) · 80% | 400 | $700,720,432,314 | $9,658,706,690,216 | $5,886,168,727,349 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 243 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 93% | 1252 (2001) · 93% | 1906 (2014) · 93% | 2596 (2027) · 93% | 400 | $1,913,811,096,570 | $38,947,426,774,239 | $25,984,259,912,731 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 219 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 94% | 1252 (2001) · 92% | 1803 (2012) · 87% | 2332 (2022) · 87% | 400 | $1,488,178,800,500 | $21,461,425,965,411 | $16,163,047,480,128 |
| probe-garage | — | 4 (1978) · 100% | 646 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1335 (2003) · 100% | 1988 (2016) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,419,928,402 | $1,093,274,833 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 251 (1982) · 25% | 260 (1982) · 67% | 730 (1991) · 3% | — | — | — | 4 | $204,205 | $1,399,695 | -$3,353 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $7,694 | $265,084 | -$603 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 51% | 1252 (2001) · 1% | — | — | 39 | $3,949,942 | $30,273,129 | -$80,880 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 77% | 260 (1982) · 70% | 730 (1991) · 13% | 1252 (2001) · 13% | 1773 (2011) · 13% | 2608 (2027) · 13% | 45 | $3,662,437 | $21,140,786 | -$110,733 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4632 | 0 | — |
| naive | 75070 | 0 | — |
| hardware | 7065614 | 0 | — |
| platform | 6239253 | 0 | — |
| saas | 7545585 | 0 | — |
| moonshot | 4992548 | 0 | — |
| probe-garage | 78168 | 0 | — |
| probe-notree | 19535 | 0 | — |
| probe-spam | 21629 | 0 | — |
| probe-money | 105858 | 0 | — |
| probe-poach | 433054 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3662074 ticks in 1021.9 s on 4 worker(s) → 464.5 ms of wall time per game, 3584 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 23.9 | 17.0 | 71.4 | 1100.1 |
| naive | 357.2 | 283.4 | 851.7 | 1004.1 |
| hardware | 4682.1 | 4870.9 | 6141.4 | 1441.9 |
| platform | 4563.2 | 4810.4 | 5986.3 | 1452.8 |
| saas | 4441.4 | 4677.9 | 5668.5 | 1360.4 |
| moonshot | 3415.5 | 3710.8 | 4983.5 | 1157.2 |
| probe-garage | 1672.8 | 1612.4 | 2289.7 | 478.6 |
| probe-notree | 122.0 | 104.1 | 204.7 | 430.9 |
| probe-spam | 71.7 | 63.9 | 142.3 | 416.2 |
| probe-money | 426.1 | 392.9 | 806.4 | 587.0 |
| probe-poach | 588.0 | 121.6 | 4022.0 | 901.9 |

