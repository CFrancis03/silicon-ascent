# Balance report

Command: `npm run balance -- --runs 200 --difficulty normal --seed 1 --bots strategy`
Commit: 0acf35b (working tree has uncommitted changes) · difficulty **normal** · 200 runs per bot · base seed 1
Results fingerprint: `3f441a46831859a0` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **normal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 64%, saas 64%, platform 65%, moonshot 70% | **FAIL (marginal)** | 0 in band; tightest group: 0 bot(s) |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: moonshot 70%; lead over #4 strategy: 6.0 pp | **FAIL** | over 60%: hardware, platform, saas, moonshot |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 2833 (n=523 wins, all bots) | **PASS** | — |

**Overall: FAIL** (2/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 200 | 63.5% (56.6%–69.9%) | 127 / 73 | 2912 (2033) | 2554 (2026) | legacy 119, dominance 8 | timeout 73 |
| platform | strategy | 200 | 64.5% (57.7%–70.8%) | 129 / 71 | 3175 (2038) | 2652 (2028) | legacy 119, dominance 10 | timeout 71 |
| saas | strategy | 200 | 64.0% (57.1%–70.3%) | 128 / 72 | 3429 (2043) | 3357 (2042) | marketCap 128 | timeout 71, bankruptcy 1 |
| moonshot | strategy | 200 | 69.5% (62.8%–75.5%) | 139 / 61 | 3074 (2036) | 2765 (2030) | dominance 68, moonshot 52, legacy 19 | timeout 59, bankruptcy 2 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).
- **platform** — Platform + ads: OS → browser → search + ads → app store / social → foundation model; aims for Legacy (platform_ads).
- **saas** — Enterprise SaaS: Dev tools → business DB / office → network gear → SaaS + cloud → enterprise AI; aims for Market Cap.
- **moonshot** — AI moonshot: Dev tools → search (data) → cloud → foundation model → a victory moonshot (ai_agi | ai_scale_fusion | quantum_hardware).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 86 | 2674 (2029) | moonshot 68, platform 10, hardware 8 |
| legacy | 257 | 2631 (2028) | hardware 119, platform 119, moonshot 19 |
| marketCap | 128 | 3357 (2042) | saas 128 |
| moonshot | 52 | 3170 (2038) | moonshot 52 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 1.2, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 142 | $16,925,364,461,283 | $11,435,263,624,571 | $23,010,594,902,242 | 0 (0.0%) |
| platform | 181 | $21,620,959,573,197 | $17,665,224,288,871 | $30,890,195,582,571 | 0 (0.0%) |
| saas | 199 | $68,967,063,207,412 | $66,356,723,988,400 | $69,443,602,504,133 | 128 (64.0%) |
| moonshot | 198 | $39,080,891,695,427 | $32,535,231,628,991 | $47,459,090,939,416 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.265 (n 200; 0.211–0.322) | 0.307 | 0 (0%) | 0.630 (n 200; 0.522–0.775) | 6.007 | 199 (100%) | 1.155 (n 200; 0.966–1.365) | 6.530 | 102 (51%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.503 (n 200; 0.441–0.698) | 2.156 | 73 (37%) | 0.899 (n 200; 0.761–1.065) | 1.807 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 1.181 (n 199; 0.947–1.363) | 3.881 | 181 (91%) | 2.414 (n 199; 2.133–2.773) | 12.6 | 198 (99%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.538 (n 198; 0.261–0.753) | 1.036 | 32 (16%) | 0.981 (n 198; 0.662–1.610) | 4.198 | 43 (22%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 14 (7%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 184 (92%) | 1.000 (n 200; 0.000–2.000) | 3.000 | 196 (98%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 21 (11%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |
| saas | 0.000 (n 199; 0.000–0.000) | 0.000 | 6 (3%) | 1.000 (n 199; 1.000–1.000) | 2.000 | 199 (100%) | 1.000 (n 199; 0.000–3.000) | 4.000 | 196 (98%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 198; 0.000–1.000) | 1.000 | 109 (55%) | 0.000 (n 198; 0.000–0.000) | 1.000 | 55 (28%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 7 (4%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.091 (n 200; 0.798–1.226) | 1.178 | 176 (88%) |
| **platform** (calibrates) | 0.643 (n 200; 0.445–0.783) | 0.748 | 174 (87%) | 0.093 (n 200; 0.055–0.217) | 0.616 | 12 (6%) | 0.127 (n 200; 0.060–0.233) | 0.191 | 53 (27%) |
| saas | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 199; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 7.372 (n 200; 6.754–7.931) | 7.330 | 200 (100%) | 5.516 (n 200; 5.217–5.854) | 7.144 | 199 (100%) | 6.242 (n 200; 5.861–6.993) | 7.982 | 183 (92%) |
| platform | 6.532 (n 200; 5.967–7.308) | 6.992 | 197 (99%) | 4.770 (n 200; 4.350–5.322) | 7.355 | 200 (100%) | 6.223 (n 200; 5.846–6.695) | 8.921 | 199 (100%) |
| saas | 5.645 (n 199; 4.885–6.457) | 5.820 | 166 (83%) | 4.400 (n 199; 4.074–4.681) | 6.772 | 179 (90%) | 6.230 (n 199; 5.825–6.626) | 8.891 | 198 (99%) |
| **moonshot** (calibrates) | 3.730 (n 198; 3.141–4.683) | 5.090 | 140 (70%) | 7.027 (n 198; 6.673–7.456) | 7.505 | 198 (99%) | 8.000 (n 198; 7.641–8.417) | 12.0 | 198 (99%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.181 | 2.414 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 1.000 | 1.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.643 | 0.093 | 0.127 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.730 | 7.027 | 8.000 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 156 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1), before banked Legacy milestones (victoryBars); its third-party bars are 70.3% (integrated 64.6%; minThirdParty × legacyThirdPartyMult 0.95).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 119 | 7 | 105 (88%) | 4 | 103 (87%) | 26% | 102 (86%) |
| moonshot | 19 | 2 | 10 (53%) | 2 | 10 (53%) | 75% | 10 (53%) |
| platform | 119 | 6 | 119 (100%) | 1 | 45 (38%) | 79% | 101 (85%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 43 | 45.3% | legacy 37, dominance 6 | 2761 (2030) |
| hardware | Platform Ecosystem × Open Platform | 51 | 24 | 47.1% | legacy 21, dominance 3 | 2707 (2029) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 19 | 43.2% | legacy 16, dominance 3 | 2853 (2032) |
| hardware | Vertical Integration | 105 | 84 | 80.0% | legacy 82, dominance 2 | 2477 (2025) |
| hardware | Vertical Integration × Open Platform | 49 | 30 | 61.2% | legacy 30 | 2826 (2032) |
| hardware | Vertical Integration × Walled Garden | 55 | 53 | 96.4% | legacy 52, dominance 1 | 2401 (2024) |
| hardware | Vertical Integration × none | 1 | 1 | 100.0% | dominance 1 | 1887 (2014) |
| platform | Platform Ecosystem | 200 | 129 | 64.5% | legacy 119, dominance 10 | 2652 (2028) |
| platform | Platform Ecosystem × Open Platform | 177 | 117 | 66.1% | legacy 110, dominance 7 | 2646 (2028) |
| platform | Platform Ecosystem × Walled Garden | 23 | 12 | 52.2% | legacy 9, dominance 3 | 2735 (2030) |
| saas | Platform Ecosystem | 153 | 96 | 62.7% | marketCap 96 | 3352 (2042) |
| saas | Platform Ecosystem × Open Platform | 19 | 16 | 84.2% | marketCap 16 | 3360 (2042) |
| saas | Platform Ecosystem × Walled Garden | 59 | 38 | 64.4% | marketCap 38 | 3369 (2042) |
| saas | Platform Ecosystem × none | 75 | 42 | 56.0% | marketCap 42 | 3352 (2042) |
| saas | Vertical Integration | 46 | 32 | 69.6% | marketCap 32 | 3363 (2042) |
| saas | Vertical Integration × Open Platform | 11 | 8 | 72.7% | marketCap 8 | 3366 (2042) |
| saas | Vertical Integration × Walled Garden | 17 | 9 | 52.9% | marketCap 9 | 3348 (2042) |
| saas | Vertical Integration × none | 18 | 15 | 83.3% | marketCap 15 | 3365 (2042) |
| saas | none | 1 | 0 | 0.0% | — | — |
| saas | none × none | 1 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 112 | 75 | 67.0% | dominance 36, moonshot 34, legacy 5 | 2789 (2031) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 27 | 55.1% | dominance 15, moonshot 12 | 2802 (2031) |
| moonshot | Platform Ecosystem × Walled Garden | 30 | 23 | 76.7% | dominance 10, moonshot 9, legacy 4 | 2787 (2031) |
| moonshot | Platform Ecosystem × none | 33 | 25 | 75.8% | moonshot 13, dominance 11, legacy 1 | 2824 (2032) |
| moonshot | Vertical Integration | 86 | 64 | 74.4% | dominance 32, moonshot 18, legacy 14 | 2732 (2030) |
| moonshot | Vertical Integration × Open Platform | 41 | 32 | 78.0% | dominance 16, legacy 8, moonshot 8 | 2741 (2030) |
| moonshot | Vertical Integration × Walled Garden | 17 | 10 | 58.8% | dominance 7, moonshot 3 | 2648 (2028) |
| moonshot | Vertical Integration × none | 28 | 22 | 78.6% | dominance 9, moonshot 7, legacy 6 | 2829 (2032) |
| moonshot | none | 2 | 0 | 0.0% | — | — |
| moonshot | none × none | 2 | 0 | 0.0% | — | — |

## Causes of defeat

| Bot | bankruptcy | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: |
| hardware | — | 73 (100%) | — | — |
| platform | — | 71 (100%) | — | — |
| saas | 1 (1%) | 71 (99%) | 1 (0.5%, 524 (1988)) | 0 (0%) |
| moonshot | 2 (3%) | 59 (97%) | 2 (1.0%, 531 (1988)) | 0 (0%) |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware | platform | saas | moonshot |
| --- | --- | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) | 72% (71%) | 20% (17%) | 37% (33%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) | 28% (30%) | 80% (83%) | 63% (67%) |
| Velocity | Move Fast (`ds_move_fast`) | 57% (55%) | 84% (83%) | 3% (7%) | 35% (42%) |
| Velocity | Five Nines (`ds_five_nines`) | 43% (45%) | 16% (17%) | 97% (94%) | 65% (57%) |
| Talent | Hire Stars (`nw_hire_stars`) | 9% (10%) | 17% (14%) | 56% (53%) | 82% (82%) |
| Talent | Grow Talent (`nw_grow_talent`) | 72% (70%) | 20% (21%) | 42% (36%) | 18% (18%) |
| Talent | Mercenaries (`nw_mercenaries`) | 20% (21%) | 63% (65%) | 2% (12%) | 0% (0%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 66% (53%) | 0% (0%) | 25% (23%) | 46% (43%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 34% (48%) | 100% (100%) | 75% (77%) | 54% (56%) |
| Culture | Hustle (`nw_hustle`) | 43% (42%) | 64% (66%) | 5% (11%) | 40% (38%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 57% (58%) | 36% (34%) | 95% (89%) | 60% (61%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 73% (76%) | 100% (100%) | 17% (21%) | 34% (38%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 27% (25%) | 0% (0%) | 83% (80%) | 66% (62%) |
| Pricing | Premium (`ds_premium`) | 50% (55%) | 0% (0%) | 58% (60%) | 44% (46%) |
| Pricing | Mass Market (`ds_mass_market`) | 50% (45%) | 17% (17%) | 17% (16%) | 0% (0%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) | 83% (83%) | 25% (25%) | 56% (54%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) | 12% (13%) | 15% (10%) | 86% (81%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) | 88% (88%) | 85% (91%) | 14% (19%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 54% (51%) | 0% (0%) | 64% (69%) | 24% (27%) |
| Capital | Blitzscale (`ai_blitzscale`) | 46% (50%) | 100% (100%) | 36% (31%) | 76% (73%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) | 100% (100%) | 0% (0%) | 64% (61%) |
| Data | Privacy First (`ai_privacy_first`) | 69% (71%) | 0% (0%) | 100% (100%) | 36% (39%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 57% (52%) | 0% (0%) | 17% (21%) | 88% (87%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 43% (48%) | 60% (57%) | 34% (35%) | 12% (12%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 47% (48%) | 12% (10%) | 7% (10%) | 89% (89%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 52% (52%) | 88% (91%) | 93% (90%) | 11% (10%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 57% (50%) | 9% (12%) | 37% (38%) | 24% (24%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 43% (50%) | 91% (89%) | 19% (15%) | 42% (45%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) | 9% (12%) | 80% (79%) | 54% (53%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) | 88% (87%) | 20% (21%) | 46% (47%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 55% (55%) | 81% (84%) | 15% (12%) | 41% (40%) |
| Customer Service | Customer Success (`ds_customer_success`) | 45% (46%) | 19% (17%) | 85% (88%) | 59% (60%) |
| Architecture | Monolith (`sw_monolith`) | 69% (69%) | 43% (42%) | 15% (16%) | 50% (53%) |
| Architecture | Modular Services (`sw_modular_services`) | 31% (32%) | 57% (58%) | 85% (84%) | 50% (46%) |
| Design Ethos | Craft (`ds_craft`) | 83% (81%) | 12% (10%) | 46% (47%) | 45% (42%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 17% (20%) | 88% (90%) | 54% (53%) | 55% (57%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 55% (53%) | 53% (53%) | 0% (0%) | 35% (38%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 45% (47%) | 0% (0%) | 61% (59%) | 65% (61%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 7% (22%) | 16% (18%) | 85% (85%) | 52% (52%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 5% (18%) | 64% (69%) | 15% (14%) | 47% (47%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | 0% (0%) | 22% (31%) | 74% (74%) | 22% (22%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | 0% (0%) | 19% (31%) | 26% (25%) | 62% (66%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 72% | 1.02 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 84% | 1.02 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 97% | 1.04 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 82% | 1.00 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 72% | 1.03 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 63% | 0.97 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 66% | 1.26 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 64% | 0.96 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 89% | 95% | 1.07 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 80% | 83% | 1.04 |
| Premium (`ds_premium`) | saas (0.60) | 60% | 58% | 0.97 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 50% | 1.10 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 83% | 1.00 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 86% | 1.07 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 69% | 64% | 0.93 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 100% | 100% | 1.01 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 87% | 88% | 1.01 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 60% | 1.05 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 89% | 89% | 1.00 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 88% | 0.97 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 57% | 1.15 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 91% | 1.02 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 79% | 80% | 1.02 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 87% | 88% | 1.02 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 81% | 0.97 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 88% | 85% | 0.97 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 69% | 1.00 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 84% | 85% | 1.01 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 83% | 1.04 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 88% | 0.98 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 55% | 1.04 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 59% | 61% | 1.03 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 85% | 85% | 1.00 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 69% | 64% | 0.93 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 74% | 74% | 1.00 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 66% | 62% | 0.94 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware | platform | saas | moonshot |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/127 | 0/129 | 0/128 | 0/139 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/127 | 0/129 | 0/128 | 0/139 |
| Research everything | purchasedCount > 121 | naive | 126/127 **WARN** | 129/129 **WARN** | 128/128 **WARN** | 139/139 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/127 | 0/129 | 0/128 | 0/139 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/127 | 0/129 | 0/128 | 0/139 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/127 | 0/129 | 0/128 | 0/139 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 99% of wins flagged "Research everything"
- WARN platform: 100% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

| Bot | Normal | Hard | Status | Note |
| --- | ---: | ---: | --- | --- |
| hardware | 63.5% | — | OK | no Hard run saved |
| moonshot | 69.5% | — | OK | no Hard run saved |
| platform | 64.5% | — | OK | no Hard run saved |
| saas | 64.0% | — | OK | no Hard run saved |

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 63 | 70.0% |
| hardware | archetype | hardware_premium | 110 | 64 | 58.2% |
| hardware | path | dominance | 70 | 70 | 100.0% |
| hardware | path | marketCap | 130 | 57 | 43.8% |
| hardware | pivoted | no | 70 | 70 | 100.0% |
| hardware | pivoted | yes | 130 | 57 | 43.8% |
| platform | archetype | platform_ads | 200 | 129 | 64.5% |
| platform | path | legacy | 83 | 83 | 100.0% |
| platform | path | marketCap | 117 | 46 | 39.3% |
| platform | pivoted | no | 83 | 83 | 100.0% |
| platform | pivoted | yes | 117 | 46 | 39.3% |
| saas | archetype | enterprise_saas | 200 | 128 | 64.0% |
| saas | path | legacy | 199 | 128 | 64.3% |
| saas | path | marketCap | 1 | 0 | 0.0% |
| saas | pivoted | no | 1 | 0 | 0.0% |
| saas | pivoted | yes | 199 | 128 | 64.3% |
| moonshot | archetype | ai_agi | 89 | 65 | 73.0% |
| moonshot | archetype | ai_scale_fusion | 62 | 45 | 72.6% |
| moonshot | archetype | quantum_hardware | 49 | 29 | 59.2% |
| moonshot | path | marketCap | 146 | 87 | 59.6% |
| moonshot | path | moonshot | 54 | 52 | 96.3% |
| moonshot | pivoted | no | 54 | 52 | 96.3% |
| moonshot | pivoted | yes | 146 | 87 | 59.6% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 5.68 | 2.94 | 2.74 | 2.72 | 8% / 13% | 0.05 | 0.21 | star_poached 8% (0.21/yr), viral_hit 6% (0.16/yr), hiring_fair 5% (0.14/yr), critical_bug 5% (0.12/yr), supplier_shortage 4% (0.10/yr) |
| platform | 5.82 | 2.75 | 3.07 | 3.08 | 7% / 12% | 0.02 | 0.20 | star_poached 7% (0.20/yr), outage_minor 5% (0.16/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| saas | 5.73 | 2.83 | 2.90 | 2.90 | 7% / 11% | 0.00 | 0.19 | star_poached 6% (0.19/yr), viral_hit 5% (0.15/yr), hiring_fair 5% (0.13/yr), critical_bug 5% (0.13/yr), platform_policy_change 4% (0.12/yr) |
| moonshot | 5.44 | 2.43 | 3.01 | 3.01 | 8% / 16% | 0.01 | 0.20 | star_poached 7% (0.20/yr), outage_minor 6% (0.18/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr) |
| all bots | 5.67 | 2.74 | 2.93 | 2.93 | 7% / 16% | 0.02 | 0.20 | star_poached 7% (0.20/yr), viral_hit 5% (0.15/yr), critical_bug 5% (0.13/yr), hiring_fair 4% (0.13/yr), outage_minor 4% (0.11/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 118 (1980) · 100% | 260 (1982) · 100% | 860 (1994) · 100% | 1444 (2005) · 100% | 1865 (2013) · 100% | 2454 (2025) · 72% | 400 | $826,371,017,917 | $14,448,620,045,922 | $7,456,706,676,831 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 850 (1994) · 100% | 1252 (2001) · 100% | 1773 (2011) · 100% | 2465 (2025) · 93% | 400 | $1,336,780,986,575 | $22,896,130,946,478 | $13,841,748,528,289 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 186 (1981) · 100% | 260 (1982) · 100% | 854 (1994) · 100% | 1390 (2004) · 100% | 1981 (2015) · 100% | 2405 (2024) · 100% | 400 | $3,794,853,806,126 | $72,457,330,131,391 | $47,067,322,604,935 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 166 (1981) · 100% | 260 (1982) · 100% | 870 (1994) · 99% | 1352 (2003) · 99% | 1773 (2011) · 99% | 2295 (2021) · 99% | 400 | $2,609,258,303,719 | $42,230,783,468,542 | $23,746,323,148,356 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 6118160 | 0 | — |
| platform | 5105048 | 0 | — |
| saas | 6904833 | 0 | — |
| moonshot | 4179350 | 0 | — |

## Timing (wall clock; varies between machines and runs)

800 games, 2480744 ticks in 1516.5 s on 4 worker(s) → 1895.7 ms of wall time per game, 1636 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 8204.6 | 8253.5 | 12349.5 | 2780.6 |
| platform | 8121.1 | 7574.2 | 13531.8 | 2666.2 |
| saas | 7755.1 | 7904.0 | 9598.8 | 2291.0 |
| moonshot | 6167.2 | 5966.9 | 8897.7 | 2040.7 |

