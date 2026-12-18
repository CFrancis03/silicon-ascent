# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 4728454 · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `6e5d8a81a7b511ed` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 45%, saas 54%, hardware 55%, moonshot 57% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 12.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: moonshot 57%; lead over #4 strategy: 12.5 pp | **PASS** | probe(s) winning ≥ 5%: probe-poach 15.5% vs parent hardware 54.5% (39.0 pp below; needs ≥ 15): ok |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3096 (n=451 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 113, sold 87 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 440 (1986) | — | — | bankruptcy 165, fired 23, timeout 12 |
| hardware | strategy | 200 | 54.5% (47.6%–61.3%) | 109 / 91 | 3294 (2041) | 2777 (2031) | legacy 108, dominance 1 | timeout 90, bankruptcy 1 |
| platform | strategy | 200 | 44.5% (37.8%–51.4%) | 89 / 111 | 3495 (2044) | 2894 (2033) | legacy 89 | timeout 111 |
| saas | strategy | 200 | 54.0% (47.1%–60.8%) | 108 / 92 | 3429 (2043) | 3352 (2042) | marketCap 108 | timeout 79, bankruptcy 13 |
| moonshot | strategy | 200 | 57.0% (50.1%–63.7%) | 114 / 86 | 3205 (2039) | 3139 (2038) | dominance 41, moonshot 41, legacy 30, marketCap 2 | timeout 81, bankruptcy 5 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 298 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 185 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1168 (2000) | — | — | bankruptcy 186, fired 14 |
| probe-poach | probe | 200 | 15.5% (11.1%–21.2%) | 31 / 169 | 284 (1983) | 2491 (2025) | legacy 31 | bankruptcy 141, timeout 28 |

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
| dominance | 42 | 3116 (2037) | moonshot 41, hardware 1 |
| legacy | 258 | 2853 (2032) | hardware 108, platform 89, probe-poach 31, moonshot 30 |
| marketCap | 110 | 3352 (2042) | saas 108, moonshot 2 |
| moonshot | 41 | 3179 (2038) | moonshot 41 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 15 | $6,443,560,877,208 | $2,714,566,460,493 | $6,964,548,354,536 | 0 (0.0%) |
| hardware | 169 | $8,315,955,873,477 | $6,296,763,180,713 | $11,336,480,494,037 | 0 (0.0%) |
| platform | 178 | $12,486,583,124,667 | $10,775,492,933,659 | $14,008,817,601,614 | 0 (0.0%) |
| saas | 187 | $43,850,953,721,926 | $39,805,549,240,810 | $44,438,392,553,678 | 108 (54.0%) |
| moonshot | 195 | $26,326,399,212,003 | $21,516,211,476,018 | $31,495,578,948,018 | 2 (1.0%) |
| probe-money | 7 | $310,475,206,668 | $102,695,201,757 | $391,047,716,696 | 0 (0.0%) |
| probe-poach | 38 | $7,506,629,928,321 | $6,265,468,040,737 | $9,743,761,321,420 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.871 (n 24; 0.438–1.553) | 0.000 | 0 (0%) | 0.291 (n 15; 0.262–0.322) | 2.209 | 9 (5%) | 0.144 (n 15; 0.131–0.160) | 2.672 | 0 (0%) |
| hardware | 0.248 (n 199; 0.199–0.285) | 0.325 | 0 (0%) | 0.585 (n 199; 0.487–0.673) | 5.960 | 199 (100%) | 0.711 (n 199; 0.591–0.827) | 5.902 | 59 (30%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.570 (n 200; 0.462–0.873) | 1.961 | 36 (18%) | 0.475 (n 200; 0.393–0.572) | 1.870 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 1.146 (n 187; 0.922–1.263) | 3.993 | 172 (86%) | 1.731 (n 187; 1.475–1.999) | 12.0 | 184 (92%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.528 (n 195; 0.292–0.731) | 1.081 | 37 (19%) | 0.714 (n 195; 0.452–1.197) | 3.370 | 30 (15%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 48; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 13; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | 0.000 (n 1; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 131; 0.000–0.014) | 0.000 | 0 (0%) | 0.160 (n 45; 0.105–0.254) | 0.529 | 1 (1%) | 0.089 (n 10; 0.062–0.116) | 0.094 | 0 (0%) |
| probe-poach | 0.398 (n 59; 0.295–0.556) | 0.000 | 0 (0%) | 0.308 (n 59; 0.271–0.359) | 5.884 | 59 (30%) | 0.316 (n 59; 0.264–0.355) | 2.308 | 2 (1%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 24; 0.000–0.000) | 0.000 | 1 (1%) | 1.000 (n 15; 1.000–1.000) | 1.000 | 17 (9%) | 0.000 (n 15; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 199; 0.000–0.000) | 0.000 | 6 (3%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 71 (36%) | 0.000 (n 199; 0.000–0.000) | 2.000 | 134 (67%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 17 (9%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 187; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 187; 1.000–1.000) | 2.000 | 187 (94%) | 0.000 (n 187; 0.000–0.000) | 4.000 | 177 (89%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 10 (5%) | 1.000 (n 195; 0.000–1.000) | 1.000 | 108 (54%) | 0.000 (n 195; 0.000–0.000) | 1.000 | 53 (27%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 48; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 13; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | 0.000 (n 1; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 131; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 45; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 59; 0.000–0.000) | 0.000 | 6 (3%) | 1.000 (n 59; 0.000–1.000) | 3.000 | 59 (30%) | 0.000 (n 59; 0.000–0.000) | 2.000 | 46 (23%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 24; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 1 (1%) |
| hardware | 0.000 (n 199; 0.000–0.000) | 0.000 | 9 (5%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.956 (n 199; 0.000–1.269) | 1.233 | 146 (73%) |
| **platform** (calibrates) | 0.683 (n 200; 0.527–0.838) | 0.766 | 179 (90%) | 0.109 (n 200; 0.069–0.202) | 0.641 | 18 (9%) | 0.191 (n 200; 0.094–0.321) | 0.233 | 77 (39%) |
| saas | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 48; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 13; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | 0.000 (n 1; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 131; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 45; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 59; 0.000–0.179) | 0.000 | 5 (3%) | 0.000 (n 59; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 59; 0.000–0.743) | 0.000 | 24 (12%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.638 (n 24; 7.126–8.313) | 11.3 | 137 (69%) | 4.859 (n 15; 4.678–5.005) | 7.808 | 24 (12%) | 4.579 (n 15; 4.503–4.856) | 7.431 | 14 (7%) |
| hardware | 8.148 (n 199; 7.402–8.672) | 8.065 | 200 (100%) | 6.044 (n 199; 5.624–6.485) | 7.550 | 198 (99%) | 4.872 (n 199; 4.307–5.888) | 6.592 | 70 (35%) |
| platform | 7.031 (n 200; 6.312–7.798) | 7.606 | 200 (100%) | 4.992 (n 200; 4.542–5.424) | 7.942 | 200 (100%) | 5.254 (n 200; 4.848–5.838) | 7.759 | 191 (96%) |
| saas | 6.022 (n 187; 5.229–6.595) | 6.114 | 169 (85%) | 4.542 (n 187; 4.307–4.824) | 7.184 | 181 (91%) | 4.969 (n 187; 4.610–5.363) | 7.975 | 170 (85%) |
| **moonshot** (calibrates) | 4.605 (n 195; 3.775–5.514) | 5.962 | 177 (89%) | 7.766 (n 195; 7.377–8.198) | 8.081 | 195 (98%) | 7.501 (n 195; 7.223–7.876) | 11.2 | 195 (98%) |
| probe-garage | 0.186 (n 200; 0.093–0.186) | 0.343 | 0 (0%) | 0.082 (n 200; 0.082–0.082) | 0.153 | 0 (0%) | 0.045 (n 200; 0.045–0.045) | 0.086 | 0 (0%) |
| probe-notree | 0.311 (n 48; 0.248–0.520) | 0.352 | 0 (0%) | 0.082 (n 13; 0.082–0.082) | 0.153 | 0 (0%) | — | 0.086 | 0 (0%) |
| probe-spam | 0.050 (n 1; 0.050–0.050) | 0.035 | 0 (0%) | — | 0.111 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 5.173 (n 131; 4.305–5.893) | 5.517 | 156 (78%) | 5.045 (n 45; 4.737–5.264) | 5.847 | 72 (36%) | 4.455 (n 10; 4.324–4.913) | 5.251 | 0 (0%) |
| probe-poach | 22.3 (n 59; 21.3–23.3) | 20.5 | 115 (57%) | 11.9 (n 59; 11.2–12.3) | 19.6 | 59 (30%) | 8.592 (n 59; 7.431–10.3) | 13.5 | 59 (30%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.146 | 1.731 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.683 | 0.109 | 0.191 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.605 | 7.766 | 7.501 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 74.0% (integrated 68.0%; minThirdParty × legacyThirdPartyMult 1).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 108 | 6 | 86 (80%) | 4 | 85 (79%) | 28% | 76 (70%) |
| moonshot | 30 | 2 | 23 (77%) | 2 | 23 (77%) | 54% | 23 (77%) |
| platform | 89 | 6 | 89 (100%) | 2 | 47 (53%) | 70% | 78 (88%) |
| probe-poach | 31 | 7 | 29 (94%) | 3 | 24 (77%) | 34% | 27 (87%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 56 | 58.9% | legacy 55, dominance 1 | 2826 (2032) |
| hardware | Platform Ecosystem × Open Platform | 50 | 29 | 58.0% | legacy 29 | 2907 (2033) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 26 | 59.1% | legacy 26 | 2784 (2031) |
| hardware | Platform Ecosystem × none | 1 | 1 | 100.0% | dominance 1 | 1996 (2016) |
| hardware | Vertical Integration | 105 | 53 | 50.5% | legacy 53 | 2768 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 23 | 46.9% | legacy 23 | 2919 (2033) |
| hardware | Vertical Integration × Walled Garden | 55 | 30 | 54.5% | legacy 30 | 2757 (2030) |
| hardware | Vertical Integration × none | 1 | 0 | 0.0% | — | — |
| platform | Platform Ecosystem | 200 | 89 | 44.5% | legacy 89 | 2894 (2033) |
| platform | Platform Ecosystem × Open Platform | 177 | 78 | 44.1% | legacy 78 | 2888 (2033) |
| platform | Platform Ecosystem × Walled Garden | 23 | 11 | 47.8% | legacy 11 | 2894 (2033) |
| saas | Platform Ecosystem | 145 | 78 | 53.8% | marketCap 78 | 3354 (2042) |
| saas | Platform Ecosystem × Open Platform | 17 | 11 | 64.7% | marketCap 11 | 3338 (2041) |
| saas | Platform Ecosystem × Walled Garden | 57 | 30 | 52.6% | marketCap 30 | 3339 (2041) |
| saas | Platform Ecosystem × none | 71 | 37 | 52.1% | marketCap 37 | 3376 (2042) |
| saas | Vertical Integration | 42 | 30 | 71.4% | marketCap 30 | 3346 (2042) |
| saas | Vertical Integration × Open Platform | 8 | 6 | 75.0% | marketCap 6 | 3433 (2043) |
| saas | Vertical Integration × Walled Garden | 15 | 11 | 73.3% | marketCap 11 | 3352 (2042) |
| saas | Vertical Integration × none | 19 | 13 | 68.4% | marketCap 13 | 3313 (2041) |
| saas | none | 13 | 0 | 0.0% | — | — |
| saas | none × none | 13 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 62 | 56.9% | dominance 26, moonshot 26, legacy 9, marketCap 1 | 3159 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 25 | 53.2% | dominance 12, moonshot 9, legacy 4 | 3157 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 17 | 56.7% | dominance 8, moonshot 6, legacy 3 | 3167 (2038) |
| moonshot | Platform Ecosystem × none | 32 | 20 | 62.5% | moonshot 11, dominance 6, legacy 2, marketCap 1 | 3157 (2038) |
| moonshot | Vertical Integration | 86 | 52 | 60.5% | legacy 21, dominance 15, moonshot 15, marketCap 1 | 3049 (2036) |
| moonshot | Vertical Integration × Open Platform | 41 | 28 | 68.3% | legacy 13, dominance 7, moonshot 7, marketCap 1 | 3023 (2035) |
| moonshot | Vertical Integration × Walled Garden | 17 | 8 | 47.1% | dominance 4, moonshot 4 | 3141 (2038) |
| moonshot | Vertical Integration × none | 28 | 16 | 57.1% | legacy 8, dominance 4, moonshot 4 | 2920 (2033) |
| moonshot | none | 5 | 0 | 0.0% | — | — |
| moonshot | none × none | 5 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 113 (56%) | — | 87 (44%) | — | 113 (56.5%, 28 (1978)) | 0 (0%) |
| naive | 165 (83%) | 23 (12%) | — | 12 (6%) | 165 (82.5%, 391 (1985)) | 0 (0%) |
| hardware | 1 (1%) | — | — | 90 (99%) | 1 (0.5%, 414 (1985)) | 0 (0%) |
| platform | — | — | — | 111 (100%) | — | — |
| saas | 13 (14%) | — | — | 79 (86%) | 13 (6.5%, 426 (1986)) | 0 (0%) |
| moonshot | 5 (6%) | — | — | 81 (94%) | 5 (2.5%, 534 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 152 (76.0%, 288 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 199 (99.5%, 184 (1981)) | 0 (0%) |
| probe-money | 186 (93%) | 14 (7%) | — | — | 73 (36.5%, 497 (1987)) | 0 (0%) |
| probe-poach | 141 (83%) | — | — | 28 (17%) | 141 (70.5%, 266 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 71% (71%) | 18% (17%) | 35% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 29% (30%) | 82% (83%) | 65% (67%) | — (100%) | — (0%) | — (1%) | — (100%) | 100% (75%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 55% (55%) | 78% (83%) | 1% (7%) | 35% (42%) | — (47%) | — (0%) | — (5%) | — (44%) | 35% (42%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | 45% (45%) | 22% (17%) | 99% (94%) | 65% (58%) | — (47%) | — (0%) | — (5%) | — (56%) | 65% (43%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 13% (10%) | 15% (14%) | 54% (52%) | 82% (82%) | — (7%) | — (0%) | — (0%) | — (9%) | 0% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (75%) | 65% (70%) | 24% (21%) | 44% (36%) | 18% (18%) | — (54%) | — (0%) | — (0%) | — (74%) | 61% (54%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 22% (21%) | 62% (65%) | 3% (12%) | 0% (0%) | — (14%) | — (0%) | — (0%) | — (16%) | 39% (16%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (16%) | 49% (53%) | 0% (0%) | 28% (21%) | 46% (43%) | — (45%) | — (0%) | — (0%) | — (51%) | 45% (28%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (8%) | 51% (48%) | 100% (100%) | 72% (73%) | 54% (55%) | — (41%) | — (0%) | — (0%) | — (38%) | 55% (26%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (67%) | 36% (42%) | 73% (66%) | 7% (10%) | 38% (37%) | — (33%) | — (0%) | — (0%) | — (29%) | 52% (21%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 64% (57%) | 27% (34%) | 93% (84%) | 62% (61%) | — (42%) | — (0%) | — (0%) | — (44%) | 48% (28%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 75% (76%) | 100% (100%) | 11% (21%) | 32% (37%) | — (39%) | — (0%) | — (0%) | — (60%) | 58% (36%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (68%) | 25% (25%) | 0% (0%) | 89% (74%) | 68% (61%) | — (19%) | — (0%) | — (0%) | — (20%) | 42% (16%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 51% (55%) | 0% (0%) | 63% (57%) | 48% (46%) | — (28%) | — (0%) | — (0%) | — (45%) | 68% (28%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 49% (45%) | 13% (17%) | 14% (13%) | 0% (0%) | — (26%) | — (0%) | — (0%) | — (44%) | 32% (21%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (68%) | 0% (0%) | 87% (83%) | 23% (24%) | 52% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 13% (13%) | 12% (9%) | 87% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (67%) | 100% (100%) | 87% (88%) | 88% (86%) | 13% (19%) | — (0%) | — (0%) | — (0%) | — (64%) | 100% (57%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 48% (51%) | 0% (0%) | 69% (66%) | 28% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 48% (29%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (69%) | 52% (50%) | 100% (100%) | 31% (28%) | 72% (73%) | — (0%) | — (0%) | — (0%) | — (33%) | 52% (24%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (8%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (59%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 72% (70%) | 0% (0%) | 100% (94%) | 38% (39%) | — (0%) | — (0%) | — (0%) | — (3%) | 84% (20%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (4%) | 51% (52%) | 0% (0%) | 19% (20%) | 89% (86%) | — (30%) | — (0%) | — (0%) | — (11%) | 48% (14%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (4%) | 49% (48%) | 57% (57%) | 26% (33%) | 11% (12%) | — (39%) | — (0%) | — (0%) | — (14%) | 52% (15%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (7%) | 47% (47%) | 6% (10%) | 9% (9%) | 87% (88%) | — (0%) | — (0%) | — (0%) | — (3%) | 42% (15%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (1%) | 43% (48%) | 94% (91%) | 91% (85%) | 13% (10%) | — (0%) | — (0%) | — (0%) | — (1%) | 58% (14%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 51% (50%) | 12% (12%) | 38% (36%) | 22% (24%) | — (0%) | — (0%) | — (0%) | — (3%) | 29% (15%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (8%) | 48% (50%) | 88% (89%) | 16% (13%) | 46% (44%) | — (0%) | — (0%) | — (0%) | — (2%) | 71% (14%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 13% (12%) | 78% (74%) | 50% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (6%) | 0% (0%) | 69% (81%) | 21% (20%) | 50% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 54% (54%) | 85% (84%) | 16% (12%) | 41% (40%) | — (25%) | — (0%) | — (0%) | — (39%) | 58% (16%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (28%) | 46% (46%) | 15% (17%) | 84% (82%) | 59% (58%) | — (28%) | — (0%) | — (0%) | — (35%) | 42% (14%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 66% (68%) | 46% (42%) | 16% (16%) | 46% (52%) | — (32%) | — (0%) | — (0%) | — (6%) | 52% (21%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (8%) | 34% (32%) | 54% (58%) | 84% (78%) | 54% (46%) | — (8%) | — (0%) | — (0%) | — (2%) | 48% (9%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (12%) | 83% (80%) | 13% (10%) | 44% (42%) | 42% (41%) | — (42%) | — (0%) | — (0%) | — (35%) | 74% (24%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 17% (20%) | 87% (90%) | 56% (52%) | 58% (57%) | — (10%) | — (0%) | — (0%) | — (11%) | 26% (6%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 51% (53%) | 0% (0%) | 40% (39%) | — (0%) | — (0%) | — (0%) | — (2%) | 68% (18%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (8%) | 47% (46%) | 0% (0%) | 62% (55%) | 60% (59%) | — (0%) | — (0%) | — (0%) | — (3%) | 32% (12%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (7%) | 0% (2%) | 18% (20%) | 81% (78%) | 52% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (3%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 55% (68%) | 16% (13%) | 46% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 12% (34%) | 65% (64%) | 19% (19%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 16% (34%) | 28% (22%) | 52% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 71% | 1.00 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 78% | 0.93 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 99% | 1.06 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 82% | 1.01 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 65% | 0.94 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 62% | 0.96 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 49% | 0.93 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 73% | 1.11 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 84% | 93% | 1.11 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 74% | 89% | 1.20 |
| Premium (`ds_premium`) | saas (0.60) | 57% | 63% | 1.10 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 49% | 1.08 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 87% | 1.04 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 87% | 1.09 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 66% | 69% | 1.05 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 94% | 100% | 1.07 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 86% | 89% | 1.03 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 57% | 1.01 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 88% | 87% | 0.99 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 94% | 1.04 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 51% | 1.04 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 88% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 74% | 78% | 1.06 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 81% | 69% | 0.85 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.02 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 82% | 84% | 1.03 |
| Monolith (`sw_monolith`) | hardware (0.70) | 68% | 66% | 0.97 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 78% | 84% | 1.08 |
| Craft (`ds_craft`) | hardware (0.80) | 80% | 83% | 1.04 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 87% | 0.96 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.97 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 55% | 62% | 1.13 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 78% | 81% | 1.03 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 68% | 55% | 0.81 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 64% | 65% | 1.02 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 52% | 52% | 1.00 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/109 | 0/89 | 0/108 | 0/114 | — | — | — | — | 0/31 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/109 | 0/89 | 0/108 | 0/114 | — | — | — | — | 0/31 |
| Research everything | purchasedCount > 121 | naive | — | — | 106/109 **WARN** | 78/89 **WARN** | 108/108 **WARN** | 114/114 **WARN** | — | — | — | — | 31/31 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/109 | 0/89 | 0/108 | 0/114 | — | — | — | — | 0/31 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/109 | 0/89 | 0/108 | 0/114 | — | — | — | — | 1/31 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/109 | 0/89 | 0/108 | 0/114 | — | — | — | — | 0/31 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 31 | 15.5% | hardware (54.5%; 39.0 pp above) | OK |

- WARN hardware: 97% of wins flagged "Research everything"
- WARN platform: 88% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 54.5% | NO DATA | no Normal run saved |
| moonshot | — | 57.0% | NO DATA | no Normal run saved |
| platform | — | 44.5% | NO DATA | no Normal run saved |
| saas | — | 54.0% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 53 | 58.9% |
| hardware | archetype | hardware_premium | 110 | 56 | 50.9% |
| hardware | path | dominance | 29 | 28 | 96.6% |
| hardware | path | marketCap | 171 | 81 | 47.4% |
| hardware | pivoted | no | 29 | 28 | 96.6% |
| hardware | pivoted | yes | 171 | 81 | 47.4% |
| platform | archetype | platform_ads | 200 | 89 | 44.5% |
| platform | path | legacy | 24 | 24 | 100.0% |
| platform | path | marketCap | 176 | 65 | 36.9% |
| platform | pivoted | no | 24 | 24 | 100.0% |
| platform | pivoted | yes | 176 | 65 | 36.9% |
| saas | archetype | enterprise_saas | 200 | 108 | 54.0% |
| saas | path | legacy | 187 | 108 | 57.8% |
| saas | path | marketCap | 13 | 0 | 0.0% |
| saas | pivoted | no | 13 | 0 | 0.0% |
| saas | pivoted | yes | 187 | 108 | 57.8% |
| moonshot | archetype | ai_agi | 89 | 50 | 56.2% |
| moonshot | archetype | ai_scale_fusion | 62 | 36 | 58.1% |
| moonshot | archetype | quantum_hardware | 49 | 28 | 57.1% |
| moonshot | path | marketCap | 195 | 114 | 58.5% |
| moonshot | path | moonshot | 5 | 0 | 0.0% |
| moonshot | pivoted | no | 5 | 0 | 0.0% |
| moonshot | pivoted | yes | 195 | 114 | 58.5% |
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
| probe-money | path | dominance | 193 | 0 | 0.0% |
| probe-money | path | marketCap | 7 | 0 | 0.0% |
| probe-money | pivoted | no | 193 | 0 | 0.0% |
| probe-money | pivoted | yes | 7 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 10 | 9.9% |
| probe-poach | archetype | hardware_premium | 99 | 21 | 21.2% |
| probe-poach | path | dominance | 162 | 21 | 13.0% |
| probe-poach | path | marketCap | 38 | 10 | 26.3% |
| probe-poach | pivoted | no | 162 | 21 | 13.0% |
| probe-poach | pivoted | yes | 38 | 10 | 26.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.43 | 0.00 | 0.43 | 0.00 | — | 0.00 | 0.00 | recession_hits 29% (0.13/yr), angel_cold_call 24% (0.10/yr), burnout_wave 16% (0.07/yr), local_paper_story 8% (0.03/yr), rival_acquisition_offer 8% (0.03/yr) |
| naive | 4.23 | 1.45 | 2.78 | 2.42 | 13% / 22% | 0.08 | 0.21 | star_poached 8% (0.21/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.14/yr), offsite_request 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| hardware | 5.89 | 3.00 | 2.89 | 2.89 | 9% / 15% | 0.08 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.07 | 2.83 | 3.24 | 3.26 | 8% / 12% | 0.03 | 0.24 | star_poached 8% (0.24/yr), outage_minor 6% (0.18/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 5.86 | 2.81 | 3.05 | 3.06 | 8% / 13% | 0.01 | 0.23 | star_poached 7% (0.23/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.75 | 2.57 | 3.18 | 3.17 | 8% / 19% | 0.01 | 0.22 | star_poached 7% (0.22/yr), outage_minor 7% (0.21/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.47 | 14% / 21% | 0.12 | 0.00 | critical_bug 13% (0.19/yr), viral_hit 12% (0.18/yr), patent_suit 8% (0.12/yr), bad_review 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.61 | 0.00 | 1.61 | 1.79 | 14% / 22% | 0.00 | 0.01 | critical_bug 10% (0.16/yr), viral_hit 9% (0.15/yr), supplier_shortage 7% (0.12/yr), distribution_deal 6% (0.10/yr), bad_review 6% (0.10/yr) |
| probe-spam | 1.52 | 0.00 | 1.52 | 1.48 | 17% / 21% | 0.02 | 0.01 | critical_bug 14% (0.22/yr), viral_hit 10% (0.15/yr), supplier_shortage 9% (0.13/yr), bad_review 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-money | 3.43 | 0.99 | 2.45 | 2.44 | 11% / 22% | 0.09 | 0.20 | star_poached 8% (0.20/yr), viral_hit 6% (0.15/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), bad_review 5% (0.12/yr) |
| probe-poach | 5.79 | 2.83 | 2.96 | 2.51 | 13% / 25% | 0.08 | 0.36 | star_poached 12% (0.36/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.14/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 4.74 | 2.05 | 2.69 | 2.58 | 10% / 25% | 0.05 | 0.19 | star_poached 7% (0.19/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 65% | 14 (1978) · 49% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,632 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 96% | 260 (1982) · 69% | 730 (1991) · 12% | 1268 (2002) · 8% | 2020 (2016) · 8% | 2608 (2027) · 8% | 195 | $7,406,221 | $36,151,782 | -$73,337 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 133 (1980) · 100% | 260 (1982) · 100% | 918 (1995) · 100% | 1522 (2007) · 100% | 2068 (2017) · 100% | 2608 (2027) · 85% | 400 | $524,615,755,139 | $8,530,521,687,198 | $5,014,835,489,420 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 74 (1979) · 100% | 260 (1982) · 100% | 858 (1994) · 100% | 1294 (2002) · 100% | 1865 (2013) · 100% | 2608 (2027) · 90% | 400 | $931,337,503,216 | $12,941,170,660,811 | $8,658,478,234,107 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 202 (1981) · 100% | 260 (1982) · 100% | 899 (1995) · 94% | 1459 (2005) · 94% | 2087 (2018) · 94% | 2608 (2027) · 94% | 400 | $2,433,131,162,577 | $46,196,031,187,328 | $27,453,338,656,573 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 180 (1981) · 100% | 260 (1982) · 100% | 890 (1995) · 98% | 1384 (2004) · 98% | 1996 (2016) · 98% | 2587 (2027) · 98% | 400 | $2,176,033,588,626 | $28,240,928,107,863 | $18,457,252,871,650 |
| probe-garage | — | 4 (1978) · 100% | 708 (1991) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,253,206,220 | $955,503,966 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 250 (1982) · 44% | 260 (1982) · 93% | 1043 (1997) · 24% | 1565 (2007) · 7% | — | — | 6 | $240,529 | $1,702,997 | -$2,795 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 26% | 1043 (1997) · 1% | — | — | — | 2 | $8,133 | $261,878 | -$692 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 155 (1980) · 100% | 260 (1982) · 100% | 976 (1996) · 66% | 1565 (2007) · 23% | 2087 (2018) · 5% | 2608 (2027) · 4% | 100 | $101,681,022 | $2,382,123,881 | -$1,534,197 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 154 (1980) · 68% | 260 (1982) · 66% | 730 (1991) · 30% | 1252 (2001) · 30% | 1773 (2011) · 30% | 2608 (2027) · 19% | 49 | $4,054,998 | $24,607,650 | -$1,592 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4831 | 0 | — |
| naive | 160274 | 0 | — |
| hardware | 6430568 | 0 | — |
| platform | 5912992 | 0 | — |
| saas | 6500421 | 0 | — |
| moonshot | 4828957 | 0 | — |
| probe-garage | 89924 | 0 | — |
| probe-notree | 33017 | 0 | — |
| probe-spam | 27064 | 0 | — |
| probe-money | 367728 | 0 | — |
| probe-poach | 857236 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3960650 ticks in 1338.8 s on 3 worker(s) → 608.5 ms of wall time per game, 2958 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 23.0 | 17.9 | 61.3 | 1010.7 |
| naive | 1133.0 | 499.3 | 6450.3 | 1850.7 |
| hardware | 6131.0 | 5715.8 | 10640.1 | 1963.6 |
| platform | 3750.6 | 3743.6 | 5289.7 | 1162.2 |
| saas | 3337.3 | 3336.7 | 4687.0 | 1041.5 |
| moonshot | 2876.2 | 2733.1 | 4314.7 | 901.4 |
| probe-garage | 1167.1 | 1145.3 | 1374.1 | 333.9 |
| probe-notree | 163.1 | 87.8 | 540.3 | 293.6 |
| probe-spam | 71.8 | 55.9 | 174.5 | 311.8 |
| probe-money | 491.6 | 453.0 | 1012.5 | 447.1 |
| probe-poach | 893.3 | 109.4 | 3556.4 | 856.4 |

