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

## M22 — Normal and Brutal rebalanced via DIFFICULTY (Hard untouched)

**Baseline** (2026-12-09, 40 runs per strategy bot, seed 1, rules hash b0a43b278def0fca): Normal HW 52.5 / PL 45 / SA
72.5 / AI 52.5 (bankruptcies 5/160); Brutal HW 22.5 / PL 47.5 / SA 10 / AI 30 (SA 25/40 bankrupt at a median tick
~450, AI 8/40 before tick 1,000). Hard (200 runs, fingerprint 1891e876e6af04fe): 51.0 / 48.5 / 52.0 / 53.5, and
already SA 34/200 (17%) and AI 15/200 (7.5%) bankrupt before tick 1,000 (ticks 334–623).

**Diagnosis.**
- *Normal.* Every row was 1, so Normal differed from Hard only in multipliers that the Legacy bots barely feel:
  HW and PL lose by timeout on Legacy bars (third-party fraction for PL, ecosystem $ for HW) and moved < 5 pp between
  Hard and Normal. SaaS gains the most from Normal: fewer early bankruptcies (Hard 17% → Normal 5.5% on 200 runs
  capped at tick 1,000) and Market Cap (an absolute $7.2e13 bar) is reached more often with demand 1 instead of 0.9.
  Knob response at Normal (40–80 runs): research cost lifts SA and AI most (rd 0.8: SA 83%, AI 75%); demand lifts SA
  and HW and lowers PL (1.1: SA 85, HW 65, PL 40); rival competence lifts PL and lowers HW (1.15: PL 70, HW 45);
  rival aggression lifts SA (0.8: SA 75 vs 82–88 at 1).
- *Brutal.* The early crunch is one pattern (trace of SA run 0, seed 2737879727): around year 5–6 the bot holds
  ~$0.7M, hires to its runway target (6 → 28 staff, burn $3k → $30k/week vs revenue $7–13k), raises Seed and Series A,
  then cannot raise Series B in era 2 (investor rep 30–34 < 35, or annual revenue under the era-scaled $960k bar, or
  the 26-week round gap) and is bankrupt at ~tick 370–550. Across the 25 SA bankruptcies the blocker 20 weeks before
  the end was investor rep 12, revenue bar 7, round gap 6. Loosening those gates in a scratch copy (targetMissRep 0;
  Series B rep 25 / $300k) did not help (23/40): the bot spends whatever it raises. What decides survival is revenue
  and rival pressure in years 5–10. Single knobs (40 runs, capped at tick 1,000, SA bankruptcies of 40; base 25):
  funding valuation 1.0 → 20, salary 1.0 → 22, demand 0.9 → 18, demand 1.0 → 17, starting cash ×1/×2/×4 →
  21/27/27, rival count 5 → 20, rival competence 1.15 → 21, rival aggression 1.25 → 24, rival cash 1.2 → 22, research
  1.15 → 19, events 1.2/1.15 → 28, quits/board → 25. Only Normal-like early conditions help: demand + salary + cash +
  funding at 1 → 13; plus rivals at Normal → 7. Since Hard itself loses 17% of SA runs early, "≤ 10% before tick
  1,000" on Brutal cannot come from a Brutal row that is harsher than Hard from week 1.

**New knob** `DifficultyMods.easeInWeeks` (economy.md §9, src/sim/easeIn.ts): the run's market-side knobs (demand,
research cost, rival competence, aggression, cash and count, bad-event and recession chances) hold the Normal row for
the first half of easeInWeeks and move linearly to the difficulty's values by easeInWeeks. 0 = off (Story, Normal,
Hard). The tick, actions and selectors (tech-tree cost breakdown included) all read the eased row.

| Pass | Diff | Change (vs the row before) | Runs | HW | PL | SA | AI | Avg | SA / AI bankrupt < 1,000 |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 0 | N | baseline (all 1) | 40 | 52.5 | 45.0 | 72.5 | 52.5 | 55.6 | 4 / 0 |
| 0 | B | baseline | 40 | 22.5 | 47.5 | 10.0 | 30.0 | 27.5 | 25 / 8 |
| 1 | B | single knobs toward Hard/Normal, capped at tick 1,000 (see diagnosis) | 40 | | | | | | 17–28 / 5–14 |
| 2 | B | ease-in v1 (linear from week 0; demand, rival comp./aggr., bad events, recession) 520 / 780 weeks | 40 | | | | | | 26 / 5, 19 / 7 |
| 3 | B | ease-in v2 (Normal for the first half), 1040 weeks; + salary 1.0, research 1.15 | 40 | 27.5 | 52.5 | 35.0 | 52.5 | 41.9 | 6 / 1 |
| 4 | N | demand 0.9 / rival comp. 1.15 / rival count 6 / demand 1.1 (one at a time) | 40 | 45–65 | 40–70 | 67.5–85 | 47.5–57.5 | | |
| 5 | B | ease also rival cash; ease without rival comp./aggr. (H1: SA 16/60 early) → keep them eased | 60–80 | | | | | | 2–16 |
| 6 | B | late harshness sweeps (B1–J2: demand 0.7–0.78, comp. 1.0–1.5, research 1.15–1.3 not eased) | 60–80 | 23–53 | 35–62 | 10–41 | 33–59 | 27–44 | 2–14 |
| 7 | B | research cost eased too (AI needs a dear late tree, SA a cheap early one): K1 research 1.3 / K2 1.45 | 60 | 36.7 / 23.3 | 45.0 / 38.3 | 28.3 / 15.0 | 41.7 / 40.0 | 37.9 / 29.2 | 4 / 0 |
| 8 | N | research 0.8–0.95 × demand 0.82–0.95 × aggr., funding, recessions, quits (NA–NO) | 60–80 | 45–68 | 50–67 | 72–91 | 49–75 | | SA ≥ 72 whenever AI ≥ 58 |
| 9 | N | salary 0.8–1.2 (P1/P2, Q1/Q2): dearer staff cut SA more than AI; a weighted linear fit over 22 Normal configs picked the next point | 100 | 49–57 | 46–56 | 71–81 | 58–67 | | |
| 10 | N | R: demand 0.85, research 0.85, comp. 1.025, salary 1.2 | 200 | 65.0 | 56.0 | 77.0 | 66.5 | 66.1 | 11 / 11 |
| 11 | N | R2: research 0.875 | 200 | 59.5 | 57.0 | 77.5 | 65.0 | 64.8 | 15 / 13 |
| 12 | N | R3: demand 0.825, recessions 0.6 | 200 | 55.5 | 59.0 | 73.0 | 60.5 | 62.0 | 17 / 16 |
| 13 | N | **R4: rival comp. 1.0 (final Normal)** | 200 | 66.0 | 55.5 | 69.5 | 71.0 | 65.5 | 15 / 11 |
| 14 | B | ease from the Normal row (not from 1), rivalCount eased (6th rival enters late); T1 salary 1.2 / T2 1.05 | 100 | 18.0 / 20.0 | 42.0 / 30.0 | 24.0 / 9.0 | 36.0 / 42.0 | 30.0 / 25.3 | 14 / 6, 13 / 1 |
| 15 | B | early-crunch attribution at T1 (capped, 100 runs): event severity 1 → 9 / 7; quits + board 1 → 14 / 6 (no effect); funding + start cash 1 → 10 / 4; all four → 7 / 6 | 100 | | | | | | |
| 16 | B | V1: event severity 1.2, funding 0.9, start cash 1 | 200 | 28.5 | 43.0 | 21.5 | 38.5 | 32.9 | 21 / 14 |
| 17 | B | V2: event severity 1.1, funding 1.0 | 200 | 27.5 | 40.5 | 16.5 | 46.0 | 32.6 | 16 / 9 |
| 18 | B | **V3: demand 0.8, quits 1.2 (final Brutal)** — demand up and quits down trim the AI bot (it gains from low demand and from churn) | 200 | 26.5 | 40.5 | 22.5 | 37.0 | 31.6 | 16 / 10 |
| 19 | N | R5: start cash 1.2 (restores the ~30-week opening runway that salary 1.2 took away; bots barely feel it) | 200 | 65.5 | 54.0 | 69.5 | 66.5 | 63.9 | 12 / 5 |

Passes 1–9 used 40–100 runs (± 5–8 pp per bot) and, from pass 14 on, ease from the Normal row; the full scratch
outputs are not kept. Pass 10–13 and 16–19 are 200-run runs on the acceptance seed, so the last two are the gates.

**Gates** (seed 1, 200 runs per bot, all bots, at 343b920, rules hash 6bb3d527a1a2114c, SIM_RULES_REV 7):

| Difficulty | HW | PL | SA | AI | Avg | Spread | Bankrupt < 1,000 (HW / PL / SA / AI) | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Hard (untouched) | 51.0 | 48.5 | 52.0 | 53.5 | 51.3 | 5.0 | 0 / 0 / 17.0% / 7.5% | 1891e876e6af04fe (unchanged), 6/6 PASS |
| Normal | 65.5 | 54.0 | 69.5 | 66.5 | 63.9 | 15.5 | 0.5% / 0 / 6.0% / 2.5% | 570c3b808fd64eca |
| Brutal | 26.5 | 40.5 | 22.5 | 37.0 | 31.6 | 18.0 | 0 / 0 / 8.0% / 5.0% | 0f86a8c6dab28f3a |

Normal: every bot 50–75% and ≥ Hard + 5 pp (HW +14.5, PL +5.5, SA +17.5, AI +13.0), spread 15.5 ≤ 20. Brutal: every
bot 15–45%, average 31.6 (25–35), bankrupt before tick 1,000 ≤ 10% for every strategy bot. Platform is the thin
margin on Normal (+5.5 over Hard, CI 47–61%); the platform bot barely responds to difficulty (Legacy third-party
bars move with rival strength, not with the player's economy) and the weak-bot alarm (Normal ≥ Hard + 10) still
warns for it.

**Watch.** probe-poach wins 11.0% on Normal and 6.0% on Brutal (Hard 4.0%; the 5% rule is defined on Hard). Its
early phase now survives on Brutal's Normal-like opening. The Normal row makes people dearer (salary 1.2) and research
cheaper (0.875), so the cost of a tech in dollars is about what it was (1.2 × 0.875 ≈ 1.05) while sales, support and
ops cost 20% more; start cash 1.2 keeps the garage's opening runway (~30 weeks with two hires). Some Brutal knobs are
now at or under Hard's (start cash 1, funding 1, quits 1.2, event severity 1.1): they bite in the first decade, where
the crunch happened; Brutal's difficulty now comes from the market after the ease-in (demand 0.8, research 1.45,
rival competence 1.5, aggression and cash 1.5, a sixth rival).

## M25 — balance gates after the play-test rules fixes (F13, F11, F23)

**Baseline** (2026-12-13, branch `m25/balance` at 20a0ea0, rules hash 9fc472162e71e3aa, SIM_RULES_REV 8; seed 1, 200
runs per bot, all bots). M25 changed three things that move every run: F13 (week-0 era progress), F11 (the valuation's
growth premium phases in over 2 quarters) and F23 (11 garage-era random events; `bad_review` / `trade_show`
0.004 → 0.0025 with cooldown 26 → 52, `critical_bug` cooldown 26 → 52). Outcomes are chaotic: on the same game seeds
about half of each bot's wins and losses swap between the M22 and M25 rules (hardware on Hard: 59 kept wins, 43
lost, 43 gained), so a 200-run rate moves ± 3.5 pp from noise alone.

- *Hard* 6/6 PASS untouched: HW 51.0 / PL 43.5 / SA 44.5 / AI 54.0 (spread 10.5), fingerprint f338bcfeb39b3620.
- *Normal* FAIL: HW 54.0 / PL 53.0 / SA 69.5 / AI 69.0 (spread 16.5); hardware is only Hard + 3.0 pp (gate + 5). M22
  had Normal HW 65.5; every hardware loss is a Legacy timeout.
- *Brutal* FAIL: 27.5 / 39.0 / 25.5 / 43.5 (avg 33.9); SaaS bankrupt before tick 1,000 21/200 = 10.5% (cap 10%;
  M22 8.0%). The bankruptcies are the M22 era-2 crunch (ticks 357–528).

**Diagnosis.** Early random-event rate (scratch script: the SaaS and hardware bots on Normal, 80 seeds, random events
in `events.history`):

| Events in force | SA yrs 1–2: all / bad | SA first 300 wk: all / bad | HW first 300 wk: all / bad |
| --- | ---: | ---: | ---: |
| pre-M25 (no garage events, old market/ops values) | 2.38 / 0.70 | 7.19 / 2.49 | 8.03 / 3.23 |
| M25 as merged | 3.70 / 1.40 | 10.59 / 4.39 | 11.36 / 4.49 |
| garage chances × 0.5 | 3.04 / 1.02 | 9.04 / 3.41 | 9.51 / 3.84 |
| **A** (below) | 3.10 / 1.00 | 9.09 / 3.29 | — |

The F23 events added ~55% more random events in years 1–2 and doubled the bad ones (4 of the 11 are bad, and
`engineer_outside_offer` at 0.004/wk was the most likely event in the set). Longer cooldowns do nothing measurable:
each garage event fires ~0.2 times in the first 300 weeks, so repeats are rare and the extra rate is all first
occurrences. The brief said the increase was not meant as a difficulty change, so lever (a) first.

| Pass | Diff | Change (vs the row before) | Runs | HW | PL | SA | AI | Avg | Spread | SA / AI bankrupt < 1,000 |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 0 | H | baseline (M25 merged) | 200 | 51.0 | 43.5 | 44.5 | 54.0 | 48.2 | 10.5 | 45 / 11 |
| 0 | N | baseline | 200 | 54.0 | 53.0 | 69.5 | 69.0 | 61.4 | 16.5 | 11 / 6 |
| 0 | B | baseline | 200 | 27.5 | 39.0 | 25.5 | 43.5 | 33.9 | 18.0 | 21 / 12 |
| 1 | N, B | **A**: garage chances good/mixed ~× 0.55, bad × 0.5 and `engineer_outside_offer` 0.004 → 0.0015 (failing cells only: Normal HW, Brutal SA) | 200 | 64.5 (N) | | 23.0 (B) | | | | 14 (B) |
| 2 | H | A, all bots | 200 | 50.5 | 48.0 | 43.5 | 52.0 | 48.5 | 8.5 | 49 / 13 |
| 2 | N | A, all bots | 200 | 64.5 | 58.0 | 69.5 | 71.5 | 65.9 | 13.5 | 21 / 12 |
| 2 | B | A, all bots | 200 | 28.5 | 36.5 | 23.0 | 40.5 | 32.1 | 17.5 | 14 / 14 |

A (src/data/events/garage.ts, chance per week, before → after): computer_club_demo 0.0018 → 0.001, magazine_review
0.0022 → 0.0012, mail_order_offer 0.0016 → 0.0009, user_group_schematics 0.0016 → 0.0009, big_retailer_buyer 0.0014 →
0.0008, chip_price_drop 0.0016 → 0.0009, local_paper_story 0.0018 → 0.001; bad: engineer_outside_offer 0.004 → 0.0015,
landlord_power_bill, bank_manager_visit and pirated_copies 0.0018 → 0.0009. Cooldowns unchanged. Σ 0.0214 → 0.0109.
Years 1–2 keep ~30% more random events than before M25 (≈ 0.8 of them garage events), and the F23 variety test
(tools/balance/earlyEvents.test.ts: first four events vary over 20 seeds, every garage event fires in 60) still passes.
No DIFFICULTY row or shared BALANCE knob changed; F13 and F11 are kept. Pass 2 was rerun on the committed state and
reproduced the same fingerprints (the gates below).

**SaaS early bankruptcy on Hard** rose from 17.0% (M22) to 22.5% (baseline) and 24.5% (A). It is not a gate on Hard,
but it is the bot's weak spot and it feeds the Brutal cap. One-at-a-time reverts in a scratch copy (Hard, SaaS only,
200 runs capped at tick 1,000; A in force): as committed 49 (24.5%); F11 off (growthPhaseInQuarters 0) 52; F13 off
(week-0 era progress not stored) 48; pre-M25 events 46. No single M25 change accounts for it; the 7.5 pp rise is
about 2σ for two independent 200-run samples, so it is either noise or a compound effect. The cause of each
bankruptcy is the M22 era-2 crunch (hire to the runway target, then miss Series B).

**Gates** (seed 1, 200 runs per bot, all bots, at c30109f, rules hash 1de779cc80953a70, SIM_RULES_REV 8; each
fingerprint equals the pass-2 scratch run):

| Difficulty | HW | PL | SA | AI | Avg | Spread | Bankrupt < 1,000 (HW / PL / SA / AI) | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Hard | 50.5 | 48.0 | 43.5 | 52.0 | 48.5 | 8.5 | 0 / 0 / 24.5% / 6.5% | 9b3203f05558c71e, 6/6 PASS |
| Normal | 64.5 | 58.0 | 69.5 | 71.5 | 65.9 | 13.5 | 0 / 0 / 10.5% / 6.0% | aa32c489c105514e |
| Brutal | 28.5 | 36.5 | 23.0 | 40.5 | 32.1 | 17.5 | 0 / 0 / 7.0% / 7.0% | 737fb779e2e883a1 |

Normal: every bot 50–75% and ≥ Hard + 5 pp (HW +14.0, PL +10.0, SA +26.0, AI +19.5), spread 13.5 ≤ 20; the weak-bot
alarm (Normal ≥ Hard + 10) is OK for all four, platform included (M22 warned for it). Brutal: every bot 15–45%,
average 32.1 (25–35), bankrupt before tick 1,000 ≤ 7.0% for every bot. Probes: probe-poach 1.5% Hard (< 5%), 6.5%
Normal, 5.0% Brutal (the 5% rule is defined on Hard); the other probes and the baselines win 0%.

**Watch.** SaaS early bankruptcy: Hard 24.5% (M22 17.0%), Normal 10.5% (M22 6.0%); see above, no single M25 change
explains it. The SaaS Hard rate (43.5%) is the lowest strategy bot; the Hard spread (8.5) leaves room.

## M27 chunk 1 — street: market cap prices the business, expectations follow the market (midlate-game.md §2, §4)

**Rules** (branch `m27/street`, SIM_RULES_REV 9, rules hash 4d195419125733ff): a public company's market cap is
operating value × sentiment + cash value + stakes − debt, where cash up to `excessCashYears` (1) of revenue counts 1×
and the excess counts `excessCashWeight` (0.75); private marks and rivals count cash 1× (rival values bit-identical).
Acquisitions book the target's revenue pro forma. The street's growth expectation is the era anchor + `trust` (0.5)
× trailing out-performance, clamped to [−10%, +8%] a quarter, with a 2-quarter IPO honeymoon at 95% of trend; beats
move sentiment at `surpriseKBeat` 1.0, misses at `surpriseK` 2.0. No rule draws from the RNG.

**Threshold** (spec §2, pass 0). `victory.marketCap.threshold` 7.2e13 → **3.84e13**. With the Market Cap win
disabled (runs go to the end), Hard, seed 1, 200 SaaS runs: 151 held a 13-week public era-6 value
(`marketCapHeld13`); the 87th highest was 3.8416e13 and the 88th 3.8338e13, so 3.84e13 gives 87/200 = 43.5%, the
M25 gate's SaaS Market Cap share. Quantiles of the held value (descending): p10 4.73e13, p25 4.35e13, p50 3.99e13,
p75 3.45e13, p90 2.88e13; at the spec's starting value 5.0e13 only 3.5% of runs would have won. The ratio to the old
bar (0.53) is below the spec's 0.65–0.75 estimate: cash was a larger share of SaaS value at the win than assumed,
and §4 lowers sentiment. Check on the committed rules: a run wins Market Cap exactly when some 13-week window reaches
the bar, so with identical rules the gate's SaaS Market Cap wins equal the pass-0 count. The clean Hard gate below
has SaaS 87 Market Cap wins (43.5%), the same number.

**Tuning.** None. Every gate passed on the first full round, so `excessCashWeight` and the guidance knobs keep the
spec's starting values. Brutal SaaS (17.0%) is 2 pp above its 15% floor, so it was re-run at 400 runs (seed 1,
SaaS only, fingerprint 732582c8fbde0dbf): 64/400 = 16.0% (the first 200 are the gate's 34; the next 200 won 30),
bankrupt before tick 1,000 23/400 = 5.8%. That passes, but the margin is thin.

**Gates** (seed 1, 200 runs per bot, all bots, run at 8d641c6 in a clean checkout; the M26 merge on top of it is
display only, and a 12-run, 4-bot Hard check gives the same fingerprint, 252a8ef7c39efc29, at 8d641c6 and at the
merge):

| Difficulty | | HW | PL | SA | AI | Avg | Spread | Bankrupt < 1,000 (HW / PL / SA / AI) | Fingerprint |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Hard | M25 | 50.5 | 48.0 | 43.5 | 52.0 | 48.5 | 8.5 | 0 / 0 / 24.5% / 6.5% | 9b3203f05558c71e |
| Hard | **M27 c1** | 48.0 | 47.5 | 43.5 | 53.5 | 48.1 | 10.0 | 0 / 0 / 24.5% / 6.5% | 9674f6b022fe9a87, 6/6 PASS |
| Normal | M25 | 64.5 | 58.0 | 69.5 | 71.5 | 65.9 | 13.5 | 0 / 0 / 10.5% / 6.0% | aa32c489c105514e |
| Normal | **M27 c1** | 63.5 | 58.5 | 66.0 | 69.5 | 64.4 | 11.0 | 0 / 0 / 10.5% / 6.0% | df39ad1b69dacb3c |
| Brutal | M25 | 28.5 | 36.5 | 23.0 | 40.5 | 32.1 | 17.5 | 0 / 0 / 7.0% / 7.0% | 737fb779e2e883a1 |
| Brutal | **M27 c1** | 28.5 | 40.5 | 17.0 | 43.0 | 32.2 | 26.0 | 0 / 0 / 7.0% / 7.0% | 35f7e64b17b2c823 |

- *Hard* 6/6: every strategy bot 25–60% (43.5–53.5), spread 10.0 ≤ 15, probes < 5% (probe-poach 3.5%, the rest
  0%), 42/42 doctrines, median win tick 3,019 (n = 392). Bot medians: HW 2,531, PL 2,866, SA 3,363, AI 3,167
  (M25 2,516 / 2,874.5 / 3,378 / 3,167.5).
- *Normal*: every bot 50–75% and ≥ Hard + 5 pp (HW +15.5, PL +11.0, SA +22.5, AI +16.0), spread 11.0 ≤ 20; the
  weak-bot alarm (Normal ≥ Hard + 10) is OK for all four. Median win tick 3,031.
- *Brutal*: every bot 15–45% (SA 17.0 at 200 runs, 16.0 at 400), average 32.2 (25–35), bankrupt before tick 1,000
  ≤ 7.0% for every bot. Median win tick 2,866. (The harness's Hard-defined spread rule reads FAIL on Brutal; the
  Brutal gate has no spread cap.)

**What moved.** Only the Market Cap path changed materially. The SaaS bot's Hard rate is held by construction. On
Normal it is −3.5 pp, and on Brutal −6.0 pp: the threshold was fitted to Hard SaaS value paths, and with less
idle cash and lower sentiment the Brutal SaaS company lands just under it (23 Brutal SaaS timeouts held ≥ 0.9 × the
bar, 11 held ≥ 0.95 ×). The AI bot's Market Cap fallback wins rose (Hard 5 → 11, Normal 1 → 7): its value is
mostly operating, so the lower bar helps it more than the cash rule hurts it. Hardware and platform win by Legacy and
moved within noise (± 3.5 pp).

**Watch (chunks 2 and 3).** Brutal SaaS has ~1–2 pp of margin. Chunk 3's front-runner pressure bites hardest on
Brutal (spec §9: tune `frontRunner.max`, then `.from`), while chunk 2's contracts should lift SaaS revenue (spec §5:
+5–10 pp). The AI bot leads Hard at 53.5% and also gains Market Cap fallbacks here, so the chunk 3 moonshot bank is
the spread risk (Hard spread 10.0, cap 15). SaaS Hard early bankruptcy is still 24.5% (M25 unchanged); nothing in
chunk 1 acts before the IPO.

## M27 chunk 2 — fulfilment contracts: capacity you can buy (midlate-game.md §3, §5)

**Rules** (branch `m27/capacity`, SIM_RULES_REV 10, rules hash afa532031c7d86c2): each channel has a contract
`{target, cap}`. The cap ramps toward the target (`ramp` 0.15 a week), clamped at once to `maxMult` × in-house
capacity from era `minEra` (2). In-house capacity is used first; the share of realized sales the contract carries pays
`fee[ch]` (ops 0.12, sales 0.15, support 0.10) as product cogs, and the retainer (`retainer` 0.02 × cap a week) is
booked in burn (`burn.contracts`, cashFlow "Fulfilment contracts"). The player sets it with `setContract(channel,
target)`; rivals are unchanged. Bots (spec §5, bots.md §2.5): a channel over band whose hire is blocked (no seat, or the
fulfilment cap) contracts min(limit, 1.1 × unmet load) when its margin before contract fees beats fee + retainer; the
target moves only by more than 10% of min(load, limit); the platform bot never contracts support while its own apps
carry > 20% of hosted revenue.

**Knobs changed** (all in `src/data/balance.ts`; DIFFICULTY untouched):

| Knob | Before | After | Why |
| --- | ---: | ---: | --- |
| `market.contracts.maxMult` | 3 (spec) | 0.5 | spec §9 first knob; at 3/2/1 the AI and SaaS bots left the Hard band |
| `victory.marketCap.threshold` | 3.84e13 | 4.65e13 | re-derived (pass 0) once contracts lifted SaaS value |
| `victory.dominance.share` | 0.45 | 0.5 | spec §9 per-path knob: contracts doubled the AI bot's Dominance fallback |
| `victory.legacy.minThirdParty` | 0.72 | 0.75 | platform's binding term (spec §9 after the bot gate) |
| `victory.legacy.minEcosystem` | 1.45e11 | 1.6e11 | the hardware Legacy timing term |

`contracts.fee`, `ramp`, `retainer`, `minEra` keep the spec's values.

**Rounds** (seed 1; "scan" = strategy bots only, 100 or 200 runs as noted; HW / PL / SA / AI win %):

| Round | Setup | Difficulty | HW | PL | SA | AI | Fingerprint |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| R1 | 9d829bb, spec knobs (maxMult 3), wide bot rule (contract whenever over band), all bots 200 | Hard | 64.0 | 49.5 | 75.5 | 80.5 | 7f71c471f9287974 |
| R1 | same | Normal | 75.5 | 52.0 | 90.5 | 88.0 | d255eba361f190a7 |
| xa | wide rule, maxMult 2, scan 100 | Hard | 71 | 50 | 71 | 76 | 5aef4bc969838c33 |
| xb | wide rule, maxMult 1, scan 100 | Hard | 58 | 52 | 65 | 77 | b80b312d123ddf6d |
| xc | narrow rule (spec §5: only when no hire is possible, 67b873f), maxMult 3, scan 100 | Hard | 73 | 50 | 71 | 74 | 602c69bf509621af |
| xd | narrow rule, maxMult 1, scan 100 | Hard | 61 | 47 | 69 | 70 | 29641973543b9818 |
| xe | narrow rule, maxMult 0.5, scan 100 | Hard | 52 | 56 | 58 | 56 | 4add5f0613f7cadd |
| xf | narrow rule, maxMult 0.25, scan 100 | Hard | 51 | 47 | 49 | 58 | 820578ad6ee82a9c |
| xg | maxMult 0.5, scan 100 | Normal | 72 | 61 | 83 | 81 | 365e721053e86c32 |
| xh | maxMult 0.5, scan 100 | Brutal | 28 | 48 | 50 | 44 | a5fa180901e555b2 |
| t (pass 0) | maxMult 0.5, Market Cap win off, SaaS 200 | H / N / B | | | held ≥ 4.5e13: 45.5 / 71.0 / 19.5 | | 0f3f039588e4c095 / 63cf6da076df748d / 3ea906c84eb77614 |
| d1 | + threshold 4.5e13, dominance.share 0.5, AI 200 | Normal | | | | 68.5 | 15417ddac6e3463f |
| g1 | 2e24f24 (+ bot deadband measured on min(load, limit)), all bots 200 | Hard | 56.5 | 50.0 | 45.0 | 53.5 | baedf1732056b40f, 6/6 PASS |
| g1 | same | Normal | 69.5 | 60.5 | 74.0 | 71.0 | 169592a5ef47ec92 |
| g1 | Normal SaaS close call, 400 | Normal | | | **76.8** | | ca0b5b7c1a03a431 (over 75) |
| g1 | same, all bots 200 | Brutal | 38.0 | **50.0** | 24.5 | 42.0 | d7f98bd562b4ace1 (PL > 45, average 38.6 > 35) |
| t2 (pass 0) | 2e24f24, Market Cap win off, SaaS 400 | Normal / Brutal | | | held ≥ 4.6e13: 74.0 / 19.2; ≥ 4.65e13: 72.0 / 17.5; ≥ 4.7e13: 68.8 / 15.5 | | 501a8e285622568d / 1b35092c2d308566 |
| c1 | g1 + fee doubled (0.24 / 0.30 / 0.20), scan 200 | Brutal | 37.0 | 50.0 | 24.5 | 42.0 | 0c10bf3f80833daf |
| c2 | g1 + maxMult 0.25, scan 200 | Brutal | 37.0 | 44.5 | 12.0 | 41.0 | e2b28026561f649c |
| c3 | g1 + maxMult 0 (contracts off), scan 200 | Brutal | 28.5 | 40.5 | 2.0 | 42.5 | dc562cdd7f2232ad |
| gc1 | g1 + platform gate contractOwnAppMax 0.1, platform 200 | Brutal | | 49.5 | | | 1cf56d6a029ae267 |
| gc2 | g1 + platform never contracts support, platform 200 | Brutal | | 49.0 | | | 47021f4716f210c6 |
| bc1 | g1 + threshold 4.65e13, minThirdParty 0.75, scan 200 | Brutal | 37.5 | 43.0 | 18.0 | 42.0 | 0a5277b1d17c34ad (average 35.1) |
| bc2 | bc1 + minEcosystem 1.6e11, scan 200 | Brutal | 35.5 | 42.0 | 18.0 | 41.5 | 7cb660482dd92c80 (average 34.25) |

What the rounds showed:
- At the spec's maxMult 3 contracts lifted every capped bot far past the spec's +2–10 pp (Hard AI 80.5, SaaS 75.5).
  The narrow §5 bot rule alone changed little; maxMult carried it. The fee is not binding (c1: doubling it moved no
  bot by more than 1 pp): the bots' channel margins sit far above it, and the gain is revenue and share.
- The hardware bot's gain saturates early (Brutal 28.5 → 37 at maxMult 0.25 → 38 at 0.5): its ops channel runs at
  1.4–2.5× in-house capacity in won runs, and any contract fills the hits. Platform and SaaS scale with maxMult.
- A Brutal-only contract cut could not fix Brutal (c2/c3): SaaS needs contracts to reach the Market Cap bar
  (2% without them) while platform gains from them. The platform bot gate (§5) did not move platform either (gc1,
  gc2: its gain is ops contracts on hits, not support). So the per-path knobs carried it: the Market Cap threshold
  re-derived to the centre of the Normal cap and the Brutal floor (t2), and the Legacy bars for platform and hardware.
- The bot fix between the scans and g1: the contract deadband was 10% of load, which blocked contracts entirely when
  the limit (0.5× in-house) was under 10% of a heavily overloaded channel's load; it is now 10% of min(load, limit)
  (test in `tools/balance/bots/capacity.test.ts`). It lifted Normal SaaS ~3–5 pp over the t pass 0.

**Gates** (seed 1, 200 runs per bot, all bots, run at 04c84ad in a clean checkout; reports in `reports/`):

| Difficulty | | HW | PL | SA | AI | Avg | Spread | Bankrupt < 1,000 (HW / PL / SA / AI) | Fingerprint |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Hard | M27 c1 | 48.0 | 47.5 | 43.5 | 53.5 | 48.1 | 10.0 | 0 / 0 / 24.5% / 6.5% | 9674f6b022fe9a87 |
| Hard | **M27 c2** | 54.0 | 44.0 | 40.5 | 52.5 | 47.8 | 13.5 | 0 / 0 / 24.5% / 6.5% | a18edd6e36025141, 6/6 PASS |
| Normal | M27 c1 | 63.5 | 58.5 | 66.0 | 69.5 | 64.4 | 11.0 | 0 / 0 / 10.5% / 6.0% | df39ad1b69dacb3c |
| Normal | **M27 c2** | 68.0 | 54.0 | 69.0 | 70.0 | 65.3 | 16.0 | 0 / 0 / 10.0% / 6.0% | 21749b6a892b1c5c |
| Brutal | M27 c1 | 28.5 | 40.5 | 17.0 | 43.0 | 32.2 | 26.0 | 0 / 0 / 7.0% / 7.0% | 35f7e64b17b2c823 |
| Brutal | **M27 c2** | 35.5 | 42.0 | 18.0 | 41.5 | 34.25 | 24.0 | 0 / 0 / 7.0% / 7.0% | 2cb110eb33c7a827 |

- *Hard* 6/6: every strategy bot 25–60% (40.5–54.0), spread 13.5 ≤ 15, probes < 5% (probe-poach 2.5%, the rest
  0%), 42/42 doctrines, median win tick 2,970 (n = 387). Bot medians: HW 2,478, PL 2,917, SA 3,358, AI 3,120. The
  spread was within 2 pp of its cap, so the extremes were re-run at 400 runs (HW, SaaS, AI; fingerprint
  43e4296a6be811b5): HW 55.0, SaaS 44.8, AI 54.8 (spread with platform's 44.0: 11.0).
- *Normal*: every bot 50–75% and ≥ Hard + 5 (HW +14.0, PL +10.0, SA +28.5, AI +17.5), spread 16.0 ≤ 20; median win
  tick 3,028. probe-poach 7.0% (c1 7.0%; the probe gate is Hard's).
- *Brutal*: every bot 15–45% (18.0–42.0), average 34.25 (25–35), bankrupt before tick 1,000 ≤ 7.0% for every bot;
  median win tick 2,831; probe-poach 6.5% (c1 5.0%). The Brutal strategy results equal the bc2 scan run for run (same rules and seeds).

**What moved.** Contracts fill hits, so the capped bots gain wherever demand outruns seats: hardware most (Hard
+6.0, Brutal +7.0 after the Legacy bars), whose ops channel is the binding one. SaaS sits at its re-derived bar (Hard
−3.0, Normal +3.0, Brutal +1.0). Platform is −3.5 / −4.5 / +1.5 after `minThirdParty` 0.75. The AI bot is within ±2
pp everywhere: `dominance.share` 0.5 took back the Dominance fallback contracts handed it (Normal AI 81% on the
100-run xg scan at 0.45, 68.5% on d1 at 0.5).

**Watch (chunk 3).** Brutal's average (34.25) is 0.75 pp under its cap and Normal platform (54.0) is 4 pp over its
floor and exactly Hard + 10. Chunk 3's front-runner pressure lowers Brutal most (spec §9), which helps the average but
threatens Brutal SaaS (18.0, floor 15) and Brutal hardware's ops-bound Legacy. Hard SaaS early bankruptcy is still
24.5%: contracts open in era 2 and pass a margin test, so they do not reach the pre-IPO crunch.

## M27 chunk 3 — mid-game race: era milestones, stakes, buyer-priced startups, front-runner pressure (midlate-game.md §1, §5)

**Rules** (branch `m27/race`, SIM_RULES_REV 11, rules hash 482f0fbb457e1aef): in eras 2–4 each victory path has one
target per era; holding it 13 weeks meets the milestone, and claiming it banks progress (shorter Dominance and Legacy
holds, a lower Market Cap bar, a cheaper victory moonshot, all read through `victoryBars`) for +10 grudge with every
active rival. Strategic stakes of 5–45% in stakeable rivals (board seat from 15% caps that rival's grudge at 20; stakes
count with cash in the excess-cash pool). Startups cost at least `valueFrac` 0.5 × your company × their share of your
research. Front-runner pressure (era 5+) raises rival aggression up to 1.75× once a hold is 25% done. No new RNG draws.

**Pass 0** (milestones tracked in shadow, nothing claimed; Hard, 200 runs per strategy bot, seed 1, on chunk 2's
economy; fingerprint 16e713143f040642). The spec's rule (end-of-era median) gave 0 for the SaaS bot's era-2 Market Cap
(nobody is public in era 2) and for the hardware bot's Dominance in every era, and every bot beat the moonshot
placeholders 3–7×. Targets use the calibration bot's median **best value held 13 weeks** instead, the milestone's own
test:

| Path (bot) | Era 2 | Era 3 | Era 4 | Note |
| --- | ---: | ---: | ---: | --- |
| marketCap (saas) | — | 2.4 | 6.5 | `null` era-2 target: no milestone, status `skipped` |
| dominance (hardware) | 1 | 1 | 2 | held median 0 in every era; the smallest reachable goals |
| legacy (platform) | 0.40 | 0.85 | 0.27 | era 2 bimodal (30% met 0.5) |
| moonshot (moonshot) | 4.8 | 5.7 | 6.9 | every bot out-researches the reference rival ~5× |

Earned at the final Hard gate (calibration bot, share of all 200 runs): Market Cap — / 35% / 38% (151 of 200 SaaS runs
reach era 3, so ~47% / 50% of survivors); Dominance 2% / 45% / 14%; Legacy 38% / 52% / 50%; Moonshot 48% / 46% / 46%.

**Rounds** (seed 1, 200 runs per bot, all bots, clean clones; HW / PL / SA / AI):

| Round | Change | Hard | Normal | Fingerprints |
| --- | --- | --- | --- | --- |
| g1 | targets as above; bots claim every met milestone from era 3, stakes quarterly | 41.0 / 38.0 / 41.5 / 51.0, 6/6 | 55.0 / **45.0** / 69.5 / 71.0 (PL < 50, spread 26) | e32814fbcefac6fe, 841547942da6e467 |
| scans | Normal, one feature off at a time (platform only) | — | pressure max 0.35: 44.0; pressure 0: 44.0; claims off: 50.5; bot stakes off: 49.5; startup buyer price off: 48.0 | — |
| g2 | bots claim only on `claimPaths`; stakes only in a hostile rival (grudge ≥ 2 × seat cap) | 42.0 / **35.5** / 42.0 / 51.0 (spread 15.5) | 56.5 / 50.5 / 69.5 / 71.0 (spread 20.5) | ddcf92bc9dc73ff3, 6a25e1223afa29e5 |
| **g3** | `legacy.minThirdParty` 0.75 → 0.72 (the pre-chunk-2 value) | **42.0 / 40.5 / 42.0 / 51.0, 6/6** | **57.5 / 58.5 / 69.5 / 71.0** | 86a8176a9745c4a1, 41b8da341f1037e7 |

Pressure is not what moved the platform bot (0, 0.35 and 0.75 all read 44–45%); the claim grudge, bot stakes and the
startup buyer price each cost it 3–6 pp. The startup price is the intended L18 cost and stays; the bot rules were
waste (up to 12 claims at +10 grudge; a seat bought every quarter) and are narrowed (spec §5 amended). The chunk 2
Brutal cut to `minThirdParty` is no longer needed once chunk 3 costs the platform bot ~8 pp everywhere.

**Final gates (g3, rules 482f0fbb457e1aef)**

| Difficulty | HW | PL | SA | AI | Avg | Spread | Checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Hard | 42.0 | 40.5 | 42.0 | 51.0 | 43.9 | 10.5 | 6/6 PASS; probe-poach < 5%; 42/42 doctrines; median win tick 3,028 |
| Normal | 57.5 | 58.5 | 69.5 | 71.0 | 64.1 | 13.5 | every bot 50–75 and ≥ Hard + 15.5; median win tick 3,012 |
| Brutal | 24.5 | 44.5 | 20.0 | 42.5 | 32.9 | 24.5 | every bot 15–45, average 25–35, bankrupt before tick 1,000 ≤ 7.0%; median win tick 2,842; platform re-run at 400 runs: 43.0% (f2d28d6ac99234ad) |

Brutal fingerprint b1a541d17dbed060. Hard probe-poach stays under 5%.

**Knobs changed:** `victory.milestones.targets` (calibrated, above); `rivals.frontRunner`, `finance.mna.stakes`
(max 0.45, the reachable cap with 0.05 steps) and `finance.mna.startups.valueFrac` keep the spec's values;
`victory.legacy.minThirdParty` 0.75 → 0.72.

## M28 chunk D — balance after the held rules fixes (held-fixes.md items 16–18)

**Baseline** (2026-12-16, branch `m28/d` = merged `m28/build` at 9b3f8cd, SIM_RULES_REV 12; Hard, seed 1, 200 runs per
bot, all bots, fingerprint 0c3a55b56fe2a3b1): HW 76.5 / PL 66.5 / SA 69.0 / AI 71.0 (spread 10.0, avg 70.8), 4/6
(band and no-dominant FAIL). SaaS bankrupt before tick 1,000: 39/200 = 19.5% (median tick 440, 1986). Eras 3 and 4
start at their window minimums in every run (median Jan 1992 / Jan 2002; 0% / 2% of runs off the minimum).

**Diagnosis: which A change lifted the bots.** A scratch copy with env switches reverting one chunk A rule at a time
(A1: compute demand from desired users *and* installed bases, throttled from era 1 with no bundling; A4: every
seated member at the old uniform `min(1, c/n)^x`; A2: no fallback). Hard, seed 1, the first 100 runs of each strategy
bot (same game seeds as the baseline's runs 0–99):

| Rules | HW | PL | SA | AI | Fingerprint |
| --- | ---: | ---: | ---: | ---: | --- |
| merged (baseline runs 0–99) | 74 | 65 | 74 | 64 | (0c3a55b56fe2a3b1) |
| A4 reverted (uniform coordination) | 67 | 61 | **50** | **51** | 4c50676c40b1bc54 |
| A1 reverted (compute as M27) | **46** | 58 | 62 | 60 | 66b58ddffdce24bc |

A2 was not measured (stopped to save the wall-clock budget; the spec expects ±1).
- **A1 is the hardware lift (+28 pp).** Before A1 the hardware bot's installed bases (games 0.01, wearables 0.01,
  robotics 0.1 CU per 1,000) drew compute it paid for, and the premium variant's app store was throttled to zero
  until era-5 cloud tech. By design (A1) unit sales and installed bases now draw nothing, so the bot's devices lost
  their compute bill. Every Legacy route rose; Closed Legacy (VI + Walled Garden) won 31 of the 33 hardware runs
  that took it once era timing was fixed (round 1a).
- **A4 is the SaaS (+24) and AI (+13) lift.** Their research labs are large mixed teams past the span (engineers at
  0.5 research efficiency, ramping hires); with seats the best members take the full-weight seats. Platform and
  hardware teams are smaller and barely move.
- The early SaaS bankruptcies are **not** a compute problem any more: 0 of the early-bankrupt runs in any round had a
  hosted product below 0.5 fill in its last 26 weeks (new harness column, recorded from round 1a on). Traces (e.g. saas #45, seed 2777683665)
  show a different cause: the bot borrows (growth loans at `hold`, 52-week bridges at `critical`) and its money
  model ignored debt service, so it saw a break-even company (revenue 14.6k vs burn 14.3k a week) while
  repayments took ~7k a week (cash 76k → −29k in 13 weeks), bankrupt at tick 389.

**Rounds** (Hard unless noted, seed 1, strategy bots, 100 runs unless noted; HW / PL / SA / AI; SA bk = SaaS
bankrupt before tick 1,000; era 3 / era 4 = median start year over all strategy-bot runs):

| Round | Change (vs the row before) | Result | SA bk | Era 3 / 4 | Fingerprint |
| --- | --- | --- | ---: | --- | --- |
| 1a | `world.eraTechTarget` scalar → per transition `[0.37, 0.85, 0.47, 0.37, 0.37]` | 73 / 63 / 51 / 52 | 15% | 1996.4 / 2006.6 | a2c1224c83cbae93 |
| 1b | 1a + `economy.coordExp` 0.6 → 0.8 | 67 / 61 / **18** / **27** | 17% | 1996.5 / 2007.3 | d9a8531cb1776a58 |
| 2b | era `[…, 0.78, 0.43, …]`; `legacy.closed.deviceShare` 0.25 → 0.3; SaaS bot `minRunway` 30 → 42 | 70 / 51 / 65 / 60 | 21% | 1994.9 / 2003.5 | 0db03b60fe349e2a |
| 2a | 2b + `legacy.holdWeeks` 156 → 182 | 66 / 50 / 65 / 59 | 21% | same | 5ed96d0ee6ddf066 |
| 3a | era 3→4 0.46; **bots count debt service** (minRunway back to 30); `integrated.share` 0.5 → 0.55; `closed.deviceShare` 0.33; coordExp 0.67 (holdWeeks stays 156) | 65 / 62 / 54 / 42 | **10%** | 1995.0 / 2005.0 | 5cc9c06519c44bf3 |
| 3b | 3a with coordExp 0.64 | 71 / 61 / 51 / 56 | 11% | 1995.0 / 2005.0 | 9f68347fc9a01839 |
| **4** | 3a + `legacy.minThirdParty` 0.72 → 0.75, `closed.minEcosystem` 6e10 → 9e10 | **51 / 51 / 54 / 42** | 10% | 1995.0 / 2005.0 | 23638335f19a312a |
| 4 N | Normal, same rules | 67 / **49** / **85** / 67 | 2% | 1994.6 / 2004.5 | 308a2fe3f136c293 |
| 5 N | Normal row `rivalCompetence` 1 → 1.1 (reverted) | 59 / 51 / 89 / 74 | 5% | 1994.2 / 2003.8 | 0f556682826e502e |
| 5 B | Brutal, round 5 rules (Normal row 1.1 eases in) | 38 / 44 / 22 / 41 (avg 36.2) | 6% | 1994.9 / 2004.2 | 64f3327840aba02b |

Notes. coordExp is steep for the research-heavy bots (0.6 → 0.8 cost SaaS 33 pp and AI 25 pp, hardware 6); 0.67
takes back about half of the A4 lift. The holdWeeks step moved hardware 4 pp and platform 1 (noise level), so it
was dropped. The SaaS bot's `minRunway` 42 did not lower its bankruptcies (21%; they are debt-service deaths, not
hiring); the money-model fix did (21% → 10%), so `minRunway` went back to 30. The Normal `rivalCompetence` probe did
not raise the platform bot (third-party share does not come from rival competence) and was reverted; no DIFFICULTY
row changed.

**Final gates** (commit 8a55579, rules hash de3a0cb02b6b12c8, SIM_RULES_REV 12, reviewed rules of `m28/build` 07e9103
merged; seed 1, 200 runs per bot, all bots, from a clean clone). **Not all in band; see the open issues below.**

| Difficulty | HW | PL | SA | AI | Avg | Spread | Probes | Median win tick | SA bk < 1,000 | Era 3 / 4 (median start) | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | --- |
| Hard | 59.5 | 43.5 | 58.0 | 50.5 | 52.9 | **16.0** | **poach 13.5%**, others 0 | 3112 | **11.5%** (0 with low hosted fill) | **1995.0 / 2005.1** (100% / 94% off the minimum) | ddb508cd9789eec5, 4/6 |
| Normal | 60.5 | 52.0 | **84.5** | 68.5 | 66.4 | **32.5** | poach 17.5% | 3064 | 3.0% | 1994.6 / 2004.5 | e911bcef33ceff1a |
| Brutal | **47.0** | 45.0 | 18.5 | 40.0 | **37.6** | 28.5 | poach 14.0% | 2853 | 2.0% (every bot ≤ 2.0%) | 1995.2 / 2004.7 | f23476318b2e4bd6 |

- *Hard*: requirements 1, 2, 5 (42/42), 6 PASS; 3 FAIL (marginal: every bot in 25–60%, spread 16.0 > 15) and 4 FAIL
  (probe-poach 13.5%; hardware 59.5% is 0.5 pp under the bar, not re-run at 400 for lack of time).
- *Normal*: SaaS 84.5% > 75; hardware 60.5% is not ≥ Hard + 5 (64.5); spread 32.5 > 20. Platform 52.0 (≥ 48.5) and AI
  68.5 pass.
- *Brutal*: hardware 47.0% > 45 and the average 37.6% > 35; SaaS 18.5% and every early-bankruptcy cap pass.
- Item 16 met: Hard SaaS bankrupt before tick 1,000 24.5% (M27) / 19.5% (merged) → 11.5%. Item 18 met: per-transition
  targets put era 3 and era 4 at 1995.0 and 2005.1 on Hard (era 5 moves 2013.3 → 2016.7; era 6 stays at its 2028 cap).

**Open issues for the lead** (structural; tuning one more knob does not clear them):
1. **probe-poach wins 13.5% on Hard because the bots now count debt service.** probe-poach is the hardware bot plus a
   headhunt from every rival; before the fix it went bankrupt in 97% of runs (2.0% wins with the fix reverted,
   200 runs, fingerprint f50710311ade358a). With a correct runway it survives 26% of runs and then wins as the hardware
   bot does. Poaching is a drain, not an exploit: `playerPoach.cooldown` 13 → 26 (less poaching) raises the probe to
   27.0% (1bd724ff6a06f47a) and `feeWeeks` 8 → 13 leaves it at 15.5% (7b19be003766a16a), both far under hardware's
   59.5%. Proposed fix: judge the poach probe against its parent bot (poaching must not raise the hardware bot's win
   rate), or make it a pure poach strategy; reverting the money-model fix would only hide it by bankrupting the probe.
2. **Hardware does not gain from Normal** (60.5 vs Hard 59.5; M27 +15.5) and leads on Brutal. After A1 its devices
   carry no compute bill, and its Legacy wins come from device share and ecosystem, which the Normal row
   (marketDemandMult 0.825 < Hard 0.9, salaryMult 1.2 > Hard 1.05) does not make easier. Proposed fix: a small
   compute (or service) cost per installed device for categories with `computePerKUser > 0` from era 4, billed with the
   bundled rule, so A1's "no compute before it can be bought" holds without making devices free forever; then
   re-tune the Legacy hardware routes (integrated 0.55, closed 0.33 / 9e10) back toward their M20 values.
3. **SaaS's Market Cap path spans the difficulties too widely** (Hard 58.0 → Normal 84.5 → Brutal 18.5; M27 42 →
   69.5 → 20). No shared knob can put Normal ≤ 75 without pushing Brutal under 15. Proposed fix: a DIFFICULTY key for
   the Market Cap bar (e.g. `marketCapBarMult` Normal 1.15, Hard 1, Brutal 0.9) or valuation scaling per row, re-derived
   with `marketCapHeld13` as in M27 chunk 2.

Rejected probe: Normal `rivalCompetence` 1 → 1.1 (round 5) did not help the platform bot and raised AI; reverted. No
DIFFICULTY row changed.

**Knobs changed** (`src/data/balance.ts`): `world.eraTechTarget` 0.37 → `[0.37, 0.78, 0.46, 0.37, 0.37]` (per
transition; `eraTechTargetOf` in world.ts); `economy.coordExp` 0.6 → 0.67; `victory.legacy.minThirdParty` 0.72 →
0.75; `legacy.integrated.share` 0.5 → 0.55; `legacy.closed.deviceShare` 0.25 → 0.33 and `minEcosystem` 6e10 → 9e10.
**Bot policy:** the money model (`tools/balance/bots/common.ts` `moneyOf`) nets out debt service (interest + scheduled
principal); all bots. **Harness:** the defeat table counts early bankruptcies with a hosted product below 0.5 fill in
their last 26 weeks (item 16's stat: 0 in every round).

## M28 chunk D round 2 — probe gate, device compute, per-difficulty Market Cap bar

**What changed** (2026-12-16, branch `m28/d`, SIM_RULES_REV 12):
- *Harness* (8de535c): the Hard probe gate passes a probe that is < 5%, or, for a probe built on a strategy bot
  (`BotDef.parent`; probe-poach → hardware), whose win rate is ≥ 15 pp below its parent's in the same run
  (`requirements.ts` `probeVerdict`, `PROBE_PARENT_MARGIN`). The gate row and the probe table show the parent
  comparison. Random and naive keep the plain rules. docs/specs/bots.md §7 updated; 5 new tests.
- *Rules* (e31163f): `market.deviceComputeMult` (1): from `computeUnlockEra` a unit-sale installed base in a category
  with `computePerKUser > 0` draws that multiple of its pre-A1 need, billed like other compute (bundled at 1.5 × rent
  before a compute feature, owned/rented after) and never caps a unit-sale product's fill (held-fixes.md A1
  amendment; test in heldFixesA.test.ts). `DIFFICULTY[*].marketCapBarMult` (Hard 1; absent = 1) scales the Market Cap
  bar before the milestone bank in `victoryBars`, used by victory, retire, milestone claim previews, the victory
  selectors and rule text, and the report's market-cap table (tests in midlate.test.ts). Era milestone targets for
  Market Cap are ratios, not the bar, so they are unchanged.
- *Knobs* (f63a429): `legacy.minThirdParty` 0.75 → 0.73; `integrated.share` 0.55 → 0.52; `closed.deviceShare`
  0.33 → 0.3, `closed.minEcosystem` 9e10 → 8e10; Normal `marketDemandMult` 0.825 → 0.9, `marketCapBarMult` 1.2;
  Brutal `researchCostMult` 1.45 → 1.6, `marketDemandMult` 0.8 → 0.7, `marketCapBarMult` 0.8. Seed re-picks (each
  with a one-line reason, tolerances unchanged): estimator hardware 31 → 33, saas 41 → 42; early-event base 11 → 14.
  The seed-2424 growth test now skips exited rivals (their `revQ` is frozen and never valued again; one exits inside
  four years at Normal demand 0.9, which made the recomputed term cycle). The busiest golden run is platform #8.

**Rounds** (seed 1, strategy bots, 100 runs; HW / PL / SA / AI; Hard rows add probe-poach):

| Round | Change (vs the row before) | Hard | Normal | Brutal | Fingerprints (H / N / B) |
| --- | --- | --- | --- | --- | --- |
| 6 | rules e31163f, round-1 knobs, `deviceComputeMult` 1, every bar mult 1 | 48 / 50 / 57 / 43, poach 15 | 69 / **45** / **86** / 66 | — | a86b79e65c2d063a / 7b3a7a5068f92fad |
| 7 | minThirdParty 0.73, integrated 0.52, closed 0.3 / 8e10; Normal bar 1.1; Brutal research 1.6, bar 0.9 | 57 / 57 / 57 / 43, poach 17 | 71 / **56** / 74 / 66 | 50 / **54** / 22 / 36 (avg **40.5**) | ae8620cc09f9fa5a / 8fe9fb2920b4fd1a / 2ac4470ecab44c91 |
| 8a | Normal rivalCount 6, rivalCashMult 1.3 (rejected) | — | 64 / **56** / 70 / 64 | — | 5c3d6e389df679ba |
| 8b | Normal demand 0.9, bar 1.2 (kept) | — | 72 / 64 / 70 / 62 | — | 5fd8124133e5fe5f |
| 8 B | Brutal demand 0.7, bar 0.8 (kept) | — | — | 39 / **56** / 21 / 32 (avg **37.0**) | a55ed530442f10f6 |

Notes. Device compute at 1 took Hard hardware from 59.5% (round-1 final, 200 runs) to 48% (100 runs). The platform
bot's binding Legacy term is third-party weeks on every difficulty (median 14–21 weeks at ≥ 0.75 in lost runs), so
minThirdParty 0.73 is the platform lever. On Normal the platform bot sat below Hard (45 vs 50): Normal's market
demand (0.825) was below Hard's (0.9), which thins rival third-party revenue; demand 0.9 lifted it to 64, and the
Market Cap bar 1.2 holds SaaS at 70. Stronger Normal rivals (8a) did not help the platform bot. On Brutal, lower
demand cut hardware 11 pp but not platform (54 → 56): the Legacy bars are relative shares, so harder rivals add
third-party revenue to the player's platforms as fast as they take share.

**Final gates** (commit f63a429, seed 1, 200 runs per bot, all bots, from a clean clone; Hard hardware and platform
re-run at 400 runs, fingerprint ac32fca1c4229ac8). **Hard is 4/6: hardware is over the band.**

| Difficulty | HW | PL | SA | AI | Avg | Spread | probe-poach (vs parent) | Median win tick | SA bk < 1,000 | Era 3 / 4 | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- | --- |
| Hard | **63.5** (400: **64.8**) | 51.0 (400: 49.2) | 58.5 | 52.0 | 56.2 | 12.5 | 14.5% vs 63.5% (49 pp below): ok; other probes 0% | 3051 | 11.5% (0 low fill) | 1995.0 / 2005.1 | 01c71977ee7d20e0 |
| Normal | 67.5 (**not ≥ 68.5**) | 57.5 | 71.0 | 66.5 | 65.6 | 13.5 | 25.5% | 2985 | 2.5% | 1994.5 / 2004.3 | e0952640a3ca5f14 |
| Brutal | 41.0 | **55.5** | 25.5 | **46.0** | **42.0** | 30.0 | 11.5% | 2925 | 6.5% (every bot ≤ 6.5%) | 1995.3 / 2004.7 | e0e265b0d7b93cd2 |

- *Hard*: 1, 2, 5 (42/42), 6 PASS. 3 and 4 FAIL only because hardware is over 60% (spread 12.5 and the new probe rule
  pass). The 100-run pass (round 7, 57%) under-read hardware: runs 100–399 win at 65–70%.
- *Normal*: every bot in 50–75 and spread 13.5 pass; platform 57.5 ≥ 56.0, SaaS 71.0 ≥ 63.5 and AI 66.5 ≥ 57.0 pass;
  hardware 67.5 is 1 pp under Hard + 5 (not re-run at 400 for lack of time).
- *Brutal*: SaaS 25.5% and the early-bankruptcy cap pass; platform 55.5, AI 46.0 and the average 42.0 fail.
- Item 16 and item 18 hold: Hard SaaS bankrupt before tick 1,000 11.5%; era medians 1995.0 / 2005.1.

**Open issues for the lead:**
1. **Hard hardware 64.8% (400 runs).** The round-2 easing (integrated 0.52, closed 0.3 / 8e10, minThirdParty 0.73)
   overshot. Routes at 400 runs: plain 129/202 (64%), integrated 53/91 (58%), closed 77/107 (72%). Next pass:
   closed back to 0.33 / 9e10 and `deviceComputeMult` 1 → 1.5 (both hardware-only; round 6 measured 48% at the round-1
   bars), checked at 200 runs, since 100-run passes under-read this bot by ~6 pp.
2. **Legacy does not scale with difficulty (structural).** Platform wins 51 / 57.5 / 55.5 on Hard / Normal / Brutal.
   Its bars are relative (share, third-party fraction), and stronger rivals add third-party revenue on the player's
   platforms as fast as they take share; lower Brutal demand cut hardware (−11 pp) but not platform. Proposed fix: a
   per-difficulty Legacy bar like `marketCapBarMult` (e.g. `legacyHoldMult` on `holdWeeks`, or a multiplier on
   `minEcosystem`), Hard = 1, Brutal ~1.2.
3. **Brutal AI 46% and average 42%.** Brutal's research cost 1.6 eases in from Normal over 20 years, so the AI bot's
   moonshot/Dominance routes barely feel it; with issue 2 fixed, Brutal `researchCostMult` or `easeInWeeks` is the
   next lever.

## M28 chunk D round 3 — per-difficulty Legacy hold, Hard hardware, Brutal research

**What changed** (2026-12-16, branch `m28/d`, SIM_RULES_REV 12):
- *Rules* (c193015): `DIFFICULTY[*].legacyBarMult` scales the Legacy hold before the milestone bank:
  `legacyHoldBase = round(victory.legacy.holdWeeks × legacyBarMult)`, `legacyHold = ceil(legacyHoldBase × (1 − bank))`
  (`victoryBars`; absent → 1, so old rows and saves keep the BALANCE hold). It covers all three Legacy variants. The
  win check (`wonPath` now takes the run's row), progress, blockers, Retire's near miss, front-runner pressure, claim
  previews, the panel's `bar.base`, the rule text and the report's Legacy section read it. Why the hold and not the
  `minEcosystem` floors: the hold is one number every Legacy variant and every consumer already reads through
  `victoryBars`; the floors are absolute dollars that compound with each row's `marketDemandMult` and differ between
  the open and Closed variants (and `legacyBars` is also read directly by `legacyLever.ts` and the runner). New test in
  victory.test.ts; Legacy-hold tests now read the Normal row. victory.md §2/§14 and midlate-game.md §1.1 updated.
- *Knobs* (2734fdf): Hard `closed` 0.3 / 8e10 → 0.33 / 9e10, `market.deviceComputeMult` 1 → 1.5, `legacy.minThirdParty`
  0.73 → 0.74, `integrated.share` 0.52 → 0.54. Normal `legacyBarMult` 0.85 (133 weeks), `marketDemandMult` 0.9 → 0.95,
  `marketCapBarMult` 1.2 → 1.25. Brutal `legacyBarMult` 1.4 (218 weeks), `researchCostMult` 1.6 → 1.75,
  `marketDemandMult` 0.7 → 0.65, `marketCapBarMult` 0.8 → 0.75. Goldens regenerated (only the rules hash and one score
  moved). Seed re-pick: estimator hardware 33 → 34 (33's pc is quoted 1.34x in the window; tolerance unchanged).

**Passes** (seed 1; HW / PL / SA / AI; 200 runs unless noted):

| Pass | Change (vs the row before) | Result | Fingerprint |
| --- | --- | --- | --- |
| 1 H | closed 0.33 / 9e10, deviceComputeMult 1.5 | HW 57.5, PL 54.5; HW 60.0 at 400 (runs 200–399: 62.5) | 5b5ab9af41bb6b9b; 400: e5ab3f10e2429f29 |
| 2 H | deviceComputeMult 2 (rejected) | HW 61.2 at 400 (halves 57.0 / 65.5) | ca76fc5198441666 |
| 3 H | deviceComputeMult 1.5, minThirdParty 0.74, integrated share 0.54 (kept) | HW 59.0 at 400 (halves 57.0 / 61.0), PL 49.5 | 38b7919dfbb6e7b6 / 7d4c7fca84ed1ab5 |
| 4 B | Brutal legacyBarMult 1.2, research 1.75 | 46.5 / 49.5 / 17.5 / 34.5 (avg 37.0) | 1fa5cbca93e8d470 |
| 5 B | legacyBarMult 1.4, demand 0.65, Market Cap bar 0.75 | 37.0 / 40.0 / 17.5 / 32.5 (avg 31.75) | 2babe626f62b94c4 |
| 6 N | Normal legacyBarMult 0.85 | 66.0 / **52.5** / 69.5 / 66.0 | 601547c5e405ad69 |
| 7 N | demand 0.95, Market Cap bar 1.25 (final, all bots) | 68.5 / **51.5** / 67.0 / 69.0 | dc57628c6d27d757 |

Notes.
- `deviceComputeMult` is a weak hardware lever (1.5 and 2 read within noise of each other at 400 runs). The hardware
  bot's binding Legacy term is the ecosystem floor: in Hard wins the median weeks with the ecosystem met (160) equal
  the weeks with all terms met (156), i.e. the win follows the floor; in Brutal losses the ecosystem held a median 105
  weeks against 1,053 for share. The platform bot's binding term stays third-party (Hard losses: median 12 weeks at
  ≥ 0.74).
- The hold multiplier is weak on its own: Brutal winners finish around tick 2,750 of 3,495, so a longer hold rarely
  runs out the clock. Brutal 1.2 moved platform and hardware little (with research 1.75 hardware even rose); demand
  0.65 with hold 1.4 cut both ~10 pp. On Normal, hold 0.85 and demand 0.95 left the platform bot at 51.5–52.5.
- Brutal eases in from the Normal row, so Normal's demand step moved the Brutal final against pass 5 (SaaS 17.5 → 14.0,
  AI 32.5 → 27.5, hardware 37.0 → 31.5).

**Final gates** (commit 2734fdf, rules hash a0450bd8aef2538a, seed 1, 200 runs per bot, all bots, from a clean clone;
near-bound bots re-run at 400 runs from the same clone). **Hard 6/6 PASS; Normal fails only platform ≥ Hard + 5;
Brutal passes with SaaS on its floor.**

| Difficulty | HW | PL | SA | AI | Avg | Spread | probe-poach (vs parent) | Median win tick | Bankrupt < 1,000 | Era 3 / 4 | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | --- |
| Hard | 57.0 (400: 59.0) | 49.5 | 58.5 | 52.0 | 54.25 | 9.0 | 13.0% vs 57.0% (44 pp below): ok; other probes 0% | 3087 | SaaS 11.5% (0 low fill) | 1995.1 / 2005.2 | 7c80125ebdf6c999 |
| Normal | 68.5 | **51.5** (not ≥ 54.5) | 67.0 | 69.0 | 64.0 | 17.5 | 25.0% | 2991 | SaaS 4.0%, others ≤ 0.5% | 1994.4 / 2004.4 | dc57628c6d27d757 |
| Brutal | 31.5 | 38.0 | 14.0 (400: **15.0**) | 27.5 | 27.75 | 24.0 | 13.5% | 3012 | SaaS 3.0%, AI 1.0%, others 0% | 1995.5 / 2005.2 | f798d6f92f640ffc |

400-run fingerprints: Brutal SaaS acf1bf97856f0bb4 (15.0%); Hard hardware 38b7919dfbb6e7b6 (59.0%, identical to pass 3).

- *Hard*: all six requirements pass (spread 9.0; SaaS 58.5 is the top bot). Items 16 and 18 hold.
- *Normal*: every bot in 50–75, spread 17.5. Hard + 5: hardware 68.5 ≥ 62.0, SaaS 67.0 ≥ 63.5, AI 69.0 ≥ 57.0 pass;
  platform 51.5 < 54.5 fails.
- *Brutal*: every bot in 15–45 (SaaS at exactly 15.0% over 400 runs), average 27.75, early bankruptcy ≤ 3% per bot.

**Open issues for the lead:**
1. **Normal platform is not above Hard (structural).** Platform wins 49.5 / 51.5 on Hard / Normal. Its binding term is
   the third-party fraction, a ratio of rival revenue on the player's platforms: weaker Normal rivals (competence 1 vs
   1.15) earn less there, so an easier difficulty does not make the platform's Legacy easier. A shorter Normal hold
   (0.85) and more demand (0.95) moved it by noise. Proposed fix: extend the per-difficulty Legacy bar to the
   third-party term, e.g. `legacyThirdPartyMult` on `minThirdParty` (and the integrated bar), Normal ~0.95, Hard 1.
2. **Brutal SaaS sits on the 15% floor** (14.0 at 200, 15.0 at 400). Next lever: Brutal `marketCapBarMult` 0.75 → 0.7
   (SaaS-only). Note that Brutal eases in from the Normal row, so Normal knobs move Brutal too.
3. **Hard hardware is near the ceiling** (59.0% at 400) and its lever is the ecosystem floor, not compute
   (`deviceComputeMult` 1.5 vs 2 is noise). If it drifts over 60, raise `legacy.closed.minEcosystem` or
   `legacy.minEcosystem` (the latter is shared with the platform bot).

## M28 chunk D round 4 — per-difficulty Legacy third-party bar, Brutal SaaS, Hard hardware margin

**What changed** (2026-12-16, branch `m28/d`, SIM_RULES_REV 12):
- *Rules* (ce8bbf9): `DIFFICULTY[*].legacyThirdPartyMult` scales `legacy.minThirdParty` and
  `legacy.integrated.minThirdParty` (the Closed variant has no third-party bar). `legacyBars(state, balance, diff)`
  applies it (absent → 1), and `victoryBars` passes the run's row, so it reaches the win check, progress, the milestone
  metric, blockers, the panel's Integrated row, Retire, claim previews, the Legacy lever (`legacyLever.ts`), the rule
  text, the runner's per-term Legacy weeks and the report's Legacy section. Every row was 1 in that commit (only the
  rules hash in the goldens moved). Tests in victory.test.ts (open, integrated and Closed bars; a win that needs the
  eased bar; the blocker text). victory.md §14 updated.
- *Knobs* (323e9cf): Normal `legacyThirdPartyMult` 0.96 and `legacyBarMult` 0.85 → 1 (the round-3 hold step moved
  the platform bot by noise); Brutal `marketCapBarMult` 0.75 → 0.7; `legacy.closed.minEcosystem` 9e10 → 1e11. Goldens
  regenerated (rules hash only); two blocker tests now read the Normal third-party bar. No seed re-picks.

**Passes** (seed 1; win %):

| Pass | Change | Result | Fingerprint |
| --- | --- | --- | --- |
| 1 H | closed minEcosystem 1e11 | hardware 56.2 at 400 (halves 54.0 / 58.5) | 18ac3db91567314d |
| 2 N | + Normal third-party 0.95 (hold 0.85) | hardware **75.5**, platform 63.5 (200) | 2d55e706688484d4 |
| 3 B | Brutal Market Cap bar 0.7 | SaaS 21.2 at 400 | 206bc5b641a16c27 |
| 4 N | Normal third-party 0.96, hold 1 (kept) | hardware 69.5, platform 57.5, AI 69.0 (200) | 2147506161d18682 |

Notes. The third-party bar is the platform bot's lever on Normal (0.95 → +12 pp against round 3) but it moves the
hardware bot's open route as much, so the step is small (0.96). The closed floor is a clean hardware lever (the
platform bot never takes Vertical Integration).

**Final gates** (commit 323e9cf, rules hash 38edd17a0c432d99, seed 1, 200 runs per bot, all bots, from a clean clone;
near-bound bots at 400 runs). **Every gate passes on all three difficulties.**

| Difficulty | HW | PL | SA | AI | Avg | Spread | probe-poach (vs parent) | Median win tick | Bankrupt < 1,000 | Era 3 / 4 | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | --- |
| Hard | 54.0 (400: 56.2) | 49.5 | 58.5 (400: 58.8) | 52.0 | 53.5 | 9.0 | 13.0% vs 54.0% (41 pp below): ok; other probes 0% | 3088 | SaaS 11.5% (0 low fill) | 1995.1 / 2005.2 | 4a5e476dc3bc9fc7 |
| Normal | 69.5 | 57.5 | 67.0 | 69.0 | 65.75 | 12.0 | 24.5% | 2991 | SaaS 4.0%, others ≤ 0.5% | 1994.4 / 2004.4 | 86c7dfbfea2ea2ce |
| Brutal | 31.0 | 38.0 | 21.5 | 30.5 | 30.25 | 16.5 | 13.5% | 3066 | SaaS 3.0%, AI 1.0%, others 0% | 1995.5 / 2005.2 | bf09345f46a24953 |

400-run fingerprints: Hard hardware 18ac3db91567314d (56.2%, same Hard rules as the final); Hard SaaS 27dae274805963fa (58.8%);
Brutal SaaS 206bc5b641a16c27 (21.2%, same Brutal rules).

- *Hard*: 6/6 PASS; hardware 3.8 pp under 60 at 400 runs; SaaS is the top bot. Items 16 and 18 hold.
- *Normal*: every bot in 50–75, spread 12.0; ≥ Hard + 5: hardware 69.5 ≥ 59.0, platform 57.5 ≥ 54.5, SaaS 67.0 ≥ 63.5,
  AI 69.0 ≥ 57.0.
- *Brutal*: every bot in 15–45, average 30.25, early bankruptcy ≤ 3% per bot.

**Open (no gate failing):** Normal platform clears Hard + 5 by 3 pp and Normal SaaS by 3.5 pp; the next levers are
Normal `legacyThirdPartyMult` (0.95 lifts platform but takes hardware to the 75 ceiling) and Normal
`marketCapBarMult`. Hard SaaS is the bot nearest a Hard bound (58.8% at 400, under the 60 ceiling); its lever is `victory.marketCap.threshold`.

## M29 part A (2026-12-18): rules rev 13 (sim rules fixes D1, L1, L4/L5, D5/E14, E1/E6, acquisition revenue)

Seed 1, 200 runs per bot, all bots, from clean clones. Hard and Brutal at 4728454 (rules 13, before the Normal retune;
the retune changes only the Normal difficulty row, so those runs are unchanged at the final commit). Normal at fbe397f.

| Round | Change | Result | Fingerprint |
| --- | --- | --- | --- |
| 0 H | rules 13, no knob change | HW 54.5 / PL 44.5 / SaaS 54.0 / AI 57.0, spread 12.5, 6/6 | 6e5d8a81a7b511ed |
| 0 B | rules 13, no knob change | HW 34.5 / PL 37.5 / SaaS 23.5 / AI 36.0, average 32.9 | 824cdcc6f573f824 |
| 0 N | rules 13, no knob change | HW **58.0** (< Hard + 5 = 59.5) / PL 65.5 / SaaS 59.5 (0.5 pp over its floor) / AI 67.0 | 80aa8488cfdab792 |
| 1 N | Normal legacyThirdPartyMult 0.96 → 0.95, marketCapBarMult 1.25 → 1.2 | HW **59.0** / PL 68.5 / SaaS 69.0 / AI 67.0 | 265357db02ba0922 |

**Final gates.**

| Difficulty | HW | PL | SA | AI | Avg | Spread | probe-poach (vs parent) | Median win tick | Bankrupt < 1,000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| Hard | 54.5 | 44.5 | 54.0 | 57.0 | 52.5 | 12.5 | 15.5% vs 54.5% (39 pp below): ok; other probes 0% | 3096 | SaaS 6.5%, AI 2.5%, HW 0.5% |
| Normal | 59.0 | 68.5 | 69.0 | 67.0 | 65.9 | 10.0 | 18.5% | 3077 | SaaS 2.0%, AI 0.5% |
| Brutal | 34.5 | 37.5 | 23.5 | 36.0 | 32.9 | 14.0 | 10.0% | 3106 | SaaS 1.5%, AI 0.5% |

- *Hard*: 6/6 PASS (42/42 doctrines). No bot within 2 pp of a bound (AI 3 pp under 60), so no 400-run reruns.
- *Brutal*: every bot in 15–45, average 32.9 (2.1 pp under 35), bankruptcy before tick 1,000 ≤ 1.5% per bot: PASS.
- *Normal*: every bot in 50–75. ≥ Hard + 5: platform, SaaS and AI pass; **hardware fails (59.0 < 59.5)**.

**Open: Normal hardware.** Under M28 Normal hardware was 69.5%. Rules 13 moved it to 58.0% while Hard hardware stayed at
54.5% (M28: 54.0%). The third-party bar is not its binding term: 0.95 gave it +1 pp and platform +3 pp. The weak-bot
alarm flags it (Normal not ≥ Hard + 10). Inspect the bot before tuning further. Candidates for the cause are the bot
event scorer, which now prices "weeks of burn" on the sim's event burn (no compute) instead of max(burn, −net), and the
product-scoped revenue costs. If it is a knob question, Normal `legacyBarMult` (a shorter hold) lifts hardware and
platform together. Platform is at 68.5, so it has 6.5 pp to the 75 ceiling.

**2026-12-18 M29 re-run at 400 (lead).** Normal hardware (59.0 at 200, 0.5 pp under Hard + 5) re-run at 400 runs
with Hard hardware, seed 1, both on the part A rules: Normal hardware **59.3%** (54.4–64.0), Hard hardware **51.2%**
(46.4–56.1). Normal ≥ Hard + 5 holds by 3.1 pp; no further tuning. Reports: `reports/balance-normal-hardware400.md`,
`reports/balance-hard-hardware400.md`. The merged M29 build (parts A+B+C, rules hash 36c572200bbcb7b6) plays these
bots identically to part A's branch (24-run Normal spot check: identical JSON; replay goldens differ only in the
hash), so part A's gate reports stand for it.

## M30 balance round 1 (2026-12-18): contract research, the earlier era 6, merged part A rules

Branch `m30/balance` (from m30/part-b; m30/build 522df5b merged mid-round, so passes 5 on are on the A+B rules).
Rules hash **032dcf6109dda957** (commit 630ae6d). Seed 1 throughout.

**Starting point.** Part B's 60-run Hard sanity: HW 65 / PL 48 / SaaS 88 / AI 83. A one-game trace (hardware, Hard,
seed 3, part B knobs) showed why the price never mattered: the bot spent $0.1–8M a week on labs against $1B–$5.8T
of cash ($6B over the whole game, 0.1% of its cash), capped by `labCapFrac` of the ceiling every quarter from 1998 on;
labs were 32% of all its RP. Even at premium 100 a SaaS game spent $0.5T against $25T. So for a strategy-bot-sized
company the ceiling (`maxMult`), not the price, sets the labs' strength, and no premium a player would ever pay makes
the labs a cash sink at Hard's mid-game cash levels.

**Passes** (Hard unless marked; win % HW / PL / SaaS / AI; era 6 = median start tick of the four bots).

| Pass | Change | Runs | Result | Era 6 |
| --- | --- | ---: | --- | --- |
| 0 | part B knobs (lead's sanity) | 60 | 65 / 48 / 88 / 83 | 2021–2023 |
| 1 | maxMult 1 → 0.5 | 60 | 60 / 57 / 80 / 85 | 2021–2026 |
| 2 | bots without labs, 5→6 target 0.2 (probe) | 60 | 30 / 70 / 50 / 65 | 2021–2025 |
| 3 | maxMult 0.3, premium 25, bots labCapFrac 0.9 | 60 | 53 / 48 / 77 / 88 | 2021–2026 |
| 4 | + minEra 3 → 4 | 60 | 47 / 47 / 85 / 73 | 2021–cap |
| 5 | SaaS calibration, Market Cap win off | 100 SaaS | held ≥ 5.8 / 6.0 / 6.2e13: 57 / 51 / 46% | |
| 6 | threshold 6.0e13, moonshot costMult 2.0 | 60 | 47 / 47 / 38 / 68 | |
| 7 | merged m30/build (part A); + Hard dominanceBarMult 1.05 | 100 | 48 / 41 / 56 / 63 | 2021–cap |
| 8 | dominance 1, chanceAdd −0.32, Hard legacyThirdPartyMult 0.97 | 100 | 51 / 51 / 56 / 62 | |
| 9 | premium 25 → 3 (lead: keep the price within reach), costMult 2.15 | 100 | 54 / 51 / 56 / 63 | 2021–cap |
| 10 N | Normal, same knobs | 100 | 68 / 64 / 68 / 70 | 2021–2025 |
| 11 B | Brutal, costMult 2.4 | 100 | 26 / 39 / 46 / 38 | |
| 12 B | Brutal marketCapBarMult 0.8 / 0.75 | 100 SaaS | 19 (0.8) | |
| 13 | committed 894554c (threshold 6.0e13, costMult 2.4, dominance 1), all bots | 200 | 53 / 52 / 58.5 / **70.5** | |
| 14 | AI only: Hard dominanceBarMult 1.02 / 1.04 | 200 AI | 67 / 63 (first 100 seeds 54, last 100 72) | |
| 15 | AI only, dominance 1.04: costMult 2.8 / 3.2 / 2.8 with chanceAdd −0.36 | 200 AI | 58.5 / 57 / 57 | |
| 16 B | threshold 6.1e13; Brutal legacy hold 1.45; + third-party 1.02 | 200 | PL 45.5 → 43.5 → 37 | |

Notes.
- SaaS and AI are the research-elastic bots: both win in era 6 (Market Cap needs era 6; the AI's moonshots are era-6
  nodes), so earlier eras 5/6 give them years more to finish. Any working lab plus L13 lifts them 15–40 pp at the old
  bars; the bars (Market Cap threshold, moonshot cost, Dominance bar) absorb that, not the labs.
- A dearer moonshot mostly moves the AI bot's wins to Dominance: its segment shares sit right on the bar, so
  `dominanceBarMult` 1 / 1.02 / 1.04 reads 70.5 / 67 / 63% with the same moonshot. Hard Dominance wins are 61 at 1.0
  and 42 + 1 at 1.04.
- minEra 4 keeps era 3 → 4 on its M29 dates (HW 2007, PL 2002, SaaS 2005, AI 2004) and puts the labs where Hard's
  idle cash piles up (era 4: $5.9B → $74B). At premium 3 the labs still cost a rounding error once rich (hardware,
  seed 3: ~$5M a week against $50B–$1.25T of cash) and add ~20% of the bot's lifetime RP.
- Second-half seeds (runs 100–199) are much stronger for the AI bot (72 vs 54 at the same knobs): 100-run samples
  read 4–8 pp low against 200.

**Knobs changed** (old → new):

| Knob | Old | New | Why |
| --- | --- | --- | --- |
| `research.contract.minEra` | 3 | 4 | labs where the idle cash is; era 3 → 4 back on its M29 dates |
| `research.contract.premium` | 1.5 | 3 | lab RP at 3× an in-house point (lead: ≤ 4); a choice while era-4 cash is still thin |
| `research.contract.maxMult` | 1 | 0.3 | the ceiling sets the labs' strength; +30% of own RP at most |
| bots `FRAMEWORK.labCapFrac` | 0.5 | 0.9 | spend is negligible to a rich company, so a sensible player buys near the ceiling |
| `victory.marketCap.threshold` | 4.65e13 | 6.1e13 | SaaS 85% → 56% (earlier era 6 and labs) |
| `victory.moonshot` costMult / chanceAdd | 1.75 / −0.26 | 2.8 / −0.36 | AI 73% → 56% with the Dominance bar |
| Hard `dominanceBarMult` | 1 | 1.04 | AI's fallback Dominance (61 wins at 1 → 42) |
| Hard `legacyThirdPartyMult` | 1 | 0.97 | platform 41% on the merged rules |
| Brutal `marketCapBarMult` | 0.7 | 0.75 | Brutal SaaS 46% at 0.7, 19% at 0.8 (with the new threshold) |
| Brutal `legacyBarMult` / `legacyThirdPartyMult` | 1.4 / 1 | 1.45 / 1.02 | Brutal platform 45.5% → 37% |

Unchanged: `world.eraTechTarget` 5→6 stays 0.27 (L13 holds with the labs at 0.3 from era 4); Normal row; story row.
Tests: lab tests read `contract.minEra`; the Dominance reach tests read the Hard bar; the m30 "bar is 1" test now
bounds the multiplier; estimator seed saas 44 → 46 (44's network gear 2 quoted 1.48×; 45 also misses); golden
busiest run platform #3 → #8 (44.4k actions vs 43.9k, hardware #17 44.2k; hardware and platform runs 0–29).

**Final gates** (commit 630ae6d, rules hash 032dcf6109dda957, 200 runs per bot, all bots. Normal and Brutal ran with
only `golden.test.ts` modified in the tree, so the sim is the commit's.)

| Difficulty | HW | PL | SA | AI | Avg | Spread | probe-poach (vs parent) | Median win tick | Bankrupt < 1,000 | Era 5 / 6 (HW, PL, SA, AI) | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | --- |
| Hard | 51.0 | 52.0 | 56.0 | 56.0 | 53.75 | 5.0 | 20.5% vs 51.0% (30.5 pp below): ok; other probes 0% | 2893 | SaaS 10.5%, AI 3.0% | 2016/2011/2016/2013 · cap/2025/2025/2021 | 1d1f7066c35eff39 |
| Normal | 63.5 | 64.5 | 65.0 | 69.5 | 65.6 | 6.0 | 31.5% | 2787 | SaaS 2.0%, AI 1.0% | 2013/2011/2015/2011 · 2025/2025/2024/2021 | cd11e71ff492787e |
| Brutal | 29.5 | 37.0 | 24.5 | 30.5 | 30.4 | 12.5 | 12.0% | 3012 | SaaS 2.5%, AI 0.5% | 2016/2013/2016/2013 · 2027/2025/2025/2021 | e39aa83fcd0a259d |

- *Hard*: 6/6 PASS (42/42 doctrines). No bot within 2 pp of a bound (SaaS and AI 4 pp under 60), so no 400-run reruns.
  Dominance: 43 of 430 strategy-bot wins (10.0%; AI 42, SaaS 1).
- *Normal*: every bot in 50–75; ≥ Hard + 5: HW 63.5 ≥ 56, PL 64.5 ≥ 57, SaaS 65.0 ≥ 61, AI 69.5 ≥ 61: PASS.
- *Brutal*: every bot in 15–45, average 30.4, early bankruptcy ≤ 2.5% per bot: PASS.
- *L13*: era 6 median start before the 2028 cap (tick 2608) for platform, SaaS and AI on all three difficulties; the
  hardware bot meets the cap on Hard (its Legacy wins often end runs before era 6: 84% reach it) and 2025 / 2027 on
  Normal / Brutal. The inert `probe-garage` still starts era 6 at the cap.

**Open for the lead:**
1. **Contract research is not a cash sink (structural).** Its price is indexed to researcher pay, while a strategy
   bot's cash grows to $50B–$25T; at any premium ≤ 4 the labs cost ~0.1% of cash once era 4 is under way, so a
   sensible player always buys to the ceiling and the feature is "+maxMult × own RP from era 4". At 0.3 that is a real
   boost, not a dominant one, but D15's "idle cash" problem is not solved. Proposed fix: price the labs on the
   company's scale, e.g. p0 = max(premium × researcher price, k × trailing annual revenue / in-house RP), so the
   ceiling costs a fixed share of revenue (and of market cap for the Market Cap path); or let the ceiling grow with
   spend in log steps so more money buys more, slowly.
2. **Hard SaaS early bankruptcy 10.5%** (median tick 418, 1986) on the merged rules (M29: 6.5%; part B alone 10%).
   Before any lab, so part A's D8 equity pricing or part B's pay ramp. Not a Hard gate, but the bot's early runway
   rule should be checked.
3. **The AI bot sits on the Dominance bar.** Its win rate moves 4 pp per 0.02 of `dominanceBarMult`, and its seeds
   split 54 / 72 between the two halves of the sample. Hard Dominance is exactly 10.0% of strategy wins; any further
   AI cut through the moonshot pushes wins into Dominance, any cut through the bar takes Dominance under 10%.

## M31 Hard SaaS (2026-12-19): early bankruptcy back under the M29 rate

Branch `m31/balance` (from release/v1 0acf35b, M30 rules hash 032dcf6109dda957). Seed 1 throughout.
Rules hash **d47ded9ea88b70ad** (SIM_RULES_REV 15).

**Cause.** All 21 Hard SaaS bankruptcies before tick 1,000 (median tick 418) die 90–250 weeks after era 2 opens at
tick 260, before any lab (era 4) and with no equity-for-cash event (D8) on the way down: in the traced seeds the bot
took the `recession_hits` equity choice when critical, so D8 did not cost it cash. The trigger is the M30 E2 pay ramp.
`company.wageIndex` climbs 1.0 → 1.6 over 52 weeks after era 2, and salaries, rent and overhead follow it, but the bot's
money model (`moneyOf`) read last week's burn. During the ramp every hire looked up to 37.5% cheaper than it would cost a
year later (1/1.6), so the SaaS bot grew from 5 to 16–30 staff on a $5–9k a week revenue (run 3: burn $1.7k → $16k a week). It
then sat in the hold tier (runway just over its 30 weeks) with flat revenue, topped up with small rounds and 156-week
loans, and only laid people off at the critical tier (under 6 weeks), when severance plus debt service took the
rest. On the M29 step the bot saw the full era-2 price at once and hired fewer.

**Fix (bots only, plus one Hard knob).**
1. `tools/balance/bots/common.ts` `wageRampExtra`: during a pay ramp, money and runway tiers count the pay-linked burn
   (salaries, rent, other opex) at the level the ramp ends at, as the M30 part C era ramp note tells a player. All
   strategy bots and probes; the naive and random bots don't use the money model and are unchanged.
2. `people.ts` `cutLayoffs`: at the cut tier (runway under 13 weeks) with no term sheet open, lay off one person a week
   (lowest output per $) until the runway is back to 13 weeks. Policy row `cutLayoffsPerWeek`, SaaS only (pass 4).
3. Hard `marketCapBarMult` 1 → 1.03: the saved runs lifted Hard SaaS to 62% at 400 runs.

**Passes** (Hard; win % HW / PL / SaaS / AI; "bk" = SaaS bankrupt before tick 1,000).

| Pass | Change | Runs | Result | SaaS bk |
| --- | --- | ---: | --- | --- |
| 0 | M30 rules and bots (reproduced) | 200 SaaS | SaaS 56.0 | 10.5% (21, median 418) |
| 1 | ramp-aware money model | 200 all | 51.0 / 52.0 / 59.5 / 57.0; probe-poach 21.0 | 6.0% (12) |
| 1b | same | 400 SaaS | SaaS 62.0 (> 60) | 6.75% (27) |
| 2 | + Hard marketCapBarMult 1.02 | 400 SaaS | 59.0 (first 200: 55.5) | 6.0% / 6.75% |
| 3 | + cut-tier layoffs, all strategy bots | 400 SaaS | 59.75 (first 200: 54.0) | 2.5% / 2.75% |
| 4 | + bar 1.03 | 200 all | 51.0 / 52.0 / 52.5 / 57.5; **probe-poach 39.5** (11.5 pp under HW): FAIL | 2.5% |
| 5 | cut-tier layoffs SaaS only (final) | 200 all | 51.0 / 52.0 / 52.5 / 56.5; probe-poach 21.0 | 2.5% (5, median 446) |
| 5b | same | 400 SaaS | 58.5 (first 200: 52.5, last 200: 64.5) | 2.75% |

Notes.
- Pass 4: on the hardware bot, cut-tier layoffs keep probe-poach alive (bankrupt 126 → 63 of 200): it trims its weakest
  staff and keeps poaching stars. The hardware bot itself was unchanged (0 early bankruptcies, 51.0% both ways), so
  only the SaaS row trims early.
- Against the M30 report, the final Hard run changed 3 hardware and 2 platform games of 200 (win rates the same, 51.0 /
  52.0), 27 AI games (56.0 → 56.5; 57.0 in pass 1 at bar 1; early bankruptcies 3.0% throughout) and 124 probe-poach
  games (20.5 → 21.0).
- Hard SaaS seeds split 52.5 / 64.5 between runs 0–199 and 200–399 (as the AI bot's did in M30).

**Knobs changed** (old → new): Hard `marketCapBarMult` 1 → 1.03. Bots: `wageRampExtra` in the money model;
`BOT_POLICY.*.cutLayoffsPerWeek` (saas 1, others 0). Goldens regenerated (only the rules hash changed; busiest run
platform #8 still 44,389 actions); demandEstimate seeds unchanged and passing. `report.test.ts` reads Hard's bar.

**Final gates** (200 runs per bot, seed 1, rules hash d47ded9ea88b70ad; Hard all bots, Normal and Brutal strategy bots.)

| Difficulty | HW | PL | SA | AI | Avg | Spread | probe-poach (vs parent) | Median win tick | Bankrupt < 1,000 | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | --- |
| Hard | 51.0 | 52.0 | 52.5 | 56.5 | 53.0 | 5.5 | 21.0% vs 51.0% (30.0 pp below): ok; other probes 0% | 2864 | SaaS 2.5%, AI 3.0% | a7e20968ced49287 |
| Normal | 63.5 | 64.5 | 64.0 | 69.5 | 65.4 | 6.0 | — | — | SaaS 0.5%, AI 1.0% | 3f441a46831859a0 |
| Brutal | 28.0 | 37.0 | 28.5 | 30.5 | 31.0 | 9.0 | — | — | SaaS 1.0% | afd8e07a13ee6c33 |

- *Hard*: 6/6 PASS (42/42 doctrines). No bot within 2 pp of a bound at 200. Dominance 44 of 424 strategy-bot wins
  (10.4%; AI 43, SaaS 1).
- *Normal*: every bot in 50–75; ≥ Hard + 5: HW 63.5 ≥ 56, PL 64.5 ≥ 57, SaaS 64.0 ≥ 57.5, AI 69.5 ≥ 61.5: PASS.
- *Brutal*: every bot in 15–45, average 31.0, early bankruptcy ≤ 1% per bot: PASS.

**Open for the lead:**
1. Hard SaaS reads 52.5% at 200 runs but 58.5% at 400 (its later seeds win 64.5%): within 1.5 pp of the 60% cap on the
   larger sample. A further SaaS gain (or a lower Market Cap bar) would cross it; 1.04 would buy ~1.5 pp of room.
2. probe-poach survives on any bot that trims payroll early (pass 4: 39.5%, 11.5 pp under hardware). The probe gate holds
   only because the hardware bot waits for the critical tier: poaching's cost is the cash crunch, not the strategy.
3. Dominance sits at 10.4% of Hard strategy-bot wins (all but one from the AI bot); still the M30 bar sensitivity.

## M35 leftovers (2026-12-19): labs priced on company size, the Dominance hold as a credit clock

Branch `m35/leftovers` (from m31/build 57a96d5, M31 rules hash d47ded9ea88b70ad). Spec `docs/specs/m35-leftovers.md`.
Rules rev 16 (`fa909f8` rules, `3d07cb9` knobs), rules hash **3bc5f2773bbbf70f**. Seed 1 throughout. The harness gained
`--no-labs` and a "Contract research and the Dominance clock (M35)" table (labs ÷ revenue in era 4+ and eras 5–6, the
era-6 median Dominance margin x, the longest run at x ≥ 1).

**Pass 0 (M31 rules, Hard, 100 runs per strategy bot).** HW 52 / PL 51 / SaaS 46 / AI 51. Labs cost 0.14 / 0.19 / 0.09
/ 0.15% of revenue in era 4+. The cause in the spec holds: the AI bot's era-6 median x (5th-best share ÷ bar) spreads
over 0.35–0.95 (median 0.76); 32 of 100 runs ever held the bar, 21 for 52+ weeks straight, and lost runs broke off
after 71, 42, 39, 25 weeks at the bar. No other bot gets near it (median x 0.55–0.58).

**Passes** (Hard unless marked; 200 runs per bot; win % HW / PL / SaaS / AI; Dom = Dominance wins / strategy-bot wins).

| Pass | Change | Result | Dom | Notes |
| --- | --- | --- | --- | --- |
| 1 | rules rev 16 (halfCeilingShare 0.03, band 0.1), M31 knobs | 57.0 / 59.5 / 36.5 / **74.5** | 88 / 455 (19%) | labs 9.2–9.4% of revenue; SaaS median value held 13 wk −3.5% |
| 1n | same, `--no-labs` | 52.0 / 49.5 / 8.0 / 42.5 | 32 / 304 | labs − no-labs: +5 / +10 / +28.5 / +32 |
| 2 | Hard marketCapBarMult 1.03 → 0.96, dominanceBarMult 1.04 → 1.14, costMult 2.8 → 3.6 | 58.0 / 57.0 / 52.5 / 54.0 | 39 / 443 (8.8%) | Dominance under 10% |
| 3 | band 0.1 → 0.15, Hard bar 1.18, costMult 4.0, all bots | 58.5 / 57.0 / 52.5 / 49.5 | 46 / 435 (10.6%) | 6/6 |
| 3 N | Normal marketCapBarMult 1.2 → 1.12, dominanceBarMult 1 → 1.14 | 61.5 / 60.5 / 65.5 / 60.5 | | HW, PL under Hard + 5 |
| 3 B | Brutal marketCapBarMult 0.75 → 0.7, dominanceBarMult 1 → 1.1 | 26.0 / 37.5 / 28.0 / 33.0 | | avg 31.1: pass (final) |
| 4 | Hard bar 1.16, Hard legacyThirdPartyMult 0.97 → 0.98, all bots | 57.5 / 53.5 / 52.5 / 56.0 | 61 / 439 (13.9%) | 6/6 (final) |
| 4 N | Normal legacyThirdPartyMult 0.95 → 0.94, bar 1.12 | 62.5 / 65.0 / 65.5 / 63.5 | 87 / 513 | ≥ Hard + 5: pass (final) |

AI-only sweeps (Hard, 200 runs; bar = Hard dominanceBarMult; d / m = Dominance / moonshot wins):

| band | costMult | bar → AI % (d / m) |
| --- | --- | --- |
| 0.1 | 2.8 | 1.04 → 74.5 (75 / 52); 1.10 → 67.0 (50 / 62); 1.16 → 56.5 (24 / 68) |
| 0.1 | 3.6 | 1.10 → 59.0 (62 / 33); 1.14 → 54.0 (39 / 44) |
| 0.1 | 4.0 | 1.06 → 62.0 (78); 1.10 → 56.0 (63 / 28); 1.12 → 52.0 (55 / 28); 1.14 → 48.0 (45 / 30) |
| 0.1 | 4.4 | 1.10 → 53.5 (67 / 18) |
| 0.15 | 4.0 | 1.06 → 64.5 (86); 1.10 → 61.5 (78); 1.14 → 58.5 (68); 1.16 → 56.0 (61, pass 4); 1.18 → 49.5 (46, pass 3) |

Notes.
- *Labs (part A)* now cost the strategy bots 9.2–9.5% of revenue in era 4+ and in eras 5–6 (was 0.09–0.19%), every bot
  that buys at all: the bots keep `labCapFrac` 0.9, which at the size price is ln 10 / ln 2 × 3% = 10% of revenue, so
  the bots still buy ~90% of the ceiling, now at a real price. The price lands on the Market Cap path (SaaS −16 pp at
  the old bar), so the bar comes down ~7% on every difficulty.
- *Labs vs no labs* is far over the spec's ±10 pp for SaaS and AI (and borderline for platform); see the final
  `--no-labs` numbers below. The gap is the research speed, not the price: without labs, platform and SaaS start era 6 at
  the 2028 cap (2608) instead of 2025, and the research-elastic bots (SaaS needs era 6 for Market Cap, the AI's moonshots
  are era-6 nodes) lose years. The M30 log already said so: "any working lab plus L13 lifts them 15–40 pp at the old
  bars; the bars absorb that". A price cannot shrink that gap without making the labs too dear to buy; `maxMult` or the
  bars would have to move.
- *Dominance (part B)* at the M31 bars lifted the AI bot 18 pp (Dominance 75 wins). A higher bar alone took Dominance under
  10% of strategy wins (it pushes the AI back to its moonshot), so the moonshot is dearer (costMult 4.0) and the bar does
  the rest. HW and PL lose their few Dominance wins above a bar of ~1.14.
- *Slope*: at band 0.1 the Hard AI bot lost 3.5 pp per 0.02 of the bar (1.06–1.14, costMult 4.0), so band 0.15 (the
  spec's fallback), which read 1.5 pp over 1.06–1.14. The spec's 400-run measure at the final bar reads steeper (below).
- *Hardware and platform rose* ~6 pp on Hard with the M35 rules (M31 51 / 52; pass 1 57 / 59.5) and sit at 52 / 49.5
  without labs. Not traced; Hard legacyThirdPartyMult 0.98 brings platform back to 53.5.
- *L13* holds: era 6 median start before the 2028 cap (tick 2608) for platform, SaaS and AI on all three difficulties
  (Hard 2485 / 2454 / 2295, Normal 2469 / 2404 / 2295, Brutal 2482 / 2502 / 2295); hardware meets the cap on Hard as
  before (81% reach era 6), 2461 Normal, 2586 Brutal.

**Knobs changed** (old → new):

| Knob | Old | New | Why |
| --- | --- | --- | --- |
| `research.contract.halfCeilingShare` | — | 0.03 | new (spec); labs ≈ 9.3% of revenue for the bots |
| `victory.dominance` band / maxRate / maxFade | — | 0.15 / 2 / 2 | new; band 0.1 → 0.15 for the slope (spec fallback) |
| `victory.moonshot.costMult` | 2.8 | 4.0 | moves AI wins to Dominance (≥ 12% of strategy wins) |
| `dominanceBarMult` Normal / Hard / Brutal | 1 / 1.04 / 1 | 1.12 / 1.16 / 1.1 | the softer hold lifted the AI bot |
| `marketCapBarMult` Normal / Hard / Brutal | 1.2 / 1.03 / 0.75 | 1.12 / 0.96 / 0.7 | labs cost the SaaS bot ~9% of revenue |
| `legacyThirdPartyMult` Normal / Hard | 0.95 / 0.97 | 0.94 / 0.98 | Normal HW / PL ≥ Hard + 5; Hard HW off the 60 cap |

Unchanged: `research.contract` premium / maxMult / minEra (3 / 0.3 / 4), bots `labCapFrac` 0.9, `eraTechTarget`.
Goldens regenerated (busiest run platform #8 still 45,018 actions); demandEstimate seeds unchanged and passing.

**Labs vs no labs** (Hard, 200 runs, `--no-labs`): at the final knobs HW 49.0 / PL 48.5 / SaaS 23.5 / AI 23.5, so labs −
no labs = +8.5 / +5.0 / **+29.0** / **+32.5** (spec: ≤ 10). On the M31 rules (labs at ~0.1% of revenue) the gap was
already SaaS 52.5 − 7.5 = 45 and AI 56.5 − 33.0 = 23.5 (200 runs each), so the size price did not create it: the labs
are mandatory for the two era-6 bots because they buy research time, at any price a rich company will pay.

**Slope** (spec acceptance B: 400 Hard AI runs at the same seeds, final band 0.15 and costMult 4.0): bar 1.12 / 1.16 /
1.20 → 58.75 / 53.0 / 46.5% (Dominance 134 / 104 / 74 wins); slope (W(1.12) − W(1.20)) / 4 = **3.1 pp per 0.02**; runs
0–199: 60.0 / 56.0 / 47.5 (3.1), runs 200–399: 57.5 / 50.0 / 45.5 (3.0). Over 2: with the moonshot dearer the AI leans on
Dominance (104 of 212 wins at 1.16), so the bar moves more of its wins. The cliff itself is gone: the two seed halves
now agree within 2.5–6 pp (M30: 54 vs 72) and the AI bot's lost runs no longer break off long holds (pass 0: 71, 42, 39
weeks at the bar wiped).

**Final gates** (rules hash 3bc5f2773bbbf70f, commit 3d07cb9's knobs; seed 1, 200 runs per bot. The runs played exports
of the working tree whose BALANCE / DIFFICULTY values equal the commit's; Brutal ran before the last Hard / Normal row
change, which Brutal games never read.)

| Difficulty | HW | PL | SA | AI | Avg | Spread | probe-poach (vs parent) | Median win tick | Bankrupt < 1,000 | Fingerprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | --- |
| Hard | 57.5 | 53.5 | 52.5 | 56.0 | 54.9 | 5.0 | 21.0% vs 57.5% (36.5 pp below): ok; other probes 0% | 2887 | SaaS 2.5%, AI 3.0% | cf30f1207049f644 |
| Normal | 62.5 | 65.0 | 65.5 | 63.5 | 64.1 | 3.0 | — | — | SaaS 0.5%, AI 1.0% | 3cae82ab8d1f4802 |
| Brutal | 26.0 | 37.5 | 28.0 | 33.0 | 31.1 | 11.5 | — | — | SaaS 1.0% | c2225e460e9bf429 |

- *Hard*: 6/6 PASS (42/42 doctrines). Dominance 61 of 439 strategy-bot wins (13.9%; all AI). 400-run reruns: hardware
  57.75% (1744ab4508ceda29), SaaS 56.25% (runs 0–199 52.5, 200–399 60.0; 050926032fe3adf7), AI 53.0% (33baf0c641812060).
- *Normal*: every bot in 50–75; ≥ Hard + 5: HW 62.5 ≥ 62.5 (at the bound, so 400 runs: Normal HW 65.0 vs Hard HW 57.75
  + 5 = 62.75, pass; 1fb315c3d36db109), PL 65.0 ≥ 58.5, SaaS 65.5 ≥ 57.5, AI 63.5 ≥ 61.0: PASS. Spread 3.
- *Brutal*: every bot in 15–45, average 31.1, early bankruptcy ≤ 1% per bot: PASS.
- *Novice* (Normal, `--bots naive,novice`): novice bankrupt before tick 1,000 7.0% (14 of 200, median tick 534), 0 wins;
  naive 65.0% (a03ef83884e9354e).
- *Labs*: 9.2–9.5% of revenue in era 4+ and in eras 5–6 for every strategy bot on all three difficulties (was 0.09–0.19%).

**Open for the lead:**
1. **Labs vs no labs** is +29 / +32.5 pp for SaaS and AI (spec: ≤ 10). Pre-existing (45 / 23.5 on M31); only a weaker
   ceiling (`maxMult`) or labs from a later era would close it, and both move the era-6 dates (L13) and every bar.
2. **Slope** 3.1 pp per 0.02 at the final bar (spec: ≤ 2), because the dearer moonshot makes the AI a Dominance bot. A
   wider band (0.2) or a cheaper moonshot with a lower bar would trade Dominance share for slope.
3. Hard SaaS reads 60.0% on runs 200–399 (56.25 at 400); a further SaaS gain would test the cap again.

## M35b (2026-12-19): labs vs no-labs, the AI bot's Dominance slope

Branch `m35b/balance` (from release/v1 8a3b63e, merged c7a6c5c). Seed 1, Hard, 200 runs per bot unless noted; win %
HW / PL / SaaS / AI. The machine was shared (load 8–48 on 4 CPUs), so passes are bot-limited where they could be.

**Pass 0 (cause, M35 rules hash 3bc5f2773bbbf70f).** The `--no-labs` baseline reproduces M35 exactly (fingerprint
f5193a346a75e703: HW 49.0 / PL 48.5 / SaaS 23.5 / AI 23.5 vs labs 57.5 / 53.5 / 52.5 / 56.0).
- *AI.* Of the AI bot's 65-win gap, 50 are Dominance (61 → 11) and 21 moonshot (29 → 8). **54 of its 61 Dominance wins
  never had a single week at the bar** (`longestAtBar` 0): the bot sits at 85–90% of the bar (x = 0.85–0.9, credit
  +0–0.3 a week at band 0.15) for a decade and the clock creeps to 104. That regime is what makes the win rate follow
  the bar so steeply (a 0.02 bar step moves c by 0.115 a week over ~1,000 weeks) and what makes the labs matter (labs
  from era 4 bring era 5, when the clock starts, 146 weeks earlier: tick 1839 vs 1985). Meanwhile the bot's only
  fallback, Market Cap at σ 0.2, won 2 of 200 runs: every AI run pivots there after tick 2,600 (path tag) and its
  share, the one thing its Dominance hold rests on, drops.
- *SaaS.* Win rate tracks era-6 start in both arms (labs: < 2350 82%, 2350–2449 73%, 2450–2549 36%, ≥ 2600 18%;
  no-labs ≥ 2600 11%), but forcing an earlier era 6 does not help the no-labs bot (era-6 window cap 2028 → 2026:
  no-labs SaaS 23.0% with era 6 at 2504, labs 59.5%), so era 6 is a proxy for the research lead, not the cause.
  The labs raise the SaaS bot's median peak value 17% (5.77e13 vs 4.92e13) against a 5.86e13 bar that sits in the
  dense middle of the distribution. Decomposed with `maxMult` (labs at 10% of revenue either way): 0.01 → 9.0%
  (the spend alone costs 14.5 pp), 0.1 → 28.5, 0.15 → 35.5, 0.3 → 52.5; labs from era 5 only (minEra 5, 0.3) → 35.5.
  The SaaS bot has no second path to catch a near miss (it pivots to Legacy and wins 0 there; a pivot by progress
  picks Dominance at σ 0.6 and wins 0 there too: 50.0%, reverted).

| Pass | Change | Result | Notes |
| --- | --- | --- | --- |
| 1 | AI bot: pivot to the fallback with the most progress (Dominance, Market Cap), σ ≥ 0.6 on Dominance | AI 64.0 at bar 1.12, 59.5 at 1.20 (slope 1.1); 60.5 at 1.16, no-labs 50.5 (+10.0) | Dominance misses now end as Market Cap wins (24 of 200 runs switch Dominance → Market Cap from 1.12 to 1.20) |
| 1b | SaaS bot: the same pivot rule | SaaS 50.0 (Dominance 0) | reverted |
| 2 | Hard marketCapBarMult 0.96 → 0.90 | no-labs SaaS 30.5; labs SaaS (maxMult 0.2) 60.5 | maxMult 0.2 leaves a 30 pp gap |
| 3 | era-6 window [2022, 2028] → [2022, 2026] | labs SaaS 59.5 / AI 67.0; no-labs 23.0 / 52.0 | gap grew; reverted |
| 4 | labs from era 5 (contract minEra 4 → 5), maxMult 0.3 | labs SaaS 35.5, AI 58.5 (Dominance 18) | SaaS gap ~12 at the same bar; Dominance falls with the later era 5; reverted |

From pass 5 the branch has release/v1 e50c381 merged (rules rev 19, playtest M38 fixes).

| Pass | Change | Labs HW / PL / SaaS / AI | No-labs | Labs − no-labs | Notes |
| --- | --- | --- | --- | --- | --- |
| 5 | maxMult 0.3 → 0.1, Hard marketCapBarMult 0.96 → 0.82 | 53.5 / 45.5 / 60.0 / 75.0 | 49.0 / 51.5 / 48.0 / 65.0 | +4.5 / −6.0 / +12.0 / +10.0 | AI wins Market Cap 89 times, Dominance 20 (4.3% of strategy wins) |
| 6 | pass 5 + Hard marketCapBarMult 0.86, dominanceBarMult 1.16 → 1.04, moonshot costMult 4.0 → 5.0 | 53.0 / 46.0 / 51.0 / **69.0** | — | — | AI: Market Cap 49, Dominance 63, moonshot 7; spread 23 (gate ≤ 15). Reverted to maxMult 0.3 (see below) |
| 7 | maxMult back to 0.3, Hard marketCapBarMult 0.96, costMult 5.0 (merged rules) | 54.0 / 45.0 / 59.0 / 61.0 | 49.0 / 51.5 / 12.0 / 45.0 | +5.0 / −6.5 / **+47.0** / +16.0 | the merged rev 19 rules widened the SaaS gap (no-labs 23.5 → 12.0); costMult 5.0 costs the no-labs AI its moonshots (2) |
| 8 | costMult 4.0, Hard marketCapBarMult 0.96 → 0.99, legacyThirdPartyMult 0.98 → 0.96 | 55.0 / 51.5 / 50.5 / 60.0 | | | Dominance 43 of 434 strategy wins (9.9%) |
| 9 | costMult 4.0 → 4.4, Hard dominanceBarMult 1.16 → 1.12 | 56.5 / 52.0 / 50.5 / 66.0 | | | AI Dominance 57, moonshot 29 (the dearer moonshot moved nothing) |
| 10 | AI only, 400 runs, costMult 5.0, Hard dominanceBarMult 1.10 / 1.14 / 1.18 (same seeds) | AI 66.0 / 63.0 / 59.5 | | | **slope (66.0 − 59.5) / 4 = 1.6 pp per 0.02** (runs 0–199: 62.5 → 58.0, 1.1; runs 200–399: 69.5 → 61.0, 2.1). Dominance 144 / 109 / 79 wins, Market Cap 43 / 62 / 72: the misses move to Market Cap |

**State at hand-off (2026-12-20).** Committed on m35b/balance: the AI pivot (`8e793f5`, bot only) and the rules rev 23
weekly event ban (`d975a3e`, rules hash 514c9937af5f5814, goldens regenerated, merged with release/v1 95d4950). All
knob experiments above were reverted: `src/data/balance.ts` holds release/v1's numbers. Passes 5–10 ran on e50c381;
95d4950 (rules rev 21: research lanes, claim RP, recruiting drives) moves every bot, so the Hard / Normal / Brutal
retune with the new AI bot, the 400-run slope at the final bar, the labs runs and the weekly sweep are still to run
on the merged code.

Findings for the lead:
1. **AI slope: fixed in the bot.** The cause was the bot's path choice, not the clock: the AI never aimed for
   Dominance and its fallback (Market Cap at σ 0.2) never won, so its Dominance wins came from runs creeping along at
   85–90% of the bar. Picking the fallback by progress turns a bar step into Market Cap wins instead of losses: 1.1
   (200 runs, pre-merge) and 1.6 (400 runs, rev 19) pp per 0.02, against 3.1 before. The AI bot gains 5–10 pp, which
   the bars (or costMult) must take back; Dominance stays ≥ 10% of strategy wins at a Hard bar of about 1.14 or lower.
2. **AI labs gap: +10.0 pp** with the new pivot (pre-merge, bar 1.16: labs 60.5, no-labs 50.5; was +32.5). At the
   bound; costMult 5.0 widens it to +16 (the dearer moonshot costs the no-labs AI its moonshot wins), so keep
   costMult ≤ 4.4 or move the AI down with the Dominance bar.
3. **SaaS labs gap: structural** (+29 on M35, +47 on rev 19). The labs' research is worth ~17% of the SaaS bot's
   value against a Market Cap bar in the dense middle of its value distribution, and the SaaS bot has no second path.
   Only `maxMult` ≈ 0.1 brings it near the bound (pass 5: +12 SaaS, +10 AI, +4.5 HW, −6 PL), but then the SaaS bot
   needs a ~15% lower Market Cap bar, which hands the AI bot Market Cap wins (75%, Dominance 4% of strategy wins).
   Era-6 timing (window cap 2026), labs from era 5 and `maxMult` 0.2 do not close it. Proposed fix: decide whether
   labs are meant to be a small option (maxMult 0.1, ~+9% RP for ~10% of revenue) and, if so, give Market Cap a
   per-archetype lever (or an AI-side Market Cap cost) so the SaaS bar can drop without lifting the AI; otherwise
   replace the ±10 pp acceptance with "labs never lose to no-labs by more than 10 pp".

**M35b continued (2026-12-20, lead's decisions).** The SaaS labs gap moves to M39b chunk 3 (support capacity and
product aging reshape SaaS economics); M35b's labs acceptance becomes: hardware, platform and AI ≤ 10 pp, and SaaS labs
never lose to no-labs by more than 10 pp. Tuning from here on 95d4950 (rules rev 21) + rev 23, 100-run checks, 200 for
finals.

| Pass | Change | Result | Notes |
| --- | --- | --- | --- |
| 11 | none (new AI bot on 95d4950), AI only, 100 runs | AI 55.0 at Hard bar 1.16 (Dominance 30), 51.0 at 1.20 | Hard needs no AI retune; HW / PL / SaaS unchanged by the bot change (95d4950 gate: 53.5 / 53.5 / 49.5) |
| 12 N | Normal marketCapBarMult 1.12 → 1.07, legacyThirdPartyMult 0.94 → 0.96 (100 runs) | seed 1: 64.0 / 62.0 / 70.0 / 73.0; seed 2: 65.0 / 56.0 / 65.0 / 70.0 | platform under Hard + 5 (58.5) on seed 2; SaaS overshoots |
| 13 N | Normal marketCapBarMult 1.09, legacyThirdPartyMult 0.95, dominanceBarMult 1.12 → 1.14 (100 runs) | seed 1: 67.0 / 63.0 / 64.0 / 72.0; seed 2: 60.0 / 61.0 / 56.0 / 68.0 | inside, but 1.5–2.5 pp over Hard + 5 on seed 2 |
| 14 N | Normal marketCapBarMult 1.08, legacyThirdPartyMult 0.945 (final, 200 runs) | seed 1: 67.5 / 70.5 / 69.5 / 72.5; seed 2: 64.5 / 66.0 / 59.5 / 68.5 | all in 50–75; SaaS ≥ Hard + 5 and platform ≤ 75 on both seeds |
| 15 | Hard final candidate (Hard knobs unchanged, costMult 4.0), all bots, 200 runs | 53.5 / 53.5 / 49.5 / 59.0, 6/6 | AI at 400 runs: 62.75 / 59.75 / 56.75 at bar 1.12 / 1.16 / 1.20 (slope 1.5; runs 200–399 read 60.5 at 1.16) |
| 16 | moonshot costMult 4.0 → 4.4, AI only, 400 runs, bar 1.16 | AI 55.25 (Dominance 104, moonshot 38, was 97 / 59) | margin under the 60 cap without losing Dominance share |
| 17 | costMult 4.4, AI only, 400 runs, bar 1.12 / 1.20 | AI 61.25 / 52.5 (with 55.25 at 1.16) | **slope 2.2** (halves 2.6 / 1.75): the dearer moonshot makes the AI lean on Dominance again (the M35 effect). Reverted to costMult 4.0 |
| 18 | finals at costMult 4.0 (Hard knobs unchanged; Normal as pass 14) | Hard 53.5 / 53.5 / 49.5 / 59.0 (6/6, fp bb9f798cc0b328af); Brutal 28.5 / 33.0 / 27.5 / 33.0 (avg 30.5, fp 0a7de2c30b51977a); novice bankrupt < 1,000: 8.0% (fp 46b3d9bcbfb66199) | slope 1.5 (pass 15) |
| 18n | Hard `--no-labs`, 200 runs | 53.0 / 51.0 / 14.0 / 34.5 (fp 941da29cc2073d12) | labs − no-labs **+0.5 / +2.5 / +35.5 / +24.5**: the AI gap is back over 10 on 95d4950 (Dominance 52 vs 10, moonshot 28 vs 10: labs bring era 5, when the Dominance clock starts, 146 weeks earlier) |
| 19 | Dominance minEra 5 → 6, AI only, labs and `--no-labs`, 100 runs, bars 1.16 and 1.08 | 1.16: labs 55.0 / no-labs 34.0 (+21); 1.08: 61.0 / 40.0 (+21) | the labs AI scores exactly as with minEra 5 (both bots reach era 6 well before their credit counts), so it does nothing to the gap; a lower bar lifts both sides equally. Reverted to 5 |
| 20 | sprint sweep (`--runs 50 --weekly-sweep 0..11 --seed 1 --bots strategy`) on the final knobs | **12/12 weeks pass**: best-bot median 777–1,269, spread ≤ 2.95×, paired twist drop 10.7–27.5% | reports/weekly-m35b/sweep.md; week 2 (bootstrapped) shows the rev-23 round ban working in sprint weeks |

**M35b result (2026-12-20).** Met: AI slope 1.5 pp per 0.02 (400 runs, bars 1.12 / 1.16 / 1.20); hardware and platform
labs gaps +0.5 / +2.5; SaaS labs never lose to no-labs (gap +35.5, deferred to M39b chunk 3); every Hard, Normal,
Brutal, novice and sprint gate. **Not met: AI labs gap +24.5 pp** (200 runs: labs 59.0, no-labs 34.5). It was +10.0
before the 95d4950 merge; on the merged base the labs AI reaches era 5 (when the Dominance clock starts) about 146
weeks earlier than the no-labs AI and scores 52 Dominance wins to 10. The levers tried each break another gate:
costMult 4.4 pushes the slope to 2.2 (pass 17), Dominance minEra 6 changes nothing (pass 19), and a bar move shifts
both sides together. Proposed structural fix for the lead: make the Dominance clock start depend on reaching a
market position (e.g. the fifth segment at ≥ 0.8 of the bar for N weeks) rather than on the era, so research speed
stops being the gate. Another option is to cap contract research at era 5 for the moonshot-heavy techs. Either is a
rules change, so it is not something I can tune in balance.ts.

## M39b chunk 3 D: rivals react (2026-12-20, rules rev 29)

Fast followers (D1/D2), per-archetype rival capacity and scale ceilings (D3) and the position-armed Dominance clock
(D4, shipped off). Hard, seed 1, `--workers 2`; 100-run checks, 200 for finals. Win % hardware / platform / SaaS / AI.

| Pass | Change | Result | Notes |
| --- | --- | --- | --- |
| 0 | everything off (follow.weeks 0, arm.weeks 0 / minEra 5, ceilings 0.15 / 2.5, old difficulty knobs), Hard 40 | fp ee66b8bf57b73601 | same as release/v1 b73f319; again after merging release/v1 b248bea |
| 1 | D1 + D3 on, D4 off, bar 1.16 | 45 / 52 / 54 / 46 | Dominance 11 of 197 strategy wins (5.6%), under 10%; fp ee822ea31f6d7931 |
| 2 | + D4 (minEra 4, margin 0.8, 26 weeks), AI only, labs / no-labs | 46 / 33 (+13) | AI identical to pass 1 (same paths): D4 does not bind; fp 7ba6ffcb410e5952 / 92b9458f24351589 |
| 3 | Hard dominanceBarMult 1.16 → 1.08 | 46 / 52 / 54 / 52; no-labs AI 40 (+12) | Dominance 25 of 204 (12.3%), spread 8; fp 925c3be5e2eda6c3 / 56285b984e8aa519 |
| 4 | Hard legacyThirdPartyMult 0.98 → 1.0 | 45 / 48 / 54 / 52 | room under Normal's Hard + 5 for platform; fp 566b87b8bcbf094e |
| N1 | Normal at the old knobs, seed 1 | 55 / 52 / 75 / 67 | platform under Hard + 5, SaaS on the cap; fp bb87a09f91a9264a |
| N2 | Normal marketCapBarMult 1.08 → 1.12, legacyThirdPartyMult 0.945 → 0.925, legacyBarMult 1 → 0.9 | s1 59 / 51 / 68 / 62; s2 62 / 61 / 66 / 65 | about half the Normal platform runs lose their third-party share to followers; fp cdcfa9de6f040f99 / 53d5cf0b1640e106 |
| B1 | Brutal at the old knobs | 12 / 28 / 22 / 22 (avg 21) | fp a44a58362d7c6dae |
| B2 | Brutal marketCapBarMult 0.7 → 0.66, legacyBarMult 1.45 → 1.4 (final 1.3), legacyThirdPartyMult 1.02 → 0.97, dominanceBarMult 1.1 → 1.04 | 14 / 34 / 33 / 32 (avg 28.2) | fp 4a4a5967727bc2ff |
| D4 | AI only, Hard 40, D4 on vs off | 52.5 / 52.5, same wins by the same paths | median win tick 2778 vs 2774: **D4 shipped off** (arm.weeks 0, minEra 5) |

**Finals (200 runs).** Hard, Normal and Brutal were run before the merge and with D4 on. The merge leaves the all-off
fingerprint unchanged, and D4 off reproduces the AI's Hard wins exactly (55.0%: Dominance 39, Legacy 36, Market Cap 9,
moonshot 26 either way).

| Run | Result | Gate | Fingerprint |
| --- | --- | --- | --- |
| Hard, all bots | 44.0 / 42.0 / 55.5 / 55.0; spread 13.5; Dominance 42 of 393 strategy wins (10.7%); median win 2962; 42/42 doctrines | 6/6 PASS | 6b1dafe3ddefcfb3 |
| Normal seed 1 | 54.5 / 54.5 / 65.5 / 62.0 | PASS (50–75, ≥ Hard + 5) | 1779ed36dbf4a461 |
| Normal seed 2 | 62.0 / 57.0 / 65.5 / 63.0 | PASS | 2c29cc668a1df523 |
| Brutal | 22.0 / 33.0 / 33.5 / 27.5 (avg 29.0); bankrupt before 1,000 ≤ 0.5% | PASS | 868a811e0fa7da52 |
| Novice, Normal | bankrupt 9.0% (18 of 200) | PASS (< 50%) | a57b923a28376fb1 |
| AI, Hard 1.08, D4 off | 55.0 | | 0802e1b49fc6833b |
| AI, Hard 1.08, `--no-labs` | 40.0 (Dominance 23, Legacy 23, Market Cap 24, moonshot 10) | **labs gap +15.0: not met** (≤ 10) | 5715cdf92f6bb5a7 |
| AI, Hard 1.04 / 1.12 | 60.0 / 49.0 (with 55.0 at 1.08) | **slope 2.75 pp per 0.02: not met** (≤ 2; halves 2.5 / 3.0) | 8cb16a2a9f9dbbad / ba437de0a6ba82fc |

**Result.** Every Hard, Normal, Brutal and novice gate passes. The AI labs gap was +24.5 at M35b; it is now +15 at 200 runs
(+12 at 100 runs). The gap is in moonshot wins (26 vs 10) and Dominance wins (39 vs 23). The no-labs AI makes up part of
it with Market Cap wins (24 vs 9). D4 did not help: the AI's fifth segment reaches 0.8 of the bar only in era 6, so the
era was never the gate. The labs AI holds x ≥ 0.9 where the no-labs AI stalls near 0.85. The slope is steeper at the
lower bar: M35b measured 1.5 at 1.12 / 1.16 / 1.20, against 2.75 at 1.04 / 1.08 / 1.12 now. I did not chase either one
(lead's call).

**Sprint sweep** (`--runs 50 --weekly-sweep 0..23 --seed 1 --bots strategy`, rules rev 29): 21/24 pass
(reports/weekly-m39d/sweep.md). Weeks 7 and 21 fail on the same configuration, crash-2001 Hard with short shelf life:
the medians spread 3.17× (hardware 298, moonshot 943). Week 19 fails too, pocket-2007 Normal with hacker season and
short shelf life: the twists raise the hardware bot's score (paired drop −4.4%). These are reported, not fixed.

## M39b chunk 3, B and C (2026-12-20, m39/bc, SIM_RULES_REV 30)

Product aging (B: `market.frontier.frac`, `products.stage`) and support as a service cost (C: `market.service`). 100-run
Hard checks with `--bots strategy --seed 1 --workers 2`, 200 runs for finals. Win rates are hardware / platform / SaaS / AI.

| Pass | Change | Result | Notes |
| --- | --- | --- | --- |
| 0 | B and C off, release bars (merged with release/v1 b248bea), Hard 40 | fp 2a573bc75d9edc49 = release/v1 | also before the merge: ee66b8bf57b73601 = b73f319 (all bots) |
| B | frac 0.8, stage on, service off | 51 / 55 / 46 / 55, spread 9, Dominance 12% of wins (fp 3796854014a9429b) | inside the M35b band; frac stays 0.8 |
| C1 | service on, over 0.6, old bars | 61 / 92 / 82 / 61 (fp a9c4dcf3b243244f) | served users book revenue and share: platform serves 4–5× the users (rev $16B/wk vs $3B at week 2250 on seed 1) |
| C2 | over 0.9 | 61 / 94 / 70 / 57 (fp 9292b5f8959197cd) | over moves only SaaS (Market Cap reads profit); 0.9 × twist 1.6 loses money on every outsourced user (idle Bazaar weekly bankrupt in 40 weeks), so over stays 0.6 |
| H1 | over 0.9; Hard marketCap 1.0, thirdParty 1.03, dominance 1.24 | 55 / 86 / 55 / 43 (fp cb3b5656ed705f8d) | platform's lost Dominance wins come back as Legacy |
| H2 | over 0.6; marketCap 1.04, thirdParty 1.1 | 45 / 44 / 66 / 48 (fp b30470ca16aa01a4) | half the hardware Legacy wins are closed (no third-party bar), so 1.1 moves platform most |
| H3–4 | marketCap 1.07, 1.13 (SaaS only) | SaaS 61 / 47 | SaaS value held 13 weeks bunches at $52–64T near the end: a slow lever |
| S | `service.shareInHouse` on (outsourced share of revenue not counted toward shares or hosted revenue), old bars | 52 / 21 / 86 / 51 (fp 01d6e20919d767aa) | platform overshoots down, SaaS still needs its bar: rejected, knob off |
| N1 | Normal marketCap 1.23, thirdParty 1.06, dominance 1.21, seed 1 | 58 / 63 / 76 / 57 (fp 5f59ac017ef40b1d) | SaaS over 75; AI too close to Hard + 5 |
| Br1–3 | Brutal marketCap 0.85 → 0.73, thirdParty 1.12 / 1.06 / 1.11, dominance 1.17 | 18 / 34 / 4 / 23; 25 / 67 / 27 / 23; HW 18, PL 36 | platform sits on the third-party bar |

**Finals (200 runs, strategy bots).**

| Difficulty | Bars (marketCap / thirdParty / dominance) | Result | Fingerprint |
| --- | --- | --- | --- |
| Hard | 1.13 / 1.1 / 1.24 (were 0.96 / 0.98 / 1.16) | 38.5 / 50.0 / 45.5 / 51.5: spread 13, top lead 13, Dominance 60 of 371 wins (16%), median win 2871, 42/42 | 03a6f188cd8d488d |
| Normal seed 1 | 1.26 / 1.06 / 1.16 (were 1.08 / 0.945 / 1.14) | 55.0 / 65.0 / 68.5 / 69.5 (all ≥ Hard + 5) | c652a6f8530bc24a |
| Normal seed 2 | same | 56.5 / 68.0 / 66.5 / 65.0 | bd3281d7e08f2ae2 |
| Brutal | 0.73 / 1.12 / 1.17 (were 0.7 / 1.02 / 1.1) | 20.5 / 40.0 / 33.0 / 28.0, average 30.4, bankrupt before 1,000 ≤ 1% | 11052e87fa9c2218 |
| Normal novice | — | novice bankrupt before 1,000: 14.0% (naive 76.5%) | 72cf94f0f604f7c3 |
| Hard `--no-labs`, SaaS | — | SaaS 12.0% vs 45.5% with labs: **gap +33.5 pp** (was +35.5); not met | 7f85ae1a924c23af |

Hard, Normal seed 1 and seed 2 ran on the pre-merge tree (same outcomes: Brutal SaaS and AI read 33.0 / 28.0 before and
after the merge). B and C barely move the SaaS labs gap (+35.5 → +33.5): M35b's finding stands (the gap is research speed,
not price), so it needs a rules change, not a bar.

## M39b chunk 3 finals (2026-12-21, B + C + D merged, SIM_RULES_REV 30)

Rivals react, product aging and support as a service cost, measured together. Changes since the entry above: the sprint
retune, seven review fixes (new products now seed their revenue averages, so playthroughs moved), the Brutal Legacy
ecosystem floor (`legacyEcosystemMult` 0.65) and a stronger dealer penalty for web-era sprints under Dear outsourcing.
200 runs per bot; win rates are hardware / platform / SaaS / AI.

| Gate | Result | Fingerprint |
| --- | --- | --- |
| Hard, seed 1 | 38.0 / 43.0 / 46.0 / 43.0: spread 8.0, Dominance 27% of strategy wins, 42/42 doctrines, median win 2821; 6/6 pass | a50e4d77e29c2a51 |
| Normal, seed 1 | 71.5 / 66.5 / 67.0 / 60.0 (all ≥ Hard + 5) | 9de1d5de13ccc365 |
| Normal, seed 2 | 67.5 / 64.5 / 66.0 / 60.0 | 476fc0fd49217679 |
| Brutal, seed 1, Legacy floor × 0.65 | 28.5 / 43.0 / 37.0 / 28.5, average 34.25, early bankrupt ≤ 1%; hardware Vertical Integration × Walled Garden 10 of 56 | ca7eb5218436fa00 |
| Brutal, × 0.8 (not used) | 24.0 / 43.0 / 37.0 / 28.5, average 33.1; that route 3 of 56 | 3695ba37cf2d2285 |
| Brutal, × 0.5 (fails: average over 35) | 38.0 / 42.5 / 37.0 / 28.5, average 36.5 | 247265435f970d01 |
| Novice on Normal | bankrupt 13% | ca893c9c2e306e39 |
| Weekly sprint, weeks 0..23, 50 runs | seeds 1 and 4: 24/24. Seed 5: 23/24, week 9 (web, Hard, Dear outsourcing) twist drop 8.4%; with the dealer penalty × 0.65 in the web era it reads 12.5% (seed 5), 17.6% (seed 1), 13.5% (seed 4) | — |

**Targets recorded as missed (not gates).**
- AI Dominance sensitivity: 2.9 points per 0.02 (target ≤ 2). A 0.2 band reads 2.75; not applied.
- Labs gaps, measured before the review fixes (commit 0f5e909): AI +15.0 (45.5 with labs, 30.5 without) and SaaS +30.5
  (46.5, 16.0), both over the ≤ 10 target. The SaaS gap is research speed, so it needs a rules change.

**Known modelling gaps.** The demand estimator ignores `serviceOverflowCost` on contract fees, and the bots' design
scoring (`tools/balance/bots/design.ts`) ignores the outsourced service cost.
