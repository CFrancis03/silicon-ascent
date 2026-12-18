# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1`
Commit: 630ae6d (working tree has uncommitted changes) · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `e39aa83fcd0a259d` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 25%, hardware 30%, moonshot 31%, platform 37% | **FAIL (marginal)** | 3 in band; tightest group: 3 bot(s), spread 7.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: platform 37%; lead over #4 strategy: 12.5 pp | **PASS** | probe(s) winning ≥ 5%: probe-poach 12.0% vs parent hardware 29.5% (17.5 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3012 (n=267 wins, all bots) | **PASS** | — |

**Overall: FAIL** (5/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | bankruptcy 111, sold 89 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 480 (1987) | — | — | bankruptcy 114, fired 81, timeout 5 |
| hardware | strategy | 200 | 29.5% (23.6%–36.2%) | 59 / 141 | 3495 (2044) | 3080 (2037) | legacy 59 | timeout 141 |
| platform | strategy | 200 | 37.0% (30.6%–43.9%) | 74 / 126 | 3495 (2044) | 2895 (2033) | legacy 74 | timeout 126 |
| saas | strategy | 200 | 24.5% (19.1%–30.9%) | 49 / 151 | 3495 (2044) | 3365 (2042) | marketCap 48, dominance 1 | timeout 146, bankruptcy 5 |
| moonshot | strategy | 200 | 30.5% (24.5%–37.2%) | 61 / 139 | 3495 (2044) | 2946 (2034) | dominance 30, moonshot 21, legacy 10 | timeout 138, bankruptcy 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 300 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 174 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1250 (2001) | — | — | bankruptcy 176, fired 24 |
| probe-poach | probe | 200 | 12.0% (8.2%–17.2%) | 24 / 176 | 2509 (2026) | 2822 (2032) | legacy 24 | bankruptcy 97, timeout 79 |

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
| dominance | 31 | 2927 (2034) | moonshot 30, saas 1 |
| legacy | 167 | 2907 (2033) | platform 74, hardware 59, probe-poach 24, moonshot 10 |
| marketCap | 48 | 3372 (2042) | saas 48 |
| moonshot | 21 | 3103 (2037) | moonshot 21 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 0.75, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 10 | $3,899,235,343,219 | $3,367,396,319,145 | $6,433,380,154,092 | 0 (0.0%) |
| hardware | 192 | $6,000,531,667,886 | $4,229,668,226,064 | $7,779,848,782,167 | 0 (0.0%) |
| platform | 200 | $12,180,752,253,957 | $10,631,573,054,971 | $14,495,969,511,475 | 0 (0.0%) |
| saas | 195 | $37,996,844,737,525 | $32,709,341,679,584 | $42,931,163,679,711 | 48 (24.0%) |
| moonshot | 199 | $25,916,258,853,499 | $19,768,621,232,238 | $31,000,563,639,238 | 0 (0.0%) |
| probe-poach | 103 | $6,846,814,379,030 | $5,082,876,253,482 | $9,095,869,141,592 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.502 (n 50; 0.381–0.645) | 0.000 | 0 (0%) | 0.349 (n 13; 0.305–0.381) | 2.782 | 37 (19%) | 0.206 (n 11; 0.179–0.249) | 2.088 | 0 (0%) |
| hardware | 0.306 (n 200; 0.266–0.366) | 0.379 | 0 (0%) | 0.709 (n 200; 0.581–0.846) | 5.920 | 198 (99%) | 0.838 (n 200; 0.673–0.987) | 5.976 | 69 (35%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.957 (n 200; 0.715–1.168) | 1.650 | 14 (7%) | 0.731 (n 200; 0.618–0.826) | 2.360 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 1.432 (n 195; 1.242–1.671) | 4.331 | 185 (93%) | 2.355 (n 195; 1.928–2.698) | 11.7 | 185 (93%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.479 (n 199; 0.263–0.819) | 1.260 | 44 (22%) | 0.823 (n 199; 0.532–1.335) | 2.004 | 7 (4%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 173; 0.000–0.000) | 0.000 | 0 (0%) | 0.073 (n 58; 0.032–0.136) | 0.444 | 3 (2%) | — | 0.031 | 0 (0%) |
| probe-poach | 0.429 (n 103; 0.344–0.560) | 0.498 | 0 (0%) | 0.466 (n 103; 0.369–0.613) | 6.441 | 102 (51%) | 0.413 (n 103; 0.352–0.479) | 2.850 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 50; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 13; 1.000–1.000) | 1.000 | 26 (13%) | 0.000 (n 11; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 18 (9%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 82 (41%) | 0.000 (n 200; 0.000–0.000) | 2.500 | 139 (70%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 16 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 2 (1%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 9 (5%) | 1.000 (n 195; 1.000–1.000) | 2.000 | 195 (98%) | 0.000 (n 195; 0.000–2.000) | 4.000 | 183 (92%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 4 (2%) | 1.000 (n 199; 0.000–1.000) | 1.000 | 110 (55%) | 0.000 (n 199; 0.000–0.000) | 1.000 | 11 (6%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 173; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 58; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 103; 0.000–0.000) | 0.000 | 53 (27%) | 1.000 (n 103; 0.000–1.000) | 4.000 | 102 (51%) | 0.000 (n 103; 0.000–0.000) | 2.000 | 76 (38%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 50; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 13; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 11; 0.000–0.000) | 0.000 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 22 (11%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.201 (n 200; 0.005–1.282) | 1.225 | 161 (81%) |
| **platform** (calibrates) | 0.691 (n 200; 0.532–0.806) | 0.766 | 189 (95%) | 0.158 (n 200; 0.096–0.299) | 0.770 | 61 (31%) | 0.144 (n 200; 0.080–0.223) | 0.231 | 78 (39%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 173; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 58; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 103; 0.000–0.286) | 0.000 | 30 (15%) | 0.000 (n 103; 0.000–0.000) | 0.000 | 1 (1%) | 0.119 (n 103; 0.000–1.182) | 0.000 | 45 (23%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.743 (n 50; 7.177–8.233) | 10.6 | 169 (85%) | 4.906 (n 13; 4.717–4.981) | 7.755 | 50 (25%) | 4.240 (n 11; 4.191–4.381) | 6.634 | 3 (2%) |
| hardware | 7.743 (n 200; 6.944–8.541) | 7.610 | 200 (100%) | 6.618 (n 200; 6.101–7.049) | 7.655 | 198 (99%) | 6.246 (n 200; 5.441–7.942) | 8.783 | 197 (99%) |
| platform | 6.518 (n 200; 5.583–7.142) | 6.860 | 197 (99%) | 6.240 (n 200; 5.847–6.616) | 8.494 | 200 (100%) | 6.196 (n 200; 5.848–7.208) | 10.9 | 200 (100%) |
| saas | 5.510 (n 195; 5.009–6.304) | 5.834 | 165 (83%) | 5.469 (n 195; 5.152–5.742) | 7.337 | 185 (93%) | 7.282 (n 195; 6.880–7.661) | 11.1 | 195 (98%) |
| **moonshot** (calibrates) | 3.986 (n 199; 3.483–4.665) | 5.223 | 138 (69%) | 7.919 (n 199; 7.511–8.321) | 8.256 | 199 (100%) | 10.0 (n 199; 9.707–10.4) | 14.7 | 199 (100%) |
| probe-garage | 0.215 (n 200; 0.186–0.218) | 0.349 | 0 (0%) | 0.095 (n 200; 0.082–0.095) | 0.177 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.099 | 0 (0%) |
| probe-notree | 0.247 (n 20; 0.203–0.336) | 0.546 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.049 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.446 (n 173; 3.717–5.147) | 4.988 | 125 (63%) | 5.488 (n 58; 5.189–5.843) | 5.847 | 98 (49%) | — | 4.254 | 0 (0%) |
| probe-poach | 23.0 (n 103; 21.8–23.8) | 21.5 | 170 (85%) | 11.9 (n 103; 11.3–12.3) | 20.0 | 103 (52%) | 7.964 (n 103; 7.240–8.959) | 13.4 | 103 (52%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.432 | 2.355 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.691 | 0.158 | 0.144 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.986 | 7.919 | 10.0 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 226 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1.45), before banked Legacy milestones (victoryBars); its third-party bars are 75.5% (integrated 69.4%; minThirdParty × legacyThirdPartyMult 1.02).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 59 | 10 | 56 (95%) | 4 | 55 (93%) | 21% | 55 (93%) |
| moonshot | 10 | 2.5 | 10 (100%) | 2 | 10 (100%) | 53% | 10 (100%) |
| platform | 74 | 8 | 74 (100%) | 2 | 55 (74%) | 43% | 69 (93%) |
| probe-poach | 24 | 9 | 22 (92%) | 4 | 22 (92%) | 23% | 21 (88%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 36 | 37.9% | legacy 36 | 3208 (2039) |
| hardware | Platform Ecosystem × Open Platform | 51 | 22 | 43.1% | legacy 22 | 3225 (2039) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 14 | 31.8% | legacy 14 | 3128 (2037) |
| hardware | Vertical Integration | 105 | 23 | 21.9% | legacy 23 | 2862 (2032) |
| hardware | Vertical Integration × Open Platform | 49 | 19 | 38.8% | legacy 19 | 2883 (2033) |
| hardware | Vertical Integration × Walled Garden | 56 | 4 | 7.1% | legacy 4 | 2453 (2025) |
| platform | Platform Ecosystem | 200 | 74 | 37.0% | legacy 74 | 2895 (2033) |
| platform | Platform Ecosystem × Open Platform | 177 | 66 | 37.3% | legacy 66 | 2900 (2033) |
| platform | Platform Ecosystem × Walled Garden | 23 | 8 | 34.8% | legacy 8 | 2813 (2031) |
| saas | Platform Ecosystem | 149 | 36 | 24.2% | marketCap 35, dominance 1 | 3365 (2042) |
| saas | Platform Ecosystem × Open Platform | 19 | 7 | 36.8% | marketCap 6, dominance 1 | 3352 (2042) |
| saas | Platform Ecosystem × Walled Garden | 57 | 12 | 21.1% | marketCap 12 | 3365 (2042) |
| saas | Platform Ecosystem × none | 73 | 17 | 23.3% | marketCap 17 | 3390 (2042) |
| saas | Vertical Integration | 46 | 13 | 28.3% | marketCap 13 | 3378 (2042) |
| saas | Vertical Integration × Open Platform | 11 | 4 | 36.4% | marketCap 4 | 3407 (2043) |
| saas | Vertical Integration × Walled Garden | 17 | 5 | 29.4% | marketCap 5 | 3345 (2042) |
| saas | Vertical Integration × none | 18 | 4 | 22.2% | marketCap 4 | 3402 (2043) |
| saas | none | 5 | 0 | 0.0% | — | — |
| saas | none × none | 5 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 112 | 35 | 31.3% | dominance 19, moonshot 13, legacy 3 | 3008 (2035) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 13 | 26.5% | dominance 8, moonshot 5 | 3019 (2035) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 13 | 43.3% | dominance 6, moonshot 5, legacy 2 | 2976 (2035) |
| moonshot | Platform Ecosystem × none | 33 | 9 | 27.3% | dominance 5, moonshot 3, legacy 1 | 2875 (2033) |
| moonshot | Vertical Integration | 87 | 26 | 29.9% | dominance 11, moonshot 8, legacy 7 | 2907 (2033) |
| moonshot | Vertical Integration × Open Platform | 42 | 16 | 38.1% | dominance 9, legacy 4, moonshot 3 | 2797 (2031) |
| moonshot | Vertical Integration × Walled Garden | 17 | 3 | 17.6% | dominance 2, moonshot 1 | 2990 (2035) |
| moonshot | Vertical Integration × none | 28 | 7 | 25.0% | moonshot 4, legacy 3 | 2907 (2033) |
| moonshot | none | 1 | 0 | 0.0% | — | — |
| moonshot | none × none | 1 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 111 (56%) | — | 89 (45%) | — | 111 (55.5%, 24 (1978)) | 0 (0%) |
| naive | 114 (57%) | 81 (41%) | — | 5 (3%) | 114 (57.0%, 400 (1985)) | 0 (0%) |
| hardware | — | — | — | 141 (100%) | — | — |
| platform | — | — | — | 126 (100%) | — | — |
| saas | 5 (3%) | — | — | 146 (97%) | 5 (2.5%, 425 (1986)) | 0 (0%) |
| moonshot | 1 (1%) | — | — | 138 (99%) | 1 (0.5%, 563 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 180 (90.0%, 295 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 174 (1981)) | 0 (0%) |
| probe-money | 176 (88%) | 24 (12%) | — | — | 28 (14.0%, 621 (1989)) | 0 (0%) |
| probe-poach | 97 (55%) | — | — | 79 (45%) | 97 (48.5%, 290 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 20% (17%) | 33% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 80% (83%) | 67% (67%) | — (99%) | — (0%) | — (1%) | — (100%) | 100% (95%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 41% (55%) | 86% (83%) | 0% (7%) | 25% (42%) | — (51%) | — (0%) | — (5%) | — (44%) | 50% (50%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (91%) | 59% (45%) | 14% (17%) | 100% (94%) | 75% (58%) | — (48%) | — (0%) | — (6%) | — (56%) | 50% (49%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 19% (14%) | 69% (53%) | 80% (82%) | — (7%) | — (0%) | — (0%) | — (9%) | 0% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (91%) | 71% (70%) | 19% (21%) | 29% (36%) | 20% (18%) | — (63%) | — (0%) | — (0%) | — (74%) | 58% (68%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 17% (21%) | 62% (65%) | 2% (12%) | 0% (0%) | — (19%) | — (0%) | — (0%) | — (17%) | 42% (22%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (12%) | 39% (53%) | 0% (0%) | 27% (23%) | 43% (44%) | — (45%) | — (0%) | — (0%) | — (55%) | 54% (47%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (40%) | 61% (48%) | 100% (100%) | 73% (75%) | 57% (56%) | — (38%) | — (0%) | — (0%) | — (45%) | 46% (34%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (84%) | 36% (42%) | 70% (66%) | 8% (11%) | 36% (39%) | — (31%) | — (0%) | — (0%) | — (35%) | 50% (37%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 64% (58%) | 30% (34%) | 92% (87%) | 64% (61%) | — (45%) | — (0%) | — (0%) | — (59%) | 50% (48%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 73% (76%) | 100% (100%) | 16% (21%) | 31% (38%) | — (49%) | — (0%) | — (0%) | — (75%) | 75% (59%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (84%) | 27% (25%) | 0% (0%) | 84% (78%) | 69% (62%) | — (22%) | — (0%) | — (0%) | — (23%) | 25% (26%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 37% (55%) | 0% (0%) | 63% (59%) | 43% (47%) | — (45%) | — (0%) | — (0%) | — (49%) | 42% (41%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 63% (45%) | 20% (17%) | 14% (14%) | 0% (0%) | — (31%) | — (0%) | — (0%) | — (51%) | 58% (42%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (85%) | 0% (0%) | 80% (83%) | 22% (25%) | 57% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 11% (13%) | 27% (10%) | 85% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (84%) | 100% (100%) | 89% (88%) | 73% (89%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (55%) | 100% (84%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 49% (51%) | 0% (0%) | 63% (68%) | 30% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 54% (43%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (84%) | 51% (50%) | 100% (100%) | 37% (31%) | 70% (73%) | — (0%) | — (0%) | — (0%) | — (39%) | 46% (40%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (1%) | 0% (0%) | 100% (100%) | 0% (0%) | 66% (61%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (6%) | 73% (71%) | 0% (0%) | 100% (98%) | 34% (39%) | — (0%) | — (0%) | — (0%) | — (0%) | 75% (37%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 61% (52%) | 0% (0%) | 24% (21%) | 85% (87%) | — (30%) | — (0%) | — (0%) | — (19%) | 63% (27%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (7%) | 39% (48%) | 59% (57%) | 24% (34%) | 15% (13%) | — (43%) | — (0%) | — (0%) | — (18%) | 38% (25%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (3%) | 53% (48%) | 8% (10%) | 4% (9%) | 93% (90%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (28%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (3%) | 36% (47%) | 92% (91%) | 96% (89%) | 7% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 50% (24%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 31% (50%) | 11% (12%) | 35% (37%) | 26% (24%) | — (0%) | — (0%) | — (0%) | — (0%) | 29% (27%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (5%) | 69% (50%) | 89% (89%) | 22% (15%) | 48% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 71% (25%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 5% (10%) | 67% (77%) | 38% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (3%) | 0% (0%) | 68% (81%) | 33% (21%) | 62% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 58% (55%) | 86% (84%) | 14% (11%) | 41% (41%) | — (35%) | — (0%) | — (0%) | — (51%) | 42% (27%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (51%) | 42% (46%) | 14% (17%) | 86% (87%) | 59% (59%) | — (28%) | — (0%) | — (0%) | — (45%) | 58% (28%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (4%) | 68% (69%) | 47% (42%) | 10% (16%) | 44% (53%) | — (1%) | — (0%) | — (0%) | — (1%) | 71% (35%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (3%) | 32% (32%) | 53% (58%) | 90% (82%) | 56% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 29% (17%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (24%) | 88% (81%) | 11% (10%) | 51% (47%) | 38% (42%) | — (41%) | — (0%) | — (0%) | — (36%) | 88% (42%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 12% (20%) | 89% (90%) | 49% (51%) | 62% (58%) | — (11%) | — (0%) | — (0%) | — (4%) | 13% (10%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 44% (53%) | 59% (53%) | 0% (0%) | 49% (38%) | — (0%) | — (0%) | — (0%) | — (0%) | 71% (34%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (6%) | 56% (47%) | 0% (0%) | 67% (56%) | 51% (62%) | — (0%) | — (0%) | — (0%) | — (0%) | 29% (18%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (3%) | 0% (16%) | 22% (23%) | 84% (83%) | 54% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (8%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (13%) | 66% (73%) | 16% (14%) | 46% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 23% (37%) | 41% (21%) | 20% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 22% (42%) | 10% (7%) | 62% (65%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 86% | 1.04 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 100% | 1.07 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 80% | 0.98 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.02 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 62% | 0.96 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 39% | 0.74 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 70% | 1.06 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 92% | 1.06 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 78% | 84% | 1.08 |
| Premium (`ds_premium`) | saas (0.60) | 59% | 63% | 1.08 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 63% | 1.39 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.96 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 85% | 1.05 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 68% | 63% | 0.93 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 98% | 100% | 1.03 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 85% | 0.98 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.04 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 90% | 93% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 92% | 1.02 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 31% | 0.61 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.01 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 67% | 0.87 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 81% | 68% | 0.84 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 86% | 1.04 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 87% | 86% | 0.99 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 68% | 0.99 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 82% | 90% | 1.10 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 88% | 1.09 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 89% | 0.99 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 44% | 0.83 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 56% | 67% | 1.19 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 83% | 84% | 1.01 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 73% | 66% | 0.91 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 21% | 41% | 1.99 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 65% | 62% | 0.96 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/59 | 0/74 | 0/49 | 0/61 | — | — | — | — | 0/24 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/59 | 0/74 | 0/49 | 0/61 | — | — | — | — | 0/24 |
| Research everything | purchasedCount > 121 | naive | — | — | 59/59 **WARN** | 69/74 **WARN** | 49/49 **WARN** | 61/61 **WARN** | — | — | — | — | 24/24 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/59 | 0/74 | 0/49 | 0/61 | — | — | — | — | 0/24 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/59 | 0/74 | 0/49 | 0/61 | — | — | — | — | 1/24 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/59 | 0/74 | 0/49 | 0/61 | — | — | — | — | 0/24 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 24 | 12.0% | hardware (29.5%; 17.5 pp above) | OK |

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 93% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 37 | 41.1% |
| hardware | archetype | hardware_premium | 110 | 22 | 20.0% |
| hardware | path | dominance | 9 | 9 | 100.0% |
| hardware | path | marketCap | 191 | 50 | 26.2% |
| hardware | pivoted | no | 9 | 9 | 100.0% |
| hardware | pivoted | yes | 191 | 50 | 26.2% |
| platform | archetype | platform_ads | 200 | 74 | 37.0% |
| platform | path | legacy | 32 | 32 | 100.0% |
| platform | path | marketCap | 168 | 42 | 25.0% |
| platform | pivoted | no | 32 | 32 | 100.0% |
| platform | pivoted | yes | 168 | 42 | 25.0% |
| saas | archetype | enterprise_saas | 200 | 49 | 24.5% |
| saas | path | legacy | 195 | 49 | 25.1% |
| saas | path | marketCap | 5 | 0 | 0.0% |
| saas | pivoted | no | 5 | 0 | 0.0% |
| saas | pivoted | yes | 195 | 49 | 25.1% |
| moonshot | archetype | ai_agi | 89 | 28 | 31.5% |
| moonshot | archetype | ai_scale_fusion | 62 | 22 | 35.5% |
| moonshot | archetype | quantum_hardware | 49 | 11 | 22.4% |
| moonshot | path | marketCap | 197 | 59 | 29.9% |
| moonshot | path | moonshot | 3 | 2 | 66.7% |
| moonshot | pivoted | no | 3 | 2 | 66.7% |
| moonshot | pivoted | yes | 197 | 59 | 29.9% |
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
| probe-poach | archetype | hardware_mass | 101 | 14 | 13.9% |
| probe-poach | archetype | hardware_premium | 99 | 10 | 10.1% |
| probe-poach | path | dominance | 103 | 6 | 5.8% |
| probe-poach | path | marketCap | 97 | 18 | 18.6% |
| probe-poach | pivoted | no | 103 | 6 | 5.8% |
| probe-poach | pivoted | yes | 97 | 18 | 18.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.50 | 0.00 | 0.50 | 0.50 | — | 0.00 | 0.00 | angel_cold_call 45% (0.22/yr), recession_hits 16% (0.08/yr), bank_manager_visit 11% (0.05/yr), burnout_wave 8% (0.04/yr), landlord_power_bill 5% (0.03/yr) |
| naive | 4.02 | 1.30 | 2.72 | 2.39 | 12% / 21% | 0.08 | 0.23 | star_poached 8% (0.23/yr), hiring_fair 6% (0.16/yr), viral_hit 6% (0.15/yr), offsite_request 5% (0.14/yr), supplier_shortage 4% (0.12/yr) |
| hardware | 6.14 | 3.05 | 3.09 | 3.09 | 10% / 16% | 0.09 | 0.32 | star_poached 10% (0.32/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.24 | 2.85 | 3.39 | 3.39 | 9% / 13% | 0.04 | 0.30 | star_poached 9% (0.30/yr), outage_minor 5% (0.18/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 6.09 | 2.84 | 3.25 | 3.26 | 9% / 15% | 0.02 | 0.29 | star_poached 9% (0.29/yr), viral_hit 4% (0.15/yr), critical_bug 4% (0.15/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 6.00 | 2.66 | 3.35 | 3.33 | 9% / 14% | 0.02 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.21/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), outage_major 4% (0.13/yr) |
| probe-garage | 1.49 | 0.00 | 1.49 | 1.50 | 14% / 21% | 0.11 | 0.00 | critical_bug 13% (0.20/yr), viral_hit 12% (0.18/yr), bad_review 8% (0.13/yr), distribution_deal 8% (0.12/yr), patent_suit 7% (0.11/yr) |
| probe-notree | 1.60 | 0.00 | 1.60 | 1.60 | 14% / 22% | 0.00 | 0.01 | viral_hit 10% (0.16/yr), critical_bug 9% (0.14/yr), era2_dawn 7% (0.11/yr), supplier_shortage 7% (0.11/yr), distribution_deal 7% (0.11/yr) |
| probe-spam | 1.33 | 0.00 | 1.33 | 1.27 | 20% / 20% | 0.01 | 0.00 | critical_bug 16% (0.21/yr), viral_hit 11% (0.14/yr), supplier_shortage 9% (0.12/yr), bad_review 8% (0.11/yr), distribution_deal 8% (0.11/yr) |
| probe-money | 3.21 | 0.74 | 2.47 | 2.46 | 10% / 21% | 0.08 | 0.22 | star_poached 9% (0.22/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.14/yr), offsite_request 5% (0.12/yr) |
| probe-poach | 6.35 | 3.19 | 3.17 | 2.92 | 13% / 20% | 0.09 | 0.40 | star_poached 13% (0.40/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.15/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 5.00 | 2.15 | 2.85 | 2.67 | 10% / 22% | 0.06 | 0.24 | star_poached 9% (0.24/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), bad_review 4% (0.11/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 71% | 13 (1978) · 51% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,734 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 104 (1979) · 100% | 260 (1982) · 85% | 730 (1991) · 25% | 1330 (2003) · 7% | 2016 (2016) · 6% | 2608 (2027) · 5% | 223 | $8,790,485 | $45,981,777 | -$61,125 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 121 (1980) · 100% | 260 (1982) · 100% | 931 (1995) · 100% | 1514 (2007) · 100% | 2032 (2016) · 100% | 2585 (2027) · 97% | 400 | $364,815,827,203 | $6,243,958,132,890 | $4,297,812,520,469 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 899 (1995) · 100% | 1356 (2003) · 100% | 1856 (2013) · 100% | 2484 (2025) · 100% | 400 | $849,108,425,410 | $13,494,341,507,598 | $9,678,924,469,433 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 194 (1981) · 100% | 260 (1982) · 100% | 909 (1995) · 98% | 1460 (2005) · 98% | 2017 (2016) · 98% | 2490 (2025) · 98% | 400 | $2,195,342,648,980 | $39,826,246,211,213 | $26,131,651,284,559 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 172 (1981) · 100% | 260 (1982) · 100% | 908 (1995) · 100% | 1356 (2003) · 100% | 1829 (2013) · 100% | 2295 (2021) · 100% | 400 | $1,807,631,692,562 | $27,709,094,990,997 | $23,028,463,495,574 |
| probe-garage | — | 4 (1978) · 100% | 525 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,119,933,370 | $835,467,312 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 233 (1982) · 49% | 260 (1982) · 91% | 1043 (1997) · 10% | — | — | — | 6 | $269,709 | $1,700,174 | -$2,468 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 14% | — | — | — | — | 2 | $8,916 | $267,028 | -$664 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 144 (1980) · 100% | 260 (1982) · 100% | 1027 (1997) · 87% | 1565 (2007) · 29% | — | — | 142 | $122,932,780 | $2,849,605,490 | -$4,412,354 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 126 (1980) · 92% | 260 (1982) · 86% | 730 (1991) · 52% | 1252 (2001) · 52% | 1773 (2011) · 52% | 2334 (2022) · 52% | 400 | $207,264,154,966 | $3,183,578,140,241 | $1,141,442,082,275 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4256 | 0 | — |
| naive | 172328 | 0 | — |
| hardware | 7518642 | 0 | — |
| platform | 6144076 | 0 | — |
| saas | 7692655 | 0 | — |
| moonshot | 5639480 | 0 | — |
| probe-garage | 93292 | 0 | — |
| probe-notree | 27788 | 0 | — |
| probe-spam | 24001 | 0 | — |
| probe-money | 292781 | 0 | — |
| probe-poach | 1571733 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4243670 ticks in 1132.8 s on 4 worker(s) → 514.9 ms of wall time per game, 3746 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 23.4 | 19.3 | 54.5 | 1175.6 |
| naive | 772.5 | 464.2 | 3362.4 | 1190.7 |
| hardware | 4888.6 | 4753.4 | 6372.4 | 1460.0 |
| platform | 4318.5 | 4483.0 | 5309.1 | 1313.3 |
| saas | 4314.7 | 4392.8 | 5085.8 | 1276.0 |
| moonshot | 3645.3 | 3735.2 | 4566.2 | 1098.4 |
| probe-garage | 1580.5 | 1548.2 | 1941.3 | 452.2 |
| probe-notree | 140.2 | 102.0 | 401.9 | 344.5 |
| probe-spam | 69.9 | 59.8 | 145.1 | 352.2 |
| probe-money | 695.1 | 678.4 | 978.3 | 548.3 |
| probe-poach | 2133.9 | 2721.2 | 4598.8 | 1157.1 |

