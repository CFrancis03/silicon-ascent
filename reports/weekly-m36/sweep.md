# Weekly challenge sweep (final, rules rev 17)

Run on m36/build after M31, M35 and M36 merged, in two halves:
`npm run balance -- --runs 50 --weekly-sweep 0..12 --seed 1 --bots strategy` and `... --weekly-sweep 13..25 ...`.

**26/26 weeks pass.** Gate per week: the best strategy bot wins ≥ 15%, no bot wins > 85%, and the week's own seed gives ≥ 1 win in 10 bot seeds per strategy bot.
Lowest best-bot rate: 52% (weeks 8 and 17). Highest single-bot rate: 84% (platform, weeks 3 and 12).

| Week | Scenario | Difficulty | Mutators | hardware | platform | saas | moonshot | Week seed | Result |
|---:|---|---|---|---:|---:|---:|---:|---:|---|
| 0 | crash-2001 | normal | hostile-market | 50.0% | 78.0% | 14.0% | 76.0% | 23/40 | PASS |
| 1 | pocket-2007 | normal | bootstrapped | 48.0% | 52.0% | 0.0% | 68.0% | 12/40 | PASS |
| 2 | beige-box-1986 | normal | hot-money | 62.0% | 70.0% | 36.0% | 68.0% | 28/40 | PASS |
| 3 | web-1995 | normal | skeleton-crew | 62.0% | 84.0% | 34.0% | 70.0% | 32/40 | PASS |
| 4 | garage-1978 | hard | stagflation | 54.0% | 48.0% | 42.0% | 42.0% | 20/40 | PASS |
| 5 | beige-box-1986 | hard | cash-only | 48.0% | 56.0% | 40.0% | 42.0% | 25/40 | PASS |
| 6 | garage-1978 | normal | crunch-culture | 74.0% | 70.0% | 52.0% | 64.0% | 22/40 | PASS |
| 7 | crash-2001 | hard | bad-press | 60.0% | 42.0% | 2.0% | 66.0% | 10/40 | PASS |
| 8 | pocket-2007 | hard | bootstrapped | 36.0% | 40.0% | 0.0% | 52.0% | 17/40 | PASS |
| 9 | web-1995 | hard | bootstrapped | 62.0% | 34.0% | 26.0% | 48.0% | 22/40 | PASS |
| 10 | beige-box-1986 | normal | cash-only + talent-drought | 62.0% | 62.0% | 38.0% | 62.0% | 25/40 | PASS |
| 11 | web-1995 | normal | crunch-culture | 72.0% | 72.0% | 28.0% | 56.0% | 20/40 | PASS |
| 12 | crash-2001 | normal | stagflation | 62.0% | 84.0% | 4.0% | 70.0% | 21/40 | PASS |
| 13 | pocket-2007 | hard | patient-capital + moonshot-mania | 32.0% | 34.0% | 0.0% | 62.0% | 11/40 | PASS |
| 14 | garage-1978 | normal | patient-capital + talent-drought | 78.0% | 74.0% | 54.0% | 68.0% | 22/40 | PASS |
| 15 | web-1995 | hard | bootstrapped | 62.0% | 34.0% | 26.0% | 48.0% | 24/40 | PASS |
| 16 | garage-1978 | normal | patient-capital + hacker-season | 74.0% | 74.0% | 64.0% | 56.0% | 31/40 | PASS |
| 17 | beige-box-1986 | hard | legacy-codebase | 52.0% | 52.0% | 36.0% | 42.0% | 19/40 | PASS |
| 18 | crash-2001 | hard | bootstrapped | 54.0% | 54.0% | 2.0% | 60.0% | 17/40 | PASS |
| 19 | pocket-2007 | normal | leveraged | 52.0% | 50.0% | 0.0% | 74.0% | 20/40 | PASS |
| 20 | beige-box-1986 | hard | bootstrapped | 48.0% | 56.0% | 40.0% | 42.0% | 19/40 | PASS |
| 21 | crash-2001 | hard | moonshot-mania | 46.0% | 50.0% | 0.0% | 62.0% | 22/40 | PASS |
| 22 | garage-1978 | hard | legacy-codebase | 66.0% | 70.0% | 36.0% | 38.0% | 20/40 | PASS |
| 23 | web-1995 | hard | leveraged + moonshot-mania | 64.0% | 58.0% | 20.0% | 66.0% | 25/40 | PASS |
| 24 | pocket-2007 | normal | leveraged + hacker-season | 42.0% | 46.0% | 4.0% | 76.0% | 18/40 | PASS |
| 25 | beige-box-1986 | hard | cash-only | 48.0% | 56.0% | 40.0% | 42.0% | 20/40 | PASS |

The first sweep (on the pre-M31 rules) is in git history; it also passed 26/26. The deck is 5 scenarios (cloud-2016 too easy, frontier-2026 unwinnable; both dropped per the lead's decisions).
