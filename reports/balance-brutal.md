# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1 --bots hardware,platform,saas,moonshot`
Commit: unknown · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `c2225e460e9bf429` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 26%, saas 28%, moonshot 33%, platform 38% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 11.5 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: platform 38%; lead over #4 strategy: 11.5 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3044 (n=249 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 200 | 26.0% (20.4%–32.5%) | 52 / 148 | 3495 (2044) | 2989 (2035) | legacy 52 | timeout 148 |
| platform | strategy | 200 | 37.5% (31.1%–44.4%) | 75 / 125 | 3495 (2044) | 2878 (2033) | legacy 75 | timeout 125 |
| saas | strategy | 200 | 28.0% (22.2%–34.6%) | 56 / 144 | 3495 (2044) | 3370 (2042) | marketCap 55, dominance 1 | timeout 142, bankruptcy 2 |
| moonshot | strategy | 200 | 33.0% (26.9%–39.8%) | 66 / 134 | 3495 (2044) | 2989 (2035) | dominance 48, legacy 12, moonshot 6 | timeout 134 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).
- **platform** — Platform + ads: OS → browser → search + ads → app store / social → foundation model; aims for Legacy (platform_ads).
- **saas** — Enterprise SaaS: Dev tools → business DB / office → network gear → SaaS + cloud → enterprise AI; aims for Market Cap.
- **moonshot** — AI moonshot: Dev tools → search (data) → cloud → foundation model → a victory moonshot (ai_agi | ai_scale_fusion | quantum_hardware).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 49 | 2986 (2035) | moonshot 48, saas 1 |
| legacy | 139 | 2904 (2033) | platform 75, hardware 52, moonshot 12 |
| marketCap | 55 | 3371 (2042) | saas 55 |
| moonshot | 6 | 3202 (2039) | moonshot 6 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 0.7, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 199 | $5,621,296,998,009 | $4,192,147,664,443 | $7,518,056,132,669 | 0 (0.0%) |
| platform | 200 | $12,169,942,220,657 | $10,648,652,375,803 | $13,688,115,995,088 | 0 (0.0%) |
| saas | 198 | $36,189,948,785,228 | $30,685,145,752,774 | $40,180,900,147,309 | 55 (27.5%) |
| moonshot | 200 | $24,914,161,075,739 | $19,958,664,478,802 | $29,312,370,023,588 | 0 (0.0%) |

## Contract research and the Dominance clock (M35)

Labs: Σ contract research spend ÷ Σ revenue over every finished run's weeks in era 4+ and in eras 5–6; "using labs" = runs that spent on labs in eras 5–6, and their share. Dominance: the median over runs of each run's era-6 median x (5th-best qualifying share ÷ the bar; p25–p75) and the median longest run of weeks at x ≥ 1 (era 5+).

| Bot | Runs | Labs ÷ revenue, era 4+ | Era 5–6 | Using labs (era 5–6) · share | Era-6 median x | Longest at bar (wk) | Dominance wins |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 200 | 9.65% | 9.68% | 200 · 9.68% | 0.33 (n 200; 0.26–0.42) | 0 | 0 |
| platform | 200 | 9.36% | 9.36% | 200 · 9.36% | 0.50 (n 200; 0.44–0.58) | 0 | 0 |
| saas | 200 | 9.33% | 9.34% | 198 · 9.34% | 0.49 (n 198; 0.42–0.57) | 0 | 1 |
| moonshot | 200 | 9.33% | 9.33% | 200 · 9.33% | 0.67 (n 200; 0.56–0.76) | 0 | 48 |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.306 (n 200; 0.266–0.366) | 0.379 | 0 (0%) | 0.718 (n 200; 0.584–0.859) | 5.920 | 197 (99%) | 0.758 (n 200; 0.610–0.906) | 5.868 | 63 (32%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.957 (n 200; 0.715–1.168) | 1.650 | 14 (7%) | 0.681 (n 200; 0.586–0.787) | 2.293 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 1.436 (n 198; 1.238–1.687) | 4.114 | 189 (95%) | 2.251 (n 198; 1.906–2.578) | 11.3 | 186 (93%) |
| moonshot | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.485 (n 200; 0.258–0.835) | 1.261 | 45 (23%) | 0.771 (n 200; 0.528–1.269) | 1.956 | 9 (5%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 12 (6%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 47 (24%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 78 (39%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 198; 0.000–0.000) | 0.000 | 3 (2%) | 1.000 (n 198; 1.000–1.000) | 2.000 | 198 (99%) | 0.000 (n 198; 0.000–0.000) | 3.500 | 173 (87%) |
| moonshot | 0.000 (n 200; 0.000–0.000) | 0.000 | 2 (1%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 111 (56%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 4 (2%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 22 (11%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.204 (n 200; 0.003–1.285) | 1.234 | 160 (80%) |
| **platform** (calibrates) | 0.691 (n 200; 0.532–0.806) | 0.766 | 189 (95%) | 0.158 (n 200; 0.096–0.299) | 0.770 | 61 (31%) | 0.132 (n 200; 0.070–0.222) | 0.236 | 79 (40%) |
| saas | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 7.743 (n 200; 6.944–8.541) | 7.610 | 200 (100%) | 6.584 (n 200; 6.097–6.996) | 7.655 | 198 (99%) | 6.313 (n 200; 5.580–7.906) | 8.852 | 200 (100%) |
| platform | 6.518 (n 200; 5.583–7.142) | 6.860 | 197 (99%) | 6.240 (n 200; 5.847–6.616) | 8.494 | 200 (100%) | 6.289 (n 200; 5.858–7.053) | 10.9 | 200 (100%) |
| saas | 5.460 (n 198; 4.761–6.144) | 5.739 | 161 (81%) | 5.463 (n 198; 5.181–5.715) | 7.291 | 186 (93%) | 7.248 (n 198; 6.819–7.789) | 11.1 | 198 (99%) |
| **moonshot** (calibrates) | 3.914 (n 200; 3.427–4.602) | 5.163 | 132 (66%) | 7.908 (n 200; 7.555–8.326) | 8.274 | 200 (100%) | 9.972 (n 200; 9.631–10.3) | 14.7 | 200 (100%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.436 | 2.251 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.691 | 0.158 | 0.132 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.914 | 7.908 | 9.972 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 226 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1.45), before banked Legacy milestones (victoryBars); its third-party bars are 75.5% (integrated 69.4%; minThirdParty × legacyThirdPartyMult 1.02).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 52 | 10 | 50 (96%) | 5 | 49 (94%) | 20% | 49 (94%) |
| moonshot | 12 | 3.5 | 12 (100%) | 3 | 12 (100%) | 41% | 12 (100%) |
| platform | 75 | 8 | 75 (100%) | 2 | 56 (75%) | 42% | 72 (96%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 27 | 28.4% | legacy 27 | 3100 (2037) |
| hardware | Platform Ecosystem × Open Platform | 51 | 18 | 35.3% | legacy 18 | 3129 (2037) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 9 | 20.5% | legacy 9 | 3055 (2036) |
| hardware | Vertical Integration | 105 | 25 | 23.8% | legacy 25 | 2924 (2034) |
| hardware | Vertical Integration × Open Platform | 49 | 21 | 42.9% | legacy 21 | 2950 (2034) |
| hardware | Vertical Integration × Walled Garden | 56 | 4 | 7.1% | legacy 4 | 2582 (2027) |
| platform | Platform Ecosystem | 200 | 75 | 37.5% | legacy 75 | 2878 (2033) |
| platform | Platform Ecosystem × Open Platform | 177 | 64 | 36.2% | legacy 64 | 2874 (2033) |
| platform | Platform Ecosystem × Walled Garden | 23 | 11 | 47.8% | legacy 11 | 2915 (2033) |
| saas | Platform Ecosystem | 152 | 45 | 29.6% | marketCap 45 | 3365 (2042) |
| saas | Platform Ecosystem × Open Platform | 19 | 8 | 42.1% | marketCap 8 | 3303 (2041) |
| saas | Platform Ecosystem × Walled Garden | 58 | 9 | 15.5% | marketCap 9 | 3364 (2042) |
| saas | Platform Ecosystem × none | 75 | 28 | 37.3% | marketCap 28 | 3374 (2042) |
| saas | Vertical Integration | 46 | 11 | 23.9% | marketCap 10, dominance 1 | 3404 (2043) |
| saas | Vertical Integration × Open Platform | 10 | 3 | 30.0% | marketCap 3 | 3404 (2043) |
| saas | Vertical Integration × Walled Garden | 17 | 4 | 23.5% | marketCap 4 | 3333 (2041) |
| saas | Vertical Integration × none | 19 | 4 | 21.1% | marketCap 3, dominance 1 | 3413 (2043) |
| saas | none | 2 | 0 | 0.0% | — | — |
| saas | none × none | 2 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 113 | 38 | 33.6% | dominance 33, moonshot 3, legacy 2 | 3057 (2036) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 16 | 32.7% | dominance 12, legacy 2, moonshot 2 | 3143 (2038) |
| moonshot | Platform Ecosystem × Walled Garden | 31 | 12 | 38.7% | dominance 11, moonshot 1 | 2972 (2034) |
| moonshot | Platform Ecosystem × none | 33 | 10 | 30.3% | dominance 10 | 3030 (2036) |
| moonshot | Vertical Integration | 87 | 28 | 32.2% | dominance 15, legacy 10, moonshot 3 | 2872 (2033) |
| moonshot | Vertical Integration × Open Platform | 42 | 14 | 33.3% | dominance 10, legacy 3, moonshot 1 | 2833 (2032) |
| moonshot | Vertical Integration × Walled Garden | 17 | 3 | 17.6% | dominance 3 | 3141 (2038) |
| moonshot | Vertical Integration × none | 28 | 11 | 39.3% | legacy 7, dominance 2, moonshot 2 | 2858 (2032) |

## Causes of defeat

| Bot | bankruptcy | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk | Top bankruptcy causes |
| --- | ---: | ---: | ---: | ---: | --- |
| hardware | — | 148 (100%) | — | — | — |
| platform | — | 125 (100%) | — | — | — |
| saas | 2 (1%) | 142 (99%) | 2 (1.0%, 523 (1988)) | 0 (0%) | one-off 1, revenue-drop 1 |
| moonshot | — | 134 (100%) | — | — | — |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware | platform | saas | moonshot |
| --- | --- | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) | 75% (71%) | 20% (17%) | 35% (33%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) | 25% (30%) | 80% (83%) | 65% (67%) |
| Velocity | Move Fast (`ds_move_fast`) | 52% (55%) | 91% (83%) | 2% (7%) | 21% (42%) |
| Velocity | Five Nines (`ds_five_nines`) | 48% (45%) | 9% (17%) | 98% (94%) | 79% (58%) |
| Talent | Hire Stars (`nw_hire_stars`) | 13% (10%) | 21% (14%) | 64% (53%) | 79% (82%) |
| Talent | Grow Talent (`nw_grow_talent`) | 62% (70%) | 16% (21%) | 36% (36%) | 21% (18%) |
| Talent | Mercenaries (`nw_mercenaries`) | 25% (21%) | 63% (65%) | 0% (12%) | 0% (0%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 48% (53%) | 0% (0%) | 20% (23%) | 42% (44%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 52% (48%) | 100% (100%) | 80% (76%) | 58% (56%) |
| Culture | Hustle (`nw_hustle`) | 44% (42%) | 68% (66%) | 7% (11%) | 45% (39%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 56% (58%) | 32% (34%) | 93% (89%) | 55% (62%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 71% (76%) | 100% (100%) | 9% (21%) | 26% (38%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 29% (25%) | 0% (0%) | 91% (79%) | 74% (63%) |
| Pricing | Premium (`ds_premium`) | 40% (55%) | 0% (0%) | 70% (59%) | 50% (47%) |
| Pricing | Mass Market (`ds_mass_market`) | 60% (45%) | 21% (17%) | 11% (15%) | 0% (0%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) | 79% (83%) | 20% (25%) | 50% (54%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) | 15% (13%) | 20% (10%) | 82% (81%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) | 85% (88%) | 80% (91%) | 18% (19%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 52% (51%) | 0% (0%) | 59% (69%) | 26% (27%) |
| Capital | Blitzscale (`ai_blitzscale`) | 48% (50%) | 100% (100%) | 41% (31%) | 74% (73%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) | 100% (100%) | 0% (0%) | 55% (61%) |
| Data | Privacy First (`ai_privacy_first`) | 67% (71%) | 0% (0%) | 100% (99%) | 45% (39%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 63% (52%) | 0% (0%) | 18% (21%) | 80% (88%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 37% (48%) | 59% (57%) | 25% (35%) | 20% (13%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 60% (48%) | 9% (10%) | 9% (10%) | 92% (90%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 37% (49%) | 89% (90%) | 91% (90%) | 8% (10%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 25% (50%) | 15% (12%) | 23% (38%) | 23% (24%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 75% (50%) | 85% (89%) | 20% (14%) | 45% (46%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) | 7% (12%) | 75% (78%) | 50% (53%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) | 68% (79%) | 25% (21%) | 50% (48%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 63% (55%) | 80% (84%) | 14% (11%) | 47% (41%) |
| Customer Service | Customer Success (`ds_customer_success`) | 37% (46%) | 20% (17%) | 86% (88%) | 53% (60%) |
| Architecture | Monolith (`sw_monolith`) | 67% (69%) | 41% (42%) | 14% (16%) | 53% (54%) |
| Architecture | Modular Services (`sw_modular_services`) | 33% (32%) | 59% (58%) | 86% (83%) | 47% (47%) |
| Design Ethos | Craft (`ds_craft`) | 87% (81%) | 7% (10%) | 50% (47%) | 48% (42%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 13% (20%) | 93% (90%) | 50% (53%) | 52% (59%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 48% (53%) | 53% (53%) | 0% (0%) | 44% (39%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 52% (47%) | 0% (0%) | 73% (58%) | 56% (62%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 0% (19%) | 21% (23%) | 80% (85%) | 55% (53%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 0% (11%) | 69% (74%) | 20% (14%) | 45% (48%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | 0% (0%) | 20% (38%) | 36% (24%) | 20% (23%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | 0% (0%) | 24% (38%) | 11% (8%) | 62% (70%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 75% | 1.06 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 91% | 1.09 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 98% | 1.05 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 62% | 0.89 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 63% | 0.97 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 48% | 0.92 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 68% | 1.03 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 89% | 93% | 1.05 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 79% | 91% | 1.16 |
| Premium (`ds_premium`) | saas (0.60) | 59% | 70% | 1.18 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 60% | 1.32 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 79% | 0.95 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 82% | 1.01 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 69% | 59% | 0.85 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 99% | 100% | 1.01 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 88% | 80% | 0.92 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.03 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 90% | 92% | 1.03 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 90% | 89% | 0.99 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 25% | 0.50 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 85% | 0.96 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 78% | 75% | 0.96 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 79% | 68% | 0.86 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 80% | 0.96 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 88% | 86% | 0.97 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 67% | 0.98 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 83% | 86% | 1.03 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 87% | 1.08 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 93% | 1.04 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 48% | 0.91 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 58% | 73% | 1.26 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 85% | 80% | 0.95 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 74% | 69% | 0.94 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 24% | 36% | 1.52 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 70% | 62% | 0.89 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware | platform | saas | moonshot |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/52 | 0/75 | 0/56 | 0/66 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/52 | 0/75 | 0/56 | 0/66 |
| Research everything | purchasedCount > 121 | naive | 52/52 **WARN** | 72/75 **WARN** | 56/56 **WARN** | 66/66 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/52 | 0/75 | 0/56 | 0/66 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/52 | 0/75 | 0/56 | 0/66 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/52 | 0/75 | 0/56 | 0/66 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 96% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 31 | 34.4% |
| hardware | archetype | hardware_premium | 110 | 21 | 19.1% |
| hardware | path | dominance | 6 | 6 | 100.0% |
| hardware | path | marketCap | 194 | 46 | 23.7% |
| hardware | pivoted | no | 6 | 6 | 100.0% |
| hardware | pivoted | yes | 194 | 46 | 23.7% |
| platform | archetype | platform_ads | 200 | 75 | 37.5% |
| platform | path | legacy | 33 | 33 | 100.0% |
| platform | path | marketCap | 167 | 42 | 25.1% |
| platform | pivoted | no | 33 | 33 | 100.0% |
| platform | pivoted | yes | 167 | 42 | 25.1% |
| saas | archetype | enterprise_saas | 200 | 56 | 28.0% |
| saas | path | legacy | 198 | 56 | 28.3% |
| saas | path | marketCap | 2 | 0 | 0.0% |
| saas | pivoted | no | 2 | 0 | 0.0% |
| saas | pivoted | yes | 198 | 56 | 28.3% |
| moonshot | archetype | ai_agi | 89 | 23 | 25.8% |
| moonshot | archetype | ai_scale_fusion | 62 | 34 | 54.8% |
| moonshot | archetype | quantum_hardware | 49 | 9 | 18.4% |
| moonshot | path | marketCap | 198 | 64 | 32.3% |
| moonshot | path | moonshot | 2 | 2 | 100.0% |
| moonshot | pivoted | no | 2 | 2 | 100.0% |
| moonshot | pivoted | yes | 198 | 64 | 32.3% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 6.13 | 3.05 | 3.08 | 3.09 | 10% / 16% | 0.08 | 0.31 | star_poached 10% (0.31/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), analyst_downgrade 4% (0.12/yr) |
| platform | 6.25 | 2.85 | 3.40 | 3.40 | 9% / 14% | 0.04 | 0.30 | star_poached 9% (0.30/yr), outage_minor 6% (0.19/yr), critical_bug 5% (0.16/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 6.09 | 2.83 | 3.26 | 3.26 | 9% / 15% | 0.02 | 0.29 | star_poached 9% (0.29/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.99 | 2.65 | 3.34 | 3.33 | 9% / 13% | 0.02 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.21/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.13/yr), outage_major 4% (0.13/yr) |
| all bots | 6.12 | 2.85 | 3.27 | 3.29 | 9% / 16% | 0.04 | 0.29 | star_poached 9% (0.29/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.15/yr), outage_minor 4% (0.13/yr), hiring_fair 4% (0.13/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 121 (1980) · 100% | 260 (1982) · 100% | 931 (1995) · 100% | 1516 (2007) · 100% | 2034 (2016) · 100% | 2586 (2027) · 100% | 400 | $369,395,322,221 | $6,192,742,215,824 | $3,577,896,034,316 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 899 (1995) · 100% | 1356 (2003) · 100% | 1854 (2013) · 100% | 2482 (2025) · 100% | 400 | $871,953,491,613 | $13,454,899,402,315 | $8,560,840,885,585 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 194 (1981) · 100% | 260 (1982) · 100% | 912 (1995) · 99% | 1464 (2006) · 99% | 2023 (2016) · 99% | 2502 (2025) · 99% | 400 | $2,136,838,693,488 | $38,519,374,846,181 | $23,653,583,152,208 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 172 (1981) · 100% | 260 (1982) · 100% | 911 (1995) · 100% | 1360 (2004) · 100% | 1839 (2013) · 100% | 2295 (2021) · 100% | 400 | $1,890,101,349,661 | $26,366,338,112,279 | $19,395,875,862,855 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 7527721 | 0 | — |
| platform | 6172462 | 0 | — |
| saas | 7693751 | 0 | — |
| moonshot | 5645207 | 0 | — |

## Timing (wall clock; varies between machines and runs)

800 games, 2681941 ticks in 1345.2 s on 2 worker(s) → 1681.5 ms of wall time per game, 1994 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 3744.9 | 3814.1 | 4398.6 | 1116.0 |
| platform | 3417.0 | 3515.7 | 4039.6 | 1035.4 |
| saas | 3393.6 | 3457.1 | 3819.4 | 991.7 |
| moonshot | 2884.1 | 2937.3 | 3476.0 | 865.6 |

