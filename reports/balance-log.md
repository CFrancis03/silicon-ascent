# Balance log

One entry per tuning pass: what changed, why, and the result. Earlier milestones (M15-E to M17) are recorded in
`docs/specs/victory.md` §9–§11 and `docs/PROGRESS.md`.

## M18: mobile-era ecosystem (branch `m18/mobile-ecosystem`)

All passes: `npm run balance -- --runs 80 --difficulty hard --seed 1 --bots hardware,platform,saas,moonshot`
(strategy bots only; the baselines and probes are covered by the final 200-run gate). Columns: win % (Legacy
median win tick); "tp" = third-party products on the winner's platforms at a hardware Legacy win.

| Pass | Change | Why | HW | PL | SA | AI | Spread | HW Legacy wins with ≥ 2 owners |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | baseline (release/v1, 3aed53d) | | 41.3 (2,504) | 37.5 (3,300) | 40.0 | 42.5 | 5.0 | 27/33 (≥ 2 products 33/33) |
| 1 | rival smartphones: new-category rotation (rivals.md §3.6 b′), phone-first Titan/FF priorities, Titan/FF networking share .2 | no rival phone before ~2,600, so app stores had no mobile host in era 5 | 32.5 (2,475) | 68.8 (2,971) | 43.8 | 56.3 | 36.3 | (≥ 2 products 26/26) |
| 2 | + split host choice: rival products spread over host families ∝ score², fixed per-product draw (market.md §5.7 draft) | broaden the hardware ecosystem | 16.3 (2,489) | 78.8 (2,915) | 48.8 | 50.0 | 62.5 | 9/13 |
| 3 | split host reverted; `legacy.share` .65 → .6, `minThirdParty` .6 → .7 | HW fails on share; PL's peak third-party share (.75) is below HW's (.91) | 33.8 (2,485) | 61.3 (2,942) | 43.8 | 57.5 | 27.5 | 23/27 |
| 4 | `minThirdParty` .7 → .78 | PL is now the outlier; its third-party share peaks lower than HW's | 31.3 (2,485) | 35.0 (2,604) | 43.8 | 57.5 | 26.3 | 21/25 |
| 5 | `minThirdParty` .74; Vertical Integration `platformAttract` ×.6 → ×.75 (data) | make VI hardware viable (prem+VI 0/21) | 21.3 (2,488) | 48.8 (2,892) | 51.3 | 52.5 | 31.3 | 12/17 |
| 6 | VI attract back to ×.6; rotation limited to hardware categories (`rotate.kinds`); HW bot Integration draw VI/PE .4/.6 → .2/.8 (bots.md §4); `minThirdParty` .74 | VI ×.75 also made Titan phone families better hosts (HW fell); software rotation sent Incumbent SaaS apps to the AI bot's cloud; HW VI arms win 7% vs PE 56% | 40.0 (2,504) | 40.0 (2,840) | 53.8 | 53.8 | 13.8 | 27/32 |
| 7 | `minThirdParty` .72; `marketCap.threshold` 7.0e13 → 7.4e13; `moonshot.chanceAdd` −.22 → −.26 | PL's third-party share is its binding condition; SaaS and AI above the pack | 40.0 (2,504) | 46.3 (2,849) | 41.3 | 57.5 | 17.5 | 27/32 |
| 8 | `minEcosystem` 1.7e11 → 1.55e11, `holdWeeks` 143 → 150; `marketCap.threshold` 7.2e13; `moonshot.costMult` 1.7 → 1.75 | HW lost runs fail on the ecosystem bar (peak $148B/yr); the hold keeps its median above 2,450 | 41.3 (2,491) | 46.3 (2,845) | 50.0 | 55.0 | 13.8 | 28/33 |
| 9 | `legacy.share` .6 → .68, `holdWeeks` 156, `minEcosystem` 1.45e11 | the AI bot's incidental Legacy (cloud + foundation-model hosting, third-party share ~1.0) is cut by the share term; HW and PL fail on other terms | 42.5 (2,484) | 46.3 (2,848) | 50.0 | 47.5 | 7.5 | 28/34 (≥ 2 products 34/34) |

**Gate** (`npm run balance -- --runs 200 --difficulty hard`, seed 1, at 3ec4971, rules hash 252a800b300a84a6, fingerprint
8a58bf619e5ad37f): 6/6 PASS. Hardware 45.5% (Legacy median 2,468), platform 48.5% (Legacy 2,858), SaaS 52.0%,
AI 48.5%; spread 6.5 pp. Hardware Legacy wins: ≥ 2 third-party products 91/91, ≥ 2 material 89/91, ≥ 2 rival owners
78/91. Random 0%, naive 0%, probes ≤ 3% (poach).

## M19: Vertical Integration route (branch `m19/vertical-integration`)

Diagnosis and passes: `npm run balance -- --runs 80 --difficulty hard --seed 1` with the bots named per row (HW = hardware
only; PE arms are deterministic and unchanged by a VI-only rule, so HW-only runs measure the VI arm). VI / PE = the
hardware bot's win rate split by its Integration draw (new report table "Doctrine splits"). Offline counterfactuals
re-apply a candidate rule to the weekly Legacy trackers of traced runs (`tools/balance/trace-legacy.ts` and a scratch
what-if tracer); they can only test *easier* rules, since won runs stop at the win.

| Pass | Change | Why | Bots | HW | VI | PE | PL | SA | AI | Spread |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | HW Integration draw .2/.8 → .5/.5 (M18 rules) | exercise VI; diagnosis | HW | 31.3 | 16.0 (8/50) | 56.7 (17/30) | | | | |
| — | offline, 80 traced runs: own-on-own revenue counted in the ecosystem (×0.25–1) | VI losers never meet the ecosystem bar | | | 16 | | | | | |
| — | offline: device (phone/console/PC) sales counted in the platform share (×0.25–1) | VI's strength is devices | | | 16–18 | | | | | |
| — | offline: Dominance (4 segments ≥ 45% for 104 wk) / Market Cap (VI peak value ~$1.1e13 vs $7.2e13) | other routes | | | 1 of 42 lost runs / none | | | | | |
| — | offline: VI share bar .5 (× own credit 0–1) | share is the binding term | | | 30–32 | | | | | |
| 1 | Integrated Legacy: VI share bar .5, first-party weight .5 (victory.md §13) | rule | HW | 40.0 | 30.0 (15/50; OP 13/21, WG 2/29) | 56.7 | | | | |
| 2 | + HW Governance draw conditioned on VI: Open Platform .8 | VI × Walled Garden (attract 0.45) never wins | HW, PL, SA, AI | 43.8 (2,477) | 36.0 (18/50) | 56.7 | 46.3 (2,848) | 50.0 | 50.0 | 6.2 |
| 3 | VI share bar .45 | | HW | 43.8 | 36.0 (no change; reverted) | 56.7 | | | | |
| 4 | first-party weight .5 → 1 | VI losers fail on ecosystem and third-party terms | HW | 46.3 (2,459) | 40.0 (20/50) | 56.7 | | | | |
| 5 | Governance given VI: Open Platform .9 | | HW, PL, SA, AI | 47.5 (2,474) | 42.0 (21/50) | 56.7 | 46.3 (2,848) | 50.0 | 50.0 | 3.7 |
| 6 | 200-run Hard, full harness | gate check | all | 46.5 (2,447) | 39.0 (41/105) | 54.7 (52/95) | 48.5 (2,858) | 52.0 | 53.5 | 7.0 |
| 7 | VI third-party bar .72 → .68 (`integrated.minThirdParty`); offline on pass 6's 200 traced HW runs: .68 → VI 45.7%, .6–.65 → 46.7% | VI −PE gap 15.7 pp > 15; VI losers that held every other term failed on third-party share | HW, AI (200 runs) | 50.0 (2,461) | 45.7 (48/105) | 54.7 | | | 54.0 | |

**Gate** (`npm run balance -- --runs 200 --difficulty hard`, seed 1, at 3bdb838, rules hash 09a45e6e3ee6505b,
fingerprint 8c21afd98b94df54): 6/6 PASS (#3 "marginal": the AI bot's 95% interval reaches 60.8%). Hardware 50.0%
(Legacy 100, median 2,461; VI 45.7% at 2,453, PE 54.7% at 2,465; VI × Open Platform 49.0%, VI × Walled Garden 0/7),
platform 48.5% (Legacy 97 at 2,858), SaaS 52.0% (Market Cap 104 at 3,391), AI 54.0% (Moonshot 61, Legacy 28, Dominance
15, Market Cap 4); spread 5.5 pp. Hardware Legacy wins: ≥ 2 third-party products 94/100, ≥ 2 material 90/100, ≥ 2 rival
owners 79/100. Random 0%, naive 0%, probes ≤ 3.5% (poach). Side effect: the AI bot's Vertical Integration arms (draw .5)
gain Integrated Legacy too: AI Legacy wins 12 → 28 of 200, its VI arms 67.9% vs PE 51.0%.


## M20 — Closed Legacy: a route for Vertical Integration × Walled Garden (victory.md §14)

**Problem.** VI × Walled Garden (`platformAttract` 0.45) never wins a rival's host choice, so Integrated Legacy's
third-party bar was out of reach (0/7 in the M19 gate). The hardware bot avoided the pair (Open Platform .9 after VI).

**Diagnosis** (100 Hard runs of the hardware bot forced into VI × Walled Garden, harness seeds 1/hardware/0–99, M19
rules; a scratch tracer logged every weekly tracker from era 4): 4/100 wins. After Walled Garden lands (~tick 1,950)
the median third-party fraction is 0 for the rest of the run; platform share of hosted revenue 0.42 (1,900) → 0.14
(2,400) → 0.09 (2,600); ecosystem incl. own software $22B/yr (2,000) → $33B (2,400) → $72B (2,800), median peak
$108B vs $145B. Dominance: 5 segments never, ≥ 3 for 104 weeks in 27/100 at a median tick ~1,900. Peak company value
median ~$11T vs $72T. Device share (player ÷ world console + smartphone revenue) 0.56 (1,900) → 0.40 (2,100) → 0.25
(2,300), ~0.22 again in era 6. Same seeds under VI × Open Platform: 32/60 (median 2,475) with the same device decline;
their platform share stays 1.0 until ~2,300 because rivals host there. The AI bot forced into VI × Walled Garden (60
runs): 33/60, device share 0 (it sells no devices).

**Offline counterfactuals** (re-applying candidate rules to the 100 traced runs' weekly trackers; won runs stop at the
win so only easier rules can be tested):

| Candidate (VI × WG only) | HW VI × WG wins | Median win | AI VI × WG (60 runs) |
| --- | ---: | ---: | ---: |
| M19 rules | 4 | 2,472 | 33 |
| drop third-party bar (share .4–.6, ecosystem $60–145B) | 4–19 | 2,255–2,522 | 52–54 |
| Dominance with 3 segments (≥ 45%, 104 wk) | 27 | 1,907 | 51 |
| Dominance with 3 segments (≥ 40%, 104 wk) | 49 | 1,900 | 55 |
| device share ≥ .25 (EMA) + ecosystem ≥ $60B, 156 wk | 43 | 2,785 | 33 (no change) |
| device share ≥ .30 + ecosystem ≥ $40B, 156 wk | 36 | 2,657 | 33 |
| device share ≥ .25 + ecosystem ≥ $80B, 156 wk | 26 | 2,814 | 33 |

Dropping the third-party bar barely helps the hardware arm (share and ecosystem still fail) and would hand the AI
bot's VI × WG arm ~20 extra wins (AI ~+2.7 pp, over the 55% cap). Three-segment Dominance wins two decades too early.
A device-share bar fits the fantasy, has a timing knob (the ecosystem bar grows with the world) and cannot lift a
company that sells no devices.

| Pass | Change | Why | Bots | HW | VI × WG | VI × OP | PE | PL | SA | AI | Spread |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | diagnosis, M19 rules, HW forced VI × WG | | HW | | 4/100 | (32/60 forced OP) | | | | | |
| 1 | Closed Legacy (`legacy.closed`: deviceShare .25, minEcosystem 6e10) + HW Governance given VI .1/.9 → .5/.5 | rule; arm ≥ 30 runs | HW (200) | 51.0 (2,489) | 42.9 (24/56, 2,783) | 53.1 (26/49) | 54.7 (52/95) | | | | |
| 2 | 200-run Hard, full harness | gate | all | 51.0 (2,489) | 42.9 (24/56) | 53.1 | 54.7 | 48.5 (2,858) | 52.0 | 53.5 | 5.0 |

**Gate** (`npm run balance -- --runs 200 --difficulty hard`, seed 1, at 366cf93 (docs-only edits uncommitted), rules hash b0a43b278def0fca, SIM_RULES_REV 6,
fingerprint 1891e876e6af04fe): 6/6 PASS (#3 "marginal": the AI bot's 95% interval reaches 60.3%). Hardware 51.0%
(Legacy 102, median 2,489): VI 50/105 = 47.6% (2,783), PE 52/95 = 54.7% (2,465); VI × Walled Garden 24/56 = 42.9%
(2,783), VI × Open Platform 26/49 = 53.1% (2,706), PE × Walled Garden 16/44 = 36.4%, PE × Open Platform 36/51 =
70.6%. Platform 48.5% (Legacy 97, 2,858), SaaS 52.0% (Market Cap 104, 3,391), AI 53.5% (Moonshot 62, Legacy 26,
Dominance 15, Market Cap 4; its VI × WG arm 11/17, was 12/17, no Legacy wins there now); spread 5.0 pp. Hardware Legacy
wins with ≥ 2 third-party products 82/102 (was 94/100: the closed wins need none, by design). Random 0%, naive 0%,
probes ≤ 4.0% (poach, 8 wins, was 7). One tuning pass; no knob moved after the first gate.
