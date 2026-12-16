# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1 --bots all`
Commit: 323e9cf · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `86c7dfbfea2ea2ce` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 57%, saas 67%, moonshot 69%, hardware 70% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: hardware 70%; lead over #4 strategy: 12.0 pp | **FAIL** | over 60%: hardware, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 24.5% vs parent hardware 69.5% (45.0 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2991 (n=575 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 108, sold 92 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 445 (1986) | — | — | bankruptcy 152, timeout 41, fired 7 |
| hardware | strategy | 200 | 69.5% (62.8%–75.5%) | 139 / 61 | 2882 (2033) | 2625 (2028) | legacy 135, dominance 4 | timeout 61 |
| platform | strategy | 200 | 57.5% (50.6%–64.1%) | 115 / 85 | 3235 (2040) | 2820 (2032) | legacy 115 | timeout 85 |
| saas | strategy | 200 | 67.0% (60.2%–73.1%) | 134 / 66 | 3366 (2042) | 3326 (2041) | marketCap 134 | timeout 58, bankruptcy 8 |
| moonshot | strategy | 200 | 69.0% (62.3%–75.0%) | 138 / 62 | 3181 (2038) | 3125 (2037) | moonshot 58, dominance 55, legacy 25 | timeout 61, bankruptcy 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 291 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 180 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1235 (2001) | — | — | bankruptcy 184, fired 16 |
| probe-poach | probe | 200 | 24.5% (19.1%–30.9%) | 49 / 151 | 317 (1984) | 2502 (2025) | legacy 49 | bankruptcy 132, timeout 19 |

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
| dominance | 59 | 3009 (2035) | moonshot 55, hardware 4 |
| legacy | 324 | 2751 (2030) | hardware 135, platform 115, probe-poach 49, moonshot 25 |
| marketCap | 134 | 3326 (2041) | saas 134 |
| moonshot | 58 | 3167 (2038) | moonshot 58 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1.25, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 43 | $8,633,945,769,209 | $6,890,524,566,231 | $9,884,110,466,700 | 0 (0.0%) |
| hardware | 131 | $10,687,718,224,916 | $7,835,325,319,861 | $13,616,015,826,069 | 0 (0.0%) |
| platform | 169 | $14,317,388,547,693 | $12,249,384,759,556 | $16,393,881,540,850 | 0 (0.0%) |
| saas | 192 | $54,944,350,200,518 | $52,765,360,542,649 | $55,626,379,021,320 | 134 (67.0%) |
| moonshot | 199 | $29,856,182,824,222 | $24,246,256,573,051 | $37,294,307,843,170 | 0 (0.0%) |
| probe-money | 6 | $471,012,962,134 | $342,389,530,358 | $882,505,819,674 | 0 (0.0%) |
| probe-poach | 38 | $7,643,292,630,696 | $6,633,163,080,344 | $9,218,609,049,554 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.579 (n 44; 0.427–0.677) | 0.000 | 0 (0%) | 0.369 (n 43; 0.329–0.447) | 4.061 | 43 (22%) | 0.195 (n 43; 0.156–0.239) | 3.287 | 0 (0%) |
| hardware | 0.263 (n 200; 0.205–0.313) | 0.299 | 0 (0%) | 0.626 (n 200; 0.525–0.755) | 6.080 | 197 (99%) | 0.775 (n 200; 0.651–1.012) | 6.169 | 81 (41%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.518 (n 200; 0.457–0.687) | 2.257 | 66 (33%) | 0.701 (n 200; 0.574–0.849) | 1.864 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 192; 0.000–0.000) | 0.000 | 0 (0%) | 1.177 (n 192; 0.970–1.372) | 3.812 | 170 (85%) | 1.693 (n 192; 1.439–1.943) | 12.7 | 187 (94%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.529 (n 199; 0.225–0.707) | 0.976 | 30 (15%) | 0.723 (n 199; 0.476–1.199) | 4.078 | 45 (23%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 184; 0.000–0.013) | 0.000 | 0 (0%) | 0.177 (n 48; 0.120–0.244) | 0.658 | 4 (2%) | 0.069 (n 17; 0.052–0.157) | 0.210 | 0 (0%) |
| probe-poach | 0.380 (n 68; 0.309–0.475) | 0.000 | 0 (0%) | 0.334 (n 68; 0.292–0.393) | 6.185 | 68 (34%) | 0.393 (n 68; 0.321–0.503) | 3.117 | 3 (2%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 44; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 43; 1.000–1.000) | 1.000 | 44 (22%) | 0.000 (n 43; 0.000–0.000) | 1.000 | 1 (1%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 13 (7%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 178 (89%) | 0.000 (n 200; 0.000–0.000) | 3.000 | 182 (91%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 23 (12%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 1 (1%) |
| saas | 0.000 (n 192; 0.000–0.000) | 0.000 | 4 (2%) | 1.000 (n 192; 1.000–1.000) | 2.000 | 192 (96%) | 0.000 (n 192; 0.000–0.000) | 4.000 | 189 (95%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 6 (3%) | 1.000 (n 199; 0.000–1.000) | 1.000 | 110 (55%) | 0.000 (n 199; 0.000–0.000) | 1.000 | 59 (30%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 184; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 48; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 17; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 68; 0.000–0.000) | 0.000 | 36 (18%) | 1.000 (n 68; 1.000–1.000) | 4.000 | 68 (34%) | 0.000 (n 68; 0.000–0.000) | 3.000 | 59 (30%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 44; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 43; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 43; 0.000–0.000) | 0.000 | 19 (10%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 13 (7%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.980 (n 200; 0.000–1.258) | 1.210 | 170 (85%) |
| **platform** (calibrates) | 0.556 (n 200; 0.451–0.711) | 0.678 | 180 (90%) | 0.087 (n 200; 0.053–0.183) | 0.563 | 14 (7%) | 0.149 (n 200; 0.073–0.269) | 0.203 | 59 (30%) |
| saas | 0.000 (n 192; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 192; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 192; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 184; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 48; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 17; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 68; 0.000–0.336) | 0.000 | 21 (11%) | 0.000 (n 68; 0.000–0.000) | 0.000 | 0 (0%) | 0.567 (n 68; 0.000–1.195) | 1.262 | 52 (26%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 8.370 (n 44; 7.866–8.786) | 10.6 | 157 (79%) | 6.224 (n 43; 5.823–6.470) | 8.202 | 44 (22%) | 5.253 (n 43; 4.957–5.396) | 8.157 | 43 (22%) |
| hardware | 7.431 (n 200; 6.783–8.047) | 7.326 | 199 (100%) | 5.465 (n 200; 5.155–5.785) | 7.145 | 199 (100%) | 5.032 (n 200; 4.653–5.736) | 6.304 | 32 (16%) |
| platform | 6.677 (n 200; 5.989–7.333) | 7.145 | 200 (100%) | 4.770 (n 200; 4.432–5.267) | 7.374 | 200 (100%) | 5.283 (n 200; 4.917–5.551) | 7.316 | 147 (74%) |
| saas | 5.752 (n 192; 5.063–6.463) | 5.815 | 168 (84%) | 4.428 (n 192; 4.139–4.748) | 6.749 | 181 (91%) | 4.835 (n 192; 4.342–5.302) | 7.450 | 144 (72%) |
| **moonshot** (calibrates) | 3.808 (n 199; 3.277–5.074) | 5.314 | 138 (69%) | 7.062 (n 199; 6.695–7.394) | 7.441 | 198 (99%) | 6.827 (n 199; 6.589–7.213) | 10.2 | 199 (100%) |
| probe-garage | 0.212 (n 200; 0.186–0.213) | 0.347 | 0 (0%) | 0.094 (n 200; 0.082–0.094) | 0.174 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.267 (n 20; 0.220–0.324) | 0.420 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.337 (n 184; 3.597–5.107) | 4.772 | 98 (49%) | 4.614 (n 48; 4.272–4.843) | 5.154 | 44 (22%) | 4.817 (n 17; 4.424–4.961) | 5.025 | 0 (0%) |
| probe-poach | 22.7 (n 68; 21.5–24.0) | 19.1 | 155 (78%) | 12.0 (n 68; 11.5–12.5) | 18.3 | 68 (34%) | 9.132 (n 68; 7.386–10.2) | 13.5 | 68 (34%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.177 | 1.693 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.556 | 0.087 | 0.149 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.808 | 7.062 | 6.827 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 71.0% (integrated 65.3%; minThirdParty × legacyThirdPartyMult 0.96).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 135 | 7 | 123 (91%) | 4 | 108 (80%) | 32% | 111 (82%) |
| moonshot | 25 | 2 | 16 (64%) | 2 | 16 (64%) | 58% | 15 (60%) |
| platform | 115 | 6 | 115 (100%) | 1 | 54 (47%) | 75% | 97 (84%) |
| probe-poach | 49 | 6 | 46 (94%) | 4 | 38 (78%) | 31% | 39 (80%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 62 | 65.3% | legacy 59, dominance 3 | 2604 (2027) |
| hardware | Platform Ecosystem × Open Platform | 50 | 34 | 68.0% | legacy 33, dominance 1 | 2626 (2028) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 27 | 61.4% | legacy 26, dominance 1 | 2600 (2027) |
| hardware | Platform Ecosystem × none | 1 | 1 | 100.0% | dominance 1 | 1950 (2015) |
| hardware | Vertical Integration | 105 | 77 | 73.3% | legacy 76, dominance 1 | 2628 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 31 | 63.3% | legacy 31 | 2879 (2033) |
| hardware | Vertical Integration × Walled Garden | 55 | 45 | 81.8% | legacy 45 | 2589 (2027) |
| hardware | Vertical Integration × none | 1 | 1 | 100.0% | dominance 1 | 1990 (2016) |
| platform | Platform Ecosystem | 200 | 115 | 57.5% | legacy 115 | 2820 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 101 | 57.1% | legacy 101 | 2820 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 14 | 60.9% | legacy 14 | 2834 (2032) |
| saas | Platform Ecosystem | 148 | 101 | 68.2% | marketCap 101 | 3312 (2041) |
| saas | Platform Ecosystem × Open Platform | 18 | 15 | 83.3% | marketCap 15 | 3287 (2040) |
| saas | Platform Ecosystem × Walled Garden | 56 | 35 | 62.5% | marketCap 35 | 3312 (2041) |
| saas | Platform Ecosystem × none | 74 | 51 | 68.9% | marketCap 51 | 3326 (2041) |
| saas | Vertical Integration | 44 | 33 | 75.0% | marketCap 33 | 3352 (2042) |
| saas | Vertical Integration × Open Platform | 11 | 7 | 63.6% | marketCap 7 | 3313 (2041) |
| saas | Vertical Integration × Walled Garden | 15 | 11 | 73.3% | marketCap 11 | 3339 (2041) |
| saas | Vertical Integration × none | 18 | 15 | 83.3% | marketCap 15 | 3367 (2042) |
| saas | none | 8 | 0 | 0.0% | — | — |
| saas | none × none | 8 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 113 | 75 | 66.4% | moonshot 35, dominance 32, legacy 8 | 3156 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 34 | 69.4% | moonshot 18, dominance 13, legacy 3 | 3164 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 31 | 20 | 64.5% | dominance 14, moonshot 5, legacy 1 | 3111 (2037) |
| moonshot | Platform Ecosystem × none | 33 | 21 | 63.6% | moonshot 12, dominance 5, legacy 4 | 3156 (2038) |
| moonshot | Vertical Integration | 86 | 63 | 73.3% | dominance 23, moonshot 23, legacy 17 | 3071 (2036) |
| moonshot | Vertical Integration × Open Platform | 42 | 30 | 71.4% | legacy 11, moonshot 10, dominance 9 | 2980 (2035) |
| moonshot | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | dominance 8, moonshot 3 | 3049 (2036) |
| moonshot | Vertical Integration × none | 27 | 22 | 81.5% | moonshot 10, dominance 6, legacy 6 | 3164 (2038) |
| moonshot | none | 1 | 0 | 0.0% | — | — |
| moonshot | none × none | 1 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 108 (54%) | — | 92 (46%) | — | 108 (54.0%, 33 (1978)) | 0 (0%) |
| naive | 152 (76%) | 7 (4%) | — | 41 (21%) | 152 (76.0%, 389 (1985)) | 0 (0%) |
| hardware | — | — | — | 61 (100%) | — | — |
| platform | — | — | — | 85 (100%) | — | — |
| saas | 8 (12%) | — | — | 58 (88%) | 8 (4.0%, 470 (1987)) | 0 (0%) |
| moonshot | 1 (2%) | — | — | 61 (98%) | 1 (0.5%, 523 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 180 (90.0%, 287 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 180 (1981)) | 0 (0%) |
| probe-money | 184 (92%) | 16 (8%) | — | — | 20 (10.0%, 623 (1989)) | 0 (0%) |
| probe-poach | 132 (87%) | — | — | 19 (13%) | 132 (66.0%, 293 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 70% (71%) | 19% (17%) | 36% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (1%) | — (0%) | 100% (100%) | 30% (30%) | 81% (83%) | 64% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (91%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 55% (55%) | 82% (83%) | 2% (7%) | 35% (42%) | — (52%) | — (0%) | — (9%) | — (44%) | 41% (47%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (88%) | 45% (45%) | 18% (17%) | 98% (94%) | 65% (58%) | — (49%) | — (0%) | — (11%) | — (56%) | 59% (48%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 9% (10%) | 17% (14%) | 54% (53%) | 80% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 2% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (86%) | 70% (70%) | 23% (21%) | 43% (36%) | 20% (18%) | — (71%) | — (0%) | — (3%) | — (74%) | 78% (67%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 22% (21%) | 60% (65%) | 4% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 20% (22%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (10%) | 55% (53%) | 0% (0%) | 25% (22%) | 46% (43%) | — (53%) | — (0%) | — (0%) | — (55%) | 51% (44%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (29%) | 45% (48%) | 100% (100%) | 75% (74%) | 54% (56%) | — (46%) | — (0%) | — (0%) | — (44%) | 49% (30%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (76%) | 41% (42%) | 68% (66%) | 9% (10%) | 37% (38%) | — (22%) | — (0%) | — (0%) | — (36%) | 33% (33%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 59% (58%) | 32% (34%) | 91% (87%) | 63% (62%) | — (30%) | — (0%) | — (0%) | — (59%) | 67% (44%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 76% (76%) | 100% (100%) | 13% (20%) | 38% (38%) | — (46%) | — (0%) | — (0%) | — (73%) | 67% (51%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (76%) | 24% (25%) | 0% (0%) | 87% (77%) | 62% (63%) | — (17%) | — (0%) | — (0%) | — (24%) | 33% (25%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 56% (55%) | 0% (0%) | 66% (58%) | 46% (46%) | — (43%) | — (0%) | — (0%) | — (49%) | 59% (34%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 44% (45%) | 19% (17%) | 16% (16%) | 0% (0%) | — (36%) | — (0%) | — (0%) | — (52%) | 41% (38%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (77%) | 0% (0%) | 81% (83%) | 19% (24%) | 54% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 15% (13%) | 13% (9%) | 81% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (77%) | 100% (100%) | 85% (88%) | 87% (89%) | 19% (19%) | — (0%) | — (0%) | — (0%) | — (89%) | 100% (79%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 50% (51%) | 0% (0%) | 65% (68%) | 26% (27%) | — (0%) | — (0%) | — (0%) | — (46%) | 45% (41%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (79%) | 50% (50%) | 100% (100%) | 35% (31%) | 74% (73%) | — (0%) | — (0%) | — (0%) | — (48%) | 55% (35%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (22%) | 0% (0%) | 100% (100%) | 0% (0%) | 63% (61%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 71% (71%) | 0% (0%) | 100% (96%) | 37% (39%) | — (0%) | — (0%) | — (0%) | — (5%) | 67% (24%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (21%) | 58% (52%) | 0% (0%) | 18% (20%) | 86% (87%) | — (5%) | — (0%) | — (0%) | — (19%) | 53% (18%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (1%) | 42% (48%) | 57% (57%) | 31% (34%) | 14% (13%) | — (6%) | — (0%) | — (0%) | — (13%) | 47% (16%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (22%) | 46% (48%) | 10% (10%) | 11% (10%) | 88% (90%) | — (0%) | — (0%) | — (0%) | — (4%) | 59% (20%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 51% (51%) | 90% (91%) | 89% (87%) | 12% (10%) | — (0%) | — (0%) | — (0%) | — (3%) | 41% (14%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 52% (50%) | 12% (12%) | 34% (36%) | 22% (24%) | — (0%) | — (0%) | — (0%) | — (5%) | 29% (16%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (22%) | 47% (50%) | 88% (89%) | 16% (14%) | 46% (46%) | — (0%) | — (0%) | — (0%) | — (4%) | 71% (19%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 11% (11%) | 81% (77%) | 49% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (22%) | 0% (0%) | 82% (86%) | 19% (20%) | 51% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 59% (55%) | 83% (84%) | 12% (12%) | 41% (40%) | — (13%) | — (0%) | — (0%) | — (51%) | 51% (20%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (40%) | 41% (46%) | 17% (17%) | 88% (85%) | 59% (60%) | — (1%) | — (0%) | — (0%) | — (45%) | 49% (19%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 71% (69%) | 33% (42%) | 19% (16%) | 52% (54%) | — (2%) | — (0%) | — (0%) | — (10%) | 65% (25%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (22%) | 29% (32%) | 67% (58%) | 81% (81%) | 48% (46%) | — (1%) | — (0%) | — (0%) | — (3%) | 35% (10%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (22%) | 79% (81%) | 10% (10%) | 51% (46%) | 43% (41%) | — (7%) | — (0%) | — (0%) | — (63%) | 80% (28%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 21% (20%) | 90% (90%) | 49% (51%) | 57% (59%) | — (4%) | — (0%) | — (0%) | — (14%) | 20% (6%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 53% (53%) | 56% (53%) | 0% (0%) | 38% (39%) | — (0%) | — (0%) | — (0%) | — (5%) | 53% (19%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (22%) | 47% (47%) | 0% (0%) | 63% (57%) | 62% (61%) | — (0%) | — (0%) | — (0%) | — (4%) | 47% (16%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (18%) | 1% (3%) | 15% (20%) | 82% (82%) | 54% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 10% (7%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (2%) | 56% (63%) | 17% (14%) | 44% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 24% (11%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 13% (29%) | 66% (68%) | 21% (19%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 15% (30%) | 30% (25%) | 56% (55%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 70% | 0.99 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 82% | 0.98 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 98% | 1.05 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 80% | 0.97 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 60% | 0.93 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 55% | 1.06 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 68% | 1.03 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 91% | 1.05 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 77% | 87% | 1.12 |
| Premium (`ds_premium`) | saas (0.60) | 58% | 66% | 1.13 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 44% | 0.98 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 81% | 0.97 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 81% | 1.00 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 68% | 65% | 0.96 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 96% | 100% | 1.04 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 86% | 0.99 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 57% | 1.01 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 90% | 88% | 0.99 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 90% | 1.00 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 52% | 1.05 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 88% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 81% | 1.05 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 86% | 82% | 0.96 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 83% | 0.99 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 85% | 88% | 1.04 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 71% | 1.04 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 81% | 81% | 1.01 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 79% | 0.98 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 90% | 1.00 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 53% | 0.99 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 57% | 63% | 1.09 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 82% | 82% | 1.01 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 63% | 56% | 0.88 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 68% | 66% | 0.98 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 55% | 56% | 1.02 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/139 | 0/115 | 0/134 | 0/138 | — | — | — | — | 0/49 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/139 | 0/115 | 0/134 | 0/138 | — | — | — | — | 0/49 |
| Research everything | purchasedCount > 121 | naive | — | — | 138/139 **WARN** | 112/115 **WARN** | 134/134 **WARN** | 138/138 **WARN** | — | — | — | — | 49/49 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/139 | 0/115 | 0/134 | 0/138 | — | — | — | — | 0/49 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/139 | 0/115 | 0/134 | 0/138 | — | — | — | — | 3/49 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/139 | 0/115 | 0/134 | 0/138 | — | — | — | — | 0/49 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 49 | 24.5% | hardware (69.5%; 45.0 pp above) | OK |

- WARN hardware: 99% of wins flagged "Research everything"
- WARN platform: 97% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 69.5% | — | OK | no Hard run saved |
| moonshot | 69.0% | — | OK | no Hard run saved |
| platform | 57.5% | — | OK | no Hard run saved |
| saas | 67.0% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 61 | 67.8% |
| hardware | archetype | hardware_premium | 110 | 78 | 70.9% |
| hardware | path | dominance | 65 | 65 | 100.0% |
| hardware | path | marketCap | 135 | 74 | 54.8% |
| hardware | pivoted | no | 65 | 65 | 100.0% |
| hardware | pivoted | yes | 135 | 74 | 54.8% |
| platform | archetype | platform_ads | 200 | 115 | 57.5% |
| platform | path | legacy | 50 | 50 | 100.0% |
| platform | path | marketCap | 150 | 65 | 43.3% |
| platform | pivoted | no | 50 | 50 | 100.0% |
| platform | pivoted | yes | 150 | 65 | 43.3% |
| saas | archetype | enterprise_saas | 200 | 134 | 67.0% |
| saas | path | legacy | 192 | 134 | 69.8% |
| saas | path | marketCap | 8 | 0 | 0.0% |
| saas | pivoted | no | 8 | 0 | 0.0% |
| saas | pivoted | yes | 192 | 134 | 69.8% |
| moonshot | archetype | ai_agi | 89 | 70 | 78.7% |
| moonshot | archetype | ai_scale_fusion | 62 | 39 | 62.9% |
| moonshot | archetype | quantum_hardware | 49 | 29 | 59.2% |
| moonshot | path | marketCap | 199 | 138 | 69.3% |
| moonshot | path | moonshot | 1 | 0 | 0.0% |
| moonshot | pivoted | no | 1 | 0 | 0.0% |
| moonshot | pivoted | yes | 199 | 138 | 69.3% |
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
| probe-money | path | dominance | 194 | 0 | 0.0% |
| probe-money | path | marketCap | 6 | 0 | 0.0% |
| probe-money | pivoted | no | 194 | 0 | 0.0% |
| probe-money | pivoted | yes | 6 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 20 | 19.8% |
| probe-poach | archetype | hardware_premium | 99 | 29 | 29.3% |
| probe-poach | path | dominance | 163 | 31 | 19.0% |
| probe-poach | path | marketCap | 37 | 18 | 48.6% |
| probe-poach | pivoted | no | 163 | 31 | 19.0% |
| probe-poach | pivoted | yes | 37 | 18 | 48.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.48 | 0.00 | 0.48 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 45% (0.22/yr), recession_hits 23% (0.11/yr), rival_acquisition_offer 9% (0.04/yr), bank_manager_visit 7% (0.03/yr), burnout_wave 7% (0.03/yr) |
| naive | 5.26 | 2.45 | 2.81 | 2.27 | 9% / 20% | 0.07 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.15/yr), offsite_request 5% (0.14/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.10/yr) |
| hardware | 5.62 | 2.94 | 2.68 | 2.68 | 9% / 13% | 0.06 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.83 | 2.79 | 3.04 | 3.05 | 7% / 12% | 0.02 | 0.20 | star_poached 7% (0.20/yr), outage_minor 5% (0.17/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| saas | 5.66 | 2.82 | 2.84 | 2.82 | 7% / 12% | 0.00 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 5% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.51 | 2.52 | 2.99 | 3.00 | 8% / 13% | 0.01 | 0.19 | outage_minor 7% (0.20/yr), star_poached 6% (0.19/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| probe-garage | 1.39 | 0.00 | 1.39 | 1.38 | 14% / 22% | 0.09 | 0.00 | viral_hit 13% (0.18/yr), critical_bug 13% (0.18/yr), distribution_deal 8% (0.12/yr), bad_review 8% (0.10/yr), patent_suit 6% (0.09/yr) |
| probe-notree | 1.66 | 0.00 | 1.66 | 1.69 | 14% / 24% | 0.00 | 0.01 | viral_hit 10% (0.16/yr), critical_bug 9% (0.15/yr), era2_dawn 7% (0.12/yr), supplier_shortage 7% (0.12/yr), distribution_deal 7% (0.11/yr) |
| probe-spam | 1.31 | 0.00 | 1.31 | 1.31 | — | 0.00 | 0.01 | critical_bug 14% (0.18/yr), viral_hit 10% (0.14/yr), supplier_shortage 10% (0.13/yr), distribution_deal 9% (0.12/yr), bad_review 8% (0.11/yr) |
| probe-money | 3.45 | 1.12 | 2.33 | 2.32 | 10% / 22% | 0.07 | 0.17 | star_poached 7% (0.17/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 5.56 | 2.84 | 2.72 | 2.58 | 12% / 22% | 0.06 | 0.33 | star_poached 12% (0.33/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| all bots | 4.62 | 2.08 | 2.54 | 2.48 | 9% / 24% | 0.04 | 0.16 | star_poached 6% (0.16/yr), viral_hit 6% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 68% | 13 (1978) · 48% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,653 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 107 (1980) · 100% | 260 (1982) · 79% | 730 (1991) · 22% | 1252 (2001) · 22% | 1942 (2015) · 22% | 2608 (2027) · 22% | 207 | $7,846,980 | $41,199,465 | -$87,387 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 121 (1980) · 100% | 260 (1982) · 100% | 858 (1994) · 100% | 1447 (2005) · 100% | 1982 (2015) · 100% | 2608 (2027) · 67% | 400 | $597,533,936,059 | $9,199,659,313,142 | $4,420,731,203,078 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 847 (1994) · 100% | 1252 (2001) · 100% | 1800 (2012) · 100% | 2608 (2027) · 85% | 400 | $1,029,984,703,345 | $15,002,749,281,170 | $7,424,073,652,362 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 189 (1981) · 100% | 260 (1982) · 100% | 849 (1994) · 96% | 1387 (2004) · 96% | 2080 (2017) · 96% | 2608 (2027) · 96% | 400 | $3,100,683,148,793 | $58,479,642,589,263 | $32,772,805,152,437 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 168 (1981) · 100% | 260 (1982) · 100% | 871 (1994) · 100% | 1361 (2004) · 100% | 1970 (2015) · 100% | 2586 (2027) · 100% | 400 | $2,380,897,334,586 | $31,581,325,576,181 | $19,917,506,204,680 |
| probe-garage | — | 4 (1978) · 100% | 541 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,280,317,655 | $950,892,180 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 238 (1982) · 47% | 260 (1982) · 92% | 1043 (1997) · 10% | — | — | — | 5 | $242,240 | $1,661,164 | -$2,802 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 14% | — | — | — | — | 2 | $8,841 | $270,417 | -$641 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 145 (1980) · 100% | 260 (1982) · 100% | 1008 (1997) · 92% | 1565 (2007) · 24% | 2087 (2018) · 9% | 2608 (2027) · 3% | 111 | $155,994,961 | $4,944,934,216 | -$3,251,115 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 84% | 260 (1982) · 81% | 730 (1991) · 34% | 1252 (2001) · 34% | 1773 (2011) · 34% | 2608 (2027) · 19% | 59 | $5,346,053 | $32,014,694 | -$8,618 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5002 | 0 | — |
| naive | 292865 | 0 | — |
| hardware | 5743886 | 0 | — |
| platform | 5514264 | 0 | — |
| saas | 6613480 | 0 | — |
| moonshot | 4678430 | 0 | — |
| probe-garage | 80679 | 0 | — |
| probe-notree | 26774 | 0 | — |
| probe-spam | 24103 | 0 | — |
| probe-money | 412521 | 0 | — |
| probe-poach | 956521 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4029561 ticks in 963.6 s on 4 worker(s) → 438.0 ms of wall time per game, 4182 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 25.8 | 20.8 | 62.4 | 1085.9 |
| naive | 1146.3 | 327.2 | 4105.2 | 1105.1 |
| hardware | 3727.4 | 3647.8 | 4981.2 | 1261.7 |
| platform | 3915.8 | 4134.1 | 4817.4 | 1255.3 |
| saas | 3749.3 | 3873.1 | 4294.9 | 1150.4 |
| moonshot | 3143.3 | 3117.3 | 4011.1 | 981.0 |
| probe-garage | 1427.2 | 1413.7 | 1566.1 | 408.4 |
| probe-notree | 130.1 | 95.7 | 390.5 | 336.4 |
| probe-spam | 73.1 | 63.8 | 143.3 | 367.6 |
| probe-money | 715.0 | 611.8 | 1523.2 | 541.7 |
| probe-poach | 1165.9 | 148.4 | 4016.0 | 1014.5 |

