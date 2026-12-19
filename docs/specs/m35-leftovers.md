# M35 leftovers: labs priced on company size, a softer Dominance hold

Source: `docs/ROADMAP.md` M30 "Carried forward" and M35 items 2–3; `reports/balance-log.md` "M30 balance round 1",
open items 1 and 3. Builds on `design-m30-b.md` §1 (D15 contract research) and §3 (L12 `dominanceBarMult`), and on
`victory.md` §2 (Dominance). Both parts are rules changes: **`SIM_RULES_REV` 14 → 15** (16 if M31's optional
`finance.bridge` / `history.payroll` change took 15 first), new rules hash, **goldens regenerated**
(`golden.test.ts`), all three gate runs. Part A = labs (A1–A8), part B = Dominance (B1–B8).

## 1. Purpose

**A. Labs as a cash sink (pillar: meaningful scarcity, money turns into progress).** Today the lab price follows
researcher pay, so once a company is rich the labs are a free +30% RP from era 4: a strategy bot spent about $5M a
week against $50B–$1.25T of cash. The decision we want: *"Is a tenth of my revenue worth a quarter more research?"*
A research shop with small revenue still pays the pay-based price; a giant pays like a giant.

**B. Dominance without a cliff (pillar: hard strategy, readable rules).** Today Dominance needs the 5th-strongest
qualifying segment at or over the bar for 104 weeks in a row, and one week under the bar resets the count to 0.
**Cause.** The AI bot never aims for Dominance: its path is `moonshot`, its fallbacks are `moonshot` and then
`marketCap`, and `dominance` appears only in its milestone `claimPaths`. Its Dominance wins are a side effect: while
the moonshot rolls fail, its AI segments level off near 50% share (`shareAppetite` 0.3, capped segments served by
fulfilment contracts). When a run levels off at the bar, the odds of 104 unbroken weeks change very steeply with the
margin. That explains 4 pp per 0.02 of `dominanceBarMult`, Dominance landing at exactly 10.0%, and the 54/72 split
between seed halves: which seeds put a strong rival in the AI's 5th segment. A bot-side fix (defend the 5th
segment) would only move the cliff, and a human sitting at the bar loses the same two years to one bad week. So the
fix goes in the rules. The decision we want: *"How far over the bar do I push, and what does that cost me?"*
Holding a wider margin finishes the hold sooner. A dip slows the hold or drains it instead of wiping it.

## 2. State

No new fields.

```ts
// A: none. The price reads finance.revenueEma (annualRevenueOf = revenueEma × weeksPerYear), which already exists.
// B: VictoryState.dominanceWeeks: number   // meaning changes: hold *credit* in weeks (fractional, ≥ 0),
//                                          // no longer an integer count of consecutive weeks. Old saves load as is.
// Derived, not stored (VictoryMetrics):
interface VictoryMetrics { /* … */ dominanceMargin: number; /* x below */ dominanceRate: number; /* c below */ }
// ContractResearchQuote gains:
{ priceBasis: 'pay' | 'size'; payPrice: number; sizePrice: number; halfCeilingSpend: number; revenueShare: number }
```

## 3. Per-tick logic

**A. Staff step 10b** (the order is unchanged; only p0 changes):

```
R      = in-house RP/week (as today)            m = contract.maxMult       Rev = annualRevenueOf(state)
pPay   = premium × researcher salary per RP      (today's p0, unchanged)
pSize  = halfCeilingShare × Rev / (weeksPerYear × m × R × ln 2)
p0     = max(pPay, pSize)
RP     = m R (1 − exp(−S / (m R p0)))            (unchanged)
```

When the size price applies, `m R p0 = halfCeilingShare × Rev / (52 ln 2)`, so **RP = m R (1 − 2^(−S × 52 /
(halfCeilingShare × Rev)))**. Each `halfCeilingShare` of annual revenue spent per year fills half of what is left
of the ceiling. At 0.03, half the ceiling costs 3% of revenue, 75% costs 6%, 90% costs 10% and 95% costs 13%. That
cost does not depend on R: more researchers raise the ceiling, not the price of filling it. The size price takes
over once annual revenue is more than about `52 ln2 × m × premium / halfCeilingShare` (≈ 21 at the defaults) times
the yearly pay of the researchers behind R.
The bot's mid-game spend is about 0.1% of cash today. Why this design and not a ceiling that grows in log steps
with spend: a growing ceiling removes the bound that M30 set on purpose (the √S draft bought 3–4× own RP, and eras
4–6 hit their window minimums). It would also make labs mandatory for the SaaS and AI bots, whose wins depend most
on research. And it has no natural scale, so a $25T bot still never feels the price. Revenue is a size a player
reads every week. It is smooth (an EMA), hard to game, and is also what the Market Cap path sells.

**B. Victory step (`trackVictory`)**, replacing `dominanceWeeks = held ? +1 : 0`:

```
s5   = the 5th-highest player share among qualifying segments (0 if fewer than `segments` qualify)
bar  = bars.dominanceShare                         x = s5 / bar            (dominanceMargin)
c    = era ≥ minEra ? clamp(1 + (x − 1) / band, −maxFade, maxRate) : 0     (dominanceRate)
H′   = era ≥ minEra ? max(0, H + c) : 0
win when H′ ≥ bars.dominanceHold                    (victory order unchanged: moonshot, marketCap, dominance, legacy)
```

At the defaults (band 0.1, maxRate 2, maxFade 2), x = 1 gives +1 week per week (today's rule at the bar), and
x = 1.1 or more gives +2 (52-week minimum). x = 0.95 gives +0.5, x = 0.9 gives 0 (paused), x = 0.8 gives −1, and
x ≤ 0.7 or a lost segment gives −2. `dominanceHeld` keeps its meaning (x ≥ 1) for the panel's "holding" flag.
`dominated`, `dominanceMetric`, the milestone metric and the progress bar (`progressOf(metric, H, hold)`) are
unchanged.

## 4. Player actions

- **A.** `setContractResearch { budget, discipline }`: unchanged inputs and validation. The effect follows from the
  new p0. Cost: cash (runway; excess cash counts 0.75× in market cap) and net margin (opex → `marginAdj`).
- **B.** No new action. The levers are the existing ones (price, marketing, capacity, contracts) aimed at the
  weakest of your top five segments. Cost: margin, cash and front-runner pressure, which rises with H / hold.

## 5. Tuning knobs (`src/data/balance.ts`)

| Knob | Value | Note |
| --- | --- | --- |
| `research.contract.halfCeilingShare` | **0.03** | new; share of annual revenue a year that buys half the ceiling; range 0.02–0.05 |
| `research.contract.premium`, `maxMult`, `minEra` | 3, 0.3, 4 | unchanged |
| `victory.dominance.band` | **0.1** | new; credit 0 at (1 − band) × bar; the main lever for the slope acceptance (0.15 if slope > 2 pp) |
| `victory.dominance.maxRate` | **2** | new; fastest hold = holdWeeks / 2 = 52 weeks |
| `victory.dominance.maxFade` | **2** | new; weeks of credit drained per week at x ≤ 1 − band × (1 + maxFade) |
| `DIFFICULTY.hard.dominanceBarMult` | 1.04 → tune | the softer hold makes Dominance easier: re-tune in 0.02 steps |
| `DIFFICULTY.normal.dominanceBarMult` | 1 → tune | Normal AI 69.5% sits 5.5 pp under its 75 cap |
| `victory.moonshot.costMult` | 2.8 → tune | raise it to move AI wins into Dominance if Dominance is still < 12% |
| bots `FRAMEWORK.labCapFrac` | 0.9 | unchanged; spends about 10% of revenue at the defaults |

Tools only (not rules): harness flag `--no-labs` (strategy bots never call `setContractResearch`) for the A/B check.

## 6. Interactions

- **A reads** `finance.revenueEma`, `company.rpRate`, wage index and modifiers. **A writes** `contractResearch.
  spend/rp` (as today) → finance opex, `weeklyNet`, cash-flow row, quarter `netIncome` → `marginAdj` → company
  value. The bots' `contractResearchModule` cap reads `q.pricePerRp`, so it follows the new p0 with no code change.
  `moneyOf` is unchanged.
- **UI (Finance > Contract research).** `inHousePrice` must use `q.payPrice / premium`, not `q.pricePerRp`. The
  price line becomes: *"Priced on your size: half the ceiling (+{maxRp/2} RP/wk) costs {halfCeilingShare}% of
  revenue ({$halfCeilingSpend}/wk). This budget is {revenueShare}% of revenue and fills {rp/maxRp}% of the
  ceiling."* When pay is the basis: *"Priced on researcher pay: at least {premium}× what your researchers cost per
  RP."* The breakdown adds the rows "Priced on", "Pay price", "Size price" and "Budget as % of annual revenue".
- **B reads** segment shares and sizes, `bars.dominanceShare/Hold`. **B writes** `victory.dominanceWeeks`. Readers to
  update: `retire.ts` (a generous bound: climb to (1 − band) × bar, then (hold − H) / maxRate weeks),
  `victorySelectors` (show "5th segment {s5}% vs {bar}% bar: clock ×{c}"), `victoryRule.ts`, `winSummary.ts`,
  `portfolioAlerts` ("if it slips the clock slows, then drains", not "the count restarts"), glossary.
  `frontRunnerLead` and `milestones.ts` already take a fraction, so they work with fractional H unchanged.

## 7. Tradeoffs and exploits

- **A, labs became a trap?** Each RP still costs at least `premium`× in-house, and the price is now real. The
  counter-check: `|win(labs) − win(--no-labs)| ≤ 10 pp` for every strategy bot. If labs lose to no-labs for all
  four bots, lower `halfCeilingShare`.
- **A, gaming the revenue.** Cutting revenue to get cheaper labs hurts everything else. The EMA lag gives a
  fast-growing company a slightly cheaper price, which is small and fair.
- **A, research shop with little revenue.** Pays the pay price (the floor): labs stay cheap for small, research-heavy
  companies, as in M30.
- **A, L13 risk.** The size price can bind in era 4 too (revenue > about 21 years of research pay). If era 6 slips
  to the cap, lower `halfCeilingShare` before touching `eraTechTarget`.
- **B, sprint.** Price-war to 1.1× the bar and win in 52 weeks. Allowed, and it is the fairer feel. It costs
  margin, and front-runner pressure grows with H. `maxRate` caps it.
- **B, bank and coast.** At x = 0.9 the clock pauses for free. You still need 90% of the bar in five segments,
  every week, while rivals stay aggressive. Below that the clock drains, so a collapse loses all of it within a
  year.
- **B, Dominance gets easier overall.** Expected: AI and Normal AI rise. The bar mults are re-tuned, and the moonshot
  cost moves AI wins into Dominance (that lever is smooth now).

## 8. Test cases

1. Pay basis: Rev = 0 or small → p0 = today's formula and RP is bit-identical to M30 (`m30PartB` lab tests pass).
2. Size basis: Rev = 1e11, R = 1,000, m = 0.3 → `S = 0.03 × Rev / 52` buys 0.5 m R (1e-9), and 2S buys 0.75 m R.
3. R independence: doubling R under the size basis keeps `halfCeilingSpend` and doubles RP.
4. Continuity: at pPay = pSize the price and RP are continuous, and `priceBasis` flips there.
5. Quote: `revenueShare = spend × 52 / Rev`, `payPrice / premium` = in-house price, and the UI renders the size line.
6. Credit: x = 1 → +1; 0.95 → +0.5; 0.9 → 0; 0.8 → −1; 0.5 → −2; 1.3 → +2; H never < 0; before minEra H = 0;
   4 qualifying segments → −2.
7. No reset: 100 weeks at x = 1, one week at x = 0.85 (−0.5), then x = 1 → won on the 5th week after the dip, not
   104 weeks later. 103 weeks at x = 1 → not won; 104 → won (today's test still holds at the bar).
8. Retire reach: H = 60, hold 104, maxRate 2 → Dominance open if 22 or more weeks are left.
9. Save: an old save with integer `dominanceWeeks` loads and continues. `SIM_RULES_REV` = 15 and goldens match.
10. Bots: a Hard strategy bot in era 5 with spare cash sets budget ≈ `min(spare / 104, 3.32 × 0.03 × Rev / 52)`.

## Acceptance (balance pass, seed 1, 200 runs per bot unless noted)

- **A:** strategy bots using labs in eras 5–6 spend 5–20% of annual revenue on labs (new report column: Σ lab spend /
  Σ revenue, eras 5–6); `|labs − no-labs|` ≤ 10 pp per bot on Hard; L13 holds (era 6 median start before 2028 for
  platform, SaaS and AI on all three difficulties).
- **B:** Hard AI slope ≤ 2 pp per 0.02. Measure it on 400 AI runs at `dominanceBarMult` b − 0.04, b and b + 0.04
  (the same seeds), with slope = (W(b − 0.04) − W(b + 0.04)) / 4, and report each half. Dominance ≥ 12% of Hard
  strategy-bot wins. Pass 0, before tuning: log each AI run's era-6 median x and its longest unbroken stretch at or
  over the bar, to confirm the cause.
- **Gates that must still pass:** Hard 6/6 (random-loses, naive-loses, strategy-band, no-dominant,
  doctrine-coverage, victory-length); Normal: every strategy bot 50–75%, at least Hard + 5 pp, spread ≤ 20; Brutal:
  every bot 15–45%, average 25–35%, bankrupt before tick 1,000 ≤ 10% per bot; M31 novice bot under 50% bankrupt
  before tick 1,000 on Normal. The novice never buys labs and rarely reaches era 5, so this should hold, but re-run
  it because the fingerprint changes. Then 400-run reruns for any bot within 2 pp of a bound, and full unit, server
  and e2e tests.
