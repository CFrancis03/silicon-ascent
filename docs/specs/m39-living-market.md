# Spec: M39 Living market (playtest M39 items #1, #2, #3, #4, #9, #10, #11, #14)

Source: `reports/playtest-m39/report.md` (ranked items and "Biggest fun opportunities" 1, 3, 4, 6, 7, 8). Binding:
`GAME_DESIGN.md` (pillar 3 "a product that dominated in 1995 is dead by 2005"), `victory.md` (score), `held-fixes.md`
C11 (loss cap), `market.md` §5, `rivals.md` §3, `finance.md` 7f, `midlate-game.md` §1, §3, §4, `research.md` §4,
`economy.md` §3.18, `progression.md` §4.3, `hooks-m37.md` §4, `weekly-m36.md`, `bots.md`. Names: `S = BALANCE.victory.score`,
`K = BALANCE.market`, `P = BALANCE.products`, `R = BALANCE.rivals`, `F = BALANCE.finance`, `Rs = BALANCE.research`,
`E = world.era`, `eraF = era + eraProgress`, `eraScale(E) = wageIndex[E] × unitSizeByEra[E]` (`src/sim/scale.ts`).
Every number below is a knob in `src/data/balance.ts` (§8). Every new rule has an "off" value that restores today's
behaviour, so the harness can measure one rule at a time. No new rule reads `Date` or `Math.random`; new draws use
`ctx.rng` inside the tick only.

| § | Problem (playtest numbers) | Rule | Chunk |
|---|---|---|---|
| A | Week-0 sale scores 1,035 Normal / 2,276 Brutal (+2/+4 LP); a 26-year Hard run scores 240 | Exit outcome points scale with real value created; bests need ≥ 104 weeks | 1 |
| B | Quality-15 1981 game earns 96% margin in 1996; v1.0 earns $52.5M/wk 19 years on | Features measured against the world's frontier, not the pool; Decline = falling revenue; Milk / Remaster / Sequel | 3 |
| C | Support is a hidden ~200x lever; $21.4M/wk "unfilled" vs $347k/wk revenue | Support is a make-or-buy service cost per user, not a revenue gate | 3 |
| D | Nobody follows uncontested hits; rival revenues equal to 0.5% | Fast-follow trigger on uncontested revenue + announcement event; per-archetype size ceilings | 3 |
| E | 45 of 89 modals are earnings calls with a dominant answer; $709B idle | Yearly/surprise-only calls, sandbagging cost; moonshot grant sink; claims pay an RP burst and lead the goal bar | 2 |
| F | $6.4M idle, era-3 tech ETA 3.8 yr, pools of 3–5; one slot idles full banks | Recruiting drive; overflow research lanes; idle-cash advice | 2 |
| G | Weekly is a 44-year run solved in week 0 | 10-year sprint to a fixed target; twists that close the obvious route | 2 |

## A. Week-0 sale exploit (#1)

**Problem.** `score.ts`: a loss scores `min(lossCap, outcome + nearMiss + lossWeight × base)`. A sale's outcome is a flat
`outcomeBase.sold = 1000`. At week 0 the garage sells for ≈ $0.2M (floor value × (1 + 0.25 × 25/50)), so wealth =
`1000 × log10(1.2) ≈ 79`, raw = `1000 + 0.5 × 79 ≈ 1,040` → Normal 1,035 (2 LP), Brutal × 2.2 = 2,276 (4 LP). A real
26-year Hard run that went bankrupt: `0 + 0.5 × (tech + market) = 150` × 1.6 = 240. The end screen records it as a best.
The same hole exists for `fired` (flat 500), reachable in ~2 years by diluting below 50%.

**Rule (one formula, in `scoreRun`).** Exit outcome points scale with the company's growth in real (era-deflated) value:
```
exitValue = reason = 'sold' ? salePrice : calmCompanyValue(state)          // 'fired' uses the calm value (M28 C12)
x         = (exitValue / eraScale(E)) / meta.startValueReal
m         = clamp(log10(max(1, x)) / S.exit.decades, 0, 1)                   // decades 3: 1,000x real growth = full points
outcome   = S.outcomeBase[reason] × (reason ∈ S.exit.scaledReasons ? m : 1) // scaledReasons ['sold', 'fired']
```
`meta.startValueReal = companyValue(created state) / eraScale(scenario.era)`, set once by `createGame` (one
`valuationOf` call on the created state, no tick). Wealth, tech and market terms are unchanged.

**Bests.** `applyRunToProfile` step 6b credits bests only if `weeksPlayed ≥ BALANCE.meta.bestMinWeeks` (104), for all
three fields. LP needs no extra gate: the week-0 sale (x ≈ 1.2, m ≈ 0.026) now scores `26 + 0.5 × 79 ≈ 66` raw →
Normal 66, Brutal 145, 0 LP.

**Invariant (why a sale never beats playing on).** `outcomeBase.sold × m ≤ 1000 < outcomeBase.timeout 1500`, and the
sale premium adds at most `0.5 × 1000 × log10(1.25) ≈ 48` wealth points, so selling a company always scores less than
holding the same company to the end (timeout ≥ 1500 + same base), and far less than any victory (15,000).

**Worked.** Hard run at its 2004 peak ($74.8M, era 3, eraScale 4.8 → $15.6M real; start ≈ $0.175M real; x ≈ 89 → m =
0.65): sold ≈ `650 + 0.5 × (1,929 + 400 + 100) ≈ 1,865` × 1.6 = 2,984 (5 LP). Holding it to timeout: ≥ 4,350.

**Edge cases.** A sale below the start value: m = 0. Late-start scenarios measure from their own start value. Old saves
(migration): `startValueReal = F.floorBase` (the garage floor, real $). Weekly and ranked runs use the same rule.
`golden-exit` (founder wealth ≥ $1B) is unchanged. Profile: `PROFILE_VERSION` 5 re-derives each `bests[*].score` from
history entries with `outcome.tick − scenario.startTick ≥ bestMinWeeks` (the M37 seeding rule); `peakValue` and
`fastestWin` entries from shorter runs are cleared.

**UI.** Sell confirm: "Exit points: 650 of 1,000. You grew the company 89x in real terms (1,000x for full points)." plus
the projected score and "Under 2 years: not counted for bests". End screen: the same line; "Peak value" hidden under
`bestMinWeeks`; the bests block reads "Not counted for bests (under 2 years played)".

**Balance.** None: bots never sell (`bots.md` §2.6), so every bot result is identical; only `RULES_HASH` changes.

**Tests.** (1) Week-0 sale on Normal: total ≤ 100, LP 0, `bestBefore = null`, no bests write. (2) `m` table: x = 1 → 0;
10 → 1/3; 1,000 → 1; 10⁴ → 1. (3) Invariant: for 50 seeded states at random ticks, `score(sold at V) < score(timeout at
V)` with the same stats. (4) Inflation-proof: an idle garage to era 6 then sold (floor × eraScale 138) has m < 0.05.
(5) Fired at week 120 after dilution: outcome ≤ 500 × m. (6) Migration: old save gets `startValueReal = floorBase`;
profile v4 → v5 drops a week-0 "best". (7) Goldens: every bot's score is unchanged; the stored hash is regenerated.

## B. Product aging (#2)

**Problem.** The feature term is `betaFeature × F/F_max` with `F_max` = best F **in the pool**. An uncontested product
is its own `F_max`, so obsolescence (`obsFactor` on its dims) never lowers its utility: Cave Run and Bazaar Online stay
"the best product in the world" forever. Only freshness ages them (`betaFresh 0.6 × freshness`, a one-off −0.6), while
segments grow 21–33%/yr. `lifecycleStage` calls it "Decline" when `freshness < 0.25`, even while revenue grows.

**Rule B1, frontier reference (market §5 step 4).** The world's state of the art bounds every pool:
```
F_front(s, c) = Σ_required slots max_{comp: c ∈ comp.categories, unlockNode ∈ research.observed} Σ_d w_d(s) × score_{comp,d} × obsFactor(comp.era)
F_ref(s, c)   = max(F_max_pool, K.frontier.frac × F_front(s, c))
U_feature     = betaFeature × F / F_ref
```
`research.observed` already records every node any company has completed, so the frontier advances when anyone
researches, not when the calendar turns. Cached per (segment, category); recomputed when `observed` grows or eraF moves
`R.dimsEraStep` (0.02). Players and rivals share it (one market). `frac = 0` restores today's rule.

**Rule B2, lifecycle by revenue.** Two EMAs per product: `revFast += P.stage.fastA × (rev − revFast)` (13 wk),
`revSlow += P.stage.slowA × (rev − revSlow)` (52 wk). Stage: `launch` for `launchWeeks`; `growth` if `revFast ≥ revSlow ×
(1 + P.stage.band)`; `decline` if `revFast ≤ revSlow × (1 − band)`; else `maturity`. Staleness is its own badge:
"Outdated: features 45% of state of the art" when `F/F_ref < P.declineRel`.

**Rule B3, three answers to an aging product** (each with a cost):
| Action | Inputs / validation | Effect | Cost |
|---|---|---|---|
| `setMilk(productId, on)` | live, no update/version in flight | marketing forced 0; no maintenance debt; updates refused | `freshDecay × P.milk.freshMult` (2); `churn × P.milk.churnMult` (1.5); off again costs `P.milk.exitWeeks` (13) before updates |
| `remaster(productId, componentIds)` | live; same category, segment, model, platform; components unlocked; no update in flight | update-sized work: `required = devRequired(new comps) × P.remaster.workFrac` (0.4); on finish swap components, `freshness = 1`, version `x.5`; users and awareness kept 100% | quality capped at the old `qualityTarget`; debt × `P.remaster.debtMult` (1.5) |
| `newVersion` (Sequel, exists) | as today | full redesign, any quality/model | full `devRequired`; carries `migrationFrac` 0.7 of users/awareness |

**Worked.** Cave Run (game, era-1 2D components) in 1996, eraF ≈ 3.1: its dims × obsFactor(1) = `1 − 0.35 × 1.6 = 0.44`;
the frontier holds era-3 engines at full score. With `F/F_front ≈ 0.3`, `F/F_ref = 0.3 / 0.8 = 0.375` → utility −1.9 →
share × 0.15 vs today. Bazaar (2001 build) by 2010: about the same; by 2015 it reads "Outdated" and falls ≈ 85%.

**Edge cases.** No observed component for a slot → that slot adds 0 to `F_front`. Optional slots ignored. Ads products
use the same term. A remaster with no better components available is refused ("No newer components"). Scenario start
products age from their own components. Rivals need no new rule: their "best owned design F ≥ 1.2 × current" refresh
already fires as their components age.

**UI.** Product card: "Age: built on 1981 parts · features 45% of state of the art · revenue −12%/yr" with three
buttons (Milk / Remaster / Sequel) each showing work weeks, cost and the 52-week revenue estimate. Designer
"Attractiveness vs the current pool" adds a "State of the art" row.

**Balance (estimate).** Bots already ship a new version when `F/F_max < 0.8` or in `decline` (`bots.md` §2.4); with
`F_ref` they refresh more often. All four lose some DP to refreshes: hardware −0–2 pp (contested pools already),
SaaS −2–4 (long-lived licensing), platform −1–3, AI −1–3. Tuning knob: `frontier.frac` (0.7–0.9).

**Tests.** (1) Solo product, `frac 0` → utility identical to today (golden equality on the market slice). (2) Solo
era-1 product at eraF 3.1 with an observed era-3 component: `F_ref = 0.8 × F_front` and its share falls ≥ 70% vs
`frac 0`. (3) Frontier moves only when `observed` grows (no jump at an era change without research). (4) Stage: revenue
rising 1%/wk for 30 weeks → growth; flat → maturity; −1%/wk → decline; freshness 0.1 with rising revenue → not decline.
(5) Milk: no maintenance debt, marketing 0, update refused, churn × 1.5. (6) Remaster keeps users and awareness exactly,
caps quality, version 1.5; refused with no newer components. (7) Perf: market step ≤ +5% over 3,500 ticks.

## C. Support: a cost of serving users (#3)

**Problem.** Support capacity is in revenue dollars and gates revenue 1:1. Capacity per $ of support salary =
`eraProd × capPerOut × channelMult.support / (roleBaseSalary.support × wageIndex)` = 80x (era 1), 216x (era 3), 500x
(era 4), 1,190x (era 5). So $21.4M/wk of "unfilled demand" cost only a few hires to unlock, and the contract (`maxMult`
0.5 of in-house) covered 0.8% of it. The real cost of serving users never shows.

**Rule (market §5 step 6b, support channel only; ops and sales unchanged).** User-stock products are always served
(support no longer caps fill; compute still does). Serving costs money, in-house first:
```
L_ref   = Σ_user-stock users × rpu(model, price = ref)                      // load at the category's reference price
capIn   = (founderCap + functions.support) × capPerOut[E] × channelMult.support × M('supportCapacity')   // as today
o       = max(0, 1 − capIn / max(1, L_ref))                                  // outsourced share of the load
cost    = K.service.base × revenue + K.service.over × M('serviceOverflowCost') × o × L_ref   // in cogs, pro rata by L_ref
churn   = K.churnRate × M('churn') × (1 + K.service.churnK × o)
rep     : consumer −= K.stockoutRep × max(0, o − K.stockoutTolerance)        // replaces the support stockout drain
```
Support contracts (M27) are retired: outsourcing is now automatic and unlimited, priced by the curve (migration sets
`contracts.support = { target: 0, cap: 0 }`; `setContract('support')` errors "Support is outsourced automatically").
Load is at the reference price, so **price is a lever**: charging above ref earns more per unit of support.
`service.enabled = false` restores the gate.

**Worked.** Weekly Bazaar at today's demand: `L_ref` ≈ $21.4M, `capIn` ≈ $0.35M → o = 0.98; at `over 0.6` serving
costs ≈ $12.6M/wk + 4% base, leaving ≈ 30% margin on the outsourced part. One support hire (era 3, ≈ $0.19M ref load)
saves ≈ $0.11M/wk, shown as such. With B in place, this demand is ≈ 0.3–0.5× smaller after 5 years.

**Edge cases.** No support staff: founder hustle still covers `founderCap`. Freemium free users and ads users load at
their own reference rpu (so a free user loads 5% of a paid one). Compute shortfall still caps fill. Rivals unchanged
(aggregate capacity). Revenue booked from outsourced users counts in valuation and shares like any revenue; its margin
lowers the margin adjustment.

**UI.** The URGENT support row becomes a cost row with a Go button: "Support: your team covers 2% of users; outsourcing
the rest costs $12.6M/wk. Hire 10 support: about −$1.1M/wk." Product tooltips split cogs into "Service (in-house /
outsourced)". Price preview shows service cost at each price.

**Balance (estimate).** Platform, SaaS and AI bots lose their support cap and their support contracts: revenue up,
margin down. Expect platform +2–6 pp (own apps' revenue also dilutes its third-party share, its binding Legacy term,
which offsets), SaaS +3–6 (Market Cap via revenue), AI +1–3, hardware 0. Tune `service.over` first (0.5–0.9), then the
per-path bars. `over ≈ 0.9` approximates today's gate.

**Tests.** (1) `enabled false` → market slice identical to today. (2) capIn ≥ L_ref → o = 0, cost = base × revenue.
(3) capIn = 0.25 L_ref → o = 0.75, cost and churn match the formula to 1e-9. (4) Doubling price above ref: L_ref falls
with users, cost per $ revenue falls. (5) Compute shortfall 0.4 still gives fill ≤ 0.6. (6) Save migration zeroes the
support contract; `setContract('support')` errors with state unchanged. (7) Rep drain uses `o`.

**As built (m39/bc, B and C, SIM_RULES_REV 30, save v10).**
- Off values: `market.frontier.frac 0`, `products.stage.enabled false`, `market.service.enabled false` (pass 0 with all
  three off and the release bars matched release/v1 exactly: Hard 40 runs, strategy bots, fingerprint 2a573bc75d9edc49
  on b248bea). On: frac 0.8, stage on, service on
  with base 0.04, over 0.6, churnK 0.5.
- B1: the frontier set is the player's owned nodes ∪ `research.observed` (observed holds only other companies'
  completions). The world's obsolescence is neutral (the player's `M('obsolescence')` ages its own builds, not the state
  of the art). One table, segment → every category any era of the segment buys, memoized on (owned/observed identity,
  the frontier bit set, era, eraProgress rounded down to `dimsEraStep`); `M('frontierFrac')` scales frac (neutral 1).
- B2: the EMAs read revenue + platform-fee revenue (a platform's fees are its sales). Stage text reads revenue; the
  "Outdated" badge is `last.featureRel < P.declineRel` (F / F_ref, stored on the product's last week).
- B3: a remaster rides the update slot: `ProductUpdate.remaster: string[] | null` (not a separate field). Milk blocks
  updates, ports and marketing; leaving milk blocks updates for `milk.exitWeeks`. Remaster needs at least one required
  slot moved to a newer-era component ("No newer components."); version minor becomes max(5, minor + 1).
- C: `L_ref` uses start-of-week users (this week's served users are not known before the cost is). The support row in
  `market.capacity` keeps its shape (cap = in-house, fill 1) plus `outsourced`, `serviceCost`, `outsourcedCost`. The
  dashboard row is a warn row ("Support: your team covers X% of users; outsourcing the rest costs $Y/wk. Hire N
  support: about −$Z/wk."). Unfilled demand on other channels reads "Turning away 7,500 sales/wk ($750k/wk)".
- `serviceOverflowCost` (the dear-outsourcing twist, 1.6) multiplies `over`. At over 0.6 an outsourced user then costs
  its whole reference revenue (0.6 × 1.6 + 0.04 = 1.0); at 0.9 it costs 1.48 and an idle Bazaar run goes bankrupt in 40
  weeks, so over stays 0.6.
- `market.service.shareInHouse` (off): only the in-house share (1 − o) of a support product's revenue counts toward
  segment shares and hosted revenue (Dominance, Legacy share and ecosystem; the third-party fraction is a ratio of two
  equally weighted sums). Tried once at the old Hard bars: hardware 52% / platform 21% / SaaS 86% / AI 51%, so the bar
  retune carries C instead (Hard marketCap 1.13, legacyThirdParty 1.1, dominance 1.24; reports/balance-log.md).
- UI follow-up (display only): the designer's "State of the art" row (`designFrontier`; % = F / F_ref, as on the product
  card) and the service base / outsourced split in the product cost tooltips (`productService`).
- Save v10 (v9 → v10 seeds `revFast = revSlow = last.revenue + feeRevenue`, milk off, `remaster: null`, retires the
  support contract); v8 → v9 is an identity placeholder for m39/d's v9.

## D. Rivals react (#4)

**Diagnosis.** (1) `copy` needs a target-pool share ≥ `hitShare` 0.2 and a free slot (`maxProducts`), and `enterBest`
needs share ≥ `bestShareMin` 0.25. A product with a small share of a big uncontested pool never qualifies, and full
portfolios block copying. (2) Convergence: rival capacity clamps at `capMaxShare × worldSpend / 52` (1982: 0.15 × $76M
/ 52 ≈ $219k/wk, the $218.1k/$218.4k/$218.5k seen), and `scale` clamps at `scaleMax` 2.5 (same RP and team cost: 662
RP/wk, $666k/wk). Confirm with `scripts/rivalcheck.ts` (test 1) before building.

**Rule D1, fast-follow trigger (rivals step, weekly).** Per player live product p (new field `uncontestedWeeks`):
`uncontestedWeeks = (no live or in-development rival product in p.category) ∧ last.revenue ≥ R.follow.minRev ×
eraScale(E) ? +1 : 0`. At `≥ R.follow.weeks` (26), pick the follower deterministically:
`argmax_r arch.follow × max(catPref_c, R.follow.prefFloor) × (1 + grudge / grudgeRef)` over active rivals off
`cooldownUntil.follow` whose `arch.followOn` admits c (`'any'`, `'b2b'` = `c.b2b`, `'hardware'`/`'software'` =
`c.kind`) and that can sell c this era (missing nodes become `copyNeeds`, as for copies). It starts a product
like `copyProduct` (same category/segment, `qualityTarget = arch.quality`, `basePrice = p.price × copyPriceMult`,
`readyTick = tick + round(R.follow.leadWeeks / (M('rivalCopySpeed') × comp))`). At a full portfolio it retires its
weakest non-platform product (the b′ victim rule). Then `uncontestedWeeks = 0`, `p.followedBy = r.id`, and it queues
`rival_follow_announce` (params rival, product, amount = weeks to launch).

**Rule D2, the announcement (event, reactive, major).** "Ditto announces a Game for spring 1982."
| Choice | Effect | Cost |
|---|---|---|
| Let them come | nothing | their product ships at `readyTick` |
| Lock in the channel | the entrant launches with `awarenessMin` and no launch buzz; p gets `+R.follow.lockUtility` (0.3) in its pool for `lockWeeks` (52) after their launch | cash `R.follow.lockCostWeeks` (6) × p's weekly revenue |
| Pay them to stay out | entry cancelled; `cooldownUntil.follow = tick + R.follow.payoffCooldown` (104) for that rival | cash `R.follow.payoffWeeks` (26) × p's weekly revenue, **paid to the rival** (feeds a competitor); not offered for Open Collective |

**Rule D3, archetype growth.** `capMaxShare` and `scaleMax` move into `arch` (means equal today's 0.15 and 2.5):
| | incumbent | hardwareTitan | blitzscaler | fastFollower | openCollective |
|---|---|---|---|---|---|
| `capMaxShare` | 0.22 | 0.18 | 0.15 | 0.12 | 0.08 |
| `scaleMax` | 3.0 | 2.8 | 2.5 | 2.2 | 2.0 |
| `follow` / `followOn` | 0.3 / b2b | 0.3 / hardware | 0.6 / any | 1.0 / any | 0.4 / software |

**Rule D4, the Dominance clock starts on market position (lead's decision, M39b chunk 3).** (Named D4 because D2 is the
announcement.) Cause (M35b): with labs the AI bot reaches era 5, when the clock starts, ~146 weeks sooner; AI labs vs
no-labs +24.5 pp on Hard. The clock keeps the M35 credit rule (`rate = clamp(1 + (x − 1) / band, −maxFade, maxRate)`,
x = the 5th-best qualifying share ÷ the bar) but only runs once the position is credible: from `dominance.minEra`,
`victory.dominanceArmWeeks` (new state, 0) rises by 1 a week to `arm.weeks` while `x ≥ arm.margin` and resets to 0
below it; until it reaches `arm.weeks` the credit may drain but never grows (`rate → min(0, rate)`). With the arm on,
`minEra` can drop below 5 so the era stops being the gate. Knobs `victory.dominance.arm: { margin, weeks }` and
`minEra`; `arm.weeks` 0 = off (the M35 clock from `minEra`). Save v9 migration: armed (`arm.weeks`) when the clock
already holds credit, else 0. Tests: (7) 25 weeks at x ≥ margin → no credit; the 26th → credit at the M35 rate;
(8) a week under the margin resets the count and the credit only drains; (9) `arm.weeks` 0 reproduces the M35 clock.
**D4 result: shipped off** (`arm.weeks` 0, `minEra` 5; code and switch kept). Traces on the base build show the AI bot's
x reaches 0.7 only in era 6, with or without labs, so the era was never the gate: the labs AI sustains x ≥ 0.9 where the
no-labs AI stalls near 0.85. On (minEra 4, margin 0.8, 26 weeks) the AI bot won the same 40 Hard runs by the same paths
(median win tick 2778 vs 2774 off), and at 100 runs the same 46% at bar 1.16. The labs gap shrank with D1 and D3 instead.

**Edge cases.** Hostile-market twist (`rivalCopySpeed` × 1.3) shortens the lead. A product already copied counts as
contested. If the follower dies before launch the entry is dropped. Max one pending follow per product; at most
`R.maxPendingOffers` queued events. No draw from `ctx.rng` (argmax, ties by array order).

**Build notes (M39b chunk 3, rules rev 29).** Contested = any active rival owns a live or in-development product in the
category (any segment); the count runs on `last.revenue` (sales, not fees) and stays at `follow.weeks` while no rival
can follow (retried weekly). Followers need `arch.follow > 0`, `followOn`, a free slot or a b′ victim, and the category
in era; ties go to array order. The entry is a `RivalProduct` with `followOf = p.id` (it keeps p's components; missing
nodes go to `copyNeeds`). Answers cost the product's weekly revenue incl. platform fees (the `weeklyRevenue` base),
unscaled by event severity (a price, like a buyout), and need the cash; "Let them come" carries an `allow` effect (no-op)
so the event validator sees its downside. Lock: before launch the entry is flagged (`followLocked`) and the rivals step
sets `p.lockUntil = launch + lockWeeks`; answered after launch, the edge runs from the launch tick. The edge applies in
p's target pool only (`MarketEntry.lockBonus`; folded into `utilityParts.total`). Pay-off removes the entry (live or
not) and pays the rival. `rivals.follow.noPayoff` lists the archetypes that refuse money. `follow.weeks` 0 = off.

**UI.** Log line and event; the product card shows "Ditto Game ships in ~19 weeks" with a countdown; the designer's
RIVALS column counts announced entrants. Rivals screen revenue now differs by archetype. (Rev 29 ships the sim side: the event, the move feed, the `followThreats` selector and two Dashboard alerts from the
sim's `alerts()` (src/sim/followAlerts.ts, display knob `ALERTS.follow.eyeWeeks` 8): `rival-eyeing` "Rivals are eyeing
your {product}: no competitor yet. A fast follower may announce within N weeks." from eyeWeeks before the uncontested
run reaches `follow.weeks`, and `rival-follow` "{rival} ships a rival to your {product} in N weeks. Sharpen its price
and quality." until the soonest announced entry ships; both amber, ≤ 20 words with the longest names. UI follow-up
built: the same countdowns on the product list row and detail panel (src/ui/followNotice.ts), and the designer's RIVALS
column shows "N +M soon" for unshipped announced followers in the chosen category, with one line above the table.)

**Balance (estimate).** Followers enter every uncontested category the bots open: SaaS −3–5 pp (Incumbent follows
b2b), AI −2–4, platform ±2 (followers' software often hosts on its OS, lifting its third-party share), hardware +0–3
(rival games on its consoles). D3 makes Incumbents richer and Open Collectives poorer: watch SaaS (Incumbent pools).
Bots pick "Let them come" (choice 0) until `bots.md` adds a rule. Knobs: `follow.minRev`, `follow.leadWeeks`.

**Tests.** (1) Diagnosis: a 1982 save shows ≥ 3 rivals within 1% of `capMaxShare × size/52`; after D3 they differ by
archetype. (2) Uncontested product with revenue ≥ bar for 26 weeks → exactly one follower, chosen by the formula; 25
weeks → none. (3) Full portfolio → weakest non-platform retired, count unchanged. (4) Lock: entrant awareness =
`awarenessMin`, buzz 0, +0.3 utility for 52 weeks after its launch. (5) Pay-off: player cash −26 × rev, rival cash +
same, entry gone, no re-follow for 104 weeks. (6) Determinism: two runs identical, no extra rng draws.

## E. Late-game decisions, not chores (#9)

**E1, earnings calls (finance 7f).** The street reaction (sentiment, pressure, rep) stays every quarter. The
`earnings_call` event queues only when `|s| ≥ F.earnings.callMinSurprise` (0.1) or at the fiscal-year close
(`quarterIndex % F.earnings.callEveryQuarters = 0`, 4). Without a call the next bar is the street default (M27 §4).
**Sandbagging costs credibility:** `finance.sandbag` counts consecutive Conservative answers (Hype or Long-term resets
it); a beat moves sentiment by `exp(surpriseKBeat × s × F.earnings.sandbagMult^max(0, sandbag − sandbagFree))` (0.7,
free 2), and each Conservative beyond the free ones costs `sandbagRep` (1) investor rep. The UI standing answer
(`earningsPolicy.ts`) defaults on and asks again at 10%.
*Effect:* ≈ 4–6 calls a decade instead of 40; Conservative stops being free after two quarters.

**E2, moonshot grant (cash sink with a poor rate).** `fundMoonshot(nodeId, amount)`: era ≥ `grant.minEra` (5); node is
a moonshot in the queue and startable; `progress += amount / price`, `price/RP = max(grant.premium × rpPayPrice,
grant.valueFrac × finance.valuation / cost(n))` (premium 6, valueFrac 0.5; `rpPayPrice` = the contract-research pay
price); lifetime grants per node ≤ `grant.maxFrac` (0.3) × cost. So 30% of AGI costs ≥ 15% of company value, which a
Market Cap run feels. The success roll is unchanged.

**E3, claims that matter.** `claimMilestone` additionally deposits `claimRpWeeks` (8) × current `rpRate[d]` into each
bank (cap ignored that week). Display (`ALERTS.hooks.goal`): a met, unclaimed milestone outranks every other goal-bar
candidate, shown as "Claim: Moonshot era 3 → cost −4%, +8 weeks of research (rivals angry)" with the button.

**Deferred:** hostile bids, activist fights, buybacks-vs-activists (playtest fun idea 7); untended staff decay.

**Balance (estimate).** E1: SaaS −2–4 pp unless `bots.md` answers Long-term at `sandbag ≥ 2` (recommended with this
chunk). E2: none (bots don't use it). E3: +1–2 pp for bots that claim, eras slightly earlier; `claimRpWeeks 0` = off.

**Tests.** (1) A public run of 40 quarters with |s| < 0.1 queues exactly 10 calls. (2) |s| = 0.12 queues one off-cycle.
(3) Third Conservative in a row: beat effect × 0.7, investor rep −1; a Hype answer resets. (4) Grant: price = max of the
two terms; refused over 30% or below era 5; state and rng unchanged on refusal. (5) Claim adds 8 × rate to each bank.
(6) Goal bar picks the claimable milestone over a nearer goal.

## F. Money into progress, eras 1–3 (#10, #11)

**F1, recruiting drive.** `startRecruitingDrive(kind: 'stars' | 'bootcamp')`. Validation: none active; `tick ≥
recruiting.cooldownUntil`; cash ≥ cost. Cost `drive.cost[kind] × eraScale(E)` (1978 $: stars 40,000, bootcamp 20,000;
1996 ≈ $192k / $96k). Effect: `nextCandidateRefreshTick = tick` and for `drive.weeks` (8) refreshes run every
`drive.refreshWeeks` (2) and add `extra[kind]` candidates:
| | extra | roles | skill | ask | ramp |
|---|---|---|---|---|---|
| stars | 3 | researcher, engineer, designer | mean + 15 | × 1.3 | normal |
| bootcamp | 8 | any (era weights) | mean − 10 | × 0.85 | + 4 weeks |
Then `cooldownUntil = end + drive.cooldownWeeks` (26). Hire fees and salaries apply as usual: the drive is the cheap
part, payroll is the real cost. Candidate draws stay in the staff step (`ctx.rng`).

**F2, overflow research lanes (research §4 step 2).** After slots are filled: for each discipline d with no active
node, if `banks[d] ≥ lanes.openFrac × cap_d` (0.75; `cap_d = bankCapWeeks × max(rate_d, bankCapFloor)`), the first
startable queued node of d becomes active in a **lane**. `research.lanes[d]` holds it until it completes or leaves the
queue (no flicker). Lanes spend like slots (`cost/minWeeks` cap, breakthrough draw). At most `lanes.max` (5).
`openFrac > 1` = off. The cost stays where it was: every node bought raises all future costs (`k` 0.04) and fills the
queue (20).
*Worked:* 1982, Proprietary Moat holds the only slot, Hardware bank 96/130 (0.74): no lane yet; at 98 Punched Paper
starts in a lane. 1996: all three banks at 130/130 now each run a queued node instead of losing RP.

**F3, advice (display, `ALERTS.advisor.idleCashYears` 5).** SOON item when `cash ≥ 5 × 52 × burn` and era ≤ 3: "Invest:
6 years of costs in the bank. Hire researchers (pool refreshes every 6 weeks) or run a recruiting drive." with Go.
Queue header explains payout: "Each tech takes at least 4 weeks; a full bank opens its own lane."

**Balance (estimate).** F1: none (bots don't use it in this chunk). F2: +2–5 pp across bots from passive RP now spent;
eras a little earlier, median win tick −20 to −60. Lever: `openFrac` (1.0 = only full banks).

**Tests.** (1) Drive: cash − cost; 4 refreshes in 8 weeks with +3 stars each, skill mean +15 ± sampling, asks × 1.3;
refused while active or cooling down; bootcamp ramp +4. (2) Lane opens at 0.75 cap, not at 0.74; stays until the node
completes even if the bank drains. (3) No lane for a discipline that already has an active slot. (4) `openFrac 1.01` →
research slice identical to today. (5) Breakthrough draws: one per active slot or lane.

## G. Weekly sprint (#14)

**Rule.** Every weekly from the new season is a **sprint**: `meta.weekly.sprint = { endTick: startTick +
weekly.sprint.weeks (520), target }`, `target = scenario.sprintTarget × eraScale(scenario.era) ×
D.sprintTargetMult`. The run ends at `endTick` (the timeout check reads `runEndTick(state)`). Victory paths are off.
```
sprintScore = bankrupt ? 0 : round(S.sprint.pts × log2(1 + calmFounderWealth / target) × (fired ? 0.5 : 1))   // pts 1000
```
`calmFounderWealth = founderEquity × calmCompanyValue` (raising money at fair value is neutral; sentiment spikes don't
pay). `legacyPoints = 0`; the weekly bonus LP pays on finish (`bonusMinWeeks = sprint.weeks`). Sale is banned
(`bans.sale`: `solicitBuyout` errors, offer accept choices unavailable). The company takes `scenario.companyName`.
**Twists that close the obvious route** (new mutators, each with a harmful part, `weeklyMutators.ts`):
| id | name | effect | sev |
|---|---|---|---|
| dear-outsourcing | Dear outsourcing | `serviceOverflowCost` × 1.6 (C); ops/sales contracts banned | 2 |
| crowded-aisle | Crowded aisle | start: one fast-follower product in each start product's category | 2 |
| short-shelf-life | Short shelf life | `frontierFrac` × 1.1 (B); `devSpeed` × 1.1 | 1 |
`sprintTarget` per scenario (data) = the median strategy-bot `calmFounderWealth` at 520 weeks on Normal, no mutators.

Rules rev 30: in web-era sprints (start era 3) Dear outsourcing's dealer penalty is `salesEff` × 0.65 (0.75 in the other
eras). Week 9 on seed 5 read an 8.4% twist drop at × 0.75, under the 10% gate.

**UI.** Weekly card: "Sprint · 10 years · Beat $2.1B founder value by Jan 2011". The goal bar's first candidate is the
sprint target with its pace; the year card shows "Sprint: year 4 of 10".

**Gate (`--weekly-sweep 0..25`, replaces weekly-m36 §11 for sprints).** Per week: the best bot's median score in
[700, 2,000] (par ≈ 1,000); no bot's median > 3× another's; the week's twists lower the best bot's median ≥ 10% vs the
same week without them. Normal gates unaffected (`meta.weekly = null`).

**Tests.** (1) createGame with a sprint week sets `endTick` and target; the run ends at `endTick` with `sprintScore`.
(2) Score: wealth = target → 1,000; 3 × target → 2,000; bankrupt → 0; fired → half. (3) Sale banned with state
unchanged. (4) No victory fires in a sprint even if a path's condition holds. (5) Validator: new mutators pass,
`crowded-aisle` creates exactly one rival product per start category. (6) Normal runs: goldens identical.

**As built (m39/sprint on chunk 2 and M35b, SIM_RULES_REV 22, 24 for the garage closer, 27 for the follow-up; save v8, profile v6).**
- Off value: `weekly.sprint.weeks: 0` restores the M36 weekly (no sprint, sprint-only twists not drawn, old names).
- Twists (all three `sprintOnly`, severity 2; B and C are not built yet, so stand-ins carry the harm):
  `dear-outsourcing` = contract fees × 1.6 (`serviceOverflowCost`, a new mul key C will read too), ops/sales
  contracts banned, ops and support capacity × 0.7, `salesEff` × 0.75; rules rev 24: in sprints that start in era 1
  `softwareRevenueShare` × 0.75 in place of the sales harm (dealers and distributors were the sales channel and keep
  25% of software revenue). `softwareRevenueShare`
  is a new mul key read by the market and the estimates (× a software product's booked revenue; 1 for everyone
  else). A mutator rule can carry `eras: [lo, hi]`, the start eras it applies in (validated). Why: on seed 3 the
  garage platform route (games and an OS) was the best or tied, and dear outsourcing lowered it 0.1% (weeks 4/22)
  while the cloud sweep failed weeks 4, 14, 16 and 22. Its valuation follows revenue at margins the multiple no longer
  rewards, so cost, capacity, speed, quality (−12) and research harms all moved it under 6%; a 20% cut of all
  revenue bankrupted the hardware bot, and a × 0.7 software cut on top of the sales harm broke the software bots
  (garage week 6 with legacy code: 328 vs 1,014, spread 3.1×). At × 0.75 the garage Hard week 4 drops are 18–38% per
  bot on seed 3 (spread 1.35×). New banned pair legacy-codebase + dear-outsourcing: legacy code on top of the
  garage cut stacked two software harms (garage week 6: the AI bot at a third of the hardware bot, 3.0–3.1×).
  `crowded-aisle` = the start followers plus
  `rivalCopySpeed` × 1.6, `priceSensitivity` × 1.6, `marketingEff` × 0.6, `salesEff` × 0.6, `networkEffect` × 0.6,
  `brandConsumer` / `brandEnterprise` − 0.4 and `adRevenue` × 0.8. The × 0.6 terms and the brand and ad parts were
  added after the 50-run cloud sweep (2026-12-20), where it lowered the bot best without twists only 5–10% on four
  pocket, web and crash weeks. Not drawn in the pocket or beige sprints either (only web and crash): the platform
  bot there earns in search, ads, social, games and its OS, where no rival sells or copies it (beige Hard week 17,
  seed 2: 9.9–10.1% when the platform bot was best); in the pocket twelve variants up to the validator's limits
  (network effect × 0.4, ad revenue × 0.6, brand −0.5) lowered it only 8–14%. A prototype that copied every launch
  into a new category at once changed nothing there (rival copies earn ~0) and helped the garage platform bot (+23%). It was dropped.
  `short-shelf-life` = `obsolescence` × 1.6, `updateCost` × 1.6, support capacity × 0.65, ops capacity × 0.85,
  `salesEff` × 0.8, `devSpeed` × 1.05 (in place of `frontierFrac` × 1.1); not drawn in the garage, where it lifted
  the platform bot 20% and sank the moonshot bot 37% (spread 3.7×). The spec's lighter versions moved the bot best without
  twists by −2% to 7% at 50 paired runs (obsolescence alone helps some bots, since rivals age too; the followers
  alone moved nothing). Retune when B/C/D land. Rules rev 27: the `devSpeed` upside is dropped (alone it lifted the
  AI bot 5% in the pocket) and support × 0.6, ops × 0.9, `salesEff` × 0.6; seed 6 had beige week 2 at 9.0% and
  pocket week 19 at 9.7%. Ops stays light: at × 0.8 the weak pocket hardware route put pocket Hard week 13 at 2.87×. The "hardware up with twists" in pocket week 19 was not this
  twist (alone it took the hardware bot 14%): the pocket hardware and AI bots are bimodal (a smartphone or search hit
  or not; 350–700 vs 1,500–2,300), so a twist that shifts the random stream moves their medians by chance.
- Dear outsourcing is not drawn on crash Hard sprints (rules rev 27, mutator field `excludeSprintHard`, validated):
  the crash hardware route starts at a third of the AI route (spread ~2.8× without twists) and lives on ops
  capacity, so dear outsourcing took it 26% against 21% (week 18: 2.73–3.16×); without its ops harm the AI route lost
  only 11–13%. Crash Hard draws crowded aisle or short shelf life instead. Rules rev 28: not drawn in pocket
  sprints either (same pattern: the weakest route, hardware, lives on ops capacity; seed 7 weeks 1 and 8 reached
  3.01–3.02×). Pocket sprints draw short shelf life.
- `crowded-aisle` start followers come from `start.followers` (0..1): per distinct start-product category, the rival
  with the highest preference for it ships a copy (same components/segment, quality × 1.15, price × 0.8, awareness
  × 1.2; knobs `weekly.sprint.follower`). No RNG draws. The garage start has no products, so it is excluded there.
- Draw: with `weekly.sprint.closerFirst` the first twist of a sprint week is a closer; the second (when drawn) is an
  M36 twist, and the closer counts `weekly.sprint.closerBudgetCost` (1) against the severity budget, so Bootstrapped
  (3) still fits on Normal. `weekly.sprint.twoTwistChance` (Normal 1, Hard 0.5) replaces `twoMutatorChance` in
  sprints: Normal weeks always pair the closer with an M36 twist (a closer alone moved the best bot under 10% on
  some Normal weeks). Every M36 twist a pool week can draw appears as a second twist (test over 2,000 weeks).
- `excludeSprintScenarios` (mutator data, sprints only; the M36 weekly ignores it): `patient-capital`,
  `hacker-season`, `privacy-crackdown` and `ad-winter` are not drawn in garage-1978 and beige-box-1986 sprints
  (ad-winter: with hardly any ad money to dry up only its sales lift was left, and garage week 16 with dear
  outsourcing lowered the best bot 9% where every other partner took 20–33%). Inside those 10
  years there is no listing to delay or board to calm in practice, and no online product to breach or regulate: weeks
  14 and 16 showed identical medians for patient-capital + dear and hacker-season + dear (a twist the player sees but
  that does nothing). `cash-only` and `hot-money` stay: the bots never borrow or raise, so their runs barely move,
  but both change what a player can do there (loans; round valuations and board pressure).
- `sprintStart.ownedTechs` (scenario data, sprints only): web-1995 sprints own the 1995 commodity PC techs. Without
  them the hardware bot spent the sprint researching what every PC maker already had: its PCs reached rival quality
  only late, it held 7% of a crowded PC pool, and its median was 280 against 1,200–1,300 for the others (spread
  4–6.7×). Normal web-1995 runs and the M36 weekly are unchanged.
- Targets (`--sprint-targets`, chunk-2 base, seed 2, 25 runs per bot): garage 160M (calibration 180M; lowered so
  the moonshot bot's weak garage sprint stays within 3× on Hard), beige 540M, web 8.4B (with the
  sprint start), crash 10.2B, pocket 11.9B. Rules rev 24: garage 130M (the harder garage closer kept the Hard
  weeks' best near 760), beige 490M (Hard week 20's best was 713–724), crash 9.2B (a higher wealth/target ratio
  narrows crash spreads, 2.77–2.91× at 10.2B). `DIFFICULTY.hard.sprintTargetMult` 1.1 (1.3 put the Hard weeks' best
  bot under 700 once the twists bite).
- Outcome at the deadline is the `timeout` defeat, scored by `sprintScore`; retiring early is banned too (the
  deadline replaces it). Buyout offers can still arrive but their accept choice is unavailable. Milestones pay as in
  normal runs; LP from score is 0.
- The goal bar shows the next sprint step: the founder value for 1,000 × k points, `target × (2^k − 1)`.
- Weekly record: a record of a different shape (mutators or sprint) restarts on the next attempt but keeps
  attempts and `bonusPaid`; profile v6 adds `sprint: null` to old records. The bonus needs outcome `timeout`.
- Sprint plan extras (harness only, `SPRINT_PLAN_EXTRAS` in tools/balance/bots/policy.ts, each with an era window;
  normal runs never read them, no extra RNG draws, Hard 40 fingerprint unchanged). A sprint has no victory to build
  toward, so two plans that wait for their victory lines had nothing to sell for years. Moonshot, every era: its plan
  has nothing but dev tools before the era-3 search line, so in the garage sprint it was a one-product company (Hard
  median ~290 against ~1,000 for platform, spread 2.95–3.6×), and its AI lines pay after a sprint ends; it also
  sells databases, office tools and network gear (garage Hard week 4, seed 2: 879 vs 1,029, spread 1.32×; with the
  extras off from era 3 it fell to 361 vs 1,180 in the pocket, spread 3.3×). Hardware, eras 3+: from 2001 its consumer line held a
  third of the PC pool at thin margins while the software bot's routers earned the most (crash Hard week 18, seed 2:
  357 vs 1,071, spread 3.00×); it also sells network gear to business (386, spread 2.77×).
- Harness gate (lead decision 2026-12-20): `--weekly-sweep` on sprint weeks plays each week twice on the same seeds
  (drawn twists, and `weeklyMutatorIds: []`). The twist drop is read on the strategy bot best without twists, per
  seed: median over run indices of (without − with) ÷ that bot's median without. Read at ≥ 50 runs per bot (the
  report flags fewer as indicative). The week-seed check of weekly-m36 §11 is dropped for sprints. `--sprint-targets`
  prints the calibration table (median calm founder wealth ÷ eraScale, Normal, strategy bots, no twists).

**As built, chunk 3 (sprint retune after B, C and D; SIM_RULES_REV 30, no bump).** With B/C/D on, the seed-1 sweep of
weeks 0..23 fell from 24/24 to 16/24: all four pocket weeks (platform 2,700–2,970 with or without twists, drop 0.3%,
spread 3.6×), the three crash Hard weeks (hardware 308–376 against 1,180–1,210, 3.2–3.8×) and web week 11 (7.2%).
- Why. C serves every user of a user-stock product (support no longer caps revenue), so (1) the ad-funded platform
  route in the pocket served billions of users, 90–95% outsourced, at 60% cost and kept the rest; the twist's support
  and sales harms cost it nothing. (2) Boxes still wait on ops capacity: the crash hardware route filled 5% of its
  orders in year 3 while the software routes' subscriptions were all served. (3) Under B the player's own
  `obsolescence` cuts deep in contested pools: × 1.6 alone took the crash Hard hardware route 31% (17% for the
  others, 0% for the platform route).
- `short-shelf-life` is now `obsolescence` × 1.2, `updateCost` × 1.6, `serviceOverflowCost` × 1.6 (C's cost of
  outsourced service), `supportCapacity` × 0.6 (more of the load outsourced), `salesEff` × 0.6 in sprints that start
  in eras 2–3 and × 0.8 from era 4, `adRevenue` × 0.7 (ad formats go stale), and `softwareRevenueShare` × 0.8 in
  era-2 sprints (resales of boxed software; the beige OS and games route was higher with the old twist than without).
  No ops harm. Measured alone on the pocket platform route: dearer service 8–15%; `frontierFrac` × 1.25, `churn`
  × 1.4–1.5 and `softwareRevenueShare` × 0.8 moved it under 5%, so the spec's `frontierFrac` version is still not
  used. Support × 0.6 with dear service is what bites together (web platform 20% with both, 4% each alone).
- `sprintStart.rules` (scenario data, sprints only, appended to the scenario's `rules` by `withSprintStart`; the
  validator checks key, op, value and weeks, and a sprintStart needs techs or rules). Pocket: `adRevenue` × 0.5 for
  the sprint (mobile ad rates are young): without twists platform 2,050–2,190 against 1,020–1,580 (1.9–2.0×; was
  2.4–2.9×). Crash: the 1995 commodity PC techs (as web-1995, less the 32-bit CPU it already owns) and `opsCapacity`
  × 2 for the sprint (idle factories after the bust): Hard without twists hardware 670 against 1,588 (2.4×; was
  3.2×; the techs alone 578, with ops × 1.5 614). Targets and `sprintTargetMult` are unchanged.
- Tried and dropped: business-software start techs for the pocket (the SaaS and AI routes did not move); the twist
  without its support harm (pocket platform drop 10–12%); console and handheld start techs for the crash (they
  lifted the other routes, base 2.6×); crash ops × 2.5 (no gain over × 2).
- Result (50 runs per bot, strategy bots): seed 1 weeks 0..23 pass 24/24. The 11 weeks whose draw or rules changed
  (0, 1, 2, 7, 8, 11, 12, 13, 18, 19, 21) pass on seeds 1, 2 and 3: twist drops 13.2–31.6%, spreads 1.32–2.56×,
  best medians 1,132–1,751. Without twists: pocket 1.8–2.0×, crash Normal 1.8–2.1×, crash Hard 2.37–2.50× (aim 2.4×).
  The pocket hardware route is still the widest (350–2,150 by run, on whether its smartphone lands): its median
  moves 580–1,510 between weeks with the same closer.
- Not built: the UI does not list a sprint's start rules (scenario rules are not shown anywhere today).

## H. State and versions
```ts
// meta (A, G)
startValueReal: number;                                     // createGame; migration F.floorBase
weekly: { …; sprint: { endTick: number; target: number } | null }
// products (B, D)
revFast: number; revSlow: number;                           // migration: last.revenue
milk: boolean; milkExitUntil: number;                       // false / 0
remaster: { required: number; progress: number; componentIds: string[] } | null;
uncontestedWeeks: number; followedBy: string | null; lockUntil: number;   // 0 / null / 0
// rivals (D): cooldownUntil.follow: number (0); rival products: followOf: string | null; followLocked: boolean   // null / false
// victory (D4): dominanceArmWeeks: number (0; arm.weeks when the clock already holds credit)
// finance (E): sandbag: number (0)
// research (E2, F2): lanes: Record<Discipline, string | null>; grants: Record<string, number>   // empty
// company (F1): recruiting: { kind: 'stars' | 'bootcamp'; untilTick: number } | null; recruitCooldownUntil: number
```
`SIM_RULES_REV` 18 (chunk 1), 19 (chunk 2), 20 (chunk 3), each with a `SAVE_VERSION` bump and defaults above.
`PROFILE_VERSION` 5 (chunk 1). New actions: `setMilk`, `remaster`, `startRecruitingDrive`, `fundMoonshot` (replay
codec ids appended; ranked season rolls with the rules hash).

## I. Tuning knobs (`src/data/balance.ts`)
```ts
victory.score.exit: { decades: 3, scaledReasons: ['sold', 'fired'] },
victory.score.sprint: { pts: 1000 },
meta.bestMinWeeks: 104,
market.frontier: { frac: 0.8 },                                         // 0 = off
market.service: { enabled: true, base: 0.04, over: 0.6, churnK: 0.5 },  // base replaces fulfillCost.support
products.stage: { fastA: 0.133, slowA: 0.038, band: 0.05 },
products.milk: { freshMult: 2, churnMult: 1.5, exitWeeks: 13 },
products.remaster: { workFrac: 0.4, debtMult: 1.5 },
rivals.follow: { weeks: 26, minRev: 2_000 /* × eraScale */, prefFloor: 0.3, leadWeeks: 26,
                 lockUtility: 0.3, lockWeeks: 52, lockCostWeeks: 6, payoffWeeks: 26, payoffCooldown: 104 },
rivals.arch[a]: { capMaxShare, scaleMax, follow, followOn }             // table §D3; global capMaxShare/scaleMax removed
rivals.follow.noPayoff: ['openCollective'],                             // D2: archetypes that will not be paid off
victory.dominance.arm: { margin: 0.8, weeks: 0 },                       // D4; weeks 0 = off (shipped off, minEra 5)
finance.earnings: { callEveryQuarters: 4, callMinSurprise: 0.1, sandbagFree: 2, sandbagMult: 0.7, sandbagRep: 1 },
research.grant: { minEra: 5, premium: 6, valueFrac: 0.5, maxFrac: 0.3 },
research.lanes: { openFrac: 0.75, max: 5 },                             // openFrac > 1 = off
victory.milestones.claimRpWeeks: 8,                                     // 0 = off
economy.drive: { weeks: 8, refreshWeeks: 2, cooldownWeeks: 26, cost: { stars: 40_000, bootcamp: 20_000 },
                 stars: { extra: 3, skillAdd: 15, askMult: 1.3, rampAdd: 0 }, bootcamp: { extra: 8, skillAdd: -10, askMult: 0.85, rampAdd: 4 } },
weekly.sprint: { weeks: 520 },   DIFFICULTY[d].sprintTargetMult: normal 1, hard 1.3
ALERTS.advisor.idleCashYears: 5                                         // display only
```
New modifier keys: `serviceOverflowCost`, `frontierFrac` (mul, `MODIFIER_GOOD_DIRECTION` −1).

## J. Build order (each chunk gate-checked: `npm test`, typecheck, validate:data, 200-run Hard/Normal/Brutal)
| Chunk | Contents | Risk | Gate notes |
|---|---|---|---|
| **1** | **A only** (score, bests, profile v5) | none to bots | Goldens: identical scores, new hash; fingerprint unchanged. Ship alone. |
| **2** | E (calls, sandbag, grant, claim burst), F (drive, lanes, advice), G (sprint, mutators, company name) | low–medium: lanes and sandbag touch all bots; G only weeklies | Measure lanes and claim burst on 80 runs first; levers `lanes.openFrac`, `claimRpWeeks`, bot Long-term rule. Then the weekly sweep 0..25. |
| **3** | D, then B, then C (one 80-run pass after each, with the "off" values as baseline) | high: every bot's revenue | Pass 0 with all three off must match chunk 2. Tune D (`follow.minRev`, `leadWeeks`), B (`frontier.frac`), C (`service.over`), then per-path bars only (`marketCapBarMult`, `legacyThirdPartyMult`, `dominanceBarMult`). |

Gates for every chunk: Hard each strategy bot 25–60%, spread ≤ 15 pp; Normal 50–75% and ≥ Hard + 5; Brutal 15–45%,
average 25–35%; median win tick ≥ 2,000; all 42 doctrines used. Expected landing after chunk 3 before retune: SaaS
−2 to +2, platform 0 to +5, AI −3 to +1, hardware 0 to +3; median win tick −20 to −80 (lanes, claims).

**M35b interaction** (labs vs no-labs ≤ 10 pp on Hard; AI Dominance slope). Land M35b before chunk 3 starts and
re-run its check after chunks 2 and 3. Lanes spend more of both arms' RP (no-labs passive RP gains most; lever
`openFrac`). The claim burst scales with RP including labs (labs arm gains slightly). The grant is a second cash→RP
route; bots don't use it, so M35b is unaffected; if bots adopt it, cap grant and labs as one budget. C raises
user-stock revenue, so the size-priced labs get dearer for platform and AI. D and B lower the AI bot's uncontested
segment shares (Dominance harder), C raises them: re-measure the `dominanceBarMult` slope after chunk 3.

**Not in this spec:** ghost runs and the year-card headline (fun ideas 2, 5: display-only, hooks follow-up), hostile
bids and activists (E deferred), the goal-bar fixes of item #6 beyond the claim-first rule.
