# M37 grade spread (Normal, 200 runs per strategy bot)

The year-end card's letter grade (docs/specs/hooks-m37.md §3.4, lead decision 6), checked over 200 Normal runs of each
strategy bot (hardware, platform, saas, moonshot; base seed 1): 800 games, 47,054 graded year ends, graded the way the
card grades them (`yearFigures` at each running year end). Target: no letter above 40% of years. Only
`ALERTS.hooks.year` may change (display-only, outside the rules hash; replay goldens unchanged).

Made with `npx tsx tools/balance/gradeSpread.ts --runs 200 --workers 2 --difficulty normal` (56 min on 2 workers on a
shared machine). The raw yearly figures were kept, so the knobs were retuned offline on the same 47,054 years.

## Spec knobs (as written): fails

`growthRef 0.3, marginRef 0.15, shareRef 0.25, weights 0.35/0.35/0.2/0.1, bands A 0.55 / B 0.25 / C −0.05 / D −0.4`

| Bots | Years | A | B | C | D | F |
|---|---|---|---|---|---|---|
| all | 47054 | **57.6%** | 35.1% | 5.5% | 1.6% | 0.2% |
| hardware | 11258 | 50.5% | 40.3% | 8.4% | 0.8% | 0.0% |
| platform | 11623 | 54.9% | 38.8% | 3.8% | 2.6% | 0.0% |
| saas | 12688 | 60.9% | 32.6% | 4.5% | 1.6% | 0.4% |
| moonshot | 11485 | 63.8% | 29.2% | 5.5% | 1.3% | 0.2% |

Why: the bots' yearly margins run high (profit / revenue percentiles 10/25/50/75/90: 0.46 / 0.59 / 0.76 / 0.82 / 0.87),
so with a 15% margin reference the profit part was +1 in 98% of years. That is a free 0.35 on every score. Revenue growth
(median +21%, p90 +92%) and share change (median 0) spread well with the spec's refs, so those stay.

## Shipped knobs: passes

`marginRef 0.5` (was 0.15) and `bands A 0.8 / B 0.55 / C 0.3 / D −0.1` (were 0.55 / 0.25 / −0.05 / −0.4).
growthRef, shareRef, weights and minWeeks are unchanged.

| Bots | Years | A | B | C | D | F |
|---|---|---|---|---|---|---|
| all | 47054 | 24.5% | 32.5% | 33.2% | 8.4% | 1.5% |
| hardware | 11258 | 21.0% | 27.9% | 36.3% | 13.9% | 0.9% |
| platform | 11623 | 22.3% | 32.3% | 35.9% | 7.3% | 2.2% |
| saas | 12688 | 25.7% | 34.9% | 32.3% | 5.4% | 1.7% |
| moonshot | 11485 | 28.6% | 34.4% | 28.5% | 7.2% | 1.3% |

Max letter share 33.2% (C); every bot is under 40% on its own too. Years 1–8 only: A 23.4 / B 25.5 / C 16.2 / D 23.5 /
F 11.3 (early years lose money more often).

What typical years now read as (score, letter):

| Year | Spec knobs | Shipped |
|---|---|---|
| +30% revenue, 50% margin, share +25%, up a rank | 1.00 A | 1.00 A |
| +15% revenue, 50% margin, share +5% | 0.56 A | 0.56 B |
| +5% revenue, 40% margin, flat share | 0.41 B | 0.34 C |
| Flat revenue, 20% margin | 0.35 B | 0.14 D |
| −10% revenue, 20% margin, share −10% | 0.15 C | −0.06 D |
| +10% revenue, −10% margin | −0.12 D | 0.05 D |
| −30% revenue, −20% margin, share −30%, down a rank | −1.00 F | −0.79 F |

Candidates with D at 0 fitted the bots' spread a little closer but made any slightly negative year an F (16–19% F in
years 1–8); D −0.1 keeps F for real slides. The unit tests pin the spec's worked cases to the spec knobs (the formula) and
check the shipped bands separately.

## Novice bot (spec §6 also names novice runs)

200 Normal runs of the novice bot, shipped knobs, same seed: 11,881 graded years.

| Bots | Years | A | B | C | D | F |
|---|---|---|---|---|---|---|
| novice | 11881 | 20.9% | 13.6% | 31.4% | 25.2% | 9.0% |

Max letter share 31.4% (C). Weaker play lands lower (D + F 34% against 10% for the strategy bots), as it should.
