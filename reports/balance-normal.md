# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1 --bots hardware,platform,saas,moonshot`
Commit: unknown · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `3cae82ab8d1f4802` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 63%, moonshot 64%, platform 65%, saas 66% | **FAIL (marginal)** | 0 in band; tightest group: 0 bot(s) |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: saas 66%; lead over #4 strategy: 3.0 pp | **FAIL** | over 60%: hardware, platform, saas, moonshot |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2909 (n=513 wins, all bots) | **PASS** | — |

**Overall: FAIL** (2/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 200 | 62.5% (55.6%–68.9%) | 125 / 75 | 3066 (2036) | 2629 (2028) | legacy 118, dominance 7 | timeout 75 |
| platform | strategy | 200 | 65.0% (58.2%–71.3%) | 130 / 70 | 3262 (2040) | 2725 (2030) | legacy 123, dominance 7 | timeout 70 |
| saas | strategy | 200 | 65.5% (58.7%–71.7%) | 131 / 69 | 3414 (2043) | 3339 (2041) | marketCap 129, dominance 2 | timeout 68, bankruptcy 1 |
| moonshot | strategy | 200 | 63.5% (56.6%–69.9%) | 127 / 73 | 3127 (2037) | 2793 (2031) | dominance 71, moonshot 37, legacy 19 | timeout 71, bankruptcy 2 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).
- **platform** — Platform + ads: OS → browser → search + ads → app store / social → foundation model; aims for Legacy (platform_ads).
- **saas** — Enterprise SaaS: Dev tools → business DB / office → network gear → SaaS + cloud → enterprise AI; aims for Market Cap.
- **moonshot** — AI moonshot: Dev tools → search (data) → cloud → foundation model → a victory moonshot (ai_agi | ai_scale_fusion | quantum_hardware).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 87 | 2809 (2031) | moonshot 71, hardware 7, platform 7, saas 2 |
| legacy | 260 | 2691 (2029) | platform 123, hardware 118, moonshot 19 |
| marketCap | 129 | 3339 (2041) | saas 129 |
| moonshot | 37 | 3170 (2038) | moonshot 37 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 1.12, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 153 | $15,402,591,814,165 | $11,162,498,726,121 | $22,721,383,614,576 | 0 (0.0%) |
| platform | 190 | $20,759,507,760,982 | $16,970,193,061,863 | $28,100,560,610,197 | 0 (0.0%) |
| saas | 199 | $64,410,483,049,373 | $61,650,994,295,066 | $64,831,069,299,622 | 129 (64.5%) |
| moonshot | 198 | $39,175,712,819,759 | $32,016,185,070,729 | $47,044,722,074,174 | 0 (0.0%) |

## Contract research and the Dominance clock (M35)

Labs: Σ contract research spend ÷ Σ revenue over every finished run's weeks in era 4+ and in eras 5–6; "using labs" = runs that spent on labs in eras 5–6, and their share. Dominance: the median over runs of each run's era-6 median x (5th-best qualifying share ÷ the bar; p25–p75) and the median longest run of weeks at x ≥ 1 (era 5+).

| Bot | Runs | Labs ÷ revenue, era 4+ | Era 5–6 | Using labs (era 5–6) · share | Era-6 median x | Longest at bar (wk) | Dominance wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 200 | 9.29% | 9.30% | 200 · 9.30% | 0.59 (n 155; 0.50–0.70) | 0 | 7 |
| platform | 200 | 9.24% | 9.25% | 200 · 9.25% | 0.62 (n 191; 0.52–0.70) | 0 | 7 |
| saas | 200 | 9.27% | 9.27% | 199 · 9.27% | 0.55 (n 199; 0.49–0.62) | 0 | 2 |
| moonshot | 200 | 9.22% | 9.23% | 198 · 9.23% | 0.72 (n 198; 0.65–0.77) | 0 | 71 |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.265 (n 200; 0.211–0.322) | 0.307 | 0 (0%) | 0.639 (n 200; 0.532–0.808) | 6.007 | 199 (100%) | 1.079 (n 200; 0.900–1.297) | 6.367 | 92 (46%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.510 (n 200; 0.442–0.698) | 2.158 | 74 (37%) | 0.838 (n 200; 0.735–1.003) | 1.776 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 1.181 (n 199; 0.947–1.363) | 3.881 | 181 (91%) | 2.353 (n 199; 1.970–2.667) | 12.2 | 197 (99%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.538 (n 198; 0.261–0.749) | 1.036 | 34 (17%) | 0.931 (n 198; 0.640–1.568) | 4.153 | 40 (20%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 9 (5%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 161 (81%) | 0.000 (n 200; 0.000–1.000) | 3.000 | 178 (89%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 2 (1%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 1.000 (n 199; 1.000–1.000) | 2.000 | 199 (100%) | 0.000 (n 199; 0.000–1.000) | 4.000 | 177 (89%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 1 (1%) | 1.000 (n 198; 0.000–1.000) | 1.000 | 109 (55%) | 0.000 (n 198; 0.000–0.000) | 1.000 | 23 (12%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 7 (4%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.117 (n 200; 0.787–1.289) | 1.199 | 177 (89%) |
| **platform** (calibrates) | 0.650 (n 200; 0.449–0.791) | 0.756 | 175 (88%) | 0.096 (n 200; 0.055–0.220) | 0.623 | 15 (8%) | 0.128 (n 200; 0.067–0.245) | 0.186 | 52 (26%) |
| saas | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 7.372 (n 200; 6.754–7.931) | 7.330 | 200 (100%) | 5.529 (n 200; 5.212–5.885) | 7.153 | 199 (100%) | 6.228 (n 200; 5.853–6.941) | 7.952 | 185 (93%) |
| platform | 6.532 (n 200; 5.967–7.308) | 6.992 | 197 (99%) | 4.765 (n 200; 4.350–5.322) | 7.350 | 200 (100%) | 6.231 (n 200; 5.915–6.687) | 8.877 | 199 (100%) |
| saas | 5.645 (n 199; 4.885–6.457) | 5.820 | 166 (83%) | 4.400 (n 199; 4.074–4.681) | 6.772 | 179 (90%) | 6.241 (n 199; 5.817–6.613) | 8.927 | 198 (99%) |
| **moonshot** (calibrates) | 3.730 (n 198; 3.141–4.683) | 5.090 | 140 (70%) | 7.058 (n 198; 6.681–7.466) | 7.517 | 198 (99%) | 8.039 (n 198; 7.659–8.400) | 12.1 | 198 (99%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.181 | 2.353 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.650 | 0.096 | 0.128 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.730 | 7.058 | 8.039 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 69.6% (integrated 63.9%; minThirdParty × legacyThirdPartyMult 0.94).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 118 | 7 | 105 (89%) | 4 | 103 (87%) | 24% | 101 (86%) |
| moonshot | 19 | 2 | 13 (68%) | 2 | 13 (68%) | 56% | 13 (68%) |
| platform | 123 | 6 | 123 (100%) | 1 | 46 (37%) | 79% | 105 (85%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 45 | 47.4% | legacy 38, dominance 7 | 2957 (2034) |
| hardware | Platform Ecosystem × Open Platform | 51 | 28 | 54.9% | legacy 23, dominance 5 | 2912 (2033) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 17 | 38.6% | legacy 15, dominance 2 | 3025 (2035) |
| hardware | Vertical Integration | 105 | 80 | 76.2% | legacy 80 | 2539 (2026) |
| hardware | Vertical Integration × Open Platform | 49 | 28 | 57.1% | legacy 28 | 2759 (2030) |
| hardware | Vertical Integration × Walled Garden | 56 | 52 | 92.9% | legacy 52 | 2408 (2024) |
| platform | Platform Ecosystem | 200 | 130 | 65.0% | legacy 123, dominance 7 | 2725 (2030) |
| platform | Platform Ecosystem × Open Platform | 177 | 114 | 64.4% | legacy 109, dominance 5 | 2739 (2030) |
| platform | Platform Ecosystem × Walled Garden | 23 | 16 | 69.6% | legacy 14, dominance 2 | 2725 (2030) |
| saas | Platform Ecosystem | 153 | 100 | 65.4% | marketCap 98, dominance 2 | 3339 (2041) |
| saas | Platform Ecosystem × Open Platform | 19 | 14 | 73.7% | marketCap 14 | 3274 (2040) |
| saas | Platform Ecosystem × Walled Garden | 59 | 37 | 62.7% | marketCap 36, dominance 1 | 3352 (2042) |
| saas | Platform Ecosystem × none | 75 | 49 | 65.3% | marketCap 48, dominance 1 | 3339 (2041) |
| saas | Vertical Integration | 46 | 31 | 67.4% | marketCap 31 | 3339 (2041) |
| saas | Vertical Integration × Open Platform | 11 | 7 | 63.6% | marketCap 7 | 3339 (2041) |
| saas | Vertical Integration × Walled Garden | 17 | 10 | 58.8% | marketCap 10 | 3326 (2041) |
| saas | Vertical Integration × none | 18 | 14 | 77.8% | marketCap 14 | 3365 (2042) |
| saas | none | 1 | 0 | 0.0% | — | — |
| saas | none × none | 1 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 112 | 63 | 56.3% | dominance 36, moonshot 25, legacy 2 | 2887 (2033) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 29 | 59.2% | dominance 16, moonshot 13 | 2872 (2033) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 16 | 53.3% | dominance 10, moonshot 4, legacy 2 | 2745 (2030) |
| moonshot | Platform Ecosystem × none | 33 | 18 | 54.5% | dominance 10, moonshot 8 | 2950 (2034) |
| moonshot | Vertical Integration | 86 | 64 | 74.4% | dominance 35, legacy 17, moonshot 12 | 2745 (2030) |
| moonshot | Vertical Integration × Open Platform | 41 | 32 | 78.0% | dominance 16, legacy 10, moonshot 6 | 2710 (2029) |
| moonshot | Vertical Integration × Walled Garden | 17 | 11 | 64.7% | dominance 8, moonshot 3 | 2851 (2032) |
| moonshot | Vertical Integration × none | 28 | 21 | 75.0% | dominance 11, legacy 7, moonshot 3 | 2763 (2030) |
| moonshot | none | 2 | 0 | 0.0% | — | — |
| moonshot | none × none | 2 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk | Top bankruptcy causes |
| --- | ---: | ---: | ---: | ---: | --- |
| hardware | — | 75 (100%) | — | — | — |
| platform | — | 70 (100%) | — | — | — |
| saas | 1 (1%) | 68 (99%) | 1 (0.5%, 524 (1988)) | 0 (0%) | revenue-drop 1 |
| moonshot | 2 (3%) | 71 (97%) | 2 (1.0%, 531 (1988)) | 0 (0%) | revenue-drop 2 |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware | platform | saas | moonshot |
| --- | --- | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) | 74% (71%) | 19% (17%) | 37% (33%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) | 26% (30%) | 81% (83%) | 63% (67%) |
| Velocity | Move Fast (`ds_move_fast`) | 54% (55%) | 84% (83%) | 3% (7%) | 37% (42%) |
| Velocity | Five Nines (`ds_five_nines`) | 46% (45%) | 16% (17%) | 97% (94%) | 63% (57%) |
| Talent | Hire Stars (`nw_hire_stars`) | 11% (10%) | 15% (14%) | 60% (53%) | 83% (82%) |
| Talent | Grow Talent (`nw_grow_talent`) | 71% (70%) | 22% (21%) | 40% (36%) | 17% (18%) |
| Talent | Mercenaries (`nw_mercenaries`) | 18% (21%) | 62% (65%) | 1% (12%) | 0% (0%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 64% (53%) | 0% (0%) | 24% (23%) | 50% (43%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 36% (48%) | 100% (100%) | 76% (77%) | 50% (56%) |
| Culture | Hustle (`nw_hustle`) | 42% (42%) | 65% (66%) | 8% (11%) | 42% (38%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 58% (58%) | 35% (34%) | 92% (89%) | 58% (61%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 78% (76%) | 100% (100%) | 16% (21%) | 37% (38%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 22% (25%) | 0% (0%) | 84% (80%) | 63% (62%) |
| Pricing | Premium (`ds_premium`) | 46% (55%) | 0% (0%) | 64% (60%) | 46% (46%) |
| Pricing | Mass Market (`ds_mass_market`) | 54% (45%) | 21% (17%) | 16% (16%) | 0% (0%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) | 79% (83%) | 20% (25%) | 54% (54%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) | 10% (13%) | 12% (10%) | 87% (81%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) | 90% (88%) | 88% (91%) | 13% (19%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 54% (51%) | 0% (0%) | 64% (69%) | 22% (27%) |
| Capital | Blitzscale (`ai_blitzscale`) | 46% (50%) | 100% (100%) | 36% (31%) | 78% (73%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) | 100% (100%) | 0% (0%) | 58% (61%) |
| Data | Privacy First (`ai_privacy_first`) | 68% (71%) | 0% (0%) | 100% (100%) | 42% (39%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 59% (52%) | 0% (0%) | 18% (21%) | 87% (87%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 41% (48%) | 58% (57%) | 34% (35%) | 13% (12%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 46% (48%) | 12% (10%) | 10% (10%) | 87% (89%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 53% (52%) | 88% (91%) | 90% (90%) | 13% (10%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 55% (50%) | 12% (12%) | 36% (38%) | 21% (24%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 45% (50%) | 88% (89%) | 16% (15%) | 48% (45%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) | 9% (11%) | 79% (79%) | 54% (53%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) | 86% (86%) | 21% (21%) | 46% (47%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 58% (55%) | 85% (84%) | 15% (12%) | 40% (40%) |
| Customer Service | Customer Success (`ds_customer_success`) | 42% (46%) | 15% (17%) | 85% (88%) | 60% (60%) |
| Architecture | Monolith (`sw_monolith`) | 70% (69%) | 44% (42%) | 16% (16%) | 54% (53%) |
| Architecture | Modular Services (`sw_modular_services`) | 30% (32%) | 56% (58%) | 84% (84%) | 46% (46%) |
| Design Ethos | Craft (`ds_craft`) | 80% (81%) | 12% (10%) | 47% (47%) | 43% (42%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 20% (20%) | 88% (90%) | 53% (53%) | 57% (57%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 53% (53%) | 51% (53%) | 0% (0%) | 39% (38%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 47% (47%) | 0% (0%) | 63% (59%) | 61% (61%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 10% (22%) | 18% (20%) | 86% (85%) | 52% (52%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 11% (24%) | 69% (72%) | 14% (14%) | 48% (47%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | 0% (0%) | 22% (32%) | 70% (74%) | 25% (23%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | 0% (0%) | 27% (36%) | 30% (26%) | 61% (68%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 74% | 1.05 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.01 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 83% | 1.01 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 71% | 1.02 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 62% | 0.97 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 64% | 1.22 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 65% | 0.99 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 89% | 92% | 1.04 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 80% | 84% | 1.06 |
| Premium (`ds_premium`) | saas (0.60) | 60% | 64% | 1.08 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 54% | 1.21 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 79% | 0.95 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 87% | 1.07 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 69% | 64% | 0.93 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 100% | 100% | 1.01 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 87% | 1.00 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 58% | 1.03 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 89% | 87% | 0.98 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 88% | 0.98 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 55% | 1.10 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 88% | 0.99 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 79% | 79% | 1.00 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 86% | 86% | 1.00 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 85% | 1.01 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 88% | 85% | 0.98 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 70% | 1.03 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 84% | 84% | 1.00 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 80% | 0.99 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 88% | 0.98 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 53% | 1.00 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 59% | 63% | 1.06 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 85% | 86% | 1.01 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 72% | 69% | 0.97 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 74% | 70% | 0.95 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 68% | 61% | 0.91 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware | platform | saas | moonshot |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/125 | 0/130 | 0/131 | 0/127 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/125 | 0/130 | 0/131 | 0/127 |
| Research everything | purchasedCount > 121 | naive | 125/125 **WARN** | 130/130 **WARN** | 131/131 **WARN** | 127/127 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/125 | 0/130 | 0/131 | 0/127 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/125 | 0/130 | 0/131 | 0/127 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/125 | 0/130 | 0/131 | 0/127 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 62.5% | — | OK | no Hard run saved |
| moonshot | 63.5% | — | OK | no Hard run saved |
| platform | 65.0% | — | OK | no Hard run saved |
| saas | 65.5% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 68 | 75.6% |
| hardware | archetype | hardware_premium | 110 | 57 | 51.8% |
| hardware | path | dominance | 59 | 59 | 100.0% |
| hardware | path | marketCap | 141 | 66 | 46.8% |
| hardware | pivoted | no | 59 | 59 | 100.0% |
| hardware | pivoted | yes | 141 | 66 | 46.8% |
| platform | archetype | platform_ads | 200 | 130 | 65.0% |
| platform | path | legacy | 69 | 69 | 100.0% |
| platform | path | marketCap | 131 | 61 | 46.6% |
| platform | pivoted | no | 69 | 69 | 100.0% |
| platform | pivoted | yes | 131 | 61 | 46.6% |
| saas | archetype | enterprise_saas | 200 | 131 | 65.5% |
| saas | path | legacy | 199 | 131 | 65.8% |
| saas | path | marketCap | 1 | 0 | 0.0% |
| saas | pivoted | no | 1 | 0 | 0.0% |
| saas | pivoted | yes | 199 | 131 | 65.8% |
| moonshot | archetype | ai_agi | 89 | 64 | 71.9% |
| moonshot | archetype | ai_scale_fusion | 62 | 41 | 66.1% |
| moonshot | archetype | quantum_hardware | 49 | 22 | 44.9% |
| moonshot | path | marketCap | 168 | 97 | 57.7% |
| moonshot | path | moonshot | 32 | 30 | 93.8% |
| moonshot | pivoted | no | 32 | 30 | 93.8% |
| moonshot | pivoted | yes | 168 | 97 | 57.7% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 5.71 | 2.96 | 2.75 | 2.76 | 8% / 14% | 0.05 | 0.22 | star_poached 8% (0.22/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.86 | 2.77 | 3.09 | 3.10 | 7% / 11% | 0.02 | 0.20 | star_poached 6% (0.20/yr), outage_minor 5% (0.16/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), security_breach 4% (0.13/yr) |
| saas | 5.73 | 2.83 | 2.90 | 2.92 | 7% / 11% | 0.00 | 0.19 | star_poached 7% (0.19/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 4% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.46 | 2.45 | 3.01 | 3.00 | 8% / 16% | 0.01 | 0.19 | star_poached 6% (0.19/yr), outage_minor 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| all bots | 5.69 | 2.75 | 2.94 | 2.95 | 7% / 16% | 0.02 | 0.20 | star_poached 7% (0.20/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 5% (0.13/yr), outage_minor 4% (0.11/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 118 (1980) · 100% | 260 (1982) · 100% | 860 (1994) · 100% | 1444 (2005) · 100% | 1866 (2013) · 100% | 2461 (2025) · 78% | 400 | $848,982,354,577 | $13,854,573,778,007 | $7,145,778,937,177 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 850 (1994) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2469 (2025) · 96% | 400 | $1,362,003,228,364 | $23,210,404,815,390 | $12,501,678,317,274 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 186 (1981) · 100% | 260 (1982) · 100% | 854 (1994) · 100% | 1390 (2004) · 100% | 1979 (2015) · 100% | 2404 (2024) · 100% | 400 | $3,790,357,269,498 | $67,821,445,045,569 | $41,586,690,347,903 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 166 (1981) · 100% | 260 (1982) · 100% | 870 (1994) · 99% | 1352 (2003) · 99% | 1773 (2011) · 99% | 2295 (2021) · 99% | 400 | $2,699,560,316,310 | $41,968,698,774,938 | $24,759,036,319,148 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 6322403 | 0 | — |
| platform | 5255726 | 0 | — |
| saas | 6858948 | 0 | — |
| moonshot | 4235302 | 0 | — |

## Timing (wall clock; varies between machines and runs)

800 games, 2504913 ticks in 1162.0 s on 2 worker(s) → 1452.5 ms of wall time per game, 2156 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 2986.5 | 3057.4 | 3973.0 | 995.9 |
| platform | 2936.0 | 2967.8 | 3802.6 | 948.9 |
| saas | 3095.2 | 3107.3 | 3569.0 | 917.8 |
| moonshot | 2589.1 | 2593.1 | 3560.7 | 846.3 |

