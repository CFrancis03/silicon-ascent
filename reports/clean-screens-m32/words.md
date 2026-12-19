# M32 word counts

Measured by `e2e/wordBudget.spec.ts` (visible words in `#main` at 1280x720; tooltip words from every visible tooltip host).
Baseline = pre-M32 Detailed view (`e2e/wordBaseline.json`).

## Visible words, baseline Detailed -> now Detailed / Simple (early fixture, then late fixture)

| Screen | Early base | Early Detailed | Early Simple | Late base | Late Detailed | Late Simple |
|---|---|---|---|---|---|---|
| Dashboard | 132 | 113 | 56 | 214 | 213 | 82 |
| People | 112 | 112 | 45 | 110 | 110 | 54 |
| Products | 45 | 30 | 17 | 162 | 161 | 70 |
| Tech Tree | 48 | 48 | 22 | 101 | 101 | 41 |
| Market | 152 | 152 | 76 | 178 | 178 | 82 |
| Rivals | 260 | 190 | 95 | 283 | 202 | 123 |
| Finance | 186 | 112 | 58 | 148 | 135 | 43 |
| Events | 99 | 99 | 9 | 163 | 163 | 80 |

Simple is at most 50% of baseline on every screen and fixture.

## Tooltip words (Detailed, all screens)

| Fixture | Before | After | Change |
|---|---|---|---|
| Early | 1880 | 1268 | -33% |
| Late | 3876 | 2288 | -41% |

## Alert text (Dashboard alerts, copyBudget fixtures)

Before 285 words, after 122 (-57%). Every alert is 20 words or fewer.

## Learn text (glossary + screen guides)

Before 1664 words (glossary 1295, guides 369), after 1108 (-33%). Longest glossary entry 19 words (cap 30), longest guide 53 (cap 55).
