# Spec: Mid- and late-game design pass (M27)

Binding: `docs/GAME_DESIGN.md`. Amends `victory.md` (milestones, banked progress, effective bars), `finance.md` (§3 7d company value, 7f expectations, §4 M&A: stakes, startup price, acquisition pro forma), `market.md` §5.6b (fulfilment contracts) and `rivals.md` §3 (`aggr`). Source findings: `reports/playtest-m26.md` design questions 1–4; `playtest-m26-mid.md` M2, M5, M7, M13; `playtest-m26-late.md` L3, L6, L8, L14, L18. Numbers are in `BALANCE` (`src/data/balance.ts`). **No rule below draws from the RNG**, so any change to a results fingerprint comes from the rules alone. Names used below: `E = world.era`; `W = 52`; `V = BALANCE.victory`; `F = BALANCE.finance`; `K = BALANCE.market`; `R = BALANCE.rivals`; `worldSpend = Σ_s market.segments[s].size` ($ a year).

## 0. Summary
| # | Problem | Package |
|---|---|---|
| 1 | No mid-game goal, a late-game lull | **Era milestones** (eras 2–4, one per victory path) that the player *claims* to bank progress toward that path, at the price of every rival's grudge. **Strategic stakes** in rivals (a cash sink with a strategic payoff, and a route to control). **Startup prices** scaled to the buyer. **Front-runner pressure**: in eras 5–6, rival aggression rises as your best hold nears completion. |
| 2 | Market cap rewards hoarding | `marketCap = operating × sentiment + cash value + stakes − debt`. Cash counts 1×. A public company's idle cash above one year of revenue counts 0.75×. Acquisitions are booked pro forma. The threshold is re-derived. |
| 3 | The capacity cap strangles hits | **Fulfilment contracts** per channel: capacity bought weekly for a retainer plus a fee on what it sells, up to 3× your in-house capacity. Seats still limit in-house capacity, and in-house capacity limits contracts. |
| 4 | IPO expectations can't be met | The street's growth = the market's pace + half your trailing 4-quarter out-performance, capped at +8% a quarter. There is a 2-quarter IPO honeymoon at 95% of trend. Beats move sentiment half as much as misses, so hype becomes a real bet. |

## 1. A mid-game goal and an end to the late-game lull (M5, L6, L18)
**Diagnosis.**
- From 1984 to 2003 every victory bar reads 0% or "Opens in era 5/6" (M5). `minEra` is 5 for Dominance and Legacy and 6 for Market Cap.
- S2 (Hard) ran flat at $6.6–7.2M/wk from 1993 to 1998, while cash grew to $2.4B, then to $4.1B by 2003.
- Corporate Development came only in 1997. Every buyable rival then cost $26–38B, which is 5–8x the player's $4.7B value.
- Late game, cash piles up with no use: S1 held $117B in era 4, S4 $8.9T, and S5 spent $10.1T on one rival. Startups cost $2.1M for 22.5 RP/wk, or $27M for 480 RP/wk against $8.9T of cash (L18): always a yes.
- L6, S4 (Normal): from 2038 the result could not change for 345 weeks.
- L6, S5 (Hard): Legacy and Dominance holds could no longer finish, yet their bars read 80% and 78%.
- Once a hold starts, nothing contests it. The rivals' reactions do not care how close you are to winning.

**Goal.** Eras 2–4 get visible goals tied to the paths that open later. Idle cash gets uses that have a price. A player on the brink of victory draws fire.

**Options considered.**
| Option | Verdict | Why |
|---|---|---|
| Intermediate milestones with rewards | **Chosen**, merged with the next row | Goals built from the victory metrics at era scale. Each one reads as "you are on track for path X". |
| Era-gated victory progress that can be banked | **Chosen** as the milestone reward | The reward feeds the late game, and the paths stay closed until era 5/6. A bounded bank keeps the median win tick safe. |
| Rival counter-pressure that scales with your lead | **Chosen** (front-runner pressure) | It reuses `aggr`, which already drives price wars, copies, poaching, suits and best-segment entry. It needs one multiplier and no new rival behaviour. |
| M&A price curves | **Partly** | Startups are priced against the buyer's size (L18). Rival prices stay as they are (a $30B incumbent *should* be out of reach), and stakes make them reachable in slices. |
| Strategic investments (fabs, data centres) | Rejected | They need a new subsystem per facility. Compute is already the data-centre lever, and capacity is covered by §3 contracts. |
| Late catch-up / rival alliance | Partly | Stakes that grow into control are the catch-up lever. An alliance would rewrite rival host choice, which M16–M20 tuned for Legacy, so it is rejected. |

### 1.1 Era milestones (victory step 10, after the trackers)
In eras `V.milestones.fromEra..toEra` (2–4), each path has one target for the current era:
| Path | Metric (reuses existing trackers) | Targets, eras 2 / 3 / 4 |
|---|---|---|
| marketCap | public ∧ `finance.valuation / worldSpend` | 0.15 / 0.25 / 0.40 |
| dominance | number of segments with `segmentShares[s].player ≥ V.dominance.share` and `size_s ≥ V.dominance.minSegmentFrac × worldSpend` | 1 / 2 / 3 |
| legacy | `legacyMid = min(legacyShare.player / bars.share, thirdPartyEma / bars.minThirdParty)`. A term whose bar is 0 counts as 1. Closed Legacy uses `deviceShareEma / bars.deviceShare` instead. Bars come from `legacyBars()`. | 0.50 / 0.65 / 0.80 |
| moonshot | `(Σ_d company.rpRate[d] + Σ integration rpRate) / (R.refRp[E] × (R.refStartFrac + (1 − R.refStartFrac) × world.eraProgress))`, i.e. RP against the reference strong rival | 1.00 / 1.25 / 1.50 |

The weekly logic is:
1. `msWeeks[p] = metric_p ≥ target_p[E] ? msWeeks[p] + 1 : 0`.
2. At `msWeeks[p] ≥ V.milestones.holdWeeks` (13), set `status[p][E] = 'met'` (once) and log `good`. The UI auto-pauses.
3. On an era change, every `msWeeks` resets to 0. Unclaimed `met` milestones stay claimable until era `toEra + 1` (5) begins.

**Claim** (player action, §1.5) sets `status = 'claimed'`, adds `bank[p] += V.milestones.bankPerClaim[p]`, and adds `grudge += V.milestones.claimGrudge` to every active rival (capped at `R.grudgeMax`).

**Bank effects** (read through one helper, `victoryBars(state, balance)`, which extends `legacyBars()`):
- `holdEff(dominance) = ceil(V.dominance.holdWeeks × (1 − bank.dominance))`
- `holdEff(legacy) = ceil(round(V.legacy.holdWeeks × D.legacyBarMult) × (1 − bank.legacy))`. This covers all three Legacy variants (`legacyBarMult` per DIFFICULTY row, M28 chunk D round 3; 1 when absent).
- `thresholdEff = V.marketCap.threshold × D.marketCapBarMult × (1 − bank.marketCap)` (`marketCapBarMult` per DIFFICULTY row, M28 chunk D round 2; 1 when absent)
- Research multiplies a victory moonshot's cost by `(1 − bank.moonshot)`, next to `V.moonshot.costMult`.

Conditions, progress, blockers and the harness all read `victoryBars`. A full bank (all three eras of a path claimed) gives at most: Dominance −21% hold (104 → 83 weeks), Legacy −21% (156 → 124), Market Cap −9% threshold, Moonshot −12% cost.

**The decision.**
- Claiming early gives rivals ~70 weeks (grudge decays 1%/wk) to calm down before era 5, but makes them hostile while you are small.
- Claiming late is safe mid-game, but the grudge is still hot when the holds start.
- Not claiming keeps a low profile.

`grudge` raises `aggr = 1 + grudge/50` and also raises acquisition and stake premiums (`premiumGrudge`). Claims therefore cost real money as well as reactions.

### 1.2 Strategic stakes (finance §4; a slice of `acquireRival`)
State: `finance.stakes: { rivalId: string; frac: number; cost: number; tick: number }[]`.
- **`buyStake(rivalId, frac)`**
  - Validation:
    - feature `acquisitions`;
    - the rival is active and `R.arch[a].stakeable`;
    - `frac` is a positive multiple of `F.mna.stakes.step`;
    - `held + frac ≤ F.mna.stakes.max` (0.45, a whole number of steps);
    - cash ≥ price;
    - the antitrust block is the acquisition's (no segment with player + rival share ≥ `antitrustBlockShare`).
  - Price: `price = frac × rival.valuation × (1 + stakes.premium + premiumGrudge × grudge / grudgeMax)`. This is a secondary purchase: the rival's cash does not change, so stakes cannot pump the rival's value.
  - Effects: `cash −= price`, and the stake's `frac` and `cost` grow.
- **`sellStake(rivalId)`**: `cash += frac × rival.valuation × (1 − stakes.sellDiscount)`; the stake is removed.
- **Board seat**: while `frac ≥ stakes.seatAt`, the rivals step clamps that rival's `grudge ≤ stakes.seatGrudgeCap` every tick. A seat blunts claim and poach grudge. It does **not** blunt front-runner pressure (§1.4).
- **Fates**:
  - The rival dies: the stake is worth 0 and a log line names the loss.
  - Another rival absorbs it: `cash += frac × absorbPrice`.
  - The player buys it: the price is `(1 − frac) × the rule price`, and the stake is removed.
- **Valuation**: `stakeValue = Σ frac × rival.valuation` counts outside sentiment. A stake moves with the rival, so buying one costs market-cap progress only by its premium.
  - *Amended (chunk 3 review):* stakes join cash in one idle pool for the excess-cash rule (§2): `liquid = cash + stakeValue`; when public, `min(liquid, X)` counts 1× and the rest `excessCashWeight` (private: all 1×), so parking excess cash in stakes is not free market-cap progress.
- **Stakeable archetypes** (new per-archetype flag): Incumbent, Hardware Titan, Blitzscaler and Fast Follower can take a minority investor. Open Collective cannot. Full acquisition keeps its `acquirable` rule.

### 1.3 Startup price scaled to the buyer (L18)
In `refreshStartupDeals`:
`price = max(rulePrice, F.mna.startups.valueFrac × finance.valuation × rpRate / max(1, playerRp + rpRate))`
- `rulePrice` is today's formula.
- `playerRp` = Σ `company.rpRate` + Σ integration RP.

In words: a startup that adds x% to your research costs at least `valueFrac` × x% of your company. Early on the rule price still binds. S4 (480 RP against a ~20k RP/wk lab, a $20T company) pays ~$230B, not $27M.

### 1.4 Front-runner pressure (rivals step, `aggr`)
`victory.pressure` is written in step 10 and read by the rivals in step 6 of the next tick:
```
lead     = max( weeks_dominance / holdEff(dominance), weeks_legacy / holdEff(legacy), weeks_marketCap / V.marketCap.holdWeeks,
                victory moonshot in an active slot ? progress / cost : 0 )
pressure = E ≥ R.frontRunner.minEra ? R.frontRunner.max × clamp((lead − R.frontRunner.from) / (1 − R.frontRunner.from), 0, 1) : 0
aggr(r)  = ctx.diff.rivalAggressionMult × (1 + r.grudge / R.grudgeRef) × (1 + pressure)
```
With `max` 0.75, rivals are up to 1.75× as likely to:
- start price wars;
- copy your hits;
- poach your stars;
- sue;
- enter your best segment.

This happens only once a hold is under way: a Legacy hold past 25%, or an AGI run past 25% of its cost. Because pressure scales with `rivalAggressionMult`, Story feels it least and Brutal most. Pressure is 0 for a player with no hold running, so it never piles onto a trailing player.

### 1.5 Player actions
| Action | Inputs | Validation | Effects |
|---|---|---|---|
| `claimMilestone` | path, era | `status[path][era] = 'met'`; `world.era ≤ V.milestones.toEra` | bank, grudge to all active rivals, log (§1.1) |
| `buyStake` / `sellStake` | rivalId (, frac) | §1.2 | §1.2 |

### 1.6 Knobs
```ts
victory.milestones: { fromEra: 2, toEra: 4, holdWeeks: 13, claimGrudge: 10,
  bankPerClaim: { marketCap: 0.03, dominance: 0.07, legacy: 0.07, moonshot: 0.04 },
  targets: { marketCap: [0.15, 0.25, 0.4], dominance: [1, 2, 3], legacy: [0.5, 0.65, 0.8], moonshot: [1.0, 1.25, 1.5] } }  // eras 2..4
finance.mna.stakes: { step: 0.05, max: 0.45, premium: 0.1, sellDiscount: 0.1, seatAt: 0.15, seatGrudgeCap: 20 }
finance.mna.startups.valueFrac: 0.5
rivals.arch[a].stakeable: incumbent / hardwareTitan / blitzscaler / fastFollower true, openCollective false
rivals.frontRunner: { minEra: 5, from: 0.25, max: 0.75 }
```
**Calibrating the targets (chunk 3, pass 0).** Track milestones in shadow, with no bank and no claims. Over 200 Hard runs, set each target at the **median** of its matching bot's metric at the end of that era:
- marketCap ↔ SaaS;
- dominance ↔ hardware;
- legacy ↔ platform;
- moonshot ↔ AI.

Then about half of each bot's runs earn each era's milestone.

*Chunk 3 result:* the targets use each bot's median **best 13-week held** value (the milestone's own test), not the end-of-era value: marketCap — / 2.4 / 6.5 (no bot is public in era 2, so a `null` target: no era-2 Market Cap milestone), dominance 1 / 1 / 2 (the hardware bot rarely leads a big segment before era 5), legacy 0.40 / 0.85 / 0.27, moonshot 4.8 / 5.7 / 6.9 (every bot out-researches the reference rival about 5×). Pass 0 and the gates: `reports/balance-log.md` "M27 chunk 3".

### 1.7 Edge cases
- **Difficulty**: targets, banks and grudge are the same on every difficulty, like the victory thresholds. Pressure scales through `rivalAggressionMult`, and through Brutal's ease-in, which `aggr` already reads.
- **Scenario starts** (eras 1–6):
  - Milestones of eras before the start era are `skipped`, so they can't be claimed and the reachable bank is smaller.
  - An era-5 or era-6 start has no milestones.
  - The era-5 public start can still use stakes and contracts.
  - The scenario `lpMult` already prices the difference.
- **Save migration**: `victory.milestones` defaults to empty status, `msWeeks = 0` and `bank = 0`, so loaded saves get no retroactive milestones. Also `victory.pressure = 0`, `finance.stakes = []`, and startup deals keep their stored price until they expire.

### 1.8 UI
- **Dashboard "Next goals" card** (eras 2–4): one row per path with the target, the current value, "held N of 13 weeks", and the status.
- **Claim confirm**: "Dominance hold 104 → 97 weeks; every rival's grudge +10 (aggression ×1.2, fading over ~70 weeks)".
- **Victory panel**: the effective bars ("hold 124 weeks, 32 banked"). In era 5+, a pressure chip: "Rivals ×1.4 aggressive: you are 55% through the Legacy hold".
- **Rivals screen**: a stake column, buy and sell with the price, a premium breakdown, and a seat badge.
- **Startup rows**: name the binding price term.
- **Tech-tree moonshot cost**: includes the moonshot bank (with L2's victory penalty).

## 2. Market cap no longer rewards hoarding (L3)
**Diagnosis.** `valuation.ts:48` gives `fundamental = max(floor, revenue × multiple) + netCash`, and `systems/finance.ts:318` gives `marketCap = fundamental × sentiment`. So cash is multiplied by sentiment:
- S1's tooltip rows add to $103B against $156.2B, so sentiment is ×1.52.
- S5's rows add to $33.3T against $61.9T, so sentiment is ×1.86.

In late runs cash dominates the fundamental (S4: $8.9T cash against ~$3.2T of operating value). Every dollar spent therefore costs 1.5–1.9 dollars of progress:
- S5's $10.1T purchase lifted revenue 25% and cut market cap from $59.8T to $54.3T.
- S1's stock deal moved the price −18%, then +31% within 3 weeks.

`finance.md` §3 7d says "cash counts 1:1", but the code does not do that.

**Goal.** Sentiment prices the business, not the bank balance. Idle cash counts at most 1×, and productive spending costs only what it really costs.

**Rule (7d, player).**
```
operating  = max(floor, annualRevenue × multiple)                            (unchanged parts)
X          = F.excessCashYears × annualRevenue                                (the "working cash" level)
cashValue  = cash < 0 ? cash : public ? min(cash, X) + F.excessCashWeight × max(0, cash − X) : cash
stakeValue = Σ stake.frac × rival.valuation
private:  valuation = max(minValue, operating + cash + stakeValue − debt)   (= fundamental; private marks count cash 1×)
public:   valuation = marketCap = max(minValue, operating × sentiment + cashValue + stakeValue − debt)
```
- The sentiment walk, buybacks and share price are unchanged. `sharePrice = marketCap / shares`. A buyback now lifts the share price when it retires excess cash, which is accretive, as in real markets.
- Rivals are unchanged: no sentiment, cash 1×. Rival values and M&A prices therefore do not move.
- One exported helper, `marketCapOf(parts, sentiment, public)`, serves finance 7d, `ipo` (`marketCap = operating × pop + cashValue(cash + cashIn) + stakeValue − debt`), the selectors and the bots.
- `ValuationParts` gains `operating`, `cashValue`, `excessCash`, `stakeValue` and `sentiment`.

**Acquisitions pro forma.** `acquireRival` adds the target's revenue history to the player's:
- `revenueEma += r.revenueEma`;
- `revQ[i] += r.revQ[j]`, aligned from the newest (a missing `j` uses `r.revenueEma`).

Bought revenue therefore counts at once and never shows up as growth. A fair deal then changes the player's value by about `r.operating × (playerMultiple/rivalMultiple) × sentiment + r.cash − price`, i.e. roughly minus the premium. Stock deals keep the dilution rule.

**Threshold.** `V.marketCap.threshold` changes from 7.2e13 to **5.0e13** as a starting value. The estimate assumes SaaS at its win holds ~50% of its value in cash, sentiment is ~1.2 after §4, and the new/old ratio is about 0.65–0.75. **Re-derive in chunk 1, pass 0**:
1. The harness gains `marketCapHeld13`: per run, the highest value the new market cap held for 13 consecutive public weeks in era ≥ `minEra`. It is measured to the end of the run, with the old Market Cap win disabled in that pass.
2. Set the threshold so the share of SaaS runs with `marketCapHeld13 ≥ threshold` equals the M25 gate's SaaS Market Cap share (43.5%).

*Chunk 1 result:* **3.84e13** (87 of 200 Hard SaaS runs, seed 1, held it; new/old ratio 0.53, below the 0.65–0.75 estimate). Derivation and gates: `reports/balance-log.md` "M27 chunk 1".
*Chunk 2 result:* **4.65e13**, re-derived after contracts from a pass 0 at maxMult 0.5 (held by 72.0% of 400 Normal and 17.5% of 400 Brutal SaaS runs, the centre of the Normal cap and the Brutal floor). See `reports/balance-log.md` "M27 chunk 2".

**Knobs.** `finance.excessCashYears: 1`, `finance.excessCashWeight: 0.75` (1 = no excess rule), `victory.marketCap.threshold: 5.0e13` (re-derived).

**Edge cases.**
- Identical on every difficulty: `fundingValuationMult` still touches term sheets only.
- A negative cash balance counts 1×.
- `minValue` floors apply.
- Scenario public start: `createGame` uses `marketCapOf` with sentiment 1.
- Save migration: no new state; the next tick re-marks the value. Old saves may see a one-week market-cap jump, so the rules hash changes.

**UI.** The Market cap tooltip must add up:
- operating value = revenue × multiple;
- × sentiment (reverts ~2%/wk);
- \+ cash up to one year of revenue;
- \+ excess cash × 0.75;
- \+ stakes;
- − debt.

The excess row says "idle cash above one year of revenue counts 75%: invest it, buy back, or contract capacity". The acquisition and stake confirms show "market cap now → after (pro forma)". The Victory panel states the bar as "operating × sentiment needed at today's cash".

## 3. The capacity cap stops strangling hits (M2, M13, L8)
**Diagnosis.**
- M2 (S1): a PC hit had $1.27M/wk of demand but earned $262k/wk, with ops at 483%. The pool gives about one ops candidate in 6 weeks, and poaching runs on a 13-week cooldown per rival. After 4 years, 117 of 174 staff were ops. S2 was at 309% sales.
- L8: S1 ran ops at 419–490% (77% unfilled), S2 support at 1,362% (85%), S5 support at 183% (38%). All of these sat at the 400-seat Campus cap.
- M13: the alert says "move staff from research or engineering", which is impossible because only the role adds capacity.

Capacity is `(founderCap + functions[ch]) × capPerOut[E] × channelMult × Mcap`, so the only levers are headcount and a few ×1.25–1.35 techs.

**Goal.** The player can buy capacity at a visible margin cost, and the office cap limits how much of it they can manage, not whether they can serve a hit at all.

**Rule (market step 6b, player only).** State: `company.contracts: Record<Channel, { target: number; cap: number }>` ($ of weekly revenue capacity) and `company.contractRetainerLastWeek`. With `C = K.contracts`:
```
inHouse_ch = (founderCap + functions[ch]) × capPerOut[E] × channelMult[ch] × Mcap_ch            (today's cap)
limit_ch   = E ≥ C.minEra ? C.maxMult × inHouse_ch : 0
cap_c      = min(limit_ch, cap_c + C.ramp × (target_ch − cap_c))      ramp both ways (~4.3-week half-life); clamped at once if staff leave
cap_ch     = inHouse_ch + cap_c;   fill_ch = min(1, cap_ch / max(1, load_ch))        (fill as today)
contractFrac_ch = max(0, fill_ch × load_ch − inHouse_ch) / max(1, fill_ch × load_ch)      (in-house capacity is used first)
product cogs += realized sales × contractFrac_ch × C.fee[ch]         (variable cost, beside fulfillCost)
contractRetainerLastWeek = Σ_ch cap_c × C.retainer                   (fixed cost, booked by finance 7a as opex)
```
Each $1 of in-house capacity can manage $3 of contractors. Seats cap in-house capacity (400 at Campus), so the office still bounds the company. Total capacity can now reach 4× in-house instead of 1×.

Rivals are unchanged: their aggregate capacity already grows toward demand.

The capacity techs (`opsCapacity`, `salesEff`, `supportCapacity`) scale `inHouse`, and through it the contract limit.

**Action.** `setContract(channel, target)`. Validation: `E ≥ C.minEra`, `target ≥ 0` and finite. It sets the target with no one-off fee; the ramp and the retainer are the commitment. Cost preview:
- retainer `target × retainer`/wk;
- fee `C.fee[ch]` of what the contract sells, ≈ `min(target, unmet load) × fee` at today's demand.

**Economics.** In-house capacity costs ~0.1–0.5% of the revenue it carries (one era-5 ops seat ≈ $8M/wk of capacity for ~$11k/wk). A contract costs 2%/wk of capacity plus 10–15% of the sales it carries. Staff win wherever seats exist; contracts win at the cap or during a hit's first months.

At hardware margins (30–50%) the M2 hit becomes ≈ +$0.75M/wk of sales and ≈ +$0.2M/wk of profit. At software margins it is a clear yes.

**Knobs.** `market.contracts: { minEra: 2, maxMult: 3, ramp: 0.15, retainer: 0.02, fee: { ops: 0.12, sales: 0.15, support: 0.10 } }`.

*Chunk 2 result:* `maxMult` **0.5** (3 → 0.5; at 3, 2 and 1 the AI and SaaS bots left the Hard band), so the limit reads "up to 0.5× your in-house capacity" and total capacity reaches 1.5× in-house. The fee is unchanged: doubling it moved no bot by more than 1 pp, since margins sit well above it. Per-path knobs moved with it: `victory.dominance.share` 0.45 → 0.5, `legacy.minThirdParty` 0.72 → 0.75, `legacy.minEcosystem` 1.45e11 → 1.6e11 (and the Market Cap threshold in §2). Rounds and gates: `reports/balance-log.md` "M27 chunk 2".

**Edge cases.**
- Era 1: none (the garage scarcity of market.md §5.11 is kept).
- Same numbers on every difficulty. Salary multipliers don't touch contracts, so on Normal (salary 1.2) contracts are relatively cheaper than staff, which is intended.
- Scenario starts: available from their first week (era ≥ 2).
- Compute shortfall still caps hosted fill separately.
- Save migration: contracts default to zero; burn and cashFlow gain a `contracts` field and category.

**UI.**
- The Market capacity strip shows in-house / contracted / load and the $/wk unfilled for each channel.
- A Contracts control (Finance or Market) has a target, the limit ("manage up to 3× your in-house capacity"), and the cost preview.
- Capacity alerts:
  - quantify the loss ("ops at 483%: ~$1.0M/wk unfilled");
  - offer "Contract $X/wk (≈ $Y/wk cost)";
  - at the office cap, offer "Move to Campus or let someone go".
  - The impossible reassignment advice (`alerts.ts` `CAP_FIX`) is removed.
- The cashFlow panel gets a Contracts row (retainer + fees).

## 4. IPO expectations a new public company can meet (M7)
**Diagnosis.** `finance.ts:withDefaultGuidance` sets next quarter = this quarter × (1 + QoQ growth), clamped to `guidanceGrowthMax = +0.30` a quarter. That growth is taken from the pre-IPO spurt. In S1 (IPO 1987-08):
- the first quarter missed by 34%, and misses followed almost every quarter;
- board pressure reached 30;
- by 1993 the market cap ($324M) was below net cash ($345M) for a profitable company.

The surprise is symmetric (`surpriseK 2`), so the street is always over-optimistic and every miss costs `e^(2s)`.

**Goal.** The street's bar follows the market's pace and your trailing record, not your best quarter. Guidance then becomes a bet you choose to make.

**Rule (7f quarter close and `ipo`).** `G = F.guidance`; `revQ′` = `revQ` with this close's `revenueEma` appended (last 5); `rev` = this quarter's booked revenue (at the IPO: the last closed quarter, else `revenueEma × 13`).
```
g4     = |revQ′| ≥ 2 ? (revQ′[last] / max(1, revQ′[0]))^(1/(|revQ′| − 1)) − 1 : 0     (trailing ≤ 4-quarter growth, per quarter, from the EMA)
gExp   = clamp(G.anchor[E] + G.trust × (g4 − G.anchor[E]), G.min, G.max)             (market pace + half your out-performance)
trendRevenue = rev × (1 + gExp);   trendMargin = playerNetMargin (trailing 4 quarters, so one-off charges don't set the bar)
honeymoon = closes since ipoTick < G.ipoGraceQuarters
expectedRevenue = trendRevenue × (honeymoon ? G.ipoGuide : 1);   expectedNetIncome = expectedRevenue × trendMargin
surprise:  sentiment ×= exp((s ≥ 0 ? F.surpriseKBeat : F.surpriseK) × clamp(s, −surpriseClamp, surpriseClamp))
```
- The `guidance` effect (earnings-call choices) still sets expectations = trend × `revenueMult` at margin + `marginDelta`.
- When `expectedRevenue ≤ 0` (a scenario that starts public, or a first quarter with no revenue), the surprise is skipped and only the expectations are set.

**Why guidance becomes a choice.** With beats at half weight (K 1) and misses at full weight (K 2):

| Choice | Effect | Net per quarter |
|---|---|---|
| Conservative | Bar −5%, then a ≈ +5% beat | ≈ ×1.02, a safe, slow climb. With 2%/wk reversion, sentiment settles near ×1.1. |
| Hype | ×1.06 up front, bar +10% | If revenue lands on trend, ≈ ×0.85. It breaks even only when you will beat trend by ≥ 10% (a launch, or an acquisition booked pro forma). |
| Talk long-term | — | Lets you guide a lower margin while investing. |

Hype is now a bet on what you know about next quarter, and the preview can state the break-even.

**Knobs.** `finance.guidance: { anchor: [0.05, 0.06, 0.06, 0.05, 0.04, 0.01], trust: 0.5, min: -0.1, max: 0.08, ipoGraceQuarters: 2, ipoGuide: 0.95 }`. The anchors are the per-quarter world growth by era (market.md §2). The new `finance.surpriseKBeat: 1.0` is added; `surpriseK 2.0` stays for misses. `guidanceGrowthMin/Max` are removed.

**Edge cases.**
- Same on every difficulty: board pressure from misses keeps `boardPressureMult`.
- Era-5 public scenario: the first close only sets expectations.
- Save migration: no new state. `ipoTick` gives the honeymoon. Old saves keep their current expectations until the next close.

**UI.**
- The IPO confirm shows "first-quarter expectation $X revenue, $Y net income (95% of trend for 2 quarters)".
- Finance → Valuation shows "street expects +g% a quarter = market a% + ½ × (your trailing b% − a%), capped 8%".
- Each earnings-call choice shows the bar and the break-even growth.

## 5. Expected effect on bots and gates
The bots need these additions:
- `claimMilestone` for the bot's primary path and its first fallback, claimed on sight;
  - *Amended (chunk 3 gate):* strategy bots claim met milestones only on the routes they win on in the gates (`claimPaths`: hardware Legacy and Dominance, platform Legacy, SaaS Market Cap, AI Moonshot and Dominance), from era 3 (era-2 ones stay claimable to era 5); probes never claim. Claiming every path (the review's version) cost the platform bot ~5 pp on Normal through claim grudge;
- contracts in the capacity module: when a channel is over band and no hire is possible (no room, or the fulfilment cap), set the target to `min(limit, 1.1 × unmet load)` if the channel margin exceeds `fee + retainer`;
- stakes only from cash above `excessCashYears` of revenue, in the rival that shares the most pools, up to the seat;
  - *Amended (chunk 3 gate):* only in a hostile rival (grudge ≥ 2 × `seatGrudgeCap`). Stakes count with cash in the excess pool, so a stake buys only the seat; buying every quarter regardless cost the platform bot ~4 pp on Normal;
- the earnings call and startup rules as today. The startup rule (`price ≤ 26 × burn`) now rarely passes late, which is intended.

The **platform bot** must not contract support while its own apps on its own platforms carry > 20% of hosted revenue: more own-app revenue lowers `thirdPartyEma`, which is its binding Legacy term (victory.md §12).

| Bot (M25 Hard gate) | §1 milestones, stakes, pressure | §2 valuation | §3 contracts | §4 IPO |
|---|---|---|---|---|
| Hardware 50.5% (Legacy median ~2,490) | Legacy (device share for Closed) and Dominance banks: hold −15–21%, wins ~30 weeks earlier, +3–6 pp; pressure on device share and ecosystem −3–5 pp | ≈ 0 | Ops hits fill; device share and Dominance segments up, +2–5 pp | ≈ 0 (private most of the run) |
| Platform 48.0% (Legacy ~2,860) | Legacy share terms saturate in era 4, so a full bank is likely: +3–8 pp. **Risk: highest gainer.** | ≈ 0 | Gated off its own hosted apps: ≈ 0 to +2 | ≈ 0 |
| SaaS 43.5% (Market Cap ~3,390) | Market Cap milestones need an IPO in eras 2–4: threshold −3–9%, +2–5 pp; stakes neutral to value | Without re-deriving the threshold, −20–30 pp. Re-derived to hold 43.5%. | Sales and support fill: revenue up, +5–10 pp before re-tuning | Fewer misses and less board pressure; beats worth less; lower sentiment (folded into the threshold) |
| AI 52.0% (Moonshot ~3,160, Dominance fallback) | RP milestones: moonshot −12% cost, +4–8 pp; startup prices −2–4 pp; poaching pressure during AGI −2 pp. **Risk: > 60% / spread.** | ≈ 0 (few Market Cap wins) | Dominance fallback easier, +2–4 pp | ≈ 0 |

**Gates.**
- **Hard 6/6**: the strategy band and the spread (≤ 15 pp) are the at-risk gates.
- **Median win tick ≥ 2,000**: banks shorten Legacy and Dominance holds by at most 21%, so the earliest Legacy win ≈ era 5 (~1,775) + 124. Bot medians move ~20–40 weeks earlier from 2,460–3,390, and pressure pushes the other way.
- **Probes**: probe-money gains a survivable IPO but has one product, so it should stay < 5%. probe-poach gains grudge pressure. Random and naive are unaffected.
- **Normal**: every bot 50–75% and ≥ Hard + 5. Platform and hardware were the thin margins in M22/M25, and banks help both.
- **Brutal**: average 25–35% with each bot 15–45%. Brutal has `rivalAggressionMult` 1.5, so pressure bites hardest there: watch SaaS (22.5–25.5% today). Early bankruptcy ≤ 10% is untouched: nothing here acts before era 2, and contracts pass a margin test.

## 6. Not in scope (later candidates)
- Garage events for big companies (M14).
- `users` effects on unit-sale products (M11, L17).
- Era timing pinned to the window minimum (M12).
- Scoring: Hard timeout vs Normal victory, and the speed term (L14). Milestones add no score term.
- A dot-com bubble that registers (M15).
- Stock splits (L23).
- Board teeth above 50% equity (L6).
- A "Retire now" ending (L6).
- A standing guidance policy to cut earnings-call interruptions (L4, M18; the UI fix pass).
- The funding ladder hiding seed and angel rounds at scale (M5).
- Candidate supply scaled to company size (M2).
- Rival alliances.
- Facilities.

## 7. Implementation order
Each chunk is independent in code, ends with its own SIM_RULES_REV bump, regenerated goldens, a passing gate (Hard 6/6, Normal and Brutal in the M22 bands, median win tick ≥ 2,000), and a `reports/balance-log.md` entry. Build them in this order, because chunk 3's targets are calibrated on the economy after 1 and 2.
1. **Street (§2 + §4)**:
   - finance only: `marketCapOf`, excess cash, pro forma, guidance anchor and honeymoon, `surpriseKBeat`, tooltip and IPO UI;
   - the harness stat `marketCapHeld13`, then re-derive the threshold.
   - Moves mostly SaaS.
2. **Capacity (§3)**:
   - market 6b, the action, retainer booking, the cashFlow category, alerts and controls;
   - the bot capacity rule, with the platform gate.
   - Re-tune per-path primary knobs only if a bot leaves its band.
3. **Mid-game race (§1)**:
   - pass 0: shadow milestones to calibrate the targets;
   - then claims and banks (`victoryBars`), stakes, startup price and pressure;
   - UI cards and the bot claim and stake rules;
   - a final full gate.

## 8. Tests
1. **Valuation**: public, cash ≤ 1 yr revenue → `marketCap = operating × S + cash − debt`. Cash 3 yr → the excess at 0.75. Private → cash 1×. Negative cash 1×. Rival valuation is bit-identical to M25.
2. **Spending neutrality**: a public company at S = 1.8 spends $X on a buyback or event → market cap falls by ≤ $X (not 1.8X). An acquisition at zero premium with equal multiples leaves market cap within ±2% the next tick. Pro forma: `revenueEma` and every `revQ` entry rise by the target's, so growthAdj is unchanged.
3. **Guidance**: the S1-like path (QoQ +30% before the IPO, +5% after) → expected growth ≤ 8%; honeymoon expectations are 0.95 × trend for exactly 2 closes. A +10% beat moves sentiment by e^0.1 and a −10% miss by e^−0.2. Public start with expectations 0 → no surprise and no `earnings_call` penalty.
4. **Contracts**: no contracts → fill identical to M25. Target above the limit → cap converges to `3 × inHouse` (ramp 0.15). Fee is charged only on sales beyond in-house capacity. Retainer = `cap × 0.02`, booked in 7a. Losing all ops staff clamps the cap to `3 × founderCap` capacity. Era 1 → limit 0. cashFlow categories still sum to the cash change.
5. **Milestones**: metric at the target for 12 weeks → not met; 13 → `met` and logged. An era change resets the counters. Claim → bank and grudge +10 on every active rival (capped). Claim after era 5 begins → error, state unchanged. `holdEff`, `thresholdEff` and the moonshot cost factor all come from `victoryBars`, and progress and blockers use them.
6. **Stakes**: buy 0.1 → price `0.1 × V × (1.1 + grudge term)` and rival cash unchanged. Stake ≥ 0.15 → rival grudge ≤ 20 after a poach. Rival dies → 0; absorbed → `frac × absorb price`; player acquisition → `(1 − frac) ×` rule price. Antitrust block as for acquisitions. Max 0.45 (a whole number of 0.05 steps; amended from 0.49, which no step could reach).
7. **Startup price**: early → rule price; a big buyer → `valueFrac × valuation × share of RP`.
8. **Pressure**: era 4 → 0. Era 5, Legacy hold 25% → 0; 100% → `aggr × 1.75`. A moonshot at 60% cost → `0.75 × (0.6 − 0.25)/0.75`. The rivals read last tick's value.
9. **Migration and determinism**: an M25 save loads with the defaults, and the same actions give the same results twice. The RNG draw count per tick is unchanged against M25 on a no-new-action run.

## 9. Balance risk
| Risk | Most likely to break | Tune first | Then |
|---|---|---|---|
| §2 cash no longer × sentiment, plus §4 lower sentiment, collapses SaaS Market Cap | strategy band (SaaS < 25%), spread | `victory.marketCap.threshold` (re-derived, pass 0) | `excessCashWeight` (toward 1), `surpriseKBeat` |
| §3 contracts lift every capped bot's late revenue: AI and hardware Dominance up and earlier; SaaS valuation up | spread / no-dominant (AI > 60%), median tick | `contracts.maxMult` (3 → 2) | `fee`, then the per-path primary knobs (`dominance.share`) |
| §3 own hosted apps out-earn rivals on the platform bot's stores | strategy band (platform) | bot gate (§5) | `legacy.minThirdParty` |
| §1 moonshot bank on the already-top AI bot | spread, no-dominant | `bankPerClaim.moonshot` | `moonshot.costMult` / `chanceAdd` |
| §1 banks shorten holds | median win tick (low risk: ~20–40 weeks) | `bankPerClaim` (holds) | `legacy.minEcosystem` (the Legacy timing knob) |
| §1 pressure on Brutal (aggression 1.5) | Brutal SaaS < 15%, average < 25% | `frontRunner.max` | `frontRunner.from` |
| 200-run noise (± 3.5 pp per bot, M25) | false passes and fails near the edges | re-run close calls at 400 runs | — |
