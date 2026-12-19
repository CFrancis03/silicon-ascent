# Balance report

Command: `npm run balance -- --runs 200 --difficulty brutal --seed 1 --bots strategy`
Commit: 0acf35b (working tree has uncommitted changes) · difficulty **brutal** · 200 runs per bot · base seed 1
Results fingerprint: `afd8e07a13ee6c33` (hash of every run's outcome, ticks, doctrines and metrics; identical for identical args)

> The requirements are defined on **Hard**; this run used **brutal**, so the table below is indicative only.

## Strategy depth requirements (docs/GAME_DESIGN.md)

| # | Requirement | Target | Measured | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Random-action bot loses ≥ 95% of runs | loss rate ≥ 95% | — | **NO DATA** | bot not run |
| 2 | Naive "research everything, max hiring" bot loses ≥ 80% | loss rate ≥ 80% | — | **NO DATA** | bot not run |
| 3 | ≥ 4 distinct strategy bots each win 25%–60%, within 15 pp of each other | ≥ 4 bots in band, spread ≤ 15 pp | hardware 28%, saas 28%, moonshot 31%, platform 37% | **PASS (marginal)** | 4 in band; tightest group: 4 bot(s), spread 9.0 pp |
| 4 | No single dominant strategy | no bot > 60%; best strategy ≤ 15 pp above the 4th best; every probe < 5% or ≥ 15 pp below its parent bot | top: platform 37%; lead over #4 strategy: 9.0 pp | **PASS** | — |
| 5 | Every doctrine is chosen by at least one winning bot in ≥ 10% of its wins | 42/42 doctrines covered | 42/42 covered | **PASS** | strategy bots only (baseline wins excluded) |
| 6 | Median run that ends in victory lasts ≥ 2,000 ticks | median win tick ≥ 2000 | 3058 (n=248 wins, all bots) | **PASS** | — |

**Overall: FAIL** (4/6 pass)

Rates are over finished runs (won + lost). "marginal" = the 95% Wilson interval straddles the threshold; run more games to settle it.

## Bots

| Bot | Kind | Runs | Win rate (95% CI) | W / L | Median end tick | Median win tick | Victory types | Defeat causes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| hardware | strategy | 200 | 28.0% (22.2%–34.6%) | 56 / 144 | 3495 (2044) | 3075 (2036) | legacy 56 | timeout 144 |
| platform | strategy | 200 | 37.0% (30.6%–43.9%) | 74 / 126 | 3495 (2044) | 2895 (2033) | legacy 74 | timeout 126 |
| saas | strategy | 200 | 28.5% (22.7%–35.1%) | 57 / 143 | 3495 (2044) | 3378 (2042) | marketCap 56, dominance 1 | timeout 141, bankruptcy 2 |
| moonshot | strategy | 200 | 30.5% (24.5%–37.2%) | 61 / 139 | 3495 (2044) | 2972 (2034) | dominance 29, moonshot 24, legacy 8 | timeout 139 |

- **hardware** — Hardware vertical: Kit computer → PC → console → smartphone → robotics; aims for Dominance (hardware_premium | hardware_mass).
- **platform** — Platform + ads: OS → browser → search + ads → app store / social → foundation model; aims for Legacy (platform_ads).
- **saas** — Enterprise SaaS: Dev tools → business DB / office → network gear → SaaS + cloud → enterprise AI; aims for Market Cap.
- **moonshot** — AI moonshot: Dev tools → search (data) → cloud → foundation model → a victory moonshot (ai_agi | ai_scale_fusion | quantum_hardware).

## Victory paths

| Path | Wins | Median win tick | Winning bots |
| --- | ---: | ---: | --- |
| dominance | 30 | 2918 (2033) | moonshot 29, saas 1 |
| legacy | 138 | 2915 (2033) | platform 74, hardware 56, moonshot 8 |
| marketCap | 56 | 3383 (2042) | saas 56 |
| moonshot | 24 | 3166 (2038) | moonshot 24 |

## Market cap held for a Market Cap hold

Per run, the highest company value held for 13 consecutive public weeks in era 6+ (`marketCapHeld13`; to the end of the run, or the win). "≥ threshold" counts finished runs at or above the run's bar: today's $61,000,000,000,000 × this difficulty's marketCapBarMult 0.75, lowered by the run's banked Market Cap milestones (M27 §1.1 victoryBars).

| Bot | Runs with a hold | Median | p25 | p75 | ≥ threshold |
| --- | ---: | ---: | ---: | ---: | ---: |
| hardware | 192 | $6,000,531,667,886 | $4,229,668,226,064 | $7,817,599,923,997 | 0 (0.0%) |
| platform | 200 | $12,180,752,253,957 | $10,631,573,054,971 | $14,495,969,511,475 | 0 (0.0%) |
| saas | 198 | $38,731,668,561,316 | $33,367,522,771,537 | $43,073,776,670,934 | 56 (28.0%) |
| moonshot | 200 | $25,992,682,438,301 | $20,049,597,382,787 | $30,567,014,297,663 | 0 (0.0%) |

## Milestone calibration (M27 §1 pass 0)

Era milestone metrics per bot (claims on: re-run with `--shadow-milestones` to calibrate). "End" = the median metric at the last week of the era over runs that finished it (n, p25–p75); "held" = the median best value held 13 weeks in a row within the era; "met" = runs whose milestone was met by the end (met or claimed). Targets are set at the calibration bot's end-of-era median (§1.6), so about half its runs earn each one.

### marketCap (target now — / 2.400 / 6.500)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.306 (n 200; 0.266–0.366) | 0.379 | 0 (0%) | 0.709 (n 200; 0.581–0.846) | 5.920 | 197 (99%) | 0.838 (n 200; 0.669–0.987) | 5.963 | 68 (34%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.957 (n 200; 0.715–1.168) | 1.650 | 14 (7%) | 0.731 (n 200; 0.618–0.826) | 2.360 | 0 (0%) |
| **saas** (calibrates) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 1.436 (n 198; 1.238–1.687) | 4.114 | 189 (95%) | 2.362 (n 198; 2.002–2.655) | 11.5 | 185 (93%) |
| moonshot | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.485 (n 200; 0.258–0.838) | 1.261 | 45 (23%) | 0.804 (n 200; 0.530–1.331) | 2.098 | 9 (5%) |

### dominance (target now 1.000 / 1.000 / 2.000)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **hardware** (calibrates) | 0.000 (n 200; 0.000–0.000) | 0.000 | 18 (9%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 82 (41%) | 0.000 (n 200; 0.000–0.000) | 2.000 | 139 (70%) |
| platform | 0.000 (n 200; 0.000–0.000) | 0.000 | 16 (8%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 2 (1%) |
| saas | 0.000 (n 198; 0.000–0.000) | 0.000 | 8 (4%) | 1.000 (n 198; 1.000–1.000) | 2.000 | 198 (99%) | 0.000 (n 198; 0.000–2.000) | 4.000 | 187 (94%) |
| moonshot | 0.000 (n 200; 0.000–0.000) | 0.000 | 5 (3%) | 1.000 (n 200; 0.000–1.000) | 1.000 | 111 (56%) | 0.000 (n 200; 0.000–0.000) | 1.000 | 10 (5%) |

### legacy (target now 0.400 / 0.850 / 0.270)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 0.000 (n 200; 0.000–0.000) | 0.000 | 22 (11%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 1.201 (n 200; 0.002–1.282) | 1.223 | 160 (80%) |
| **platform** (calibrates) | 0.691 (n 200; 0.532–0.806) | 0.766 | 189 (95%) | 0.158 (n 200; 0.096–0.299) | 0.770 | 61 (31%) | 0.144 (n 200; 0.080–0.223) | 0.231 | 78 (39%) |
| saas | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 198; 0.000–0.000) | 0.000 | 0 (0%) |
| moonshot | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) | 0.000 (n 200; 0.000–0.000) | 0.000 | 0 (0%) |

### moonshot (target now 4.800 / 5.700 / 6.900)

| Bot | Era 2 end | Era 2 held | Era 2 met | Era 3 end | Era 3 held | Era 3 met | Era 4 end | Era 4 held | Era 4 met |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 7.743 (n 200; 6.944–8.541) | 7.610 | 200 (100%) | 6.618 (n 200; 6.101–7.049) | 7.655 | 198 (99%) | 6.246 (n 200; 5.392–7.942) | 8.783 | 197 (99%) |
| platform | 6.518 (n 200; 5.583–7.142) | 6.860 | 197 (99%) | 6.240 (n 200; 5.847–6.616) | 8.494 | 200 (100%) | 6.196 (n 200; 5.848–7.208) | 10.9 | 200 (100%) |
| saas | 5.460 (n 198; 4.761–6.144) | 5.739 | 161 (81%) | 5.463 (n 198; 5.181–5.715) | 7.291 | 186 (93%) | 7.310 (n 198; 6.918–7.775) | 11.1 | 198 (99%) |
| **moonshot** (calibrates) | 3.914 (n 200; 3.427–4.602) | 5.163 | 132 (66%) | 7.908 (n 200; 7.531–8.328) | 8.274 | 200 (100%) | 10.0 (n 200; 9.711–10.4) | 14.7 | 200 (100%) |

### Suggested targets (calibration bot medians)

| Path | Bot | Era 2 | Era 3 | Era 4 | Current targets |
| --- | --- | ---: | ---: | ---: | --- |
| marketCap | saas | 0.000 | 1.436 | 2.362 | — / 2.400 / 6.500 |
| dominance | hardware | 0.000 | 0.000 | 0.000 | 1.000 / 1.000 / 2.000 |
| legacy | platform | 0.691 | 0.158 | 0.144 | 0.400 / 0.850 / 0.270 |
| moonshot | moonshot | 3.914 | 7.908 | 10.0 | 4.800 / 5.700 / 6.900 |

## Legacy ecosystem at the win

Third-party (rival) live products on the winner's live platforms at the Legacy win tick. "Material" = at least 10% of the third-party revenue; "top share" = the biggest one's share; "owners" = distinct rival companies. The Legacy hold on this difficulty is 226 weeks (victory.legacy.holdWeeks 156 × legacyBarMult 1.45), before banked Legacy milestones (victoryBars); its third-party bars are 75.5% (integrated 69.4%; minThirdParty × legacyThirdPartyMult 1.02).

| Bot | Legacy wins | Median products | Wins with ≥ 2 products | Median material | Wins with ≥ 2 material | Median top share | Wins with ≥ 2 owners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hardware | 56 | 10 | 53 (95%) | 4 | 52 (93%) | 21% | 52 (93%) |
| moonshot | 8 | 3 | 8 (100%) | 2.5 | 8 (100%) | 53% | 8 (100%) |
| platform | 74 | 8 | 74 (100%) | 2 | 55 (74%) | 43% | 69 (93%) |

## Doctrine splits (strategy bots)

Win rate of each strategy bot split by its Integration doctrine, then by Integration × Platform Governance. Runs that skipped a group are listed as "none".

| Bot | Doctrines | Runs | Wins | Win rate | Victory types | Median win tick |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| hardware | Platform Ecosystem | 95 | 35 | 36.8% | legacy 35 | 3211 (2039) |
| hardware | Platform Ecosystem × Open Platform | 51 | 21 | 41.2% | legacy 21 | 3235 (2040) |
| hardware | Platform Ecosystem × Walled Garden | 44 | 14 | 31.8% | legacy 14 | 3128 (2037) |
| hardware | Vertical Integration | 105 | 21 | 20.0% | legacy 21 | 2824 (2032) |
| hardware | Vertical Integration × Open Platform | 49 | 17 | 34.7% | legacy 17 | 2872 (2033) |
| hardware | Vertical Integration × Walled Garden | 56 | 4 | 7.1% | legacy 4 | 2453 (2025) |
| platform | Platform Ecosystem | 200 | 74 | 37.0% | legacy 74 | 2895 (2033) |
| platform | Platform Ecosystem × Open Platform | 177 | 66 | 37.3% | legacy 66 | 2900 (2033) |
| platform | Platform Ecosystem × Walled Garden | 23 | 8 | 34.8% | legacy 8 | 2813 (2031) |
| saas | Platform Ecosystem | 152 | 39 | 25.7% | marketCap 38, dominance 1 | 3365 (2042) |
| saas | Platform Ecosystem × Open Platform | 19 | 8 | 42.1% | marketCap 8 | 3370 (2042) |
| saas | Platform Ecosystem × Walled Garden | 57 | 12 | 21.1% | marketCap 12 | 3372 (2042) |
| saas | Platform Ecosystem × none | 76 | 19 | 25.0% | marketCap 18, dominance 1 | 3360 (2042) |
| saas | Vertical Integration | 46 | 18 | 39.1% | marketCap 18 | 3422 (2043) |
| saas | Vertical Integration × Open Platform | 11 | 4 | 36.4% | marketCap 4 | 3391 (2042) |
| saas | Vertical Integration × Walled Garden | 17 | 7 | 41.2% | marketCap 7 | 3352 (2042) |
| saas | Vertical Integration × none | 18 | 7 | 38.9% | marketCap 7 | 3469 (2044) |
| saas | none | 2 | 0 | 0.0% | — | — |
| saas | none × none | 2 | 0 | 0.0% | — | — |
| moonshot | Platform Ecosystem | 113 | 32 | 28.3% | dominance 18, moonshot 13, legacy 1 | 3026 (2035) |
| moonshot | Platform Ecosystem × Open Platform | 49 | 14 | 28.6% | dominance 7, moonshot 7 | 3039 (2036) |
| moonshot | Platform Ecosystem × Walled Garden | 31 | 11 | 35.5% | dominance 6, moonshot 4, legacy 1 | 3057 (2036) |
| moonshot | Platform Ecosystem × none | 33 | 7 | 21.2% | dominance 5, moonshot 2 | 2825 (2032) |
| moonshot | Vertical Integration | 87 | 29 | 33.3% | dominance 11, moonshot 11, legacy 7 | 2909 (2033) |
| moonshot | Vertical Integration × Open Platform | 42 | 18 | 42.9% | dominance 8, moonshot 6, legacy 4 | 2836 (2032) |
| moonshot | Vertical Integration × Walled Garden | 17 | 3 | 17.6% | dominance 2, moonshot 1 | 2990 (2035) |
| moonshot | Vertical Integration × none | 28 | 8 | 28.6% | moonshot 4, legacy 3, dominance 1 | 2922 (2034) |

## Causes of defeat

| Bot | bankruptcy | timeout | Bankrupt before tick 1000 (share of finished runs, median tick) | Of those, hosted fill < 0.5 in the last 26 wk |
| --- | ---: | ---: | ---: | ---: |
| hardware | — | 144 (100%) | — | — |
| platform | — | 126 (100%) | — | — |
| saas | 2 (1%) | 141 (99%) | 2 (1.0%, 523 (1988)) | 0 (0%) |
| moonshot | — | 139 (100%) | — | — |

## Doctrine picks

Cell = share of the bot's **wins** that chose the doctrine (share of **all** its runs in parentheses). Requirement: some winning strategy bot ≥ 10% for every doctrine.

| Group | Doctrine | hardware | platform | saas | moonshot |
| --- | --- | ---: | ---: | ---: | ---: |
| Licensing | Open Source (`sw_open_source`) | 0% (0%) | 69% (71%) | 23% (17%) | 38% (33%) |
| Licensing | Proprietary Moat (`sw_proprietary_moat`) | 100% (100%) | 31% (30%) | 77% (83%) | 62% (67%) |
| Velocity | Move Fast (`ds_move_fast`) | 39% (55%) | 86% (83%) | 0% (7%) | 26% (42%) |
| Velocity | Five Nines (`ds_five_nines`) | 61% (45%) | 14% (17%) | 100% (94%) | 74% (58%) |
| Talent | Hire Stars (`nw_hire_stars`) | 13% (10%) | 19% (14%) | 67% (53%) | 79% (82%) |
| Talent | Grow Talent (`nw_grow_talent`) | 70% (70%) | 19% (21%) | 33% (36%) | 21% (18%) |
| Talent | Mercenaries (`nw_mercenaries`) | 18% (21%) | 62% (65%) | 0% (12%) | 0% (0%) |
| Integration | Vertical Integration (`hw_vertical_integration`) | 38% (53%) | 0% (0%) | 32% (23%) | 48% (44%) |
| Integration | Platform Ecosystem (`hw_platform_ecosystem`) | 63% (48%) | 100% (100%) | 68% (76%) | 52% (56%) |
| Culture | Hustle (`nw_hustle`) | 34% (42%) | 70% (66%) | 11% (11%) | 43% (39%) |
| Culture | Sustainable Pace (`nw_sustainable_pace`) | 66% (58%) | 30% (34%) | 89% (89%) | 57% (62%) |
| Go-to-Market | Product-Led Growth (`sw_product_led`) | 75% (76%) | 100% (100%) | 19% (21%) | 33% (38%) |
| Go-to-Market | Enterprise Sales Machine (`sw_enterprise_sales`) | 25% (25%) | 0% (0%) | 81% (79%) | 67% (63%) |
| Pricing | Premium (`ds_premium`) | 38% (55%) | 0% (0%) | 63% (59%) | 44% (47%) |
| Pricing | Mass Market (`ds_mass_market`) | 63% (45%) | 20% (17%) | 16% (15%) | 0% (0%) |
| Pricing | Freemium-First (`ds_freemium_first`) | 0% (0%) | 80% (83%) | 21% (25%) | 56% (54%) |
| R&D | Blue-Sky Lab (`ai_blue_sky_lab`) | 0% (0%) | 11% (13%) | 21% (10%) | 84% (81%) |
| R&D | Applied Engineering (`ai_applied_engineering`) | 100% (100%) | 89% (88%) | 79% (91%) | 16% (19%) |
| Capital | Bootstrapped (`ai_bootstrapped`) | 48% (51%) | 0% (0%) | 63% (69%) | 26% (27%) |
| Capital | Blitzscale (`ai_blitzscale`) | 52% (50%) | 100% (100%) | 37% (31%) | 74% (73%) |
| Data | Data Maximalism (`ai_data_maximalism`) | 0% (0%) | 100% (100%) | 0% (0%) | 64% (61%) |
| Data | Privacy First (`ai_privacy_first`) | 73% (71%) | 0% (0%) | 100% (99%) | 36% (39%) |
| Silicon | Custom Silicon (`hw_custom_silicon`) | 61% (52%) | 0% (0%) | 23% (21%) | 85% (88%) |
| Silicon | Commodity Parts (`hw_commodity_parts`) | 39% (48%) | 59% (57%) | 23% (35%) | 15% (13%) |
| Infrastructure | Own the Metal (`nw_own_the_metal`) | 52% (48%) | 8% (10%) | 9% (10%) | 93% (90%) |
| Infrastructure | Asset-Light (`nw_asset_light`) | 38% (47%) | 92% (91%) | 91% (90%) | 7% (10%) |
| Platform Governance | Walled Garden (`sw_walled_garden`) | 32% (50%) | 11% (12%) | 33% (37%) | 23% (24%) |
| Platform Governance | Open Platform (`sw_open_platform`) | 68% (50%) | 89% (89%) | 21% (15%) | 52% (46%) |
| AI Posture | Safety-First (`ai_safety_first`) | 0% (0%) | 5% (10%) | 72% (78%) | 39% (53%) |
| AI Posture | Race to Scale (`ai_race_to_scale`) | 0% (0%) | 68% (81%) | 28% (21%) | 61% (48%) |
| Customer Service | Ticket Factory (`ds_ticket_factory`) | 57% (55%) | 86% (84%) | 14% (11%) | 43% (41%) |
| Customer Service | Customer Success (`ds_customer_success`) | 43% (46%) | 14% (17%) | 86% (88%) | 57% (60%) |
| Architecture | Monolith (`sw_monolith`) | 68% (69%) | 47% (42%) | 12% (16%) | 46% (54%) |
| Architecture | Modular Services (`sw_modular_services`) | 32% (32%) | 53% (58%) | 88% (83%) | 54% (47%) |
| Design Ethos | Craft (`ds_craft`) | 89% (81%) | 11% (10%) | 54% (47%) | 36% (42%) |
| Design Ethos | Data-Driven Design (`ds_data_driven`) | 11% (20%) | 89% (90%) | 46% (53%) | 64% (59%) |
| Manufacturing | Volume Fabs (`hw_volume_fabs`) | 43% (53%) | 59% (53%) | 0% (0%) | 49% (39%) |
| Manufacturing | Precision Lines (`hw_precision_lines`) | 57% (47%) | 0% (0%) | 65% (58%) | 51% (62%) |
| Security Posture | Defense in Depth (`nw_defense_in_depth`) | 0% (17%) | 22% (23%) | 84% (85%) | 51% (53%) |
| Security Posture | Ship and Patch (`nw_ship_and_patch`) | 0% (13%) | 66% (73%) | 16% (14%) | 49% (48%) |
| Automation Policy | Augment Workers (`ai_augment_workers`) | 0% (0%) | 23% (37%) | 39% (25%) | 21% (23%) |
| Automation Policy | Automate Roles (`ai_automate_roles`) | 0% (0%) | 22% (42%) | 18% (8%) | 66% (66%) |

## Doctrine lift (carrier bots)

Carrier = the strategy bot most likely to draw the doctrine (bots.md §4). Lift = share of the carrier's wins that own it ÷ share of its runs that own it (< 1: the doctrine costs wins; the tuning lever is the doctrine's own modifiers).

| Doctrine | Carrier (draw p) | Runs that own it | Wins that own it | Lift |
| --- | --- | ---: | ---: | ---: |
| Open Source (`sw_open_source`) | platform (0.70) | 71% | 69% | 0.98 |
| Proprietary Moat (`sw_proprietary_moat`) | hardware (1.00) | 100% | 100% | 1.00 |
| Move Fast (`ds_move_fast`) | platform (0.80) | 83% | 86% | 1.04 |
| Five Nines (`ds_five_nines`) | saas (0.90) | 94% | 100% | 1.07 |
| Hire Stars (`nw_hire_stars`) | moonshot (0.80) | 82% | 79% | 0.96 |
| Grow Talent (`nw_grow_talent`) | hardware (0.70) | 70% | 70% | 1.00 |
| Mercenaries (`nw_mercenaries`) | platform (0.70) | 65% | 62% | 0.96 |
| Vertical Integration (`hw_vertical_integration`) | hardware (0.50) | 53% | 38% | 0.71 |
| Platform Ecosystem (`hw_platform_ecosystem`) | platform (1.00) | 100% | 100% | 1.00 |
| Hustle (`nw_hustle`) | platform (0.70) | 66% | 70% | 1.06 |
| Sustainable Pace (`nw_sustainable_pace`) | saas (0.90) | 89% | 89% | 1.01 |
| Product-Led Growth (`sw_product_led`) | platform (1.00) | 100% | 100% | 1.00 |
| Enterprise Sales Machine (`sw_enterprise_sales`) | saas (0.80) | 79% | 81% | 1.03 |
| Premium (`ds_premium`) | saas (0.60) | 59% | 63% | 1.07 |
| Mass Market (`ds_mass_market`) | hardware (0.50) | 45% | 63% | 1.39 |
| Freemium-First (`ds_freemium_first`) | platform (0.80) | 83% | 80% | 0.96 |
| Blue-Sky Lab (`ai_blue_sky_lab`) | moonshot (0.75) | 81% | 84% | 1.03 |
| Applied Engineering (`ai_applied_engineering`) | hardware (1.00) | 100% | 100% | 1.00 |
| Bootstrapped (`ai_bootstrapped`) | saas (0.70) | 69% | 63% | 0.92 |
| Blitzscale (`ai_blitzscale`) | platform (1.00) | 100% | 100% | 1.00 |
| Data Maximalism (`ai_data_maximalism`) | platform (1.00) | 100% | 100% | 1.00 |
| Privacy First (`ai_privacy_first`) | saas (1.00) | 99% | 100% | 1.01 |
| Custom Silicon (`hw_custom_silicon`) | moonshot (0.80) | 88% | 85% | 0.97 |
| Commodity Parts (`hw_commodity_parts`) | platform (0.60) | 57% | 59% | 1.04 |
| Own the Metal (`nw_own_the_metal`) | moonshot (0.90) | 90% | 93% | 1.04 |
| Asset-Light (`nw_asset_light`) | platform (0.90) | 91% | 92% | 1.02 |
| Walled Garden (`sw_walled_garden`) | hardware (0.50) | 50% | 32% | 0.64 |
| Open Platform (`sw_open_platform`) | platform (0.90) | 89% | 89% | 1.01 |
| Safety-First (`ai_safety_first`) | saas (0.80) | 78% | 72% | 0.92 |
| Race to Scale (`ai_race_to_scale`) | platform (0.90) | 81% | 68% | 0.84 |
| Ticket Factory (`ds_ticket_factory`) | platform (0.80) | 84% | 86% | 1.04 |
| Customer Success (`ds_customer_success`) | saas (0.90) | 88% | 86% | 0.98 |
| Monolith (`sw_monolith`) | hardware (0.70) | 69% | 68% | 0.99 |
| Modular Services (`sw_modular_services`) | saas (0.80) | 83% | 88% | 1.06 |
| Craft (`ds_craft`) | hardware (0.80) | 81% | 89% | 1.11 |
| Data-Driven Design (`ds_data_driven`) | platform (0.90) | 90% | 89% | 0.99 |
| Volume Fabs (`hw_volume_fabs`) | hardware (0.60) | 53% | 43% | 0.81 |
| Precision Lines (`hw_precision_lines`) | saas (0.60) | 58% | 65% | 1.12 |
| Defense in Depth (`nw_defense_in_depth`) | saas (0.90) | 85% | 84% | 1.00 |
| Ship and Patch (`nw_ship_and_patch`) | platform (0.80) | 73% | 66% | 0.91 |
| Augment Workers (`ai_augment_workers`) | saas (0.70) | 25% | 39% | 1.58 |
| Automate Roles (`ai_automate_roles`) | moonshot (0.70) | 66% | 66% | 1.00 |

## Degenerate-play watch

Flagged **winning** runs per pattern (WARN at ≥ 10% of a bot's wins). Any probe winning ≥ 5% on Hard fails "No single dominant strategy".

| Pattern | Flag a winning run when | Probe | hardware | platform | saas | moonshot |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Never-hire / garage forever | peakStaff ≤ 4 or peakFulfillmentStaff = 0 | probe-garage | 0/56 | 0/74 | 0/57 | 0/61 |
| Ignore the tree | purchasedCount < 25, or acquiredNodes > 0.5 × purchasedCount | probe-notree | 0/56 | 0/74 | 0/57 | 0/61 |
| Research everything | purchasedCount > 121 | naive | 56/56 **WARN** | 69/74 **WARN** | 57/57 **WARN** | 61/61 **WARN** |
| Single-product spam | medianProductLifeWeeks < 26 ∧ (maxLiveProducts ≥ 15 or launches/year ≥ 5) | probe-spam | 0/56 | 0/74 | 0/57 | 0/61 |
| Infinite money loops | financingInflow > 5 × max(1, operatingProfitCum), loansTaken > 20, or termSheetRequests > runWeeks/13 | probe-money | 0/56 | 0/74 | 0/57 | 0/61 |
| Pumping / churn | marketCap win with valuation/revenue > 30; priceChangesMaxPerYear > 26; fires/hires > 0.5 | — | 0/56 | 0/74 | 0/57 | 0/61 |

No probes in this run (add `--bots probes` or `--bots all`).

- WARN hardware: 100% of wins flagged "Research everything"
- WARN platform: 93% of wins flagged "Research everything"
- WARN saas: 100% of wins flagged "Research everything"
- WARN moonshot: 100% of wins flagged "Research everything"

## Weak-bot alarm (Normal vs Hard)

WARN when a strategy bot wins < 35% on Normal or not ≥ its Hard rate + 10 pp: inspect the bot before tuning BALANCE. Rates come from this run and the last saved run at the other difficulty (`balance-normal.json` / `balance-hard.json`).

No strategy-bot rates saved yet.

## Strategy variants

| Bot | Tag | Value | Runs | Wins | Win rate |
| --- | --- | --- | ---: | ---: | ---: |
| hardware | archetype | hardware_mass | 90 | 35 | 38.9% |
| hardware | archetype | hardware_premium | 110 | 21 | 19.1% |
| hardware | path | dominance | 9 | 9 | 100.0% |
| hardware | path | marketCap | 191 | 47 | 24.6% |
| hardware | pivoted | no | 9 | 9 | 100.0% |
| hardware | pivoted | yes | 191 | 47 | 24.6% |
| platform | archetype | platform_ads | 200 | 74 | 37.0% |
| platform | path | legacy | 32 | 32 | 100.0% |
| platform | path | marketCap | 168 | 42 | 25.0% |
| platform | pivoted | no | 32 | 32 | 100.0% |
| platform | pivoted | yes | 168 | 42 | 25.0% |
| saas | archetype | enterprise_saas | 200 | 57 | 28.5% |
| saas | path | legacy | 198 | 57 | 28.8% |
| saas | path | marketCap | 2 | 0 | 0.0% |
| saas | pivoted | no | 2 | 0 | 0.0% |
| saas | pivoted | yes | 198 | 57 | 28.8% |
| moonshot | archetype | ai_agi | 89 | 30 | 33.7% |
| moonshot | archetype | ai_scale_fusion | 62 | 23 | 37.1% |
| moonshot | archetype | quantum_hardware | 49 | 8 | 16.3% |
| moonshot | path | marketCap | 196 | 57 | 29.1% |
| moonshot | path | moonshot | 4 | 4 | 100.0% |
| moonshot | pivoted | no | 4 | 4 | 100.0% |
| moonshot | pivoted | yes | 196 | 57 | 29.1% |

## Events

Events that became pending (random, anchored, rival/finance-triggered). Per-year rates are pooled over runs (Σ events ÷ Σ game years). Scheduled = earnings_call (quarterly while public); every column after it excludes them. "Max share" is the largest single event's share of a run's other events (runs with ≥ 20): median run / worst run. Targets: ~3–6 events a year, no event above ~10% of a run, patent suits and poaching each < ~0.5 a year.

| Bot | All events/yr | Scheduled/yr | Other events/yr | Other, median run /yr | Max share (median / worst) | patent_suit/yr | star_poached/yr | Top 5 other (share, per year) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| hardware | 6.14 | 3.05 | 3.08 | 3.08 | 10% / 16% | 0.09 | 0.32 | star_poached 10% (0.32/yr), viral_hit 5% (0.16/yr), critical_bug 5% (0.14/yr), hiring_fair 4% (0.13/yr), supplier_shortage 4% (0.12/yr) |
| platform | 6.24 | 2.85 | 3.39 | 3.39 | 9% / 13% | 0.04 | 0.30 | star_poached 9% (0.30/yr), outage_minor 5% (0.18/yr), critical_bug 4% (0.15/yr), viral_hit 4% (0.14/yr), security_breach 4% (0.14/yr) |
| saas | 6.09 | 2.83 | 3.26 | 3.26 | 9% / 14% | 0.02 | 0.29 | star_poached 9% (0.29/yr), critical_bug 5% (0.15/yr), viral_hit 5% (0.15/yr), hiring_fair 4% (0.13/yr), platform_policy_change 4% (0.13/yr) |
| moonshot | 5.99 | 2.65 | 3.34 | 3.33 | 9% / 14% | 0.02 | 0.28 | star_poached 8% (0.28/yr), outage_minor 6% (0.22/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.14/yr), outage_major 4% (0.13/yr) |
| all bots | 6.12 | 2.85 | 3.27 | 3.29 | 9% / 16% | 0.04 | 0.30 | star_poached 9% (0.30/yr), critical_bug 5% (0.15/yr), viral_hit 4% (0.15/yr), outage_minor 4% (0.13/yr), hiring_fair 4% (0.12/yr) |

## Milestones

Median tick (year) among runs that reached it · share of runs that did.

| Bot | First hire | First product | First $1M revenue | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | Peak staff | Peak annual revenue | Peak valuation | Final cash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hardware | 0 (1978) · 100% | 4 (1978) · 100% | 121 (1980) · 100% | 260 (1982) · 100% | 931 (1995) · 100% | 1514 (2007) · 100% | 2032 (2016) · 100% | 2585 (2027) · 97% | 400 | $364,815,827,203 | $6,243,958,132,890 | $4,297,812,520,469 |
| platform | 0 (1978) · 100% | 2 (1978) · 100% | 68 (1979) · 100% | 260 (1982) · 100% | 899 (1995) · 100% | 1356 (2003) · 100% | 1856 (2013) · 100% | 2484 (2025) · 100% | 400 | $849,108,425,410 | $13,494,341,507,598 | $9,678,924,469,433 |
| saas | 0 (1978) · 100% | 2 (1978) · 100% | 194 (1981) · 100% | 260 (1982) · 100% | 912 (1995) · 99% | 1464 (2006) · 99% | 2021 (2016) · 99% | 2491 (2025) · 99% | 400 | $2,191,229,828,938 | $40,688,627,470,342 | $26,542,863,503,080 |
| moonshot | 0 (1978) · 100% | 2 (1978) · 100% | 172 (1981) · 100% | 260 (1982) · 100% | 911 (1995) · 100% | 1360 (2004) · 100% | 1830 (2013) · 100% | 2295 (2021) · 100% | 400 | $1,810,925,398,855 | $27,803,083,302,442 | $23,028,463,495,574 |

Peak staff, revenue, valuation and final cash are medians over runs. Valuation shows — until the finance system exposes one.

## Bot action hygiene

Actions the sim rejected (a bot returning invalid actions is a bot bug or API drift).

| Bot | Dispatched | Rejected | Rejected by type |
| --- | ---: | ---: | --- |
| hardware | 7530295 | 0 | — |
| platform | 6144076 | 0 | — |
| saas | 7720270 | 0 | — |
| moonshot | 5663197 | 0 | — |

## Timing (wall clock; varies between machines and runs)

800 games, 2681734 ticks in 1823.6 s on 4 worker(s) → 2279.5 ms of wall time per game, 1471 ticks/s overall.

| Bot | Mean ms/game | Median | p95 | ms per 1k ticks |
| --- | ---: | ---: | ---: | ---: |
| hardware | 10830.1 | 9719.3 | 17363.5 | 3228.2 |
| platform | 7308.5 | 7555.6 | 8828.7 | 2222.6 |
| saas | 9570.0 | 9915.2 | 12631.7 | 2791.9 |
| moonshot | 8677.0 | 8441.9 | 11985.3 | 2599.6 |

