# M29 full-game play-test on the M28 rules: combined summary

Date: 2026-12-17. Three testers played the live build's code (rules hash 38edd17a0c432d99) by hand, in parallel. Full findings, causes, proposed fixes and screenshots are in the three parts:

- **[playtest-m29-early.md](playtest-m29-early.md)**: eras 1–3, findings **E1–E16**, screenshots `playtest-m29/early-*.png`
- **[playtest-m29-mid.md](playtest-m29-mid.md)**: eras 3–5, findings **D1–D15**, screenshots `playtest-m29/mid-*.png`
- **[playtest-m29-late.md](playtest-m29-late.md)**: eras 5–6 and the endgame, findings **L1–L15**, screenshots `playtest-m29/late-*.png`

## Coverage

| Part | Sessions | Difficulty | Eras | Run endings |
|---|---|---|---|---|
| Early | 3 new garage runs plus a layout check | Normal (tutorial on), Hard, Brutal | 1 → 3 | 2 bankruptcies (Brutal 1981, Hard 1999) |
| Mid | 5 bot saves played 660–1,150 weeks each | Normal, Hard, Brutal (Ironman) | 2 → 5 | none (mid game) |
| Late | 4 bot saves played to the end screen plus a layout check | Normal, Hard, Brutal (Ironman) | 5 → 6 | 1 Legacy victory, 1 Retire, 3 timeouts |

Total: 12 play sessions, eras 1–6, all three difficulties, five end screens.

Not covered: a hand-played Market-cap or Dominance victory (both attempts ended otherwise, see L3 and L10), buying a whole rival (never affordable, see D6), seat-based coordination (no screen shows it), the target-segment fallback case.

## How the M28 rules held

- **Hold:** no compute before era 4; device products never throttled; event `users` effects as cash on unit products, with previews matching to the dollar; garage gate; quiet last 8 weeks; any win beats any loss on a difficulty; per-difficulty bars match the rule text; cap table and splits; Retire's value is fair (22 points below playing on).
- **Broken or unclear:**
  - The compute handoff can double the bill, and compute is unexplained (D1–D5).
  - Retire unlocks too late (L1).
  - The era-5 flat-cost floor inverts choices (L4, L5).
  - The researcher default counts work that can't start (E6).
  - Mood-chip wording (D7, L14, E9).

## Ranked findings, all three parts

| Rank | Finding | Severity | Kind | Fix part |
|---|---|---|---|---|
| 1 | D1: researching cloud rents full desired compute, doubling the bill at low fill, unannounced | major | rules bug | A |
| 2 | L1: Retire unlocks ~94 weeks before the end; Dominance counted open at 0 of 5 segments | major | rules bug | A |
| 3 | L4 + L5: era-5/6 flat-cost floor inverts choices; product-scoped events charge company revenue ($73B to keep a $199M/wk product) | major | rules bug | A |
| 4 | D5 + E14: "weeks of burn" event prices include compute ($47M offsite) and are worthless to a frugal garage | major | rules bug | A |
| 5 | E1 + E6: research slot given to a 0-RP item while other banks are full; researcher default counts work that cannot start | major / minor | rules bug | A |
| 6 | D2 + D3 + D4: compute unexplained (throttle silent after the handoff, era-4 cost unannounced and the way out era-locked, margins ignore compute) | major | UI / display | C |
| 7 | L6 + D10 + E8: event text and preview disagree (board pressure, morale, burnout unscaled; roll losses have no $) | major | display bug | B |
| 8 | E5 + D9 + L7: rival offers and retention grants: no previews, equity with no $ value, unnamed tech | major | display bug | B |
| 9 | E4 + L8: launching onto a full ops channel silently starves other products; overcapacity and support shortfalls have no alert | major / minor | UI | C |
| 10 | E2 (display part): era cost jumps unexplained; runway "10+ yr" 80 weeks before bankruptcy | major | display bug | C |
| 11 | E3: tutorial "Design a product" step shows $0 revenue and 0 RP at tick 0 | major | display bug | C |
| 12 | D7 + L14 + E9: mood chip says "Boom … price lower", calls the bust "Mania", repeats itself, mentions only valuations | major / minor | display bug | B |
| 13 | L9 + L10 + E7: no alert for an all-Decline product line, a lost dominated segment, a victory hold starting, or a category ending with the era | minor | UI | C |
| 14 | L11 + E12: acquisition confirm figures wrong or stale; bankrupt rival still shows revenue | minor | display bug | B |
| 15 | D14: research idle for years at speed; alert doesn't pause | minor | UI | C |
| 16 | D11 + D12 + E16: pay-policy log spam; rehire preview ignores event departures | minor | UI | C |
| 17 | E10 + E15 + E13: chance outcomes not reported; "waits for X or Y" misread; flavour text mismatched | minor | display | B |
| 18 | E11: tutorial chooser defaults to Story; coach tip covers nav at 1280 and 1440 | minor | UI bug | C |
| 19 | D13: People chips filter by specialty, not research work | minor | UI | C |
| 20 | L15: smaller polish items | minor | UI | C |

## Design questions held for the owner (not fixed in M29)

- **L2:** the near-miss bonus is 0 when victory bars read 60–84%. What should "furthest toward a win" measure?
- **L3:** no player lever raises market cap; acquisitions, buybacks and events lower it.
- **D6:** no rival is affordable to buy in eras 3–5; a held stake lowers the price unannounced.
- **D8:** equity-for-cash event choices sell stakes 6–56× under value.
- **D15:** Hard and Brutal mid games stagnate with idle cash and few sinks.
- **E2 (rules part):** costs rise 1.6× at era 2 and ~3× over era 3. Is the size right?
- **L12:** Dominance is the rarest path (2 of 24 bot wins) and has no difficulty knob.
- **L13:** eras 5 and 6 arrive at their window cap (era 6 starts 2028.2 in 27 of 30 saves).
