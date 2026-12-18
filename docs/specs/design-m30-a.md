# M30 part A: score and money (design fixes for the M29 held questions)

Owner-approved 2026-12-18 (the lead's defaults). Source: `reports/playtest-m29.md` "Design questions held for the
owner", L2, L3 (late part) and D6, D8 (mid part). Part B (D15, E2, L12, L13) is `design-m30-b.md`. Every knob below
lives in `src/data/balance.ts`; `SIM_RULES_REV` 13 → 14.

## 1. L2: the near miss measures the best path's progress

**Problem.** The near-miss bonus read `victory.stats.peakLead`: the best weeks-held fraction of a hold, or an active
victory moonshot's progress. A run whose Victory bars read 60–84% all game but never started a hold scored 0, while
the score screen called it "the furthest you got toward a win".

**Rule.** A path's progress is the number its Victory panel bar shows (`progressFrom`, victory.md §3):

- Market Cap, Dominance, Legacy: `0.8 × min(1, metric) + 0.2 × min(1, weeks held / hold)`. The metric part already
  combines the path's requirements the way the panel does: Market Cap is company value / bar (× 0.5 while private),
  Dominance is the mean of `min(1, share / 50%)` over the 5 best qualifying segments, Legacy is the weakest of its
  bars (platform share, ecosystem, device share for Closed Legacy).
- Moonshot: research done / cost of the furthest victory moonshot (the "Research points x of y" fraction its panel
  row shows). Its bar is `0.8 × fraction` because a moonshot has no hold; counting the raw fraction keeps a moonshot
  that reached its roll at ~100%, as the old rule did.

Why these and not the weakest bar across everything or a plain mean: the 80/20 bar is what the player watched all
game, so "the furthest you got" matches the screen; inside a path the weakest-bar (Legacy) and the top-5 mean
(Dominance) are already the panel's own choices, so one bar that reads 77% scores as 77%.

`victory.stats.peakProgress` = the highest progress of any path reached during the run, counted only from the path's
`minEra` (a Dominance metric in era 2 is not a near miss of a path that cannot open), monotone. Then

    nearMiss = nearMissPts × clamp((peakProgress − nearMissFrom) / (1 − nearMissFrom), 0, 1)

for timeout and retired endings only (unchanged). **Knobs:** `victory.score.nearMissPts` 1500 (unchanged, the maximum
at 100%), `victory.score.nearMissFrom` 0.5. **Edge cases:** an old save without `peakProgress` loads it as 0 and it
catches up on the next tick; `nearMissFrom ≥ 1` gives 0; `peakLead` is kept (front-runner pressure and the
achievement read it). The M29 S2 save (bars 65–77%) now scores 450–810 near-miss points instead of 0.

## 2. L3: an investor-relations budget lifts market cap

**Problem.** No player lever raised market cap: acquisitions book revenue at your multiple, buybacks, startups and
event costs remove cash. The Market Cap path was decided by organic growth and macro timing.

**Buybacks checked.** A buyback of `a` re-marks at cash − a with sentiment × `buybackSentiment` (1.01): the value falls
by at most `a` (by `0.75 a` when the cash was excess) and the next finance step re-marks on the same operating value.
Nothing lowers market cap by more than the cash spent, so it is not a bug; a test now pins it (`m30A.test.ts`).

**Rule.** New action `setInvestorRelations { weekly }` (public companies only; 0 stops it). Each finance step:

    spend  = min(weekly, max(0, cash after the week's cash flow))
    x      = spend / max(1, revenueEma)                     (the share of weekly revenue spent)
    target = 1 − exp(−x / refFrac)                          (diminishing returns, 0..1)
    level += (target ≥ level ? rise : decay) × (target − level)
    multiple ×= irAdj = 1 + maxLift × level                 (valuationOf; rivals have no IR, factor 1)

The spend is paid from cash outside the quarter's net income (like loan principal and buybacks), so starting a
programme does not cause an earnings miss: its cost is the cash, which also counts in the market cap. It decays when
you stop (the target is 0). The budget is capped at `maxRevenueFrac` of weekly revenue; while private nothing is
spent and the level decays.

**Knobs** (`finance.investorRelations`): `maxLift` 0.06, `refFrac` 0.02, `rise` 0.04, `decay` 0.04,
`maxRevenueFrac` 0.1. At 2% of revenue the level settles at 63% (multiple +3.8%) in about a year; 4% gives 86%
(+5.2%); the cap is +6%. **Sizing check:** the SaaS (market-cap) bot spends `refFrac` of revenue once public in
era 5+ (one era before the market-cap path opens) with a healthy runway; on 120 Hard runs (seed 1) it won 52.5%
with IR against 50.0% for the same bot without IR (+2.5 points).

**Edge cases:** a negative, non-finite or over-cap budget is rejected; `finance.ir` missing in an old save loads as
`{ weekly: 0, level: 0 }`; `valuationParts.irAdj` missing reads 1.

## 3. D6: weak and mid rivals can be bought; the held stake is shown

**Problem.** Only the Incumbent and the Hardware Titan, the two biggest archetypes, could be bought, and they cost
2–9× a strong player's cash plus credit in eras 3–5. The rivals a player could afford said "can't be bought, at any
price". A held stake cut the price without saying so.

**Rule.**

1. New per-archetype knob `rivals.arch[*].playerAcquirable`: the player may buy the Incumbent, Hardware Titan,
   **Fast Follower and Blitzscaler**. The Open Collective stays unbuyable (a collective has no owners to sell).
   `acquirable` keeps its old meaning for rival-to-rival absorption, so the rival world is unchanged. A distressed
   rival offers itself to the player when it is `playerAcquirable`.
2. **Net price:** a cash deal needs cash ≥ `price − max(0, target's cash)`: the target's cash comes over at the close
   and pays for part of the deal (the deal already booked it; only the affordability check ignored it).
3. Price unchanged otherwise: `valuation × (1 + acqPremium + premiumGrudge × grudge / grudgeMax)`, distress
   discount, × (1 − held stake).
4. Selector data (`acquisitionQuote`, `acquirePreview`): `fullPrice` (before the stake), `stakeDiscount` ($),
   `stake` (fraction held), `cashNeeded` (the net price of a cash deal), `creditRoom` (loans still available),
   `loanNeeded` (borrowing that would make it affordable, 0 if cash covers it, null if even the credit room does not).

**Check.** "Weak or mid" = an active rival at or below the median rival value. "Strong player" = top quartile of
cash + credit room among Hard strategy-bot weeks of that era (4 bots × 8 seeds, every 13 weeks). Share of runs with a
top-quartile week in which such a rival is buyable (not antitrust-blocked, price within cash + credit room):

| era | M29 | M30 |
|---|---|---|
| 3 | 0% | 38% of runs; 80% of runs at some week |
| 4 | 0–7% | 83% |
| 5 | 6–11% | 90% |

Era 3 is limited by availability, not price: the lower half of the field is mostly Open Collectives, and the Fast
Follower often shares a segment past the 70% antitrust line. A premium cut moved era 3 by under 10 points, so the
premiums are unchanged.

## 4. D8: equity-for-cash event choices are priced at the company's value

**Problem.** The bubble, bridge, defensive and angel rounds paid weeks of burn for a fixed slice of equity: 6–56×
under the slice's value at the company's own valuation.

**Rule.** New cash base `valuation`: `value × max(0, finance.valuation)` (the company value: the private mark, or the
market cap). Every event choice that sells equity for cash pays in this base, with `value = stake × priceFrac`:

| event / choice | stake | priceFrac | cash value |
|---|---|---|---|
| angel_cold_call: take the money | 10% | 0.6 | 0.06 |
| angel_cold_call: negotiate (win) | 6% | 1.0 | 0.06 |
| angel_cold_call: smaller check | 2% | 0.9 | 0.018 |
| dotcom_mania: bubble round | 5% | 0.6 | 0.03 |
| dotcom_crash: bridge round | 6% | 0.6 | 0.036 |
| ai_boom_mania: raise at the peak | 5% | 0.6 | 0.03 |
| recession_hits: defensive round | 4% | 0.6 | 0.024 |

The equity a choice sells is still scaled by difficulty severity (up to 1.2 on Hard); the cash is not. So the floor is
on the content: `value / stake ≥ events.stakeSaleMinFair (0.5) × the highest eventSeverityMult`, i.e. priceFrac ≥ 0.6,
and the validator enforces it (`EVENT_STAKE_PRICE`) along with "a choice that sells equity and pays cash pays in the
`valuation` base". The valuation at a bubble peak is the bubble's, so a bubble round is a real temptation, as the
playtest asked. The two boom rounds were first priced at 0.8; on the 60-run Hard sample (seed 1) that lifted
every strategy bot 8-22 pp over the same tree before D8 (AI 65%), and 0.6 brought them back to 52-55%, so all
stake sales sit at the validator floor except the angel's negotiated and small checks. **Text:** the tooltips show the cash as a `{value:N}` token (rendered as the dollar amount) next to
the `{equity:N}` token; the preview's "worth about $X" line for the equity stays.

**Edge cases:** a zero or negative valuation pays 0; the bots' event scorer values equity sold at its fair value
(at least its old flat weight), so a bot sells only when it needs the cash.
