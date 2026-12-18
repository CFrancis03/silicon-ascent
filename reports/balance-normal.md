# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1`
Commit: fbe397f · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `265357db02ba0922` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 59%, moonshot 67%, platform 69%, saas 69% | **FAIL (marginal)** | 1 in band; tightest group: 1 bot(s), spread 0.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: saas 69%; lead over #4 strategy: 10.0 pp | **FAIL** | over 60%: platform, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 18.5% vs parent hardware 59.0% (40.5 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3077 (n=564 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 105, sold 95 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 475 (1987) | — | — | bankruptcy 138, timeout 57, fired 5 |
| hardware | strategy | 200 | 59.0% (52.1%–65.6%) | 118 / 82 | 3209 (2039) | 2662 (2029) | legacy 115, dominance 3 | timeout 82 |
| platform | strategy | 200 | 68.5% (61.8%–74.5%) | 137 / 63 | 3008 (2035) | 2848 (2032) | legacy 136, dominance 1 | timeout 63 |
| saas | strategy | 200 | 69.0% (62.3%–75.0%) | 138 / 62 | 3391 (2042) | 3315 (2041) | marketCap 138 | timeout 58, bankruptcy 4 |
| moonshot | strategy | 200 | 67.0% (60.2%–73.1%) | 134 / 66 | 3189 (2039) | 3155 (2038) | moonshot 67, dominance 42, legacy 25 | timeout 65, bankruptcy 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 296 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 196 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1237 (2001) | — | — | bankruptcy 191, fired 9 |
| probe-poach | probe | 200 | 18.5% (13.7%–24.5%) | 37 / 163 | 308 (1983) | 2515 (2026) | legacy 37 | bankruptcy 129, timeout 34 |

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
| dominance | 46 | 2986 (2035) | moonshot 42, hardware 3, platform 1 |
| legacy | 313 | 2802 (2031) | platform 136, hardware 115, probe-poach 37, moonshot 25 |
| marketCap | 138 | 3315 (2041) | saas 138 |
| moonshot | 67 | 3176 (2038) | moonshot 67 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1.2, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 58 | $8,461,765,244,501 | $6,945,200,705,846 | $10,221,304,210,579 | 0 (0.0%) |
| hardware | 147 | $11,964,316,612,505 | $8,470,033,468,748 | $16,851,542,819,631 | 0 (0.0%) |
| platform | 172 | $15,213,741,979,992 | $13,275,255,009,115 | $17,177,580,476,965 | 0 (0.0%) |
| saas | 196 | $52,741,697,829,572 | $51,421,188,842,566 | $53,703,859,203,297 | 138 (69.0%) |
| moonshot | 199 | $29,395,961,686,977 | $25,038,109,125,790 | $35,347,943,092,515 | 0 (0.0%) |
| probe-money | 8 | $273,486,433,371 | $246,184,061,234 | $330,268,600,631 | 0 (0.0%) |
| probe-poach | 48 | $8,989,635,072,595 | $7,369,314,815,836 | $10,184,377,900,284 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.594 (n 59; 0.469–0.725) | 0.000 | 0 (0%) | 0.417 (n 58; 0.352–0.491) | 4.002 | 57 (28%) | 0.179 (n 58; 0.158–0.237) | 3.220 | 0 (0%) |
| hardware | 0.259 (n 200; 0.194–0.318) | 0.302 | 0 (0%) | 0.610 (n 200; 0.509–0.750) | 6.181 | 200 (100%) | 0.770 (n 200; 0.633–0.973) | 5.989 | 77 (39%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.522 (n 200; 0.465–0.694) | 2.159 | 63 (32%) | 0.684 (n 200; 0.559–0.841) | 1.913 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 1.150 (n 196; 0.992–1.352) | 3.660 | 174 (87%) | 1.689 (n 196; 1.453–1.958) | 12.6 | 193 (97%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.544 (n 199; 0.285–0.754) | 0.832 | 36 (18%) | 0.716 (n 199; 0.493–1.241) | 3.789 | 39 (20%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 12; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 185; 0.000–0.015) | 0.000 | 0 (0%) | 0.162 (n 44; 0.124–0.251) | 0.677 | 4 (2%) | 0.067 (n 24; 0.045–0.110) | 0.200 | 0 (0%) |
| probe-poach | 0.383 (n 71; 0.323–0.509) | 0.127 | 0 (0%) | 0.340 (n 71; 0.301–0.430) | 6.193 | 71 (36%) | 0.448 (n 71; 0.342–0.546) | 3.491 | 2 (1%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 59; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 58; 1.000–1.000) | 1.000 | 59 (30%) | 0.000 (n 58; 0.000–0.000) | 1.000 | 1 (1%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 20 (10%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 183 (92%) | 0.000 (n 200; 0.000–0.000) | 3.000 | 184 (92%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 25 (13%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 1 (1%) |
| saas | 0.000 (n 196; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 196; 1.000–1.000) | 2.000 | 196 (98%) | 0.000 (n 196; 0.000–0.000) | 4.000 | 191 (96%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 8 (4%) | 1.000 (n 199; 0.000–1.000) | 1.000 | 110 (55%) | 0.000 (n 199; 0.000–0.000) | 1.000 | 55 (28%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 12; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 185; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 44; 0.000–0.000) | 0.000 | 2 (1%) | 0.000 (n 24; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 71; 0.000–0.000) | 0.000 | 32 (16%) | 1.000 (n 71; 1.000–1.000) | 4.000 | 71 (36%) | 0.000 (n 71; 0.000–0.000) | 3.000 | 63 (32%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 59; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 58; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 58; 0.000–0.000) | 0.000 | 27 (14%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 6 (3%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.084 (n 200; 0.000–1.284) | 1.224 | 158 (79%) |
| **platform** (calibrates) | 0.607 (n 200; 0.467–0.755) | 0.732 | 172 (86%) | 0.098 (n 200; 0.053–0.224) | 0.588 | 11 (6%) | 0.142 (n 200; 0.069–0.259) | 0.195 | 61 (31%) |
| saas | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 12; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 185; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 44; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 24; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 71; 0.000–0.424) | 0.000 | 24 (12%) | 0.000 (n 71; 0.000–0.000) | 0.000 | 1 (1%) | 0.710 (n 71; 0.000–1.251) | 1.246 | 55 (28%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 8.468 (n 59; 7.752–8.842) | 10.6 | 164 (82%) | 6.148 (n 58; 5.952–6.470) | 8.190 | 59 (30%) | 5.200 (n 58; 4.950–5.395) | 8.128 | 58 (29%) |
| hardware | 7.377 (n 200; 6.775–7.983) | 7.331 | 197 (99%) | 5.531 (n 200; 5.151–5.840) | 7.151 | 199 (100%) | 5.023 (n 200; 4.667–5.776) | 6.319 | 34 (17%) |
| platform | 6.582 (n 200; 5.933–7.371) | 7.083 | 199 (100%) | 4.756 (n 200; 4.314–5.327) | 7.402 | 200 (100%) | 5.228 (n 200; 4.914–5.624) | 7.314 | 153 (77%) |
| saas | 5.637 (n 196; 4.961–6.264) | 5.809 | 163 (82%) | 4.388 (n 196; 4.139–4.655) | 6.728 | 186 (93%) | 4.745 (n 196; 4.251–5.271) | 7.380 | 146 (73%) |
| **moonshot** (calibrates) | 3.727 (n 199; 3.129–4.734) | 5.156 | 128 (64%) | 7.046 (n 199; 6.768–7.509) | 7.525 | 199 (100%) | 7.057 (n 199; 6.726–7.289) | 10.2 | 199 (100%) |
| probe-garage | 0.215 (n 200; 0.186–0.218) | 0.349 | 0 (0%) | 0.095 (n 200; 0.082–0.095) | 0.177 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.099 | 0 (0%) |
| probe-notree | 0.267 (n 23; 0.245–0.450) | 0.444 | 0 (0%) | 0.082 (n 12; 0.082–0.082) | 0.153 | 0 (0%) | — | 0.086 | 0 (0%) |
| probe-spam | — | 0.045 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.424 (n 185; 3.710–5.094) | 4.891 | 113 (56%) | 4.340 (n 44; 4.063–4.564) | 5.244 | 43 (22%) | 4.660 (n 24; 4.442–4.916) | 4.870 | 0 (0%) |
| probe-poach | 22.9 (n 71; 21.8–23.8) | 20.1 | 137 (69%) | 12.2 (n 71; 11.7–12.6) | 18.5 | 71 (36%) | 9.654 (n 71; 7.334–10.4) | 13.6 | 71 (36%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.150 | 1.689 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.607 | 0.098 | 0.142 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.727 | 7.046 | 7.057 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 70.3% (integrated 64.6%; minThirdParty × legacyThirdPartyMult 0.95).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 115 | 6 | 93 (81%) | 4 | 91 (79%) | 28% | 84 (73%) |
| moonshot | 25 | 2 | 21 (84%) | 2 | 21 (84%) | 51% | 20 (80%) |
| platform | 136 | 6 | 135 (99%) | 1 | 54 (40%) | 77% | 115 (85%) |
| probe-poach | 37 | 6 | 33 (89%) | 2 | 26 (70%) | 52% | 30 (81%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 42 | 44.2% | legacy 39, dominance 3 | 2840 (2032) |
| hardware | Platform Ecosystem × Open Platform | 51 | 23 | 45.1% | legacy 23 | 3160 (2038) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 19 | 43.2% | legacy 16, dominance 3 | 2609 (2028) |
| hardware | Vertical Integration | 105 | 76 | 72.4% | legacy 76 | 2613 (2028) |
| hardware | Vertical Integration × Open Platform | 49 | 28 | 57.1% | legacy 28 | 2848 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 48 | 85.7% | legacy 48 | 2532 (2026) |
| platform | Platform Ecosystem | 200 | 137 | 68.5% | legacy 136, dominance 1 | 2848 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 126 | 71.2% | legacy 125, dominance 1 | 2844 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 11 | 47.8% | legacy 11 | 2887 (2033) |
| saas | Platform Ecosystem | 150 | 107 | 71.3% | marketCap 107 | 3324 (2041) |
| saas | Platform Ecosystem × Open Platform | 19 | 15 | 78.9% | marketCap 15 | 3287 (2040) |
| saas | Platform Ecosystem × Walled Garden | 54 | 39 | 72.2% | marketCap 39 | 3326 (2041) |
| saas | Platform Ecosystem × none | 77 | 53 | 68.8% | marketCap 53 | 3325 (2041) |
| saas | Vertical Integration | 46 | 31 | 67.4% | marketCap 31 | 3300 (2041) |
| saas | Vertical Integration × Open Platform | 11 | 9 | 81.8% | marketCap 9 | 3287 (2040) |
| saas | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | marketCap 11 | 3300 (2041) |
| saas | Vertical Integration × none | 18 | 11 | 61.1% | marketCap 11 | 3354 (2042) |
| saas | none | 4 | 0 | 0.0% | — | — |
| saas | none × none | 4 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 113 | 73 | 64.6% | moonshot 43, dominance 20, legacy 10 | 3166 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 28 | 57.1% | moonshot 15, dominance 8, legacy 5 | 3163 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 31 | 19 | 61.3% | moonshot 10, dominance 7, legacy 2 | 3168 (2038) |
| moonshot | Platform Ecosystem × none | 33 | 26 | 78.8% | moonshot 18, dominance 5, legacy 3 | 3164 (2038) |
| moonshot | Vertical Integration | 86 | 61 | 70.9% | moonshot 24, dominance 22, legacy 15 | 3086 (2037) |
| moonshot | Vertical Integration × Open Platform | 41 | 32 | 78.0% | dominance 12, moonshot 12, legacy 8 | 3068 (2036) |
| moonshot | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | moonshot 8, dominance 3 | 3184 (2039) |
| moonshot | Vertical Integration × none | 28 | 18 | 64.3% | dominance 7, legacy 7, moonshot 4 | 3038 (2036) |
| moonshot | none | 1 | 0 | 0.0% | — | — |
| moonshot | none × none | 1 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 105 (53%) | — | 95 (48%) | — | 105 (52.5%, 33 (1978)) | 0 (0%) |
| naive | 138 (69%) | 5 (3%) | — | 57 (28%) | 138 (69.0%, 400 (1985)) | 0 (0%) |
| hardware | — | — | — | 82 (100%) | — | — |
| platform | — | — | — | 63 (100%) | — | — |
| saas | 4 (6%) | — | — | 58 (94%) | 4 (2.0%, 470 (1987)) | 0 (0%) |
| moonshot | 1 (2%) | — | — | 65 (98%) | 1 (0.5%, 559 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 176 (88.0%, 294 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 196 (1981)) | 0 (0%) |
| probe-money | 191 (96%) | 9 (5%) | — | — | 18 (9.0%, 629 (1990)) | 0 (0%) |
| probe-poach | 129 (79%) | — | — | 34 (21%) | 129 (64.5%, 278 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 67% (71%) | 17% (17%) | 34% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 33% (30%) | 83% (83%) | 66% (67%) | — (100%) | — (0%) | — (5%) | — (100%) | 100% (86%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 54% (55%) | 84% (83%) | 7% (7%) | 39% (42%) | — (51%) | — (0%) | — (11%) | — (44%) | 46% (46%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (90%) | 46% (45%) | 16% (17%) | 93% (94%) | 61% (58%) | — (49%) | — (0%) | — (11%) | — (56%) | 54% (46%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 18% (14%) | 53% (53%) | 78% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 5% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (89%) | 69% (70%) | 20% (21%) | 44% (36%) | 22% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 78% (62%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 20% (21%) | 62% (65%) | 3% (12%) | 0% (0%) | — (22%) | — (0%) | — (1%) | — (17%) | 16% (21%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (11%) | 64% (53%) | 0% (0%) | 22% (23%) | 46% (43%) | — (52%) | — (0%) | — (0%) | — (55%) | 41% (39%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (36%) | 36% (48%) | 100% (100%) | 78% (75%) | 54% (56%) | — (46%) | — (0%) | — (0%) | — (45%) | 59% (27%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (81%) | 44% (42%) | 71% (66%) | 9% (11%) | 35% (38%) | — (39%) | — (0%) | — (0%) | — (38%) | 32% (26%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 56% (58%) | 29% (34%) | 91% (87%) | 65% (62%) | — (55%) | — (0%) | — (0%) | — (61%) | 68% (41%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 77% (76%) | 100% (100%) | 17% (21%) | 34% (38%) | — (66%) | — (0%) | — (0%) | — (75%) | 70% (45%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (81%) | 23% (25%) | 0% (0%) | 83% (78%) | 66% (63%) | — (28%) | — (0%) | — (0%) | — (24%) | 30% (20%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 47% (55%) | 0% (0%) | 62% (59%) | 45% (47%) | — (34%) | — (0%) | — (0%) | — (49%) | 73% (34%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 53% (45%) | 20% (17%) | 15% (16%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (52%) | 27% (34%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (82%) | 0% (0%) | 80% (83%) | 23% (24%) | 55% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 10% (9%) | 84% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (81%) | 100% (100%) | 88% (88%) | 90% (90%) | 16% (19%) | — (0%) | — (0%) | — (0%) | — (90%) | 100% (68%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 53% (51%) | 0% (0%) | 68% (69%) | 25% (27%) | — (0%) | — (0%) | — (0%) | — (45%) | 43% (36%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (82%) | 47% (50%) | 100% (100%) | 32% (31%) | 75% (73%) | — (0%) | — (0%) | — (0%) | — (49%) | 57% (32%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (29%) | 0% (0%) | 100% (100%) | 0% (0%) | 63% (61%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 74% (71%) | 0% (0%) | 100% (98%) | 37% (39%) | — (0%) | — (0%) | — (0%) | — (9%) | 70% (24%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (28%) | 54% (52%) | 0% (0%) | 21% (21%) | 87% (87%) | — (39%) | — (0%) | — (0%) | — (14%) | 65% (21%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 46% (48%) | 59% (57%) | 30% (34%) | 13% (13%) | — (53%) | — (0%) | — (0%) | — (18%) | 35% (15%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (29%) | 48% (47%) | 9% (10%) | 10% (9%) | 90% (90%) | — (0%) | — (0%) | — (0%) | — (6%) | 57% (18%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 46% (50%) | 91% (91%) | 90% (89%) | 10% (10%) | — (0%) | — (0%) | — (0%) | — (4%) | 43% (18%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 57% (50%) | 8% (12%) | 36% (36%) | 22% (24%) | — (0%) | — (0%) | — (0%) | — (8%) | 32% (18%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (29%) | 43% (50%) | 92% (89%) | 17% (15%) | 45% (45%) | — (0%) | — (0%) | — (0%) | — (4%) | 68% (18%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 12% (12%) | 76% (77%) | 53% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (29%) | 0% (0%) | 82% (85%) | 24% (21%) | 47% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 58% (55%) | 85% (84%) | 14% (12%) | 42% (40%) | — (11%) | — (0%) | — (0%) | — (53%) | 41% (18%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (47%) | 42% (46%) | 15% (17%) | 86% (86%) | 58% (60%) | — (7%) | — (0%) | — (0%) | — (46%) | 59% (23%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 74% (69%) | 37% (42%) | 14% (16%) | 54% (54%) | — (22%) | — (0%) | — (0%) | — (10%) | 65% (24%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (29%) | 26% (32%) | 63% (58%) | 86% (83%) | 46% (46%) | — (10%) | — (0%) | — (0%) | — (5%) | 35% (12%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (30%) | 80% (81%) | 12% (10%) | 46% (46%) | 48% (42%) | — (8%) | — (0%) | — (0%) | — (63%) | 81% (29%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 20% (20%) | 88% (90%) | 54% (52%) | 52% (58%) | — (2%) | — (0%) | — (0%) | — (15%) | 19% (7%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 54% (53%) | 54% (53%) | 0% (0%) | 40% (39%) | — (8%) | — (0%) | — (0%) | — (5%) | 54% (23%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (29%) | 44% (47%) | 0% (0%) | 59% (57%) | 60% (61%) | — (0%) | — (0%) | — (0%) | — (7%) | 46% (13%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (24%) | 0% (6%) | 15% (18%) | 88% (84%) | 54% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 5% (11%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 1% (3%) | 58% (64%) | 12% (14%) | 46% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 30% (13%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 16% (28%) | 68% (70%) | 15% (19%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 20% (28%) | 28% (25%) | 61% (56%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 67% | 0.95 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.01 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 93% | 1.00 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 78% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 69% | 0.99 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 62% | 0.96 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 64% | 1.23 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 71% | 1.07 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 87% | 91% | 1.04 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 78% | 83% | 1.06 |
| Premium (`ds_premium`) | saas (0.60) | 59% | 62% | 1.04 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 53% | 1.17 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.96 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 84% | 1.03 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 69% | 68% | 0.99 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 98% | 100% | 1.02 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 87% | 1.00 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.04 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 90% | 90% | 1.00 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 91% | 1.00 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 57% | 1.14 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 92% | 1.04 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 77% | 76% | 0.99 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 85% | 82% | 0.97 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.02 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 86% | 86% | 1.00 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 74% | 1.08 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 83% | 86% | 1.05 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 88% | 0.98 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 54% | 1.03 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 57% | 59% | 1.02 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 84% | 88% | 1.04 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 64% | 58% | 0.91 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 70% | 68% | 0.97 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 56% | 61% | 1.09 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/118 | 0/137 | 0/138 | 0/134 | — | — | — | — | 0/37 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/118 | 0/137 | 0/138 | 0/134 | — | — | — | — | 0/37 |
| Research everything | purchasedCount > 121 | naive | — | — | 117/118 **WARN** | 134/137 **WARN** | 138/138 **WARN** | 134/134 **WARN** | — | — | — | — | 37/37 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/118 | 0/137 | 0/138 | 0/134 | — | — | — | — | 0/37 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/118 | 0/137 | 0/138 | 0/134 | — | — | — | — | 1/37 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/118 | 0/137 | 0/138 | 0/134 | — | — | — | — | 0/37 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 37 | 18.5% | hardware (59.0%; 40.5 pp above) | OK |

- WARN hardware: 99% of wins flagged "Research everything"
- WARN platform: 98% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 59.0% | 54.5% | **WARN** | Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| moonshot | 67.0% | 57.0% | OK | — |
| platform | 68.5% | 44.5% | OK | — |
| saas | 69.0% | 54.0% | OK | — |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 62 | 68.9% |
| hardware | archetype | hardware_premium | 110 | 56 | 50.9% |
| hardware | path | dominance | 50 | 50 | 100.0% |
| hardware | path | marketCap | 150 | 68 | 45.3% |
| hardware | pivoted | no | 50 | 50 | 100.0% |
| hardware | pivoted | yes | 150 | 68 | 45.3% |
| platform | archetype | platform_ads | 200 | 137 | 68.5% |
| platform | path | legacy | 50 | 50 | 100.0% |
| platform | path | marketCap | 150 | 87 | 58.0% |
| platform | pivoted | no | 50 | 50 | 100.0% |
| platform | pivoted | yes | 150 | 87 | 58.0% |
| saas | archetype | enterprise_saas | 200 | 138 | 69.0% |
| saas | path | legacy | 196 | 138 | 70.4% |
| saas | path | marketCap | 4 | 0 | 0.0% |
| saas | pivoted | no | 4 | 0 | 0.0% |
| saas | pivoted | yes | 196 | 138 | 70.4% |
| moonshot | archetype | ai_agi | 89 | 65 | 73.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 38 | 61.3% |
| moonshot | archetype | quantum_hardware | 49 | 31 | 63.3% |
| moonshot | path | marketCap | 197 | 132 | 67.0% |
| moonshot | path | moonshot | 3 | 2 | 66.7% |
| moonshot | pivoted | no | 3 | 2 | 66.7% |
| moonshot | pivoted | yes | 197 | 132 | 67.0% |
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
| probe-money | path | dominance | 192 | 0 | 0.0% |
| probe-money | path | marketCap | 8 | 0 | 0.0% |
| probe-money | pivoted | no | 192 | 0 | 0.0% |
| probe-money | pivoted | yes | 8 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 10 | 9.9% |
| probe-poach | archetype | hardware_premium | 99 | 27 | 27.3% |
| probe-poach | path | dominance | 152 | 23 | 15.1% |
| probe-poach | path | marketCap | 48 | 14 | 29.2% |
| probe-poach | pivoted | no | 152 | 23 | 15.1% |
| probe-poach | pivoted | yes | 48 | 14 | 29.2% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.50 | 0.00 | 0.50 | 0.76 | — | 0.00 | 0.00 | angel_cold_call 46% (0.23/yr), recession_hits 17% (0.08/yr), burnout_wave 10% (0.05/yr), hiring_fair 8% (0.04/yr), rival_acquisition_offer 8% (0.04/yr) |
| naive | 5.53 | 2.67 | 2.86 | 2.36 | 8% / 22% | 0.07 | 0.19 | star_poached 6% (0.19/yr), viral_hit 5% (0.14/yr), offsite_request 5% (0.13/yr), hiring_fair 4% (0.13/yr), distribution_deal 4% (0.10/yr) |
| hardware | 5.68 | 2.97 | 2.70 | 2.70 | 8% / 14% | 0.06 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.13/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.81 | 2.77 | 3.04 | 3.02 | 7% / 12% | 0.02 | 0.20 | star_poached 6% (0.20/yr), outage_minor 5% (0.16/yr), viral_hit 5% (0.15/yr), critical_bug 4% (0.14/yr), hiring_fair 4% (0.13/yr) |
| saas | 5.69 | 2.82 | 2.87 | 2.86 | 7% / 11% | 0.00 | 0.19 | star_poached 6% (0.19/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.13/yr), critical_bug 4% (0.13/yr), platform_policy_change 4% (0.11/yr) |
| moonshot | 5.50 | 2.52 | 2.98 | 2.98 | 7% / 14% | 0.01 | 0.18 | outage_minor 6% (0.18/yr), star_poached 6% (0.18/yr), viral_hit 5% (0.14/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| probe-garage | 1.39 | 0.00 | 1.39 | 1.40 | 14% / 21% | 0.08 | 0.00 | viral_hit 13% (0.18/yr), critical_bug 12% (0.17/yr), distribution_deal 9% (0.12/yr), bad_review 8% (0.11/yr), patent_suit 6% (0.08/yr) |
| probe-notree | 1.52 | 0.00 | 1.52 | 1.68 | 14% / 21% | 0.00 | 0.01 | viral_hit 10% (0.15/yr), critical_bug 9% (0.14/yr), era2_dawn 7% (0.11/yr), distribution_deal 7% (0.11/yr), trade_show 6% (0.09/yr) |
| probe-spam | 1.42 | 0.00 | 1.42 | 1.35 | 14% / 25% | 0.03 | 0.00 | critical_bug 14% (0.20/yr), supplier_shortage 9% (0.13/yr), viral_hit 9% (0.13/yr), distribution_deal 8% (0.12/yr), bad_review 7% (0.10/yr) |
| probe-money | 3.49 | 1.15 | 2.34 | 2.32 | 10% / 23% | 0.07 | 0.16 | viral_hit 7% (0.18/yr), star_poached 7% (0.16/yr), hiring_fair 6% (0.14/yr), critical_bug 5% (0.12/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 5.67 | 2.96 | 2.71 | 2.50 | 11% / 17% | 0.05 | 0.30 | star_poached 11% (0.30/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.65 | 2.11 | 2.54 | 2.49 | 9% / 25% | 0.04 | 0.16 | star_poached 6% (0.16/yr), viral_hit 6% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 68% | 14 (1978) · 50% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,534 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 105 (1980) · 100% | 260 (1982) · 83% | 730 (1991) · 30% | 1252 (2001) · 29% | 1942 (2015) · 29% | 2608 (2027) · 29% | 234 | $8,593,716 | $45,547,797 | -$78,718 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 118 (1980) · 100% | 260 (1982) · 100% | 862 (1994) · 100% | 1446 (2005) · 100% | 1980 (2015) · 100% | 2608 (2027) · 75% | 400 | $652,261,967,707 | $10,516,244,527,372 | $6,298,328,426,213 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 847 (1994) · 100% | 1252 (2001) · 100% | 1785 (2012) · 100% | 2608 (2027) · 89% | 400 | $1,073,771,428,482 | $15,668,690,601,663 | $7,264,441,597,264 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 187 (1981) · 100% | 260 (1982) · 100% | 856 (1994) · 98% | 1396 (2004) · 98% | 2087 (2018) · 98% | 2608 (2027) · 98% | 400 | $2,954,827,174,807 | $55,959,747,628,918 | $32,598,885,747,417 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 166 (1981) · 100% | 260 (1982) · 100% | 875 (1994) · 100% | 1354 (2003) · 100% | 1958 (2015) · 100% | 2563 (2027) · 100% | 400 | $2,308,902,135,879 | $31,518,501,849,118 | $20,688,873,806,721 |
| probe-garage | — | 4 (1978) · 100% | 524 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,311,851,257 | $1,001,674,946 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 240 (1982) · 55% | 260 (1982) · 97% | 1043 (1997) · 12% | 1565 (2007) · 6% | — | — | 6 | $275,603 | $1,777,158 | -$3,013 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 32% | — | — | — | — | 2 | $9,149 | $275,095 | -$674 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 142 (1980) · 100% | 260 (1982) · 100% | 980 (1996) · 93% | 1565 (2007) · 22% | 2087 (2018) · 12% | 2608 (2027) · 4% | 112 | $155,206,842 | $4,656,448,522 | -$3,758,213 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 76% | 260 (1982) · 73% | 730 (1991) · 36% | 1252 (2001) · 36% | 1773 (2011) · 36% | 2608 (2027) · 25% | 60 | $5,020,520 | $30,063,070 | -$3,002 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 5256 | 0 | — |
| naive | 371099 | 0 | — |
| hardware | 6205480 | 0 | — |
| platform | 5387358 | 0 | — |
| saas | 6743785 | 0 | — |
| moonshot | 4614154 | 0 | — |
| probe-garage | 87472 | 0 | — |
| probe-notree | 28642 | 0 | — |
| probe-spam | 29580 | 0 | — |
| probe-money | 459705 | 0 | — |
| probe-poach | 1046801 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4147637 ticks in 1118.3 s on 3 worker(s) → 508.3 ms of wall time per game, 3709 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 16.7 | 12.0 | 42.1 | 670.2 |
| naive | 1480.1 | 379.7 | 4647.7 | 1155.4 |
| hardware | 3974.4 | 3740.8 | 6221.8 | 1299.8 |
| platform | 3063.6 | 3066.1 | 4215.2 | 993.6 |
| saas | 2979.6 | 2999.3 | 3684.6 | 897.2 |
| moonshot | 2362.9 | 2340.1 | 3024.0 | 735.9 |
| probe-garage | 1025.5 | 989.1 | 1242.7 | 293.4 |
| probe-notree | 119.9 | 76.0 | 448.4 | 265.0 |
| probe-spam | 67.4 | 49.7 | 160.8 | 275.8 |
| probe-money | 605.2 | 505.6 | 1340.5 | 450.5 |
| probe-poach | 1046.3 | 118.3 | 3485.5 | 855.0 |

