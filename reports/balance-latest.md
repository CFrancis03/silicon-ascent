# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1 --bots all`
Commit: e31163f (working tree has uncommitted changes) · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `01c71977ee7d20e0` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 51%, moonshot 52%, saas 59%, hardware 64% | **FAIL (marginal)** | 3 in band; tightest group: 3 bot(s), spread 7.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: hardware 64%; lead over #4 strategy: 12.5 pp | **FAIL** | over 60%: hardware; probe(s) winning ≥ 5%: probe-poach 14.5% vs parent hardware 63.5% (49.0 pp below; needs ≥ 15): ok |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3051 (n=479 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 114, sold 86 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 384 (1985) | — | — | bankruptcy 171, fired 16, timeout 13 |
| hardware | strategy | 200 | 63.5% (56.6%–69.9%) | 127 / 73 | 3007 (2035) | 2706 (2029) | legacy 127 | timeout 72, bankruptcy 1 |
| platform | strategy | 200 | 51.0% (44.1%–57.8%) | 102 / 98 | 3461 (2044) | 2842 (2032) | legacy 102 | timeout 98 |
| saas | strategy | 200 | 58.5% (51.6%–65.1%) | 117 / 83 | 3391 (2042) | 3339 (2041) | marketCap 117 | timeout 60, bankruptcy 23 |
| moonshot | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3285 (2040) | 3169 (2038) | moonshot 48, legacy 27, dominance 26, marketCap 3 | timeout 90, bankruptcy 6 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 306 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 166 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1129 (1999) | — | — | bankruptcy 184, fired 16 |
| probe-poach | probe | 200 | 14.5% (10.3%–20.0%) | 29 / 171 | 293 (1983) | 2600 (2027) | legacy 29 | bankruptcy 148, timeout 22, fired 1 |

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
| dominance | 26 | 3125 (2037) | moonshot 26 |
| legacy | 285 | 2835 (2032) | hardware 127, platform 102, probe-poach 29, moonshot 27 |
| marketCap | 120 | 3342 (2042) | saas 117, moonshot 3 |
| moonshot | 48 | 3187 (2039) | moonshot 48 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 14 | $5,435,164,960,306 | $4,393,487,232,227 | $7,221,595,544,649 | 0 (0.0%) |
| hardware | 145 | $7,429,115,685,528 | $5,945,403,663,487 | $10,417,134,989,332 | 0 (0.0%) |
| platform | 177 | $11,691,504,486,677 | $10,174,576,795,737 | $13,909,292,634,197 | 0 (0.0%) |
| saas | 177 | $43,914,751,393,516 | $41,579,192,561,689 | $44,923,539,792,314 | 117 (58.5%) |
| moonshot | 194 | $26,542,662,715,133 | $21,805,556,588,637 | $33,174,378,778,730 | 3 (1.5%) |
| probe-money | 4 | $108,782,275,025 | $69,830,594,047 | $237,783,103,617 | 0 (0.0%) |
| probe-poach | 37 | $6,175,121,806,841 | $4,893,793,942,801 | $7,612,829,835,500 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.516 (n 21; 0.446–1.089) | 0.000 | 0 (0%) | 0.256 (n 14; 0.246–0.274) | 2.140 | 7 (4%) | 0.143 (n 14; 0.123–0.153) | 2.422 | 0 (0%) |
| hardware | 0.246 (n 199; 0.205–0.291) | 0.320 | 0 (0%) | 0.546 (n 199; 0.457–0.685) | 5.672 | 198 (99%) | 0.708 (n 199; 0.571–0.807) | 5.818 | 57 (28%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.543 (n 200; 0.449–0.802) | 2.084 | 48 (24%) | 0.481 (n 200; 0.431–0.664) | 1.833 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 1.136 (n 177; 0.927–1.282) | 4.217 | 155 (78%) | 1.769 (n 177; 1.522–2.073) | 11.8 | 175 (88%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.522 (n 194; 0.290–0.735) | 1.015 | 35 (18%) | 0.696 (n 194; 0.413–1.181) | 3.821 | 40 (20%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.015) | 0.000 | 0 (0%) | 0.132 (n 46; 0.053–0.206) | 0.658 | 2 (1%) | 0.052 (n 10; 0.039–0.074) | 0.071 | 0 (0%) |
| probe-poach | 0.441 (n 52; 0.319–0.560) | 0.000 | 0 (0%) | 0.307 (n 52; 0.262–0.389) | 5.648 | 52 (26%) | 0.298 (n 52; 0.266–0.323) | 2.473 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 21; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 14; 1.000–1.000) | 1.000 | 14 (7%) | 0.000 (n 14; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 199; 0.000–0.000) | 0.000 | 3 (2%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 72 (36%) | 0.000 (n 199; 0.000–0.000) | 2.000 | 134 (67%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 15 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 177; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 177; 1.000–1.000) | 1.000 | 177 (89%) | 0.000 (n 177; 0.000–0.000) | 4.000 | 170 (85%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 10 (5%) | 1.000 (n 194; 0.000–1.000) | 1.000 | 106 (53%) | 0.000 (n 194; 0.000–0.000) | 1.000 | 52 (26%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 46; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 52; 0.000–0.000) | 0.000 | 10 (5%) | 0.000 (n 52; 0.000–1.000) | 3.000 | 52 (26%) | 0.000 (n 52; 0.000–0.000) | 2.000 | 37 (19%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 21; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 14; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 14; 0.000–0.000) | 0.000 | 1 (1%) |
| hardware | 0.000 (n 199; 0.000–0.000) | 0.000 | 9 (5%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 1.103 (n 199; 0.000–1.304) | 1.243 | 140 (70%) |
| **platform** (calibrates) | 0.695 (n 200; 0.511–0.835) | 0.767 | 188 (94%) | 0.112 (n 200; 0.068–0.204) | 0.605 | 22 (11%) | 0.178 (n 200; 0.099–0.311) | 0.228 | 73 (37%) |
| saas | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 46; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 52; 0.000–0.193) | 0.000 | 4 (2%) | 0.000 (n 52; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 52; 0.000–0.823) | 0.000 | 23 (12%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.296 (n 21; 7.028–7.632) | 11.3 | 126 (63%) | 4.991 (n 14; 4.854–5.064) | 7.781 | 21 (11%) | 4.488 (n 14; 4.426–4.649) | 7.502 | 14 (7%) |
| hardware | 8.113 (n 199; 7.378–8.789) | 8.066 | 200 (100%) | 6.127 (n 199; 5.742–6.515) | 7.641 | 199 (100%) | 4.934 (n 199; 4.390–5.935) | 6.693 | 75 (38%) |
| platform | 7.243 (n 200; 6.520–7.867) | 7.627 | 199 (100%) | 4.969 (n 200; 4.585–5.386) | 7.963 | 200 (100%) | 5.383 (n 200; 4.939–5.881) | 7.687 | 187 (94%) |
| saas | 5.941 (n 177; 5.109–6.500) | 5.981 | 158 (79%) | 4.547 (n 177; 4.259–4.782) | 7.093 | 172 (86%) | 5.047 (n 177; 4.660–5.425) | 7.883 | 163 (82%) |
| **moonshot** (calibrates) | 4.805 (n 195; 3.747–5.659) | 6.063 | 170 (85%) | 7.791 (n 194; 7.351–8.225) | 8.164 | 194 (97%) | 7.364 (n 194; 7.092–7.693) | 11.1 | 194 (97%) |
| probe-garage | 0.105 (n 200; 0.104–0.208) | 0.343 | 0 (0%) | 0.093 (n 200; 0.082–0.093) | 0.171 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.097 | 0 (0%) |
| probe-notree | 0.275 (n 40; 0.239–0.405) | 0.351 | 0 (0%) | — | 0.148 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 5.005 (n 117; 4.291–5.810) | 5.343 | 140 (70%) | 5.047 (n 46; 4.712–5.236) | 5.646 | 55 (28%) | 4.321 (n 10; 3.289–4.897) | 4.980 | 0 (0%) |
| probe-poach | 22.7 (n 52; 21.5–23.8) | 19.2 | 124 (62%) | 12.1 (n 52; 11.5–12.5) | 20.0 | 52 (26%) | 7.763 (n 52; 7.271–10.2) | 13.7 | 52 (26%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.136 | 1.769 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.695 | 0.112 | 0.178 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.805 | 7.791 | 7.364 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 127 | 6 | 104 (82%) | 3 | 97 (76%) | 32% | 93 (73%) |
| moonshot | 27 | 2 | 18 (67%) | 2 | 17 (63%) | 58% | 18 (67%) |
| platform | 102 | 6 | 102 (100%) | 2 | 54 (53%) | 74% | 83 (81%) |
| probe-poach | 29 | 8 | 29 (100%) | 4 | 24 (83%) | 28% | 27 (93%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 63 | 66.3% | legacy 63 | 2695 (2029) |
| hardware | Platform Ecosystem × Open Platform | 51 | 40 | 78.4% | legacy 40 | 2689 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 23 | 52.3% | legacy 23 | 2736 (2030) |
| hardware | Vertical Integration | 105 | 64 | 61.0% | legacy 64 | 2755 (2030) |
| hardware | Vertical Integration × Open Platform | 49 | 28 | 57.1% | legacy 28 | 2861 (2032) |
| hardware | Vertical Integration × Walled Garden | 55 | 36 | 65.5% | legacy 36 | 2559 (2027) |
| hardware | Vertical Integration × none | 1 | 0 | 0.0% | — | — |
| platform | Platform Ecosystem | 200 | 102 | 51.0% | legacy 102 | 2842 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 91 | 51.4% | legacy 91 | 2843 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 11 | 47.8% | legacy 11 | 2836 (2032) |
| saas | Platform Ecosystem | 135 | 90 | 66.7% | marketCap 90 | 3339 (2041) |
| saas | Platform Ecosystem × Open Platform | 16 | 11 | 68.8% | marketCap 11 | 3287 (2040) |
| saas | Platform Ecosystem × Walled Garden | 50 | 29 | 58.0% | marketCap 29 | 3313 (2041) |
| saas | Platform Ecosystem × none | 69 | 50 | 72.5% | marketCap 50 | 3363 (2042) |
| saas | Vertical Integration | 42 | 27 | 64.3% | marketCap 27 | 3373 (2042) |
| saas | Vertical Integration × Open Platform | 9 | 6 | 66.7% | marketCap 6 | 3290 (2041) |
| saas | Vertical Integration × Walled Garden | 13 | 7 | 53.8% | marketCap 7 | 3326 (2041) |
| saas | Vertical Integration × none | 20 | 14 | 70.0% | marketCap 14 | 3416 (2043) |
| saas | none | 23 | 0 | 0.0% | — | — |
| saas | none × none | 23 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 110 | 56 | 50.9% | moonshot 23, dominance 19, legacy 12, marketCap 2 | 3182 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 24 | 51.1% | dominance 9, moonshot 9, legacy 5, marketCap 1 | 3169 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 15 | 50.0% | moonshot 6, legacy 5, dominance 3, marketCap 1 | 3212 (2039) |
| moonshot | Platform Ecosystem × none | 33 | 17 | 51.5% | moonshot 8, dominance 7, legacy 2 | 3167 (2038) |
| moonshot | Vertical Integration | 85 | 48 | 56.5% | moonshot 25, legacy 15, dominance 7, marketCap 1 | 3150 (2038) |
| moonshot | Vertical Integration × Open Platform | 41 | 24 | 58.5% | moonshot 11, legacy 9, dominance 4 | 3119 (2037) |
| moonshot | Vertical Integration × Walled Garden | 17 | 7 | 41.2% | moonshot 5, dominance 2 | 3191 (2039) |
| moonshot | Vertical Integration × none | 27 | 17 | 63.0% | moonshot 9, legacy 6, dominance 1, marketCap 1 | 3140 (2038) |
| moonshot | none | 5 | 0 | 0.0% | — | — |
| moonshot | none × none | 5 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 114 (57%) | — | 86 (43%) | — | 114 (57.0%, 29 (1978)) | 0 (0%) |
| naive | 171 (86%) | 16 (8%) | — | 13 (7%) | 171 (85.5%, 361 (1984)) | 0 (0%) |
| hardware | 1 (1%) | — | — | 72 (99%) | 1 (0.5%, 407 (1985)) | 0 (0%) |
| platform | — | — | — | 98 (100%) | — | — |
| saas | 23 (28%) | — | — | 60 (72%) | 23 (11.5%, 453 (1986)) | 0 (0%) |
| moonshot | 6 (6%) | — | — | 90 (94%) | 6 (3.0%, 505 (1987)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 160 (80.0%, 291 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 166 (1981)) | 0 (0%) |
| probe-money | 184 (92%) | 16 (8%) | — | — | 84 (42.0%, 498 (1987)) | 0 (0%) |
| probe-poach | 148 (87%) | 1 (1%) | — | 22 (13%) | 148 (74.0%, 276 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 70% (71%) | 19% (17%) | 37% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 30% (30%) | 81% (83%) | 63% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (81%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 54% (55%) | 90% (83%) | 5% (7%) | 33% (42%) | — (52%) | — (0%) | — (1%) | — (44%) | 59% (44%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (72%) | 46% (45%) | 10% (17%) | 95% (94%) | 67% (57%) | — (49%) | — (0%) | — (2%) | — (56%) | 41% (40%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 15% (14%) | 59% (53%) | 79% (82%) | — (5%) | — (0%) | — (0%) | — (9%) | 0% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (72%) | 67% (70%) | 20% (21%) | 39% (36%) | 21% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 83% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 21% (21%) | 66% (65%) | 2% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 17% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (12%) | 50% (53%) | 0% (0%) | 23% (21%) | 46% (43%) | — (28%) | — (0%) | — (0%) | — (49%) | 62% (27%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (6%) | 50% (48%) | 100% (100%) | 77% (68%) | 54% (55%) | — (25%) | — (0%) | — (0%) | — (36%) | 38% (23%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (61%) | 45% (42%) | 71% (66%) | 8% (10%) | 34% (38%) | — (1%) | — (0%) | — (0%) | — (28%) | 45% (21%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 55% (57%) | 29% (34%) | 92% (79%) | 66% (61%) | — (0%) | — (0%) | — (0%) | — (42%) | 55% (28%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 72% (75%) | 100% (100%) | 11% (19%) | 37% (38%) | — (23%) | — (0%) | — (0%) | — (55%) | 72% (37%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (61%) | 28% (25%) | 0% (0%) | 89% (72%) | 63% (62%) | — (8%) | — (0%) | — (0%) | — (22%) | 28% (15%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 60% (53%) | 43% (45%) | — (0%) | — (0%) | — (0%) | — (45%) | 41% (26%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 17% (17%) | 15% (14%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (41%) | 59% (21%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (62%) | 0% (0%) | 83% (83%) | 25% (23%) | 57% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 13% (9%) | 87% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (61%) | 100% (100%) | 88% (88%) | 87% (81%) | 13% (19%) | — (0%) | — (0%) | — (0%) | — (51%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 49% (51%) | 0% (0%) | 69% (63%) | 21% (27%) | — (0%) | — (0%) | — (0%) | — (31%) | 62% (33%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (63%) | 51% (50%) | 100% (100%) | 31% (28%) | 79% (72%) | — (0%) | — (0%) | — (0%) | — (30%) | 38% (25%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (7%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (59%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 69% (70%) | 0% (0%) | 100% (89%) | 38% (38%) | — (0%) | — (0%) | — (0%) | — (4%) | 59% (16%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (3%) | 54% (52%) | 0% (0%) | 21% (19%) | 86% (85%) | — (0%) | — (0%) | — (0%) | — (12%) | 62% (14%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (4%) | 46% (48%) | 54% (57%) | 24% (31%) | 14% (13%) | — (0%) | — (0%) | — (0%) | — (12%) | 38% (13%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (7%) | 50% (47%) | 9% (10%) | 9% (9%) | 91% (87%) | — (0%) | — (0%) | — (0%) | — (1%) | 62% (18%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (1%) | 39% (45%) | 88% (89%) | 91% (80%) | 9% (10%) | — (0%) | — (0%) | — (0%) | — (1%) | 38% (8%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 46% (50%) | 11% (12%) | 31% (32%) | 21% (24%) | — (0%) | — (0%) | — (0%) | — (3%) | 21% (11%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (7%) | 54% (50%) | 89% (89%) | 15% (13%) | 46% (44%) | — (0%) | — (0%) | — (0%) | — (2%) | 79% (16%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 6% (10%) | 79% (70%) | 47% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (6%) | 0% (0%) | 68% (77%) | 21% (18%) | 53% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 56% (54%) | 80% (84%) | 13% (11%) | 35% (39%) | — (0%) | — (0%) | — (0%) | — (38%) | 45% (15%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (21%) | 44% (46%) | 20% (17%) | 87% (78%) | 65% (59%) | — (0%) | — (0%) | — (0%) | — (33%) | 55% (12%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 69% (68%) | 43% (42%) | 11% (14%) | 45% (52%) | — (0%) | — (0%) | — (0%) | — (4%) | 66% (17%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (7%) | 31% (32%) | 57% (58%) | 89% (75%) | 55% (45%) | — (0%) | — (0%) | — (0%) | — (2%) | 34% (9%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (11%) | 78% (80%) | 8% (10%) | 45% (39%) | 41% (41%) | — (0%) | — (0%) | — (0%) | — (38%) | 83% (23%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 22% (20%) | 92% (90%) | 55% (50%) | 59% (56%) | — (0%) | — (0%) | — (0%) | — (7%) | 17% (4%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 50% (53%) | 0% (0%) | 39% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 59% (16%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (7%) | 47% (46%) | 0% (0%) | 62% (52%) | 61% (60%) | — (0%) | — (0%) | — (0%) | — (3%) | 41% (11%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (7%) | 0% (2%) | 14% (19%) | 81% (75%) | 52% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 59% (67%) | 15% (12%) | 44% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 12% (30%) | 68% (61%) | 18% (19%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 14% (33%) | 26% (22%) | 51% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 70% | 0.99 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 90% | 1.09 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 95% | 1.01 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 67% | 0.96 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 66% | 1.02 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 50% | 0.96 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 71% | 1.07 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 79% | 92% | 1.18 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 72% | 89% | 1.23 |
| Premium (`ds_premium`) | saas (0.60) | 53% | 60% | 1.13 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.05 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 83% | 1.00 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 87% | 1.09 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 63% | 69% | 1.10 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 89% | 100% | 1.13 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 85% | 86% | 1.01 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 54% | 0.95 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 87% | 91% | 1.05 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 89% | 88% | 0.99 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 46% | 0.94 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.01 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 70% | 79% | 1.12 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 77% | 68% | 0.88 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 80% | 0.96 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 78% | 87% | 1.12 |
| Monolith (`sw_monolith`) | hardware (0.70) | 68% | 69% | 1.01 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 75% | 89% | 1.19 |
| Craft (`ds_craft`) | hardware (0.80) | 80% | 78% | 0.97 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 92% | 1.02 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.97 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 52% | 62% | 1.20 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 75% | 81% | 1.08 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 67% | 59% | 0.88 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 61% | 68% | 1.13 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 54% | 51% | 0.95 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/127 | 0/102 | 0/117 | 0/104 | — | — | — | — | 0/29 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/127 | 0/102 | 0/117 | 0/104 | — | — | — | — | 0/29 |
| Research everything | purchasedCount > 121 | naive | — | — | 125/127 **WARN** | 88/102 **WARN** | 117/117 **WARN** | 104/104 **WARN** | — | — | — | — | 29/29 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/127 | 0/102 | 0/117 | 0/104 | — | — | — | — | 0/29 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/127 | 0/102 | 0/117 | 0/104 | — | — | — | — | 0/29 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/127 | 0/102 | 0/117 | 0/104 | — | — | — | — | 0/29 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 29 | 14.5% | hardware (63.5%; 49.0 pp above) | OK |

- WARN hardware: 98% of wins flagged "Research everything"
- WARN platform: 86% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 63.5% | NO DATA | no Normal run saved |
| moonshot | — | 52.0% | NO DATA | no Normal run saved |
| platform | — | 51.0% | NO DATA | no Normal run saved |
| saas | — | 58.5% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 60 | 66.7% |
| hardware | archetype | hardware_premium | 110 | 67 | 60.9% |
| hardware | path | dominance | 54 | 53 | 98.1% |
| hardware | path | marketCap | 146 | 74 | 50.7% |
| hardware | pivoted | no | 54 | 53 | 98.1% |
| hardware | pivoted | yes | 146 | 74 | 50.7% |
| platform | archetype | platform_ads | 200 | 102 | 51.0% |
| platform | path | legacy | 28 | 28 | 100.0% |
| platform | path | marketCap | 172 | 74 | 43.0% |
| platform | pivoted | no | 28 | 28 | 100.0% |
| platform | pivoted | yes | 172 | 74 | 43.0% |
| saas | archetype | enterprise_saas | 200 | 117 | 58.5% |
| saas | path | legacy | 177 | 117 | 66.1% |
| saas | path | marketCap | 23 | 0 | 0.0% |
| saas | pivoted | no | 23 | 0 | 0.0% |
| saas | pivoted | yes | 177 | 117 | 66.1% |
| moonshot | archetype | ai_agi | 89 | 51 | 57.3% |
| moonshot | archetype | ai_scale_fusion | 62 | 22 | 35.5% |
| moonshot | archetype | quantum_hardware | 49 | 31 | 63.3% |
| moonshot | path | marketCap | 194 | 104 | 53.6% |
| moonshot | path | moonshot | 6 | 0 | 0.0% |
| moonshot | pivoted | no | 6 | 0 | 0.0% |
| moonshot | pivoted | yes | 194 | 104 | 53.6% |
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
| probe-money | path | dominance | 196 | 0 | 0.0% |
| probe-money | path | marketCap | 4 | 0 | 0.0% |
| probe-money | pivoted | no | 196 | 0 | 0.0% |
| probe-money | pivoted | yes | 4 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 17 | 16.8% |
| probe-poach | archetype | hardware_premium | 99 | 12 | 12.1% |
| probe-poach | path | dominance | 162 | 14 | 8.6% |
| probe-poach | path | marketCap | 38 | 15 | 39.5% |
| probe-poach | pivoted | no | 162 | 14 | 8.6% |
| probe-poach | pivoted | yes | 38 | 15 | 39.5% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.44 | 0.00 | 0.44 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 42% (0.18/yr), recession_hits 29% (0.13/yr), burnout_wave 11% (0.05/yr), bank_manager_visit 5% (0.02/yr), rival_acquisition_offer 5% (0.02/yr) |
| naive | 4.24 | 1.47 | 2.78 | 2.36 | 12% / 21% | 0.08 | 0.21 | star_poached 8% (0.21/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.13/yr), offsite_request 5% (0.13/yr), critical_bug 4% (0.12/yr) |
| hardware | 5.82 | 2.97 | 2.86 | 2.86 | 9% / 16% | 0.08 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| platform | 6.06 | 2.82 | 3.24 | 3.23 | 8% / 12% | 0.04 | 0.24 | star_poached 8% (0.24/yr), outage_minor 5% (0.17/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.13/yr) |
| saas | 5.82 | 2.78 | 3.04 | 3.04 | 8% / 20% | 0.02 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.79 | 2.59 | 3.21 | 3.20 | 8% / 22% | 0.01 | 0.23 | star_poached 7% (0.23/yr), outage_minor 7% (0.21/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), outage_major 4% (0.13/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.46 | 14% / 24% | 0.12 | 0.00 | critical_bug 13% (0.20/yr), viral_hit 12% (0.18/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr), bad_review 8% (0.11/yr) |
| probe-notree | 1.67 | 0.00 | 1.67 | 1.69 | 14% / 22% | 0.00 | 0.01 | critical_bug 10% (0.16/yr), viral_hit 9% (0.15/yr), supplier_shortage 7% (0.13/yr), distribution_deal 7% (0.11/yr), bad_review 6% (0.11/yr) |
| probe-spam | 1.48 | 0.00 | 1.48 | 1.42 | — | 0.00 | 0.01 | critical_bug 14% (0.21/yr), supplier_shortage 10% (0.14/yr), viral_hit 10% (0.14/yr), distribution_deal 9% (0.13/yr), bad_review 8% (0.12/yr) |
| probe-money | 3.37 | 0.91 | 2.46 | 2.44 | 11% / 21% | 0.09 | 0.20 | star_poached 8% (0.20/yr), viral_hit 7% (0.17/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), distribution_deal 4% (0.11/yr) |
| probe-poach | 5.55 | 2.70 | 2.85 | 2.50 | 13% / 22% | 0.09 | 0.37 | star_poached 13% (0.37/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.13/yr) |
| all bots | 4.72 | 2.03 | 2.69 | 2.57 | 9% / 24% | 0.06 | 0.19 | star_poached 7% (0.19/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 66% | 15 (1978) · 53% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,616 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 121 (1980) · 95% | 260 (1982) · 63% | 730 (1991) · 11% | 1267 (2002) · 7% | 2023 (2016) · 7% | 2608 (2027) · 7% | 173 | $6,572,095 | $33,395,374 | -$73,343 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 100% | 260 (1982) · 100% | 911 (1995) · 100% | 1530 (2007) · 100% | 2059 (2017) · 100% | 2608 (2027) · 74% | 400 | $449,165,489,588 | $7,043,009,626,685 | $3,768,328,654,176 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 855 (1994) · 100% | 1286 (2002) · 100% | 1862 (2013) · 100% | 2608 (2027) · 89% | 400 | $878,837,282,492 | $12,112,021,226,229 | $6,917,491,495,941 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 205 (1981) · 100% | 260 (1982) · 100% | 895 (1995) · 89% | 1465 (2006) · 89% | 2087 (2018) · 89% | 2608 (2027) · 89% | 400 | $2,454,879,133,675 | $46,299,926,590,209 | $26,381,067,963,173 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 182 (1981) · 100% | 260 (1982) · 100% | 895 (1995) · 98% | 1385 (2004) · 97% | 2001 (2016) · 97% | 2603 (2027) · 97% | 400 | $2,233,402,187,338 | $28,229,556,321,711 | $19,814,528,744,818 |
| probe-garage | — | 4 (1978) · 100% | 753 (1992) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,310,008,146 | $981,418,751 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 248 (1982) · 32% | 260 (1982) · 91% | 1043 (1997) · 20% | — | — | — | 4 | $202,147 | $1,208,340 | -$2,012 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 9% | — | — | — | — | 2 | $7,999 | $259,487 | -$651 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 157 (1981) · 100% | 260 (1982) · 100% | 990 (1996) · 59% | 1565 (2007) · 23% | 2087 (2018) · 5% | 2608 (2027) · 2% | 88 | $74,541,344 | $2,028,081,591 | -$1,079,308 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 155 (1980) · 75% | 260 (1982) · 73% | 730 (1991) · 26% | 1252 (2001) · 26% | 1773 (2011) · 26% | 2608 (2027) · 19% | 51 | $4,367,111 | $27,506,866 | -$4,172 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4827 | 0 | — |
| naive | 148212 | 0 | — |
| hardware | 5939511 | 0 | — |
| platform | 5765434 | 0 | — |
| saas | 6145252 | 0 | — |
| moonshot | 4987418 | 0 | — |
| probe-garage | 84076 | 0 | — |
| probe-notree | 29076 | 0 | — |
| probe-spam | 21255 | 0 | — |
| probe-money | 298783 | 0 | — |
| probe-poach | 743391 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3842047 ticks in 4634.5 s on 2 worker(s) → 2106.6 ms of wall time per game, 829 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 38.9 | 30.1 | 99.8 | 1718.4 |
| naive | 1133.2 | 534.1 | 6928.9 | 1980.2 |
| hardware | 11079.8 | 10863.4 | 15893.8 | 3682.5 |
| platform | 13685.5 | 13799.7 | 17961.3 | 4315.3 |
| saas | 9316.9 | 6971.0 | 17033.1 | 3054.9 |
| moonshot | 5467.8 | 5524.0 | 6833.4 | 1699.2 |
| probe-garage | 2562.1 | 2485.9 | 3415.8 | 733.1 |
| probe-notree | 280.5 | 194.7 | 746.0 | 587.3 |
| probe-spam | 111.6 | 103.3 | 195.9 | 617.1 |
| probe-money | 966.1 | 853.5 | 1992.9 | 926.8 |
| probe-poach | 1638.8 | 236.4 | 6843.0 | 1686.5 |

