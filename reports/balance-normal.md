# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1`
Commit: da1cd43 · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `41b8da341f1037e7` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 57%, platform 59%, saas 70%, moonshot 71% | **FAIL (marginal)** | 2 in band; tightest group: 2 bot(s), spread 1.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: moonshot 71%; lead over #4 strategy: 13.5 pp | **FAIL** | over 60%: saas, moonshot; probe(s) winning ≥ 5%: probe-poach 6% (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3012 (n=525 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 107, sold 93 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 361 (1984) | — | — | bankruptcy 189, timeout 7, fired 4 |
| hardware | strategy | 200 | 57.5% (50.6%–64.1%) | 115 / 85 | 2844 (2032) | 2557 (2027) | legacy 114, dominance 1 | timeout 85 |
| platform | strategy | 200 | 58.5% (51.6%–65.1%) | 117 / 83 | 3144 (2038) | 2834 (2032) | legacy 117 | timeout 83 |
| saas | strategy | 200 | 69.5% (62.8%–75.5%) | 139 / 61 | 3337 (2041) | 3325 (2041) | marketCap 139 | timeout 41, bankruptcy 20 |
| moonshot | strategy | 200 | 71.0% (64.4%–76.8%) | 142 / 58 | 3167 (2038) | 3152 (2038) | moonshot 65, dominance 50, legacy 27 | timeout 46, bankruptcy 12 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 269 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 170 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 740 (1992) | — | — | bankruptcy 193, fired 7 |
| probe-poach | probe | 200 | 6.0% (3.5%–10.2%) | 12 / 188 | 286 (1983) | 2772 (2031) | legacy 12 | bankruptcy 178, timeout 10 |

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
| dominance | 51 | 2950 (2034) | moonshot 50, hardware 1 |
| legacy | 270 | 2774 (2031) | platform 117, hardware 114, moonshot 27, probe-poach 12 |
| marketCap | 139 | 3325 (2041) | saas 139 |
| moonshot | 65 | 3175 (2038) | moonshot 65 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 10 | $727,641,033,325 | $670,048,192,035 | $775,093,648,412 | 0 (0.0%) |
| hardware | 122 | $4,761,704,987,308 | $4,011,852,483,582 | $7,232,578,955,018 | 0 (0.0%) |
| platform | 165 | $11,550,768,950,246 | $9,807,275,244,041 | $13,085,091,083,321 | 0 (0.0%) |
| saas | 180 | $45,122,306,255,146 | $43,924,223,169,836 | $46,056,160,569,090 | 139 (69.5%) |
| moonshot | 188 | $25,031,360,701,716 | $21,547,808,916,837 | $31,227,260,965,488 | 0 (0.0%) |
| probe-poach | 17 | $4,759,298,434,060 | $4,078,497,273,244 | $6,821,912,639,685 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.655 (n 11; 0.443–0.828) | 0.000 | 0 (0%) | 0.323 (n 10; 0.274–0.367) | 3.409 | 10 (5%) | 0.134 (n 10; 0.126–0.146) | 2.851 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.066) | 0.000 | 0 (0%) | 0.390 (n 200; 0.350–0.453) | 4.058 | 162 (81%) | 0.533 (n 200; 0.429–0.632) | 4.200 | 13 (7%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.387 (n 200; 0.343–0.467) | 1.531 | 2 (1%) | 0.501 (n 200; 0.373–0.600) | 0.760 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 180; 0.000–0.000) | 0.000 | 0 (0%) | 0.891 (n 180; 0.732–1.016) | 2.752 | 132 (66%) | 1.131 (n 180; 0.919–1.321) | 7.277 | 117 (59%) |
| moonshot | 0.000 (n 189; 0.000–0.000) | 0.000 | 0 (0%) | 0.288 (n 188; 0.060–0.493) | 0.902 | 16 (8%) | 0.458 (n 188; 0.203–0.917) | 1.666 | 7 (4%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 105; 0.000–0.000) | 0.000 | 0 (0%) | 0.245 (n 1; 0.245–0.245) | 0.998 | 0 (0%) | — | 0.413 | 0 (0%) |
| probe-poach | 0.397 (n 22; 0.274–0.459) | 0.000 | 0 (0%) | 0.357 (n 22; 0.299–0.421) | 6.360 | 22 (11%) | 0.504 (n 22; 0.451–0.577) | 3.521 | 1 (1%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 11; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 10; 1.000–1.000) | 1.000 | 10 (5%) | 0.000 (n 10; 0.000–0.000) | 1.000 | 1 (1%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 13 (7%) | 0.000 (n 200; 0.000–0.000) | 2.000 | 167 (84%) | 0.000 (n 200; 0.000–0.000) | 2.000 | 107 (54%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 20 (10%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 180; 0.000–0.000) | 0.000 | 8 (4%) | 1.000 (n 180; 1.000–1.000) | 2.000 | 180 (90%) | 0.000 (n 180; 0.000–0.000) | 4.000 | 171 (86%) |
| moonshot | 0.000 (n 189; 0.000–0.000) | 0.000 | 11 (6%) | 1.000 (n 188; 0.000–1.000) | 1.000 | 102 (51%) | 0.000 (n 188; 0.000–0.000) | 1.000 | 36 (18%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 105; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 1; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 22; 0.000–0.000) | 0.000 | 14 (7%) | 1.000 (n 22; 1.000–1.000) | 4.000 | 22 (11%) | 0.000 (n 22; 0.000–0.000) | 3.000 | 19 (10%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 11; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 1 (1%) |
| hardware | 0.000 (n 200; 0.000–0.021) | 0.000 | 12 (6%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.095 (n 200; 0.000–1.347) | 1.248 | 125 (63%) |
| **platform** (calibrates) | 0.557 (n 200; 0.092–0.737) | 0.543 | 129 (65%) | 0.105 (n 200; 0.062–0.214) | 0.829 | 88 (44%) | 0.161 (n 200; 0.076–0.296) | 0.232 | 77 (39%) |
| saas | 0.000 (n 180; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 180; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 180; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 189; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 188; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 188; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 105; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 1; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-poach | 0.058 (n 22; 0.000–0.207) | 0.000 | 10 (5%) | 0.000 (n 22; 0.000–0.000) | 0.047 | 0 (0%) | 1.160 (n 22; 0.000–1.323) | 1.277 | 17 (9%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.497 (n 11; 7.116–7.872) | 8.690 | 130 (65%) | 4.351 (n 10; 4.163–4.561) | 6.878 | 11 (6%) | 3.195 (n 10; 3.113–3.248) | 5.686 | 0 (0%) |
| hardware | 5.506 (n 200; 4.761–6.234) | 5.372 | 151 (76%) | 4.833 (n 200; 4.512–5.109) | 5.726 | 103 (52%) | 4.406 (n 200; 4.044–4.606) | 5.301 | 0 (0%) |
| platform | 5.470 (n 200; 4.854–6.077) | 5.426 | 144 (72%) | 5.105 (n 200; 4.685–5.405) | 5.998 | 159 (80%) | 4.927 (n 200; 4.710–5.347) | 7.092 | 129 (65%) |
| saas | 3.914 (n 180; 3.129–4.721) | 3.917 | 34 (17%) | 3.963 (n 180; 3.682–4.148) | 5.085 | 32 (16%) | 4.065 (n 180; 3.814–4.282) | 5.856 | 7 (4%) |
| **moonshot** (calibrates) | 3.466 (n 189; 2.693–4.570) | 3.910 | 49 (25%) | 4.664 (n 188; 4.402–4.987) | 5.175 | 39 (20%) | 4.433 (n 188; 4.267–4.621) | 6.384 | 16 (8%) |
| probe-garage | 0.188 (n 200; 0.171–0.189) | 0.347 | 0 (0%) | 0.094 (n 200; 0.083–0.094) | 0.166 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.171 (n 5; 0.171–0.171) | 0.349 | 0 (0%) | — | 0.136 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 3.305 (n 105; 2.876–4.108) | 3.974 | 9 (5%) | 4.372 (n 1; 4.372–4.372) | 4.573 | 1 (1%) | — | 4.942 | 0 (0%) |
| probe-poach | 23.6 (n 22; 22.0–24.3) | 11.7 | 119 (60%) | 12.8 (n 22; 12.1–13.2) | 17.5 | 22 (11%) | 7.791 (n 22; 7.446–8.141) | 14.2 | 22 (11%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 0.891 | 1.131 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.557 | 0.105 | 0.161 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.466 | 4.664 | 4.433 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 114 | 6 | 94 (82%) | 4 | 91 (80%) | 29% | 79 (69%) |
| moonshot | 27 | 2 | 18 (67%) | 2 | 18 (67%) | 59% | 17 (63%) |
| platform | 117 | 6 | 117 (100%) | 1 | 53 (45%) | 77% | 95 (81%) |
| probe-poach | 12 | 7 | 8 (67%) | 4 | 8 (67%) | 18% | 8 (67%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 48 | 50.5% | legacy 47, dominance 1 | 2573 (2027) |
| hardware | Platform Ecosystem × Open Platform | 51 | 26 | 51.0% | legacy 25, dominance 1 | 2585 (2027) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 22 | 50.0% | legacy 22 | 2565 (2027) |
| hardware | Vertical Integration | 105 | 67 | 63.8% | legacy 67 | 2520 (2026) |
| hardware | Vertical Integration × Open Platform | 49 | 36 | 73.5% | legacy 36 | 2523 (2026) |
| hardware | Vertical Integration × Walled Garden | 56 | 31 | 55.4% | legacy 31 | 2435 (2024) |
| platform | Platform Ecosystem | 200 | 117 | 58.5% | legacy 117 | 2834 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 104 | 58.8% | legacy 104 | 2836 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 13 | 56.5% | legacy 13 | 2817 (2031) |
| saas | Platform Ecosystem | 139 | 105 | 75.5% | marketCap 105 | 3325 (2041) |
| saas | Platform Ecosystem × Open Platform | 15 | 13 | 86.7% | marketCap 13 | 3287 (2040) |
| saas | Platform Ecosystem × Walled Garden | 57 | 41 | 71.9% | marketCap 41 | 3325 (2041) |
| saas | Platform Ecosystem × none | 67 | 51 | 76.1% | marketCap 51 | 3326 (2041) |
| saas | Vertical Integration | 41 | 34 | 82.9% | marketCap 34 | 3313 (2041) |
| saas | Vertical Integration × Open Platform | 11 | 11 | 100.0% | marketCap 11 | 3365 (2042) |
| saas | Vertical Integration × Walled Garden | 15 | 10 | 66.7% | marketCap 10 | 3294 (2041) |
| saas | Vertical Integration × none | 15 | 13 | 86.7% | marketCap 13 | 3339 (2041) |
| saas | none | 20 | 0 | 0.0% | — | — |
| saas | none × none | 20 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 108 | 76 | 70.4% | moonshot 40, dominance 25, legacy 11 | 3156 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 46 | 33 | 71.7% | moonshot 19, dominance 9, legacy 5 | 3167 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 29 | 18 | 62.1% | moonshot 8, dominance 7, legacy 3 | 3160 (2038) |
| moonshot | Platform Ecosystem × none | 33 | 25 | 75.8% | moonshot 13, dominance 9, legacy 3 | 3084 (2037) |
| moonshot | Vertical Integration | 81 | 66 | 81.5% | dominance 25, moonshot 25, legacy 16 | 3049 (2036) |
| moonshot | Vertical Integration × Open Platform | 39 | 30 | 76.9% | dominance 12, moonshot 10, legacy 8 | 3067 (2036) |
| moonshot | Vertical Integration × Walled Garden | 15 | 14 | 93.3% | dominance 7, moonshot 7 | 3165 (2038) |
| moonshot | Vertical Integration × none | 27 | 22 | 81.5% | legacy 8, moonshot 8, dominance 6 | 2943 (2034) |
| moonshot | none | 11 | 0 | 0.0% | — | — |
| moonshot | none × none | 11 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) |
| --- | ---: | ---: | ---: | ---: | ---: |
| random | 107 (54%) | — | 93 (47%) | — | 107 (53.5%, 33 (1978)) |
| naive | 189 (95%) | 4 (2%) | — | 7 (4%) | 189 (94.5%, 352 (1984)) |
| hardware | — | — | — | 85 (100%) | — |
| platform | — | — | — | 83 (100%) | — |
| saas | 20 (33%) | — | — | 41 (67%) | 20 (10.0%, 445 (1986)) |
| moonshot | 12 (21%) | — | — | 46 (79%) | 12 (6.0%, 526 (1988)) |
| probe-garage | — | — | — | 200 (100%) | — |
| probe-notree | 200 (100%) | — | — | — | 200 (100.0%, 269 (1983)) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 170 (1981)) |
| probe-money | 193 (97%) | 7 (4%) | — | — | 158 (79.0%, 631 (1990)) |
| probe-poach | 178 (95%) | — | — | 10 (5%) | 178 (89.0%, 278 (1983)) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 74% (71%) | 17% (17%) | 31% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 26% (30%) | 83% (83%) | 69% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (84%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 55% (55%) | 84% (83%) | 1% (7%) | 40% (42%) | — (52%) | — (0%) | — (8%) | — (44%) | 67% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (73%) | 45% (45%) | 16% (17%) | 99% (94%) | 60% (57%) | — (49%) | — (0%) | — (9%) | — (56%) | 33% (46%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 15% (14%) | 54% (53%) | 82% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 8% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (72%) | 69% (70%) | 21% (21%) | 40% (36%) | 18% (18%) | — (71%) | — (0%) | — (3%) | — (74%) | 58% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 19% (21%) | 63% (65%) | 6% (12%) | 0% (0%) | — (21%) | — (0%) | — (0%) | — (17%) | 33% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (14%) | 58% (53%) | 0% (0%) | 24% (21%) | 46% (41%) | — (44%) | — (0%) | — (0%) | — (49%) | 83% (26%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (3%) | 42% (48%) | 100% (100%) | 76% (70%) | 54% (54%) | — (40%) | — (0%) | — (0%) | — (39%) | 17% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (64%) | 42% (42%) | 72% (66%) | 9% (10%) | 39% (38%) | — (16%) | — (0%) | — (0%) | — (30%) | 42% (23%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 58% (58%) | 28% (34%) | 91% (81%) | 61% (59%) | — (16%) | — (0%) | — (0%) | — (44%) | 58% (33%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 76% (76%) | 100% (100%) | 14% (19%) | 34% (36%) | — (51%) | — (0%) | — (0%) | — (62%) | 67% (40%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (64%) | 24% (25%) | 0% (0%) | 86% (75%) | 66% (62%) | — (21%) | — (0%) | — (0%) | — (18%) | 33% (13%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 63% (56%) | 47% (45%) | — (45%) | — (0%) | — (0%) | — (49%) | 58% (25%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 17% (17%) | 16% (14%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (47%) | 42% (29%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (64%) | 0% (0%) | 83% (83%) | 22% (23%) | 53% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 15% (13%) | 9% (9%) | 85% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (63%) | 100% (100%) | 85% (88%) | 91% (85%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (53%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 52% (51%) | 0% (0%) | 65% (65%) | 25% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 8% (28%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (65%) | 48% (50%) | 100% (100%) | 35% (31%) | 75% (73%) | — (0%) | — (0%) | — (0%) | — (32%) | 92% (32%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (5%) | 0% (0%) | 100% (100%) | 0% (0%) | 61% (57%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 23% (21%) | 0% (0%) | 100% (90%) | 39% (37%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (8%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (5%) | 54% (52%) | 0% (0%) | 19% (19%) | 87% (83%) | — (18%) | — (0%) | — (0%) | — (4%) | 58% (6%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (0%) | 46% (48%) | 57% (57%) | 27% (31%) | 13% (11%) | — (21%) | — (0%) | — (0%) | — (5%) | 42% (5%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (5%) | 47% (47%) | 9% (10%) | 10% (8%) | 89% (84%) | — (0%) | — (0%) | — (0%) | — (0%) | 83% (9%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 36% (35%) | 91% (91%) | 90% (82%) | 11% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 17% (3%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 46% (50%) | 11% (12%) | 37% (36%) | 23% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 42% (6%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (5%) | 54% (50%) | 89% (89%) | 17% (13%) | 44% (43%) | — (0%) | — (0%) | — (0%) | — (0%) | 58% (6%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (12%) | 78% (72%) | 51% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (0%) | 0% (0%) | 89% (88%) | 22% (19%) | 49% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 51% (55%) | 82% (84%) | 14% (12%) | 39% (39%) | — (18%) | — (0%) | — (0%) | — (42%) | 58% (8%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (18%) | 49% (46%) | 18% (17%) | 86% (79%) | 61% (56%) | — (21%) | — (0%) | — (0%) | — (30%) | 42% (6%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 67% (69%) | 41% (42%) | 14% (13%) | 51% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 100% (10%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (5%) | 33% (32%) | 59% (58%) | 86% (77%) | 49% (45%) | — (0%) | — (0%) | — (0%) | — (1%) | 0% (2%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (6%) | 80% (81%) | 15% (10%) | 45% (42%) | 42% (40%) | — (31%) | — (0%) | — (0%) | — (34%) | 83% (8%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 20% (20%) | 85% (90%) | 55% (48%) | 58% (55%) | — (6%) | — (0%) | — (0%) | — (9%) | 17% (3%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 47% (53%) | 52% (53%) | 0% (0%) | 41% (36%) | — (0%) | — (0%) | — (0%) | — (0%) | 67% (7%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (5%) | 52% (47%) | 0% (0%) | 61% (54%) | 59% (58%) | — (0%) | — (0%) | — (0%) | — (0%) | 33% (5%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (1%) | 0% (0%) | 13% (20%) | 82% (76%) | 51% (49%) | — (0%) | — (0%) | — (0%) | — (0%) | 17% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 56% (62%) | 17% (13%) | 45% (42%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 14% (28%) | 72% (63%) | 15% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 12% (29%) | 25% (23%) | 59% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 74% | 1.05 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.01 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 99% | 1.06 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 82% | 1.00 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 69% | 0.99 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 63% | 0.98 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 58% | 1.11 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 72% | 1.09 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 81% | 91% | 1.13 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 75% | 86% | 1.15 |
| Premium (`ds_premium`) | saas (0.60) | 56% | 63% | 1.13 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.04 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 83% | 1.00 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 85% | 1.05 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 65% | 65% | 1.02 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 90% | 100% | 1.11 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 83% | 87% | 1.05 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 57% | 1.00 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 84% | 89% | 1.06 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 91% | 1.01 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 46% | 0.92 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.00 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 72% | 78% | 1.10 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 88% | 89% | 1.02 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 82% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 79% | 86% | 1.10 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 67% | 0.98 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 77% | 86% | 1.11 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 85% | 0.95 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 47% | 0.89 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 54% | 61% | 1.14 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 76% | 82% | 1.08 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 62% | 56% | 0.90 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 63% | 72% | 1.15 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 54% | 59% | 1.11 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/115 | 0/117 | 0/139 | 0/142 | — | — | — | — | 0/12 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/115 | 0/117 | 0/139 | 0/142 | — | — | — | — | 0/12 |
| Research everything | purchasedCount > 121 | naive | — | — | 14/115 **WARN** | 114/117 **WARN** | 139/139 **WARN** | 142/142 **WARN** | — | — | — | — | 12/12 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/115 | 0/117 | 0/139 | 0/142 | — | — | — | — | 0/12 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/115 | 0/117 | 0/139 | 0/142 | — | — | — | — | 0/12 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/115 | 0/117 | 0/139 | 0/142 | — | — | — | — | 0/12 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 12 | 6.0% | **WARN** (Hard decides) |

- WARN hardware: 12% of wins flagged "Research everything"
- WARN platform: 97% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 57.5% | — | OK | no Hard run saved |
| moonshot | 71.0% | — | OK | no Hard run saved |
| platform | 58.5% | — | OK | no Hard run saved |
| saas | 69.5% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 54 | 60.0% |
| hardware | archetype | hardware_premium | 110 | 61 | 55.5% |
| hardware | path | dominance | 68 | 68 | 100.0% |
| hardware | path | marketCap | 132 | 47 | 35.6% |
| hardware | pivoted | no | 68 | 68 | 100.0% |
| hardware | pivoted | yes | 132 | 47 | 35.6% |
| platform | archetype | platform_ads | 200 | 117 | 58.5% |
| platform | path | legacy | 40 | 40 | 100.0% |
| platform | path | marketCap | 160 | 77 | 48.1% |
| platform | pivoted | no | 40 | 40 | 100.0% |
| platform | pivoted | yes | 160 | 77 | 48.1% |
| saas | archetype | enterprise_saas | 200 | 139 | 69.5% |
| saas | path | legacy | 180 | 139 | 77.2% |
| saas | path | marketCap | 20 | 0 | 0.0% |
| saas | pivoted | no | 20 | 0 | 0.0% |
| saas | pivoted | yes | 180 | 139 | 77.2% |
| moonshot | archetype | ai_agi | 89 | 68 | 76.4% |
| moonshot | archetype | ai_scale_fusion | 62 | 38 | 61.3% |
| moonshot | archetype | quantum_hardware | 49 | 36 | 73.5% |
| moonshot | path | marketCap | 188 | 142 | 75.5% |
| moonshot | path | moonshot | 12 | 0 | 0.0% |
| moonshot | pivoted | no | 12 | 0 | 0.0% |
| moonshot | pivoted | yes | 188 | 142 | 75.5% |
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
| probe-poach | archetype | hardware_mass | 101 | 5 | 5.0% |
| probe-poach | archetype | hardware_premium | 99 | 7 | 7.1% |
| probe-poach | path | dominance | 183 | 5 | 2.7% |
| probe-poach | path | marketCap | 17 | 7 | 41.2% |
| probe-poach | pivoted | no | 183 | 5 | 2.7% |
| probe-poach | pivoted | yes | 17 | 7 | 41.2% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.31 | 0.00 | 0.31 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 48% (0.15/yr), recession_hits 28% (0.09/yr), bank_manager_visit 14% (0.04/yr), burnout_wave 3% (0.01/yr), local_paper_story 3% (0.01/yr) |
| naive | 3.81 | 1.17 | 2.64 | 2.46 | 11% / 24% | 0.07 | 0.16 | star_poached 6% (0.16/yr), offsite_request 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.11/yr) |
| hardware | 5.63 | 2.99 | 2.64 | 2.65 | 8% / 14% | 0.06 | 0.21 | star_poached 8% (0.21/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.13/yr), critical_bug 4% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.89 | 2.81 | 3.08 | 3.08 | 7% / 13% | 0.03 | 0.20 | star_poached 6% (0.20/yr), outage_minor 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 4% (0.13/yr), hiring_fair 4% (0.13/yr) |
| saas | 5.71 | 2.88 | 2.83 | 2.82 | 7% / 24% | 0.01 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.60 | 2.68 | 2.92 | 2.92 | 8% / 15% | 0.01 | 0.18 | outage_minor 7% (0.20/yr), star_poached 6% (0.18/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.13/yr), hiring_fair 5% (0.13/yr) |
| probe-garage | 1.32 | 0.00 | 1.32 | 1.33 | 15% / 21% | 0.07 | 0.00 | viral_hit 13% (0.18/yr), critical_bug 12% (0.16/yr), distribution_deal 9% (0.12/yr), bad_review 8% (0.11/yr), platform_policy_change 6% (0.07/yr) |
| probe-notree | 1.66 | 0.00 | 1.66 | 1.64 | 13% / 24% | 0.00 | 0.02 | critical_bug 9% (0.15/yr), viral_hit 8% (0.14/yr), distribution_deal 8% (0.13/yr), era2_dawn 7% (0.12/yr), hiring_fair 7% (0.12/yr) |
| probe-spam | 1.37 | 0.00 | 1.37 | 1.35 | — | 0.01 | 0.00 | critical_bug 12% (0.17/yr), viral_hit 12% (0.16/yr), distribution_deal 10% (0.13/yr), supplier_shortage 9% (0.12/yr), trade_show 7% (0.10/yr) |
| probe-money | 2.81 | 0.55 | 2.25 | 2.23 | 12% / 20% | 0.08 | 0.15 | viral_hit 7% (0.16/yr), star_poached 7% (0.15/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.12/yr) |
| probe-poach | 4.67 | 2.12 | 2.56 | 2.33 | 12% / 16% | 0.07 | 0.28 | star_poached 11% (0.28/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.54 | 2.05 | 2.49 | 2.41 | 9% / 24% | 0.04 | 0.15 | viral_hit 6% (0.16/yr), star_poached 6% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 68% | 15 (1978) · 52% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,596 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 118 (1980) · 94% | 260 (1982) · 65% | 730 (1991) · 6% | 1252 (2001) · 5% | 1992 (2016) · 5% | 2608 (2027) · 5% | 158 | $6,036,471 | $33,569,780 | -$128,206 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 131 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1256 (2002) · 100% | 1851 (2013) · 100% | 2608 (2027) · 63% | 400 | $291,301,172,941 | $4,583,204,617,138 | $2,743,827,127,546 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 71 (1979) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1252 (2001) · 100% | 1803 (2012) · 100% | 2608 (2027) · 83% | 400 | $838,729,404,171 | $11,817,554,823,800 | $4,761,867,048,338 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 232 (1982) · 100% | 260 (1982) · 100% | 730 (1991) · 90% | 1252 (2001) · 90% | 1997 (2016) · 90% | 2608 (2027) · 90% | 400 | $2,501,903,491,869 | $47,558,351,536,826 | $27,486,877,711,402 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 208 (1981) · 100% | 260 (1982) · 100% | 730 (1991) · 95% | 1252 (2001) · 94% | 1900 (2014) · 94% | 2532 (2026) · 94% | 400 | $1,958,111,081,925 | $27,242,690,683,526 | $17,343,699,878,355 |
| probe-garage | — | 4 (1978) · 100% | 649 (1990) · 100% | 260 (1982) · 100% | 730 (1991) · 100% | 1556 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,360,073,735 | $1,031,650,070 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 248 (1982) · 28% | 260 (1982) · 67% | 730 (1991) · 3% | — | — | — | 5 | $213,221 | $1,414,985 | -$3,416 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $7,719 | $268,671 | -$584 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 153 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 53% | 1286 (2002) · 1% | — | — | 42 | $4,104,472 | $32,982,160 | -$126,804 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 73% | 260 (1982) · 63% | 730 (1991) · 11% | 1252 (2001) · 11% | 1773 (2011) · 11% | 2608 (2027) · 9% | 45 | $3,657,719 | $21,101,688 | -$98,356 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5095 | 0 | — |
| naive | 113570 | 0 | — |
| hardware | 6108269 | 0 | — |
| platform | 6030208 | 0 | — |
| saas | 6764593 | 0 | — |
| moonshot | 4974229 | 0 | — |
| probe-garage | 75664 | 0 | — |
| probe-notree | 19864 | 0 | — |
| probe-spam | 22580 | 0 | — |
| probe-money | 119490 | 0 | — |
| probe-poach | 326021 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3587004 ticks in 1778.5 s on 2 worker(s) → 808.4 ms of wall time per game, 2017 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 20.1 | 13.1 | 58.1 | 830.4 |
| naive | 432.4 | 250.7 | 1095.4 | 894.4 |
| hardware | 3598.1 | 3621.1 | 5016.7 | 1211.4 |
| platform | 4155.3 | 4178.8 | 5489.3 | 1336.5 |
| saas | 3706.2 | 4044.1 | 4808.6 | 1208.9 |
| moonshot | 3333.6 | 3330.6 | 4714.9 | 1100.3 |
| probe-garage | 1524.6 | 1462.5 | 2100.9 | 436.2 |
| probe-notree | 105.3 | 93.0 | 200.0 | 378.1 |
| probe-spam | 72.2 | 64.7 | 134.1 | 401.6 |
| probe-money | 389.2 | 393.0 | 712.2 | 514.4 |
| probe-poach | 428.6 | 117.7 | 3161.9 | 789.4 |

