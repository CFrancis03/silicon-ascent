# Weekly challenge sweep

`npm run balance -- --runs 50 --weekly-sweep 0..25 --seed 1 --bots strategy`

26/26 weeks pass. Gate per week: the best strategy bot wins ≥ 15.0%, no bot wins > 85.0%, and the week's own seed gives ≥ 1 win in 10 bot seeds per strategy bot.
Lowest best-bot rate: week 17 (52.0%, beige-box-1986 · hard · legacy-codebase).
Highest single-bot rate: week 0 (moonshot 82.0%, crash-2001 · normal · hostile-market).
6240 games in 5805 s wall (4 workers).

| Week | Scenario | Difficulty | Mutators | hardware | platform | saas | moonshot | Week seed | Result |
|---:|---|---|---|---:|---:|---:|---:|---:|---|
| 0 | crash-2001 | normal | hostile-market | 62.0% | 66.0% | 8.0% | 82.0% | 23/40 | PASS |
| 1 | pocket-2007 | normal | bootstrapped | 40.0% | 40.0% | 2.0% | 78.0% | 13/40 | PASS |
| 2 | beige-box-1986 | normal | hot-money | 58.0% | 70.0% | 36.0% | 74.0% | 28/40 | PASS |
| 3 | web-1995 | normal | skeleton-crew | 70.0% | 80.0% | 34.0% | 68.0% | 26/40 | PASS |
| 4 | garage-1978 | hard | stagflation | 50.0% | 58.0% | 42.0% | 60.0% | 21/40 | PASS |
| 5 | beige-box-1986 | hard | cash-only | 58.0% | 48.0% | 42.0% | 50.0% | 27/40 | PASS |
| 6 | garage-1978 | normal | crunch-culture | 72.0% | 56.0% | 54.0% | 60.0% | 20/40 | PASS |
| 7 | crash-2001 | hard | bad-press | 48.0% | 52.0% | 0.0% | 62.0% | 15/40 | PASS |
| 8 | pocket-2007 | hard | bootstrapped | 36.0% | 34.0% | 0.0% | 58.0% | 15/40 | PASS |
| 9 | web-1995 | hard | bootstrapped | 64.0% | 54.0% | 36.0% | 46.0% | 24/40 | PASS |
| 10 | beige-box-1986 | normal | cash-only + talent-drought | 64.0% | 62.0% | 36.0% | 54.0% | 24/40 | PASS |
| 11 | web-1995 | normal | crunch-culture | 58.0% | 64.0% | 24.0% | 68.0% | 22/40 | PASS |
| 12 | crash-2001 | normal | stagflation | 64.0% | 78.0% | 14.0% | 68.0% | 21/40 | PASS |
| 13 | pocket-2007 | hard | patient-capital + moonshot-mania | 30.0% | 34.0% | 0.0% | 62.0% | 17/40 | PASS |
| 14 | garage-1978 | normal | patient-capital + talent-drought | 70.0% | 64.0% | 48.0% | 62.0% | 26/40 | PASS |
| 15 | web-1995 | hard | bootstrapped | 64.0% | 54.0% | 36.0% | 46.0% | 23/40 | PASS |
| 16 | garage-1978 | normal | patient-capital + hacker-season | 64.0% | 68.0% | 60.0% | 70.0% | 24/40 | PASS |
| 17 | beige-box-1986 | hard | legacy-codebase | 50.0% | 52.0% | 34.0% | 46.0% | 22/40 | PASS |
| 18 | crash-2001 | hard | bootstrapped | 48.0% | 54.0% | 0.0% | 62.0% | 20/40 | PASS |
| 19 | pocket-2007 | normal | leveraged | 48.0% | 36.0% | 2.0% | 76.0% | 20/40 | PASS |
| 20 | beige-box-1986 | hard | bootstrapped | 62.0% | 48.0% | 42.0% | 48.0% | 22/40 | PASS |
| 21 | crash-2001 | hard | moonshot-mania | 46.0% | 54.0% | 2.0% | 64.0% | 20/40 | PASS |
| 22 | garage-1978 | hard | legacy-codebase | 48.0% | 62.0% | 30.0% | 52.0% | 17/40 | PASS |
| 23 | web-1995 | hard | leveraged + moonshot-mania | 56.0% | 54.0% | 30.0% | 68.0% | 28/40 | PASS |
| 24 | pocket-2007 | normal | leveraged + hacker-season | 36.0% | 42.0% | 0.0% | 72.0% | 19/40 | PASS |
| 25 | beige-box-1986 | hard | cash-only | 58.0% | 48.0% | 42.0% | 50.0% | 28/40 | PASS |

Notes (M36, 2026-12-19). The harness writes `weekly-sweep.md`; renamed here to `sweep.md`. The deck is 5 scenarios: per the lead's decisions,
cloud-2016 and frontier-2026 were dropped. With no mutators (24 runs per bot), the platform bot won cloud-2016 87.5% on Normal and 91.7% on Hard, and
it won 92–100% in the screened cloud weeks, whatever the twist. No strategy bot won frontier-2026 at all (0/24 per bot on Normal and Hard, and 0/12 in
each screened week). crash-2001 and pocket-2007 draw only severity 2+ twists on Normal (`BALANCE.weekly.scenarioBudget`); before that,
crash-2001 Normal with patient-capital failed at 88% for the moonshot bot.
