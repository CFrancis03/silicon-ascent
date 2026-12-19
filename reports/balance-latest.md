# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: 0acf35b (working tree has uncommitted changes) · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `a7e20968ced49287` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 51%, platform 52%, saas 53%, moonshot 56% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 5.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: moonshot 56%; lead over #4 strategy: 5.5 pp | **PASS** | probe(s) winning ≥ 5%: probe-poach 21.0% vs parent hardware 51.0% (30.0 pp below; needs ≥ 15): ok |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2864 (n=466 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 20 (1978) | — | — | bankruptcy 112, sold 88 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 429 (1986) | — | — | bankruptcy 160, fired 28, timeout 12 |
| hardware | strategy | 200 | 51.0% (44.1%–57.8%) | 102 / 98 | 3472 (2044) | 2688 (2029) | legacy 102 | timeout 98 |
| platform | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3447 (2044) | 2686 (2029) | legacy 104 | timeout 96 |
| saas | strategy | 200 | 52.5% (45.6%–59.3%) | 105 / 95 | 3482 (2044) | 3365 (2042) | marketCap 104, dominance 1 | timeout 90, bankruptcy 5 |
| moonshot | strategy | 200 | 56.5% (49.6%–63.2%) | 113 / 87 | 3195 (2039) | 2960 (2034) | moonshot 47, dominance 43, legacy 22, marketCap 1 | timeout 81, bankruptcy 6 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 324 (1984) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 175 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1209 (2001) | — | — | bankruptcy 187, fired 13 |
| probe-poach | probe | 200 | 21.0% (15.9%–27.2%) | 42 / 158 | 330 (1984) | 2599 (2027) | legacy 42 | bankruptcy 126, timeout 31, fired 1 |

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
| dominance | 44 | 2853 (2032) | moonshot 43, saas 1 |
| legacy | 270 | 2686 (2029) | platform 104, hardware 102, probe-poach 42, moonshot 22 |
| marketCap | 105 | 3365 (2042) | saas 104, moonshot 1 |
| moonshot | 47 | 3172 (2038) | moonshot 47 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 1.03, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 15 | $5,509,962,788,935 | $4,722,038,825,351 | $7,836,486,493,979 | 0 (0.0%) |
| hardware | 166 | $10,738,400,113,426 | $7,922,887,247,149 | $15,581,409,324,037 | 0 (0.0%) |
| platform | 174 | $16,620,382,588,006 | $13,883,895,896,537 | $19,676,001,333,348 | 0 (0.0%) |
| saas | 195 | $59,134,052,093,330 | $53,499,237,023,617 | $59,669,952,621,415 | 104 (52.0%) |
| moonshot | 194 | $36,180,183,790,132 | $27,965,419,727,692 | $45,953,760,810,016 | 1 (0.5%) |
| probe-money | 2 | $349,309,429,428 | $320,948,557,503 | $377,670,301,354 | 0 (0.0%) |
| probe-poach | 57 | $8,237,883,318,242 | $6,017,724,595,361 | $10,379,116,840,170 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.633 (n 29; 0.456–0.949) | 0.000 | 0 (0%) | 0.245 (n 15; 0.235–0.262) | 2.373 | 14 (7%) | 0.132 (n 15; 0.124–0.150) | 2.233 | 0 (0%) |
| hardware | 0.245 (n 200; 0.204–0.293) | 0.318 | 0 (0%) | 0.578 (n 200; 0.476–0.675) | 5.746 | 199 (100%) | 0.908 (n 200; 0.763–1.092) | 6.575 | 103 (52%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.595 (n 200; 0.462–0.847) | 2.048 | 55 (28%) | 0.820 (n 200; 0.717–0.933) | 1.804 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 1.124 (n 195; 0.936–1.284) | 4.004 | 175 (88%) | 2.332 (n 195; 2.005–2.618) | 11.6 | 192 (96%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.543 (n 194; 0.295–0.714) | 1.077 | 30 (15%) | 1.060 (n 194; 0.660–1.562) | 3.645 | 39 (20%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 51; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 139; 0.000–0.014) | 0.000 | 0 (0%) | 0.127 (n 45; 0.068–0.184) | 0.499 | 3 (2%) | 0.057 (n 6; 0.050–0.080) | 0.069 | 0 (0%) |
| probe-poach | 0.396 (n 73; 0.321–0.494) | 0.236 | 0 (0%) | 0.339 (n 73; 0.272–0.431) | 5.501 | 72 (36%) | 0.288 (n 73; 0.259–0.334) | 2.714 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 1 (1%) | 1.000 (n 15; 1.000–1.000) | 1.000 | 15 (8%) | 0.000 (n 15; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 4 (2%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 64 (32%) | 0.000 (n 200; 0.000–0.000) | 3.000 | 162 (81%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 4 (2%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 195; 1.000–1.000) | 1.000 | 195 (98%) | 0.000 (n 195; 0.000–2.000) | 4.000 | 180 (90%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 194; 0.000–1.000) | 1.000 | 107 (54%) | 0.000 (n 194; 0.000–0.000) | 1.000 | 35 (18%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 51; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 139; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 45; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 6; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 73; 0.000–0.000) | 0.000 | 16 (8%) | 0.000 (n 73; 0.000–1.000) | 2.000 | 72 (36%) | 0.000 (n 73; 0.000–0.000) | 2.000 | 41 (21%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 3 (2%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 8 (4%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.101 (n 200; 0.000–1.278) | 1.243 | 165 (83%) |
| **platform** (calibrates) | 0.737 (n 200; 0.563–0.852) | 0.787 | 188 (94%) | 0.111 (n 200; 0.067–0.197) | 0.678 | 39 (20%) | 0.116 (n 200; 0.053–0.183) | 0.161 | 37 (19%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 51; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 139; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 45; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 6; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 73; 0.000–0.199) | 0.000 | 8 (4%) | 0.000 (n 73; 0.000–0.000) | 0.000 | 0 (0%) | 0.003 (n 73; 0.000–0.867) | 1.101 | 44 (22%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.866 (n 29; 7.371–8.003) | 11.3 | 137 (69%) | 4.681 (n 15; 4.569–4.894) | 7.702 | 29 (14%) | 4.685 (n 15; 4.549–4.868) | 7.243 | 12 (6%) |
| hardware | 8.073 (n 200; 7.204–8.764) | 8.045 | 200 (100%) | 6.112 (n 200; 5.708–6.423) | 7.632 | 199 (100%) | 6.500 (n 200; 5.981–7.382) | 8.369 | 192 (96%) |
| platform | 6.897 (n 200; 6.283–7.633) | 7.518 | 200 (100%) | 4.957 (n 200; 4.503–5.339) | 7.795 | 200 (100%) | 6.716 (n 200; 6.328–7.159) | 9.440 | 200 (100%) |
| saas | 5.922 (n 195; 5.158–6.566) | 6.161 | 175 (88%) | 4.526 (n 195; 4.249–4.847) | 7.181 | 186 (93%) | 6.842 (n 195; 6.259–7.329) | 9.922 | 194 (97%) |
| **moonshot** (calibrates) | 4.719 (n 194; 3.729–5.630) | 5.929 | 178 (89%) | 7.775 (n 194; 7.333–8.130) | 8.123 | 194 (97%) | 8.865 (n 194; 8.472–9.165) | 13.6 | 194 (97%) |
| probe-garage | 0.093 (n 200; 0.093–0.186) | 0.343 | 0 (0%) | 0.082 (n 200; 0.082–0.082) | 0.153 | 0 (0%) | 0.045 (n 200; 0.045–0.045) | 0.086 | 0 (0%) |
| probe-notree | 0.281 (n 51; 0.235–0.362) | 0.361 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 5.137 (n 139; 4.334–5.903) | 5.558 | 164 (82%) | 5.092 (n 45; 4.683–5.338) | 5.752 | 71 (36%) | 4.911 (n 6; 4.621–5.003) | 4.909 | 0 (0%) |
| probe-poach | 21.9 (n 73; 20.8–22.8) | 20.1 | 130 (65%) | 11.8 (n 73; 11.3–12.4) | 19.5 | 73 (37%) | 7.828 (n 73; 7.201–9.891) | 13.3 | 73 (37%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.124 | 2.332 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.737 | 0.111 | 0.116 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.719 | 7.775 | 8.865 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 71.8% (integrated 66.0%; minThirdParty × legacyThirdPartyMult 0.97).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 102 | 6 | 83 (81%) | 4 | 80 (78%) | 28% | 72 (71%) |
| moonshot | 22 | 2 | 15 (68%) | 2 | 15 (68%) | 52% | 14 (64%) |
| platform | 104 | 6 | 104 (100%) | 1 | 37 (36%) | 82% | 85 (82%) |
| probe-poach | 42 | 7.5 | 42 (100%) | 4 | 39 (93%) | 31% | 38 (90%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 38 | 40.0% | legacy 38 | 2951 (2034) |
| hardware | Platform Ecosystem × Open Platform | 51 | 22 | 43.1% | legacy 22 | 2973 (2034) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 16 | 36.4% | legacy 16 | 2951 (2034) |
| hardware | Vertical Integration | 105 | 64 | 61.0% | legacy 64 | 2644 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 26 | 53.1% | legacy 26 | 2835 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 38 | 67.9% | legacy 38 | 2622 (2028) |
| platform | Platform Ecosystem | 200 | 104 | 52.0% | legacy 104 | 2686 (2029) |
| platform | Platform Ecosystem × Open Platform | 177 | 90 | 50.8% | legacy 90 | 2691 (2029) |
| platform | Platform Ecosystem × Walled Garden | 23 | 14 | 60.9% | legacy 14 | 2600 (2027) |
| saas | Platform Ecosystem | 149 | 82 | 55.0% | marketCap 81, dominance 1 | 3365 (2042) |
| saas | Platform Ecosystem × Open Platform | 19 | 12 | 63.2% | marketCap 11, dominance 1 | 3425 (2043) |
| saas | Platform Ecosystem × Walled Garden | 59 | 30 | 50.8% | marketCap 30 | 3334 (2041) |
| saas | Platform Ecosystem × none | 71 | 40 | 56.3% | marketCap 40 | 3372 (2042) |
| saas | Vertical Integration | 46 | 23 | 50.0% | marketCap 23 | 3356 (2042) |
| saas | Vertical Integration × Open Platform | 11 | 6 | 54.5% | marketCap 6 | 3309 (2041) |
| saas | Vertical Integration × Walled Garden | 17 | 7 | 41.2% | marketCap 7 | 3404 (2043) |
| saas | Vertical Integration × none | 18 | 10 | 55.6% | marketCap 10 | 3361 (2042) |
| saas | none | 5 | 0 | 0.0% | — | — |
| saas | none × none | 5 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 53 | 48.6% | moonshot 25, dominance 21, legacy 6, marketCap 1 | 3043 (2036) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 21 | 44.7% | moonshot 11, dominance 8, legacy 2 | 3003 (2035) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 16 | 53.3% | dominance 7, moonshot 6, legacy 2, marketCap 1 | 3022 (2035) |
| moonshot | Platform Ecosystem × none | 32 | 16 | 50.0% | moonshot 8, dominance 6, legacy 2 | 3148 (2038) |
| moonshot | Vertical Integration | 85 | 60 | 70.6% | dominance 22, moonshot 22, legacy 16 | 2894 (2033) |
| moonshot | Vertical Integration × Open Platform | 41 | 30 | 73.2% | moonshot 12, legacy 10, dominance 8 | 2891 (2033) |
| moonshot | Vertical Integration × Walled Garden | 17 | 10 | 58.8% | dominance 7, moonshot 3 | 2792 (2031) |
| moonshot | Vertical Integration × none | 27 | 20 | 74.1% | dominance 7, moonshot 7, legacy 6 | 2906 (2033) |
| moonshot | none | 6 | 0 | 0.0% | — | — |
| moonshot | none × none | 6 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 112 (56%) | — | 88 (44%) | — | 112 (56.0%, 27 (1978)) | 0 (0%) |
| naive | 160 (80%) | 28 (14%) | — | 12 (6%) | 160 (80.0%, 366 (1985)) | 0 (0%) |
| hardware | — | — | — | 98 (100%) | — | — |
| platform | — | — | — | 96 (100%) | — | — |
| saas | 5 (5%) | — | — | 90 (95%) | 5 (2.5%, 446 (1986)) | 0 (0%) |
| moonshot | 6 (7%) | — | — | 81 (93%) | 6 (3.0%, 508 (1987)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 149 (74.5%, 301 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 175 (1981)) | 0 (0%) |
| probe-money | 187 (94%) | 13 (7%) | — | — | 65 (32.5%, 502 (1987)) | 0 (0%) |
| probe-poach | 126 (80%) | 1 (1%) | — | 31 (20%) | 126 (63.0%, 265 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 69% (71%) | 16% (17%) | 32% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 31% (30%) | 84% (83%) | 68% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (78%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 57% (55%) | 82% (83%) | 5% (7%) | 39% (41%) | — (48%) | — (0%) | — (2%) | — (44%) | 48% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | 43% (45%) | 18% (17%) | 95% (94%) | 61% (58%) | — (44%) | — (0%) | — (3%) | — (56%) | 52% (44%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 14% (14%) | 54% (53%) | 81% (82%) | — (7%) | — (0%) | — (0%) | — (9%) | 2% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (75%) | 67% (70%) | 21% (21%) | 44% (36%) | 19% (18%) | — (54%) | — (0%) | — (0%) | — (74%) | 74% (57%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 22% (21%) | 64% (65%) | 2% (12%) | 0% (0%) | — (14%) | — (0%) | — (0%) | — (17%) | 24% (17%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (18%) | 63% (53%) | 0% (0%) | 22% (23%) | 53% (43%) | — (43%) | — (0%) | — (0%) | — (51%) | 38% (30%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (11%) | 37% (48%) | 100% (100%) | 78% (75%) | 47% (55%) | — (43%) | — (0%) | — (0%) | — (39%) | 62% (27%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (67%) | 40% (42%) | 64% (66%) | 8% (11%) | 38% (37%) | — (32%) | — (0%) | — (0%) | — (30%) | 45% (24%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 60% (58%) | 36% (34%) | 92% (87%) | 62% (61%) | — (43%) | — (0%) | — (0%) | — (48%) | 55% (28%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 72% (76%) | 100% (100%) | 13% (21%) | 35% (37%) | — (42%) | — (0%) | — (0%) | — (63%) | 67% (43%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (68%) | 28% (25%) | 0% (0%) | 87% (78%) | 65% (61%) | — (18%) | — (0%) | — (0%) | — (20%) | 33% (16%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 49% (55%) | 0% (0%) | 58% (58%) | 45% (46%) | — (33%) | — (0%) | — (0%) | — (47%) | 52% (28%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 51% (45%) | 23% (17%) | 19% (16%) | 0% (0%) | — (25%) | — (0%) | — (0%) | — (44%) | 48% (25%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (67%) | 0% (0%) | 77% (83%) | 23% (24%) | 55% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 16% (13%) | 12% (9%) | 85% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (66%) | 100% (100%) | 84% (88%) | 88% (90%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (64%) | 100% (62%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 42% (51%) | 0% (0%) | 65% (68%) | 26% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 57% (33%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (68%) | 58% (50%) | 100% (100%) | 35% (31%) | 74% (72%) | — (0%) | — (0%) | — (0%) | — (32%) | 43% (32%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (8%) | 0% (0%) | 100% (100%) | 0% (0%) | 61% (60%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 75% (71%) | 0% (0%) | 100% (98%) | 39% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 67% (23%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (3%) | 50% (52%) | 0% (0%) | 21% (20%) | 85% (86%) | — (29%) | — (0%) | — (0%) | — (14%) | 64% (20%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (5%) | 50% (48%) | 63% (57%) | 28% (35%) | 15% (12%) | — (40%) | — (0%) | — (0%) | — (10%) | 36% (17%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (6%) | 48% (48%) | 9% (10%) | 10% (10%) | 90% (87%) | — (0%) | — (0%) | — (0%) | — (2%) | 52% (20%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (2%) | 51% (52%) | 91% (91%) | 90% (88%) | 10% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 48% (17%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 53% (50%) | 13% (12%) | 35% (38%) | 23% (24%) | — (0%) | — (0%) | — (0%) | — (2%) | 36% (19%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (7%) | 47% (50%) | 87% (89%) | 17% (15%) | 45% (44%) | — (0%) | — (0%) | — (0%) | — (1%) | 64% (18%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 10% (10%) | 81% (77%) | 55% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (7%) | 0% (0%) | 65% (78%) | 19% (21%) | 45% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 52% (55%) | 85% (84%) | 13% (12%) | 39% (40%) | — (30%) | — (0%) | — (0%) | — (39%) | 50% (19%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (30%) | 48% (46%) | 15% (17%) | 87% (86%) | 61% (57%) | — (28%) | — (0%) | — (0%) | — (39%) | 50% (19%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 72% (69%) | 41% (42%) | 11% (16%) | 50% (52%) | — (35%) | — (0%) | — (0%) | — (4%) | 69% (26%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (8%) | 28% (32%) | 59% (58%) | 89% (82%) | 50% (45%) | — (10%) | — (0%) | — (0%) | — (1%) | 31% (11%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (14%) | 82% (81%) | 8% (10%) | 44% (46%) | 41% (41%) | — (44%) | — (0%) | — (0%) | — (45%) | 83% (31%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 18% (20%) | 92% (90%) | 56% (52%) | 59% (56%) | — (14%) | — (0%) | — (0%) | — (11%) | 17% (6%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 51% (53%) | 56% (53%) | 0% (0%) | 36% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 62% (23%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (8%) | 49% (47%) | 0% (0%) | 57% (58%) | 64% (59%) | — (0%) | — (0%) | — (0%) | — (2%) | 38% (14%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (7%) | 4% (15%) | 15% (20%) | 86% (84%) | 50% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 2% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 7% (17%) | 51% (63%) | 14% (14%) | 48% (45%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 12% (28%) | 70% (67%) | 24% (21%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 17% (35%) | 24% (24%) | 56% (62%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 82% | 0.98 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 95% | 1.02 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 81% | 0.98 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 67% | 0.96 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 64% | 1.00 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 63% | 1.20 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 64% | 0.98 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 92% | 1.06 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 78% | 87% | 1.12 |
| Premium (`ds_premium`) | saas (0.60) | 58% | 58% | 1.00 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 51% | 1.13 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 77% | 0.93 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 85% | 1.06 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 68% | 65% | 0.95 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 98% | 100% | 1.03 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 86% | 85% | 0.99 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 63% | 1.10 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 87% | 90% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 91% | 1.01 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 53% | 1.06 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 87% | 0.98 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 81% | 1.05 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 78% | 65% | 0.84 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.01 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 86% | 87% | 1.01 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 72% | 1.04 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 82% | 89% | 1.08 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 82% | 1.02 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 92% | 1.03 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 51% | 0.96 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 58% | 57% | 0.99 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 84% | 86% | 1.03 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 63% | 51% | 0.81 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 67% | 70% | 1.05 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 62% | 56% | 0.91 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/102 | 0/104 | 0/105 | 0/113 | — | — | — | — | 0/42 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/102 | 0/104 | 0/105 | 0/113 | — | — | — | — | 0/42 |
| Research everything | purchasedCount > 121 | naive | — | — | 102/102 **WARN** | 103/104 **WARN** | 105/105 **WARN** | 113/113 **WARN** | — | — | — | — | 42/42 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/102 | 0/104 | 0/105 | 0/113 | — | — | — | — | 0/42 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/102 | 0/104 | 0/105 | 0/113 | — | — | — | — | 4/42 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/102 | 0/104 | 0/105 | 0/113 | — | — | — | — | 0/42 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 42 | 21.0% | hardware (51.0%; 30.0 pp above) | OK |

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
| moonshot | — | 56.5% | NO DATA | no Normal run saved |
| platform | — | 52.0% | NO DATA | no Normal run saved |
| saas | — | 52.5% | NO DATA | no Normal run saved |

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
| saas | archetype | enterprise_saas | 200 | 105 | 52.5% |
| saas | path | legacy | 195 | 105 | 53.8% |
| saas | path | marketCap | 5 | 0 | 0.0% |
| saas | pivoted | no | 5 | 0 | 0.0% |
| saas | pivoted | yes | 195 | 105 | 53.8% |
| moonshot | archetype | ai_agi | 89 | 55 | 61.8% |
| moonshot | archetype | ai_scale_fusion | 62 | 38 | 61.3% |
| moonshot | archetype | quantum_hardware | 49 | 20 | 40.8% |
| moonshot | path | marketCap | 178 | 97 | 54.5% |
| moonshot | path | moonshot | 22 | 16 | 72.7% |
| moonshot | pivoted | no | 22 | 16 | 72.7% |
| moonshot | pivoted | yes | 178 | 97 | 54.5% |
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
| probe-money | path | dominance | 198 | 0 | 0.0% |
| probe-money | path | marketCap | 2 | 0 | 0.0% |
| probe-money | pivoted | no | 198 | 0 | 0.0% |
| probe-money | pivoted | yes | 2 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 20 | 19.8% |
| probe-poach | archetype | hardware_premium | 99 | 22 | 22.2% |
| probe-poach | path | dominance | 148 | 21 | 14.2% |
| probe-poach | path | marketCap | 52 | 21 | 40.4% |
| probe-poach | pivoted | no | 148 | 21 | 14.2% |
| probe-poach | pivoted | yes | 52 | 21 | 40.4% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.51 | 0.00 | 0.51 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 44% (0.23/yr), recession_hits 19% (0.10/yr), bank_manager_visit 7% (0.04/yr), burnout_wave 7% (0.04/yr), local_paper_story 7% (0.04/yr) |
| naive | 4.30 | 1.48 | 2.82 | 2.45 | 13% / 22% | 0.08 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.14/yr), offsite_request 5% (0.13/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.13/yr) |
| hardware | 5.93 | 2.99 | 2.94 | 2.93 | 9% / 14% | 0.07 | 0.27 | star_poached 9% (0.27/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| platform | 6.05 | 2.78 | 3.27 | 3.27 | 8% / 14% | 0.03 | 0.25 | star_poached 8% (0.25/yr), outage_minor 5% (0.17/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), security_breach 4% (0.13/yr) |
| saas | 5.93 | 2.83 | 3.10 | 3.10 | 7% / 11% | 0.01 | 0.23 | star_poached 7% (0.23/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.79 | 2.54 | 3.24 | 3.24 | 8% / 18% | 0.02 | 0.23 | star_poached 7% (0.23/yr), outage_minor 6% (0.21/yr), critical_bug 5% (0.16/yr), viral_hit 4% (0.14/yr), hiring_fair 4% (0.12/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.47 | 14% / 20% | 0.12 | 0.00 | critical_bug 13% (0.19/yr), viral_hit 12% (0.18/yr), bad_review 8% (0.12/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.63 | 0.00 | 1.63 | 1.64 | 14% / 22% | 0.00 | 0.01 | critical_bug 11% (0.17/yr), viral_hit 9% (0.15/yr), supplier_shortage 8% (0.13/yr), bad_review 6% (0.10/yr), distribution_deal 6% (0.10/yr) |
| probe-spam | 1.51 | 0.00 | 1.51 | 1.51 | 17% / 17% | 0.01 | 0.01 | critical_bug 13% (0.20/yr), viral_hit 10% (0.15/yr), supplier_shortage 9% (0.14/yr), bad_review 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-money | 3.39 | 0.92 | 2.47 | 2.46 | 10% / 24% | 0.09 | 0.20 | star_poached 8% (0.20/yr), viral_hit 6% (0.16/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), bad_review 5% (0.12/yr) |
| probe-poach | 5.80 | 2.89 | 2.91 | 2.54 | 13% / 20% | 0.09 | 0.37 | star_poached 13% (0.37/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.78 | 2.06 | 2.72 | 2.61 | 10% / 24% | 0.05 | 0.20 | star_poached 7% (0.20/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.15/yr), bad_review 4% (0.10/yr), hiring_fair 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 74% | 13 (1978) · 54% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,783 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 96% | 260 (1982) · 69% | 730 (1991) · 14% | 1266 (2002) · 8% | 2017 (2016) · 8% | 2608 (2027) · 8% | 201 | $7,244,854 | $35,115,407 | -$68,244 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 133 (1980) · 100% | 260 (1982) · 100% | 920 (1995) · 100% | 1532 (2007) · 100% | 1997 (2016) · 100% | 2608 (2027) · 84% | 400 | $650,597,272,726 | $10,533,235,633,913 | $6,857,240,573,783 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 859 (1994) · 100% | 1297 (2002) · 100% | 1773 (2011) · 100% | 2475 (2025) · 89% | 400 | $1,077,833,065,509 | $17,344,524,158,314 | $10,870,186,128,226 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 202 (1981) · 100% | 260 (1982) · 100% | 892 (1995) · 98% | 1460 (2005) · 98% | 2023 (2016) · 98% | 2454 (2025) · 98% | 400 | $3,251,206,841,708 | $61,678,141,553,528 | $40,478,794,912,086 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 891 (1995) · 97% | 1378 (2004) · 97% | 1838 (2013) · 97% | 2295 (2021) · 97% | 400 | $2,573,090,073,797 | $38,185,892,218,441 | $26,751,299,424,614 |
| probe-garage | — | 4 (1978) · 100% | 707 (1991) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,238,198,348 | $959,278,669 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 254 (1982) · 35% | 260 (1982) · 92% | 1043 (1997) · 26% | — | — | — | 4 | $191,679 | $1,199,853 | -$2,144 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 10% | — | — | — | — | 2 | $8,037 | $259,242 | -$662 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 156 (1980) · 100% | 260 (1982) · 100% | 980 (1996) · 70% | 1565 (2007) · 23% | 2087 (2018) · 3% | 2608 (2027) · 1% | 102 | $104,338,606 | $2,580,699,080 | -$2,103,865 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 157 (1981) · 72% | 260 (1982) · 70% | 730 (1991) · 37% | 1252 (2001) · 37% | 1773 (2011) · 37% | 2424 (2024) · 28% | 59 | $4,837,883 | $29,149,688 | -$1,125 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4580 | 0 | — |
| naive | 164231 | 0 | — |
| hardware | 6731611 | 0 | — |
| platform | 5195992 | 0 | — |
| saas | 6917165 | 0 | — |
| moonshot | 4623529 | 0 | — |
| probe-garage | 90576 | 0 | — |
| probe-notree | 31747 | 0 | — |
| probe-spam | 21749 | 0 | — |
| probe-money | 316456 | 0 | — |
| probe-poach | 1053439 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3976685 ticks in 1681.8 s on 4 worker(s) → 764.5 ms of wall time per game, 2364 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 41.5 | 36.3 | 112.9 | 1910.2 |
| naive | 1501.8 | 762.7 | 8685.8 | 2422.0 |
| hardware | 6865.5 | 7228.8 | 8595.2 | 2192.2 |
| platform | 7192.1 | 7434.4 | 9815.5 | 2314.8 |
| saas | 5104.0 | 3643.7 | 10998.5 | 1525.8 |
| moonshot | 5890.9 | 5948.5 | 8484.3 | 1902.1 |
| probe-garage | 2956.5 | 2811.3 | 3869.6 | 845.9 |
| probe-notree | 417.1 | 270.3 | 1008.5 | 776.3 |
| probe-spam | 150.9 | 139.1 | 284.3 | 814.9 |
| probe-money | 1353.2 | 1332.6 | 2444.9 | 1218.6 |
| probe-poach | 2072.3 | 240.0 | 7462.0 | 1681.1 |

