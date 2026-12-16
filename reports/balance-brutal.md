# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1 --bots all`
Commit: e31163f (working tree has uncommitted changes) · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `e0e265b0d7b93cd2` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | saas 26%, hardware 41%, moonshot 46%, platform 56% | **FAIL (marginal)** | 4 in band; tightest group: 3 bot(s), spread 14.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: platform 56%; lead over #4 strategy: 30.0 pp | **FAIL** | probe(s) winning ≥ 5%: probe-poach 11.5% vs parent hardware 41.0% (29.5 pp below; needs ≥ 15): ok (counts on Hard only) |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2925 (n=359 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 19 (1978) | — | — | bankruptcy 113, sold 87 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 417 (1985) | — | — | bankruptcy 143, fired 54, timeout 3 |
| hardware | strategy | 200 | 41.0% (34.4%–47.9%) | 82 / 118 | 3495 (2044) | 2760 (2030) | legacy 82 | timeout 118 |
| platform | strategy | 200 | 55.5% (48.6%–62.2%) | 111 / 89 | 3126 (2037) | 2850 (2032) | legacy 111 | timeout 89 |
| saas | strategy | 200 | 25.5% (20.0%–32.0%) | 51 / 149 | 3495 (2044) | 3417 (2043) | marketCap 51 | timeout 136, bankruptcy 13 |
| moonshot | strategy | 200 | 46.0% (39.2%–52.9%) | 92 / 108 | 3495 (2044) | 3113 (2037) | moonshot 41, legacy 29, dominance 18, marketCap 4 | timeout 105, bankruptcy 2, fired 1 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 291 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 169 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1237 (2001) | — | — | bankruptcy 160, fired 40 |
| probe-poach | probe | 200 | 11.5% (7.8%–16.7%) | 23 / 177 | 319 (1984) | 2525 (2026) | legacy 23 | bankruptcy 132, timeout 43, fired 2 |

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
| dominance | 18 | 3078 (2036) | moonshot 18 |
| legacy | 245 | 2774 (2031) | platform 111, hardware 82, moonshot 29, probe-poach 23 |
| marketCap | 55 | 3414 (2043) | saas 51, moonshot 4 |
| moonshot | 41 | 3174 (2038) | moonshot 41 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 0.8, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 4 | $3,399,927,210,726 | $2,632,540,841,721 | $3,704,506,637,950 | 0 (0.0%) |
| hardware | 165 | $4,809,626,084,900 | $3,642,879,241,867 | $6,397,708,483,797 | 0 (0.0%) |
| platform | 164 | $10,525,873,497,992 | $8,828,677,143,762 | $12,140,218,244,891 | 0 (0.0%) |
| saas | 187 | $30,252,895,485,454 | $24,214,826,410,528 | $35,022,694,219,315 | 51 (25.5%) |
| moonshot | 198 | $20,927,431,235,128 | $15,355,895,926,756 | $25,579,290,217,549 | 4 (2.0%) |
| probe-money | 2 | $480,638,581,669 | $451,500,825,460 | $509,776,337,878 | 0 (0.0%) |
| probe-poach | 50 | $5,754,491,869,058 | $4,367,175,050,696 | $7,421,667,895,424 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.526 (n 31; 0.418–0.656) | 0.000 | 0 (0%) | 0.371 (n 7; 0.266–0.446) | 3.237 | 22 (11%) | 0.200 (n 6; 0.192–0.212) | 2.064 | 0 (0%) |
| hardware | 0.299 (n 200; 0.248–0.355) | 0.360 | 0 (0%) | 0.693 (n 200; 0.582–0.839) | 5.866 | 199 (100%) | 0.673 (n 200; 0.545–0.798) | 5.223 | 30 (15%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.704 (n 200; 0.502–1.053) | 1.711 | 23 (12%) | 0.561 (n 200; 0.478–0.664) | 2.191 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 1.449 (n 187; 1.204–1.650) | 4.364 | 175 (88%) | 1.806 (n 187; 1.558–2.201) | 12.0 | 183 (92%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.497 (n 198; 0.250–0.807) | 1.135 | 50 (25%) | 0.724 (n 198; 0.409–1.105) | 2.304 | 4 (2%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 19; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 172; 0.000–0.009) | 0.000 | 0 (0%) | 0.097 (n 52; 0.025–0.189) | 0.372 | 2 (1%) | 0.056 (n 5; 0.045–0.275) | 0.045 | 0 (0%) |
| probe-poach | 0.495 (n 68; 0.378–0.563) | 0.000 | 0 (0%) | 0.441 (n 68; 0.364–0.556) | 6.648 | 68 (34%) | 0.407 (n 68; 0.335–0.485) | 3.077 | 1 (1%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 31; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 7; 1.000–1.000) | 1.000 | 16 (8%) | 0.000 (n 6; 0.000–0.000) | 1.000 | 0 (0%) |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 13 (7%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 84 (42%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 86 (43%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 21 (11%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 0 (0%) |
| saas | 0.000 (n 187; 0.000–0.000) | 0.000 | 8 (4%) | 1.000 (n 187; 1.000–1.000) | 2.000 | 187 (94%) | 0.000 (n 187; 0.000–0.000) | 4.000 | 177 (89%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 10 (5%) | 1.000 (n 198; 0.000–1.000) | 1.000 | 108 (54%) | 0.000 (n 198; 0.000–0.000) | 1.000 | 16 (8%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 19; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 172; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 52; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 68; 0.000–0.000) | 0.000 | 42 (21%) | 1.000 (n 68; 1.000–1.000) | 4.000 | 68 (34%) | 0.000 (n 68; 0.000–0.000) | 2.000 | 43 (22%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 31; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 7; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 6; 0.000–0.000) | 0.000 | 0 (0%) |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 15 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.225 (n 200; 0.000–1.328) | 1.265 | 144 (72%) |
| **platform** (calibrates) | 0.613 (n 200; 0.495–0.805) | 0.752 | 190 (95%) | 0.175 (n 200; 0.113–0.295) | 0.744 | 52 (26%) | 0.204 (n 200; 0.120–0.311) | 0.285 | 109 (55%) |
| saas | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 187; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 19; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 172; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 52; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 5; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 68; 0.000–0.327) | 0.000 | 25 (13%) | 0.000 (n 68; 0.000–0.000) | 0.000 | 0 (0%) | 0.639 (n 68; 0.000–1.201) | 1.124 | 37 (19%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.734 (n 31; 7.361–8.043) | 10.6 | 159 (80%) | 4.665 (n 7; 4.579–4.930) | 7.578 | 31 (16%) | 4.461 (n 6; 4.357–4.491) | 6.723 | 3 (2%) |
| hardware | 7.738 (n 200; 6.985–8.393) | 7.654 | 198 (99%) | 6.500 (n 200; 6.076–7.017) | 7.540 | 198 (99%) | 4.644 (n 200; 4.006–5.793) | 7.008 | 108 (54%) |
| platform | 6.692 (n 200; 5.932–7.321) | 7.074 | 200 (100%) | 6.004 (n 200; 5.593–6.310) | 8.415 | 200 (100%) | 4.783 (n 200; 4.517–5.363) | 8.447 | 200 (100%) |
| saas | 5.461 (n 187; 4.802–6.067) | 5.624 | 155 (78%) | 5.317 (n 187; 5.073–5.497) | 7.161 | 179 (90%) | 5.676 (n 187; 5.391–6.148) | 8.618 | 179 (90%) |
| **moonshot** (calibrates) | 3.922 (n 198; 3.331–4.859) | 5.020 | 126 (63%) | 7.910 (n 198; 7.486–8.400) | 8.185 | 198 (99%) | 7.958 (n 198; 7.767–8.261) | 11.8 | 198 (99%) |
| probe-garage | 0.212 (n 200; 0.186–0.213) | 0.347 | 0 (0%) | 0.094 (n 200; 0.082–0.094) | 0.174 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.098 | 0 (0%) |
| probe-notree | 0.242 (n 19; 0.220–0.266) | 0.351 | 0 (0%) | — | 0.153 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 4.139 (n 172; 3.416–5.052) | 4.703 | 87 (44%) | 5.505 (n 52; 4.993–5.910) | 5.566 | 75 (38%) | 4.606 (n 5; 4.172–4.729) | 4.728 | 0 (0%) |
| probe-poach | 22.7 (n 68; 21.8–23.8) | 17.4 | 161 (81%) | 12.0 (n 68; 11.4–12.5) | 19.6 | 68 (34%) | 8.525 (n 68; 7.349–9.811) | 13.5 | 68 (34%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.449 | 1.806 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.613 | 0.175 | 0.204 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.922 | 7.910 | 7.958 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies.

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 82 | 9 | 80 (98%) | 4 | 74 (90%) | 24% | 75 (91%) |
| moonshot | 29 | 3 | 29 (100%) | 3 | 29 (100%) | 41% | 28 (97%) |
| platform | 111 | 7 | 111 (100%) | 2 | 72 (65%) | 58% | 97 (87%) |
| probe-poach | 23 | 8 | 22 (96%) | 3 | 17 (74%) | 24% | 21 (91%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 60 | 63.2% | legacy 60 | 2674 (2029) |
| hardware | Platform Ecosystem × Open Platform | 51 | 39 | 76.5% | legacy 39 | 2662 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 21 | 47.7% | legacy 21 | 2761 (2030) |
| hardware | Vertical Integration | 105 | 22 | 21.0% | legacy 22 | 2815 (2031) |
| hardware | Vertical Integration × Open Platform | 49 | 19 | 38.8% | legacy 19 | 2834 (2032) |
| hardware | Vertical Integration × Walled Garden | 56 | 3 | 5.4% | legacy 3 | 2576 (2027) |
| platform | Platform Ecosystem | 200 | 111 | 55.5% | legacy 111 | 2850 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 97 | 54.8% | legacy 97 | 2857 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 14 | 60.9% | legacy 14 | 2833 (2032) |
| saas | Platform Ecosystem | 143 | 40 | 28.0% | marketCap 40 | 3409 (2043) |
| saas | Platform Ecosystem × Open Platform | 17 | 7 | 41.2% | marketCap 7 | 3417 (2043) |
| saas | Platform Ecosystem × Walled Garden | 44 | 10 | 22.7% | marketCap 10 | 3385 (2042) |
| saas | Platform Ecosystem × none | 82 | 23 | 28.0% | marketCap 23 | 3417 (2043) |
| saas | Vertical Integration | 44 | 11 | 25.0% | marketCap 11 | 3417 (2043) |
| saas | Vertical Integration × Open Platform | 10 | 2 | 20.0% | marketCap 2 | 3417 (2043) |
| saas | Vertical Integration × Walled Garden | 11 | 5 | 45.5% | marketCap 5 | 3428 (2043) |
| saas | Vertical Integration × none | 23 | 4 | 17.4% | marketCap 4 | 3417 (2043) |
| saas | none | 13 | 0 | 0.0% | — | — |
| saas | none × none | 13 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 113 | 46 | 40.7% | moonshot 21, dominance 15, legacy 8, marketCap 2 | 3163 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 48 | 19 | 39.6% | moonshot 11, dominance 5, legacy 3 | 3163 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 31 | 12 | 38.7% | dominance 5, moonshot 4, marketCap 2, legacy 1 | 3181 (2038) |
| moonshot | Platform Ecosystem × none | 34 | 15 | 44.1% | moonshot 6, dominance 5, legacy 4 | 3122 (2037) |
| moonshot | Vertical Integration | 85 | 46 | 54.1% | legacy 21, moonshot 20, dominance 3, marketCap 2 | 2926 (2034) |
| moonshot | Vertical Integration × Open Platform | 39 | 22 | 56.4% | legacy 10, moonshot 9, dominance 2, marketCap 1 | 2966 (2034) |
| moonshot | Vertical Integration × Walled Garden | 17 | 5 | 29.4% | moonshot 3, dominance 1, marketCap 1 | 3107 (2037) |
| moonshot | Vertical Integration × none | 29 | 19 | 65.5% | legacy 11, moonshot 8 | 2798 (2031) |
| moonshot | none | 2 | 0 | 0.0% | — | — |
| moonshot | none × none | 2 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 113 (56%) | — | 87 (44%) | — | 113 (56.5%, 28 (1978)) | 0 (0%) |
| naive | 143 (72%) | 54 (27%) | — | 3 (2%) | 143 (71.5%, 374 (1985)) | 0 (0%) |
| hardware | — | — | — | 118 (100%) | — | — |
| platform | — | — | — | 89 (100%) | — | — |
| saas | 13 (9%) | — | — | 136 (91%) | 13 (6.5%, 474 (1987)) | 0 (0%) |
| moonshot | 2 (2%) | 1 (1%) | — | 105 (97%) | 2 (1.0%, 573 (1988)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 180 (90.0%, 288 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 169 (1981)) | 0 (0%) |
| probe-money | 160 (80%) | 40 (20%) | — | — | 32 (16.0%, 560 (1988)) | 0 (0%) |
| probe-poach | 132 (75%) | 2 (1%) | — | 43 (24%) | 132 (66.0%, 291 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 73% (71%) | 22% (17%) | 34% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (1%) | — (0%) | 100% (100%) | 27% (30%) | 78% (83%) | 66% (67%) | — (100%) | — (0%) | — (2%) | — (100%) | 100% (93%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 50% (55%) | 85% (83%) | 2% (7%) | 42% (42%) | — (52%) | — (0%) | — (9%) | — (44%) | 39% (48%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (86%) | 50% (45%) | 15% (17%) | 98% (94%) | 58% (58%) | — (49%) | — (0%) | — (11%) | — (56%) | 61% (47%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 12% (10%) | 14% (14%) | 57% (53%) | 84% (82%) | — (7%) | — (0%) | — (0%) | — (9%) | 4% (5%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (86%) | 71% (70%) | 23% (21%) | 41% (36%) | 16% (18%) | — (70%) | — (0%) | — (3%) | — (74%) | 78% (66%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 17% (21%) | 62% (65%) | 2% (12%) | 0% (0%) | — (21%) | — (0%) | — (1%) | — (17%) | 17% (21%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (10%) | 27% (53%) | 0% (0%) | 22% (22%) | 50% (43%) | — (7%) | — (0%) | — (0%) | — (52%) | 48% (38%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (23%) | 73% (48%) | 100% (100%) | 78% (72%) | 50% (56%) | — (6%) | — (0%) | — (0%) | — (44%) | 52% (35%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (77%) | 44% (42%) | 59% (66%) | 12% (11%) | 36% (38%) | — (0%) | — (0%) | — (0%) | — (35%) | 48% (37%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 56% (58%) | 41% (34%) | 88% (83%) | 64% (61%) | — (0%) | — (0%) | — (0%) | — (55%) | 52% (41%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 79% (76%) | 100% (100%) | 8% (20%) | 38% (38%) | — (0%) | — (0%) | — (0%) | — (70%) | 74% (59%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (77%) | 21% (25%) | 0% (0%) | 92% (77%) | 62% (63%) | — (0%) | — (0%) | — (0%) | — (23%) | 26% (20%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 55% (55%) | 0% (0%) | 69% (57%) | 43% (47%) | — (0%) | — (0%) | — (0%) | — (48%) | 61% (38%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 45% (45%) | 20% (17%) | 14% (16%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (51%) | 39% (38%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (76%) | 0% (0%) | 80% (83%) | 18% (23%) | 57% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 16% (13%) | 25% (9%) | 87% (81%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (76%) | 100% (100%) | 84% (88%) | 75% (88%) | 13% (19%) | — (0%) | — (0%) | — (0%) | — (69%) | 100% (80%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 43% (51%) | 0% (0%) | 67% (67%) | 26% (27%) | — (0%) | — (0%) | — (0%) | — (39%) | 52% (40%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (79%) | 57% (50%) | 100% (100%) | 33% (31%) | 74% (73%) | — (0%) | — (0%) | — (0%) | — (41%) | 48% (39%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (2%) | 0% (0%) | 100% (100%) | 0% (0%) | 63% (60%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (2%) | 70% (71%) | 0% (0%) | 100% (94%) | 37% (39%) | — (0%) | — (0%) | — (0%) | — (1%) | 65% (25%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (0%) | 54% (52%) | 0% (0%) | 22% (20%) | 84% (87%) | — (0%) | — (0%) | — (0%) | — (17%) | 52% (18%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (4%) | 46% (48%) | 52% (57%) | 10% (33%) | 16% (12%) | — (0%) | — (0%) | — (0%) | — (14%) | 48% (16%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (0%) | 52% (48%) | 9% (10%) | 8% (9%) | 91% (89%) | — (0%) | — (0%) | — (0%) | — (1%) | 52% (18%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (2%) | 34% (47%) | 87% (89%) | 92% (85%) | 9% (10%) | — (0%) | — (0%) | — (0%) | — (1%) | 48% (16%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 29% (50%) | 13% (12%) | 29% (28%) | 18% (24%) | — (0%) | — (0%) | — (0%) | — (1%) | 26% (19%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (2%) | 71% (50%) | 87% (89%) | 18% (14%) | 45% (44%) | — (0%) | — (0%) | — (0%) | — (0%) | 74% (15%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 3% (6%) | 75% (75%) | 43% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (2%) | 0% (0%) | 41% (64%) | 25% (19%) | 57% (47%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 49% (55%) | 83% (84%) | 12% (12%) | 40% (40%) | — (1%) | — (0%) | — (0%) | — (50%) | 43% (18%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (36%) | 51% (46%) | 17% (17%) | 88% (82%) | 60% (59%) | — (0%) | — (0%) | — (0%) | — (42%) | 57% (20%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (2%) | 67% (69%) | 38% (42%) | 10% (14%) | 52% (53%) | — (0%) | — (0%) | — (0%) | — (3%) | 70% (26%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (2%) | 33% (32%) | 62% (58%) | 90% (80%) | 48% (46%) | — (0%) | — (0%) | — (0%) | — (1%) | 30% (8%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (15%) | 87% (81%) | 10% (10%) | 47% (44%) | 41% (41%) | — (0%) | — (0%) | — (0%) | — (36%) | 91% (31%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 13% (20%) | 90% (90%) | 53% (50%) | 59% (58%) | — (0%) | — (0%) | — (0%) | — (3%) | 9% (3%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 48% (52%) | 59% (53%) | 0% (0%) | 37% (38%) | — (0%) | — (0%) | — (0%) | — (1%) | 57% (21%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (3%) | 48% (46%) | 0% (0%) | 63% (51%) | 63% (61%) | — (0%) | — (0%) | — (0%) | — (1%) | 43% (13%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (2%) | 0% (0%) | 15% (19%) | 82% (78%) | 50% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (0%) | 46% (59%) | 10% (10%) | 42% (40%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 10% (26%) | 41% (31%) | 13% (14%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 6% (28%) | 22% (12%) | 34% (38%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 73% | 1.04 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 85% | 1.02 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 98% | 1.05 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 84% | 1.02 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.02 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 62% | 0.96 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 27% | 0.51 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 59% | 0.90 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 83% | 88% | 1.06 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 77% | 92% | 1.20 |
| Premium (`ds_premium`) | saas (0.60) | 57% | 69% | 1.20 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 45% | 1.00 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.97 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 87% | 1.07 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 67% | 67% | 1.00 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 94% | 100% | 1.07 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 84% | 0.96 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 52% | 0.92 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 89% | 91% | 1.03 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 89% | 87% | 0.99 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 29% | 0.59 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 87% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 75% | 75% | 0.99 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 64% | 41% | 0.65 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 83% | 0.99 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 82% | 88% | 1.08 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 67% | 0.98 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 80% | 90% | 1.13 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 87% | 1.08 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 90% | 1.00 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 52% | 48% | 0.91 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 51% | 63% | 1.24 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 78% | 82% | 1.06 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 59% | 46% | 0.78 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 31% | 41% | 1.33 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 38% | 34% | 0.89 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/82 | 0/111 | 0/51 | 0/92 | — | — | — | — | 0/23 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/82 | 0/111 | 0/51 | 0/92 | — | — | — | — | 0/23 |
| Research everything | purchasedCount > 121 | naive | — | — | 77/82 **WARN** | 62/111 **WARN** | 51/51 **WARN** | 92/92 **WARN** | — | — | — | — | 23/23 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/82 | 0/111 | 0/51 | 0/92 | — | — | — | — | 0/23 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/82 | 0/111 | 0/51 | 0/92 | — | — | — | — | 2/23 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/82 | 0/111 | 0/51 | 0/92 | — | — | — | — | 0/23 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 23 | 11.5% | hardware (41.0%; 29.5 pp above) | OK |

- WARN hardware: 94% of wins flagged "Research everything"
- WARN platform: 56% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 37 | 41.1% |
| hardware | archetype | hardware_premium | 110 | 45 | 40.9% |
| hardware | path | dominance | 31 | 31 | 100.0% |
| hardware | path | marketCap | 169 | 51 | 30.2% |
| hardware | pivoted | no | 31 | 31 | 100.0% |
| hardware | pivoted | yes | 169 | 51 | 30.2% |
| platform | archetype | platform_ads | 200 | 111 | 55.5% |
| platform | path | legacy | 43 | 43 | 100.0% |
| platform | path | marketCap | 157 | 68 | 43.3% |
| platform | pivoted | no | 43 | 43 | 100.0% |
| platform | pivoted | yes | 157 | 68 | 43.3% |
| saas | archetype | enterprise_saas | 200 | 51 | 25.5% |
| saas | path | legacy | 187 | 51 | 27.3% |
| saas | path | marketCap | 13 | 0 | 0.0% |
| saas | pivoted | no | 13 | 0 | 0.0% |
| saas | pivoted | yes | 187 | 51 | 27.3% |
| moonshot | archetype | ai_agi | 89 | 48 | 53.9% |
| moonshot | archetype | ai_scale_fusion | 62 | 31 | 50.0% |
| moonshot | archetype | quantum_hardware | 49 | 13 | 26.5% |
| moonshot | path | marketCap | 194 | 88 | 45.4% |
| moonshot | path | moonshot | 6 | 4 | 66.7% |
| moonshot | pivoted | no | 6 | 4 | 66.7% |
| moonshot | pivoted | yes | 194 | 88 | 45.4% |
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
| probe-poach | archetype | hardware_mass | 101 | 9 | 8.9% |
| probe-poach | archetype | hardware_premium | 99 | 14 | 14.1% |
| probe-poach | path | dominance | 147 | 15 | 10.2% |
| probe-poach | path | marketCap | 53 | 8 | 15.1% |
| probe-poach | pivoted | no | 147 | 15 | 10.2% |
| probe-poach | pivoted | yes | 53 | 8 | 15.1% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.47 | 0.00 | 0.47 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 45% (0.21/yr), recession_hits 23% (0.11/yr), bank_manager_visit 8% (0.04/yr), burnout_wave 8% (0.04/yr), landlord_power_bill 8% (0.04/yr) |
| naive | 3.36 | 0.88 | 2.48 | 2.24 | 13% / 20% | 0.07 | 0.19 | star_poached 8% (0.19/yr), viral_hit 6% (0.15/yr), hiring_fair 6% (0.15/yr), offsite_request 6% (0.14/yr), platform_policy_change 5% (0.13/yr) |
| hardware | 6.03 | 3.01 | 3.02 | 3.02 | 11% / 16% | 0.09 | 0.32 | star_poached 11% (0.32/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.15/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.18 | 2.81 | 3.36 | 3.35 | 9% / 15% | 0.03 | 0.30 | star_poached 9% (0.30/yr), outage_minor 6% (0.19/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.13/yr) |
| saas | 6.04 | 2.82 | 3.21 | 3.21 | 9% / 20% | 0.03 | 0.29 | star_poached 9% (0.29/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.95 | 2.62 | 3.33 | 3.32 | 9% / 17% | 0.01 | 0.28 | star_poached 8% (0.28/yr), outage_minor 7% (0.22/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), outage_major 4% (0.14/yr) |
| probe-garage | 1.48 | 0.00 | 1.48 | 1.49 | 15% / 25% | 0.11 | 0.00 | critical_bug 14% (0.20/yr), viral_hit 12% (0.18/yr), bad_review 8% (0.13/yr), distribution_deal 8% (0.12/yr), patent_suit 8% (0.11/yr) |
| probe-notree | 1.59 | 0.00 | 1.59 | 1.63 | 16% / 24% | 0.00 | 0.01 | critical_bug 10% (0.15/yr), viral_hit 10% (0.15/yr), era2_dawn 8% (0.12/yr), supplier_shortage 7% (0.12/yr), trade_show 7% (0.10/yr) |
| probe-spam | 1.32 | 0.00 | 1.32 | 1.29 | — | 0.00 | 0.00 | critical_bug 14% (0.19/yr), viral_hit 10% (0.13/yr), supplier_shortage 9% (0.12/yr), distribution_deal 8% (0.11/yr), bad_review 8% (0.10/yr) |
| probe-money | 3.22 | 0.73 | 2.49 | 2.46 | 10% / 21% | 0.09 | 0.21 | star_poached 9% (0.21/yr), viral_hit 7% (0.17/yr), critical_bug 6% (0.14/yr), hiring_fair 6% (0.14/yr), offsite_request 5% (0.11/yr) |
| probe-poach | 6.01 | 2.91 | 3.10 | 2.68 | 13% / 25% | 0.10 | 0.40 | star_poached 13% (0.40/yr), viral_hit 5% (0.15/yr), critical_bug 4% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| all bots | 4.86 | 2.07 | 2.80 | 2.61 | 10% / 25% | 0.06 | 0.24 | star_poached 8% (0.24/yr), critical_bug 6% (0.16/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.11/yr), bad_review 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 64% | 13 (1978) · 49% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,592 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 112 (1980) · 99% | 260 (1982) · 81% | 730 (1991) · 16% | 1313 (2003) · 4% | 1970 (2015) · 3% | 2608 (2027) · 2% | 198 | $7,461,305 | $40,761,382 | -$77,074 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 125 (1980) · 100% | 260 (1982) · 100% | 919 (1995) · 100% | 1498 (2006) · 100% | 2051 (2017) · 100% | 2608 (2027) · 83% | 400 | $297,449,391,806 | $4,923,765,983,444 | $2,948,892,930,261 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 70 (1979) · 100% | 260 (1982) · 100% | 870 (1994) · 100% | 1312 (2003) · 100% | 1879 (2014) · 100% | 2608 (2027) · 84% | 400 | $730,767,935,877 | $10,428,326,276,179 | $5,072,777,211,164 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 209 (1982) · 100% | 260 (1982) · 100% | 905 (1995) · 94% | 1452 (2005) · 94% | 2075 (2017) · 94% | 2608 (2027) · 94% | 400 | $1,586,340,487,107 | $31,475,635,487,537 | $19,722,842,777,070 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 191 (1981) · 100% | 260 (1982) · 100% | 907 (1995) · 99% | 1363 (2004) · 99% | 1894 (2014) · 99% | 2420 (2024) · 99% | 400 | $1,588,612,829,918 | $21,895,997,564,883 | $15,856,755,843,800 |
| probe-garage | — | 4 (1978) · 100% | 554 (1988) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,187,083,288 | $885,307,068 |
| probe-notree | 0 (1978) · 100% | 4 (1978) · 100% | 247 (1982) · 46% | 260 (1982) · 91% | 1043 (1997) · 10% | — | — | — | 5 | $242,077 | $1,619,078 | -$2,645 |
| probe-spam | 0 (1978) · 100% | 1 (1978) · 100% | — | 260 (1982) · 11% | — | — | — | — | 2 | $8,404 | $265,860 | -$666 |
| probe-money | 0 (1978) · 100% | 4 (1978) · 100% | 152 (1980) · 100% | 260 (1982) · 100% | 1036 (1997) · 86% | 1565 (2007) · 26% | 2087 (2018) · 3% | 2608 (2027) · 1% | 132 | $122,657,648 | $2,500,549,489 | -$2,787,226 |
| probe-poach | 0 (1978) · 100% | 4 (1978) · 100% | 129 (1980) · 90% | 260 (1982) · 84% | 730 (1991) · 34% | 1252 (2001) · 34% | 1773 (2011) · 34% | 2608 (2027) · 25% | 56 | $5,065,853 | $30,354,116 | -$22,469 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| random | 4689 | 0 | — |
| naive | 122665 | 0 | — |
| hardware | 6709349 | 0 | — |
| platform | 5455215 | 0 | — |
| saas | 7006652 | 0 | — |
| moonshot | 5206768 | 0 | — |
| probe-garage | 86696 | 0 | — |
| probe-notree | 26007 | 0 | — |
| probe-spam | 22344 | 0 | — |
| probe-money | 294606 | 0 | — |
| probe-poach | 1019616 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3985809 ticks in 4876.1 s on 2 worker(s) → 2216.4 ms of wall time per game, 817 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 35.6 | 26.6 | 95.5 | 1616.7 |
| naive | 907.2 | 612.9 | 2230.3 | 1788.8 |
| hardware | 13011.4 | 13110.8 | 18110.5 | 4061.5 |
| platform | 14285.9 | 14297.1 | 19290.4 | 4577.9 |
| saas | 8902.4 | 7389.3 | 16967.9 | 2724.8 |
| moonshot | 5924.1 | 6080.7 | 7552.8 | 1823.8 |
| probe-garage | 2730.7 | 2743.9 | 3228.0 | 781.3 |
| probe-notree | 248.4 | 178.4 | 826.2 | 639.5 |
| probe-spam | 132.5 | 120.3 | 249.3 | 719.0 |
| probe-money | 851.2 | 779.4 | 1450.1 | 686.5 |
| probe-poach | 1682.7 | 188.1 | 5514.1 | 1343.1 |

