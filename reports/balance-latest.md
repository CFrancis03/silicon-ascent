# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 630ae6d · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `1d1f7066c35eff39` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 51%, platform 52%, moonshot 56%, saas 56% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 5.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: moonshot 56%; lead over #4 strategy: 5.0 pp | **PASS** | probe(s) winning ≥ 5%: probe-poach 20.5% vs parent hardware 51.0% (30.5 pp below; needs ≥ 15): ok |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2893 (n=471 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 20 (1978) | — | — | bankruptcy 112, sold 88 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 429 (1986) | — | — | bankruptcy 160, fired 28, timeout 12 |
| hardware | strategy | 200 | 51.0% (44.1%–57.8%) | 102 / 98 | 3472 (2044) | 2698 (2029) | legacy 102 | timeout 98 |
| platform | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3447 (2044) | 2689 (2029) | legacy 104 | timeout 96 |
| saas | strategy | 200 | 56.0% (49.1%–62.7%) | 112 / 88 | 3417 (2043) | 3354 (2042) | marketCap 111, dominance 1 | timeout 67, bankruptcy 21 |
| moonshot | strategy | 200 | 56.0% (49.1%–62.7%) | 112 / 88 | 3206 (2039) | 3010 (2035) | moonshot 50, dominance 42, legacy 18, marketCap 2 | timeout 82, bankruptcy 6 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 322 (1984) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 175 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1209 (2001) | — | — | bankruptcy 189, fired 11 |
| probe-poach | probe | 200 | 20.5% (15.5%–26.6%) | 41 / 159 | 307 (1983) | 2579 (2027) | legacy 41 | bankruptcy 137, timeout 22 |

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
| dominance | 43 | 2856 (2032) | moonshot 42, saas 1 |
| legacy | 265 | 2689 (2029) | platform 104, hardware 102, probe-poach 41, moonshot 18 |
| marketCap | 113 | 3365 (2042) | saas 111, moonshot 2 |
| moonshot | 50 | 3173 (2038) | moonshot 50 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 1, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 15 | $5,509,962,788,935 | $4,722,038,825,351 | $7,836,486,493,979 | 0 (0.0%) |
| hardware | 166 | $10,738,400,113,426 | $7,922,887,247,149 | $15,581,409,324,037 | 0 (0.0%) |
| platform | 175 | $16,619,215,056,603 | $14,139,135,055,134 | $19,663,562,756,351 | 0 (0.0%) |
| saas | 179 | $57,496,091,099,462 | $54,588,614,430,808 | $57,962,802,606,555 | 111 (55.5%) |
| moonshot | 194 | $36,848,289,562,270 | $28,405,307,471,261 | $46,377,181,132,994 | 2 (1.0%) |
| probe-money | 3 | $406,031,173,279 | $282,678,107,355 | $451,295,889,599 | 0 (0.0%) |
| probe-poach | 47 | $7,336,045,622,916 | $5,919,005,654,129 | $9,241,913,973,442 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.633 (n 29; 0.456–0.949) | 0.000 | 0 (0%) | 0.245 (n 15; 0.235–0.262) | 2.373 | 14 (7%) | 0.132 (n 15; 0.124–0.150) | 2.233 | 0 (0%) |
| hardware | 0.245 (n 200; 0.205–0.293) | 0.318 | 0 (0%) | 0.577 (n 200; 0.474–0.675) | 5.746 | 199 (100%) | 0.908 (n 200; 0.761–1.105) | 6.525 | 101 (51%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.595 (n 200; 0.462–0.847) | 2.048 | 55 (28%) | 0.819 (n 200; 0.711–0.933) | 1.804 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 179; 0.000–0.000) | 0.000 | 0 (0%) | 1.124 (n 179; 0.930–1.285) | 4.071 | 164 (82%) | 2.329 (n 179; 1.927–2.594) | 11.9 | 175 (88%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.546 (n 194; 0.307–0.702) | 1.132 | 32 (16%) | 1.065 (n 194; 0.667–1.546) | 3.645 | 38 (19%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 49; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 137; 0.000–0.014) | 0.000 | 0 (0%) | 0.131 (n 47; 0.071–0.201) | 0.512 | 4 (2%) | 0.090 (n 5; 0.049–0.271) | 0.076 | 0 (0%) |
| probe-poach | 0.432 (n 63; 0.351–0.524) | 0.000 | 0 (0%) | 0.335 (n 63; 0.278–0.423) | 5.861 | 63 (32%) | 0.314 (n 63; 0.258–0.351) | 2.497 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 1 (1%) | 1.000 (n 15; 1.000–1.000) | 1.000 | 15 (8%) | 0.000 (n 15; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 4 (2%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 64 (32%) | 0.000 (n 200; 0.000–0.000) | 3.000 | 162 (81%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 4 (2%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 179; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 179; 1.000–1.000) | 1.000 | 179 (90%) | 0.000 (n 179; 0.000–2.000) | 4.000 | 169 (85%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 194; 0.000–1.000) | 1.000 | 107 (54%) | 0.000 (n 194; 0.000–0.000) | 1.000 | 36 (18%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 49; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 137; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 47; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 63; 0.000–0.000) | 0.000 | 18 (9%) | 0.000 (n 63; 0.000–1.000) | 3.000 | 63 (32%) | 0.000 (n 63; 0.000–0.000) | 2.000 | 40 (20%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 3 (2%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 8 (4%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.101 (n 200; 0.000–1.278) | 1.243 | 165 (83%) |
| **platform** (calibrates) | 0.737 (n 200; 0.563–0.852) | 0.787 | 188 (94%) | 0.111 (n 200; 0.067–0.197) | 0.678 | 39 (20%) | 0.117 (n 200; 0.054–0.185) | 0.161 | 37 (19%) |
| saas | 0.000 (n 179; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 179; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 179; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 49; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 137; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 47; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 63; 0.000–0.222) | 0.000 | 12 (6%) | 0.000 (n 63; 0.000–0.000) | 0.000 | 1 (1%) | 0.000 (n 63; 0.000–0.648) | 0.573 | 33 (17%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.866 (n 29; 7.371–8.003) | 11.3 | 137 (69%) | 4.681 (n 15; 4.569–4.894) | 7.702 | 29 (14%) | 4.685 (n 15; 4.549–4.868) | 7.243 | 12 (6%) |
| hardware | 8.073 (n 200; 7.208–8.764) | 8.045 | 200 (100%) | 6.112 (n 200; 5.721–6.423) | 7.632 | 199 (100%) | 6.500 (n 200; 5.981–7.382) | 8.369 | 192 (96%) |
| platform | 6.897 (n 200; 6.283–7.633) | 7.518 | 200 (100%) | 4.957 (n 200; 4.503–5.339) | 7.795 | 200 (100%) | 6.717 (n 200; 6.354–7.159) | 9.440 | 200 (100%) |
| saas | 6.017 (n 179; 5.444–6.583) | 6.007 | 178 (89%) | 4.537 (n 179; 4.297–4.864) | 7.206 | 177 (89%) | 6.837 (n 179; 6.327–7.358) | 9.946 | 179 (90%) |
| **moonshot** (calibrates) | 4.748 (n 194; 3.783–5.600) | 5.939 | 177 (89%) | 7.771 (n 194; 7.333–8.137) | 8.138 | 194 (97%) | 8.849 (n 194; 8.472–9.134) | 13.5 | 194 (97%) |
| probe-garage | 0.093 (n 200; 0.093–0.186) | 0.343 | 0 (0%) | 0.082 (n 200; 0.082–0.082) | 0.153 | 0 (0%) | 0.045 (n 200; 0.045–0.045) | 0.086 | 0 (0%) |
| probe-notree | 0.280 (n 49; 0.227–0.429) | 0.381 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 5.186 (n 137; 4.449–5.899) | 5.570 | 166 (83%) | 5.092 (n 47; 4.728–5.336) | 5.807 | 74 (37%) | 4.774 (n 5; 4.487–4.936) | 4.957 | 0 (0%) |
| probe-poach | 22.5 (n 63; 21.7–23.6) | 20.6 | 125 (63%) | 11.8 (n 63; 11.4–12.4) | 19.9 | 63 (32%) | 8.014 (n 63; 7.149–10.3) | 13.5 | 63 (32%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.124 | 2.329 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.737 | 0.111 | 0.117 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.748 | 7.771 | 8.849 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 71.8% (integrated 66.0%; minThirdParty × legacyThirdPartyMult 0.97).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 102 | 6 | 83 (81%) | 4 | 80 (78%) | 28% | 72 (71%) |
| moonshot | 18 | 2 | 11 (61%) | 2 | 11 (61%) | 52% | 11 (61%) |
| platform | 104 | 6 | 104 (100%) | 1 | 38 (37%) | 82% | 85 (82%) |
| probe-poach | 41 | 8 | 37 (90%) | 3 | 30 (73%) | 28% | 35 (85%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 38 | 40.0% | legacy 38 | 2951 (2034) |
| hardware | Platform Ecosystem × Open Platform | 51 | 22 | 43.1% | legacy 22 | 2973 (2034) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 16 | 36.4% | legacy 16 | 2951 (2034) |
| hardware | Vertical Integration | 105 | 64 | 61.0% | legacy 64 | 2648 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 26 | 53.1% | legacy 26 | 2850 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 38 | 67.9% | legacy 38 | 2622 (2028) |
| platform | Platform Ecosystem | 200 | 104 | 52.0% | legacy 104 | 2689 (2029) |
| platform | Platform Ecosystem × Open Platform | 177 | 90 | 50.8% | legacy 90 | 2694 (2029) |
| platform | Platform Ecosystem × Walled Garden | 23 | 14 | 60.9% | legacy 14 | 2600 (2027) |
| saas | Platform Ecosystem | 140 | 87 | 62.1% | marketCap 86, dominance 1 | 3352 (2042) |
| saas | Platform Ecosystem × Open Platform | 18 | 14 | 77.8% | marketCap 13, dominance 1 | 3372 (2042) |
| saas | Platform Ecosystem × Walled Garden | 55 | 31 | 56.4% | marketCap 31 | 3332 (2041) |
| saas | Platform Ecosystem × none | 67 | 42 | 62.7% | marketCap 42 | 3370 (2042) |
| saas | Vertical Integration | 39 | 25 | 64.1% | marketCap 25 | 3355 (2042) |
| saas | Vertical Integration × Open Platform | 10 | 6 | 60.0% | marketCap 6 | 3377 (2042) |
| saas | Vertical Integration × Walled Garden | 14 | 8 | 57.1% | marketCap 8 | 3365 (2042) |
| saas | Vertical Integration × none | 15 | 11 | 73.3% | marketCap 11 | 3355 (2042) |
| saas | none | 21 | 0 | 0.0% | — | — |
| saas | none × none | 21 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 55 | 50.5% | moonshot 27, dominance 22, legacy 4, marketCap 2 | 3063 (2036) |
| moonshot | Platform Ecosystem × Open Platform | 46 | 21 | 45.7% | moonshot 12, dominance 7, legacy 1, marketCap 1 | 3027 (2036) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 18 | 60.0% | dominance 8, moonshot 7, legacy 2, marketCap 1 | 3009 (2035) |
| moonshot | Platform Ecosystem × none | 33 | 16 | 48.5% | moonshot 8, dominance 7, legacy 1 | 3165 (2038) |
| moonshot | Vertical Integration | 85 | 57 | 67.1% | moonshot 23, dominance 20, legacy 14 | 2914 (2033) |
| moonshot | Vertical Integration × Open Platform | 41 | 29 | 70.7% | moonshot 13, legacy 9, dominance 7 | 2952 (2034) |
| moonshot | Vertical Integration × Walled Garden | 17 | 10 | 58.8% | dominance 7, moonshot 3 | 2792 (2031) |
| moonshot | Vertical Integration × none | 27 | 18 | 66.7% | moonshot 7, dominance 6, legacy 5 | 2905 (2033) |
| moonshot | none | 6 | 0 | 0.0% | — | — |
| moonshot | none × none | 6 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 112 (56%) | — | 88 (44%) | — | 112 (56.0%, 27 (1978)) | 0 (0%) |
| naive | 160 (80%) | 28 (14%) | — | 12 (6%) | 160 (80.0%, 366 (1985)) | 0 (0%) |
| hardware | — | — | — | 98 (100%) | — | — |
| platform | — | — | — | 96 (100%) | — | — |
| saas | 21 (24%) | — | — | 67 (76%) | 21 (10.5%, 418 (1986)) | 0 (0%) |
| moonshot | 6 (7%) | — | — | 82 (93%) | 6 (3.0%, 508 (1987)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 150 (75.0%, 298 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 175 (1981)) | 0 (0%) |
| probe-money | 189 (95%) | 11 (6%) | — | — | 65 (32.5%, 495 (1987)) | 0 (0%) |
| probe-poach | 137 (86%) | — | — | 22 (14%) | 137 (68.5%, 272 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 17% (17%) | 34% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 83% (83%) | 66% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (78%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 57% (55%) | 82% (83%) | 6% (7%) | 39% (42%) | — (48%) | — (0%) | — (2%) | — (44%) | 41% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | 43% (45%) | 18% (17%) | 94% (94%) | 61% (58%) | — (44%) | — (0%) | — (3%) | — (56%) | 59% (44%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 14% (14%) | 54% (53%) | 79% (82%) | — (7%) | — (0%) | — (0%) | — (9%) | 5% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (75%) | 67% (70%) | 21% (21%) | 44% (36%) | 21% (18%) | — (55%) | — (0%) | — (0%) | — (74%) | 80% (56%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 22% (21%) | 64% (65%) | 2% (12%) | 0% (0%) | — (14%) | — (0%) | — (0%) | — (17%) | 15% (17%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (18%) | 63% (53%) | 0% (0%) | 22% (20%) | 51% (43%) | — (43%) | — (0%) | — (0%) | — (50%) | 44% (29%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (11%) | 37% (48%) | 100% (100%) | 78% (70%) | 49% (55%) | — (43%) | — (0%) | — (0%) | — (39%) | 56% (24%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (67%) | 40% (42%) | 64% (66%) | 7% (10%) | 39% (37%) | — (32%) | — (0%) | — (0%) | — (30%) | 39% (23%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 60% (58%) | 36% (34%) | 93% (80%) | 61% (60%) | — (43%) | — (0%) | — (0%) | — (47%) | 61% (31%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 72% (76%) | 100% (100%) | 13% (19%) | 37% (38%) | — (43%) | — (0%) | — (0%) | — (64%) | 71% (40%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (68%) | 28% (25%) | 0% (0%) | 88% (72%) | 63% (61%) | — (18%) | — (0%) | — (0%) | — (19%) | 29% (15%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 49% (55%) | 0% (0%) | 58% (54%) | 45% (46%) | — (33%) | — (0%) | — (0%) | — (47%) | 59% (28%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 51% (45%) | 23% (17%) | 21% (14%) | 0% (0%) | — (26%) | — (0%) | — (0%) | — (44%) | 41% (23%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (67%) | 0% (0%) | 77% (83%) | 21% (22%) | 55% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 16% (13%) | 14% (9%) | 84% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (66%) | 100% (100%) | 84% (88%) | 86% (82%) | 16% (18%) | — (0%) | — (0%) | — (0%) | — (61%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 42% (51%) | 0% (0%) | 67% (67%) | 23% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 51% (30%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (68%) | 58% (50%) | 100% (100%) | 33% (28%) | 77% (72%) | — (0%) | — (0%) | — (0%) | — (28%) | 49% (29%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (8%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (59%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 75% (71%) | 0% (0%) | 100% (90%) | 38% (38%) | — (0%) | — (0%) | — (0%) | — (1%) | 73% (21%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (3%) | 50% (52%) | 0% (0%) | 22% (19%) | 85% (85%) | — (29%) | — (0%) | — (0%) | — (17%) | 51% (14%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (5%) | 50% (48%) | 63% (57%) | 27% (32%) | 15% (12%) | — (40%) | — (0%) | — (0%) | — (10%) | 49% (18%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (6%) | 48% (48%) | 9% (10%) | 10% (10%) | 90% (87%) | — (0%) | — (0%) | — (0%) | — (2%) | 46% (16%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (2%) | 51% (52%) | 91% (91%) | 90% (80%) | 10% (10%) | — (0%) | — (0%) | — (0%) | — (1%) | 54% (16%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 53% (50%) | 13% (12%) | 35% (35%) | 25% (24%) | — (0%) | — (0%) | — (0%) | — (2%) | 39% (18%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (7%) | 47% (50%) | 87% (89%) | 18% (14%) | 45% (44%) | — (0%) | — (0%) | — (0%) | — (1%) | 61% (14%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 10% (10%) | 78% (69%) | 56% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (7%) | 0% (0%) | 66% (78%) | 22% (21%) | 44% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 52% (55%) | 85% (84%) | 14% (12%) | 41% (40%) | — (31%) | — (0%) | — (0%) | — (40%) | 56% (17%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (30%) | 48% (46%) | 15% (17%) | 86% (78%) | 59% (57%) | — (28%) | — (0%) | — (0%) | — (37%) | 44% (16%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 72% (69%) | 41% (42%) | 15% (14%) | 50% (52%) | — (35%) | — (0%) | — (0%) | — (4%) | 71% (23%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (8%) | 28% (32%) | 59% (58%) | 85% (75%) | 50% (45%) | — (10%) | — (0%) | — (0%) | — (1%) | 29% (9%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (14%) | 82% (81%) | 8% (10%) | 44% (41%) | 42% (41%) | — (45%) | — (0%) | — (0%) | — (46%) | 76% (24%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 18% (20%) | 92% (90%) | 56% (49%) | 58% (56%) | — (14%) | — (0%) | — (0%) | — (11%) | 24% (8%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 56% (53%) | 0% (0%) | 38% (38%) | — (0%) | — (0%) | — (0%) | — (1%) | 56% (19%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (8%) | 49% (47%) | 0% (0%) | 60% (55%) | 63% (60%) | — (0%) | — (0%) | — (0%) | — (2%) | 44% (13%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (7%) | 4% (15%) | 15% (20%) | 86% (77%) | 49% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 7% (17%) | 52% (64%) | 14% (13%) | 49% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 2% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 12% (28%) | 71% (63%) | 23% (21%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 17% (35%) | 26% (24%) | 59% (63%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 82% | 0.98 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 94% | 1.00 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.97 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 67% | 0.96 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 64% | 1.00 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 63% | 1.20 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 64% | 0.98 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 80% | 93% | 1.16 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 72% | 88% | 1.22 |
| Premium (`ds_premium`) | saas (0.60) | 54% | 58% | 1.08 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 51% | 1.13 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 77% | 0.93 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 84% | 1.04 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 67% | 67% | 1.01 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 90% | 100% | 1.12 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 85% | 85% | 1.00 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 63% | 1.10 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 87% | 90% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 91% | 1.01 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 53% | 1.06 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 87% | 0.98 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 69% | 78% | 1.13 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 78% | 66% | 0.85 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.01 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 78% | 86% | 1.11 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 72% | 1.04 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 75% | 85% | 1.13 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 82% | 1.02 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 92% | 1.03 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.96 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 55% | 60% | 1.09 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 77% | 86% | 1.11 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 64% | 52% | 0.82 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 63% | 71% | 1.13 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 63% | 59% | 0.94 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/102 | 0/104 | 0/112 | 0/112 | — | — | — | — | 0/41 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/102 | 0/104 | 0/112 | 0/112 | — | — | — | — | 0/41 |
| Research everything | purchasedCount > 121 | naive | — | — | 102/102 **WARN** | 103/104 **WARN** | 112/112 **WARN** | 112/112 **WARN** | — | — | — | — | 41/41 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/102 | 0/104 | 0/112 | 0/112 | — | — | — | — | 0/41 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/102 | 0/104 | 0/112 | 0/112 | — | — | — | — | 1/41 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/102 | 0/104 | 0/112 | 0/112 | — | — | — | — | 0/41 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 41 | 20.5% | hardware (51.0%; 30.5 pp above) | OK |

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 99% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 51.0% | NO DATA | no Normal run saved |
| moonshot | — | 56.0% | NO DATA | no Normal run saved |
| platform | — | 52.0% | NO DATA | no Normal run saved |
| saas | — | 56.0% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 52 | 57.8% |
| hardware | archetype | hardware_premium | 110 | 50 | 45.5% |
| hardware | path | dominance | 34 | 34 | 100.0% |
| hardware | path | marketCap | 166 | 68 | 41.0% |
| hardware | pivoted | no | 34 | 34 | 100.0% |
| hardware | pivoted | yes | 166 | 68 | 41.0% |
| platform | archetype | platform_ads | 200 | 104 | 52.0% |
| platform | path | legacy | 62 | 62 | 100.0% |
| platform | path | marketCap | 138 | 42 | 30.4% |
| platform | pivoted | no | 62 | 62 | 100.0% |
| platform | pivoted | yes | 138 | 42 | 30.4% |
| saas | archetype | enterprise_saas | 200 | 112 | 56.0% |
| saas | path | legacy | 179 | 112 | 62.6% |
| saas | path | marketCap | 21 | 0 | 0.0% |
| saas | pivoted | no | 21 | 0 | 0.0% |
| saas | pivoted | yes | 179 | 112 | 62.6% |
| moonshot | archetype | ai_agi | 89 | 57 | 64.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 37 | 59.7% |
| moonshot | archetype | quantum_hardware | 49 | 18 | 36.7% |
| moonshot | path | marketCap | 182 | 100 | 54.9% |
| moonshot | path | moonshot | 18 | 12 | 66.7% |
| moonshot | pivoted | no | 18 | 12 | 66.7% |
| moonshot | pivoted | yes | 182 | 100 | 54.9% |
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
| probe-poach | archetype | hardware_mass | 101 | 17 | 16.8% |
| probe-poach | archetype | hardware_premium | 99 | 24 | 24.2% |
| probe-poach | path | dominance | 158 | 21 | 13.3% |
| probe-poach | path | marketCap | 42 | 20 | 47.6% |
| probe-poach | pivoted | no | 158 | 21 | 13.3% |
| probe-poach | pivoted | yes | 42 | 20 | 47.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.51 | 0.00 | 0.51 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 44% (0.23/yr), recession_hits 19% (0.10/yr), bank_manager_visit 7% (0.04/yr), burnout_wave 7% (0.04/yr), local_paper_story 7% (0.04/yr) |
| naive | 4.30 | 1.48 | 2.82 | 2.45 | 13% / 22% | 0.08 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.14/yr), offsite_request 5% (0.13/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.13/yr) |
| hardware | 5.93 | 2.99 | 2.94 | 2.94 | 10% / 14% | 0.07 | 0.27 | star_poached 9% (0.27/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| platform | 6.05 | 2.78 | 3.27 | 3.27 | 8% / 14% | 0.03 | 0.25 | star_poached 8% (0.25/yr), outage_minor 5% (0.17/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), security_breach 4% (0.13/yr) |
| saas | 5.91 | 2.81 | 3.10 | 3.08 | 8% / 20% | 0.01 | 0.23 | star_poached 7% (0.23/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.81 | 2.56 | 3.25 | 3.26 | 8% / 20% | 0.02 | 0.23 | star_poached 7% (0.23/yr), outage_minor 6% (0.21/yr), critical_bug 5% (0.16/yr), viral_hit 4% (0.14/yr), hiring_fair 4% (0.12/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.47 | 14% / 20% | 0.12 | 0.00 | critical_bug 13% (0.19/yr), viral_hit 12% (0.18/yr), bad_review 8% (0.12/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.61 | 0.00 | 1.61 | 1.65 | 14% / 26% | 0.00 | 0.01 | critical_bug 10% (0.17/yr), viral_hit 9% (0.15/yr), supplier_shortage 8% (0.13/yr), distribution_deal 7% (0.11/yr), bad_review 7% (0.11/yr) |
| probe-spam | 1.51 | 0.00 | 1.51 | 1.51 | 17% / 17% | 0.01 | 0.01 | critical_bug 13% (0.20/yr), viral_hit 10% (0.15/yr), supplier_shortage 10% (0.15/yr), distribution_deal 8% (0.12/yr), bad_review 8% (0.11/yr) |
| probe-money | 3.43 | 0.96 | 2.47 | 2.46 | 10% / 24% | 0.09 | 0.20 | star_poached 8% (0.20/yr), viral_hit 6% (0.16/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), bad_review 5% (0.12/yr) |
| probe-poach | 5.70 | 2.83 | 2.88 | 2.51 | 13% / 27% | 0.09 | 0.35 | star_poached 12% (0.35/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.15/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 4.75 | 2.04 | 2.72 | 2.58 | 10% / 27% | 0.05 | 0.19 | star_poached 7% (0.19/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 74% | 13 (1978) · 54% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,783 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 96% | 260 (1982) · 69% | 730 (1991) · 14% | 1266 (2002) · 8% | 2017 (2016) · 8% | 2608 (2027) · 8% | 201 | $7,244,854 | $35,115,407 | -$68,244 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 133 (1980) · 100% | 260 (1982) · 100% | 920 (1995) · 100% | 1532 (2007) · 100% | 1997 (2016) · 100% | 2608 (2027) · 84% | 400 | $650,597,272,726 | $10,533,235,633,913 | $6,857,240,573,783 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 859 (1994) · 100% | 1297 (2002) · 100% | 1773 (2011) · 100% | 2474 (2025) · 89% | 400 | $1,077,833,065,449 | $17,398,766,957,471 | $10,870,186,177,281 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 202 (1981) · 100% | 260 (1982) · 100% | 885 (1994) · 90% | 1447 (2005) · 90% | 2018 (2016) · 90% | 2461 (2025) · 90% | 400 | $3,197,344,029,194 | $60,112,284,108,971 | $38,578,486,032,383 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 890 (1995) · 97% | 1377 (2004) · 97% | 1834 (2013) · 97% | 2295 (2021) · 97% | 400 | $2,598,887,298,502 | $38,718,974,272,677 | $27,735,285,558,724 |
| probe-garage | — | 4 (1978) · 100% | 710 (1991) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,239,516,045 | $964,773,691 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 254 (1982) · 35% | 260 (1982) · 92% | 1043 (1997) · 25% | — | — | — | 4 | $183,937 | $1,194,751 | -$1,874 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $8,037 | $259,242 | -$661 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 156 (1980) · 100% | 260 (1982) · 100% | 980 (1996) · 69% | 1565 (2007) · 24% | 2087 (2018) · 3% | 2608 (2027) · 2% | 104 | $105,668,093 | $2,612,425,552 | -$2,527,676 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 157 (1981) · 72% | 260 (1982) · 70% | 730 (1991) · 32% | 1252 (2001) · 32% | 1773 (2011) · 32% | 2427 (2024) · 25% | 52 | $4,469,298 | $26,396,871 | -$1,445 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4580 | 0 | — |
| naive | 164231 | 0 | — |
| hardware | 6739461 | 0 | — |
| platform | 5204998 | 0 | — |
| saas | 6294221 | 0 | — |
| moonshot | 4674047 | 0 | — |
| probe-garage | 91236 | 0 | — |
| probe-notree | 32447 | 0 | — |
| probe-spam | 21686 | 0 | — |
| probe-money | 331699 | 0 | — |
| probe-poach | 895779 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3899303 ticks in 948.9 s on 4 worker(s) → 431.3 ms of wall time per game, 4109 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 24.3 | 19.7 | 60.5 | 1118.6 |
| naive | 683.3 | 334.6 | 3997.4 | 1101.9 |
| hardware | 4233.3 | 4482.4 | 5504.0 | 1351.1 |
| platform | 3789.8 | 3970.6 | 4892.1 | 1219.2 |
| saas | 3497.5 | 3868.0 | 4475.4 | 1134.0 |
| moonshot | 3082.9 | 3240.9 | 4008.5 | 990.2 |
| probe-garage | 1488.8 | 1452.6 | 1744.2 | 426.0 |
| probe-notree | 198.1 | 118.1 | 464.6 | 365.6 |
| probe-spam | 75.1 | 67.5 | 140.7 | 406.5 |
| probe-money | 668.5 | 659.4 | 1239.9 | 600.2 |
| probe-poach | 1192.5 | 149.4 | 4428.9 | 1103.8 |

