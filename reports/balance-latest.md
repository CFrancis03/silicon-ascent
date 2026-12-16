# Balance report

Command: `npm run balance -- --runs 200 --difficulty hard --seed 1 --bots all`
Commit: 323e9cf · difficulty **hard** · 200 runs per bot · base seed 1
Results fingerprint: `4a5e476dc3bc9fc7` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | 100.0% (95% CI 98.1%–100.0%, n=200) | **PASS** | — |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | platform 50%, moonshot 52%, hardware 54%, saas 59% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 9.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: saas 59%; lead over #4 strategy: 9.0 pp | **PASS** | probe(s) winning ≥ 5%: probe-poach 13.0% vs parent hardware 54.0% (41.0 pp below; needs ≥ 15): ok |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3088 (n=454 wins, all bots) | **PASS** | — |

**Overall: PASS** (6/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| random | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 21 (1978) | — | — | bankruptcy 114, sold 86 |
| naive | baseline | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 384 (1985) | — | — | bankruptcy 171, fired 18, timeout 11 |
| hardware | strategy | 200 | 54.0% (47.1%–60.8%) | 108 / 92 | 3196 (2039) | 2738 (2030) | legacy 108 | timeout 91, bankruptcy 1 |
| platform | strategy | 200 | 49.5% (42.6%–56.4%) | 99 / 101 | 3495 (2044) | 2858 (2032) | legacy 99 | timeout 101 |
| saas | strategy | 200 | 58.5% (51.6%–65.1%) | 117 / 83 | 3385 (2042) | 3339 (2041) | marketCap 117 | timeout 60, bankruptcy 23 |
| moonshot | strategy | 200 | 52.0% (45.1%–58.8%) | 104 / 96 | 3301 (2041) | 3171 (2038) | moonshot 49, dominance 27, legacy 25, marketCap 3 | timeout 90, bankruptcy 6 |
| probe-garage | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 3495 (2044) | — | — | timeout 200 |
| probe-notree | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 306 (1983) | — | — | bankruptcy 200 |
| probe-spam | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 166 (1981) | — | — | bankruptcy 200 |
| probe-money | probe | 200 | 0.0% (0.0%–1.9%) | 0 / 200 | 1129 (1999) | — | — | bankruptcy 184, fired 16 |
| probe-poach | probe | 200 | 13.0% (9.0%–18.4%) | 26 / 174 | 293 (1983) | 2551 (2026) | legacy 26 | bankruptcy 148, timeout 25, fired 1 |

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
| legacy | 258 | 2853 (2032) | hardware 108, platform 99, probe-poach 26, moonshot 25 |
| marketCap | 120 | 3339 (2041) | saas 117, moonshot 3 |
| moonshot | 49 | 3186 (2039) | moonshot 49 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $46,500,000,000,000 × this difficulty's marketCapBarMult 1, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| naive | 14 | $5,435,351,340,979 | $4,391,736,061,450 | $7,220,817,710,965 | 0 (0.0%) |
| hardware | 158 | $7,704,295,862,922 | $6,333,033,788,165 | $10,123,523,731,769 | 0 (0.0%) |
| platform | 178 | $11,979,812,309,065 | $10,722,123,995,426 | $13,758,508,182,582 | 0 (0.0%) |
| saas | 177 | $43,914,736,881,547 | $41,580,769,285,029 | $44,943,043,409,837 | 117 (58.5%) |
| moonshot | 194 | $26,583,837,747,914 | $22,021,199,666,877 | $33,174,378,778,730 | 3 (1.5%) |
| probe-money | 4 | $108,768,820,342 | $69,826,499,269 | $237,760,555,141 | 0 (0.0%) |
| probe-poach | 36 | $6,527,534,232,370 | $5,712,026,222,686 | $8,100,799,446,266 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.516 (n 21; 0.446–1.089) | 0.000 | 0 (0%) | 0.256 (n 14; 0.246–0.274) | 2.140 | 7 (4%) | 0.143 (n 14; 0.123–0.153) | 2.422 | 0 (0%) |
| hardware | 0.246 (n 199; 0.205–0.291) | 0.320 | 0 (0%) | 0.546 (n 199; 0.457–0.685) | 5.672 | 198 (99%) | 0.704 (n 199; 0.570–0.805) | 5.831 | 57 (28%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.541 (n 200; 0.449–0.804) | 2.084 | 48 (24%) | 0.475 (n 200; 0.419–0.659) | 1.818 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 1.136 (n 177; 0.927–1.282) | 4.217 | 155 (78%) | 1.769 (n 177; 1.522–2.073) | 11.8 | 175 (88%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.522 (n 194; 0.290–0.735) | 1.015 | 35 (18%) | 0.696 (n 194; 0.413–1.181) | 3.821 | 40 (20%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.015) | 0.000 | 0 (0%) | 0.132 (n 46; 0.053–0.206) | 0.658 | 2 (1%) | 0.061 (n 10; 0.039–0.074) | 0.071 | 0 (0%) |
| probe-poach | 0.441 (n 52; 0.319–0.560) | 0.000 | 0 (0%) | 0.307 (n 52; 0.262–0.389) | 5.648 | 52 (26%) | 0.298 (n 52; 0.264–0.323) | 2.471 | 0 (0%) |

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
| probe-money | 0.000 (n 117; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 46; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 52; 0.000–0.000) | 0.000 | 10 (5%) | 0.000 (n 52; 0.000–1.000) | 3.000 | 52 (26%) | 0.000 (n 52; 0.000–0.000) | 2.000 | 37 (19%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 0.000 (n 21; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 14; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 14; 0.000–0.000) | 0.000 | 1 (1%) |
| hardware | 0.000 (n 199; 0.000–0.000) | 0.000 | 9 (5%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 1.095 (n 199; 0.000–1.289) | 1.233 | 140 (70%) |
| **platform** (calibrates) | 0.685 (n 200; 0.504–0.828) | 0.760 | 188 (94%) | 0.111 (n 200; 0.067–0.202) | 0.597 | 20 (10%) | 0.173 (n 200; 0.096–0.313) | 0.229 | 69 (35%) |
| saas | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 177; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 195; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 194; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-garage | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-notree | 0.000 (n 40; 0.000–0.000) | 0.000 | 0 (0%) | — | 0.000 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.000 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 0.000 (n 117; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 46; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 10; 0.000–0.000) | 0.000 | 0 (0%) |
| probe-poach | 0.000 (n 52; 0.000–0.191) | 0.000 | 4 (2%) | 0.000 (n 52; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 52; 0.000–0.769) | 0.000 | 23 (12%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| random | — | — | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| naive | 7.296 (n 21; 7.028–7.632) | 11.3 | 126 (63%) | 4.991 (n 14; 4.854–5.064) | 7.781 | 21 (11%) | 4.488 (n 14; 4.426–4.649) | 7.502 | 14 (7%) |
| hardware | 8.113 (n 199; 7.378–8.789) | 8.066 | 200 (100%) | 6.127 (n 199; 5.742–6.515) | 7.641 | 199 (100%) | 4.922 (n 199; 4.378–5.952) | 6.693 | 75 (38%) |
| platform | 7.243 (n 200; 6.520–7.867) | 7.627 | 199 (100%) | 4.969 (n 200; 4.587–5.386) | 7.963 | 200 (100%) | 5.321 (n 200; 4.891–5.879) | 7.686 | 188 (94%) |
| saas | 5.941 (n 177; 5.109–6.500) | 5.981 | 158 (79%) | 4.547 (n 177; 4.259–4.782) | 7.093 | 172 (86%) | 5.047 (n 177; 4.660–5.425) | 7.883 | 163 (82%) |
| **moonshot** (calibrates) | 4.805 (n 195; 3.747–5.659) | 6.063 | 170 (85%) | 7.791 (n 194; 7.351–8.225) | 8.164 | 194 (97%) | 7.364 (n 194; 7.092–7.693) | 11.1 | 194 (97%) |
| probe-garage | 0.105 (n 200; 0.104–0.208) | 0.343 | 0 (0%) | 0.093 (n 200; 0.082–0.093) | 0.171 | 0 (0%) | 0.050 (n 200; 0.045–0.050) | 0.097 | 0 (0%) |
| probe-notree | 0.275 (n 40; 0.239–0.405) | 0.351 | 0 (0%) | — | 0.148 | 0 (0%) | — | — | 0 (0%) |
| probe-spam | — | 0.035 | 0 (0%) | — | — | 0 (0%) | — | — | 0 (0%) |
| probe-money | 5.005 (n 117; 4.291–5.810) | 5.343 | 140 (70%) | 5.047 (n 46; 4.712–5.236) | 5.646 | 55 (28%) | 4.321 (n 10; 3.561–4.897) | 4.980 | 0 (0%) |
| probe-poach | 22.7 (n 52; 21.5–23.8) | 19.2 | 124 (62%) | 12.1 (n 52; 11.5–12.5) | 20.0 | 52 (26%) | 7.763 (n 52; 7.271–10.2) | 13.7 | 52 (26%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.136 | 1.769 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.685 | 0.111 | 0.173 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 4.805 | 7.791 | 7.364 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 74.0% (integrated 68.0%; minThirdParty × legacyThirdPartyMult 1).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 108 | 6 | 93 (86%) | 3 | 86 (80%) | 31% | 86 (80%) |
| moonshot | 25 | 2 | 18 (72%) | 2 | 17 (68%) | 58% | 18 (72%) |
| platform | 99 | 6 | 99 (100%) | 2 | 55 (56%) | 69% | 81 (82%) |
| probe-poach | 26 | 7.5 | 26 (100%) | 4 | 21 (81%) | 27% | 24 (92%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 59 | 62.1% | legacy 59 | 2730 (2030) |
| hardware | Platform Ecosystem × Open Platform | 51 | 36 | 70.6% | legacy 36 | 2671 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 23 | 52.3% | legacy 23 | 2732 (2030) |
| hardware | Vertical Integration | 105 | 49 | 46.7% | legacy 49 | 2764 (2030) |
| hardware | Vertical Integration × Open Platform | 49 | 24 | 49.0% | legacy 24 | 2868 (2032) |
| hardware | Vertical Integration × Walled Garden | 55 | 25 | 45.5% | legacy 25 | 2650 (2028) |
| hardware | Vertical Integration × none | 1 | 0 | 0.0% | — | — |
| platform | Platform Ecosystem | 200 | 99 | 49.5% | legacy 99 | 2858 (2032) |
| platform | Platform Ecosystem × Open Platform | 177 | 87 | 49.2% | legacy 87 | 2856 (2032) |
| platform | Platform Ecosystem × Walled Garden | 23 | 12 | 52.2% | legacy 12 | 2914 (2033) |
| saas | Platform Ecosystem | 135 | 90 | 66.7% | marketCap 90 | 3339 (2041) |
| saas | Platform Ecosystem × Open Platform | 16 | 11 | 68.8% | marketCap 11 | 3287 (2040) |
| saas | Platform Ecosystem × Walled Garden | 50 | 29 | 58.0% | marketCap 29 | 3313 (2041) |
| saas | Platform Ecosystem × none | 69 | 50 | 72.5% | marketCap 50 | 3351 (2042) |
| saas | Vertical Integration | 42 | 27 | 64.3% | marketCap 27 | 3339 (2041) |
| saas | Vertical Integration × Open Platform | 9 | 6 | 66.7% | marketCap 6 | 3277 (2040) |
| saas | Vertical Integration × Walled Garden | 13 | 7 | 53.8% | marketCap 7 | 3326 (2041) |
| saas | Vertical Integration × none | 20 | 14 | 70.0% | marketCap 14 | 3416 (2043) |
| saas | none | 23 | 0 | 0.0% | — | — |
| saas | none × none | 23 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 110 | 56 | 50.9% | moonshot 23, dominance 19, legacy 12, marketCap 2 | 3182 (2038) |
| moonshot | Platform Ecosystem × Open Platform | 47 | 24 | 51.1% | dominance 9, moonshot 9, legacy 5, marketCap 1 | 3169 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 15 | 50.0% | moonshot 6, legacy 5, dominance 3, marketCap 1 | 3212 (2039) |
| moonshot | Platform Ecosystem × none | 33 | 17 | 51.5% | moonshot 8, dominance 7, legacy 2 | 3167 (2038) |
| moonshot | Vertical Integration | 85 | 48 | 56.5% | moonshot 26, legacy 13, dominance 8, marketCap 1 | 3163 (2038) |
| moonshot | Vertical Integration × Open Platform | 42 | 24 | 57.1% | moonshot 11, legacy 8, dominance 5 | 3121 (2037) |
| moonshot | Vertical Integration × Walled Garden | 17 | 7 | 41.2% | moonshot 5, dominance 2 | 3191 (2039) |
| moonshot | Vertical Integration × none | 26 | 17 | 65.4% | moonshot 10, legacy 5, dominance 1, marketCap 1 | 3160 (2038) |
| moonshot | none | 5 | 0 | 0.0% | — | — |
| moonshot | none × none | 5 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | fired | sold | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| random | 114 (57%) | — | 86 (43%) | — | 114 (57.0%, 29 (1978)) | 0 (0%) |
| naive | 171 (86%) | 18 (9%) | — | 11 (6%) | 171 (85.5%, 361 (1984)) | 0 (0%) |
| hardware | 1 (1%) | — | — | 91 (99%) | 1 (0.5%, 407 (1985)) | 0 (0%) |
| platform | — | — | — | 101 (100%) | — | — |
| saas | 23 (28%) | — | — | 60 (72%) | 23 (11.5%, 453 (1986)) | 0 (0%) |
| moonshot | 6 (6%) | — | — | 90 (94%) | 6 (3.0%, 505 (1987)) | 0 (0%) |
| probe-garage | — | — | — | 200 (100%) | — | — |
| probe-notree | 200 (100%) | — | — | — | 160 (80.0%, 291 (1983)) | 0 (0%) |
| probe-spam | 200 (100%) | — | — | — | 200 (100.0%, 166 (1981)) | 0 (0%) |
| probe-money | 184 (92%) | 16 (8%) | — | — | 84 (42.0%, 498 (1987)) | 0 (0%) |
| probe-poach | 148 (85%) | 1 (1%) | — | 25 (14%) | 148 (74.0%, 276 (1983)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | — (0%) | — (100%) | 0% (0%) | 71% (71%) | 19% (17%) | 37% (33%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | — (0%) | — (0%) | 100% (100%) | 29% (30%) | 81% (83%) | 63% (67%) | — (100%) | — (0%) | — (0%) | — (100%) | 100% (81%) |
| Velocity | Move Fast (`ds_move_fast`) | — (0%) | — (0%) | 54% (55%) | 91% (83%) | 5% (7%) | 32% (42%) | — (52%) | — (0%) | — (1%) | — (44%) | 58% (44%) |
| Velocity | Five Nines (`ds_five_nines`) | — (0%) | — (72%) | 46% (45%) | 9% (17%) | 95% (94%) | 68% (57%) | — (49%) | — (0%) | — (2%) | — (56%) | 42% (40%) |
| Talent | Hire Stars (`nw_hire_stars`) | — (0%) | — (0%) | 11% (10%) | 15% (14%) | 59% (53%) | 79% (82%) | — (5%) | — (0%) | — (0%) | — (9%) | 0% (4%) |
| Talent | Grow Talent (`nw_grow_talent`) | — (0%) | — (72%) | 66% (70%) | 18% (21%) | 39% (36%) | 21% (18%) | — (71%) | — (0%) | — (0%) | — (74%) | 85% (59%) |
| Talent | Mercenaries (`nw_mercenaries`) | — (0%) | — (0%) | 23% (21%) | 67% (65%) | 2% (12%) | 0% (0%) | — (22%) | — (0%) | — (0%) | — (17%) | 15% (19%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | — (0%) | — (12%) | 45% (53%) | 0% (0%) | 23% (21%) | 46% (43%) | — (28%) | — (0%) | — (0%) | — (49%) | 62% (27%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | — (0%) | — (6%) | 55% (48%) | 100% (100%) | 77% (68%) | 54% (55%) | — (25%) | — (0%) | — (0%) | — (36%) | 38% (23%) |
| Culture | Hustle (`nw_hustle`) | — (0%) | — (61%) | 49% (42%) | 69% (66%) | 8% (10%) | 33% (38%) | — (1%) | — (0%) | — (0%) | — (28%) | 46% (21%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | — (0%) | — (0%) | 51% (57%) | 31% (34%) | 92% (79%) | 67% (61%) | — (0%) | — (0%) | — (0%) | — (42%) | 54% (28%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | — (0%) | — (0%) | 73% (75%) | 100% (100%) | 11% (19%) | 38% (38%) | — (23%) | — (0%) | — (0%) | — (55%) | 73% (37%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | — (0%) | — (61%) | 27% (25%) | 0% (0%) | 89% (72%) | 63% (62%) | — (8%) | — (0%) | — (0%) | — (22%) | 27% (15%) |
| Pricing | Premium (`ds_premium`) | — (0%) | — (0%) | 53% (55%) | 0% (0%) | 60% (53%) | 44% (45%) | — (0%) | — (0%) | — (0%) | — (45%) | 38% (26%) |
| Pricing | Mass Market (`ds_mass_market`) | — (0%) | — (0%) | 47% (45%) | 16% (17%) | 15% (14%) | 0% (0%) | — (1%) | — (0%) | — (0%) | — (41%) | 62% (21%) |
| Pricing | Freemium-First (`ds_freemium_first`) | — (0%) | — (62%) | 0% (0%) | 84% (83%) | 25% (23%) | 56% (52%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | — (0%) | — (0%) | 0% (0%) | 12% (13%) | 13% (9%) | 87% (80%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | — (0%) | — (61%) | 100% (100%) | 88% (88%) | 87% (81%) | 13% (19%) | — (0%) | — (0%) | — (0%) | — (51%) | 100% (61%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | — (0%) | — (0%) | 44% (51%) | 0% (0%) | 69% (63%) | 21% (27%) | — (0%) | — (0%) | — (0%) | — (31%) | 65% (33%) |
| Capital | Blitzscale (`ai_blitzscale`) | — (0%) | — (63%) | 56% (50%) | 100% (100%) | 31% (28%) | 79% (72%) | — (0%) | — (0%) | — (0%) | — (30%) | 35% (25%) |
| Data | Data Maximalism (`ai_data_maximalism`) | — (0%) | — (7%) | 0% (0%) | 100% (100%) | 0% (0%) | 62% (59%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Data | Privacy First (`ai_privacy_first`) | — (0%) | — (0%) | 68% (70%) | 0% (0%) | 100% (89%) | 38% (38%) | — (0%) | — (0%) | — (0%) | — (4%) | 58% (16%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | — (0%) | — (3%) | 55% (52%) | 0% (0%) | 21% (19%) | 86% (85%) | — (0%) | — (0%) | — (0%) | — (12%) | 62% (14%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | — (0%) | — (4%) | 45% (48%) | 57% (57%) | 24% (31%) | 14% (13%) | — (0%) | — (0%) | — (0%) | — (12%) | 38% (13%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | — (0%) | — (6%) | 51% (47%) | 9% (10%) | 9% (9%) | 91% (87%) | — (0%) | — (0%) | — (0%) | — (1%) | 62% (18%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | — (0%) | — (1%) | 42% (48%) | 89% (90%) | 91% (80%) | 9% (10%) | — (0%) | — (0%) | — (0%) | — (1%) | 38% (8%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | — (0%) | — (0%) | 44% (50%) | 12% (12%) | 31% (32%) | 21% (24%) | — (0%) | — (0%) | — (0%) | — (3%) | 19% (11%) |
| Platform Governance | Open Platform (`sw_open_platform`) | — (0%) | — (7%) | 56% (50%) | 88% (89%) | 15% (13%) | 46% (45%) | — (0%) | — (0%) | — (0%) | — (2%) | 81% (16%) |
| AI Posture | Safety-First (`ai_safety_first`) | — (0%) | — (0%) | 0% (0%) | 6% (9%) | 79% (70%) | 46% (51%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | — (0%) | — (6%) | 0% (0%) | 69% (79%) | 21% (18%) | 54% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | — (0%) | — (0%) | 56% (54%) | 85% (84%) | 13% (11%) | 36% (39%) | — (0%) | — (0%) | — (0%) | — (38%) | 42% (15%) |
| Customer Service | Customer Success (`ds_customer_success`) | — (0%) | — (21%) | 44% (46%) | 15% (17%) | 87% (78%) | 64% (59%) | — (0%) | — (0%) | — (0%) | — (33%) | 58% (12%) |
| Architecture | Monolith (`sw_monolith`) | — (0%) | — (0%) | 66% (68%) | 46% (42%) | 11% (14%) | 45% (52%) | — (0%) | — (0%) | — (0%) | — (4%) | 69% (17%) |
| Architecture | Modular Services (`sw_modular_services`) | — (0%) | — (7%) | 34% (32%) | 54% (58%) | 89% (75%) | 55% (45%) | — (0%) | — (0%) | — (0%) | — (2%) | 31% (9%) |
| Design Ethos | Craft (`ds_craft`) | — (0%) | — (11%) | 79% (80%) | 6% (10%) | 45% (39%) | 42% (41%) | — (0%) | — (0%) | — (0%) | — (38%) | 81% (23%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | — (0%) | — (0%) | 21% (20%) | 94% (90%) | 55% (50%) | 58% (56%) | — (0%) | — (0%) | — (0%) | — (7%) | 19% (4%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | — (0%) | — (0%) | 48% (53%) | 53% (53%) | 0% (0%) | 39% (38%) | — (0%) | — (0%) | — (0%) | — (2%) | 62% (16%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | — (0%) | — (7%) | 52% (47%) | 0% (0%) | 62% (52%) | 61% (60%) | — (0%) | — (0%) | — (0%) | — (3%) | 38% (11%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | — (0%) | — (7%) | 0% (2%) | 14% (18%) | 81% (75%) | 52% (50%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (2%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | — (0%) | — (0%) | 0% (1%) | 62% (70%) | 15% (12%) | 45% (46%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (1%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | — (0%) | — (0%) | 0% (0%) | 10% (32%) | 68% (60%) | 18% (19%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | — (0%) | — (0%) | 0% (0%) | 16% (32%) | 26% (22%) | 52% (54%) | — (0%) | — (0%) | — (0%) | — (0%) | 0% (0%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 71% | 1.00 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 91% | 1.10 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 95% | 1.01 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 66% | 0.95 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 67% | 1.03 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 45% | 0.86 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 69% | 1.04 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 79% | 92% | 1.18 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 72% | 89% | 1.23 |
| Premium (`ds_premium`) | saas (0.60) | 53% | 60% | 1.13 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 47% | 1.05 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 84% | 1.01 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 80% | 87% | 1.09 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.01 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 63% | 69% | 1.10 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 89% | 100% | 1.13 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 85% | 86% | 1.01 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 57% | 0.99 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 87% | 91% | 1.05 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 89% | 0.99 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 44% | 0.90 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 88% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 70% | 79% | 1.12 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 79% | 69% | 0.87 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.02 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 78% | 87% | 1.12 |
| Monolith (`sw_monolith`) | hardware (0.70) | 68% | 66% | 0.97 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 75% | 89% | 1.19 |
| Craft (`ds_craft`) | hardware (0.80) | 80% | 79% | 0.98 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 94% | 1.04 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 48% | 0.91 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 52% | 62% | 1.20 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 75% | 81% | 1.08 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 70% | 62% | 0.89 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 60% | 68% | 1.13 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 54% | 52% | 0.97 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | random | naive | hardware | platform | saas | moonshot | probe-garage | probe-notree | probe-spam | probe-money | probe-poach |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | — | — | 0/108 | 0/99 | 0/117 | 0/104 | — | — | — | — | 0/26 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | — | — | 0/108 | 0/99 | 0/117 | 0/104 | — | — | — | — | 0/26 |
| Research everything | purchasedCount > 121 | naive | — | — | 108/108 **WARN** | 88/99 **WARN** | 117/117 **WARN** | 104/104 **WARN** | — | — | — | — | 26/26 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | — | — | 0/108 | 0/99 | 0/117 | 0/104 | — | — | — | — | 0/26 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | — | — | 0/108 | 0/99 | 0/117 | 0/104 | — | — | — | — | 0/26 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | — | — | 0/108 | 0/99 | 0/117 | 0/104 | — | — | — | — | 0/26 |

| Probe | Finished runs | Wins | Win rate | Parent bot (win rate) | Status |
| --- | ---: | ---: | ---: | --- | --- |
| probe-garage | 200 | 0 | 0.0% | — | OK |
| probe-notree | 200 | 0 | 0.0% | — | OK |
| probe-spam | 200 | 0 | 0.0% | — | OK |
| probe-money | 200 | 0 | 0.0% | — | OK |
| probe-poach | 200 | 26 | 13.0% | hardware (54.0%; 41.0 pp above) | OK |

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 89% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"
- WARN probe-poach: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 69.5% | 54.0% | OK | — |
| moonshot | 69.0% | 52.0% | OK | — |
| platform | 57.5% | 49.5% | **WARN** | Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |
| saas | 67.0% | 58.5% | **WARN** | Normal not ≥ Hard + 10 pp: inspect the bot before tuning BALANCE |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 51 | 56.7% |
| hardware | archetype | hardware_premium | 110 | 57 | 51.8% |
| hardware | path | dominance | 40 | 39 | 97.5% |
| hardware | path | marketCap | 160 | 69 | 43.1% |
| hardware | pivoted | no | 40 | 39 | 97.5% |
| hardware | pivoted | yes | 160 | 69 | 43.1% |
| platform | archetype | platform_ads | 200 | 99 | 49.5% |
| platform | path | legacy | 27 | 27 | 100.0% |
| platform | path | marketCap | 173 | 72 | 41.6% |
| platform | pivoted | no | 27 | 27 | 100.0% |
| platform | pivoted | yes | 173 | 72 | 41.6% |
| saas | archetype | enterprise_saas | 200 | 117 | 58.5% |
| saas | path | legacy | 177 | 117 | 66.1% |
| saas | path | marketCap | 23 | 0 | 0.0% |
| saas | pivoted | no | 23 | 0 | 0.0% |
| saas | pivoted | yes | 177 | 117 | 66.1% |
| moonshot | archetype | ai_agi | 89 | 51 | 57.3% |
| moonshot | archetype | ai_scale_fusion | 62 | 23 | 37.1% |
| moonshot | archetype | quantum_hardware | 49 | 30 | 61.2% |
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
| probe-poach | archetype | hardware_mass | 101 | 16 | 15.8% |
| probe-poach | archetype | hardware_premium | 99 | 10 | 10.1% |
| probe-poach | path | dominance | 162 | 14 | 8.6% |
| probe-poach | path | marketCap | 38 | 12 | 31.6% |
| probe-poach | pivoted | no | 162 | 14 | 8.6% |
| probe-poach | pivoted | yes | 38 | 12 | 31.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| random | 0.44 | 0.00 | 0.44 | 0.00 | — | 0.00 | 0.00 | angel_cold_call 42% (0.18/yr), recession_hits 29% (0.13/yr), burnout_wave 11% (0.05/yr), bank_manager_visit 5% (0.02/yr), rival_acquisition_offer 5% (0.02/yr) |
| naive | 4.22 | 1.44 | 2.78 | 2.36 | 12% / 21% | 0.08 | 0.21 | star_poached 7% (0.21/yr), viral_hit 5% (0.14/yr), hiring_fair 5% (0.13/yr), offsite_request 5% (0.13/yr), supplier_shortage 5% (0.13/yr) |
| hardware | 5.86 | 2.99 | 2.87 | 2.88 | 9% / 16% | 0.08 | 0.26 | star_poached 9% (0.26/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.07 | 2.82 | 3.25 | 3.24 | 8% / 13% | 0.04 | 0.24 | star_poached 8% (0.24/yr), outage_minor 5% (0.18/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 5.82 | 2.78 | 3.04 | 3.05 | 8% / 20% | 0.02 | 0.23 | star_poached 8% (0.23/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.80 | 2.59 | 3.21 | 3.20 | 8% / 22% | 0.01 | 0.23 | star_poached 7% (0.23/yr), outage_minor 7% (0.21/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), outage_major 4% (0.13/yr) |
| probe-garage | 1.47 | 0.00 | 1.47 | 1.46 | 14% / 24% | 0.12 | 0.00 | critical_bug 13% (0.20/yr), viral_hit 12% (0.18/yr), patent_suit 8% (0.12/yr), distribution_deal 8% (0.12/yr), bad_review 8% (0.11/yr) |
| probe-notree | 1.67 | 0.00 | 1.67 | 1.69 | 14% / 22% | 0.00 | 0.01 | critical_bug 10% (0.16/yr), viral_hit 9% (0.15/yr), supplier_shortage 7% (0.13/yr), distribution_deal 7% (0.11/yr), bad_review 6% (0.11/yr) |
| probe-spam | 1.48 | 0.00 | 1.48 | 1.42 | — | 0.00 | 0.01 | critical_bug 14% (0.21/yr), supplier_shortage 10% (0.14/yr), viral_hit 10% (0.14/yr), distribution_deal 9% (0.13/yr), bad_review 8% (0.12/yr) |
| probe-money | 3.37 | 0.91 | 2.46 | 2.44 | 11% / 21% | 0.09 | 0.20 | star_poached 8% (0.20/yr), viral_hit 7% (0.17/yr), critical_bug 6% (0.15/yr), hiring_fair 6% (0.14/yr), distribution_deal 4% (0.11/yr) |
| probe-poach | 5.57 | 2.72 | 2.85 | 2.50 | 13% / 19% | 0.09 | 0.37 | star_poached 13% (0.37/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 5% (0.13/yr), supplier_shortage 4% (0.13/yr) |
| all bots | 4.74 | 2.05 | 2.69 | 2.57 | 10% / 24% | 0.06 | 0.19 | star_poached 7% (0.19/yr), critical_bug 6% (0.15/yr), viral_hit 6% (0.15/yr), hiring_fair 4% (0.10/yr), distribution_deal 4% (0.10/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| random | 7 (1978) · 66% | 15 (1978) · 53% | — | — | — | — | — | — | 2 | $0 | $152,463 | -$1,616 |
| naive | 0 (1978) · 100% | 5 (1978) · 100% | 121 (1980) · 95% | 260 (1982) · 63% | 730 (1991) · 11% | 1267 (2002) · 7% | 2023 (2016) · 7% | 2608 (2027) · 7% | 173 | $6,572,095 | $33,395,374 | -$73,343 |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 135 (1980) · 100% | 260 (1982) · 100% | 911 (1995) · 100% | 1530 (2007) · 100% | 2063 (2017) · 100% | 2608 (2027) · 80% | 400 | $508,332,712,473 | $7,788,956,237,832 | $4,852,188,747,490 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 75 (1979) · 100% | 260 (1982) · 100% | 855 (1994) · 100% | 1286 (2002) · 100% | 1869 (2013) · 100% | 2608 (2027) · 89% | 400 | $908,028,637,407 | $12,666,363,520,675 | $7,468,519,667,908 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 205 (1981) · 100% | 260 (1982) · 100% | 895 (1995) · 89% | 1465 (2006) · 89% | 2087 (2018) · 89% | 2608 (2027) · 89% | 400 | $2,454,878,600,866 | $46,365,671,928,532 | $26,307,351,235,801 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 182 (1981) · 100% | 260 (1982) · 100% | 895 (1995) · 98% | 1385 (2004) · 97% | 2001 (2016) · 97% | 2603 (2027) · 97% | 400 | $2,249,494,124,394 | $28,305,396,272,858 | $20,265,506,397,284 |
| probe-garage | — | 4 (1978) · 100% | 753 (1992) · 100% | 260 (1982) · 100% | 1043 (1997) · 100% | 1565 (2007) · 100% | 2087 (2018) · 100% | 2608 (2027) · 100% | 1 | $65,000,000 | $1,265,994,663 | $940,660,916 |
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
| naive | 146891 | 0 | — |
| hardware | 6260424 | 0 | — |
| platform | 5755720 | 0 | — |
| saas | 6159205 | 0 | — |
| moonshot | 5012162 | 0 | — |
| probe-garage | 84058 | 0 | — |
| probe-notree | 29076 | 0 | — |
| probe-spam | 21255 | 0 | — |
| probe-money | 297985 | 0 | — |
| probe-poach | 749527 | 0 | — |

## Timing (wall clock; varies between machines and runs)

2200 games, 3864168 ticks in 921.3 s on 4 worker(s) → 418.8 ms of wall time per game, 4194 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| random | 26.2 | 19.3 | 65.0 | 1157.7 |
| naive | 615.0 | 297.6 | 3873.3 | 1083.5 |
| hardware | 4003.0 | 4218.5 | 4996.0 | 1292.9 |
| platform | 4012.1 | 4190.2 | 4908.9 | 1260.4 |
| saas | 3480.5 | 3853.6 | 4325.8 | 1141.3 |
| moonshot | 3153.0 | 3246.0 | 3868.8 | 978.1 |
| probe-garage | 1363.5 | 1369.8 | 1447.1 | 390.1 |
| probe-notree | 156.8 | 99.9 | 388.4 | 328.4 |
| probe-spam | 63.3 | 58.3 | 111.6 | 350.2 |
| probe-money | 552.1 | 551.8 | 1016.1 | 529.5 |
| probe-poach | 957.4 | 127.1 | 3998.3 | 974.6 |

