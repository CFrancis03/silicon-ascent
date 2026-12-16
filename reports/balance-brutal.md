# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1 --bots all`
Commit: 2734fdf · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `f798d6f92f640ffc` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 14%, moonshot 28%, hardware 32%, platform 38% | **FAIL (marginal)** | 3 in band; tightest group: 3 bot(s), spread 10.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: platform 38%; lead over #4 strategy: 24.0 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 13.5% vs parent hardware 31.5% (18.0 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3012 (n=249 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | bankruptcy 110, sold 90 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 428 (1986) | — | — | bankruptcy 133, fired 61, timeout 6 |
| hardware | strategy | 200 | 31.5% (25.5%–38.2%) | 63 / 137 | 3495 (2044) | 2701 (2029) | legacy 63 | timeout 136, fired 1 |
| platform | strategy | 200 | 38.0% (31.6%–44.9%) | 76 / 124 | 3495 (2044) | 2992 (2035) | legacy 76 | timeout 124 |
| saas | strategy | 200 | 14.0% (9.9%–19.5%) | 28 / 172 | 3495 (2044) | 3424 (2043) | marketCap 28 | timeout 166, bankruptcy 6 |
| moonshot | strategy | 200 | 27.5% (21.8%–34.1%) | 55 / 145 | 3495 (2044) | 3174 (2038) | moonshot 27, dominance 15, marketCap 7, legacy 6 | timeout 143, bankruptcy 2 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 295 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 173 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1257 (2002) | — | — | bankruptcy 158, fired 42 |
| probe-poach | probe | 200 | 13.5% (9.4%–18.9%) | 27 / 173 | 324 (1984) | 2545 (2026) | legacy 27 | bankruptcy 121, timeout 50, fired 2 |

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
| dominance | 15 | 2980 (2035) | moonshot 15 |
| legacy | 172 | 2882 (2033) | platform 76, hardware 63, probe-poach 27, moonshot 6 |
| marketCap | 35 | 3430 (2043) | saas 28, moonshot 7 |
| moonshot | 27 | 3178 (2038) | moonshot 27 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 0.75, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 11 | $3,543,060,570,494 | $2,848,351,140,321 | $4,509,647,123,304 | 0 (0.0%) |
| hardware | 184 | $4,310,380,023,935 | $3,392,223,182,493 | $5,657,138,585,634 | 0 (0.0%) |
| platform | 185 | $10,195,501,999,724 | $8,641,066,153,957 | $11,608,782,955,554 | 0 (0.0%) |
| saas | 194 | $24,650,054,197,714 | $20,742,002,744,042 | $29,928,038,784,286 | 28 (14.0%) |
| moonshot | 198 | $20,468,266,969,684 | $15,915,692,535,507 | $24,555,505,511,554 | 7 (3.5%) |
| probe-poach | 58 | $5,369,737,387,699 | $4,664,909,345,162 | $6,174,308,173,683 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.554 (n 43; 0.413–0.683) | 0.000 | 0 (0%) | 0.287 (n 14; 0.256–0.379) | 3.057 | 27 (14%) | 0.218 (n 11; 0.197–0.244) | 2.117 | 0 (0%) |
| hardware | 0.319 (n 200; 0.253–0.377) | 0.393 | 0 (0%) | 0.726 (n 200; 0.578–0.866) | 5.818 | 193 (97%) | 0.633 (n 200; 0.495–0.753) | 4.836 | 25 (13%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.840 (n 200; 0.543–1.076) | 1.633 | 17 (9%) | 0.540 (n 200; 0.464–0.636) | 2.317 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 1.448 (n 194; 1.271–1.719) | 4.404 | 183 (92%) | 1.880 (n 194; 1.573–2.190) | 11.7 | 184 (92%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.479 (n 198; 0.271–0.804) | 1.107 | 54 (27%) | 0.587 (n 198; 0.421–1.166) | 1.848 | 5 (3%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 22; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 177; 0.000–0.011) | 0.000 | 0 (0%) | 0.052 (n 63; 0.026–0.153) | 0.501 | 3 (2%) | 0.050 (n 4; 0.044–0.087) | 0.027 | 0 (0%) |
| probe-poach | 0.492 (n 79; 0.397–0.591) | 0.000 | 0 (0%) | 0.442 (n 79; 0.374–0.559) | 6.858 | 79 (40%) | 0.393 (n 79; 0.328–0.446) | 2.798 | 1 (1%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 43; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 14; 1.000–1.000) | 1.000 | 27 (14%) | 0.000 (n 11; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 20 (10%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 78 (39%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 61 (31%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 13 (7%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 0 (0%) |
| saas | 0.000 (n 194; 0.000–0.000) | 0.000 | 9 (5%) | 1.000 (n 194; 1.000–1.000) | 2.000 | 192 (96%) | 0.000 (n 194; 0.000–0.000) | 4.000 | 186 (93%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 9 (5%) | 1.000 (n 198; 0.000–1.000) | 1.000 | 109 (55%) | 0.000 (n 198; 0.000–0.000) | 1.000 | 7 (4%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 22; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 63; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 4; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 79; 0.000–0.000) | 0.000 | 39 (20%) | 1.000 (n 79; 0.000–1.000) | 4.000 | 79 (40%) | 0.000 (n 79; 0.000–0.000) | 2.000 | 58 (29%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 43; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 14; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 11; 0.000–0.000) | 0.000 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 19 (10%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.238 (n 200; 0.027–1.315) | 1.279 | 157 (79%) |
| **platform** (calibrates) | 0.629 (n 200; 0.481–0.791) | 0.735 | 190 (95%) | 0.165 (n 200; 0.111–0.257) | 0.758 | 66 (33%) | 0.189 (n 200; 0.121–0.263) | 0.235 | 81 (41%) |
| saas | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 22; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 63; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 4; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 79; 0.000–0.251) | 0.000 | 24 (12%) | 0.000 (n 79; 0.000–0.000) | 0.000 | 1 (1%) | 0.005 (n 79; 0.000–1.198) | 0.000 | 37 (19%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.858 (n 43; 7.615–8.468) | 10.5 | 158 (79%) | 4.866 (n 14; 4.680–4.949) | 7.753 | 43 (22%) | 4.377 (n 11; 4.246–4.429) | 6.851 | 6 (3%) |
| hardware | 7.786 (n 200; 6.907–8.580) | 7.770 | 200 (100%) | 6.702 (n 200; 6.158–7.081) | 7.666 | 200 (100%) | 4.449 (n 200; 3.929–5.666) | 7.075 | 118 (59%) |
| platform | 6.713 (n 200; 6.039–7.390) | 7.095 | 195 (98%) | 6.263 (n 200; 5.854–6.639) | 8.717 | 200 (100%) | 4.823 (n 200; 4.572–5.414) | 8.741 | 200 (100%) |
| saas | 5.534 (n 194; 4.928–6.271) | 5.715 | 163 (82%) | 5.531 (n 194; 5.223–5.763) | 7.454 | 188 (94%) | 5.856 (n 194; 5.498–6.130) | 8.723 | 189 (95%) |
| **moonshot** (calibrates) | 3.964 (n 198; 3.481–4.934) | 5.179 | 132 (66%) | 8.065 (n 198; 7.652–8.509) | 8.359 | 198 (99%) | 8.224 (n 198; 7.930–8.523) | 12.0 | 198 (99%) |
| probe-garage | 0.212 (n 200; 0.186–0.213) | 0.347 | 0 (0%) | 0.094 (n 200; 0.082–0.094) | 0.174 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.228 (n 22; 0.120–0.285) | 0.352 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.142 (n 177; 3.547–5.079) | 4.773 | 97 (49%) | 5.468 (n 63; 5.151–5.899) | 5.776 | 91 (46%) | 4.003 (n 4; 3.358–4.747) | 4.401 | 0 (0%) |
| probe-poach | 23.2 (n 79; 22.1–24.3) | 20.0 | 165 (83%) | 12.0 (n 79; 11.4–12.5) | 20.3 | 79 (40%) | 8.511 (n 79; 7.384–9.596) | 13.7 | 79 (40%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.448 | 1.880 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.629 | 0.165 | 0.189 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.964 | 8.065 | 8.224 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 218 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1.4), before banked Legacy milestones (victoryBars).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 63 | 10 | 61 (97%) | 3 | 59 (94%) | 26% | 59 (94%) |
| moonshot | 6 | 3 | 6 (100%) | 2.5 | 6 (100%) | 47% | 6 (100%) |
| platform | 76 | 7 | 76 (100%) | 2 | 55 (72%) | 43% | 67 (88%) |
| probe-poach | 27 | 9 | 26 (96%) | 3 | 21 (78%) | 34% | 26 (96%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 45 | 47.4% | legacy 45 | 2732 (2030) |
| hardware | Platform Ecosystem × Open Platform | 51 | 30 | 58.8% | legacy 30 | 2692 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 15 | 34.1% | legacy 15 | 2847 (2032) |
| hardware | Vertical Integration | 105 | 18 | 17.1% | legacy 18 | 2653 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 13 | 26.5% | legacy 13 | 2820 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 5 | 8.9% | legacy 5 | 2569 (2027) |
| platform | Platform Ecosystem | 200 | 76 | 38.0% | legacy 76 | 2992 (2035) |
| platform | Platform Ecosystem × Open Platform | 177 | 69 | 39.0% | legacy 69 | 3020 (2035) |
| platform | Platform Ecosystem × Walled Garden | 23 | 7 | 30.4% | legacy 7 | 2625 (2028) |
| saas | Platform Ecosystem | 150 | 25 | 16.7% | marketCap 25 | 3430 (2043) |
| saas | Platform Ecosystem × Open Platform | 13 | 3 | 23.1% | marketCap 3 | 3380 (2042) |
| saas | Platform Ecosystem × Walled Garden | 51 | 7 | 13.7% | marketCap 7 | 3430 (2043) |
| saas | Platform Ecosystem × none | 86 | 15 | 17.4% | marketCap 15 | 3417 (2043) |
| saas | Vertical Integration | 44 | 3 | 6.8% | marketCap 3 | 3402 (2043) |
| saas | Vertical Integration × Open Platform | 10 | 1 | 10.0% | marketCap 1 | 3402 (2043) |
| saas | Vertical Integration × Walled Garden | 10 | 1 | 10.0% | marketCap 1 | 3287 (2040) |
| saas | Vertical Integration × none | 24 | 1 | 4.2% | marketCap 1 | 3482 (2044) |
| saas | none | 6 | 0 | 0.0% | — | — |
| saas | none × none | 6 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 111 | 32 | 28.8% | moonshot 16, dominance 12, legacy 2, marketCap 2 | 3158 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 11 | 23.4% | dominance 6, moonshot 4, marketCap 1 | 3164 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 5 | 16.7% | moonshot 3, dominance 2 | 3152 (2038) |
| moonshot | Platform Ecosystem × none | 34 | 16 | 47.1% | moonshot 9, dominance 4, legacy 2, marketCap 1 | 3157 (2038) |
| moonshot | Vertical Integration | 87 | 23 | 26.4% | moonshot 11, marketCap 5, legacy 4, dominance 3 | 3178 (2038) |
| moonshot | Vertical Integration × Open Platform | 41 | 10 | 24.4% | moonshot 5, marketCap 3, dominance 1, legacy 1 | 3165 (2038) |
| moonshot | Vertical Integration × Walled Garden | 17 | 4 | 23.5% | moonshot 3, marketCap 1 | 3175 (2038) |
| moonshot | Vertical Integration × none | 29 | 9 | 31.0% | legacy 3, moonshot 3, dominance 2, marketCap 1 | 3187 (2039) |
| moonshot | none | 2 | 0 | 0.0% | — | — |
| moonshot | none × none | 2 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 110 (55%) | — | 90 (45%) | — | 110 (55.0%, 28 (1978)) | 0 (0%) |
| naive | 133 (67%) | 61 (31%) | — | 6 (3%) | 133 (66.5%, 375 (1985)) | 0 (0%) |
| hardware | — | 1 (1%) | — | 136 (99%) | — | — |
| platform | — | — | — | 124 (100%) | — | — |
| saas | 6 (3%) | — | — | 166 (97%) | 6 (3.0%, 404 (1985)) | 0 (0%) |
| moonshot | 2 (1%) | — | — | 143 (99%) | 2 (1.0%, 527 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 178 (89.0%, 291 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 173 (1981)) | 0 (0%) |
| probe-money | 158 (79%) | 42 (21%) | — | — | 24 (12.0%, 624 (1989)) | 0 (0%) |
| probe-poach | 121 (70%) | 2 (1%) | — | 50 (29%) | 121 (60.5%, 292 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 76% (71%) | 18% (17%) | 38% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (1%) | — (0%) | 100% (100%) | 24% (30%) | 82% (83%) | 62% (67%) | — (100%) | — (0%) | — (2%) | — (100%) | 100% (93%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 44% (55%) | 79% (83%) | 4% (7%) | 24% (42%) | — (52%) | — (0%) | — (8%) | — (44%) | 41% (49%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (89%) | 56% (45%) | 21% (17%) | 96% (94%) | 76% (58%) | — (49%) | — (0%) | — (10%) | — (56%) | 59% (48%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 12% (14%) | 68% (53%) | 80% (82%) | — (7%) | — (0%) | — (0%) | — (9%) | 7% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (89%) | 75% (70%) | 18% (21%) | 32% (36%) | 20% (18%) | — (71%) | — (0%) | — (2%) | — (74%) | 81% (67%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 14% (21%) | 70% (65%) | 0% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 11% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (10%) | 29% (53%) | 0% (0%) | 11% (22%) | 42% (44%) | — (1%) | — (0%) | — (0%) | — (55%) | 41% (44%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (30%) | 71% (48%) | 100% (100%) | 89% (75%) | 58% (56%) | — (2%) | — (0%) | — (0%) | — (44%) | 59% (33%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (77%) | 49% (42%) | 72% (66%) | 4% (11%) | 35% (39%) | — (0%) | — (0%) | — (0%) | — (34%) | 63% (38%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 51% (58%) | 28% (34%) | 96% (87%) | 65% (61%) | — (0%) | — (0%) | — (0%) | — (57%) | 37% (43%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 73% (76%) | 100% (100%) | 14% (21%) | 33% (38%) | — (0%) | — (0%) | — (0%) | — (73%) | 81% (59%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (77%) | 27% (25%) | 0% (0%) | 86% (78%) | 67% (62%) | — (0%) | — (0%) | — (0%) | — (23%) | 19% (24%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 63% (55%) | 0% (0%) | 57% (58%) | 45% (47%) | — (0%) | — (0%) | — (0%) | — (49%) | 67% (40%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 37% (45%) | 24% (17%) | 21% (15%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (51%) | 33% (40%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (77%) | 0% (0%) | 76% (83%) | 21% (25%) | 55% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 8% (13%) | 43% (9%) | 93% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (78%) | 100% (100%) | 92% (88%) | 57% (89%) | 7% (19%) | — (0%) | — (0%) | — (0%) | — (59%) | 100% (83%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 49% (51%) | 0% (0%) | 68% (67%) | 16% (27%) | — (0%) | — (0%) | — (0%) | — (38%) | 52% (43%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (79%) | 51% (50%) | 100% (100%) | 32% (31%) | 84% (73%) | — (0%) | — (0%) | — (0%) | — (40%) | 48% (38%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (2%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (61%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (5%) | 70% (71%) | 0% (0%) | 100% (97%) | 38% (39%) | — (0%) | — (0%) | — (0%) | — (1%) | 81% (28%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 67% (52%) | 0% (0%) | 21% (20%) | 80% (87%) | — (0%) | — (0%) | — (0%) | — (22%) | 37% (20%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (6%) | 33% (48%) | 59% (57%) | 14% (35%) | 20% (13%) | — (0%) | — (0%) | — (0%) | — (18%) | 63% (20%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (3%) | 49% (46%) | 11% (10%) | 4% (10%) | 87% (89%) | — (0%) | — (0%) | — (0%) | — (1%) | 41% (21%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (3%) | 32% (46%) | 88% (90%) | 96% (88%) | 13% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 59% (19%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 32% (50%) | 9% (12%) | 29% (31%) | 16% (24%) | — (0%) | — (0%) | — (0%) | — (1%) | 26% (18%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (5%) | 68% (50%) | 91% (89%) | 14% (12%) | 38% (44%) | — (0%) | — (0%) | — (0%) | — (1%) | 74% (22%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 7% (11%) | 82% (78%) | 40% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (4%) | 0% (0%) | 55% (75%) | 18% (20%) | 60% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 62% (55%) | 84% (84%) | 11% (12%) | 44% (41%) | — (0%) | — (0%) | — (0%) | — (52%) | 52% (20%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (41%) | 38% (46%) | 16% (17%) | 89% (86%) | 56% (59%) | — (1%) | — (0%) | — (0%) | — (45%) | 48% (26%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (4%) | 71% (69%) | 34% (42%) | 7% (16%) | 53% (53%) | — (0%) | — (0%) | — (0%) | — (2%) | 63% (28%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (3%) | 29% (32%) | 66% (58%) | 93% (82%) | 47% (47%) | — (0%) | — (0%) | — (0%) | — (1%) | 37% (12%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (20%) | 83% (81%) | 7% (10%) | 57% (45%) | 45% (42%) | — (0%) | — (0%) | — (0%) | — (34%) | 93% (33%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 17% (20%) | 93% (90%) | 43% (53%) | 55% (57%) | — (0%) | — (0%) | — (0%) | — (7%) | 7% (7%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 49% (53%) | 53% (53%) | 0% (0%) | 35% (38%) | — (0%) | — (0%) | — (0%) | — (1%) | 74% (22%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (6%) | 51% (47%) | 0% (0%) | 54% (53%) | 64% (61%) | — (0%) | — (0%) | — (0%) | — (1%) | 26% (18%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (4%) | 0% (1%) | 16% (20%) | 86% (79%) | 53% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 54% (67%) | 0% (6%) | 35% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 18% (37%) | 18% (14%) | 18% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 13% (37%) | 18% (8%) | 49% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 76% | 1.08 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 79% | 0.95 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 96% | 1.03 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 80% | 0.98 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 75% | 1.07 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 70% | 1.08 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 29% | 0.54 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 72% | 1.10 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 96% | 1.11 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 78% | 86% | 1.11 |
| Premium (`ds_premium`) | saas (0.60) | 58% | 57% | 0.99 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 37% | 0.81 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 76% | 0.92 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 93% | 1.14 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 67% | 68% | 1.01 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 97% | 100% | 1.03 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 80% | 0.92 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.04 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 89% | 87% | 0.98 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 88% | 0.98 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 32% | 0.63 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.03 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 78% | 82% | 1.06 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 75% | 55% | 0.74 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 84% | 1.01 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 86% | 89% | 1.04 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 71% | 1.04 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 82% | 93% | 1.14 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 83% | 1.03 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 93% | 1.04 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 49% | 0.93 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 53% | 54% | 1.01 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 79% | 86% | 1.08 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 67% | 54% | 0.81 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 14% | 18% | 1.32 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 49% | 49% | 1.00 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/63 | 0/76 | 0/28 | 0/55 | — | — | — | — | 0/27 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/63 | 0/76 | 0/28 | 0/55 | — | — | — | — | 0/27 |
| Research everything | purchasedCount > 121 | naive | — | — | 62/63 **WARN** | 54/76 **WARN** | 28/28 **WARN** | 55/55 **WARN** | — | — | — | — | 27/27 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/63 | 0/76 | 0/28 | 0/55 | — | — | — | — | 0/27 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/63 | 0/76 | 0/28 | 0/55 | — | — | — | — | 0/27 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/63 | 0/76 | 0/28 | 0/55 | — | — | — | — | 0/27 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 27 | 13.5% | hardware (31.5%; 18.0 pp above) | OK |

- WARN hardware: 98% of wins flagged "Research everything"
- WARN platform: 71% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 23 | 25.6% |
| hardware | archetype | hardware_premium | 110 | 40 | 36.4% |
| hardware | path | dominance | 13 | 13 | 100.0% |
| hardware | path | marketCap | 187 | 50 | 26.7% |
| hardware | pivoted | no | 13 | 13 | 100.0% |
| hardware | pivoted | yes | 187 | 50 | 26.7% |
| platform | archetype | platform_ads | 200 | 76 | 38.0% |
| platform | path | legacy | 17 | 17 | 100.0% |
| platform | path | marketCap | 183 | 59 | 32.2% |
| platform | pivoted | no | 17 | 17 | 100.0% |
| platform | pivoted | yes | 183 | 59 | 32.2% |
| saas | archetype | enterprise_saas | 200 | 28 | 14.0% |
| saas | path | legacy | 194 | 28 | 14.4% |
| saas | path | marketCap | 6 | 0 | 0.0% |
| saas | pivoted | no | 6 | 0 | 0.0% |
| saas | pivoted | yes | 194 | 28 | 14.4% |
| moonshot | archetype | ai_agi | 89 | 28 | 31.5% |
| moonshot | archetype | ai_scale_fusion | 62 | 17 | 27.4% |
| moonshot | archetype | quantum_hardware | 49 | 10 | 20.4% |
| moonshot | path | marketCap | 198 | 55 | 27.8% |
| moonshot | path | moonshot | 2 | 0 | 0.0% |
| moonshot | pivoted | no | 2 | 0 | 0.0% |
| moonshot | pivoted | yes | 198 | 55 | 27.8% |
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
| probe-poach | archetype | hardware_mass | 101 | 9 | 8.9% |
| probe-poach | archetype | hardware_premium | 99 | 18 | 18.2% |
| probe-poach | path | dominance | 140 | 19 | 13.6% |
| probe-poach | path | marketCap | 60 | 8 | 13.3% |
| probe-poach | pivoted | no | 140 | 19 | 13.6% |
| probe-poach | pivoted | yes | 60 | 8 | 13.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.51 | 0.00 | 0.51 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 40% (0.21/yr), recession_hits 21% (0.11/yr), burnout_wave 12% (0.06/yr), rival_acquisition_offer 10% (0.05/yr), bank_manager_visit 7% (0.04/yr) |
| naive | 4.08 | 1.38 | 2.70 | 2.32 | 13% / 25% | 0.08 | 0.21 | star_poached 8% (0.21/yr), offsite_request 5% (0.14/yr), hiring_fair 5% (0.14/yr), viral_hit 5% (0.14/yr), platform_policy_change 4% (0.11/yr) |
| hardware | 6.06 | 3.04 | 3.02 | 3.01 | 11% / 17% | 0.10 | 0.32 | star_poached 11% (0.32/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.24 | 2.88 | 3.36 | 3.36 | 9% / 14% | 0.03 | 0.30 | star_poached 9% (0.30/yr), outage_minor 6% (0.20/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 6.06 | 2.84 | 3.22 | 3.23 | 9% / 14% | 0.03 | 0.28 | star_poached 9% (0.28/yr), critical_bug 5% (0.16/yr), viral_hit 4% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 6.01 | 2.67 | 3.34 | 3.33 | 9% / 15% | 0.01 | 0.28 | star_poached 8% (0.28/yr), outage_minor 7% (0.23/yr), critical_bug 5% (0.16/yr), viral_hit 4% (0.14/yr), outage_major 4% (0.13/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.46 | 15% / 22% | 0.12 | 0.00 | critical_bug 14% (0.20/yr), viral_hit 12% (0.18/yr), bad_review 8% (0.12/yr), distribution_deal 8% (0.12/yr), patent_suit 8% (0.12/yr) |
| probe-notree | 1.60 | 0.00 | 1.60 | 1.61 | 14% / 25% | 0.00 | 0.01 | viral_hit 10% (0.16/yr), critical_bug 9% (0.14/yr), supplier_shortage 7% (0.11/yr), distribution_deal 7% (0.11/yr), era2_dawn 7% (0.11/yr) |
| probe-spam | 1.33 | 0.00 | 1.33 | 1.29 | — | 0.01 | 0.00 | critical_bug 15% (0.21/yr), viral_hit 11% (0.14/yr), distribution_deal 9% (0.12/yr), supplier_shortage 9% (0.12/yr), bad_review 8% (0.10/yr) |
| probe-money | 3.22 | 0.75 | 2.47 | 2.46 | 10% / 20% | 0.08 | 0.22 | star_poached 9% (0.22/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.15/yr), critical_bug 5% (0.13/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 6.12 | 3.02 | 3.09 | 2.63 | 13% / 17% | 0.09 | 0.39 | star_poached 13% (0.39/yr), viral_hit 5% (0.15/yr), critical_bug 4% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 4.94 | 2.13 | 2.81 | 2.61 | 10% / 25% | 0.06 | 0.24 | star_poached 8% (0.24/yr), critical_bug 6% (0.16/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.11/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 64% | 13 (1978) · 49% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,579 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 106 (1980) · 100% | 260 (1982) · 80% | 730 (1991) · 22% | 1328 (2003) · 7% | 1973 (2015) · 6% | 2608 (2027) · 6% | 204 | $7,866,070 | $40,502,485 | -$69,569 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 123 (1980) · 100% | 260 (1982) · 100% | 930 (1995) · 100% | 1512 (2006) · 100% | 2075 (2017) · 100% | 2608 (2027) · 93% | 400 | $274,990,189,667 | $4,470,012,002,073 | $2,753,340,056,943 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 879 (1994) · 100% | 1335 (2003) · 100% | 1906 (2014) · 100% | 2608 (2027) · 95% | 400 | $752,013,030,257 | $10,565,361,498,552 | $6,728,830,726,175 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 199 (1981) · 100% | 260 (1982) · 100% | 915 (1995) · 97% | 1473 (2006) · 97% | 2087 (2018) · 97% | 2608 (2027) · 97% | 400 | $1,323,038,021,608 | $26,106,167,359,836 | $17,956,208,000,478 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 171 (1981) · 100% | 260 (1982) · 100% | 917 (1995) · 99% | 1367 (2004) · 99% | 1907 (2014) · 99% | 2443 (2024) · 99% | 400 | $1,537,381,892,247 | $21,485,788,858,312 | $17,244,244,452,904 |
| probe-garage | — | 4 (1978) · 100% | 539 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,160,511,219 | $844,760,035 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 235 (1982) · 48% | 260 (1982) · 91% | 1043 (1997) · 11% | — | — | — | 5 | $251,352 | $1,679,798 | -$2,653 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 11% | — | — | — | — | 2 | $8,775 | $266,888 | -$654 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 148 (1980) · 100% | 260 (1982) · 100% | 1043 (1997) · 89% | 1565 (2007) · 32% | 2087 (2018) · 2% | — | 149 | $138,052,032 | $2,909,249,436 | -$4,360,789 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 126 (1980) · 88% | 260 (1982) · 84% | 730 (1991) · 40% | 1252 (2001) · 40% | 1773 (2011) · 40% | 2608 (2027) · 30% | 65 | $5,802,738 | $33,766,812 | -$5,473 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4595 | 0 | — |
| naive | 162167 | 0 | — |
| hardware | 6864163 | 0 | — |
| platform | 6038029 | 0 | — |
| saas | 7532030 | 0 | — |
| moonshot | 5529358 | 0 | — |
| probe-garage | 87244 | 0 | — |
| probe-notree | 27593 | 0 | — |
| probe-spam | 22806 | 0 | — |
| probe-money | 308425 | 0 | — |
| probe-poach | 1151843 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4158352 ticks in 1174.4 s on 4 worker(s) → 533.8 ms of wall time per game, 3541 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 26.5 | 19.8 | 64.7 | 1231.6 |
| naive | 713.5 | 367.0 | 3760.4 | 1152.6 |
| hardware | 5127.0 | 5165.7 | 6583.8 | 1560.7 |
| platform | 4746.7 | 4904.0 | 5668.6 | 1437.5 |
| saas | 4832.5 | 4940.0 | 5761.2 | 1425.1 |
| moonshot | 3883.0 | 3900.0 | 4637.4 | 1152.7 |
| probe-garage | 1560.5 | 1565.1 | 1689.3 | 446.5 |
| probe-notree | 141.4 | 100.0 | 409.3 | 345.3 |
| probe-spam | 69.4 | 62.7 | 125.1 | 368.1 |
| probe-money | 730.1 | 684.4 | 1037.4 | 564.7 |
| probe-poach | 1602.6 | 156.7 | 4474.6 | 1129.8 |

