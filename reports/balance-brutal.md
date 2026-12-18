# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1`
Commit: 4728454 · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `824cdcc6f573f824` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 24%, hardware 35%, moonshot 36%, platform 38% | **FAIL (marginal)** | 3 in band; tightest group: 3 bot(s), spread 3.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: platform 38%; lead over #4 strategy: 14.0 pp | **PASS** | probe(s) winning ≥ 5%: probe-poach 10.0% vs parent hardware 34.5% (24.5 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3106 (n=283 wins, all bots) | **PASS** | — |

**Overall: FAIL** (5/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | bankruptcy 111, sold 89 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 453 (1986) | — | — | bankruptcy 119, fired 74, timeout 7 |
| hardware | strategy | 200 | 34.5% (28.3%–41.3%) | 69 / 131 | 3495 (2044) | 2890 (2033) | legacy 69 | timeout 131 |
| platform | strategy | 200 | 37.5% (31.1%–44.4%) | 75 / 125 | 3495 (2044) | 3023 (2035) | legacy 75 | timeout 125 |
| saas | strategy | 200 | 23.5% (18.2%–29.8%) | 47 / 153 | 3495 (2044) | 3404 (2043) | marketCap 46, legacy 1 | timeout 150, bankruptcy 3 |
| moonshot | strategy | 200 | 36.0% (29.7%–42.9%) | 72 / 128 | 3495 (2044) | 3175 (2038) | moonshot 27, dominance 22, marketCap 12, legacy 11 | timeout 127, bankruptcy 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 296 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 185 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1251 (2001) | — | — | bankruptcy 174, fired 26 |
| probe-poach | probe | 200 | 10.0% (6.6%–14.9%) | 20 / 180 | 315 (1984) | 2604 (2027) | legacy 20 | bankruptcy 126, timeout 49, fired 5 |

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
| dominance | 22 | 3059 (2036) | moonshot 22 |
| legacy | 176 | 2960 (2034) | platform 75, hardware 69, probe-poach 20, moonshot 11, saas 1 |
| marketCap | 58 | 3404 (2043) | saas 46, moonshot 12 |
| moonshot | 27 | 3189 (2039) | moonshot 27 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 0.7, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 15 | $3,537,085,859,459 | $1,560,874,842,969 | $4,123,464,820,835 | 0 (0.0%) |
| hardware | 193 | $4,650,201,863,455 | $3,253,669,696,232 | $5,829,053,487,975 | 0 (0.0%) |
| platform | 187 | $11,229,140,492,508 | $9,762,948,177,481 | $12,555,832,347,093 | 0 (0.0%) |
| saas | 197 | $24,632,756,330,689 | $21,081,172,848,383 | $29,987,594,085,190 | 46 (23.0%) |
| moonshot | 199 | $18,890,924,303,019 | $15,043,146,728,871 | $23,728,539,068,172 | 12 (6.0%) |
| probe-money | 1 | $390,058,803,781 | $390,058,803,781 | $390,058,803,781 | 0 (0.0%) |
| probe-poach | 63 | $5,387,741,421,277 | $4,028,971,599,517 | $6,201,231,679,315 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.612 (n 47; 0.472–0.794) | 0.000 | 0 (0%) | 0.335 (n 23; 0.266–0.381) | 3.037 | 32 (16%) | 0.208 (n 16; 0.196–0.285) | 2.148 | 0 (0%) |
| hardware | 0.313 (n 200; 0.255–0.352) | 0.375 | 0 (0%) | 0.760 (n 200; 0.621–0.919) | 6.051 | 196 (98%) | 0.636 (n 200; 0.521–0.790) | 4.848 | 18 (9%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.911 (n 200; 0.591–1.169) | 1.629 | 20 (10%) | 0.566 (n 200; 0.482–0.634) | 2.371 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) | 1.439 (n 197; 1.261–1.660) | 4.206 | 186 (93%) | 1.803 (n 197; 1.545–2.143) | 11.3 | 189 (95%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.480 (n 199; 0.238–0.836) | 1.122 | 43 (22%) | 0.687 (n 199; 0.385–1.076) | 2.044 | 3 (2%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 9; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 174; 0.000–0.000) | 0.000 | 0 (0%) | 0.065 (n 53; 0.029–0.169) | 0.368 | 0 (0%) | 0.259 (n 2; 0.230–0.288) | 0.035 | 0 (0%) |
| probe-poach | 0.451 (n 74; 0.349–0.549) | 0.000 | 0 (0%) | 0.405 (n 74; 0.367–0.527) | 6.356 | 74 (37%) | 0.387 (n 74; 0.333–0.443) | 2.463 | 0 (0%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 47; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 23; 1.000–1.000) | 1.000 | 33 (17%) | 0.000 (n 16; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 16 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 65 (33%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 59 (30%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 23 (12%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 1 (1%) |
| saas | 0.000 (n 197; 0.000–0.000) | 0.000 | 6 (3%) | 1.000 (n 197; 1.000–1.000) | 2.000 | 197 (99%) | 0.000 (n 197; 0.000–0.000) | 4.000 | 187 (94%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 199; 0.000–1.000) | 1.000 | 109 (55%) | 0.000 (n 199; 0.000–0.000) | 1.000 | 13 (7%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 9; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 174; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 53; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 2; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 74; 0.000–0.000) | 0.000 | 36 (18%) | 1.000 (n 74; 1.000–1.000) | 4.000 | 74 (37%) | 0.000 (n 74; 0.000–0.000) | 2.000 | 48 (24%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 47; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 23; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 16; 0.000–0.000) | 0.000 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 18 (9%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.241 (n 200; 0.017–1.314) | 1.275 | 151 (76%) |
| **platform** (calibrates) | 0.643 (n 200; 0.506–0.775) | 0.734 | 195 (98%) | 0.157 (n 200; 0.106–0.289) | 0.738 | 58 (29%) | 0.178 (n 200; 0.097–0.284) | 0.247 | 90 (45%) |
| saas | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 197; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 20; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 9; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 174; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 53; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 2; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 74; 0.000–0.251) | 0.000 | 21 (11%) | 0.000 (n 74; 0.000–0.000) | 0.000 | 1 (1%) | 0.088 (n 74; 0.000–1.204) | 0.181 | 35 (18%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.789 (n 47; 7.352–8.149) | 10.5 | 169 (85%) | 4.921 (n 23; 4.648–5.056) | 7.705 | 47 (24%) | 4.401 (n 16; 4.266–4.447) | 6.729 | 7 (4%) |
| hardware | 7.610 (n 200; 6.989–8.404) | 7.665 | 198 (99%) | 6.575 (n 200; 6.196–6.981) | 7.692 | 200 (100%) | 4.407 (n 200; 3.896–5.557) | 7.040 | 119 (60%) |
| platform | 6.557 (n 200; 5.789–7.299) | 6.952 | 196 (98%) | 6.120 (n 200; 5.785–6.546) | 8.523 | 200 (100%) | 4.764 (n 200; 4.528–5.358) | 8.598 | 200 (100%) |
| saas | 5.566 (n 197; 5.035–6.228) | 5.825 | 177 (89%) | 5.523 (n 197; 5.257–5.757) | 7.398 | 189 (95%) | 5.822 (n 197; 5.560–6.146) | 8.863 | 193 (97%) |
| **moonshot** (calibrates) | 3.892 (n 199; 3.487–4.748) | 5.233 | 122 (61%) | 8.082 (n 199; 7.612–8.506) | 8.405 | 199 (100%) | 8.429 (n 199; 7.974–8.726) | 12.1 | 199 (100%) |
| probe-garage | 0.215 (n 200; 0.186–0.218) | 0.349 | 0 (0%) | 0.095 (n 200; 0.082–0.095) | 0.177 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.099 | 0 (0%) |
| probe-notree | 0.243 (n 20; 0.196–0.301) | 0.406 | 0 (0%) | 0.082 (n 9; 0.082–0.082) | 0.153 | 0 (0%) | — | 0.086 | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.474 (n 174; 3.818–5.108) | 5.046 | 128 (64%) | 5.471 (n 53; 5.000–5.835) | 5.890 | 101 (51%) | 4.422 (n 2; 4.110–4.733) | 4.791 | 0 (0%) |
| probe-poach | 22.9 (n 74; 21.9–24.4) | 19.6 | 151 (76%) | 11.9 (n 74; 11.4–12.4) | 20.2 | 74 (37%) | 8.744 (n 74; 7.245–9.306) | 13.6 | 74 (37%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.439 | 1.803 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.643 | 0.157 | 0.178 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.892 | 8.082 | 8.429 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 218 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1.4), before banked Legacy milestones (victoryBars); its third-party bars are 74.0% (integrated 68.0%; minThirdParty × legacyThirdPartyMult 1).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 69 | 10 | 67 (97%) | 4 | 66 (96%) | 21% | 66 (96%) |
| moonshot | 11 | 5 | 10 (91%) | 4 | 10 (91%) | 39% | 10 (91%) |
| platform | 75 | 7 | 75 (100%) | 2 | 53 (71%) | 47% | 67 (89%) |
| probe-poach | 20 | 9.5 | 17 (85%) | 3 | 14 (70%) | 29% | 17 (85%) |
| saas | 1 | 8 | 1 (100%) | 5 | 1 (100%) | 24% | 1 (100%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 52 | 54.7% | legacy 52 | 2887 (2033) |
| hardware | Platform Ecosystem × Open Platform | 51 | 34 | 66.7% | legacy 34 | 2879 (2033) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 18 | 40.9% | legacy 18 | 2952 (2034) |
| hardware | Vertical Integration | 105 | 17 | 16.2% | legacy 17 | 2909 (2033) |
| hardware | Vertical Integration × Open Platform | 49 | 15 | 30.6% | legacy 15 | 2951 (2034) |
| hardware | Vertical Integration × Walled Garden | 56 | 2 | 3.6% | legacy 2 | 2571 (2027) |
| platform | Platform Ecosystem | 200 | 75 | 37.5% | legacy 75 | 3023 (2035) |
| platform | Platform Ecosystem × Open Platform | 177 | 68 | 38.4% | legacy 68 | 3035 (2036) |
| platform | Platform Ecosystem × Walled Garden | 23 | 7 | 30.4% | legacy 7 | 2949 (2034) |
| saas | Platform Ecosystem | 151 | 40 | 26.5% | marketCap 40 | 3415 (2043) |
| saas | Platform Ecosystem × Open Platform | 16 | 6 | 37.5% | marketCap 6 | 3372 (2042) |
| saas | Platform Ecosystem × Walled Garden | 48 | 12 | 25.0% | marketCap 12 | 3276 (2040) |
| saas | Platform Ecosystem × none | 87 | 22 | 25.3% | marketCap 22 | 3443 (2043) |
| saas | Vertical Integration | 46 | 7 | 15.2% | marketCap 6, legacy 1 | 3325 (2041) |
| saas | Vertical Integration × Open Platform | 9 | 2 | 22.2% | marketCap 2 | 3167 (2038) |
| saas | Vertical Integration × Walled Garden | 11 | 1 | 9.1% | marketCap 1 | 3118 (2037) |
| saas | Vertical Integration × none | 26 | 4 | 15.4% | marketCap 3, legacy 1 | 3334 (2041) |
| saas | none | 3 | 0 | 0.0% | — | — |
| saas | none × none | 3 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 112 | 37 | 33.0% | moonshot 16, dominance 15, marketCap 5, legacy 1 | 3198 (2039) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 18 | 36.7% | dominance 10, moonshot 7, marketCap 1 | 3178 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 10 | 33.3% | moonshot 4, dominance 3, marketCap 2, legacy 1 | 3198 (2039) |
| moonshot | Platform Ecosystem × none | 33 | 9 | 27.3% | moonshot 5, dominance 2, marketCap 2 | 3244 (2040) |
| moonshot | Vertical Integration | 87 | 35 | 40.2% | moonshot 11, legacy 10, dominance 7, marketCap 7 | 3158 (2038) |
| moonshot | Vertical Integration × Open Platform | 40 | 16 | 40.0% | moonshot 5, dominance 4, legacy 4, marketCap 3 | 3171 (2038) |
| moonshot | Vertical Integration × Walled Garden | 17 | 6 | 35.3% | dominance 3, moonshot 2, marketCap 1 | 3100 (2037) |
| moonshot | Vertical Integration × none | 30 | 13 | 43.3% | legacy 6, moonshot 4, marketCap 3 | 2946 (2034) |
| moonshot | none | 1 | 0 | 0.0% | — | — |
| moonshot | none × none | 1 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 111 (56%) | — | 89 (45%) | — | 111 (55.5%, 28 (1978)) | 0 (0%) |
| naive | 119 (60%) | 74 (37%) | — | 7 (4%) | 119 (59.5%, 386 (1985)) | 0 (0%) |
| hardware | — | — | — | 131 (100%) | — | — |
| platform | — | — | — | 125 (100%) | — | — |
| saas | 3 (2%) | — | — | 150 (98%) | 3 (1.5%, 410 (1985)) | 0 (0%) |
| moonshot | 1 (1%) | — | — | 127 (99%) | 1 (0.5%, 470 (1987)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 180 (90.0%, 293 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 185 (1981)) | 0 (0%) |
| probe-money | 174 (87%) | 26 (13%) | — | — | 31 (15.5%, 632 (1990)) | 0 (0%) |
| probe-poach | 126 (70%) | 5 (3%) | — | 49 (27%) | 126 (63.0%, 291 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 72% (71%) | 21% (17%) | 42% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 28% (30%) | 79% (83%) | 58% (67%) | — (99%) | — (0%) | — (3%) | — (100%) | 100% (89%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 51% (55%) | 88% (83%) | 4% (7%) | 35% (42%) | — (51%) | — (0%) | — (8%) | — (44%) | 40% (49%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (91%) | 49% (45%) | 12% (17%) | 96% (94%) | 65% (58%) | — (49%) | — (0%) | — (10%) | — (56%) | 60% (48%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 13% (10%) | 13% (14%) | 66% (53%) | 81% (82%) | — (6%) | — (0%) | — (0%) | — (9%) | 5% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (91%) | 70% (70%) | 15% (21%) | 34% (36%) | 19% (18%) | — (64%) | — (0%) | — (0%) | — (74%) | 70% (65%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 17% (21%) | 72% (65%) | 0% (12%) | 0% (0%) | — (19%) | — (0%) | — (0%) | — (17%) | 25% (22%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (11%) | 25% (53%) | 0% (0%) | 15% (23%) | 49% (44%) | — (44%) | — (0%) | — (0%) | — (55%) | 55% (41%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (33%) | 75% (48%) | 100% (100%) | 85% (76%) | 51% (56%) | — (39%) | — (0%) | — (0%) | — (45%) | 45% (30%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (84%) | 38% (42%) | 71% (66%) | 11% (11%) | 33% (39%) | — (34%) | — (0%) | — (0%) | — (35%) | 55% (32%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 62% (58%) | 29% (34%) | 89% (88%) | 67% (61%) | — (44%) | — (0%) | — (0%) | — (60%) | 45% (43%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 72% (76%) | 100% (100%) | 6% (21%) | 35% (38%) | — (49%) | — (0%) | — (0%) | — (74%) | 75% (52%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (84%) | 28% (25%) | 0% (0%) | 94% (78%) | 65% (62%) | — (25%) | — (0%) | — (0%) | — (24%) | 25% (24%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 48% (55%) | 0% (0%) | 66% (59%) | 46% (47%) | — (45%) | — (0%) | — (0%) | — (49%) | 55% (35%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 52% (45%) | 20% (17%) | 13% (16%) | 0% (0%) | — (34%) | — (0%) | — (0%) | — (52%) | 45% (36%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (84%) | 0% (0%) | 80% (83%) | 21% (25%) | 54% (53%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 7% (13%) | 34% (10%) | 93% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (84%) | 100% (100%) | 93% (88%) | 66% (91%) | 7% (19%) | — (0%) | — (0%) | — (0%) | — (60%) | 100% (75%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 36% (51%) | 0% (0%) | 66% (69%) | 18% (27%) | — (0%) | — (0%) | — (0%) | — (36%) | 45% (38%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (85%) | 64% (50%) | 100% (100%) | 34% (31%) | 82% (73%) | — (0%) | — (0%) | — (0%) | — (39%) | 55% (36%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (2%) | 0% (0%) | 100% (100%) | 0% (0%) | 57% (61%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (8%) | 72% (71%) | 0% (0%) | 100% (99%) | 43% (39%) | — (0%) | — (0%) | — (0%) | — (1%) | 65% (26%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 54% (52%) | 0% (0%) | 19% (20%) | 82% (87%) | — (28%) | — (0%) | — (0%) | — (21%) | 50% (19%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (10%) | 46% (48%) | 56% (57%) | 19% (36%) | 18% (13%) | — (46%) | — (0%) | — (0%) | — (19%) | 50% (18%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (2%) | 49% (47%) | 9% (10%) | 6% (10%) | 92% (90%) | — (0%) | — (0%) | — (0%) | — (1%) | 50% (20%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (4%) | 38% (48%) | 89% (90%) | 94% (89%) | 8% (10%) | — (0%) | — (0%) | — (0%) | — (0%) | 45% (17%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 29% (50%) | 9% (12%) | 28% (30%) | 22% (24%) | — (0%) | — (0%) | — (0%) | — (1%) | 25% (20%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (6%) | 71% (50%) | 91% (89%) | 17% (13%) | 47% (45%) | — (0%) | — (0%) | — (0%) | — (1%) | 75% (17%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 4% (11%) | 79% (78%) | 36% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (4%) | 0% (0%) | 55% (74%) | 21% (21%) | 64% (48%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 54% (55%) | 87% (84%) | 11% (12%) | 36% (41%) | — (35%) | — (0%) | — (0%) | — (52%) | 45% (20%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (50%) | 46% (46%) | 13% (17%) | 89% (87%) | 64% (59%) | — (31%) | — (0%) | — (0%) | — (45%) | 55% (22%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (6%) | 65% (69%) | 41% (42%) | 11% (16%) | 58% (53%) | — (1%) | — (0%) | — (0%) | — (2%) | 65% (27%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (4%) | 35% (32%) | 59% (58%) | 89% (83%) | 42% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 35% (10%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (23%) | 80% (81%) | 8% (10%) | 55% (46%) | 44% (42%) | — (43%) | — (0%) | — (0%) | — (35%) | 95% (33%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 20% (20%) | 92% (90%) | 45% (53%) | 56% (58%) | — (12%) | — (0%) | — (0%) | — (6%) | 5% (5%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 54% (53%) | 53% (53%) | 0% (0%) | 35% (38%) | — (0%) | — (0%) | — (0%) | — (1%) | 55% (22%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (8%) | 46% (47%) | 0% (0%) | 60% (53%) | 65% (62%) | — (0%) | — (0%) | — (0%) | — (0%) | 45% (15%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (4%) | 0% (0%) | 17% (21%) | 81% (82%) | 54% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 65% (72%) | 6% (5%) | 35% (35%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 15% (34%) | 30% (19%) | 18% (16%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 17% (40%) | 9% (7%) | 50% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 72% | 1.02 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 88% | 1.06 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 96% | 1.02 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 81% | 0.98 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 72% | 1.12 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 25% | 0.47 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 71% | 1.07 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 88% | 89% | 1.02 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 78% | 94% | 1.20 |
| Premium (`ds_premium`) | saas (0.60) | 59% | 66% | 1.12 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 52% | 1.16 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.96 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 93% | 1.15 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 69% | 66% | 0.96 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 99% | 100% | 1.02 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 82% | 0.94 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 56% | 0.98 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 90% | 92% | 1.02 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 89% | 0.99 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 29% | 0.58 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 78% | 79% | 1.01 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 74% | 55% | 0.74 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 87% | 1.04 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 87% | 89% | 1.03 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 65% | 0.95 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 83% | 89% | 1.08 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 92% | 1.02 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 54% | 1.01 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 53% | 60% | 1.13 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 82% | 81% | 0.99 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 72% | 65% | 0.91 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 19% | 30% | 1.57 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 47% | 50% | 1.08 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/69 | 0/75 | 0/47 | 0/72 | — | — | — | — | 0/20 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/69 | 0/75 | 0/47 | 0/72 | — | — | — | — | 0/20 |
| Research everything | purchasedCount > 121 | naive | — | — | 65/69 **WARN** | 48/75 **WARN** | 47/47 **WARN** | 72/72 **WARN** | — | — | — | — | 20/20 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/69 | 0/75 | 0/47 | 0/72 | — | — | — | — | 0/20 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/69 | 0/75 | 0/47 | 0/72 | — | — | — | — | 1/20 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/69 | 0/75 | 0/47 | 0/72 | — | — | — | — | 0/20 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 20 | 10.0% | hardware (34.5%; 24.5 pp above) | OK |

- WARN hardware: 94% of wins flagged "Research everything"
- WARN platform: 64% of wins flagged "Research everything"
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
| hardware | archetype | hardware_mass | 90 | 36 | 40.0% |
| hardware | archetype | hardware_premium | 110 | 33 | 30.0% |
| hardware | path | dominance | 6 | 6 | 100.0% |
| hardware | path | marketCap | 194 | 63 | 32.5% |
| hardware | pivoted | no | 6 | 6 | 100.0% |
| hardware | pivoted | yes | 194 | 63 | 32.5% |
| platform | archetype | platform_ads | 200 | 75 | 37.5% |
| platform | path | legacy | 14 | 14 | 100.0% |
| platform | path | marketCap | 186 | 61 | 32.8% |
| platform | pivoted | no | 14 | 14 | 100.0% |
| platform | pivoted | yes | 186 | 61 | 32.8% |
| saas | archetype | enterprise_saas | 200 | 47 | 23.5% |
| saas | path | legacy | 197 | 47 | 23.9% |
| saas | path | marketCap | 3 | 0 | 0.0% |
| saas | pivoted | no | 3 | 0 | 0.0% |
| saas | pivoted | yes | 197 | 47 | 23.9% |
| moonshot | archetype | ai_agi | 89 | 41 | 46.1% |
| moonshot | archetype | ai_scale_fusion | 62 | 24 | 38.7% |
| moonshot | archetype | quantum_hardware | 49 | 7 | 14.3% |
| moonshot | path | marketCap | 196 | 69 | 35.2% |
| moonshot | path | moonshot | 4 | 3 | 75.0% |
| moonshot | pivoted | no | 4 | 3 | 75.0% |
| moonshot | pivoted | yes | 196 | 69 | 35.2% |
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
| probe-money | path | dominance | 199 | 0 | 0.0% |
| probe-money | path | marketCap | 1 | 0 | 0.0% |
| probe-money | pivoted | no | 199 | 0 | 0.0% |
| probe-money | pivoted | yes | 1 | 0 | 0.0% |
| probe-poach | archetype | hardware_mass | 101 | 9 | 8.9% |
| probe-poach | archetype | hardware_premium | 99 | 11 | 11.1% |
| probe-poach | path | dominance | 136 | 10 | 7.4% |
| probe-poach | path | marketCap | 64 | 10 | 15.6% |
| probe-poach | pivoted | no | 136 | 10 | 7.4% |
| probe-poach | pivoted | yes | 64 | 10 | 15.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.49 | 0.00 | 0.49 | 0.67 | — | 0.00 | 0.00 | angel_cold_call 44% (0.22/yr), recession_hits 16% (0.08/yr), burnout_wave 9% (0.05/yr), rival_acquisition_offer 9% (0.05/yr), hiring_fair 7% (0.03/yr) |
| naive | 4.34 | 1.58 | 2.76 | 2.41 | 12% / 23% | 0.08 | 0.21 | star_poached 8% (0.21/yr), hiring_fair 5% (0.14/yr), viral_hit 5% (0.14/yr), offsite_request 5% (0.14/yr), critical_bug 4% (0.11/yr) |
| hardware | 6.08 | 3.03 | 3.05 | 3.05 | 10% / 17% | 0.10 | 0.33 | star_poached 11% (0.33/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.15/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.23 | 2.86 | 3.37 | 3.36 | 9% / 14% | 0.04 | 0.31 | star_poached 9% (0.31/yr), outage_minor 6% (0.20/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.13/yr) |
| saas | 6.07 | 2.84 | 3.23 | 3.23 | 9% / 15% | 0.02 | 0.29 | star_poached 9% (0.29/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 6.01 | 2.66 | 3.34 | 3.33 | 9% / 13% | 0.02 | 0.28 | star_poached 8% (0.28/yr), outage_minor 7% (0.23/yr), critical_bug 5% (0.16/yr), outage_major 4% (0.14/yr), viral_hit 4% (0.14/yr) |
| probe-garage | 1.48 | 0.00 | 1.48 | 1.49 | 14% / 22% | 0.11 | 0.00 | critical_bug 13% (0.19/yr), viral_hit 12% (0.18/yr), bad_review 8% (0.12/yr), distribution_deal 8% (0.11/yr), patent_suit 7% (0.11/yr) |
| probe-notree | 1.49 | 0.00 | 1.49 | 1.59 | 16% / 25% | 0.00 | 0.01 | viral_hit 10% (0.15/yr), critical_bug 9% (0.13/yr), era2_dawn 7% (0.11/yr), supplier_shortage 7% (0.10/yr), distribution_deal 7% (0.10/yr) |
| probe-spam | 1.35 | 0.00 | 1.35 | 1.28 | 20% / 25% | 0.01 | 0.00 | critical_bug 16% (0.21/yr), viral_hit 10% (0.14/yr), supplier_shortage 9% (0.12/yr), distribution_deal 8% (0.11/yr), trade_show 8% (0.11/yr) |
| probe-money | 3.20 | 0.73 | 2.47 | 2.44 | 11% / 24% | 0.08 | 0.22 | star_poached 9% (0.22/yr), viral_hit 7% (0.17/yr), hiring_fair 6% (0.15/yr), critical_bug 6% (0.14/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 6.13 | 3.03 | 3.10 | 2.67 | 13% / 27% | 0.08 | 0.40 | star_poached 13% (0.40/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.11/yr) |
| all bots | 4.94 | 2.12 | 2.82 | 2.63 | 10% / 27% | 0.06 | 0.24 | star_poached 8% (0.24/yr), critical_bug 6% (0.16/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.10/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 64% | 13 (1978) · 49% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,632 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 104 (1979) · 100% | 260 (1982) · 85% | 730 (1991) · 24% | 1321 (2003) · 12% | 1970 (2015) · 8% | 2608 (2027) · 8% | 218 | $8,532,123 | $44,682,962 | -$56,004 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 121 (1980) · 100% | 260 (1982) · 100% | 934 (1995) · 100% | 1525 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 97% | 400 | $287,742,139,620 | $4,934,885,302,962 | $2,927,794,342,433 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 889 (1995) · 100% | 1345 (2003) · 100% | 1908 (2014) · 100% | 2608 (2027) · 95% | 400 | $819,538,894,314 | $11,911,220,204,962 | $7,698,395,560,770 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 194 (1981) · 100% | 260 (1982) · 100% | 906 (1995) · 99% | 1464 (2006) · 99% | 2087 (2018) · 99% | 2608 (2027) · 99% | 400 | $1,335,188,927,870 | $25,870,748,610,954 | $17,496,983,141,278 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 171 (1981) · 100% | 260 (1982) · 100% | 909 (1995) · 100% | 1362 (2004) · 100% | 1894 (2014) · 100% | 2434 (2024) · 100% | 400 | $1,429,146,002,745 | $20,215,347,794,404 | $15,046,801,157,215 |
| probe-garage | — | 4 (1978) · 100% | 526 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,136,998,972 | $831,786,132 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 237 (1982) · 51% | 260 (1982) · 91% | 1043 (1997) · 10% | 1565 (2007) · 5% | — | — | 6 | $287,743 | $1,768,446 | -$2,889 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 28% | — | — | — | — | 2 | $9,080 | $270,446 | -$688 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 143 (1980) · 100% | 260 (1982) · 100% | 1026 (1997) · 87% | 1565 (2007) · 27% | 2087 (2018) · 1% | 2608 (2027) · 1% | 142 | $124,189,686 | $2,625,885,253 | -$3,523,401 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 125 (1980) · 84% | 260 (1982) · 79% | 730 (1991) · 37% | 1252 (2001) · 37% | 1773 (2011) · 37% | 2608 (2027) · 32% | 60 | $5,635,523 | $32,182,393 | -$5,932 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4825 | 0 | — |
| naive | 192373 | 0 | — |
| hardware | 7165308 | 0 | — |
| platform | 6155752 | 0 | — |
| saas | 7626678 | 0 | — |
| moonshot | 5559593 | 0 | — |
| probe-garage | 92414 | 0 | — |
| probe-notree | 27896 | 0 | — |
| probe-spam | 28124 | 0 | — |
| probe-money | 314716 | 0 | — |
| probe-poach | 1117877 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 4180711 ticks in 1233.0 s on 3 worker(s) → 560.5 ms of wall time per game, 3391 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 19.1 | 13.5 | 51.0 | 844.3 |
| naive | 609.8 | 302.8 | 3015.9 | 867.0 |
| hardware | 3925.8 | 4034.7 | 4795.9 | 1193.0 |
| platform | 3791.8 | 3865.8 | 4607.7 | 1145.2 |
| saas | 3646.8 | 3691.9 | 4244.7 | 1067.8 |
| moonshot | 3119.2 | 3163.6 | 3791.5 | 933.1 |
| probe-garage | 1298.5 | 1284.8 | 1527.0 | 371.5 |
| probe-notree | 123.4 | 82.0 | 380.5 | 281.0 |
| probe-spam | 66.7 | 49.7 | 173.8 | 284.1 |
| probe-money | 559.2 | 530.8 | 827.6 | 437.5 |
| probe-poach | 1301.3 | 137.9 | 3795.2 | 949.5 |

