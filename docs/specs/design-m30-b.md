# M30 part B: pacing (D15, E2, L12, L13)

Source: `reports/playtest-m29.md` "Design questions held for the owner", answered with the lead's defaults
(owner-approved 2026-12-18). Part A (score and money: L2, L3, D6, D8) is `design-m30-a.md`. Rules revision:
`SIM_RULES_REV` 14. Tests: `src/sim/m30PartB.test.ts` (sim) and `tools/balance/bots/contractResearch.test.ts` (bots).

## 1. D15 Contract research: a mid-game cash sink

**Problem.** Hard and Brutal mid games pile up idle cash ($111M → $807M on Brutal, $5.9B → $74B on Hard) because the
only levers that turn cash into growth (researchers, capacity) are rate-limited by the candidate pool.

**Rule.** A standing weekly budget buys research from outside labs, directed by your own research staff. One budget
and one discipline at a time (action `setContractResearch { budget, discipline }`, $/week ≥ 0). From era
`research.contract.minEra` (3). Each week the staff step (after the in-house RP of step 10) computes

```
R    = Σ_d rpRate_d (in-house RP this week, modifiers applied; acquired teams not counted)
p0   = contract.premium × roleBaseSalary.researcher × company.wageIndex × diff.salaryMult × M('salaryCost') / eraProd[era]
S    = era ≥ minEra and R > 0 ? min(budget, max(0, cash)) : 0
RP   = m × R × (1 − exp(−S / (m × R × p0)))          m = contract.maxMult (1)
```

- `p0` is what a skill-50 researcher's RP costs in salary (unitSize cancels), times the premium (1.5): the first
  dollar buys RP at 1.5× an in-house researcher, never cheaper.
- Diminishing returns with a ceiling: the last dollar costs `p0 × exp(S / (m R p0))`, and the labs never add more
  than `m × R` (your own RP again at m = 1). Half the ceiling costs `m R p0 ln 2` (1.39 p0 a point on average), three
  quarters `m R p0 ln 4` (1.85 p0), 95% `3 m R p0` (3.2 p0). The whole budget is paid, so a rich company can pour cash
  in for ever smaller gains: a sink with a bounded payoff.
- Why bounded: a √S rule (the first draft) let a bot with idle billions buy 3–4× its own research; eras 4–6 then all
  arrived at their window minimums and 75% of all RP was bought. Research is the main progression, so the ceiling
  keeps your own lab the thing that scales it.
- The RP is added to `rpRate[discipline]` (so banks, bank caps, ETAs and breakthroughs see it) and shown in
  `rpBreakdown[discipline].contract`. Research modifiers do not multiply it.
- The spend is booked by the finance step as opex (`company.contractResearch.spend`, like marketing: not part of
  `burn`, so event "weeks of burn" prices, covenants and the hiring cost lines do not move). Money lines:
  `contractResearch` (moneyView: booked = last week's spend, committed = what the budget buys next week) and the
  `contractResearch` cash-flow row ("Contract research"), counted in research spend. `weeklyNet` and the auto-rehire
  check subtract it.
- Edge cases: no in-house RP → nothing is bought or paid (the lab needs someone to direct it); cash ≤ 0 → nothing is
  paid; before `minEra` the action only accepts budget 0 (a standing budget set earlier stays idle); a budget above
  cash spends the cash left. Old saves load with budget 0.
- Why it is a choice, not dominant: every RP costs more than hiring, the price climbs exponentially toward the
  ceiling, and the cash it uses is runway and (once public) market cap (excess cash counts in the company value).
- Selector `contractResearchQuote(state, budget?, discipline?, ctx?)`: `{ open, reason, spend, rp, pricePerRp,
  avgPrice, marginalPrice, maxRp, inHouseRp }`. Minimal control: Finance > Contract research (part C polishes it).

**Bots.** Strategy bots set a budget at each quarter close while the runway tier is `grow`, from era `minEra`:
`budget = min(spare / FRAMEWORK.labHorizonWeeks, −ln(1 − labCapFrac) × m R p0)` with `spare = cash −
max(finance.excessCashYears × annual revenue, labReserveWeeks × burn)` (104 weeks, 52 weeks, labCapFrac 0.5: half
the ceiling, 1.39 p0 a point), for the discipline with the most queued RP still to find (`queueNeeds`). Any lower
runway tier sets it to 0 at once; the budget moves only past a 20% deadband. Probes do not use it. The bots' money
model (`moneyOf`) subtracts the spend.

## 2. E2 Era pay level ramps in

**Problem.** Pay, rent and per-head overhead were re-indexed to `wageIndex[era]` the week the era changed: ×1.6 at
era 2 and ×1.5 at era 3 overnight, with the unit-size ramp (×2 at era 3) on top.

**Rule.** The company's pay level `company.wageIndex` moves toward `wageIndex[era]` linearly over
`economy.wageRampWeeks` (52) weeks, from the first week of the new era (the staff step):

```
step   = (wageIndex[era] − wageIndex[era − 1]) / wageRampWeeks
wageIndex′ = min(wageIndex[era], wageIndex + step)      (snaps down at once if above the target)
wageScale  = wageIndex′ × unitSize                      (salaries and asks are re-indexed by its ratio, as before)
```

- Everything that read `wageIndex[era]` for the company now reads `company.wageIndex`: market salaries and asks,
  rent, per-head overhead, office move cost, auto-rehire head cost, the contract research price.
- A run (or scenario) starts at its era's full level; old saves load at their era's full level. An era change in
  the middle of a ramp keeps ramping from where it is (at the new era's step, so it can take a little longer).
  Rivals' abstract prices and content money (`eraScale`: event amounts, funding floors, listing cost) keep the era
  step: they are not the company's payroll.
- Size: unchanged (×1.6, ×1.5, ×1.25, ×1.27, ×1.21). The unit-size part also multiplies output, so the cost per unit
  of output rises only by wageIndex / eraProd (×1.39 at era 2, ×1.33 at era 3, ≤ ×1.12 later); trimming
  `wageIndex` would move every content price (`eraScale`), so it is left to the balance pass.
- Display (`src/sim/eraCosts.ts`): `eraCostRamp` returns `ratio` (what pay, rent and overhead still multiply by,
  unchanged), `step` (the wage part still to come: `wageIndex[era] / company.wageIndex`) and `rampWeeks`. The text
  reads "pay, rent and overhead rise x3.0 in all over about a year: the pay level x1.5 over 52 weeks, and each staff
  seat grows to stand for more people (...)". `eraCostOutlook.runwayAfter` phases the extra
  cost in linearly over `rampWeeks` after the earliest arrival (it was a step): with deficit `d` and extra `X`,
  `D(t) = d t + X t² / (2T)` for t ≤ T, then `(d + X)` a week. `eraChangeNote` reads the ramp from the new state.

## 3. L12 Dominance difficulty knob

**Rule.** `DIFFICULTY[d].dominanceBarMult` (1.0 on every difficulty for now; the balance pass tunes it) scales the
Dominance share bar:

```
dominanceShare = min(1, victory.dominance.share × dominanceBarMult)     (absent → 1)
```

- `victoryBars` returns it (with `dominanceHold`). The victory step (`dominated`, the metric), `victoryReach`
  (Retire) and the Victory panel selector (`victoryPaths` blocker and bar) read it, not `BALANCE` directly.
- The hold (104 weeks), segment count (5) and qualifying size are not scaled.

## 4. L13 Era 5 and 6 dates

**Cause.** Era-5 nodes are found almost only by the player: rivals discovered about 5 of 50 era-5 nodes by 2028 in
the inert run (`probe-garage`), and the strategy bots 10–18. The 5→6 target, 0.37 × 50 = 18.5 nodes (era-6 nodes
count double), is reached by few runs before the 2028 cap. Era 5 was close to its 2018 cap for the same reason
(0.37 × 51 era-4 nodes).

**Rule.** `world.eraTechTarget` 5→6: 0.37 → 0.27 (13.5, so 14 era-5 nodes; era-6 nodes count double). The trigger is
otherwise unchanged: the tech target met inside the window, or the window's last year. 4→5 stays at 0.37: with
contract research (§1) the strategy bots already reach era 5 at 2012–2017 (it was 2014–2018), so lowering it too
would pull era 5 to its 2012 window minimum.

- Measured (Hard, 3 seeds × 4 strategy bots, with contract research): era-5 nodes found by 2025 were 11–16 for the
  hardware, platform and SaaS bots (the AI bot was in era 6 by 2022). At 0.27 their era 6 starts 2022–2026 instead
  of 2028; a run that researches little era-5 tech (or an inert one) still starts era 6 at the 2028 cap.
- 60-run Hard check, seed 1 (median start, strategy bots): era 5 2011–2014, era 6 2021–2023 (cap 2028); the inert
  `probe-garage` still starts era 6 at the cap. The same check with the bots not buying contract research: era 5
  2014–2018 and era 6 2027 for hardware, platform and SaaS (2023 for AI). So era 6 comes before its cap for a company
  that researches hard (in-house plus labs); one that only hires researchers still mostly meets the cap.

## 5. Numbers

| Knob | M29 | M30 B |
| --- | --- | --- |
| `research.contract.minEra` | — | 3 |
| `research.contract.premium` | — | 1.5 |
| `research.contract.maxMult` | — | 1 |
| `economy.wageRampWeeks` | 0 (step) | 52 |
| `DIFFICULTY.*.dominanceBarMult` | — | 1 |
| `world.eraTechTarget` 5→6 | 0.37 | 0.27 |
| Bots `FRAMEWORK.labHorizonWeeks`, `labReserveWeeks`, `labCapFrac`, `labDeadband` | — | 104, 52, 0.5, 0.2 |
