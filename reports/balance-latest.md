# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1 --bots all`
Commit: 8a55579 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `ddb508cd9789eec5` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 44%, moonshot 51%, saas 58%, hardware 60% | **FAIL (marginal)** | 4 in band; tightest group: 3 bot(s), spread 14.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; no probe ≥ 5% | top: hardware 60%; lead over #4 strategy: 16.0 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 14% |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3112 (n=450 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 114, sold 86 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 384 (1985) | — | — | bankruptcy 171, fired 18, timeout 11 |
| hardware | strategy | 200 | 59.5% (52.6%–66.1%) | 119 / 81 | 3217 (2039) | 2688 (2029) | legacy 119 | timeout 80, bankruptcy 1 |
| platform | strategy | 200 | 43.5% (36.8%–50.4%) | 87 / 113 | 3495 (2044) | 2846 (2032) | legacy 87 | timeout 113 |
| saas | strategy | 200 | 58.0% (51.1%–64.6%) | 116 / 84 | 3376 (2042) | 3339 (2041) | marketCap 116 | timeout 61, bankruptcy 23 |
| moonshot | strategy | 200 | 50.5% (43.6%–57.4%) | 101 / 99 | 3349 (2042) | 3167 (2038) | moonshot 48, dominance 27, legacy 23, marketCap 3 | timeout 93, bankruptcy 6 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 306 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 166 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1129 (1999) | — | — | bankruptcy 184, fired 16 |
| probe-poach | probe | 200 | 13.5% (9.4%–18.9%) | 27 / 173 | 293 (1983) | 2601 (2027) | legacy 27 | bankruptcy 148, timeout 24, fired 1 |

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
| dominance | 27 | 3129 (2037) | moonshot 27 |
| legacy | 256 | 2835 (2032) | hardware 119, platform 87, probe-poach 27, moonshot 23 |
| marketCap | 119 | 3339 (2041) | saas 116, moonshot 3 |
| moonshot | 48 | 3186 (2039) | moonshot 48 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 14 | $5,554,118,424,166 | $4,396,989,573,782 | $7,225,244,886,083 | 0 (0.0%) |
| hardware | 148 | $7,698,826,186,389 | $6,151,703,154,665 | $10,673,678,040,653 | 0 (0.0%) |
| platform | 178 | $12,288,454,028,280 | $10,737,358,527,969 | $14,379,391,524,658 | 0 (0.0%) |
| saas | 177 | $43,876,423,460,717 | $40,103,242,997,568 | $44,546,929,169,497 | 116 (58.0%) |
| moonshot | 194 | $26,630,966,827,037 | $22,021,533,667,509 | $33,400,912,729,678 | 3 (1.5%) |
| probe-money | 3 | $139,433,496,771 | $92,116,992,961 | $336,222,920,718 | 0 (0.0%) |
| probe-poach | 38 | $6,940,706,684,790 | $4,724,300,863,586 | $8,158,874,995,764 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.516 (n 21; 0.446–1.089) | 0.000 | 0 (0%) | 0.256 (n 14; 0.246–0.274) | 2.140 | 7 (4%) | 0.143 (n 14; 0.123–0.153) | 2.423 | 0 (0%) |
| hardware | 0.246 (n 199; 0.205–0.291) | 0.320 | 0 (0%) | 0.546 (n 199; 0.457–0.685) | 5.672 | 198 (99%) | 0.705 (n 199; 0.603–0.805) | 5.836 | 57 (28%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.541 (n 200; 0.449–0.804) | 2.084 | 48 (24%) | 0.489 (n 200; 0.439–0.664) | 1.832 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 1.136 (n 177; 0.927–1.282) | 4.217 | 155 (78%) | 1.769 (n 177; 1.522–2.073) | 11.8 | 175 (88%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.522 (n 194; 0.290–0.735) | 1.015 | 35 (18%) | 0.696 (n 194; 0.413–1.181) | 3.821 | 40 (20%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.015) | 0.000 | 0 (0%) | 0.132 (n 46; 0.053–0.206) | 0.658 | 2 (1%) | 0.053 (n 9; 0.047–0.076) | 0.071 | 0 (0%) |
| probe-poach | 0.441 (n 52; 0.319–0.560) | 0.000 | 0 (0%) | 0.307 (n 52; 0.262–0.389) | 5.648 | 52 (26%) | 0.305 (n 52; 0.270–0.330) | 2.478 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 21; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 14; 1.000–1.000) | 1.000 | 14 (7%) | 0.000 (n 14; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 199; 0.000–0.000) | 0.000 | 3 (2%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 72 (36%) | 0.000 (n 199; 0.000–0.000) | 2.000 | 131 (66%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 15 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 177; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 177; 1.000–1.000) | 1.000 | 177 (89%) | 0.000 (n 177; 0.000–0.000) | 4.000 | 170 (85%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 10 (5%) | 1.000 (n 194; 0.000–1.000) | 1.000 | 106 (53%) | 0.000 (n 194; 0.000–0.000) | 1.000 | 52 (26%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 46; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 9; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 52; 0.000–0.000) | 0.000 | 10 (5%) | 0.000 (n 52; 0.000–1.000) | 3.000 | 52 (26%) | 0.000 (n 52; 0.000–0.000) | 2.000 | 37 (19%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 21; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 14; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 14; 0.000–0.000) | 0.000 | 1 (1%) |
| hardware | 0.000 (n 199; 0.000–0.000) | 0.000 | 9 (5%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 1.048 (n 199; 0.000–1.270) | 1.222 | 139 (70%) |
| **platform** (calibrates) | 0.676 (n 200; 0.497–0.819) | 0.751 | 188 (94%) | 0.109 (n 200; 0.066–0.199) | 0.589 | 19 (10%) | 0.179 (n 200; 0.095–0.305) | 0.225 | 67 (34%) |
| saas | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 46; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 9; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 52; 0.000–0.189) | 0.000 | 4 (2%) | 0.000 (n 52; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 52; 0.000–0.949) | 0.000 | 23 (12%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.296 (n 21; 7.028–7.632) | 11.3 | 126 (63%) | 4.991 (n 14; 4.854–5.064) | 7.781 | 21 (11%) | 4.488 (n 14; 4.426–4.649) | 7.502 | 14 (7%) |
| hardware | 8.113 (n 199; 7.378–8.789) | 8.066 | 200 (100%) | 6.127 (n 199; 5.742–6.515) | 7.641 | 199 (100%) | 4.949 (n 199; 4.330–5.942) | 6.693 | 74 (37%) |
| platform | 7.243 (n 200; 6.520–7.867) | 7.627 | 199 (100%) | 4.969 (n 200; 4.587–5.386) | 7.963 | 200 (100%) | 5.381 (n 200; 4.915–5.881) | 7.696 | 188 (94%) |
| saas | 5.941 (n 177; 5.109–6.500) | 5.981 | 158 (79%) | 4.547 (n 177; 4.259–4.782) | 7.093 | 172 (86%) | 5.047 (n 177; 4.660–5.425) | 7.883 | 163 (82%) |
| **moonshot** (calibrates) | 4.805 (n 195; 3.747–5.659) | 6.063 | 170 (85%) | 7.791 (n 194; 7.351–8.225) | 8.164 | 194 (97%) | 7.364 (n 194; 7.092–7.693) | 11.1 | 194 (97%) |
| probe-garage | 0.105 (n 200; 0.104–0.208) | 0.343 | 0 (0%) | 0.093 (n 200; 0.082–0.093) | 0.171 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.097 | 0 (0%) |
| probe-notree | 0.275 (n 40; 0.239–0.405) | 0.351 | 0 (0%) | — | 0.148 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 5.005 (n 117; 4.291–5.810) | 5.343 | 140 (70%) | 5.047 (n 46; 4.712–5.236) | 5.646 | 55 (28%) | 4.468 (n 9; 3.603–5.028) | 4.980 | 0 (0%) |
| probe-poach | 22.7 (n 52; 21.5–23.8) | 19.2 | 124 (62%) | 12.1 (n 52; 11.5–12.5) | 20.0 | 52 (26%) | 7.763 (n 52; 7.271–10.2) | 13.7 | 52 (26%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.136 | 1.769 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.676 | 0.109 | 0.179 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.805 | 7.791 | 7.364 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 119 | 6 | 99 (83%) | 3 | 96 (81%) | 30% | 91 (76%) |
| moonshot | 23 | 2 | 16 (70%) | 2 | 16 (70%) | 58% | 16 (70%) |
| platform | 87 | 6 | 87 (100%) | 2 | 44 (51%) | 75% | 76 (87%) |
| probe-poach | 27 | 8 | 27 (100%) | 4 | 22 (81%) | 32% | 26 (96%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 64 | 67.4% | legacy 64 | 2732 (2030) |
| hardware | Platform Ecosystem × Open Platform | 51 | 40 | 78.4% | legacy 40 | 2719 (2030) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 24 | 54.5% | legacy 24 | 2737 (2030) |
| hardware | Vertical Integration | 105 | 55 | 52.4% | legacy 55 | 2658 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 23 | 46.9% | legacy 23 | 2893 (2033) |
| hardware | Vertical Integration × Walled Garden | 55 | 32 | 58.2% | legacy 32 | 2578 (2027) |
| hardware | Vertical Integration × none | 1 | 0 | 0.0% | — | — |
| platform | Platform Ecosystem | 200 | 87 | 43.5% | legacy 87 | 2846 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 77 | 43.5% | legacy 77 | 2854 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 10 | 43.5% | legacy 10 | 2807 (2031) |
| saas | Platform Ecosystem | 135 | 87 | 64.4% | marketCap 87 | 3338 (2041) |
| saas | Platform Ecosystem × Open Platform | 16 | 11 | 68.8% | marketCap 11 | 3326 (2041) |
| saas | Platform Ecosystem × Walled Garden | 51 | 31 | 60.8% | marketCap 31 | 3313 (2041) |
| saas | Platform Ecosystem × none | 68 | 45 | 66.2% | marketCap 45 | 3339 (2041) |
| saas | Vertical Integration | 42 | 29 | 69.0% | marketCap 29 | 3339 (2041) |
| saas | Vertical Integration × Open Platform | 9 | 6 | 66.7% | marketCap 6 | 3283 (2040) |
| saas | Vertical Integration × Walled Garden | 13 | 7 | 53.8% | marketCap 7 | 3326 (2041) |
| saas | Vertical Integration × none | 20 | 16 | 80.0% | marketCap 16 | 3423 (2043) |
| saas | none | 23 | 0 | 0.0% | — | — |
| saas | none × none | 23 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 110 | 55 | 50.0% | moonshot 22, dominance 19, legacy 12, marketCap 2 | 3181 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 24 | 51.1% | dominance 9, moonshot 9, legacy 5, marketCap 1 | 3169 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 14 | 46.7% | legacy 5, moonshot 5, dominance 3, marketCap 1 | 3199 (2039) |
| moonshot | Platform Ecosystem × none | 33 | 17 | 51.5% | moonshot 8, dominance 7, legacy 2 | 3167 (2038) |
| moonshot | Vertical Integration | 85 | 46 | 54.1% | moonshot 26, legacy 11, dominance 8, marketCap 1 | 3160 (2038) |
| moonshot | Vertical Integration × Open Platform | 42 | 23 | 54.8% | moonshot 11, legacy 7, dominance 5 | 3121 (2037) |
| moonshot | Vertical Integration × Walled Garden | 17 | 7 | 41.2% | moonshot 5, dominance 2 | 3191 (2039) |
| moonshot | Vertical Integration × none | 26 | 16 | 61.5% | moonshot 10, legacy 4, dominance 1, marketCap 1 | 3160 (2038) |
| moonshot | none | 5 | 0 | 0.0% | — | — |
| moonshot | none × none | 5 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 114 (57%) | — | 86 (43%) | — | 114 (57.0%, 29 (1978)) | 0 (0%) |
| naive | 171 (86%) | 18 (9%) | — | 11 (6%) | 171 (85.5%, 361 (1984)) | 0 (0%) |
| hardware | 1 (1%) | — | — | 80 (99%) | 1 (0.5%, 407 (1985)) | 0 (0%) |
| platform | — | — | — | 113 (100%) | — | — |
| saas | 23 (27%) | — | — | 61 (73%) | 23 (11.5%, 453 (1986)) | 0 (0%) |
| moonshot | 6 (6%) | — | — | 93 (94%) | 6 (3.0%, 505 (1987)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 160 (80.0%, 291 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 166 (1981)) | 0 (0%) |
| probe-money | 184 (92%) | 16 (8%) | — | — | 84 (42.0%, 498 (1987)) | 0 (0%) |
| probe-poach | 148 (86%) | 1 (1%) | — | 24 (14%) | 148 (74.0%, 276 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 20% (17%) | 36% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 80% (83%) | 64% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (81%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 56% (55%) | 87% (83%) | 6% (7%) | 33% (42%) | — (52%) | — (0%) | — (1%) | — (44%) | 59% (44%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (72%) | 44% (45%) | 13% (17%) | 94% (94%) | 67% (57%) | — (49%) | — (0%) | — (2%) | — (56%) | 41% (40%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 16% (14%) | 58% (53%) | 78% (82%) | — (5%) | — (0%) | — (0%) | — (9%) | 0% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (72%) | 71% (70%) | 18% (21%) | 40% (36%) | 22% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 89% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 18% (21%) | 66% (65%) | 3% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 11% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (12%) | 46% (53%) | 0% (0%) | 25% (21%) | 46% (43%) | — (28%) | — (0%) | — (0%) | — (49%) | 59% (27%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (6%) | 54% (48%) | 100% (100%) | 75% (68%) | 54% (55%) | — (25%) | — (0%) | — (0%) | — (36%) | 41% (23%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (61%) | 45% (42%) | 68% (66%) | 8% (10%) | 32% (38%) | — (1%) | — (0%) | — (0%) | — (28%) | 48% (21%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 55% (57%) | 32% (34%) | 92% (79%) | 68% (61%) | — (0%) | — (0%) | — (0%) | — (42%) | 52% (28%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 73% (75%) | 100% (100%) | 9% (19%) | 39% (38%) | — (23%) | — (0%) | — (0%) | — (55%) | 74% (37%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (61%) | 27% (25%) | 0% (0%) | 91% (72%) | 61% (62%) | — (8%) | — (0%) | — (0%) | — (22%) | 26% (15%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 60% (53%) | 46% (45%) | — (0%) | — (0%) | — (0%) | — (45%) | 41% (26%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 18% (17%) | 16% (14%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (41%) | 59% (21%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (62%) | 0% (0%) | 82% (83%) | 24% (23%) | 54% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 14% (13%) | 14% (9%) | 86% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (61%) | 100% (100%) | 86% (88%) | 86% (81%) | 14% (19%) | — (0%) | — (0%) | — (0%) | — (51%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 50% (51%) | 0% (0%) | 68% (63%) | 20% (27%) | — (0%) | — (0%) | — (0%) | — (31%) | 67% (33%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (63%) | 50% (50%) | 100% (100%) | 32% (28%) | 80% (72%) | — (0%) | — (0%) | — (0%) | — (30%) | 33% (25%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (7%) | 0% (0%) | 100% (100%) | 0% (0%) | 60% (59%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 67% (70%) | 0% (0%) | 100% (89%) | 40% (38%) | — (0%) | — (0%) | — (0%) | — (4%) | 67% (16%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (3%) | 56% (52%) | 0% (0%) | 18% (19%) | 85% (85%) | — (0%) | — (0%) | — (0%) | — (12%) | 67% (14%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (4%) | 44% (48%) | 54% (57%) | 26% (31%) | 15% (13%) | — (0%) | — (0%) | — (0%) | — (12%) | 33% (13%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (7%) | 51% (47%) | 9% (10%) | 9% (9%) | 91% (87%) | — (0%) | — (0%) | — (0%) | — (1%) | 59% (18%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (1%) | 34% (43%) | 85% (88%) | 91% (80%) | 9% (10%) | — (0%) | — (0%) | — (0%) | — (1%) | 41% (8%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 47% (50%) | 11% (12%) | 33% (32%) | 21% (24%) | — (0%) | — (0%) | — (0%) | — (3%) | 15% (11%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (7%) | 53% (50%) | 89% (89%) | 15% (13%) | 47% (45%) | — (0%) | — (0%) | — (0%) | — (2%) | 85% (16%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 5% (10%) | 81% (70%) | 47% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (5%) | 0% (0%) | 74% (81%) | 18% (18%) | 53% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 53% (54%) | 82% (84%) | 14% (11%) | 36% (39%) | — (0%) | — (0%) | — (0%) | — (38%) | 37% (15%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (21%) | 47% (46%) | 18% (17%) | 86% (78%) | 64% (59%) | — (0%) | — (0%) | — (0%) | — (33%) | 63% (12%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 71% (68%) | 39% (42%) | 10% (14%) | 45% (52%) | — (0%) | — (0%) | — (0%) | — (4%) | 63% (17%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (7%) | 29% (32%) | 61% (58%) | 90% (75%) | 55% (45%) | — (0%) | — (0%) | — (0%) | — (2%) | 37% (9%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (11%) | 80% (80%) | 7% (10%) | 46% (39%) | 41% (41%) | — (0%) | — (0%) | — (0%) | — (38%) | 85% (23%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 20% (20%) | 93% (90%) | 54% (50%) | 59% (56%) | — (0%) | — (0%) | — (0%) | — (7%) | 15% (4%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 50% (52%) | 52% (53%) | 0% (0%) | 39% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 56% (16%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (7%) | 49% (47%) | 0% (0%) | 62% (52%) | 61% (60%) | — (0%) | — (0%) | — (0%) | — (2%) | 44% (11%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (6%) | 0% (3%) | 16% (18%) | 84% (75%) | 52% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 54% (69%) | 13% (12%) | 45% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 9% (32%) | 68% (60%) | 19% (19%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 16% (35%) | 27% (22%) | 53% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 87% | 1.05 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 94% | 1.00 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 78% | 0.95 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.03 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 66% | 1.02 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 46% | 0.88 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 68% | 1.03 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 79% | 92% | 1.18 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 72% | 91% | 1.26 |
| Premium (`ds_premium`) | saas (0.60) | 53% | 60% | 1.14 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.05 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 82% | 0.98 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 86% | 1.08 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 63% | 68% | 1.08 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 89% | 100% | 1.13 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 85% | 85% | 1.01 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 54% | 0.95 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 87% | 91% | 1.05 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 88% | 85% | 0.97 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 47% | 0.95 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.00 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 70% | 81% | 1.16 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 81% | 74% | 0.91 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 82% | 0.98 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 78% | 86% | 1.11 |
| Monolith (`sw_monolith`) | hardware (0.70) | 68% | 71% | 1.04 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 75% | 90% | 1.20 |
| Craft (`ds_craft`) | hardware (0.80) | 80% | 80% | 1.00 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 93% | 1.03 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 52% | 50% | 0.95 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 52% | 62% | 1.19 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 75% | 84% | 1.11 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 69% | 54% | 0.78 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 60% | 68% | 1.14 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 54% | 53% | 1.00 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/119 | 0/87 | 0/116 | 0/101 | — | — | — | — | 0/27 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/119 | 0/87 | 0/116 | 0/101 | — | — | — | — | 0/27 |
| Research everything | purchasedCount > 121 | naive | — | — | 118/119 **WARN** | 73/87 **WARN** | 116/116 **WARN** | 101/101 **WARN** | — | — | — | — | 27/27 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/119 | 0/87 | 0/116 | 0/101 | — | — | — | — | 0/27 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/119 | 0/87 | 0/116 | 0/101 | — | — | — | — | 0/27 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/119 | 0/87 | 0/116 | 0/101 | — | — | — | — | 0/27 |

| Probe | Finished runs | Wins | Win rate | Status |
| --- | ---: | ---: | ---: | --- |
| probe-garage | 200 | 0 | 0.0% | OK |
| probe-notree | 200 | 0 | 0.0% | OK |
| probe-spam | 200 | 0 | 0.0% | OK |
| probe-money | 200 | 0 | 0.0% | OK |
| probe-poach | 200 | 27 | 13.5% | **FAIL** |

- WARN hardware: 99% of wins flagged "Research everything"
- WARN platform: 84% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 59.5% | NO DATA | no Normal run saved |
| moonshot | — | 50.5% | NO DATA | no Normal run saved |
| platform | — | 43.5% | NO DATA | no Normal run saved |
| saas | — | 58.0% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 56 | 62.2% |
| hardware | archetype | hardware_premium | 110 | 63 | 57.3% |
| hardware | path | dominance | 48 | 47 | 97.9% |
| hardware | path | marketCap | 152 | 72 | 47.4% |
| hardware | pivoted | no | 48 | 47 | 97.9% |
| hardware | pivoted | yes | 152 | 72 | 47.4% |
| platform | archetype | platform_ads | 200 | 87 | 43.5% |
| platform | path | legacy | 29 | 29 | 100.0% |
| platform | path | marketCap | 171 | 58 | 33.9% |
| platform | pivoted | no | 29 | 29 | 100.0% |
| platform | pivoted | yes | 171 | 58 | 33.9% |
| saas | archetype | enterprise_saas | 200 | 116 | 58.0% |
| saas | path | legacy | 177 | 116 | 65.5% |
| saas | path | marketCap | 23 | 0 | 0.0% |
| saas | pivoted | no | 23 | 0 | 0.0% |
| saas | pivoted | yes | 177 | 116 | 65.5% |
| moonshot | archetype | ai_agi | 89 | 51 | 57.3% |
| moonshot | archetype | ai_scale_fusion | 62 | 23 | 37.1% |
| moonshot | archetype | quantum_hardware | 49 | 27 | 55.1% |
| moonshot | path | marketCap | 194 | 101 | 52.1% |
| moonshot | path | moonshot | 6 | 0 | 0.0% |
| moonshot | pivoted | no | 6 | 0 | 0.0% |
| moonshot | pivoted | yes | 194 | 101 | 52.1% |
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
| probe-money | path | dominance | 197 | 0 | 0.0% |
| probe-money | path | marketCap | 3 | 0 | 0.0% |
| probe-money | pivoted | no | 197 | 0 | 0.0% |
| probe-money | pivoted | yes | 3 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 16 | 15.8% |
| probe-poach | archetype | hardware_premium | 99 | 11 | 11.1% |
| probe-poach | path | dominance | 161 | 13 | 8.1% |
| probe-poach | path | marketCap | 39 | 14 | 35.9% |
| probe-poach | pivoted | no | 161 | 13 | 8.1% |
| probe-poach | pivoted | yes | 39 | 14 | 35.9% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.44 | 0.00 | 0.44 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 42% (0.18/yr), recession_hits 29% (0.13/yr), burnout_wave 11% (0.05/yr), bank_manager_visit 5% (0.02/yr), rival_acquisition_offer 5% (0.02/yr) |
| naive | 4.22 | 1.44 | 2.78 | 2.36 | 12% / 21% | 0.08 | 0.21 | star_poached 8% (0.21/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.13/yr), offsite_request 5% (0.13/yr), critical_bug 4% (0.12/yr) |
| hardware | 5.85 | 2.98 | 2.86 | 2.86 | 9% / 15% | 0.08 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| platform | 6.10 | 2.84 | 3.26 | 3.25 | 8% / 13% | 0.04 | 0.24 | star_poached 7% (0.24/yr), outage_minor 5% (0.17/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 5.82 | 2.78 | 3.04 | 3.04 | 8% / 20% | 0.02 | 0.23 | star_poached 7% (0.23/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.80 | 2.59 | 3.20 | 3.20 | 8% / 22% | 0.01 | 0.23 | star_poached 7% (0.23/yr), outage_minor 7% (0.21/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), outage_major 4% (0.13/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.46 | 14% / 24% | 0.12 | 0.00 | critical_bug 13% (0.20/yr), viral_hit 12% (0.17/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr), bad_review 8% (0.11/yr) |
| probe-notree | 1.67 | 0.00 | 1.67 | 1.69 | 14% / 22% | 0.00 | 0.01 | critical_bug 10% (0.16/yr), viral_hit 9% (0.15/yr), supplier_shortage 7% (0.13/yr), distribution_deal 7% (0.11/yr), bad_review 6% (0.11/yr) |
| probe-spam | 1.48 | 0.00 | 1.48 | 1.42 | — | 0.00 | 0.01 | critical_bug 14% (0.21/yr), supplier_shortage 10% (0.14/yr), viral_hit 10% (0.14/yr), distribution_deal 9% (0.13/yr), bad_review 8% (0.12/yr) |
| probe-money | 3.36 | 0.91 | 2.45 | 2.44 | 11% / 21% | 0.09 | 0.20 | star_poached 8% (0.20/yr), viral_hit 7% (0.17/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), distribution_deal 4% (0.11/yr) |
| probe-poach | 5.56 | 2.72 | 2.84 | 2.50 | 13% / 19% | 0.09 | 0.36 | star_poached 13% (0.36/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.13/yr) |
| all bots | 4.74 | 2.05 | 2.69 | 2.56 | 9% / 24% | 0.06 | 0.19 | star_poached 7% (0.19/yr), critical_bug 6% (0.16/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 66% | 15 (1978) · 53% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,616 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 121 (1980) · 95% | 260 (1982) · 63% | 730 (1991) · 11% | 1267 (2002) · 7% | 2023 (2016) · 7% | 2608 (2027) · 7% | 173 | $6,572,095 | $33,395,374 | -$73,343 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 100% | 260 (1982) · 100% | 911 (1995) · 100% | 1530 (2007) · 100% | 2066 (2017) · 100% | 2608 (2027) · 76% | 400 | $496,347,987,665 | $7,686,266,006,342 | $4,647,354,218,849 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 855 (1994) · 100% | 1286 (2002) · 100% | 1864 (2013) · 100% | 2608 (2027) · 90% | 400 | $900,072,110,995 | $12,771,656,757,699 | $8,453,024,561,091 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 205 (1981) · 100% | 260 (1982) · 100% | 895 (1995) · 89% | 1465 (2006) · 89% | 2087 (2018) · 89% | 2608 (2027) · 89% | 400 | $2,434,694,899,289 | $46,371,354,365,515 | $26,270,584,098,636 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 182 (1981) · 100% | 260 (1982) · 100% | 895 (1995) · 98% | 1385 (2004) · 97% | 2001 (2016) · 97% | 2603 (2027) · 97% | 400 | $2,249,494,124,394 | $28,374,609,026,838 | $20,279,771,880,589 |
| probe-garage | — | 4 (1978) · 100% | 753 (1992) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,398,050,662 | $1,070,575,601 |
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
| naive | 146860 | 0 | — |
| hardware | 6139183 | 0 | — |
| platform | 5984237 | 0 | — |
| saas | 6144456 | 0 | — |
| moonshot | 5028436 | 0 | — |
| probe-garage | 83846 | 0 | — |
| probe-notree | 29076 | 0 | — |
| probe-spam | 21255 | 0 | — |
| probe-money | 297502 | 0 | — |
| probe-poach | 755599 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3863826 ticks in 3313.4 s on 2 worker(s) → 1506.1 ms of wall time per game, 1166 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 33.0 | 27.8 | 80.4 | 1459.0 |
| naive | 926.3 | 465.3 | 5853.6 | 1633.5 |
| hardware | 6425.9 | 6526.3 | 8991.3 | 2100.0 |
| platform | 7607.1 | 7621.5 | 9997.4 | 2363.7 |
| saas | 6082.0 | 6667.8 | 8473.4 | 1995.4 |
| moonshot | 5342.0 | 5427.4 | 6808.0 | 1655.6 |
| probe-garage | 2679.2 | 2655.3 | 3437.9 | 766.6 |
| probe-notree | 411.2 | 282.4 | 1081.8 | 861.1 |
| probe-spam | 175.1 | 159.2 | 323.4 | 968.3 |
| probe-money | 1248.2 | 1142.0 | 2620.2 | 1199.4 |
| probe-poach | 2152.1 | 289.1 | 9136.5 | 2190.3 |

