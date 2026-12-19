# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1`
Commit: unknown · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `cf30f1207049f644` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 53%, platform 54%, moonshot 56%, hardware 57% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 5.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: hardware 57%; lead over #4 strategy: 5.0 pp | **PASS** | probe(s) winning ≥ 5%: probe-poach 21.0% vs parent hardware 57.5% (36.5 pp below; needs ≥ 15): ok |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2887 (n=481 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 20 (1978) | — | — | bankruptcy 112, sold 88 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 429 (1986) | — | — | bankruptcy 160, fired 28, timeout 12 |
| novice | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 2976 (2035) | — | — | fired 96, timeout 89, bankruptcy 15 |
| hardware | strategy | 200 | 57.5% (50.6%–64.1%) | 115 / 85 | 3277 (2040) | 2756 (2030) | legacy 115 | timeout 85 |
| platform | strategy | 200 | 53.5% (46.6%–60.3%) | 107 / 93 | 3177 (2038) | 2673 (2029) | legacy 107 | timeout 93 |
| saas | strategy | 200 | 52.5% (45.6%–59.3%) | 105 / 95 | 3460 (2044) | 3339 (2041) | marketCap 105 | timeout 90, bankruptcy 5 |
| moonshot | strategy | 200 | 56.0% (49.1%–62.7%) | 112 / 88 | 3194 (2039) | 2971 (2034) | dominance 61, moonshot 29, legacy 20, marketCap 2 | timeout 82, bankruptcy 6 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 324 (1984) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 175 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1209 (2001) | — | — | bankruptcy 187, fired 13 |
| probe-poach | probe | 200 | 21.0% (15.9%–27.2%) | 42 / 158 | 330 (1984) | 2618 (2028) | legacy 42 | bankruptcy 126, timeout 31, fired 1 |

- **random** — Random: Each week takes 0–2 random valid actions, uniform over the action types that have a valid instance (with frequency caps).
- **naive** — Naive (research everything, hire max): Hires every affordable candidate, upgrades the office when full, queues every available node cheapest-first, ships one default product per category, raises every round at max.
- **novice** — Novice (naive + advisor): The naive bot that heeds the advisor: holds what the shown advice says to hold for a quarter, and applies the top item's fix each week.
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
| dominance | 61 | 2945 (2034) | moonshot 61 |
| legacy | 284 | 2703 (2029) | hardware 115, platform 107, probe-poach 42, moonshot 20 |
| marketCap | 107 | 3346 (2042) | saas 105, moonshot 2 |
| moonshot | 29 | 3169 (2038) | moonshot 29 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 0.96, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 15 | $5,509,962,788,935 | $4,722,038,825,351 | $7,836,486,493,979 | 0 (0.0%) |
| novice | 135 | $8,096,692,846,589 | $6,314,127,795,899 | $16,596,182,651,402 | 0 (0.0%) |
| hardware | 159 | $10,410,961,473,611 | $7,312,470,168,351 | $15,312,309,511,171 | 0 (0.0%) |
| platform | 170 | $15,411,202,748,147 | $12,982,117,480,984 | $18,627,148,817,595 | 0 (0.0%) |
| saas | 195 | $55,112,557,769,722 | $48,944,102,843,339 | $55,552,600,716,168 | 105 (52.5%) |
| moonshot | 194 | $35,276,387,465,858 | $29,155,832,601,722 | $42,127,986,991,879 | 2 (1.0%) |
| probe-money | 2 | $349,309,429,428 | $320,948,557,503 | $377,670,301,354 | 0 (0.0%) |
| probe-poach | 57 | $8,359,284,401,489 | $6,017,724,595,361 | $10,676,720,923,861 | 0 (0.0%) |

## Contract research and the Dominance clock (M35)

Labs: Σ contract research spend ÷ Σ revenue over every finished run's weeks in era 4+ and in eras 5–6; "using labs" = runs that spent on labs in eras 5–6, and their share. Dominance: the median over runs of each run's era-6 median x (5th-best qualifying share ÷ the bar; p25–p75) and the median longest run of weeks at x ≥ 1 (era 5+).

| Bot | Runs | Labs ÷ revenue, era 4+ | Era 5–6 | Using labs (era 5–6) · share | Era-6 median x | Longest at bar (wk) | Dominance wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 200 | 9.44% | 9.45% | 200 · 9.45% | 0.52 (n 162; 0.41–0.61) | 0 | 0 |
| platform | 200 | 9.28% | 9.29% | 200 · 9.29% | 0.52 (n 174; 0.46–0.61) | 0 | 0 |
| saas | 200 | 9.27% | 9.27% | 195 · 9.27% | 0.50 (n 195; 0.44–0.56) | 0 | 0 |
| moonshot | 200 | 9.28% | 9.28% | 194 · 9.28% | 0.71 (n 194; 0.64–0.80) | 0 | 61 |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.633 (n 29; 0.456–0.949) | 0.000 | 0 (0%) | 0.245 (n 15; 0.235–0.262) | 2.373 | 14 (7%) | 0.132 (n 15; 0.124–0.150) | 2.233 | 0 (0%) |
| novice | 0.344 (n 182; 0.249–0.453) | 0.616 | 0 (0%) | 0.321 (n 146; 0.285–0.364) | 2.247 | 74 (37%) | 0.256 (n 144; 0.213–0.346) | 2.969 | 0 (0%) |
| hardware | 0.245 (n 200; 0.204–0.293) | 0.318 | 0 (0%) | 0.577 (n 200; 0.475–0.694) | 5.746 | 199 (100%) | 0.804 (n 200; 0.675–1.001) | 6.261 | 86 (43%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.595 (n 200; 0.462–0.849) | 2.048 | 55 (28%) | 0.760 (n 200; 0.669–0.885) | 1.733 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 1.124 (n 195; 0.936–1.284) | 4.004 | 175 (88%) | 2.232 (n 195; 1.896–2.519) | 11.4 | 191 (96%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.543 (n 194; 0.295–0.702) | 1.077 | 30 (15%) | 0.925 (n 194; 0.602–1.570) | 3.557 | 35 (18%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 51; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 139; 0.000–0.014) | 0.000 | 0 (0%) | 0.127 (n 45; 0.068–0.184) | 0.499 | 3 (2%) | 0.057 (n 6; 0.050–0.080) | 0.069 | 0 (0%) |
| probe-poach | 0.396 (n 73; 0.321–0.494) | 0.236 | 0 (0%) | 0.339 (n 73; 0.272–0.431) | 5.501 | 72 (36%) | 0.288 (n 73; 0.259–0.334) | 2.714 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 15; 1.000–1.000) | 1.000 | 15 (8%) | 0.000 (n 15; 0.000–0.000) | 1.000 | 0 (0%) |
| novice | 0.000 (n 182; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 146; 1.000–1.000) | 1.000 | 146 (73%) | 0.000 (n 144; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 2 (1%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 25 (13%) | 0.000 (n 200; 0.000–0.000) | 2.000 | 101 (51%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 195; 1.000–1.000) | 1.000 | 194 (97%) | 0.000 (n 195; 0.000–0.000) | 3.000 | 157 (79%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 194; 0.000–1.000) | 1.000 | 107 (54%) | 0.000 (n 194; 0.000–0.000) | 1.000 | 15 (8%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 51; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 139; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 45; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 6; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 73; 0.000–0.000) | 0.000 | 9 (5%) | 0.000 (n 73; 0.000–1.000) | 1.000 | 71 (36%) | 0.000 (n 73; 0.000–0.000) | 1.000 | 25 (13%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 29; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 15; 0.000–0.000) | 0.000 | 3 (2%) |
| novice | 0.000 (n 182; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 146; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 144; 0.000–0.000) | 0.000 | 17 (9%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 8 (4%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.079 (n 200; 0.000–1.258) | 1.229 | 160 (80%) |
| **platform** (calibrates) | 0.729 (n 200; 0.557–0.846) | 0.779 | 188 (94%) | 0.110 (n 200; 0.066–0.195) | 0.671 | 34 (17%) | 0.113 (n 200; 0.048–0.183) | 0.149 | 41 (21%) |
| saas | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 51; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 139; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 45; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 6; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 73; 0.000–0.199) | 0.000 | 8 (4%) | 0.000 (n 73; 0.000–0.000) | 0.000 | 0 (0%) | 0.002 (n 73; 0.000–0.867) | 1.090 | 44 (22%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.866 (n 29; 7.371–8.003) | 11.3 | 137 (69%) | 4.681 (n 15; 4.569–4.894) | 7.702 | 29 (14%) | 4.685 (n 15; 4.549–4.868) | 7.243 | 12 (6%) |
| novice | 6.617 (n 182; 6.072–7.196) | 10.1 | 200 (100%) | 6.361 (n 146; 6.154–6.554) | 7.424 | 182 (91%) | 4.904 (n 144; 4.744–5.050) | 7.669 | 142 (71%) |
| hardware | 8.073 (n 200; 7.204–8.764) | 8.045 | 200 (100%) | 6.101 (n 200; 5.704–6.409) | 7.632 | 199 (100%) | 6.531 (n 200; 5.959–7.481) | 8.346 | 190 (95%) |
| platform | 6.897 (n 200; 6.283–7.633) | 7.518 | 200 (100%) | 4.957 (n 200; 4.499–5.339) | 7.795 | 200 (100%) | 6.701 (n 200; 6.281–7.154) | 9.409 | 200 (100%) |
| saas | 5.922 (n 195; 5.158–6.566) | 6.161 | 175 (88%) | 4.526 (n 195; 4.249–4.847) | 7.181 | 186 (93%) | 6.915 (n 195; 6.307–7.336) | 9.908 | 194 (97%) |
| **moonshot** (calibrates) | 4.719 (n 194; 3.729–5.630) | 5.929 | 178 (89%) | 7.761 (n 194; 7.337–8.137) | 8.122 | 194 (97%) | 8.787 (n 194; 8.444–9.156) | 13.5 | 194 (97%) |
| probe-garage | 0.093 (n 200; 0.093–0.186) | 0.343 | 0 (0%) | 0.082 (n 200; 0.082–0.082) | 0.153 | 0 (0%) | 0.045 (n 200; 0.045–0.045) | 0.086 | 0 (0%) |
| probe-notree | 0.281 (n 51; 0.235–0.362) | 0.361 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 5.137 (n 139; 4.334–5.903) | 5.558 | 164 (82%) | 5.092 (n 45; 4.683–5.338) | 5.752 | 71 (36%) | 4.911 (n 6; 4.621–5.003) | 4.909 | 0 (0%) |
| probe-poach | 21.9 (n 73; 20.8–22.8) | 20.1 | 130 (65%) | 11.8 (n 73; 11.3–12.4) | 19.5 | 73 (37%) | 7.828 (n 73; 7.201–9.891) | 13.3 | 73 (37%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.124 | 2.232 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.729 | 0.110 | 0.113 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.719 | 7.761 | 8.787 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 72.5% (integrated 66.6%; minThirdParty × legacyThirdPartyMult 0.98).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 115 | 6 | 96 (83%) | 4 | 94 (82%) | 28% | 89 (77%) |
| moonshot | 20 | 2 | 12 (60%) | 2 | 12 (60%) | 53% | 12 (60%) |
| platform | 107 | 5 | 106 (99%) | 1 | 39 (36%) | 80% | 89 (83%) |
| probe-poach | 42 | 7.5 | 42 (100%) | 4 | 39 (93%) | 32% | 38 (90%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 46 | 48.4% | legacy 46 | 3189 (2039) |
| hardware | Platform Ecosystem × Open Platform | 51 | 23 | 45.1% | legacy 23 | 3237 (2040) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 23 | 52.3% | legacy 23 | 2817 (2031) |
| hardware | Vertical Integration | 105 | 69 | 65.7% | legacy 69 | 2642 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 26 | 53.1% | legacy 26 | 2893 (2033) |
| hardware | Vertical Integration × Walled Garden | 56 | 43 | 76.8% | legacy 43 | 2561 (2027) |
| platform | Platform Ecosystem | 200 | 107 | 53.5% | legacy 107 | 2673 (2029) |
| platform | Platform Ecosystem × Open Platform | 177 | 94 | 53.1% | legacy 94 | 2660 (2028) |
| platform | Platform Ecosystem × Walled Garden | 23 | 13 | 56.5% | legacy 13 | 2732 (2030) |
| saas | Platform Ecosystem | 149 | 81 | 54.4% | marketCap 81 | 3339 (2041) |
| saas | Platform Ecosystem × Open Platform | 19 | 13 | 68.4% | marketCap 13 | 3313 (2041) |
| saas | Platform Ecosystem × Walled Garden | 59 | 29 | 49.2% | marketCap 29 | 3364 (2042) |
| saas | Platform Ecosystem × none | 71 | 39 | 54.9% | marketCap 39 | 3339 (2041) |
| saas | Vertical Integration | 46 | 24 | 52.2% | marketCap 24 | 3359 (2042) |
| saas | Vertical Integration × Open Platform | 11 | 8 | 72.7% | marketCap 8 | 3339 (2041) |
| saas | Vertical Integration × Walled Garden | 17 | 7 | 41.2% | marketCap 7 | 3365 (2042) |
| saas | Vertical Integration × none | 18 | 9 | 50.0% | marketCap 9 | 3352 (2042) |
| saas | none | 5 | 0 | 0.0% | — | — |
| saas | none × none | 5 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 109 | 59 | 54.1% | dominance 34, moonshot 18, legacy 6, marketCap 1 | 3038 (2036) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 25 | 53.2% | dominance 12, moonshot 9, legacy 3, marketCap 1 | 3012 (2035) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 18 | 60.0% | dominance 14, moonshot 3, legacy 1 | 2982 (2035) |
| moonshot | Platform Ecosystem × none | 32 | 16 | 50.0% | dominance 8, moonshot 6, legacy 2 | 3181 (2038) |
| moonshot | Vertical Integration | 85 | 53 | 62.4% | dominance 27, legacy 14, moonshot 11, marketCap 1 | 2918 (2033) |
| moonshot | Vertical Integration × Open Platform | 41 | 26 | 63.4% | dominance 11, legacy 9, moonshot 5, marketCap 1 | 2891 (2033) |
| moonshot | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | dominance 8, moonshot 3 | 3057 (2036) |
| moonshot | Vertical Integration × none | 27 | 16 | 59.3% | dominance 8, legacy 5, moonshot 3 | 2926 (2034) |
| moonshot | none | 6 | 0 | 0.0% | — | — |
| moonshot | none × none | 6 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk | Top bankruptcy causes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 112 (56%) | — | 88 (44%) | — | 112 (56.0%, 27 (1978)) | 0 (0%) | one-off 78, office 23, no-product 6, payroll 5 |
| naive | 160 (80%) | 28 (14%) | — | 12 (6%) | 160 (80.0%, 366 (1985)) | 0 (0%) | one-off 142, era-costs 13, revenue-drop 5 |
| novice | 15 (8%) | 96 (48%) | — | 89 (45%) | 15 (7.5%, 541 (1988)) | 0 (0%) | one-off 9, revenue-drop 5, era-costs 1 |
| hardware | — | — | — | 85 (100%) | — | — | — |
| platform | — | — | — | 93 (100%) | — | — | — |
| saas | 5 (5%) | — | — | 90 (95%) | 5 (2.5%, 446 (1986)) | 0 (0%) | one-off 4, revenue-drop 1 |
| moonshot | 6 (7%) | — | — | 82 (93%) | 6 (3.0%, 508 (1987)) | 0 (0%) | one-off 6 |
| probe-garage | — | — | — | 200 (100%) | — | — | — |
| probe-notree | 200 (100%) | — | — | — | 149 (74.5%, 301 (1983)) | 0 (0%) | revenue-drop 104, one-off 96 |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 175 (1981)) | 0 (0%) | one-off 197, payroll 2, revenue-drop 1 |
| probe-money | 187 (94%) | 13 (7%) | — | — | 65 (32.5%, 502 (1987)) | 0 (0%) | one-off 169, revenue-drop 18 |
| probe-poach | 126 (80%) | 1 (1%) | — | 31 (20%) | 126 (63.0%, 265 (1983)) | 0 (0%) | one-off 121, revenue-drop 5 |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | novice | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | — (100%) | 0% (0%) | 73% (71%) | 16% (17%) | 33% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | — (0%) | 100% (100%) | 27% (30%) | 84% (83%) | 67% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (78%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | — (0%) | 55% (55%) | 82% (83%) | 1% (7%) | 36% (41%) | — (48%) | — (0%) | — (2%) | — (44%) | 48% (43%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (75%) | — (100%) | 45% (45%) | 18% (17%) | 99% (94%) | 64% (58%) | — (44%) | — (0%) | — (3%) | — (56%) | 52% (44%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | — (0%) | 10% (10%) | 17% (14%) | 59% (53%) | 79% (82%) | — (7%) | — (0%) | — (0%) | — (9%) | 2% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (75%) | — (100%) | 70% (70%) | 18% (21%) | 40% (36%) | 21% (18%) | — (54%) | — (0%) | — (0%) | — (74%) | 74% (57%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | — (0%) | 21% (21%) | 65% (65%) | 1% (12%) | 0% (0%) | — (14%) | — (0%) | — (0%) | — (17%) | 24% (17%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (18%) | — (53%) | 60% (53%) | 0% (0%) | 23% (23%) | 47% (43%) | — (43%) | — (0%) | — (0%) | — (51%) | 38% (30%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (11%) | — (42%) | 40% (48%) | 100% (100%) | 77% (75%) | 53% (55%) | — (43%) | — (0%) | — (0%) | — (39%) | 62% (27%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (67%) | — (100%) | 37% (42%) | 62% (66%) | 8% (11%) | 38% (37%) | — (32%) | — (0%) | — (0%) | — (30%) | 45% (24%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | — (0%) | 63% (58%) | 38% (34%) | 92% (87%) | 63% (61%) | — (43%) | — (0%) | — (0%) | — (48%) | 55% (28%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | — (0%) | 75% (76%) | 100% (100%) | 11% (21%) | 33% (37%) | — (42%) | — (0%) | — (0%) | — (63%) | 67% (43%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (68%) | — (100%) | 25% (25%) | 0% (0%) | 89% (78%) | 67% (61%) | — (18%) | — (0%) | — (0%) | — (20%) | 33% (16%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | — (0%) | 50% (55%) | 0% (0%) | 57% (58%) | 48% (46%) | — (33%) | — (0%) | — (0%) | — (47%) | 52% (28%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | — (0%) | 50% (45%) | 20% (17%) | 18% (16%) | 0% (0%) | — (25%) | — (0%) | — (0%) | — (44%) | 48% (25%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (67%) | — (100%) | 0% (0%) | 80% (83%) | 25% (24%) | 52% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | — (0%) | 0% (0%) | 18% (13%) | 13% (9%) | 86% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (66%) | — (100%) | 100% (100%) | 82% (88%) | 87% (90%) | 14% (19%) | — (0%) | — (0%) | — (0%) | — (64%) | 100% (62%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | — (0%) | 50% (51%) | 0% (0%) | 68% (68%) | 29% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 57% (33%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (68%) | — (100%) | 50% (50%) | 100% (100%) | 32% (31%) | 71% (72%) | — (0%) | — (0%) | — (0%) | — (32%) | 43% (32%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (8%) | — (76%) | 0% (0%) | 100% (100%) | 0% (0%) | 60% (60%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | — (0%) | 70% (71%) | 0% (0%) | 100% (98%) | 40% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 67% (23%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (3%) | — (9%) | 57% (52%) | 0% (0%) | 17% (20%) | 86% (86%) | — (29%) | — (0%) | — (0%) | — (14%) | 64% (20%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (5%) | — (64%) | 43% (48%) | 64% (57%) | 28% (35%) | 14% (12%) | — (40%) | — (0%) | — (0%) | — (10%) | 36% (17%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (6%) | — (1%) | 43% (48%) | 9% (10%) | 9% (10%) | 88% (87%) | — (0%) | — (0%) | — (0%) | — (2%) | 52% (20%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (2%) | — (67%) | 51% (50%) | 91% (91%) | 91% (88%) | 13% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 48% (17%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | — (0%) | 57% (50%) | 12% (12%) | 34% (38%) | 26% (24%) | — (0%) | — (0%) | — (0%) | — (2%) | 36% (19%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (7%) | — (68%) | 43% (50%) | 88% (89%) | 20% (15%) | 46% (44%) | — (0%) | — (0%) | — (0%) | — (1%) | 64% (18%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | — (0%) | 0% (0%) | 8% (11%) | 81% (77%) | 50% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (7%) | — (68%) | 0% (0%) | 64% (75%) | 19% (21%) | 50% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | — (0%) | 56% (55%) | 85% (84%) | 14% (12%) | 40% (40%) | — (30%) | — (0%) | — (0%) | — (39%) | 50% (19%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (30%) | — (97%) | 44% (46%) | 15% (17%) | 86% (86%) | 60% (57%) | — (28%) | — (0%) | — (0%) | — (39%) | 50% (19%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | — (0%) | 70% (69%) | 39% (42%) | 12% (16%) | 54% (52%) | — (35%) | — (0%) | — (0%) | — (4%) | 69% (26%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (8%) | — (73%) | 30% (32%) | 61% (58%) | 88% (82%) | 46% (45%) | — (10%) | — (0%) | — (0%) | — (1%) | 31% (11%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (14%) | — (81%) | 80% (81%) | 9% (10%) | 42% (46%) | 42% (41%) | — (44%) | — (0%) | — (0%) | — (45%) | 83% (31%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | — (0%) | 20% (20%) | 91% (90%) | 58% (52%) | 58% (56%) | — (14%) | — (0%) | — (0%) | — (11%) | 17% (6%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | — (0%) | 52% (53%) | 53% (53%) | 0% (0%) | 42% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 62% (23%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (8%) | — (68%) | 48% (47%) | 0% (0%) | 60% (58%) | 58% (59%) | — (0%) | — (0%) | — (0%) | — (2%) | 38% (14%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (7%) | — (46%) | 2% (14%) | 14% (18%) | 84% (84%) | 55% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 2% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | — (0%) | 9% (17%) | 52% (64%) | 16% (14%) | 44% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | — (1%) | 0% (0%) | 15% (30%) | 72% (69%) | 21% (23%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | — (0%) | 0% (0%) | 10% (30%) | 23% (24%) | 64% (66%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 73% | 1.03 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 82% | 0.99 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 99% | 1.06 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.97 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 65% | 1.01 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 60% | 1.14 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 62% | 0.93 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 92% | 1.06 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 78% | 89% | 1.14 |
| Premium (`ds_premium`) | saas (0.60) | 58% | 57% | 0.99 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 50% | 1.12 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.97 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 86% | 1.07 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 68% | 68% | 0.99 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 98% | 100% | 1.03 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 86% | 86% | 1.00 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 64% | 1.11 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 87% | 88% | 1.01 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 91% | 1.00 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 57% | 1.15 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 88% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 81% | 1.05 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 75% | 64% | 0.86 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.02 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 86% | 86% | 1.00 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 70% | 1.03 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 82% | 88% | 1.07 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 91% | 1.01 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 52% | 0.98 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 58% | 60% | 1.03 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 84% | 84% | 1.00 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 64% | 52% | 0.82 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 69% | 72% | 1.05 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 66% | 64% | 0.97 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | novice | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | — | 0/115 | 0/107 | 0/105 | 0/112 | — | — | — | — | 0/42 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | — | 0/115 | 0/107 | 0/105 | 0/112 | — | — | — | — | 0/42 |
| Research everything | purchasedCount > 121 | naive | — | — | — | 115/115 **WARN** | 105/107 **WARN** | 105/105 **WARN** | 112/112 **WARN** | — | — | — | — | 42/42 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | — | 0/115 | 0/107 | 0/105 | 0/112 | — | — | — | — | 0/42 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | — | 0/115 | 0/107 | 0/105 | 0/112 | — | — | — | — | 4/42 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | — | 0/115 | 0/107 | 0/105 | 0/112 | — | — | — | — | 0/42 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 42 | 21.0% | hardware (57.5%; 36.5 pp above) | OK |

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 98% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | — | 57.5% | NO DATA | no Normal run saved |
| moonshot | — | 56.0% | NO DATA | no Normal run saved |
| platform | — | 53.5% | NO DATA | no Normal run saved |
| saas | — | 52.5% | NO DATA | no Normal run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 58 | 64.4% |
| hardware | archetype | hardware_premium | 110 | 57 | 51.8% |
| hardware | path | dominance | 42 | 42 | 100.0% |
| hardware | path | marketCap | 158 | 73 | 46.2% |
| hardware | pivoted | no | 42 | 42 | 100.0% |
| hardware | pivoted | yes | 158 | 73 | 46.2% |
| platform | archetype | platform_ads | 200 | 107 | 53.5% |
| platform | path | legacy | 70 | 70 | 100.0% |
| platform | path | marketCap | 130 | 37 | 28.5% |
| platform | pivoted | no | 70 | 70 | 100.0% |
| platform | pivoted | yes | 130 | 37 | 28.5% |
| saas | archetype | enterprise_saas | 200 | 105 | 52.5% |
| saas | path | legacy | 195 | 105 | 53.8% |
| saas | path | marketCap | 5 | 0 | 0.0% |
| saas | pivoted | no | 5 | 0 | 0.0% |
| saas | pivoted | yes | 195 | 105 | 53.8% |
| moonshot | archetype | ai_agi | 89 | 47 | 52.8% |
| moonshot | archetype | ai_scale_fusion | 62 | 45 | 72.6% |
| moonshot | archetype | quantum_hardware | 49 | 20 | 40.8% |
| moonshot | path | marketCap | 188 | 106 | 56.4% |
| moonshot | path | moonshot | 12 | 6 | 50.0% |
| moonshot | pivoted | no | 12 | 6 | 50.0% |
| moonshot | pivoted | yes | 188 | 106 | 56.4% |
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
| probe-poach | path | dominance | 147 | 20 | 13.6% |
| probe-poach | path | marketCap | 53 | 22 | 41.5% |
| probe-poach | pivoted | no | 147 | 20 | 13.6% |
| probe-poach | pivoted | yes | 53 | 22 | 41.5% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.51 | 0.00 | 0.51 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 44% (0.23/yr), recession_hits 19% (0.10/yr), bank_manager_visit 7% (0.04/yr), burnout_wave 7% (0.04/yr), local_paper_story 7% (0.04/yr) |
| naive | 4.30 | 1.48 | 2.82 | 2.45 | 13% / 22% | 0.08 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.14/yr), offsite_request 5% (0.13/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.13/yr) |
| novice | 6.31 | 3.02 | 3.29 | 3.27 | 8% / 19% | 0.09 | 0.24 | star_poached 7% (0.24/yr), hiring_fair 4% (0.13/yr), viral_hit 4% (0.13/yr), offsite_request 4% (0.13/yr), union_drive 4% (0.12/yr) |
| hardware | 5.91 | 2.99 | 2.92 | 2.90 | 9% / 16% | 0.07 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.13/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| platform | 6.03 | 2.76 | 3.27 | 3.27 | 8% / 13% | 0.03 | 0.24 | star_poached 7% (0.24/yr), outage_minor 5% (0.16/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), security_breach 4% (0.13/yr) |
| saas | 5.92 | 2.83 | 3.09 | 3.09 | 7% / 12% | 0.01 | 0.23 | star_poached 7% (0.23/yr), critical_bug 5% (0.14/yr), viral_hit 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.77 | 2.55 | 3.23 | 3.23 | 8% / 18% | 0.02 | 0.23 | star_poached 7% (0.23/yr), outage_minor 6% (0.21/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.13/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.47 | 14% / 20% | 0.12 | 0.00 | critical_bug 13% (0.19/yr), viral_hit 12% (0.18/yr), bad_review 8% (0.12/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-notree | 1.63 | 0.00 | 1.63 | 1.64 | 14% / 22% | 0.00 | 0.01 | critical_bug 11% (0.17/yr), viral_hit 9% (0.15/yr), supplier_shortage 8% (0.13/yr), bad_review 6% (0.10/yr), distribution_deal 6% (0.10/yr) |
| probe-spam | 1.51 | 0.00 | 1.51 | 1.51 | 17% / 17% | 0.01 | 0.01 | critical_bug 13% (0.20/yr), viral_hit 10% (0.15/yr), supplier_shortage 9% (0.14/yr), bad_review 8% (0.12/yr), distribution_deal 8% (0.12/yr) |
| probe-money | 3.39 | 0.92 | 2.47 | 2.46 | 10% / 24% | 0.09 | 0.20 | star_poached 8% (0.20/yr), viral_hit 6% (0.16/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), bad_review 5% (0.12/yr) |
| probe-poach | 5.80 | 2.89 | 2.91 | 2.54 | 13% / 20% | 0.09 | 0.36 | star_poached 13% (0.36/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.94 | 2.16 | 2.78 | 2.69 | 9% / 24% | 0.06 | 0.20 | star_poached 7% (0.20/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.15/yr), hiring_fair 4% (0.11/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 74% | 13 (1978) · 54% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,783 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 120 (1980) · 96% | 260 (1982) · 69% | 730 (1991) · 14% | 1266 (2002) · 8% | 2017 (2016) · 8% | 2608 (2027) · 8% | 201 | $7,244,854 | $35,115,407 | -$68,244 |
| novice | 0 (1978) · 100% | 5 (1978) · 100% | 128 (1980) · 100% | 260 (1982) · 100% | 730 (1991) · 91% | 1252 (2001) · 73% | 1786 (2012) · 72% | 2326 (2022) · 68% | 400 | $335,749,101,751 | $7,552,932,743,043 | $2,228,299,670,125 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 133 (1980) · 100% | 260 (1982) · 100% | 920 (1995) · 100% | 1532 (2007) · 100% | 2009 (2016) · 100% | 2608 (2027) · 81% | 400 | $647,464,214,195 | $9,991,405,642,439 | $5,725,331,691,437 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 859 (1994) · 100% | 1297 (2002) · 100% | 1773 (2011) · 100% | 2485 (2025) · 87% | 400 | $1,104,605,640,636 | $16,297,787,268,615 | $7,613,714,947,497 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 202 (1981) · 100% | 260 (1982) · 100% | 892 (1995) · 98% | 1460 (2005) · 98% | 2029 (2016) · 98% | 2454 (2025) · 98% | 400 | $3,290,396,117,461 | $57,715,295,995,427 | $35,455,921,161,999 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 181 (1981) · 100% | 260 (1982) · 100% | 891 (1995) · 97% | 1378 (2004) · 97% | 1839 (2013) · 97% | 2295 (2021) · 97% | 400 | $2,717,637,412,606 | $37,131,577,179,473 | $25,124,693,365,973 |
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
| novice | 861743 | 0 | — |
| hardware | 6642053 | 0 | — |
| platform | 5062322 | 0 | — |
| saas | 6854575 | 0 | — |
| moonshot | 4593526 | 0 | — |
| probe-garage | 90576 | 0 | — |
| probe-notree | 31747 | 0 | — |
| probe-spam | 21749 | 0 | — |
| probe-money | 316456 | 0 | — |
| probe-poach | 1054902 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2400 games, 4467939 ticks in 1716.0 s on 2 worker(s) → 715.0 ms of wall time per game, 2604 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 9.3 | 7.1 | 21.6 | 429.0 |
| naive | 385.7 | 209.3 | 2571.5 | 622.0 |
| novice | 2298.1 | 2783.0 | 3643.5 | 913.6 |
| hardware | 3115.0 | 3264.2 | 4072.0 | 1001.5 |
| platform | 3006.0 | 3040.4 | 3942.5 | 979.8 |
| saas | 3028.5 | 3095.8 | 3530.5 | 910.1 |
| moonshot | 2477.7 | 2514.5 | 3174.1 | 795.9 |
| probe-garage | 1110.6 | 1106.8 | 1281.8 | 317.8 |
| probe-notree | 130.0 | 78.5 | 303.2 | 241.9 |
| probe-spam | 45.9 | 41.8 | 81.6 | 248.0 |
| probe-money | 455.6 | 429.3 | 869.6 | 410.3 |
| probe-poach | 1082.9 | 126.7 | 3528.5 | 876.4 |

