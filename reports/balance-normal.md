# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1 --bots all`
Commit: e31163f (working tree has uncommitted changes) · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `e0952640a3ca5f14` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 57%, moonshot 67%, hardware 68%, saas 71% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: saas 71%; lead over #4 strategy: 13.5 pp | **FAIL** | over 60%: hardware, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 25.5% vs parent hardware 67.5% (42.0 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2985 (n=576 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 108, sold 92 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 425 (1986) | — | — | bankruptcy 163, timeout 33, fired 4 |
| hardware | strategy | 200 | 67.5% (60.7%–73.6%) | 135 / 65 | 2908 (2033) | 2611 (2028) | legacy 135 | timeout 65 |
| platform | strategy | 200 | 57.5% (50.6%–64.1%) | 115 / 85 | 3037 (2036) | 2850 (2032) | legacy 113, dominance 2 | timeout 85 |
| saas | strategy | 200 | 71.0% (64.4%–76.8%) | 142 / 58 | 3396 (2043) | 3339 (2041) | marketCap 141, dominance 1 | timeout 53, bankruptcy 5 |
| moonshot | strategy | 200 | 66.5% (59.7%–72.7%) | 133 / 67 | 3188 (2039) | 3056 (2036) | dominance 53, moonshot 53, legacy 27 | timeout 63, bankruptcy 4 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 289 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 180 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1248 (2001) | — | — | bankruptcy 191, fired 9 |
| probe-poach | probe | 200 | 25.5% (20.0%–32.0%) | 51 / 149 | 316 (1984) | 2629 (2028) | legacy 51 | bankruptcy 133, timeout 16 |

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
| dominance | 56 | 2940 (2034) | moonshot 53, platform 2, saas 1 |
| legacy | 326 | 2793 (2031) | hardware 135, platform 113, probe-poach 51, moonshot 27 |
| marketCap | 141 | 3339 (2041) | saas 141 |
| moonshot | 53 | 3176 (2038) | moonshot 53 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1.2, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 33 | $8,355,664,175,952 | $7,452,782,736,984 | $9,383,371,169,892 | 0 (0.0%) |
| hardware | 130 | $10,975,835,561,550 | $7,511,906,649,118 | $14,036,968,719,155 | 0 (0.0%) |
| platform | 182 | $13,826,278,145,902 | $11,685,195,864,773 | $16,618,582,402,526 | 0 (0.0%) |
| saas | 195 | $52,771,254,748,489 | $51,805,240,148,979 | $53,435,318,548,681 | 141 (70.5%) |
| moonshot | 196 | $28,260,909,046,696 | $23,405,492,656,502 | $34,763,102,614,041 | 0 (0.0%) |
| probe-money | 12 | $246,718,439,241 | $117,591,922,784 | $544,519,433,095 | 0 (0.0%) |
| probe-poach | 43 | $6,503,603,734,489 | $5,329,869,563,253 | $9,185,634,491,309 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.624 (n 36; 0.476–0.713) | 0.000 | 0 (0%) | 0.392 (n 33; 0.312–0.486) | 4.224 | 35 (18%) | 0.195 (n 33; 0.166–0.205) | 3.362 | 0 (0%) |
| hardware | 0.275 (n 200; 0.219–0.330) | 0.319 | 0 (0%) | 0.667 (n 200; 0.559–0.804) | 6.290 | 199 (100%) | 0.813 (n 200; 0.684–1.006) | 6.134 | 86 (43%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.521 (n 200; 0.457–0.742) | 2.153 | 70 (35%) | 0.745 (n 200; 0.619–0.850) | 1.827 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 1.223 (n 195; 1.010–1.435) | 4.054 | 182 (91%) | 1.785 (n 195; 1.607–2.097) | 13.0 | 192 (96%) |
| moonshot | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.514 (n 196; 0.222–0.753) | 0.960 | 37 (19%) | 0.680 (n 196; 0.471–1.210) | 3.595 | 42 (21%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 173; 0.000–0.014) | 0.000 | 0 (0%) | 0.177 (n 68; 0.117–0.260) | 0.629 | 4 (2%) | 0.072 (n 22; 0.046–0.136) | 0.186 | 0 (0%) |
| probe-poach | 0.439 (n 67; 0.363–0.547) | 0.000 | 0 (0%) | 0.367 (n 67; 0.315–0.492) | 6.585 | 67 (34%) | 0.447 (n 67; 0.356–0.555) | 3.566 | 2 (1%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 36; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 33; 1.000–1.000) | 1.000 | 35 (18%) | 0.000 (n 33; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 12 (6%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 179 (90%) | 0.000 (n 200; 0.000–0.000) | 3.000 | 182 (91%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 13 (7%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 0 (0%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 195; 1.000–1.000) | 2.000 | 195 (98%) | 0.000 (n 195; 0.000–0.000) | 4.000 | 193 (97%) |
| moonshot | 0.000 (n 196; 0.000–0.000) | 0.000 | 15 (8%) | 1.000 (n 196; 0.000–1.000) | 1.000 | 107 (54%) | 0.000 (n 196; 0.000–0.000) | 1.000 | 55 (28%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 173; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 68; 0.000–0.000) | 0.000 | 1 (1%) | 0.000 (n 22; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 67; 0.000–0.000) | 0.000 | 38 (19%) | 1.000 (n 67; 1.000–1.000) | 5.000 | 67 (34%) | 0.000 (n 67; 0.000–0.000) | 4.000 | 65 (33%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 36; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 33; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 33; 0.000–0.000) | 0.507 | 18 (9%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 10 (5%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.027 (n 200; 0.000–1.224) | 1.174 | 172 (86%) |
| **platform** (calibrates) | 0.565 (n 200; 0.396–0.732) | 0.688 | 170 (85%) | 0.102 (n 200; 0.064–0.212) | 0.579 | 4 (2%) | 0.145 (n 200; 0.074–0.241) | 0.191 | 57 (28%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 173; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 68; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 22; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.167 (n 67; 0.000–0.387) | 0.000 | 29 (14%) | 0.000 (n 67; 0.000–0.000) | 0.097 | 1 (1%) | 0.003 (n 67; 0.000–1.215) | 1.238 | 53 (27%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 8.226 (n 36; 7.985–8.702) | 10.6 | 165 (83%) | 6.115 (n 33; 5.574–6.300) | 8.145 | 36 (18%) | 5.256 (n 33; 5.042–5.543) | 8.100 | 33 (17%) |
| hardware | 7.486 (n 200; 6.820–8.092) | 7.372 | 199 (100%) | 5.512 (n 200; 5.194–5.876) | 7.219 | 198 (99%) | 5.017 (n 200; 4.776–5.803) | 6.336 | 46 (23%) |
| platform | 6.639 (n 200; 5.879–7.363) | 6.986 | 198 (99%) | 4.815 (n 200; 4.381–5.303) | 7.362 | 200 (100%) | 5.218 (n 200; 4.875–5.532) | 7.355 | 148 (74%) |
| saas | 5.708 (n 195; 4.882–6.270) | 5.875 | 162 (81%) | 4.417 (n 195; 4.103–4.750) | 6.800 | 181 (91%) | 4.854 (n 195; 4.330–5.338) | 7.487 | 148 (74%) |
| **moonshot** (calibrates) | 3.677 (n 196; 3.108–4.948) | 5.030 | 123 (62%) | 7.099 (n 196; 6.666–7.522) | 7.484 | 196 (98%) | 6.887 (n 196; 6.560–7.193) | 10.2 | 196 (98%) |
| probe-garage | 0.212 (n 200; 0.186–0.213) | 0.347 | 0 (0%) | 0.094 (n 200; 0.082–0.094) | 0.174 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.240 (n 20; 0.197–0.363) | 0.386 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.350 (n 173; 3.601–4.981) | 4.664 | 83 (42%) | 4.409 (n 68; 4.037–4.702) | 5.166 | 41 (21%) | 4.740 (n 22; 4.364–4.897) | 5.059 | 0 (0%) |
| probe-poach | 22.7 (n 67; 21.4–24.1) | 17.8 | 154 (77%) | 12.0 (n 67; 11.3–12.6) | 18.4 | 67 (34%) | 7.826 (n 67; 7.083–10.0) | 13.5 | 67 (34%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.223 | 1.785 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.565 | 0.102 | 0.145 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.677 | 7.099 | 6.887 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 135 | 7 | 120 (89%) | 4 | 103 (76%) | 31% | 106 (79%) |
| moonshot | 27 | 2 | 20 (74%) | 2 | 20 (74%) | 53% | 18 (67%) |
| platform | 113 | 5 | 113 (100%) | 1 | 44 (39%) | 78% | 90 (80%) |
| probe-poach | 51 | 7 | 40 (78%) | 3 | 34 (67%) | 32% | 35 (69%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 58 | 61.1% | legacy 58 | 2636 (2028) |
| hardware | Platform Ecosystem × Open Platform | 51 | 34 | 66.7% | legacy 34 | 2675 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 24 | 54.5% | legacy 24 | 2609 (2028) |
| hardware | Vertical Integration | 105 | 77 | 73.3% | legacy 77 | 2591 (2027) |
| hardware | Vertical Integration × Open Platform | 49 | 29 | 59.2% | legacy 29 | 2867 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 48 | 85.7% | legacy 48 | 2482 (2025) |
| platform | Platform Ecosystem | 200 | 115 | 57.5% | legacy 113, dominance 2 | 2850 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 105 | 59.3% | legacy 103, dominance 2 | 2840 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 10 | 43.5% | legacy 10 | 2934 (2034) |
| saas | Platform Ecosystem | 150 | 107 | 71.3% | marketCap 106, dominance 1 | 3351 (2042) |
| saas | Platform Ecosystem × Open Platform | 19 | 18 | 94.7% | marketCap 18 | 3339 (2041) |
| saas | Platform Ecosystem × Walled Garden | 58 | 40 | 69.0% | marketCap 40 | 3320 (2041) |
| saas | Platform Ecosystem × none | 73 | 49 | 67.1% | marketCap 48, dominance 1 | 3363 (2042) |
| saas | Vertical Integration | 45 | 35 | 77.8% | marketCap 35 | 3339 (2041) |
| saas | Vertical Integration × Open Platform | 9 | 6 | 66.7% | marketCap 6 | 3325 (2041) |
| saas | Vertical Integration × Walled Garden | 17 | 13 | 76.5% | marketCap 13 | 3409 (2043) |
| saas | Vertical Integration × none | 19 | 16 | 84.2% | marketCap 16 | 3296 (2041) |
| saas | none | 5 | 0 | 0.0% | — | — |
| saas | none × none | 5 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 110 | 74 | 67.3% | dominance 34, moonshot 29, legacy 11 | 3120 (2037) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 31 | 66.0% | dominance 15, moonshot 12, legacy 4 | 3166 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 19 | 63.3% | dominance 11, moonshot 5, legacy 3 | 3036 (2036) |
| moonshot | Platform Ecosystem × none | 33 | 24 | 72.7% | moonshot 12, dominance 8, legacy 4 | 3150 (2038) |
| moonshot | Vertical Integration | 86 | 59 | 68.6% | moonshot 24, dominance 19, legacy 16 | 3045 (2036) |
| moonshot | Vertical Integration × Open Platform | 42 | 31 | 73.8% | moonshot 12, legacy 11, dominance 8 | 3013 (2035) |
| moonshot | Vertical Integration × Walled Garden | 17 | 5 | 29.4% | moonshot 3, dominance 2 | 3156 (2038) |
| moonshot | Vertical Integration × none | 27 | 23 | 85.2% | dominance 9, moonshot 9, legacy 5 | 3054 (2036) |
| moonshot | none | 4 | 0 | 0.0% | — | — |
| moonshot | none × none | 4 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 108 (54%) | — | 92 (46%) | — | 108 (54.0%, 33 (1978)) | 0 (0%) |
| naive | 163 (82%) | 4 (2%) | — | 33 (17%) | 163 (81.5%, 379 (1985)) | 0 (0%) |
| hardware | — | — | — | 65 (100%) | — | — |
| platform | — | — | — | 85 (100%) | — | — |
| saas | 5 (9%) | — | — | 53 (91%) | 5 (2.5%, 512 (1987)) | 0 (0%) |
| moonshot | 4 (6%) | — | — | 63 (94%) | 4 (2.0%, 533 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 180 (90.0%, 285 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 180 (1981)) | 0 (0%) |
| probe-money | 191 (96%) | 9 (5%) | — | — | 30 (15.0%, 530 (1988)) | 0 (0%) |
| probe-poach | 133 (89%) | — | — | 16 (11%) | 133 (66.5%, 293 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 67% (71%) | 18% (17%) | 35% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (1%) | — (0%) | 100% (100%) | 33% (30%) | 82% (83%) | 65% (67%) | — (100%) | — (0%) | — (2%) | — (100%) | 100% (87%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 56% (55%) | 90% (83%) | 3% (7%) | 42% (42%) | — (52%) | — (0%) | — (10%) | — (44%) | 35% (46%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (89%) | 44% (45%) | 10% (17%) | 97% (94%) | 58% (57%) | — (49%) | — (0%) | — (13%) | — (56%) | 65% (46%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 10% (10%) | 16% (14%) | 52% (53%) | 82% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 8% (6%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (90%) | 69% (70%) | 22% (21%) | 44% (36%) | 18% (18%) | — (71%) | — (0%) | — (3%) | — (74%) | 73% (64%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 21% (21%) | 63% (65%) | 4% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 20% (20%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (9%) | 57% (53%) | 0% (0%) | 25% (23%) | 44% (43%) | — (51%) | — (0%) | — (0%) | — (52%) | 53% (38%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (28%) | 43% (48%) | 100% (100%) | 75% (75%) | 56% (55%) | — (46%) | — (0%) | — (0%) | — (44%) | 47% (30%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (80%) | 43% (42%) | 70% (66%) | 8% (11%) | 39% (37%) | — (24%) | — (0%) | — (0%) | — (36%) | 47% (33%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 57% (58%) | 30% (34%) | 92% (87%) | 61% (62%) | — (32%) | — (0%) | — (0%) | — (57%) | 53% (39%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 75% (76%) | 100% (100%) | 15% (20%) | 36% (37%) | — (47%) | — (0%) | — (0%) | — (70%) | 69% (50%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (80%) | 25% (25%) | 0% (0%) | 85% (79%) | 64% (63%) | — (19%) | — (0%) | — (0%) | — (22%) | 31% (26%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 57% (55%) | 0% (0%) | 63% (58%) | 47% (47%) | — (45%) | — (0%) | — (0%) | — (47%) | 55% (33%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 43% (45%) | 18% (17%) | 17% (16%) | 0% (0%) | — (37%) | — (0%) | — (0%) | — (50%) | 45% (38%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (81%) | 0% (0%) | 82% (83%) | 20% (25%) | 53% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 10% (13%) | 13% (10%) | 82% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (80%) | 100% (100%) | 90% (88%) | 87% (90%) | 18% (19%) | — (0%) | — (0%) | — (0%) | — (91%) | 100% (76%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 47% (51%) | 0% (0%) | 69% (68%) | 26% (27%) | — (0%) | — (0%) | — (0%) | — (46%) | 45% (38%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (82%) | 53% (50%) | 100% (100%) | 31% (31%) | 74% (73%) | — (0%) | — (0%) | — (0%) | — (48%) | 55% (38%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (17%) | 0% (0%) | 100% (100%) | 0% (0%) | 59% (60%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 73% (71%) | 0% (0%) | 100% (98%) | 41% (39%) | — (0%) | — (0%) | — (0%) | — (9%) | 63% (22%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (17%) | 55% (52%) | 0% (0%) | 20% (21%) | 86% (86%) | — (5%) | — (0%) | — (0%) | — (22%) | 47% (17%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (0%) | 45% (48%) | 60% (57%) | 30% (34%) | 14% (13%) | — (7%) | — (0%) | — (0%) | — (18%) | 53% (17%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (17%) | 50% (48%) | 10% (10%) | 10% (9%) | 91% (89%) | — (0%) | — (0%) | — (0%) | — (4%) | 51% (19%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 44% (48%) | 90% (91%) | 90% (89%) | 9% (10%) | — (0%) | — (0%) | — (0%) | — (5%) | 49% (15%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 53% (50%) | 9% (12%) | 37% (38%) | 18% (24%) | — (0%) | — (0%) | — (0%) | — (7%) | 47% (19%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (17%) | 47% (50%) | 91% (89%) | 17% (14%) | 47% (45%) | — (0%) | — (0%) | — (0%) | — (5%) | 53% (15%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 10% (12%) | 78% (78%) | 50% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (17%) | 0% (0%) | 83% (85%) | 22% (20%) | 50% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 55% (55%) | 84% (84%) | 13% (11%) | 46% (39%) | — (13%) | — (0%) | — (0%) | — (48%) | 47% (16%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (40%) | 45% (46%) | 16% (17%) | 87% (87%) | 54% (59%) | — (1%) | — (0%) | — (0%) | — (44%) | 53% (19%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 70% (69%) | 42% (42%) | 15% (14%) | 53% (53%) | — (1%) | — (0%) | — (0%) | — (11%) | 69% (23%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (17%) | 30% (32%) | 58% (58%) | 85% (83%) | 47% (46%) | — (1%) | — (0%) | — (0%) | — (6%) | 31% (11%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (18%) | 78% (81%) | 9% (10%) | 50% (47%) | 38% (40%) | — (7%) | — (0%) | — (0%) | — (62%) | 86% (28%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 22% (20%) | 91% (90%) | 50% (51%) | 62% (59%) | — (5%) | — (0%) | — (0%) | — (14%) | 14% (5%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 53% (53%) | 52% (53%) | 0% (0%) | 37% (37%) | — (0%) | — (0%) | — (0%) | — (6%) | 53% (21%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (17%) | 47% (47%) | 0% (0%) | 60% (57%) | 63% (61%) | — (0%) | — (0%) | — (0%) | — (6%) | 47% (13%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (16%) | 1% (5%) | 18% (20%) | 86% (84%) | 50% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 22% (9%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 60% (68%) | 13% (14%) | 47% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 16% (9%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 13% (26%) | 71% (72%) | 17% (18%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 17% (35%) | 27% (25%) | 59% (55%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 67% | 0.95 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 90% | 1.08 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 82% | 1.00 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 69% | 0.99 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 63% | 0.97 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 57% | 1.09 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 70% | 1.05 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 92% | 1.06 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 79% | 85% | 1.09 |
| Premium (`ds_premium`) | saas (0.60) | 58% | 63% | 1.08 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 43% | 0.95 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 82% | 0.98 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 82% | 1.01 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 68% | 69% | 1.01 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 98% | 100% | 1.03 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 86% | 86% | 1.01 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 60% | 1.05 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 89% | 91% | 1.03 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 90% | 1.00 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 53% | 1.07 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.03 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 78% | 78% | 1.01 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 85% | 83% | 0.99 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 84% | 1.01 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 87% | 87% | 1.00 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 70% | 1.03 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 83% | 85% | 1.02 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 78% | 0.97 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 91% | 1.01 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 53% | 1.01 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 57% | 60% | 1.04 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 84% | 86% | 1.03 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 68% | 60% | 0.89 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 72% | 71% | 0.99 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 55% | 59% | 1.08 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/135 | 0/115 | 0/142 | 0/133 | — | — | — | — | 0/51 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/135 | 0/115 | 0/142 | 0/133 | — | — | — | — | 0/51 |
| Research everything | purchasedCount > 121 | naive | — | — | 135/135 **WARN** | 111/115 **WARN** | 142/142 **WARN** | 133/133 **WARN** | — | — | — | — | 51/51 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/135 | 0/115 | 0/142 | 0/133 | — | — | — | — | 0/51 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/135 | 0/115 | 0/142 | 0/133 | — | — | — | — | 0/51 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/135 | 0/115 | 0/142 | 0/133 | — | — | — | — | 0/51 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 51 | 25.5% | hardware (67.5%; 42.0 pp above) | OK |

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 97% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 67.5% | — | OK | no Hard run saved |
| moonshot | 66.5% | — | OK | no Hard run saved |
| platform | 57.5% | — | OK | no Hard run saved |
| saas | 71.0% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 58 | 64.4% |
| hardware | archetype | hardware_premium | 110 | 77 | 70.0% |
| hardware | path | dominance | 64 | 64 | 100.0% |
| hardware | path | marketCap | 136 | 71 | 52.2% |
| hardware | pivoted | no | 64 | 64 | 100.0% |
| hardware | pivoted | yes | 136 | 71 | 52.2% |
| platform | archetype | platform_ads | 200 | 115 | 57.5% |
| platform | path | legacy | 37 | 37 | 100.0% |
| platform | path | marketCap | 163 | 78 | 47.9% |
| platform | pivoted | no | 37 | 37 | 100.0% |
| platform | pivoted | yes | 163 | 78 | 47.9% |
| saas | archetype | enterprise_saas | 200 | 142 | 71.0% |
| saas | path | legacy | 195 | 142 | 72.8% |
| saas | path | marketCap | 5 | 0 | 0.0% |
| saas | pivoted | no | 5 | 0 | 0.0% |
| saas | pivoted | yes | 195 | 142 | 72.8% |
| moonshot | archetype | ai_agi | 89 | 67 | 75.3% |
| moonshot | archetype | ai_scale_fusion | 62 | 36 | 58.1% |
| moonshot | archetype | quantum_hardware | 49 | 30 | 61.2% |
| moonshot | path | marketCap | 195 | 132 | 67.7% |
| moonshot | path | moonshot | 5 | 1 | 20.0% |
| moonshot | pivoted | no | 5 | 1 | 20.0% |
| moonshot | pivoted | yes | 195 | 132 | 67.7% |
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
| probe-money | path | dominance | 188 | 0 | 0.0% |
| probe-money | path | marketCap | 12 | 0 | 0.0% |
| probe-money | pivoted | no | 188 | 0 | 0.0% |
| probe-money | pivoted | yes | 12 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 23 | 22.8% |
| probe-poach | archetype | hardware_premium | 99 | 28 | 28.3% |
| probe-poach | path | dominance | 157 | 24 | 15.3% |
| probe-poach | path | marketCap | 43 | 27 | 62.8% |
| probe-poach | pivoted | no | 157 | 24 | 15.3% |
| probe-poach | pivoted | yes | 43 | 27 | 62.8% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.46 | 0.00 | 0.46 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 44% (0.20/yr), recession_hits 21% (0.10/yr), bank_manager_visit 12% (0.05/yr), landlord_power_bill 7% (0.03/yr), rival_acquisition_offer 7% (0.03/yr) |
| naive | 4.95 | 2.19 | 2.76 | 2.27 | 11% / 29% | 0.06 | 0.18 | star_poached 6% (0.18/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), offsite_request 5% (0.13/yr), critical_bug 4% (0.11/yr) |
| hardware | 5.64 | 2.94 | 2.69 | 2.69 | 8% / 14% | 0.06 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.82 | 2.77 | 3.05 | 3.03 | 7% / 12% | 0.03 | 0.20 | star_poached 7% (0.20/yr), outage_minor 5% (0.16/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| saas | 5.67 | 2.81 | 2.86 | 2.86 | 7% / 17% | 0.00 | 0.18 | star_poached 6% (0.18/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.47 | 2.49 | 2.98 | 2.99 | 7% / 13% | 0.01 | 0.19 | outage_minor 6% (0.19/yr), star_poached 6% (0.19/yr), viral_hit 5% (0.14/yr), critical_bug 4% (0.13/yr), hiring_fair 4% (0.13/yr) |
| probe-garage | 1.38 | 0.00 | 1.38 | 1.38 | 14% / 23% | 0.09 | 0.00 | critical_bug 13% (0.18/yr), viral_hit 13% (0.17/yr), distribution_deal 8% (0.11/yr), bad_review 7% (0.10/yr), patent_suit 7% (0.09/yr) |
| probe-notree | 1.57 | 0.00 | 1.57 | 1.58 | 16% / 21% | 0.00 | 0.01 | critical_bug 10% (0.15/yr), viral_hit 9% (0.14/yr), supplier_shortage 8% (0.12/yr), era2_dawn 8% (0.12/yr), distribution_deal 7% (0.11/yr) |
| probe-spam | 1.36 | 0.00 | 1.36 | 1.38 | — | 0.00 | 0.00 | critical_bug 12% (0.17/yr), distribution_deal 10% (0.14/yr), viral_hit 10% (0.14/yr), supplier_shortage 9% (0.12/yr), bad_review 8% (0.11/yr) |
| probe-money | 3.59 | 1.25 | 2.34 | 2.32 | 10% / 17% | 0.07 | 0.17 | star_poached 7% (0.17/yr), viral_hit 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 5.51 | 2.84 | 2.68 | 2.52 | 12% / 21% | 0.06 | 0.32 | star_poached 12% (0.32/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.10/yr) |
| all bots | 4.60 | 2.07 | 2.53 | 2.47 | 9% / 29% | 0.04 | 0.16 | star_poached 6% (0.16/yr), viral_hit 6% (0.15/yr), critical_bug 6% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 8 (1978) · 68% | 13 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,653 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 111 (1980) · 99% | 260 (1982) · 85% | 730 (1991) · 18% | 1252 (2001) · 17% | 1953 (2015) · 17% | 2608 (2027) · 17% | 208 | $7,561,886 | $42,825,889 | -$138,423 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 123 (1980) · 100% | 260 (1982) · 100% | 868 (1994) · 100% | 1448 (2005) · 100% | 1981 (2015) · 100% | 2608 (2027) · 67% | 400 | $580,808,740,751 | $9,035,674,070,350 | $4,190,446,211,748 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 69 (1979) · 100% | 260 (1982) · 100% | 850 (1994) · 100% | 1252 (2001) · 100% | 1792 (2012) · 100% | 2608 (2027) · 93% | 400 | $1,006,981,174,862 | $14,584,363,775,342 | $6,602,359,333,922 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 205 (1981) · 100% | 260 (1982) · 100% | 854 (1994) · 98% | 1404 (2004) · 98% | 2087 (2018) · 98% | 2608 (2027) · 98% | 400 | $2,995,661,804,345 | $56,063,244,776,307 | $32,418,237,614,389 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 187 (1981) · 100% | 260 (1982) · 100% | 880 (1994) · 98% | 1357 (2004) · 98% | 1972 (2015) · 98% | 2572 (2027) · 98% | 400 | $2,184,836,792,732 | $30,401,593,974,806 | $18,687,167,607,999 |
| probe-garage | — | 4 (1978) · 100% | 553 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,339,616,893 | $1,008,756,468 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 243 (1982) · 46% | 260 (1982) · 90% | 1043 (1997) · 10% | — | — | — | 5 | $249,486 | $1,604,163 | -$2,874 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 14% | — | — | — | — | 2 | $8,354 | $270,315 | -$629 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 151 (1980) · 100% | 260 (1982) · 100% | 1006 (1997) · 87% | 1565 (2007) · 34% | 2087 (2018) · 11% | 2608 (2027) · 6% | 109 | $146,429,946 | $4,568,810,117 | -$3,683,817 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 83% | 260 (1982) · 81% | 730 (1991) · 34% | 1252 (2001) · 34% | 1773 (2011) · 34% | 2608 (2027) · 22% | 54 | $4,964,761 | $29,298,718 | -$6,540 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5146 | 0 | — |
| naive | 245465 | 0 | — |
| hardware | 5754226 | 0 | — |
| platform | 5384929 | 0 | — |
| saas | 6709727 | 0 | — |
| moonshot | 4712514 | 0 | — |
| probe-garage | 80383 | 0 | — |
| probe-notree | 25834 | 0 | — |
| probe-spam | 23637 | 0 | — |
| probe-money | 520239 | 0 | — |
| probe-poach | 952441 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4008906 ticks in 4685.5 s on 2 worker(s) → 2129.8 ms of wall time per game, 856 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 39.4 | 28.9 | 103.5 | 1614.8 |
| naive | 1865.2 | 641.2 | 8589.3 | 2082.0 |
| hardware | 10936.6 | 10787.7 | 16214.0 | 3679.2 |
| platform | 12960.2 | 12838.1 | 17114.6 | 4147.7 |
| saas | 9896.2 | 7182.4 | 16504.9 | 2988.6 |
| moonshot | 5152.4 | 5199.1 | 6929.1 | 1636.7 |
| probe-garage | 2557.4 | 2494.4 | 3377.6 | 731.7 |
| probe-notree | 231.4 | 171.2 | 705.9 | 606.8 |
| probe-spam | 124.5 | 113.3 | 216.0 | 634.5 |
| probe-money | 1348.2 | 1126.1 | 3496.1 | 985.7 |
| probe-poach | 1690.4 | 256.8 | 6237.1 | 1499.6 |

