# Weekly sprint sweep

`npm run balance -- --runs 50 --weekly-sweep 0..23 --seed 1 --bots strategy`

21/24 weeks pass. Gate per week: best strategy bot's median score in [700, 2,000], no bot's median > 3× another's, the twists lower the score of the bot best without them ≥ 10.0% (median paired drop per seed ÷ its median without twists; read at ≥ 50 runs per bot). Cells: median score with twists / without.

Lowest best-bot median: week 23 (saas 782, web-1995 · hard · talent-drought + crowded-aisle).
Highest best-bot median: week 19 (hardware 1,514, pocket-2007 · normal · hacker-season + short-shelf-life).
9600 games in 2223 s wall (2 workers).

| Week | Scenario | Difficulty | Mutators | hardware | platform | saas | moonshot | Twist drop | Spread | Result |
|---:|---|---|---|---:|---:|---:|---:|---:|---:|---|
| 0 | crash-2001 | normal | hacker-season + dear-outsourcing | 561 / 692 | 893 / 1,065 | 1,259 / 1,446 | 1,267 / 1,565 | 16.7% (moonshot) | 2.26× | PASS |
| 1 | pocket-2007 | normal | skeleton-crew + short-shelf-life | 1,158 / 1,487 | 1,002 / 1,393 | 518 / 851 | 869 / 1,398 | 10.3% (hardware) | 2.24× | PASS |
| 2 | beige-box-1986 | normal | hostile-market + short-shelf-life | 800 / 877 | 1,243 / 1,161 | 1,091 / 1,325 | 942 / 979 | 16.8% (saas) | 1.55× | PASS |
| 3 | web-1995 | normal | supply-shock + crowded-aisle | 857 / 1,103 | 912 / 1,002 | 942 / 1,390 | 825 / 1,068 | 28.4% (saas) | 1.14× | PASS |
| 4 | garage-1978 | hard | dear-outsourcing | 918 / 1,140 | 1,009 / 1,050 | 781 / 1,071 | 629 / 1,064 | 23.7% (hardware) | 1.61× | PASS |
| 5 | beige-box-1986 | hard | dear-outsourcing | 505 / 797 | 774 / 1,077 | 820 / 1,125 | 653 / 935 | 24.9% (saas) | 1.63× | PASS |
| 6 | garage-1978 | normal | talent-drought + dear-outsourcing | 1,046 / 1,323 | 997 / 1,403 | 801 / 1,363 | 716 / 1,304 | 25.6% (platform) | 1.46× | PASS |
| 7 | crash-2001 | hard | short-shelf-life | 298 / 479 | 665 / 877 | 886 / 1,262 | 943 / 1,408 | 32.9% (moonshot) | 3.17× | FAIL: medians spread 3.17× > 3× |
| 8 | pocket-2007 | hard | cash-only + short-shelf-life | 450 / 432 | 867 / 1,276 | 428 / 729 | 836 / 738 | 30.1% (platform) | 2.03× | PASS |
| 9 | web-1995 | hard | dear-outsourcing | 824 / 840 | 695 / 792 | 940 / 1,099 | 734 / 954 | 13.5% (saas) | 1.35× | PASS |
| 10 | beige-box-1986 | normal | skeleton-crew + dear-outsourcing | 562 / 877 | 739 / 1,161 | 907 / 1,325 | 795 / 979 | 35.0% (saas) | 1.61× | PASS |
| 11 | web-1995 | normal | patient-capital + short-shelf-life | 818 / 1,103 | 739 / 1,002 | 1,019 / 1,390 | 855 / 1,068 | 25.8% (saas) | 1.38× | PASS |
| 12 | crash-2001 | normal | hacker-season + dear-outsourcing | 561 / 692 | 893 / 1,065 | 1,259 / 1,446 | 1,267 / 1,565 | 16.7% (moonshot) | 2.26× | PASS |
| 13 | pocket-2007 | hard | patient-capital + short-shelf-life | 394 / 432 | 932 / 1,276 | 567 / 729 | 1,009 / 738 | 17.4% (platform) | 2.56× | PASS |
| 14 | garage-1978 | normal | bootstrapped + dear-outsourcing | 1,119 / 1,323 | 1,051 / 1,403 | 1,222 / 1,363 | 1,092 / 1,304 | 21.8% (platform) | 1.16× | PASS |
| 15 | web-1995 | hard | skeleton-crew + dear-outsourcing | 830 / 840 | 641 / 792 | 893 / 1,099 | 781 / 954 | 19.5% (saas) | 1.39× | PASS |
| 16 | garage-1978 | normal | crunch-culture + dear-outsourcing | 1,068 / 1,323 | 930 / 1,403 | 979 / 1,363 | 872 / 1,304 | 23.4% (platform) | 1.23× | PASS |
| 17 | beige-box-1986 | hard | dear-outsourcing | 505 / 797 | 774 / 1,077 | 820 / 1,125 | 653 / 935 | 24.9% (saas) | 1.63× | PASS |
| 18 | crash-2001 | hard | crowded-aisle | 399 / 479 | 796 / 877 | 861 / 1,262 | 1,088 / 1,408 | 25.0% (moonshot) | 2.73× | PASS |
| 19 | pocket-2007 | normal | hacker-season + short-shelf-life | 1,514 / 1,487 | 836 / 1,393 | 550 / 851 | 1,075 / 1,398 | -4.4% (hardware) | 2.76× | FAIL: twists lower hardware's score -4.4% per seed < 10.0% (median 1,487 without them) |
| 20 | beige-box-1986 | hard | founders-ego + dear-outsourcing | 492 / 797 | 713 / 1,077 | 831 / 1,125 | 615 / 935 | 28.8% (saas) | 1.69× | PASS |
| 21 | crash-2001 | hard | short-shelf-life | 298 / 479 | 665 / 877 | 886 / 1,262 | 943 / 1,408 | 32.9% (moonshot) | 3.17× | FAIL: medians spread 3.17× > 3× |
| 22 | garage-1978 | hard | dear-outsourcing | 918 / 1,140 | 1,009 / 1,050 | 781 / 1,071 | 629 / 1,064 | 23.7% (hardware) | 1.61× | PASS |
| 23 | web-1995 | hard | talent-drought + crowded-aisle | 738 / 840 | 704 / 792 | 782 / 1,099 | 631 / 954 | 29.7% (saas) | 1.24× | PASS |
