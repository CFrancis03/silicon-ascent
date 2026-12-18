# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1`
Commit: 630ae6d (working tree has uncommitted changes) · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `cd11e71ff492787e` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 64%, platform 65%, saas 65%, moonshot 70% | **FAIL (marginal)** | 0 in band; tightest group: 0 bot(s) |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: moonshot 70%; lead over #4 strategy: 6.0 pp | **FAIL** | over 60%: hardware, platform, saas, moonshot; probe(s) winning ≥ 5%: probe-poach 31.5% vs parent hardware 63.5% (32.0 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2787 (n=588 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 22 (1978) | — | — | bankruptcy 105, sold 95 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 475 (1987) | — | — | bankruptcy 130, timeout 67, fired 3 |
| hardware | strategy | 200 | 63.5% (56.6%–69.9%) | 127 / 73 | 2928 (2034) | 2577 (2027) | legacy 119, dominance 8 | timeout 73 |
| platform | strategy | 200 | 64.5% (57.7%–70.8%) | 129 / 71 | 3175 (2038) | 2652 (2028) | legacy 119, dominance 10 | timeout 71 |
| saas | strategy | 200 | 65.0% (58.2%–71.3%) | 130 / 70 | 3404 (2043) | 3348 (2042) | marketCap 130 | timeout 66, bankruptcy 4 |
| moonshot | strategy | 200 | 69.5% (62.8%–75.5%) | 139 / 61 | 3097 (2037) | 2770 (2031) | dominance 68, moonshot 51, legacy 20 | timeout 59, bankruptcy 2 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 299 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 182 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1249 (2001) | — | — | bankruptcy 192, fired 8 |
| probe-poach | probe | 200 | 31.5% (25.5%–38.2%) | 63 / 137 | 320 (1984) | 2548 (2026) | legacy 63 | bankruptcy 113, timeout 24 |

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
| dominance | 86 | 2674 (2029) | moonshot 68, platform 10, hardware 8 |
| legacy | 321 | 2628 (2028) | hardware 119, platform 119, probe-poach 63, moonshot 20 |
| marketCap | 130 | 3348 (2042) | saas 130 |
| moonshot | 51 | 3175 (2038) | moonshot 51 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 1.2, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 67 | $8,529,134,907,286 | $7,289,330,894,653 | $9,290,851,236,704 | 0 (0.0%) |
| hardware | 146 | $16,891,476,685,031 | $11,435,905,839,066 | $23,009,297,008,450 | 0 (0.0%) |
| platform | 181 | $21,645,284,520,822 | $17,900,841,237,756 | $30,890,195,582,571 | 0 (0.0%) |
| saas | 196 | $68,971,517,781,225 | $65,619,371,279,343 | $69,527,796,078,174 | 130 (65.0%) |
| moonshot | 198 | $38,596,524,439,082 | $32,795,486,305,867 | $48,399,378,657,986 | 0 (0.0%) |
| probe-money | 11 | $321,794,630,233 | $187,552,782,490 | $511,502,734,270 | 0 (0.0%) |
| probe-poach | 69 | $9,697,021,089,684 | $8,070,362,875,936 | $11,538,536,222,575 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.552 (n 68; 0.447–0.685) | 0.000 | 0 (0%) | 0.375 (n 67; 0.325–0.449) | 4.080 | 66 (33%) | 0.179 (n 67; 0.154–0.217) | 3.367 | 0 (0%) |
| hardware | 0.265 (n 200; 0.211–0.322) | 0.307 | 0 (0%) | 0.635 (n 200; 0.530–0.775) | 6.007 | 199 (100%) | 1.155 (n 200; 0.954–1.362) | 6.530 | 102 (51%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.506 (n 200; 0.441–0.709) | 2.156 | 73 (37%) | 0.899 (n 200; 0.761–1.065) | 1.807 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 1.178 (n 196; 0.962–1.362) | 3.829 | 179 (90%) | 2.385 (n 196; 2.093–2.722) | 12.6 | 194 (97%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.538 (n 198; 0.261–0.757) | 1.125 | 29 (14%) | 0.985 (n 198; 0.666–1.625) | 4.196 | 40 (20%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | 0.000 (n 2; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 184; 0.000–0.013) | 0.000 | 0 (0%) | 0.190 (n 56; 0.125–0.235) | 0.677 | 3 (2%) | 0.074 (n 24; 0.046–0.098) | 0.154 | 0 (0%) |
| probe-poach | 0.457 (n 87; 0.311–0.547) | 0.474 | 0 (0%) | 0.368 (n 87; 0.314–0.465) | 6.216 | 87 (44%) | 0.423 (n 87; 0.346–0.526) | 3.130 | 5 (3%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 68; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 67; 1.000–1.000) | 1.000 | 67 (34%) | 0.000 (n 67; 0.000–0.000) | 1.000 | 1 (1%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 14 (7%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 184 (92%) | 1.000 (n 200; 0.000–2.000) | 3.000 | 196 (98%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 21 (11%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 196; 0.000–0.000) | 0.000 | 6 (3%) | 1.000 (n 196; 1.000–1.000) | 2.000 | 196 (98%) | 1.000 (n 196; 0.000–2.000) | 4.000 | 192 (96%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 198; 0.000–1.000) | 1.000 | 109 (55%) | 0.000 (n 198; 0.000–0.000) | 1.000 | 54 (27%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | 0.000 (n 2; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 184; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 56; 0.000–0.000) | 0.000 | 5 (3%) | 0.000 (n 24; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 87; 0.000–0.000) | 0.000 | 53 (27%) | 1.000 (n 87; 1.000–1.000) | 5.000 | 87 (44%) | 0.000 (n 87; 0.000–0.000) | 4.000 | 81 (41%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 68; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 67; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 67; 0.000–0.000) | 0.264 | 33 (17%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 7 (4%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.091 (n 200; 0.803–1.226) | 1.182 | 176 (88%) |
| **platform** (calibrates) | 0.643 (n 200; 0.445–0.783) | 0.748 | 174 (87%) | 0.093 (n 200; 0.055–0.217) | 0.616 | 12 (6%) | 0.127 (n 200; 0.061–0.234) | 0.191 | 54 (27%) |
| saas | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 196; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | 0.000 (n 2; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 184; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 56; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 24; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 87; 0.000–0.367) | 0.000 | 30 (15%) | 0.000 (n 87; 0.000–0.000) | 0.000 | 0 (0%) | 0.801 (n 87; 0.000–1.136) | 1.272 | 70 (35%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 8.394 (n 68; 7.992–8.732) | 10.6 | 166 (83%) | 6.002 (n 67; 5.858–6.343) | 8.189 | 68 (34%) | 5.219 (n 67; 4.895–5.479) | 8.062 | 67 (34%) |
| hardware | 7.372 (n 200; 6.754–7.931) | 7.330 | 200 (100%) | 5.516 (n 200; 5.217–5.854) | 7.144 | 199 (100%) | 6.232 (n 200; 5.861–6.993) | 7.968 | 183 (92%) |
| platform | 6.532 (n 200; 5.967–7.308) | 6.992 | 197 (99%) | 4.765 (n 200; 4.341–5.322) | 7.355 | 200 (100%) | 6.223 (n 200; 5.846–6.695) | 8.921 | 199 (100%) |
| saas | 5.639 (n 196; 4.978–6.451) | 5.827 | 174 (87%) | 4.402 (n 196; 4.119–4.720) | 6.758 | 179 (90%) | 6.242 (n 196; 5.848–6.739) | 8.967 | 196 (98%) |
| **moonshot** (calibrates) | 3.845 (n 198; 3.166–4.823) | 5.136 | 142 (71%) | 7.009 (n 198; 6.619–7.398) | 7.505 | 198 (99%) | 8.009 (n 198; 7.612–8.406) | 12.0 | 198 (99%) |
| probe-garage | 0.215 (n 200; 0.186–0.218) | 0.349 | 0 (0%) | 0.095 (n 200; 0.082–0.095) | 0.177 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.099 | 0 (0%) |
| probe-notree | 0.256 (n 23; 0.235–0.450) | 0.571 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | 0.106 (n 2; 0.103–0.110) | 0.059 | 0 (0%) | — | 0.014 | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.567 (n 184; 3.816–5.208) | 4.967 | 120 (60%) | 4.403 (n 56; 4.160–4.775) | 5.391 | 52 (26%) | 4.728 (n 24; 4.425–5.018) | 5.035 | 0 (0%) |
| probe-poach | 23.2 (n 87; 22.0–24.0) | 21.4 | 152 (76%) | 12.1 (n 87; 11.4–12.5) | 18.5 | 87 (44%) | 7.756 (n 87; 7.082–10.2) | 13.6 | 87 (44%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.178 | 2.385 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 1.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.643 | 0.093 | 0.127 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.845 | 7.009 | 8.009 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 70.3% (integrated 64.6%; minThirdParty × legacyThirdPartyMult 0.95).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 119 | 7 | 106 (89%) | 4 | 104 (87%) | 26% | 103 (87%) |
| moonshot | 20 | 2 | 11 (55%) | 2 | 11 (55%) | 69% | 11 (55%) |
| platform | 119 | 6 | 119 (100%) | 1 | 45 (38%) | 79% | 101 (85%) |
| probe-poach | 63 | 7 | 52 (83%) | 3 | 47 (75%) | 35% | 44 (70%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 42 | 44.2% | legacy 36, dominance 6 | 2772 (2031) |
| hardware | Platform Ecosystem × Open Platform | 51 | 24 | 47.1% | legacy 21, dominance 3 | 2707 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 18 | 40.9% | legacy 15, dominance 3 | 2868 (2032) |
| hardware | Vertical Integration | 105 | 85 | 81.0% | legacy 83, dominance 2 | 2492 (2025) |
| hardware | Vertical Integration × Open Platform | 49 | 30 | 61.2% | legacy 30 | 2853 (2032) |
| hardware | Vertical Integration × Walled Garden | 55 | 54 | 98.2% | legacy 53, dominance 1 | 2406 (2024) |
| hardware | Vertical Integration × none | 1 | 1 | 100.0% | dominance 1 | 1887 (2014) |
| platform | Platform Ecosystem | 200 | 129 | 64.5% | legacy 119, dominance 10 | 2652 (2028) |
| platform | Platform Ecosystem × Open Platform | 177 | 117 | 66.1% | legacy 110, dominance 7 | 2646 (2028) |
| platform | Platform Ecosystem × Walled Garden | 23 | 12 | 52.2% | legacy 9, dominance 3 | 2735 (2030) |
| saas | Platform Ecosystem | 150 | 98 | 65.3% | marketCap 98 | 3346 (2042) |
| saas | Platform Ecosystem × Open Platform | 19 | 18 | 94.7% | marketCap 18 | 3366 (2042) |
| saas | Platform Ecosystem × Walled Garden | 58 | 33 | 56.9% | marketCap 33 | 3339 (2041) |
| saas | Platform Ecosystem × none | 73 | 47 | 64.4% | marketCap 47 | 3339 (2041) |
| saas | Vertical Integration | 46 | 32 | 69.6% | marketCap 32 | 3355 (2042) |
| saas | Vertical Integration × Open Platform | 11 | 8 | 72.7% | marketCap 8 | 3366 (2042) |
| saas | Vertical Integration × Walled Garden | 17 | 10 | 58.8% | marketCap 10 | 3357 (2042) |
| saas | Vertical Integration × none | 18 | 14 | 77.8% | marketCap 14 | 3349 (2042) |
| saas | none | 4 | 0 | 0.0% | — | — |
| saas | none × none | 4 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 112 | 73 | 65.2% | moonshot 34, dominance 33, legacy 6 | 2804 (2031) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 28 | 57.1% | moonshot 14, dominance 13, legacy 1 | 2803 (2031) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 22 | 73.3% | dominance 10, moonshot 8, legacy 4 | 2893 (2033) |
| moonshot | Platform Ecosystem × none | 33 | 23 | 69.7% | moonshot 12, dominance 10, legacy 1 | 2824 (2032) |
| moonshot | Vertical Integration | 86 | 66 | 76.7% | dominance 35, moonshot 17, legacy 14 | 2738 (2030) |
| moonshot | Vertical Integration × Open Platform | 41 | 34 | 82.9% | dominance 17, moonshot 9, legacy 8 | 2741 (2030) |
| moonshot | Vertical Integration × Walled Garden | 17 | 10 | 58.8% | dominance 7, moonshot 3 | 2667 (2029) |
| moonshot | Vertical Integration × none | 28 | 22 | 78.6% | dominance 11, legacy 6, moonshot 5 | 2733 (2030) |
| moonshot | none | 2 | 0 | 0.0% | — | — |
| moonshot | none × none | 2 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 105 (53%) | — | 95 (48%) | — | 105 (52.5%, 28 (1978)) | 0 (0%) |
| naive | 130 (65%) | 3 (2%) | — | 67 (34%) | 130 (65.0%, 397 (1985)) | 0 (0%) |
| hardware | — | — | — | 73 (100%) | — | — |
| platform | — | — | — | 71 (100%) | — | — |
| saas | 4 (6%) | — | — | 66 (94%) | 4 (2.0%, 421 (1986)) | 0 (0%) |
| moonshot | 2 (3%) | — | — | 59 (97%) | 2 (1.0%, 554 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 177 (88.5%, 295 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 198 (99.0%, 181 (1981)) | 0 (0%) |
| probe-money | 192 (96%) | 8 (4%) | — | — | 19 (9.5%, 633 (1990)) | 0 (0%) |
| probe-poach | 113 (82%) | — | — | 24 (18%) | 113 (56.5%, 283 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 72% (71%) | 19% (17%) | 38% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 28% (30%) | 81% (83%) | 62% (67%) | — (100%) | — (0%) | — (3%) | — (100%) | 100% (90%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 57% (55%) | 84% (83%) | 3% (7%) | 33% (42%) | — (52%) | — (0%) | — (7%) | — (44%) | 40% (47%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (90%) | 43% (45%) | 16% (17%) | 97% (94%) | 67% (57%) | — (48%) | — (0%) | — (9%) | — (56%) | 60% (48%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 9% (10%) | 17% (14%) | 56% (53%) | 83% (82%) | — (8%) | — (0%) | — (0%) | — (9%) | 5% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (89%) | 71% (70%) | 20% (21%) | 43% (36%) | 17% (18%) | — (71%) | — (0%) | — (1%) | — (74%) | 75% (65%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 20% (21%) | 63% (65%) | 1% (12%) | 0% (0%) | — (22%) | — (0%) | — (1%) | — (17%) | 21% (21%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (13%) | 67% (53%) | 0% (0%) | 25% (23%) | 47% (43%) | — (53%) | — (0%) | — (0%) | — (55%) | 59% (45%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (36%) | 33% (48%) | 100% (100%) | 75% (75%) | 53% (56%) | — (47%) | — (0%) | — (0%) | — (45%) | 41% (28%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (83%) | 42% (42%) | 64% (66%) | 5% (11%) | 40% (38%) | — (39%) | — (0%) | — (0%) | — (38%) | 35% (30%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 58% (58%) | 36% (34%) | 95% (88%) | 60% (61%) | — (55%) | — (0%) | — (0%) | — (61%) | 65% (45%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 72% (76%) | 100% (100%) | 16% (21%) | 34% (38%) | — (62%) | — (0%) | — (0%) | — (75%) | 78% (53%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (83%) | 28% (25%) | 0% (0%) | 84% (79%) | 66% (62%) | — (27%) | — (0%) | — (0%) | — (24%) | 22% (21%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 50% (55%) | 0% (0%) | 60% (60%) | 44% (46%) | — (37%) | — (0%) | — (0%) | — (49%) | 57% (34%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 50% (45%) | 17% (17%) | 17% (15%) | 0% (0%) | — (23%) | — (0%) | — (0%) | — (51%) | 43% (42%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (83%) | 0% (0%) | 83% (83%) | 23% (25%) | 56% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 14% (10%) | 86% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (83%) | 100% (100%) | 88% (88%) | 86% (90%) | 14% (19%) | — (0%) | — (0%) | — (0%) | — (87%) | 100% (76%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 55% (51%) | 0% (0%) | 65% (69%) | 25% (27%) | — (0%) | — (0%) | — (0%) | — (47%) | 54% (37%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (83%) | 45% (50%) | 100% (100%) | 35% (31%) | 75% (73%) | — (0%) | — (0%) | — (0%) | — (46%) | 46% (38%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (34%) | 0% (0%) | 100% (100%) | 0% (0%) | 63% (61%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 69% (71%) | 0% (0%) | 100% (98%) | 37% (39%) | — (0%) | — (0%) | — (0%) | — (7%) | 56% (27%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (32%) | 57% (52%) | 0% (0%) | 18% (20%) | 87% (87%) | — (40%) | — (0%) | — (0%) | — (22%) | 54% (24%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (2%) | 43% (48%) | 60% (57%) | 34% (34%) | 13% (12%) | — (51%) | — (0%) | — (0%) | — (17%) | 46% (20%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (34%) | 46% (48%) | 12% (10%) | 8% (10%) | 89% (89%) | — (0%) | — (0%) | — (0%) | — (4%) | 52% (24%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (0%) | 53% (52%) | 88% (91%) | 92% (89%) | 11% (10%) | — (0%) | — (0%) | — (0%) | — (3%) | 48% (20%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 57% (50%) | 9% (12%) | 33% (38%) | 23% (24%) | — (0%) | — (0%) | — (0%) | — (5%) | 54% (23%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (34%) | 43% (50%) | 91% (89%) | 20% (15%) | 45% (45%) | — (0%) | — (0%) | — (0%) | — (4%) | 46% (21%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 9% (12%) | 79% (78%) | 55% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (34%) | 0% (0%) | 88% (87%) | 21% (21%) | 45% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 55% (55%) | 81% (84%) | 14% (12%) | 42% (40%) | — (9%) | — (0%) | — (0%) | — (52%) | 41% (22%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (49%) | 45% (46%) | 19% (17%) | 86% (87%) | 58% (60%) | — (4%) | — (0%) | — (0%) | — (46%) | 59% (27%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 69% (69%) | 43% (42%) | 15% (16%) | 49% (53%) | — (22%) | — (0%) | — (0%) | — (10%) | 60% (28%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (34%) | 31% (32%) | 57% (58%) | 85% (83%) | 51% (46%) | — (13%) | — (0%) | — (0%) | — (5%) | 40% (15%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (34%) | 83% (81%) | 12% (10%) | 45% (47%) | 44% (42%) | — (6%) | — (0%) | — (0%) | — (65%) | 87% (38%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 17% (20%) | 88% (90%) | 55% (52%) | 56% (57%) | — (2%) | — (0%) | — (0%) | — (14%) | 13% (6%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 56% (53%) | 53% (53%) | 0% (0%) | 34% (38%) | — (9%) | — (0%) | — (0%) | — (8%) | 63% (28%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (34%) | 44% (47%) | 0% (0%) | 60% (58%) | 66% (61%) | — (0%) | — (0%) | — (0%) | — (5%) | 37% (16%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (29%) | 7% (21%) | 16% (18%) | 85% (84%) | 53% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (4%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 5% (18%) | 64% (69%) | 15% (14%) | 47% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 2% (3%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 22% (31%) | 75% (73%) | 23% (22%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 19% (31%) | 25% (25%) | 61% (66%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 72% | 1.02 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.02 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 83% | 1.01 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.02 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 63% | 0.97 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 67% | 1.27 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 64% | 0.96 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 88% | 95% | 1.08 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 79% | 84% | 1.07 |
| Premium (`ds_premium`) | saas (0.60) | 60% | 60% | 1.01 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 50% | 1.12 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 83% | 1.00 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 86% | 1.07 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 69% | 65% | 0.95 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 98% | 100% | 1.02 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 87% | 1.00 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 60% | 1.05 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 89% | 89% | 1.00 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 88% | 0.97 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 57% | 1.15 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 78% | 79% | 1.02 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 87% | 88% | 1.02 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 81% | 0.97 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 87% | 86% | 1.00 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.00 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 83% | 85% | 1.03 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 83% | 1.04 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 88% | 0.98 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 56% | 1.05 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 58% | 60% | 1.03 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 84% | 85% | 1.01 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 69% | 64% | 0.93 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 73% | 75% | 1.03 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 66% | 61% | 0.93 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/127 | 0/129 | 0/130 | 0/139 | — | — | — | — | 0/63 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/127 | 0/129 | 0/130 | 0/139 | — | — | — | — | 0/63 |
| Research everything | purchasedCount > 121 | naive | — | — | 126/127 **WARN** | 129/129 **WARN** | 130/130 **WARN** | 139/139 **WARN** | — | — | — | — | 63/63 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/127 | 0/129 | 0/130 | 0/139 | — | — | — | — | 0/63 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/127 | 0/129 | 0/130 | 0/139 | — | — | — | — | 1/63 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/127 | 0/129 | 0/130 | 0/139 | — | — | — | — | 0/63 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 63 | 31.5% | hardware (63.5%; 32.0 pp above) | OK |

- WARN hardware: 99% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 63.5% | — | OK | no Hard run saved |
| moonshot | 69.5% | — | OK | no Hard run saved |
| platform | 64.5% | — | OK | no Hard run saved |
| saas | 65.0% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 64 | 71.1% |
| hardware | archetype | hardware_premium | 110 | 63 | 57.3% |
| hardware | path | dominance | 67 | 67 | 100.0% |
| hardware | path | marketCap | 133 | 60 | 45.1% |
| hardware | pivoted | no | 67 | 67 | 100.0% |
| hardware | pivoted | yes | 133 | 60 | 45.1% |
| platform | archetype | platform_ads | 200 | 129 | 64.5% |
| platform | path | legacy | 83 | 83 | 100.0% |
| platform | path | marketCap | 117 | 46 | 39.3% |
| platform | pivoted | no | 83 | 83 | 100.0% |
| platform | pivoted | yes | 117 | 46 | 39.3% |
| saas | archetype | enterprise_saas | 200 | 130 | 65.0% |
| saas | path | legacy | 196 | 130 | 66.3% |
| saas | path | marketCap | 4 | 0 | 0.0% |
| saas | pivoted | no | 4 | 0 | 0.0% |
| saas | pivoted | yes | 196 | 130 | 66.3% |
| moonshot | archetype | ai_agi | 89 | 63 | 70.8% |
| moonshot | archetype | ai_scale_fusion | 62 | 46 | 74.2% |
| moonshot | archetype | quantum_hardware | 49 | 30 | 61.2% |
| moonshot | path | marketCap | 152 | 93 | 61.2% |
| moonshot | path | moonshot | 48 | 46 | 95.8% |
| moonshot | pivoted | no | 48 | 46 | 95.8% |
| moonshot | pivoted | yes | 152 | 93 | 61.2% |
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
| probe-money | path | dominance | 189 | 0 | 0.0% |
| probe-money | path | marketCap | 11 | 0 | 0.0% |
| probe-money | pivoted | no | 189 | 0 | 0.0% |
| probe-money | pivoted | yes | 11 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 27 | 26.7% |
| probe-poach | archetype | hardware_premium | 99 | 36 | 36.4% |
| probe-poach | path | dominance | 147 | 34 | 23.1% |
| probe-poach | path | marketCap | 53 | 29 | 54.7% |
| probe-poach | pivoted | no | 147 | 34 | 23.1% |
| probe-poach | pivoted | yes | 53 | 29 | 54.7% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.49 | 0.00 | 0.49 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 40% (0.20/yr), recession_hits 17% (0.08/yr), bank_manager_visit 12% (0.06/yr), landlord_power_bill 10% (0.05/yr), burnout_wave 7% (0.04/yr) |
| naive | 5.68 | 2.78 | 2.89 | 2.38 | 8% / 20% | 0.06 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.14/yr), offsite_request 4% (0.13/yr), hiring_fair 4% (0.13/yr), distribution_deal 4% (0.10/yr) |
| hardware | 5.69 | 2.94 | 2.75 | 2.72 | 8% / 13% | 0.05 | 0.21 | star_poached 8% (0.21/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 4% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.82 | 2.75 | 3.07 | 3.08 | 7% / 12% | 0.02 | 0.20 | star_poached 7% (0.20/yr), outage_minor 5% (0.16/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| saas | 5.73 | 2.84 | 2.89 | 2.90 | 7% / 12% | 0.00 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.45 | 2.44 | 3.01 | 3.01 | 8% / 16% | 0.01 | 0.19 | star_poached 6% (0.19/yr), outage_minor 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| probe-garage | 1.39 | 0.00 | 1.39 | 1.38 | 14% / 21% | 0.08 | 0.00 | viral_hit 13% (0.18/yr), critical_bug 12% (0.17/yr), distribution_deal 9% (0.12/yr), bad_review 8% (0.10/yr), patent_suit 6% (0.08/yr) |
| probe-notree | 1.64 | 0.00 | 1.64 | 1.65 | 14% / 24% | 0.00 | 0.02 | critical_bug 10% (0.16/yr), viral_hit 9% (0.15/yr), era2_dawn 7% (0.12/yr), distribution_deal 7% (0.11/yr), trade_show 6% (0.11/yr) |
| probe-spam | 1.36 | 0.00 | 1.36 | 1.33 | 17% / 19% | 0.01 | 0.00 | critical_bug 14% (0.19/yr), viral_hit 10% (0.14/yr), supplier_shortage 10% (0.13/yr), distribution_deal 8% (0.11/yr), trade_show 7% (0.10/yr) |
| probe-money | 3.55 | 1.23 | 2.32 | 2.31 | 10% / 19% | 0.06 | 0.17 | viral_hit 7% (0.17/yr), star_poached 7% (0.17/yr), hiring_fair 6% (0.14/yr), critical_bug 6% (0.13/yr), offsite_request 5% (0.12/yr) |
| probe-poach | 5.75 | 3.02 | 2.73 | 2.60 | 11% / 18% | 0.05 | 0.31 | star_poached 11% (0.31/yr), viral_hit 6% (0.15/yr), hiring_fair 5% (0.14/yr), critical_bug 4% (0.12/yr), distribution_deal 4% (0.10/yr) |
| all bots | 4.68 | 2.11 | 2.57 | 2.53 | 9% / 24% | 0.04 | 0.16 | star_poached 6% (0.16/yr), viral_hit 6% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.11/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 73% | 13 (1978) · 54% | — | — | — | — | — | — | 2 | $0 | $157,463 | -$1,656 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 105 (1980) · 100% | 260 (1982) · 83% | 730 (1991) · 34% | 1252 (2001) · 34% | 1953 (2015) · 34% | 2608 (2027) · 34% | 232 | $8,624,494 | $45,118,408 | -$71,963 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 118 (1980) · 100% | 260 (1982) · 100% | 860 (1994) · 100% | 1444 (2005) · 100% | 1865 (2013) · 100% | 2454 (2025) · 74% | 400 | $840,395,961,567 | $14,611,500,302,622 | $7,875,963,199,443 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 850 (1994) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2465 (2025) · 93% | 400 | $1,341,525,108,295 | $23,191,542,709,443 | $13,841,748,528,289 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 186 (1981) · 100% | 260 (1982) · 100% | 851 (1994) · 98% | 1388 (2004) · 98% | 1976 (2015) · 98% | 2402 (2024) · 98% | 400 | $3,790,393,058,975 | $72,515,685,725,625 | $46,974,279,851,820 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 166 (1981) · 100% | 260 (1982) · 100% | 868 (1994) · 99% | 1354 (2003) · 99% | 1773 (2011) · 99% | 2295 (2021) · 99% | 400 | $2,604,841,872,188 | $41,605,358,944,700 | $25,149,599,843,262 |
| probe-garage | — | 4 (1978) · 100% | 525 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,328,150,646 | $1,003,704,843 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 238 (1982) · 48% | 260 (1982) · 93% | 1043 (1997) · 12% | — | — | — | 5 | $241,084 | $1,655,370 | -$2,368 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 20% | 1043 (1997) · 1% | — | — | — | 2 | $8,940 | $271,614 | -$654 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 142 (1980) · 100% | 260 (1982) · 100% | 980 (1996) · 92% | 1565 (2007) · 28% | 2087 (2018) · 12% | 2608 (2027) · 6% | 114 | $180,841,939 | $5,200,576,162 | -$4,137,936 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 130 (1980) · 84% | 260 (1982) · 78% | 730 (1991) · 44% | 1252 (2001) · 44% | 1773 (2011) · 44% | 2390 (2023) · 35% | 74 | $5,899,149 | $33,631,932 | -$1,353 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4688 | 0 | — |
| naive | 416795 | 0 | — |
| hardware | 6138748 | 0 | — |
| platform | 5105400 | 0 | — |
| saas | 6833121 | 0 | — |
| moonshot | 4198723 | 0 | — |
| probe-garage | 88544 | 0 | — |
| probe-notree | 28399 | 0 | — |
| probe-spam | 27051 | 0 | — |
| probe-money | 500487 | 0 | — |
| probe-poach | 1181478 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4137522 ticks in 1075.2 s on 4 worker(s) → 488.7 ms of wall time per game, 3848 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 28.1 | 24.1 | 64.6 | 1262.6 |
| naive | 1721.2 | 420.9 | 5826.0 | 1213.7 |
| hardware | 3835.7 | 4001.1 | 5317.3 | 1297.2 |
| platform | 4064.0 | 4171.5 | 5373.4 | 1334.2 |
| saas | 4344.7 | 4358.1 | 5241.7 | 1303.9 |
| moonshot | 3148.5 | 3099.7 | 4508.1 | 1039.6 |
| probe-garage | 1397.2 | 1377.7 | 1664.4 | 399.8 |
| probe-notree | 165.5 | 116.0 | 450.4 | 398.5 |
| probe-spam | 91.3 | 72.2 | 227.0 | 410.6 |
| probe-money | 951.6 | 789.1 | 2365.7 | 690.3 |
| probe-poach | 1696.1 | 208.2 | 4862.9 | 1235.7 |

