# Spec: Finance (M5)

Binding: `docs/specs/architecture.md`. Extends `economy.md` step 7a (cash flow) and owns funding, equity, board, loans, IPO/stock, M&A and the company-value definition used by the Market Cap victory. Uses `research.md` (`M(key)`: `fundingValuation`, `interestRate`, `boardPressure`; feature `acquisitions`; acquisition helper), `market.md` (product results, `segmentShares`, `ProductState`), `rivals.md` (`RivalState`, `rpPrice`, `refRp`), `events-eras.md` (`events.queue`, `world.macro`), `victory.md` (`endRun`). Numbers: `BALANCE.finance` (`B`). `eraScale(E) = econ.wageIndex[E] × econ.unitSizeByEra[E]` = `[1, 1.6, 4.8, 15, 45.6, 138]` (shared helper `src/sim/scale.ts`); every "× scale" money knob below is in 1978 dollars.

## 1. Purpose
Pillars: **Meaningful scarcity** (cash is the hard cap; every source of more cash has a price) and **Decisions with tradeoffs** (dilution vs. debt vs. slow growth; hype vs. credibility; buy vs. build; sell vs. play on). Player decision: *whose money do I grow with, what promises do I make to get it, and when do I cash in?* Equity below 50% plus a furious board ends the run.

## 2. State
```ts
type RoundId = 'angel' | 'seed' | 'seriesA' | 'seriesB' | 'seriesC' | 'seriesD';
type Stage = 'bootstrap' | RoundId | 'public';
interface FundingRound { roundId: RoundId; tick: number; raised: number; preMoney: number; postMoney: number; dilution: number; down: boolean }
interface TermSheet { roundId: RoundId; preMoney: number; minRaise: number; maxRaise: number; stepUp: number; targetWeeks: number; down: boolean; expiresTick: number }
interface InvestorTarget { roundId: RoundId; annualRevenue: number; dueTick: number }   // removed when evaluated
interface Loan { id: string; principal: number; original: number; rateAnnual: number; termWeeks: number; takenTick: number; calledDueTick: number | null }
interface QuarterRecord { endTick: number; weeks: number; revenue: number; cogs: number; opex: number; interest: number; netIncome: number; surprise: number | null }
interface PublicState {
  ipoTick: number; shares: number; marketCap: number; sentiment: number;          // marketCap = operating × sentiment + cashValue + stakeValue − debt (M27)
  trendRevenue: number; trendMargin: number;                                      // basis for guidance
  expectedRevenue: number; expectedNetIncome: number; buybackThisQuarter: number;
}
interface Integration { id: string; source: string; rpRate: Record<Discipline, number>; initialRp: number; weeklyCost: number }
interface StartupDeal { id: string; name: string; discipline: Discipline; nodeIds: string[]; rpRate: number; weeklyCost: number; price: number; expiresTick: number }
interface BuyoutOffer { rivalId: string | null; price: number; expiresTick: number }   // null = private-equity bidder
interface FinanceState {
  founderEquity: number;                 // 0..1 (replaces the M0 placeholder; `zeroCashWeeks` is dropped in favour of company.negativeCashWeeks)
  stage: Stage; lastRoundTick: number | null; lastPostMoney: number;
  rounds: FundingRound[]; termSheet: TermSheet | null; termSheetCooldownUntil: number;
  targets: InvestorTarget[];
  boardPressure: number;                 // 0..100
  ultimatumCooldownUntil: number;
  revenueEma: number;                    // $/wk incl. fee revenue, α = B.revenueAlpha
  revQ: number[];                        // revenueEma at the last 5 quarter closes (YoY growth)
  valuation: number;                     // company value this tick (§3.4): private mark, or marketCap when public
  valuationParts: ValuationParts;        // tooltip breakdown
  quarter: { weeks: number; revenue: number; cogs: number; opex: number; interest: number; netIncome: number };
  quarters: QuarterRecord[];             // last 8
  loans: Loan[]; covenantBreaches: number; interestLastWeek: number;
  public: PublicState | null;
  integrations: Integration[]; startupDeals: StartupDeal[];
  buyoutOffer: BuyoutOffer | null; buyoutCooldownUntil: number;
}
```

## 3. Per-tick logic (pipeline step 7, in order)
**7a Cash flow** (economy §3 step 7a, extended). `pnl = selectors.playerPnL(state)` gives `revenue` (= `company.revenueLastWeek`), `cogs` (Σ live `last.cogs`), `marketing` (Σ live `marketingBudget`). `interest = Σ principal × rateAnnual / 52`; `principalDue = Σ min(principal, original / termWeeks)` (+ full principal of loans with `calledDueTick === tick`); `integrationCost = Σ weeklyCost`; `publicCost = public ? B.ipo.publicCost × eraScale(E) : 0`.
`cash += revenue − cogs − marketing − burn.total − interest − principalDue − integrationCost − publicCost`; `negativeCashWeeks = cash ≤ 0 ? +1 : 0`.
**7b Ledger.** `netIncome = revenue − cogs − marketing − burn.total − interest − integrationCost − publicCost` (principal and compute capex are not expenses). Accumulate `quarter`; `revenueEma += B.revenueAlpha × (revenue − revenueEma)`.
**7c Loans.** Reduce principals; drop repaid or called-and-paid loans.
**7d Company value.** Exported pure function, also used by rivals (rivals pass `netMargin = (revenueEma − cogsEma − spend.total) / max(1, revenueEma)`, `debt = 0`):
```ts
interface ValuationInput { revenueEma: number; revQ: number[]; quarterFrac: number; investorRep: number; netMargin: number; cash: number; debt: number; techs: number; liveProducts: number }
interface ValuationParts { annualRevenue: number; growth: number; growthPhase: number; growthAdj: number; repAdj: number; marginAdj: number; macro: number;
                           multiple: number; floor: number; netCash: number; fundamental: number;
                           operating: number; cash: number; debt: number; cashValue: number; excessCash: number; stakeValue: number;   // M27 §2
                           sentiment: number; value: number }
function valuationOf(v: ValuationInput, era: Era, macroValuation: number, balance: Balance): ValuationParts
```
```
annualRevenue = revenueEma × 52
n = revQ.length, K = B.revQKept (5), P = B.growthPhaseInQuarters (2)
qf         = quarterFrac = ((tick + 1) mod 13) / 13   (weeks since the last close, for the step marking `tick`)
base       = n ≥ K ? lerp(revQ[0], revQ[1], qf) : revQ[0]        (a year back, sliding week by week toward the next close)
history    = min(K − 1, n − 1 + qf)                                (quarters of history behind g)
growthPhase = n = 0 ? 0 : clamp((history − (K − 1 − P)) / P, 0, 1)  (0 → 1 over the last P quarters before a full year)
g          = growthPhase > 0 ? revenueEma / max(1, base) − 1 : 0   (YoY; reported as `growth`)
growthAdj  = 1 + growthPhase × (clamp(1 + B.growthWeight × g, B.growthAdjMin, B.growthAdjMax) − 1)
repAdj     = B.repAdjMin + (B.repAdjMax − B.repAdjMin) × investorRep / 100
margin     = v.netMargin   (player: Σ last-4-quarters netIncome / max(1, Σ revenue), 0 if none)
marginAdj  = clamp(1 + B.marginWeight × margin, B.marginAdjMin, B.marginAdjMax)
multiple   = B.baseMultiple × growthAdj × repAdj × marginAdj × macroValuation   (= world.macro.valuation; ≈ 4.5× at g=0, rep 50, margin 0, normal macro)
floor      = B.floorBase × eraScale(E) × (1 + B.techValue × v.techs + B.productValue × v.liveProducts) × repAdj   (player: techs = purchasedCount)
operating  = max(floor, annualRevenue × multiple)
fundamental = max(B.minValue, operating + v.cash − v.debt + v.stakeValue)       (netCash = v.cash − v.debt; stakeValue 0 for rivals and until M27 chunk 3)
```
The growth term (M25 F11) has no step: before it, growthAdj stayed 1 until the fifth close and then switched on at full weight against a first quarter that was often near zero, so the value jumped ×2.5 in one week and fell back; and every close stepped the year-ago base a full quarter. Now the weight ramps week by week and the base slides, so |Δ growthAdj| per week is the ramp ((growthAdjMax − 1) / (13P) ≈ 0.058) plus genuine moves of YoY growth. Rivals pass `quarterFrac` for their own step's tick (same schedule).
Private: `valuation = fundamental` (cash 1×, no sentiment). Public (M27 §2, `midlate-game.md`): `ls = ln(sentiment) × (1 − B.sentimentRevert) + normal(0, B.stockVol)`, `sentiment = clamp(e^ls, B.sentimentMin, B.sentimentMax)`, then
```
X          = B.excessCashYears × annualRevenue                                    (the working cash)
cashValue  = cash < 0 ? cash : min(cash, X) + B.excessCashWeight × max(0, cash − X)   (excessCash = max(0, cash − X))
marketCap  = max(B.minValue, operating × sentiment + cashValue + stakeValue − debt)       (marketCapOf(parts, sentiment, public))
```
`valuation = marketCap`, `sharePrice = marketCap / shares`. **This `valuation` is the single "company value" definition** (UI, M&A, score; Market Cap victory additionally requires `public`). Sentiment prices the business only: cash never takes the multiple or the sentiment, and a public company's idle cash above a year of revenue counts 0.75×, so hoarding cannot pump the value and spending a dollar costs at most a dollar of value. One exported helper, `marketCapOf`, serves 7d, the IPO, a public scenario start (sentiment 1), buybacks, sentiment effects, selectors and the acquisition preview; the stored `valuationParts` (with `value = valuation`) feed the tooltip rows (`valuationBreakdown`), which add up to the value. Rivals are unchanged (no sentiment, cash 1×).
**7e Investor targets.** For each target with `dueTick ≤ tick`: `ratio = annualRevenue / target.annualRevenue`. Met (`≥ 1`): `investor rep += B.targetHitRep`, `boardPressure −= B.targetHitRelief`. Missed: `shortfall = 1 − ratio`; `investor rep −= B.targetMissRep × shortfall`; `addPressure(B.targetMissPressure × shortfall)`. Remove it.
**7f Quarter close** (`(tick + 1) % BALANCE.time.weeksPerQuarter === 0`): push `QuarterRecord` (keep 8), push `revenueEma` into `revQ` (keep 5).
- *Public — earnings* (M27 §4): the record and `revQ′` (revQ with this close) are pushed first. If `expRev > 0`: `s = (rev − expRev) / max(1, expRev) + B.niWeight × (ni − expNi) / max(1, expRev)`; `sentiment *= exp((s ≥ 0 ? B.surpriseKBeat : B.surpriseK) × clamp(s, −B.surpriseClamp, B.surpriseClamp))` (beats count half); `s < 0` → `addPressure(B.earningsMissPressure × min(1, −s / B.missRef))`, investor rep −3; else `boardPressure −= B.earningsBeatRelief`, investor rep +2; queue `earnings_call` (params `amount = round(100 × s)`); its choices set guidance (events-eras.md `guidance` effect: `trendRevenue × revenueMult` at `trendMargin + marginDelta`). If `expRev ≤ 0` (a scenario that starts public, or no revenue expected) there is no surprise, no event and no pressure: the close only sets the bar. Default next expectations, with `G = B.guidance` and `E = world.era`: `g4 = |revQ′| ≥ 2 ? (revQ′[last] / max(1, revQ′[0]))^(1/(|revQ′| − 1)) − 1 : 0`, `gExp = clamp(G.anchor[E] + G.trust × (g4 − G.anchor[E]), G.min, G.max)`, `trendRevenue = rev × (1 + gExp)`, `trendMargin = playerNetMargin` (trailing 4 quarters), `honeymoon = closes since ipoTick < G.ipoGraceQuarters`, `expectedRevenue = trendRevenue × (honeymoon ? G.ipoGuide : 1)`, `expectedNetIncome = expectedRevenue × trendMargin`. `buybackThisQuarter = 0`.
- *Covenants* (public with debt): ok iff `cash ≥ B.loans.covenantCashWeeks × burn.total` and `debt ≤ B.loans.covenantDebtToRevenue × annualRevenue`. Breach: `covenantBreaches++`, `cash −= B.loans.waiverFee × debt`, `addPressure(B.loans.breachPressure)`, investor rep `−B.loans.breachRep`, log; at `B.loans.callAfterBreaches` every loan gets `calledDueTick = tick + B.loans.callWeeks`. Ok → `covenantBreaches = 0`.
- *Loss quarter* with investors (stage ≥ `seriesB` or public): `addPressure(B.lossQuarterPressure × (public ? B.publicLossMult : 1))`.
- *Deal flow*: drop expired deals; if era ≥ `B.mna.startups.minEra` and feature `acquisitions`, add up to `perQuarter` while `< maxDeals` (§4 `buyStartup`).
**7g Board.** `boardPressure = clamp(boardPressure − B.pressureDecay, 0, B.maxPressure)`; runway < `B.lowRunwayWeeks` with investors → `addPressure(B.lowRunwayPressure)`. If `boardPressure ≥ B.ultimatumAt`, `founderEquity < B.controlEquity`, `tick ≥ ultimatumCooldownUntil` → queue `board_ultimatum`, cooldown `B.ultimatumCooldown`. `addPressure(x) = hasBoard ? x × M('boardPressure') × ctx.diff.boardPressureMult : 0` (`hasBoard` = any round taken or public; reliefs are unscaled). **Firing** is checked in step 10 (victory.md): `boardPressure ≥ B.maxPressure && founderEquity < B.controlEquity`.
**7g′ Board warning** (M21; display only, no state, no rule change). Pure selector `boardWarning(state)` (`src/sim/boardWarning.ts`), knobs `ALERTS.board` in `src/data/balance.ts` (outside `BALANCE`, so the rules hash does not change). Shown as a Dashboard alert (id `board-control`, through `alerts()`) and in the Finance screen's Equity panel above the cap table. `null` (no warning) when `!hasBoard` (a bootstrapped company has no board, and pressure can only rise with one) or `founderEquity ≥ B.controlEquity + ALERTS.board.equityMargin`. Otherwise, with `e` = equity, `c` = `B.controlEquity`, `p` = `boardPressure`:
- **near** (`c ≤ e < c + margin`, level `warn`): "Board control: you own e, close to the c control line. Below it, a board at full pressure (max) can fire you." + levers.
- **under** (`e < c`, `p < ALERTS.board.dangerPressure`, level `warn`): "The board can fire you: you own e, under the c control line. Pressure is p of max; at max the run ends." + levers.
- **danger** (`e < c`, `p ≥ dangerPressure`, level `bad`): "The board is close to firing you: pressure p of max (ultimatum at `B.ultimatumAt`) and you own e, under c." + levers.
Levers (only real ones): public → "buy back shares (up to `B.maxBuybackFrac` of market cap per quarter; about X% of market cap restores control)" with `X = 1 − e / c` (the buyback rule's `e' = e × cap / (cap − a)` solved for `e' = c`; omitted when `e ≥ c`), and "pay cash, not stock, for acquisitions"; private → "avoid more funding rounds" (an IPO also sells a float); always "keep results up" — public: "beat earnings expectations", private: "hit investor revenue targets" — and "keep runway above `B.lowRunwayWeeks` weeks". It clears as soon as the condition is false (equity back at `c + margin` or more, e.g. after buybacks); the level drops back to `under` when pressure falls below `dangerPressure`. A private company with a board can be fired by the same rule (victory step 10 does not check `public`), so it gets the warning too.
**7h Integrations.** `research.banks[d] += rpRate[d]` (research's bank cap applies next tick); `rpRate[d]`, `weeklyCost` `*= 1 − B.mna.integrationAttrition`; remove when `Σ rpRate < B.mna.integrationMinFrac × initialRp`.
**7i Expiry**: `termSheet`, `buyoutOffer` past `expiresTick` → null (buyout → `buyoutCooldownUntil = tick + B.mna.buyoutCooldown`).

## 4. Player actions
| Action | Inputs | Validation | Effects / cost |
|---|---|---|---|
| `requestTermSheet` | roundId | round later than `stage` (skipping allowed), not public; `tick − lastRoundTick ≥ B.minRoundGap`; investor rep ≥ `r.minRep`; `annualRevenue ≥ r.minRevenue × eraScale`; no open sheet; past cooldown; cash ≥ pitch cost | `cash −= B.pitchCost × eraScale`. `preMoney = valuation × M('fundingValuation') × ctx.diff.fundingValuationMult × (1 + normal(0, B.termNoise))`; `maxRaise = preMoney × r.maxSell / (1 − r.maxSell)`, `minRaise = B.minRaiseFrac × maxRaise`; `down = preMoney < lastPostMoney`; expires in `B.termSheetWeeks`. |
| `acceptTermSheet` | amount | sheet open; `minRaise ≤ amount ≤ maxRaise` | `dilution = amount / (preMoney + amount)`; `founderEquity *= 1 − dilution × (down ? B.downRoundDilutionMult : 1)`; `cash += amount × (1 − B.roundFee)`; target `annualRevenue = (preMoney + amount) × r.stepUp / B.baseMultiple`, due `tick + r.targetWeeks`; up-round investor rep `+B.upRoundRep`; down-round rep `−B.downRoundRep`, `addPressure(B.downRoundPressure)`, `winsLosses −= B.downRoundMorale`. |
| `declineTermSheet` | — | sheet open | Cleared; investor rep `−B.declineRep`; cooldown `B.declineCooldown`. |
| `ipo` | floatFrac | not public; era ≥ `B.ipo.minEra`; `annualRevenue ≥ B.ipo.minRevenue × eraScale`; investor rep ≥ `B.ipo.minRep`; `world.macro.valuation ≥ B.ipo.minMacroValuation`; `floatMin ≤ floatFrac ≤ floatMax` | `pre = valuation × B.ipo.discount`; `raise = pre × f / (1 − f)`; `cash += raise × (1 − B.ipo.fee)`; `founderEquity *= 1 − f`; `shares = (pre + raise) / B.ipo.sharePrice`; `sentiment = B.ipo.pop`; `marketCap = operating × pop + cashValue(cash + cashIn) + stakeValue − debt` (M27 §2); open targets dropped (investors exit); expectations as at a close (7f) from `rev` = the last closed quarter (else `revenueEma × 13`) and the closes so far, with the honeymoon (`G.ipoGuide × trend`). From now on: quarterly calls, covenants, `publicCost`. |
| `takeLoan` | amount, termWeeks | `termWeeks ∈ B.loans.terms`; `debt + amount ≤ limit`, `limit = max(B.loans.minCredit × eraScale, annualRevenue × (public ? publicCreditMult : creditMult)) × world.macro.credit` | `rateAnnual = max(minRate, (baseRate + riskSpread × (1 − investorRep/100) + world.macro.rateAdd − (public ? publicDiscount : 0)) × M('interestRate'))`, fixed for life; `cash += amount`. |
| `repayLoan` | loanId, amount | loan exists; `cash ≥ amount × (1 + B.loans.prepayPenalty)` | Principal reduced; penalty paid. |
| `buyback` | amount | public; `buybackThisQuarter + amount ≤ B.maxBuybackFrac × marketCap`; cash ≥ amount | `cash −= amount`; `founderEquity = min(1, founderEquity × marketCap / (marketCap − amount))`; `shares *= 1 − amount / marketCap`; `sentiment *= 1.01`; market cap re-marked with `marketCapOf` at the new cash (M27 §2). Retiring working cash leaves the share price unchanged; retiring excess cash (counted 0.75×) lifts it, which is accretive. |
| `acquireRival` | rivalId, payment `'cash' \| 'stock'` | feature `acquisitions`; rival active & `acquirable`; stock only if public and `price ≤ B.mna.maxStockFrac × marketCap`; cash ≥ price for cash deals; **antitrust**: no segment with `segmentShares[s].player + segmentShares[s][rivalId] ≥ B.mna.antitrustBlockShare` | `premium = arch.acqPremium + B.mna.premiumGrudge × grudge/100`; `price = rival.valuation × (1 + premium) × (rival runway < 13 wk ? B.mna.distressDiscount : 1)`. Pay (cash, or stock: `d = price / (marketCap + price)`, `founderEquity *= 1 − d`, `shares += price / sharePrice`). Gain: rival cash; every rival-owned non-doctrine node the player neither owns nor has locked, via research's `acquireNode(state, id, ctx)` (**counts toward `purchasedCount`**, effects applied); live products converted to `ProductState` keeping their ids (stage `maturity`, `devProgress = devRequired`, no team; overflow past `P.maxProducts` deleted lowest-revenue first); `Integration` with `rpRate = rival.rpRate × B.mna.integrationRetention`, `weeklyCost = Σ rpRate × rpPrice(E)`. Costs: `techDebt += B.mna.integrationDebtFrac × debtCapacity`; `winsLosses −= B.mna.integrationMorale`; investor rep `−B.mna.overpayRep × max(0, premium − B.mna.fairPremium)`. Rival `status = 'acquired'`, `acquiredBy = 'player'`. **Pro forma** (M27 §2): `revenueEma += r.revenueEma`; `revQ[i] += r.revQ[j]` aligned from the newest close (a missing `j` uses `r.revenueEma`), so bought revenue counts at once and never shows up as growth; a fair deal changes the value by about `r.operating × (playerMultiple / rivalMultiple) × sentiment + r.cash − price`. Post-merge share ≥ `B.mna.antitrustEventShare` in any segment → queue `antitrust_investigation`. |
| `buyStartup` | dealId | feature `acquisitions`; deal live; cash ≥ price | Deal generation: discipline `rng.weighted` by `rpRate[d] + 1`; `nodeIds` = 1–2 picks among the 5 cheapest startable non-doctrine, non-moonshot nodes of that discipline with era ≤ `world.era`; `rpRate = B.mna.startups.rpShare × BALANCE.rivals.refRp[E]`; `price = (Σ cost(n) × rpPrice + rpRate × rpPrice × B.mna.startups.rpWeeks) × B.mna.startups.premium` (cost = research §4 formula for the player now). Buying: `cash −= price`, `acquireNode` each (counts toward `purchasedCount`), integration added, `winsLosses −= 1`. |
| `endIntegration` | integrationId | exists | `cash −= B.mna.integrationSeveranceWeeks × weeklyCost`; removed. |
| `solicitBuyout` | — | no open offer; `tick ≥ buyoutCooldownUntil` | Bidder = richest active rival (not Open Collective) with `cash ≥ price`, else private equity at `× B.mna.peDiscount`; `price = valuation × (1 + B.mna.buyoutPremium × investorRep / 50)`; expires in `B.mna.offerWeeks`. Investor rep `−B.mna.solicitRep`, `winsLosses −= B.mna.solicitMorale`. |
| `acceptBuyout` | — | offer open | `endRun(state, { kind: 'defeat', reason: 'sold', tick }, ctx, price)` → founder proceeds = `price × founderEquity` (victory.md score). |
Rival-initiated offers arrive as the `rival_acquisition_offer` event; accepting it uses the same `endRun` via the `sellCompany` effect.

## 5. Tuning knobs (`BALANCE.finance`)
```ts
baseMultiple: 4.5, growthWeight: 0.8, growthAdjMin: 0.6, growthAdjMax: 2.5, growthPhaseInQuarters: 2, repAdjMin: 0.7, repAdjMax: 1.3,
marginWeight: 0.5, marginAdjMin: 0.6, marginAdjMax: 1.3, floorBase: 150_000, techValue: 0.05, productValue: 0.25, minValue: 1,
revenueAlpha: 0.077,
rounds: {   // minRevenue: annual $, × eraScale
  angel:   { maxSell: 0.15, minRep: 0,  minRevenue: 0,       stepUp: 1.5, targetWeeks: 78 },
  seed:    { maxSell: 0.20, minRep: 15, minRevenue: 0,       stepUp: 2.0, targetWeeks: 78 },
  seriesA: { maxSell: 0.25, minRep: 25, minRevenue: 150_000, stepUp: 2.0, targetWeeks: 104 },
  seriesB: { maxSell: 0.22, minRep: 35, minRevenue: 600_000, stepUp: 1.8, targetWeeks: 104 },
  seriesC: { maxSell: 0.18, minRep: 45, minRevenue: 2e6,     stepUp: 1.6, targetWeeks: 104 },
  seriesD: { maxSell: 0.15, minRep: 50, minRevenue: 6e6,     stepUp: 1.5, targetWeeks: 104 } },
minRoundGap: 26, termSheetWeeks: 4, termNoise: 0.1, minRaiseFrac: 0.25, pitchCost: 2_000, roundFee: 0.03,
declineRep: 2, declineCooldown: 13, upRoundRep: 2, downRoundRep: 5, downRoundPressure: 10, downRoundDilutionMult: 1.3, downRoundMorale: 3,
targetHitRep: 4, targetMissRep: 10, targetHitRelief: 10, targetMissPressure: 25,
ipo: { minEra: 2, minRevenue: 1e7, minRep: 40, minMacroValuation: 0.75, floatMin: 0.1, floatMax: 0.3,
       discount: 0.9, fee: 0.07, pop: 1.1, sharePrice: 20, publicCost: 5_000 },
sentimentRevert: 0.02, stockVol: 0.02, sentimentMin: 0.4, sentimentMax: 2.5, surpriseK: 2.0, surpriseKBeat: 1.0, surpriseClamp: 0.5, niWeight: 1.0,
excessCashYears: 1, excessCashWeight: 0.75,                                                          // M27 §2
guidance: { anchor: [0.05, 0.06, 0.06, 0.05, 0.04, 0.01], trust: 0.5, min: -0.1, max: 0.08, ipoGraceQuarters: 2, ipoGuide: 0.95 },   // M27 §4
earningsMissPressure: 12, earningsBeatRelief: 4, missRef: 0.1, lossQuarterPressure: 3, publicLossMult: 2, maxBuybackFrac: 0.05,
pressureDecay: 0.15, maxPressure: 100, controlEquity: 0.5, ultimatumAt: 80, ultimatumCooldown: 52, lowRunwayWeeks: 13, lowRunwayPressure: 0.5,
loans: { baseRate: 0.08, riskSpread: 0.08, publicDiscount: 0.02, minRate: 0.02, terms: [52, 156, 260], minCredit: 10_000,
         creditMult: 0.5, publicCreditMult: 1.5, prepayPenalty: 0.02,
         covenantCashWeeks: 13, covenantDebtToRevenue: 2.0, waiverFee: 0.01, breachPressure: 15, breachRep: 5, callAfterBreaches: 2, callWeeks: 13 },
mna: { premiumGrudge: 0.2, fairPremium: 0.3, overpayRep: 10, distressDiscount: 0.6, maxStockFrac: 0.5,
       antitrustBlockShare: 0.7, antitrustEventShare: 0.5,
       integrationRetention: 0.5, integrationAttrition: 0.01, integrationMinFrac: 0.05, integrationSeveranceWeeks: 13,
       integrationDebtFrac: 0.3, integrationMorale: 3,
       startups: { minEra: 2, perQuarter: 1, maxDeals: 3, rpShare: 0.1, rpWeeks: 26, premium: 1.5, lifeWeeks: 13 },
       buyoutPremium: 0.25, peDiscount: 0.9, offerWeeks: 8, buyoutCooldown: 52, solicitRep: 3, solicitMorale: 2 },
```
**Difficulty** (new `DIFFICULTY` fields): `boardPressureMult` 0.6 / 1 / 1.2 / 1.4; `fundingValuationMult` 1.2 / 1 / 0.9 / 0.8 (term sheets only, never market cap, so victory thresholds stay comparable). **Sanity**: Series A in 1985 ≈ $240k revenue; IPO in 2015 needs ≈ $456M revenue; $2T at the base multiple needs ≈ $0.44T revenue (market.md §2).

## 6. Interactions
**Reads**: `company.revenueLastWeek/burn/cash/reputation.investor`, live product `last.cogs`/`marketingBudget`, `research.purchasedCount/unlocked.features`, `mod()` (`fundingValuation`, `interestRate`, `boardPressure`), economy `debtCapacity` selector, `market.segmentShares`, `world.era/macro.{valuation, rateAdd, credit}`, rivals (`valuation`, `cash`, `rpRate`, products, grudge). **Writes**: `company.cash/negativeCashWeeks/reputation.investor/winsLosses/techDebt`; `research.banks` (integrations) and acquisitions through research's `acquireNode`; `products` (converted); `rivals[i].status/acquiredBy`; `events.queue` (`earnings_call`, `board_ultimatum`, `antitrust_investigation`); `log`; terminal state through victory.md `endRun`. **Exports**: `valuationOf`, `playerPnL`, `companyValue(state)` (= `finance.valuation`), `addPressure`. Event effects (`boardPressure`, `equity`, `sentiment`, `guidance`, `investorTarget`, `sellCompany`, `acquireRival`) call finance helpers so the rules above stay in one place.

## 7. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Raise every round as early as possible | Dilution compounds below 50% (firing becomes possible); each round adds a revenue target (stepUp ×); misses add pressure and cut investor rep, which lowers the next valuation. |
| Fish for a lucky term sheet | Pitch cost, a 13-week cooldown and −2 investor rep per decline. |
| Avoid dilution with debt | Interest; credit limit tied to revenue and `macro.credit` (shrinks in a credit crunch); after IPO covenants can call the loans. Cash ≤ 0 for 4 weeks still means bankruptcy. |
| Hype every earnings call | Expectations ratchet up; the next miss costs sentiment ×e^(−2s) and up to +12 pressure per quarter, while a beat only earns ×e^(s) (M27 §4): hype pays only when you know next quarter will beat trend by ~10%. |
| Pump company value with cash | Cash counts at most 1:1, never at the multiple or the sentiment; a public company's idle cash above a year of revenue counts 0.75× (M27 §2). |
| IPO at the top of a bubble | Legit timing play, but expectations and the share price are set at bubble levels and the bust (`macro.valuation` 0.45) crushes market cap and covenants. |
| Buy back stock to regain control | Capped at 5% of market cap per quarter and paid in cash; going from 40% to 50% costs ~20% of market cap. |
| Buy rivals for their tech | Premium, acquired nodes raise `purchasedCount` (all future research dearer), integration debt (+30% of debt capacity), morale hit, decaying RP that still costs salaries, antitrust block/event. |
| Sell at the peak instead of winning | Exit score base is far below a victory's (victory.md); an exit counts as a loss for the balance harness. |

## 8. Test cases
1. **Valuation**: `revenueEma` $100k/wk, `g = 0`, investor rep 50, margin 0, macro 1, cash 1M, no debt → `5.2M × 4.5 + 1M = 24.4M`; investor rep 100 → multiple × 1.3; `g = 1` with 5 closes at `qf = 0` → growthAdj 1.8; with 4 closes → growthPhase 0.5, growthAdj 1.4; 1 close → growthAdj 1, growth 0. **Growth phase-in** (`src/sim/valuation.test.ts`): no revenue for a quarter then a launch → growthAdj rises ≤ 0.058 a week while it phases in and reaches 2.5 after a full year of closes; across a close the base moves one week's worth (|Δ growthAdj| < 0.01 for 40k → 44k at 60k/wk, vs 0.11 with the old step); bots on the play-test seed 2424 (Normal): |Δ growthAdj| ≤ 0.25 a week for the player and every rival through year 4 (the old formula jumped > 1 on the same path).
2. **Dilution**: pre 4M, raise 1M → dilution 0.2, equity 1 → 0.8; same as a down round → 0.74; target revenue = `5M × 2 / 4.5 ≈ 2.22M` due in 104 weeks (Series A).
3. **Target miss**: target 10M, actual 6M at due → shortfall 0.4 → pressure +10 (×M×diff), investor rep −4; target removed; no board (bootstrap) → pressure unchanged.
4. **Firing boundary** (with victory step): pressure 100 & equity 0.49 → `lost/fired`; equity 0.50 → running; pressure 99.9 → running.
5. **Loan math**: 104,000 at 10% for 52 weeks → week-1 interest 200, principal 2,000; after 52 weeks principal 0, total interest ≈ 5,300; prepay penalty 2%; limit enforced.
6. **Covenants**: public, cash < 13 × burn at two consecutive quarter closes → waiver fee each time, then every loan `calledDueTick = tick + 13`; one passing quarter in between resets the count.
7. **Earnings**: expRev 100, rev 110, ni = expNi → `s = 0.1`, sentiment × e^0.1 (beats at `surpriseKBeat`, M27); rev 90 → pressure +12, sentiment × e^(−0.2); `earnings_call` queued with amount 10 / −10. M27 §2/§4 cases (excess cash, spending neutrality, pro forma, street growth, honeymoon, no bar) are in `src/sim/street.test.ts` and `src/sim/mna.test.ts`.
8. **IPO**: eligibility rejections (era 1, low revenue, recession) return errors with state unchanged; success: equity × (1 − f), shares × 20 = post-money, open targets cleared.
9. **Acquire rival**: techs transferred except doctrines/locked nodes, `purchasedCount` rises by the transferred count; products keep ids and hosted products still resolve their `platformId`; rival `acquired`; integration RP decays 1%/wk and ends below 5%; antitrust 0.7 rejects with an error.
10. **Buyout**: `solicitBuyout` → offer at `valuation × (1 + 0.25 × rep/50)`, rep −3; `acceptBuyout` → `status 'lost'`, outcome `{kind:'defeat', reason:'sold'}`, score wealth uses `price × founderEquity`; determinism: 3,500-tick finance-heavy run twice → identical `finance` slice.
11. **Board warning**: no board (bootstrapped), equity 0.4 → none; board, equity 0.56 → none; 0.54 → `near`/warn; 0.462, pressure 10 → `under`/warn, text has "46.2%" and "50%"; pressure 50 → `danger`/bad; public → text mentions buying back ≈ 7.6% of market cap; private → mentions avoiding rounds, never buybacks; equity back to 0.55 → clears.

## 7. Where your money goes (M22; display only, no rule change)
Pure selector `cashFlow(state, balance?, knobs?)` (`src/sim/cashFlow.ts`; knobs `ALERTS.money` in `src/data/balance.ts`, outside `BALANCE`, so the rules hash is unchanged). It restates exactly the figures step 7a books: the company's recorded `revenueLastWeek`, `cogsLastWeek`, `marketingLastWeek`, `burn`, plus `interest`, `principalDue`, `integrationCost`, `publicCost` re-derived from loans/integrations/stage the way 7a does. `net = Σ inflows − Σ outflows` equals the `cash` change 7a applies for the week (one-offs outside 7a, such as funding, hiring fees, events and covenant waiver fees, are not part of the pace).
- **Inflow**: `revenue` (product sales and platform fees; `byProduct` from `revenueBreakdown`).
- **Outflow categories** (`id`): `research` salaries of researchers and anyone assigned to research; `buildStaff` other product-side salaries (engineers, designers, managers; this is the remainder so salaries sum to `burn.salaries`); `gtmStaff` sales, marketing, support, ops salaries; `cogs` product cost and platform fees paid; `marketing` product marketing budgets; `office` rent plus per-head overhead; `compute` rented and owned compute; `integrations` acquired research teams (research-linked); `interest`; `principal` loan repayments (not an expense, but cash); `listing` public-company costs. `salaryByRole` gives all eight roles.
- `outflow = Σ categories`; each category has `perWeek` and `share` of outflow. `researchSpend = research + integrations`, `researchShare = researchSpend / outflow`, `researchVsRevenue = researchSpend / revenue` (null without revenue).
- **Runway**: `net < 0 → cash / −net` weeks (`null` when not losing money; 0 when cash ≤ 0). Smoothed pace swaps last week's revenue for the mean of the last `smoothWeeks` of `history.revenue` (needs ≥ 2 samples, else `null`).
- **Hints** (max 2, in order): runway under `ALERTS.money.runwayWeeks` while burning (level `bad`); research spend ≥ `researchVsRevenue` × revenue and `researchShare ≥ ALERTS.money.researchShare` while burning ("Research staff cost $X/wk, Y× your revenue; ship a product or slow hiring", or "and nothing is coming in yet" with no revenue); interest + repayments ≥ `debtVsRevenue` × revenue with debt.
- **UI**: a "Where your money goes" panel at the top of Finance: revenue vs spending bars, each category with $/week and % of spending (tooltips explain the source), net and runway KPIs, hints. Colours use existing theme tokens only (no green).
