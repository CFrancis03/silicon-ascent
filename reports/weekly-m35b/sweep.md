# Weekly sprint sweep

`npm run balance -- --runs 50 --weekly-sweep 0..11 --seed 1 --bots strategy`

12/12 weeks pass. Gate per week: best strategy bot's median score in [700, 2,000], no bot's median > 3× another's, the twists lower the score of the bot best without them ≥ 10.0% (median paired drop per seed ÷ its median without twists; read at ≥ 50 runs per bot). Cells: median score with twists / without.

Lowest best-bot median: week 5 (saas 777, beige-box-1986 · hard · dear-outsourcing).
Highest best-bot median: week 1 (platform 1,269, pocket-2007 · normal · skeleton-crew + crowded-aisle).
4800 games in 825 s wall (2 workers).

| Week | Scenario | Difficulty | Mutators | hardware | platform | saas | moonshot | Twist drop | Spread | Result |
|---:|---|---|---|---:|---:|---:|---:|---:|---:|---|
| 0 | crash-2001 | normal | hacker-season + dear-outsourcing | 439 / 566 | 847 / 998 | 1,228 / 1,395 | 1,041 / 1,270 | 10.9% (saas) | 2.80× | PASS |
| 1 | pocket-2007 | normal | skeleton-crew + crowded-aisle | 522 / 662 | 1,269 / 1,430 | 685 / 864 | 458 / 719 | 13.0% (platform) | 2.77× | PASS |
| 2 | beige-box-1986 | normal | bootstrapped + short-shelf-life | 697 / 820 | 1,083 / 1,087 | 1,127 / 1,249 | 692 / 868 | 10.7% (saas) | 1.63× | PASS |
| 3 | web-1995 | normal | supply-shock + crowded-aisle | 1,127 / 980 | 936 / 974 | 1,255 / 1,475 | 887 / 1,010 | 13.8% (saas) | 1.41× | PASS |
| 4 | garage-1978 | hard | dear-outsourcing | 773 / 1,022 | 1,005 / 905 | 825 / 897 | 341 / 344 | 19.6% (hardware) | 2.95× | PASS |
| 5 | beige-box-1986 | hard | dear-outsourcing | 461 / 714 | 722 / 1,004 | 777 / 1,076 | 518 / 712 | 27.5% (saas) | 1.68× | PASS |
| 6 | garage-1978 | normal | talent-drought + dear-outsourcing | 894 / 1,212 | 1,185 / 1,124 | 875 / 1,209 | 531 / 587 | 24.3% (hardware) | 2.23× | PASS |
| 7 | crash-2001 | hard | crowded-aisle | 424 / 456 | 785 / 823 | 1,043 / 1,194 | 1,021 / 1,067 | 12.4% (saas) | 2.46× | PASS |
| 8 | pocket-2007 | hard | cash-only + dear-outsourcing | 400 / 486 | 983 / 1,295 | 463 / 729 | 378 / 592 | 20.0% (platform) | 2.60× | PASS |
| 9 | web-1995 | hard | dear-outsourcing | 813 / 761 | 683 / 798 | 962 / 1,118 | 693 / 838 | 14.4% (saas) | 1.41× | PASS |
| 10 | beige-box-1986 | normal | leveraged + dear-outsourcing | 576 / 820 | 807 / 1,087 | 913 / 1,249 | 655 / 868 | 26.4% (saas) | 1.59× | PASS |
| 11 | web-1995 | normal | patient-capital + short-shelf-life | 794 / 980 | 783 / 974 | 1,150 / 1,475 | 782 / 1,010 | 21.1% (saas) | 1.47× | PASS |
