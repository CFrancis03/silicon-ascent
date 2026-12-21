# Year-card grade: profitable flat years (#12)

Display only: `ALERTS.hooks.year` is outside `BALANCE`, so the rules hash and replays are unchanged.

Normal, 200 runs per bot, base seed 1, `tools/balance/gradeSpread.ts`: 47,910 graded years from the four strategy
bots and 10,707 from the novice bot. Candidates were re-graded offline on the same yearly figures.

Only the letter bands changed. Weights (0.35 / 0.35 / 0.2 / 0.1), growthRef, marginRef and shareRef are unchanged.

| Knobs | A | B | C | D |
|---|---|---|---|---|
| old | 0.80 | 0.55 | 0.30 | −0.10 |
| new | 0.80 | 0.50 | −0.05 | −0.25 |

| Years | Knobs | A | B | C | D | F |
|---|---|---|---|---|---|---|
| strategy bots | old | 23.9% | 30.5% | 35.1% | 9.1% | 1.5% |
| strategy bots | new | 23.9% | 39.4% | 35.0% | 1.1% | 0.7% |
| novice | old | 20.7% | 15.8% | 27.2% | 27.5% | 8.8% |
| novice | new | 20.7% | 19.0% | 49.6% | 6.5% | 4.2% |
| novice, years 1–8 | old | 7.6% | 22.0% | 18.5% | 28.5% | 23.4% |
| novice, years 1–8 | new | 7.6% | 25.6% | 39.3% | 14.2% | 13.2% |

A year with flat revenue and share and the same rank scores only its profit part (0.35 × margin / 0.5), so it was a D
below a 43% margin. It is now a C. A flat year with a loss of up to about 7% of revenue is also a C.

Trade-offs:
- The strategy bots stay under the 40% cap per letter. The novice bot's C (49.6%) does not.
- D is now rare for the strategy bots.
- No band-only setting keeps both groups under 40% with a C floor at or below 0.
