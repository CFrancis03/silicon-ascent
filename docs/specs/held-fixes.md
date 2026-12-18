# Spec: Held rules fixes (M28)

Binding: `docs/GAME_DESIGN.md`. Amends `economy.md` §3 (compute, step 9 coordination, hiring), `market.md` §5 (compute throttle, target share), `events-eras.md` §3–4 (effects, quiet end, garage gate), `victory.md` §3 (score, Retire) and `finance.md` §2–3 (equity log, splits). Sources: `reports/playtest-m26.md` design questions 5–8 and 10; `playtest-m26-mid.md` M4b, M11, M12, M14, M15; `playtest-m26-late.md` L6, L11, L14, L16, L17, L21, L23, L24; the M27 balance log. Numbers live in `BALANCE` (`src/data/balance.ts`); display-only knobs live in `ALERTS`. **Only A5 (auto-rehire) and B9 (quiet end) touch the RNG.** A5 draws nothing, because offers are made at the ask. B9 skips rolls. Names: `E = world.era`; `W = 52`; `K = BALANCE.market`; `B = BALANCE.economy`; `V = BALANCE.victory`; `S = V.score`; `F = BALANCE.finance`; `end = BALANCE.time.endTick`.

## 0. Summary and build chunks
| # | Item | Chunk | Changes bot fingerprints? |
|---|---|---|---|
| 1 | L16 compute before it can be bought | A | yes (large: see §5) |
| 2 | L24 target-segment fallback | A | yes (small) |
| 3 | M4b researcher default | A | no (bots pass an assignment) |
| 4 | Coordination seats | A | yes (small) |
| 5 | L11 standing pay and rehire policies | A | no (off by default) |
| 6 | M11/L17 `users` on unit products | B | yes |
| 7 | L17/M23 event money at scale | B | yes (eras 5–6) |
| 8 | M14 garage stage gate | B | yes (small) |
| 9 | Quiet last weeks | B | yes (timeouts only) |
| 10 | M12 era text | B | no (text) |
| 11 | L14 score weights | C | scores only |
| 12 | L6 Retire now, near miss, board | C | scores only |
| 13 | L21 equity history | C | no |
| 14 | L23 stock splits | C | no |
| 15 | M15 market mood chip | C | no (display) |
| 16–18 | Hard SaaS bankruptcy, Normal probe-poach, era timing | D | tuning |

**File ownership.** Chunks A–C build in parallel. Chunk D starts after they merge.
- **A owns:** `src/sim/systems/market.ts`, `systems/staff.ts`, `systems/research.ts` (the feature-unlock handoff only), `economy.ts`, `economyActions.ts`, `capacityExplain.ts`, `selectors.ts` (`staffRows`), `staffImpact.ts`, `productSelectors.ts`, `market.ts` (view), `products.ts`, `researchExplain.ts`, `src/ui/screens/people/**`, `src/ui/store.ts:159`.
- **B owns:** `src/sim/events.ts`, `systems/events.ts`, `eventExplain.ts`, the new `src/sim/eventText.ts`, `src/data/events/*.ts`, the event checks in the data validator, the event dialog UI, and `tools/balance/bots/events.ts`.
- **C owns:** `src/sim/score.ts`, `systems/victory.ts`, `victorySelectors.ts`, `systems/finance.ts`, `financeActions.ts`, `financeEffects.ts`, `mna.ts`, `types/finance.ts`, and in the UI `ScoreScreen`, `VictoryGuide`, `Finance.tsx`, `equityTimeline.ts`, and the header chip.
- **D owns:** `tools/balance/**` policy and the tuned values in `balance.ts`.
- **Shared, append-only:** `types/state.ts`, `types/actions.ts`, `actions.ts`, `replay/codec.ts`, `saveDefaults.ts`, and `balance.ts`. Each chunk edits only its own section of `balance.ts` (A: `economy`; B: `events`; C: `victory.score` and `finance.ipo`). Merge order is A → B → C. SIM_RULES_REV moves 11 → 12 once, at the end, and the goldens are regenerated then.

## Chunk A: sim rule fixes

### A1. No compute before it can be bought (L16)
**Cause.**
- `market.ts:309` charges every player product `(desired if user-stock + installedBase) / usersPerK × computePerKUser`. That includes unit-sale games, robotics and wearables.
- `staff.ts:updateCompute` sets `shortfall = demand − owned − rented`.
- `market.ts:207` caps every player user-stock product with `computePerKUser > 0` at `1 − shortfall/max(1, demand)`, in every era.
- Compute can't be bought until `computeUnlockEra` (4) **and** the `rentCompute` or `ownCompute` feature. Those come from era-5 techs (`nw_cloud_virtualization`, `nw_colocation`, `hw_datacenter_hw`).
- So from about 1 CU of demand, a hosted product's fill falls to 0. This hits business_db and security_suite subscriptions (eras 2–3), and search, ecommerce, app_store, social_network and ad_network (eras 3–4). It explains saas seed 44.

**Decision.** Use three phases. Bundling, not a throttle, covers the gap before the tech: "no compute until it can be bought" alone would let a player skip the cloud techs forever for free compute.
```
consumes_i = player ∧ isUserStock(model_i) ∧ cat.computePerKUser > 0        (the set the throttle can cap)
demand     = E < B.computeUnlockEra ? 0 : Σ_consumes desired_i / usersPerK × computePerKUser × M('computeNeed') + research.computeDemand
hasFeature = rentCompute ∨ ownCompute unlocked
E < computeUnlockEra:             shortfall = 0, bundled = 0                                    (no compute economy)
E ≥ computeUnlockEra, !hasFeature: bundled = demand, shortfall = 0;  burn.compute += bundled × computeRentPrice[E] × B.computeBundledMult × M('computeCost')
hasFeature:                       today's rule (owned + rented; shortfall throttles hosted fill, data RP and moonshots)
```
- **Handoff.** On the tick the first compute feature unlocks (`research.ts`), set `compute.rented = ceil(compute.bundled)` and `bundled = 0`, so nothing throttles that week. Researching the feature then saves a third of the bill, and owning saves more. The research cost is the price.
- Rival `last.computeDemand` uses the same `consumes` formula. It is display only.

**Knobs.** `economy.computeBundledMult: 1.5`.

**State.** `ComputeState.bundled: number` (CU served last week). Save default 0.

**Edge cases.**
- Era-5+ scenario starts without the feature are bundled from week 0.
- `research.computeDemand` (moonshots, from `computeEraGate` 5) is bundled the same way.

**Chunk D round 2 amendment (device compute).** From `computeUnlockEra`, a non-hosted product's installed base draws
compute again, at `market.deviceComputeMult` × the pre-A1 need: `ib_i / usersPerK × computePerKUser × deviceComputeMult`
(× `M('computeNeed')`). It is added to `demand`, so it is bundled at `computeBundledMult` × rent before a compute feature
and counted in owned/rented demand after it. It never throttles a device product: the fill cap stays on user-stock
products only, so a shortfall costs a device product only what the existing rule costs non-hosted demand (the
shortfall's data-RP and moonshot effects).

**UI.**
- `capacityExplain.computeThrottle` gets `bundled`.
- The alert fires only when something is actually throttled.
- The bundled case shows an info line: "Compute is bought for you at 1.5× rent ($X/wk). Research Elastic Cloud Virtualization or Shared Colocation Cages to rent or own it."

### A2. Target-segment fallback (L24)
**Cause.** `runPools` (`market.ts:582`) sets `targetShare[i]` only when the product's target segment still has the category in its mix. When era drift removes it, `targetShare = 0`. That feeds:
- the share EMA (lifecycle stage, `market.ts:331, 354`);
- the hit and flop checks (`:333, :338`);
- awareness word-of-mouth (`market.ts:408, 462`, `lastTargetShare`);
- the UI sparkline (`ui/store.ts:159`) and `productSelectors.ts:612`.

**Decision.** Use an effective target: the stored target while its pool holds the category; otherwise the segment where the product sells the most this tick. This is the same segment the M26 `shareElsewhere` display already names, so sim and UI agree.
```
effTarget_i = target_i if target_i ∈ parts_i, else argmax_j contrib[i,j] over parts_i (ties → lower segment index), else none
targetShare_i, relF_i = share and relative features in effTarget_i's pool (0 and 1 when none)
```
- `MarketResult` gains `targetSegmentId: string | null` (effective) and `targetShare: number`.
- Player and rival `lastTargetShare`, the UI store and `ProductSummary.targetShare` read `last.targetShare`.
- **Unchanged:** the off-target utility penalty (a product whose market moved on still pays it everywhere; the answer is a new version), and `rivals.ts` decisions.

**State.** Fields only. Save default: `targetSegmentId = p.targetSegmentId` and `targetShare = shareBySegment[target] ?? 0`. The next tick recomputes both.

### A3. Researcher default (M4b)
**Rule.** `defaultAssignment(role, specialty, B, state?)` (`economy.ts:236`). A researcher, or an engineer with no specialty, goes to the discipline with the most weeks of queued work:
```
work_d  = max(0, Σ_{n ∈ queue, n.discipline = d} (cost(n) − progress[n]) − banks[d])     (cost = selectors.researchCost)
weeks_d = work_d / max(1, rpRate[d]);   pick argmax weeks_d (ties → DISCIPLINES order)
```
- If every `work_d = 0`: use `B.kindResearchFocus[cat.kind]` of the top-revenue live product (else the newest product in development).
- Else: `B.defaultResearchFocus`.
- Engineers with a specialty and designers are unchanged.

**Why.** It staffs the slowest queued work and never feeds a capped bank.

**Scope.** Only `hire` passes `state`. `create.ts` keeps today's result, because the fallback is the same at week 0.

**Knobs.** `economy.kindResearchFocus: { hardware: 'hardware', software: 'software', service: 'networking' }`.

**UI.** The Hire row shows "→ Software (most queued work: 38 wk)" and lets the player pick another discipline (M4 fix). The `researchExplain.ts:304` text names the rule.

**Edge case.** A queue holding only design items sends researchers to Design. That is allowed (researchers may research any discipline).

### A4. Coordination never rewards losing people
**Cause** (`economy.ts:teamCoordination`, `staff.ts:143, 270`). Team output is `Σ v_i × min(1, c/n)^x` with `x = coordExp` (0.6). Every head counts 1 in `n`. Removing member k raises the total when `v_k < x × avg(v)` (to first order). This is common past the span:
- engineers on research count a full head at `engineerResearchEff` 0.5;
- ramping hires work at 0.5;
- some staff have low skill or morale.

A second, legitimate effect: a member moved to a product keeps passive RP (`engineerPassiveRp` 0.1 × output, uncoordinated). Past the span this beats the marginal research RP (0.4 × 0.5 × coord: 0.076 at 40 unmanaged engineers). The build engineer reproduces hardware-7 @1600 and records which term gives the +3.0. The fix targets the first effect only. The second is a real trade, and the team-cost quote must name it: "+0.3 RP/wk passive on the product".

**Rule (seats).** Sort a team's active non-managers by contribution, descending:
- `v = out × eff` on research;
- `v = out` elsewhere;
- ties go by roster order.

The k-th seat works at:
```
G(k) = k × min(1, c/k)^x            (today's total for k equal members)
w_k  = G(k) − G(k−1)                 (1 inside the span; positive and falling past it)
team output = Σ_k v_(k) × w_k;   each member's routed output (DP, QP, RP, function) = v × w_seat
```
- **Properties:**
  - a uniform team gives exactly today's total (`Σ w = G(n)`);
  - removing anyone lowers the total by at least `v_j × w_n ≥ 0` (the members below move up seats, but each is at most `v_j`);
  - a mixed team gets at least today's total (the best people take the best seats).
- `c` (capacity) and the morale overload term (`coordMultOf(c, n)`) are unchanged.
- The company team is one team: sales, marketing, support and ops staff are ranked into seats together (not per role), matching `staffImpact.channelSeatRatios`.
- Shared helper: `seatWeights(c, n, B)` in `economy.ts`, used by `staff.ts`, `staffRows`, `staffImpact.teamTakeCost` and `productSelectors`.

**Knobs.** None.

**Cost.** One sort per team per tick. It must stay inside the existing staff perf budget.

### A5. Standing pay and rehire policies (L11)
**State.**
- `company.policies: { payFloor: number | null; rehire: boolean }`. Default `{ null, false }`.
- `company.vacancies: { role: Role; assignment: Assignment; salary: number; tick: number }[]`. Default `[]`.

**Action.** `setStaffPolicy { payFloor: number | null; rehire: boolean }`.
- Validation: `payFloor` is null or inside `[B.policies.payFloorMin, payFloorMax]`; `rehire` is a boolean.
- No fee. The cost is the salaries and hires the policy makes.
- Add it to the replay codec.

**Pay at market** (new staff step 1b, after the wage re-index, before morale):
- Who: every non-founder whose cooldown is over and with `salary < payFloor × mkt`.
- New salary: `ceil(payFloor × mkt × (1 + B.policies.payHeadroom))`, applied with `setSalary`'s raise effects (loyalty).
- It never cuts.
- One log line a week: "Pay policy: 12 raises (+$41k/wk)".

**Auto-rehire.**
- A staff-step quit or an event `loseStaff` pushes a vacancy (role, the leaver's assignment and salary).
- After quits and the candidate refresh, fill vacancies oldest first. Pick the highest-skill candidate of that role who meets all of:
  - quoted ask ≤ `B.policies.rehireMaxPayRatio` × that candidate's market salary;
  - the office has room;
  - `cash ≥ fee` and, after the hire, either net ≥ 0 or runway ≥ `B.policies.rehireRunwayWeeks`.
  - Ties go to the lower ask, then the id.
- The offer is the quoted ask, so the accept chance is 1 and no RNG is drawn. Use a shared `hireCandidate()` split out of `hire`.
- The new hire takes the leaver's assignment when it is still valid, else `defaultAssignment` (A3).
- A vacancy unfilled after `B.policies.rehireWaitWeeks` is dropped with a log line.
- Firings and layoffs never create vacancies.

**Knobs.** `economy.policies: { payFloorMin: 0.8, payFloorMax: 1.2, payHeadroom: 0.02, rehireMaxPayRatio: 1.15, rehireRunwayWeeks: 26, rehireWaitWeeks: 13 }`.

**Bots.** Unchanged. They already run a quarterly salary review and their own hiring. Turning the policies on would move every gate for no design gain. Replay size (about 1,200 `setSalary` a year) can be revisited later.

**UI.** People shows a "Standing policies" card with a cost preview: "raises now: N people, +$X/wk".

**Exploit check.** A low floor saves no money: it only skips raises the player would skip anyway. Rehire can't overpay (the ratio cap) or bankrupt the company (the runway test).

## Chunk B: event content and rules

### B6. `users` effects on unit-sale products (M11, L17)
**Decision.** In `applyEventEffect` (`events.ts:591`), a product that sells units turns `usersFrac` into cash, worth that many weeks of the product's gross profit. No content rewrite is needed, and the preview can state an exact dollar amount. A timed demand multiplier was rejected: it needs new product state and a read in `market.ts` (chunk A's file).
```
unit product (¬isUserStock): cash += harm(usersFrac) × E.unitUsersWeeks × max(0, p.last.revenue − p.last.cogs)
```
- `E = BALANCE.events`.
- `harm` is severity on harmful values, as today.
- User-stock products are unchanged.
- `who: 'all'` sums over the hit products.
- At 26 weeks, "Recall and reship" (−10%) costs 2.6 weeks of that product's gross profit. "Move to a new supplier" (−8%) costs 2.1. "A Retail Chain Wants You" gains a payout.

**Knobs.** `events.unitUsersWeeks: 26` (about 1 / `adoptRate`, the time a user-stock product takes to win users back).

**Also.**
- `eventExplain.ts` previews the dollar amount.
- The bot scorer (`tools/balance/bots/events.ts:cashOf`) calls the sim helpers `cashBaseAmount` and `unitUsersCash` instead of its own copy.

### B7. Event money at scale (L17, M23)
**Rule** (`events.ts:cashBaseAmount`, `flat`). Harmful flat cash gets a size floor in late eras:
```
v0 = value × eraScale(E)
flat cost (value < 0, E ≥ E.flatFloor.fromEra): v = −max(|v0|, |value| / E.flatFloor.ref × max(revenueLastWeek, burn.total))
```
- Example: "Cash −40k" costs at least 2 weeks of revenue or burn in eras 5–6. A $50B/wk company pays $100B, not $6.6M, which is comparable to "Pay the license" at 4 weeks of revenue.
- Beneficial flat amounts are unchanged.
- Eras 1–4 are unchanged (the mid-game event economy stays as tuned).

**Text tokens.** A choice tooltip writes `{cash:-40000}`, `{users:-0.1}`, `{quality:4}`, `{mul:1.15}` and so on.
- `eventText.ts:fillEventText(text, choice, state, ctx)` finds the effect of that kind with that value in the choice (roll branches included). It renders the amount the player will actually get: era scale, the floor, and difficulty severity on harmful amounts. Examples: "Cash −$100B", "users −12%".
- `validate:data` fails on a token that matches zero effects or more than one. It also fails on literal money or percentages next to an effect in tooltips (the 35 `±Nk` texts and the `users`/`obsolescence` percentages).

**Knobs.** `events.flatFloor: { fromEra: 5, ref: 20_000 }` (1978 $ per week of company size).

### B8. Garage events need a garage (M14)
Every event in `garage.ts` uses `GARAGE = [era(1, 2), atMost('isPublic', 0), atMost('staff', 25)]`. These are content conditions on existing stats, like the other event conditions, so no new code. The garage chance budget (Σ 0.0109/wk) now goes only to small private companies.

### B9. Quiet last weeks
**Rule.** In `systems/events.ts`, from `tick ≥ end − E.quietEndWeeks`:
- no anchored or random roll is drawn;
- no scheduled event joins the queue;
- the queue head doesn't become pending (queued items expire as usual).

A pending event opened before the window auto-resolves within `autoResolveWeeks` (4), before the end.

**Knobs.** `events.quietEndWeeks: 8`.

### B10. Era text (M12)
The era events use tokens (`{mul:1.15}`), so Hard reads "obsolescence ×1.18", the value `addModifier` applies (1 + 0.15 × 1.2). Text only. Era timing is item 18.

## Chunk C: endgame and finance

### C11. Score (L14)
**Decision.**
- A victory gets a large fixed outcome plus a steep speed term.
- A loss counts its company terms at half, up to a cap below the victory outcome.
- That cap is what guarantees the ordering, whatever the wealth.
```
base    = wealth + tech + market                     (score.ts today, unchanged)
victory: raw = S.outcomeBase.victory + S.perYearEarly × max(0, (end − tick) / W) + base
loss:    raw = min(S.lossCap, S.outcomeBase[reason] + nearMiss + S.lossWeight × base)
total   = round(scoreMult × raw)
```
**Knobs.** `victory.score`:
- `outcomeBase.victory` 5000 → **15000**; add `outcomeBase.retired: 1500` (the others are unchanged);
- `perYearEarly` 100 → **500**;
- new `lossWeight: 0.5`, `lossCap: 9000`, `nearMissPts: 1500` (C12).

**Guarantees.**
- **Same difficulty:** a victory is ≥ 15,000 × m and a loss is ≤ 9,000 × m.
- **Normal victory ≥ 15,000 > Hard loss ≤ 14,400.**
- Also: a Hard victory (≥ 24,000) beats a Brutal loss (≤ 19,800).
- Story victory vs Normal timeout is not ordered (not required).

**Worked** (base 11,000 for a typical late winner, from the L14 survey):

| Run | Raw | Total |
|---|---|---|
| Normal win 2028 (17 yr early) | 15,000 + 8,500 + 11,000 | 34,500 |
| Normal win 2038 (7 yr) | 15,000 + 3,500 + 11,000 | 29,500 |
| Normal win 2044 (0.5 yr), base 9,000 | 15,000 + 250 + 9,000 | 24,250 |
| Hard timeout, S5-like (base 11,523, lead 0.85) | min(9,000, 1,500 + 1,275 + 5,762) = 8,537 | ×1.6 = 13,659 (today 20,837) |
| Hard win 2038 | 29,500 | ×1.6 = 47,200 |

2028 vs 2038 differ by 5,000 (today 1,000).

**LP.** At `scorePerLegacyPoint` 500, a typical victory earns about 1.7× today's LP and a timeout about 0.65×. Recommendation: keep 500 (the late play-test found LP thin for winners). The owner may raise it to about 850 to hold today's LP for an average victory.

**Leaderboard.** The rules hash changes, so scores go to a new season and are not compared across revisions.

### C12. Retire now, near miss, board above 50% (L6)
**Near miss.**
- `victory.stats.peakLead = max(peakLead, frontRunnerLead(...))` every tick. `frontRunnerLead` (`victory.ts:503`) is the furthest hold against its effective length, or an active victory moonshot's progress/cost.
- `nearMiss = S.nearMissPts × peakLead` for `timeout` and `retired` only.
- It rewards holds, not the 80% metric part of the bars, and holds already draw front-runner pressure (M27 §1.4).
- Save default `peakLead = 0`. The next tick sets it to the current lead.

**Reach.** A new selector `victoryReach(state)` (sim, used by the UI greying and by Retire). A path is open when:
- Dominance or Legacy: `tick + (holdEff − weeksHeld if held, else holdEff) ≤ end`;
- Market Cap: `tick + 13 − marketCapWeeks ≤ end` and `valuation × (1 + V.retire.capGrowth)^(yearsLeft) ≥ thresholdEff`;
- Moonshot: some unowned victory moonshot has `(cost − progress − bank) / max(1, rpRate[d]) ≤ end − tick` (prerequisites ignored, which is optimistic).

The test is deliberately generous: Retire appears only when the run is clearly lost.

**Retire.** Action `retire`, no inputs.
- Validation: `E ≥ V.retire.minEra` and every path is closed.
- Effect: the run ends now with `{ kind: 'defeat', reason: 'retired', tick }`.
- **No projection** of future wealth. Why: a projection would score the growth curve at the moment of the click, not anything played.
- Wealth uses the company at calm markets: `marketCapOf(parts with operating × min(1, 1/macro), min(1, sentiment), public)`. So retiring at an AI-boom or sentiment peak gains nothing.
- The cost: the remaining weeks' wealth, tech and market growth, and any chance the reach test was wrong.
- Knobs: `victory.retire: { minEra: 6, capGrowth: 0.2 }`.
- Bots never retire.

**Board pressure above 50%: hold.** Giving it teeth would move the late Hard gates and the platform bot's margin. The near-miss term and Retire give the late game its stake. Revisit with M28 data.

### C13. Equity history in state (L21)
**State.** `finance.equityLog: { tick: number; kind: 'round' | 'ipo' | 'stockDeal' | 'buyback' | 'event'; ref: string | null; before: number; after: number }[]`.
- `ref` holds the round id, rival id or event id. Retention grants are `event`.
- It is written by one helper, `withFounderEquity(state, after, kind, ref)`, in:
  - `financeActions.ts:167` (term sheet), `:306` (IPO) and `:407` (buyback);
  - `mna.ts:368` (stock deal);
  - `financeEffects.ts:70` (event).
- No entry when the change is below 1e-12.
- Save default `[]`. `equityTimeline.ts` uses the log, keeps one "before this was recorded" row for the gap in old saves, and drops the session recorder (`store.ts:66`).
- No cap: about 300 rows over a whole run.

### C14. Stock splits (L23)
**Decision.**
- Nothing in the sim reads the price level: `mna.ts:365` and `financeActions.ts:422` use only ratios. So the split is display only.
- It still needs one integer of memory, so the shown price never jumps back up ×10. That memory is `public.splits` (default 0).
- At each quarter close: `while marketCap / shares / ratio^splits ≥ F.ipo.split.at: splits += 1`, with a log line "10-for-1 stock split: $1,240 → $124 a share".
- Shown price = `marketCap / shares / ratio^splits`; shown shares = `shares × ratio^splits`.
- **Knobs.** `finance.ipo.split: { at: 1000, ratio: 10 }`.
- **Test.** At `at = Infinity`, a run is identical except `splits` and the log.

### C15. Market mood chip (M15)
**Display only.**
- Show the chip in the header and on Finance → Valuation when `|valuationParts.macro − 1| ≥ ALERTS.mood.showAt` or the macro phase is not normal.
- Text: "Boom: valuations ×1.62. Rounds, IPOs and acquisitions price higher", or "Bust: valuations ×0.55".
- The tooltip names the episode and its weeks left.
- **Knobs.** `ALERTS.mood: { showAt: 0.05 }`.
- No rules change.

## Chunk D: balance (balance-tester, after A–C merge)
- **16. Hard SaaS early bankruptcy** (24.5% before tick 1,000, median tick 438).
  - Re-measure after A1 first: the SaaS bot sells business_db and security_suite on `['licensing', 'subscription']`, and any subscription pick had its fill throttled toward 0 until now.
  - Add a harness stat: the share of early-bankrupt runs with a hosted product below 0.5 fill in their last 26 weeks.
  - Levers, in order:
    - the SaaS bot's model order (licensing until compute) and runway policy (`minRunway`, `bufferWeeks`);
    - B6/B8 early event cash (check Brutal ≤ 10%);
    - `market.founderCap` / `capPerOut[0..1]` (early sales capacity);
    - `contracts.minEra` 2 → 1 only as a last resort (it gives up the market.md §5.11 garage scarcity).
  - Check: below 24.5% (the roadmap's check), aiming for ≤ 15%.
- **17. Normal probe-poach wins 6%.** Note only: there is no Normal probe gate, and Hard stays < 5%.
- **18. Era timing (M12).**
  - The scalar `eraTechTarget` 0.37 (`world.ts:eraProgressOf`) is met years early, so every transition lands at its window minimum (1992, 2002), about 3 years before `eraYears` (1995, 2005).
  - **Option (recommended):** turn it into a per-transition array `eraTechTarget: [e1→2, …, e5→6]` and raise the 2→3 and 3→4 entries until the tech target binds inside the window. The windows stay as safety rails, and timing comes back from play.
  - Alternative: lift window minimums to `eraYears − 1`. This is simpler but fixed.
  - **Check:** over 200 Hard runs:
    - median era-3 start 1994–1996 and era-4 start 2004–2006;
    - ≥ 25% of runs off the window minimum;
    - the gates still pass.
  - Later eras push victories later: watch the median win tick (it rises) and the win rates (they fall).

Gates (unchanged):
- **Hard 6/6:** each strategy bot 25–60%, spread ≤ 15, probes < 5%, 42/42 doctrines, median win tick ≥ 2,000.
- **Normal:** each bot 50–75% and ≥ Hard + 5, spread ≤ 20.
- **Brutal:** each bot 15–45%, average 25–35%, bankrupt before tick 1,000 ≤ 10% per bot.

**Chunk D result (2026-12-16, commit 8a55579, rules de3a0cb02b6b12c8; `reports/balance-log.md` "M28 chunk D").**
- Cause of the A lift (Hard, 100 runs, one rule reverted at a time): A1 lifted hardware +28 pp (its devices' installed
  bases no longer draw compute); A4 lifted SaaS +24 and AI +13 (seats favour big mixed research teams).
- Values: `world.eraTechTarget` `[0.37, 0.78, 0.46, 0.37, 0.37]` (per transition); `economy.coordExp` 0.67;
  `victory.legacy.minThirdParty` 0.75, `integrated.share` 0.55, `closed.deviceShare` 0.33, `closed.minEcosystem` 9e10.
  Bots count debt service in their runway (item 16, lever 1); the harness reports item 16's low-fill stat.
- Item 16: Hard SaaS bankrupt before tick 1,000 11.5% (none with a hosted product below 0.5 fill). Item 18: Hard era 3
  and era 4 medians 1995.0 and 2005.1.
- Gates not met: Hard spread 16.0 and probe-poach 13.5% (HW 59.5 / PL 43.5 / SA 58.0 / AI 50.5); Normal SaaS 84.5% and
  hardware not ≥ Hard + 5; Brutal hardware 47.0% and average 37.6%. The log lists the structural causes and proposed
  fixes (poach probe judged against its parent, a device compute cost after A1, a per-difficulty Market Cap bar).

**Chunk D round 2 (2026-12-16, commits 8de535c, e31163f, f63a429; `reports/balance-log.md` "M28 chunk D round 2").**
- Built the three fixes: the Hard probe gate passes a probe ≥ 15 pp below its parent bot (probe-poach → hardware);
  `market.deviceComputeMult` 1 (A1 amendment above); `DIFFICULTY[*].marketCapBarMult` (Hard 1, Normal 1.2, Brutal 0.8).
- Values: `legacy.minThirdParty` 0.73, `integrated.share` 0.52, `closed.deviceShare` 0.3, `closed.minEcosystem` 8e10;
  Normal `marketDemandMult` 0.9; Brutal `researchCostMult` 1.6, `marketDemandMult` 0.7.
- 200 runs (HW / PL / SA / AI): Hard 63.5 / 51.0 / 58.5 / 52.0 (hardware 64.8 at 400; 4/6, probe gate and spread pass);
  Normal 67.5 / 57.5 / 71.0 / 66.5 (hardware 1 pp under Hard + 5); Brutal 41.0 / 55.5 / 25.5 / 46.0 (avg 42.0).
  Items 16 and 18 hold (Hard SaaS early bankruptcy 11.5%; eras 1995.0 / 2005.1).
- Open: Hard hardware over 60% (next: closed bars back to 0.33 / 9e10, `deviceComputeMult` 1.5); Legacy bars do not
  scale with difficulty (proposed per-difficulty Legacy bar); Brutal AI and average.

**Chunk D round 3 (2026-12-16, commits c193015, 2734fdf; `reports/balance-log.md` "M28 chunk D round 3").**
- Built `DIFFICULTY[*].legacyBarMult`: it scales the Legacy hold before the bank (`round(holdWeeks × mult)`, every
  variant; absent → 1). The hold was chosen over the `minEcosystem` floors because it is one number every consumer reads
  through `victoryBars`, while the floors are absolute dollars that compound with each row's demand. Normal 0.85,
  Hard 1, Brutal 1.4.
- Values: Hard `closed` 0.33 / 9e10, `deviceComputeMult` 1.5, `minThirdParty` 0.74, `integrated.share` 0.54; Normal
  demand 0.95, Market Cap bar 1.25; Brutal research 1.75, demand 0.65, Market Cap bar 0.75.
- 200 runs (HW / PL / SA / AI), rules a0450bd8aef2538a: Hard 57.0 / 49.5 / 58.5 / 52.0, 6/6 PASS (hardware 59.0 at
  400); Normal 68.5 / 51.5 / 67.0 / 69.0 (platform under Hard + 5); Brutal 31.5 / 38.0 / 14.0 / 27.5, avg 27.75 (SaaS
  15.0 at 400). Items 16 and 18 hold (Hard SaaS early bankruptcy 11.5%; eras 1995.1 / 2005.2).
- Open: Normal platform (its third-party term gets harder with weaker rivals; proposed per-difficulty third-party bar);
  Brutal SaaS on its floor (next: Brutal Market Cap bar 0.7).

**Chunk D round 4 (2026-12-16, commits ce8bbf9, 323e9cf; `reports/balance-log.md` "M28 chunk D round 4").**
- Built `DIFFICULTY[*].legacyThirdPartyMult`: it scales `legacy.minThirdParty` and `integrated.minThirdParty` in
  `legacyBars` (absent → 1; Closed has no third-party bar), because the third-party fraction is the platform bot's
  binding term and weaker Normal rivals earn less on its platforms.
- Values: Normal `legacyThirdPartyMult` 0.96, `legacyBarMult` back to 1; Brutal `marketCapBarMult` 0.7;
  `legacy.closed.minEcosystem` 1e11.
- 200 runs (HW / PL / SA / AI), rules 38edd17a0c432d99, every gate passes: Hard 54.0 / 49.5 / 58.5 / 52.0, 6/6 (400
  runs: hardware 56.2, SaaS 58.8); Normal 69.5 / 57.5 / 67.0 / 69.0 (each ≥ Hard + 5, spread 12.0); Brutal 31.0 / 38.0 /
  21.5 / 30.5, avg 30.25 (SaaS 21.2 at 400). Items 16 and 18 hold.

## 5. Expected effect on the strategy bots (Hard, M27: HW 42.0 / PL 40.5 / SaaS 42.0 / AI 51.0)
| Item | Hardware | Platform | SaaS | Moonshot (AI) |
|---|---|---|---|---|
| A1 compute | games, wearables and robotics stop drawing compute: +0–1 | search (era 3), app store, social and ads (era 4) stop being throttled: **+5–10, highest risk**; era-4 bundled bill −1 | subscriptions earn in eras 2–3: fewer early bankruptcies, **+3–8** | search ads and business_db earn earlier: +2–4 (**spread risk**) |
| A2 fallback | ±1 (stage, hit morale) | ±1 | ±1 | ±1 |
| A4 seats | mixed research teams +1–3% RP: +0–1 | +0–1 | +0–1 | big mixed labs: +1–2 |
| B6 users → cash | recall and supplier choices now cost: −1–0 | ≈ 0 | dev tools and licensing: ±1 | ≈ 0 |
| B7 flat floor | late flat options cost weeks of revenue: −1–0 | −1–0 | −1–0 | −1–0 |
| B8 / B9 | ≈ 0 | ≈ 0 | ≈ 0 | ≈ 0 |
| A3, A5, B10, C11–C15 | 0 (no win-rate change; scores rescale) | 0 | 0 | 0 |

A1 is the big one, and it may break the spread (platform and AI up). Tune it first in chunk D, then 16 and 18.

## 6. Tests
1. **A1 compute.**
   - Saas seed 44, era 3: the security suite has fill > 0 and revenue > 0.
   - E < 4 → demand 0, shortfall 0, no alert.
   - E = 4 without a feature → `bundled = demand`, compute burn `× 1.5`, fill not capped.
   - On the feature unlock tick → `rented = ceil(bundled)` and fill 1.
   - With the feature and `rented = 0` → today's throttle.
   - A unit-sale game adds no demand before era 4; from era 4 it adds `deviceComputeMult` × its need, billed, never throttled.
2. **A2 fallback.**
   - Target segment drops the category → `targetShare` = share in the top-revenue segment, `shareEma` follows it, and the hit check can fire.
   - Target still valid → bit-identical to M27.
   - A product selling nowhere → 0.
3. **A3 default.**
   - Queue of 3 Software items and 1 Hardware item, nobody on Software → a hired researcher goes to Software.
   - Empty queue with a top SaaS product → Networking.
   - No products → `defaultResearchFocus`.
   - A specialist engineer → their specialty.
   - Two calls on the same state → the same result.
4. **A4 seats.**
   - A uniform team of n (n inside and past the span) → equal to today within 1e-12.
   - In 1,000 random mixed teams, removing any one member never raises the team total.
   - A mixed team ≥ the old formula.
   - The Products quote test (`Products.test.tsx:192`) names passive RP as the source of any rise.
5. **A5 policies.**
   - `payFloor` 1.0 → a 0.9× employee is raised to `ceil(1.02 × mkt)` once, no change inside the cooldown, never a cut.
   - Quit with rehire on → filled next week by the top-skill candidate within ratio and runway, same assignment, no RNG draw (draw count equal to rehire off).
   - Office full → waits; dropped after 13 weeks.
   - Bots' fingerprints are unchanged with policies off.
6. **B6.**
   - Unit product, `users −0.1` → cash `−0.1 × 26 × gross profit × sev`.
   - User-stock product → unchanged.
   - The preview shows the same amount.
7. **B7.**
   - Era 6, revenue $50B/wk, `flat(−40k)` → −$100B × sev; era 4 → `40k × 15 × sev`; a positive flat → no floor.
   - Every tooltip token resolves (validator).
   - Hard era text reads ×1.18.
8. **B8 / B9.**
   - A public company or one with 26 staff never gets a garage event (60 seeds).
   - No event becomes pending at `tick ≥ end − 8`, and there are no RNG draws from events there.
   - A pending event opened at `end − 9` resolves by the end.
9. **C11 score.**
   - The worked examples above match to the point.
   - For every difficulty pair in the guarantees, max loss < min victory.
   - Speed: a 2028 win scores 5,000 × m more than a 2038 win with the same base.
10. **C12.**
    - `peakLead` is monotone.
    - `retire` is rejected while any path is open and in era < 6.
    - When accepted, the outcome is `retired`, scored with sentiment and macro capped at 1, and the nearMiss term counts.
    - The replay codec round-trips `retire` and `setStaffPolicy`.
11. **C13 / C14 / C15.**
    - Each equity writer appends one row, and rows chain from the start to `founderEquity`.
    - Splits are monotone, and a run at `at = ∞` is identical.
    - The mood chip shows ×1.9 at the dot-com peak.
12. **Migration and determinism.**
    - An M27 save loads with every default above.
    - The same seed and actions give the same result twice.
    - The golden fingerprints change only by the items marked "yes" in §0.

## 7. Not in scope
- Product auto-update policy (L11).
- Team-picker filters.
- Distressed acquisitions in the crash (M15).
- Funding-ladder hiding (M5).
- Candidate supply by size (M2).
- Board teeth above 50% (held, C12).
- Rival alliances.

## 8. M29 rules fixes (SIM_RULES_REV 13)
Sources: `reports/playtest-m29.md` ranks 1–5 (D1, L1, L4, L5, D5, E14, E1, E6). Tests: `src/sim/m29FixesA.test.ts`.

**D1. Compute handoff (amends A1 "Handoff").** M28's review rented `ceil(max(demand, bundled))` so a product whose
fill was < 1 for other reasons would not be throttled, and the shortfall would not cut data RP. At fill 0.21 that
rented 4.8× what was served and doubled the bill ($232M → $467M/wk). Now:
```
rented = ceil(min(max(demand, bundled), max(bundled × B.computeBundledMult, demand × B.computeHandoffMinFrac)))
```
- The bundle's weekly money buys the same units at rent, so the bill never rises at the handoff, except by the floor
  (`computeHandoffMinFrac` 0.1 × demand × rent, only when less than 0.1 / 1.5 of demand was served).
- Fill ≥ 1 / 1.5: rented = demand, so the bill falls by up to a third as before.
- Every served user keeps compute: the cap `rented / demand` is ≥ 1.5 × the old fill. The never-zero-sales intent is
  kept by the floor: a company that served nothing on the handoff week still rents 10% of demand.
- What remains: a shortfall against desired demand still throttles data RP and moonshots (the M27 rule). After the
  handoff, a starved company chooses between renting to demand and a smaller data rate. That choice is now explicit.
- Selector `computeHandoffQuote(state, B)`: `{ rented, weeklyCost, bundledCost, demand }` while compute is bundled.

**L1. Retire reach (amends C12 "Reach").** Dominance and Legacy are open only if the metric can still get there:
```
g = V.retire.shareGainPerYear / W                    (0.5 a year: generous)
Dominance, not holding: tick + ceil(gap_k / g) + holdEff ≤ end
  gap_k = the dominance.segments-th smallest max(0, dominance.share − my share) over qualifying segments
          (size ≥ minSegmentFrac × world spend; too few qualifying count as share 0)
Legacy, not holding:    tick + ceil(max(0, bar − now) / g) + holdEff ≤ end
  now, bar = platform share and legacy share bar; Closed Legacy: deviceShareEma and deviceShare
While holding: unchanged (tick + holdEff − weeks held ≤ end)
```
- The third-party, hosted and ecosystem terms are left out, which keeps the test generous.
- The largest 52-week gain in any qualifying segment over 24 Hard strategy-bot runs was 0.2–0.45, plus one 0.87 when a
  segment newly qualified. In 70 era-6 bot runs no Dominance or Legacy win was preceded by its path reading closed.
- At 0 of 5 segments Dominance closes 52 + holdEff weeks before the end (it was holdEff). The `why` text now names
  the count, the climb and the hold.

**L4. Event cost order (amends B7).** Decision: **one flat-cost scale per event**, capped so the floor never reorders
the choices.
```
per choice i (certain cash only; chance branches excluded): F_i = Σ harmful flat |value| × eraScale, O_i = Σ other harmful cash
sFloor = max(1, size / (flatFloor.ref × eraScale))
s      = min(sFloor, min over pairs with F_i + O_i < F_j + O_j and F_i − r·F_j > 0 of (r·O_j − O_i) / (F_i − r·F_j)), ≥ 1
         r = max(flatFloor.dearerFrac, (F_i + O_i) / (F_j + O_j))
harmful flat cost = value × eraScale × s
```
- In words: a choice that cost less than another before the floor costs at most `dearerFrac` (0.5) of it after, or its
  old fraction if that was larger. Events with only flat costs keep the full floor.
- Worked (era 6, $50B/wk revenue, $0.4B/wk people burn): Campus Recruiting "one recruiter" goes from $20B to $0.6B
  (half the booth's 3 weeks of burn). The patent suit's Fight fees cost at most half the Settle demand. Lobbying against
  the Safety Act costs at most half the full program.
- Without an event (`cashBaseAmount(..., scope = null)`), a harmful flat amount gets the uncapped floor. The sim,
  `choiceCashHint`, the text tokens and the bot scorer pass the event: `cashEffectAmount` finds it from the effect.
- Why not floor "weeks of burn" by revenue: that would also raise people and legal costs (D5 wants them lower).
  Why not floor against burn only: an event with flat costs only would cost a $50B/wk company almost nothing again.

**L5. Product-scoped events.** When the event has a subject product (`params.productId`), `weeklyRevenue` reads that
product's revenue (sales + platform fees), and the B7 floor's size is that revenue too. Otherwise the company's.

**D5. Event burn base.** `eventBurn = burn.salaries + burn.rent + burn.other`. Compute and the contract retainer are
pass-through costs of serving sales, so a people choice no longer costs weeks of the compute bill (the $47M offsite
becomes about 3 weeks of payroll). The B7 floor's size uses it too: `max(revenue, eventBurn)`. The Invoice event's
"weeks of burn" also loses compute; that is accepted (one base for all events, no content change).

**E14. Funding floor.** It was a real bug: "An Angel Investor Calls" paid 10 weeks of an $820/wk garage ($8k) for 10%.
A beneficial `weeklyBurn` amount (only funding offers use one) now reads burn as at least
`events.fundingBurnFloor × eraScale` (2,000 1978 $ a week, about a five-person garage). Costs never use the floor. The
deeper mispricing of equity-for-cash choices against valuation (D8) is still held for the owner.

**E1. Research slots.** A slot goes, in queue order, to an item that is startable and can progress this week: RP banked
in its discipline (after this week's banking), or progress already ≥ its cost. A 0-RP item with an empty bank waits
without holding a slot. The ETA replay (`researchQueueWhy`) uses the same rule.

**E6. Researcher default (amends A3).** `work_d` sums only queued items that are `isStartable` now (era, prerequisites,
doctrine, cooldown). Locked work falls through to the product-kind default.

**Acquisition revenue (found by part B).** `acquireRivalDeal` booked the rival's whole `revenueEma` (and `revQ`) even
when the product cap shut some of its products down. It now books `keptRevenueFrac` of it: 1 when every live product
fits, else the kept products' share of the live products' revenue + fees (`mna.keptRevenueFrac`), the same fraction
the acquisition confirm (`acquirePreview`) values.

**Knobs.** `economy.computeHandoffMinFrac: 0.1`, `victory.retire.shareGainPerYear: 0.5`, `events.flatFloor.dearerFrac:
0.5`, `events.fundingBurnFloor: 2000`.

## Owner summary
- Hosted services no longer lose all their sales before compute can be bought. Before era 4 there is no compute. From era 4 until you research cloud or colocation, compute is bought for you at 1.5× rent. After that you rent or build it as today. This was likely a hidden drag on the platform and SaaS bots, so expect a re-tune.
- Products whose target segment moved on now report share, stage and hits from the segment where they actually sell. New researchers go to the discipline with the most queued work. Coordination now seats the best people first, so losing someone can never raise a team's output.
- Opt-in standing policies: keep pay at a market floor (raises only), and auto-rehire quits into the same job within the office and runway limits. They are off by default, and the bots don't use them.
- Events: `users` effects on unit-sale products become cash worth 26 weeks of that product's gross profit. Flat costs in eras 5–6 cost at least weeks of revenue. Event texts show the real, difficulty-scaled amounts. Garage events need a small private company. Nothing new opens in the last 8 weeks.
- Score: a victory is worth 15,000 plus 500 a year early. Losses count their company terms at half, capped at 9,000. Any win beats any loss on the same difficulty, a Normal win beats a Hard timeout, and a 2028 win beats a 2038 win by 5,000 points.
- "Retire now" appears in era 6 once no victory path can finish. It ends the run as a scored loss at calm-market value, with a near-miss bonus for the best hold you reached. Board pressure above 50% equity is held for now.
- The cap table records every equity change in the save. Share prices split 10-for-1 at $1,000 (display only), and a market-mood chip shows boom and bust valuations.
- Balance follow-up after the merge: re-measure Hard SaaS early bankruptcy (aiming below 15%), and make the era 3 and 4 dates land near 1995 and 2005 instead of the window minimum. All of A–C ship as SIM_RULES_REV 12, which starts a new leaderboard season.
