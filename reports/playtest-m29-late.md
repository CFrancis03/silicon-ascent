# Late-game and endgame play-test, M29 item 1 (eras 5–6 to the end of a run)

Date: 2026-12-17. Branch `m29/playtest-late` (from `release/v1` at 7bf7dac, rules after M28). Screenshots are in `reports/playtest-m29/late-*.png`. This is the report only: no game code was changed.

## Method

I used Chromium (Playwright) against the Vite dev server on port 5551, with no leaderboard URL. A small driver on port 5552 kept one browser open between commands. Both were stopped at the end. I played at 1440x900 (deviceScaleFactor 1), with checks at 1280x720 and 1920x1080.

**How I got to the late game:**
- I built bot saves with the `buildLateGame` loop from `e2e/lateGame.ts`, copied into a scratch script that also takes a difficulty (the e2e helper always builds Normal). It covered the strategy bots `hardware`, `platform`, `saas` and `moonshot`, seeds 3, 7, 11, 21 and 42, and Normal, Hard and Brutal. That is 60 bot runs to the end, with saves at ticks 2200, 2600 and 3000.
- I loaded each save through the game's own **Load slot 1** button, as `e2e/helpers.ts` does.
- From there I played by hand. That covered:
  - the research queue and targets;
  - fulfilment contracts;
  - standing staff policies;
  - guidance, with a standing answer;
  - a buyback;
  - a cash acquisition of a rival;
  - startup and stock-deal checks;
  - the Retire panel;
  - every event, read the first time it appeared.
- Long stretches ran at 4x. A repeat event got the answer I gave it the first time, matched by title.

**How I checked findings:**
- For each finding I traced the cause in `src/sim/` (or `src/ui/` where the sim is right and the screen is wrong).
- I checked numbers headlessly with scratch `tsx` scripts. None was committed. The scripts:
  - `build` (the 60-run bot survey);
  - `reach`: `victoryReach` and `retireView` every 4 weeks of era 6 for 10 timeout runs (when each path closes, and when Retire unlocks);
  - `eras`: era start dates from `world.eraHistory` on 30 saves.
- In the browser I read state through the store module (`/src/ui/store.ts`) only to confirm figures, never to act.

### Sessions

| # | Save (bot / seed / tick) | Difficulty | Played by hand | Era | Outcome | Score |
|---|---|---|---|---|---|---|
| S1 | saas / 7 / 2600 | Normal | Ticks 2600 → 3402, about 800 weeks. Support contract, pay floor and auto-rehire on, research targets, about 25 distinct events, guidance with a standing answer. I neglected product updates. | 5 → 6 | **Retired** at 2043-03-16, the first week Retire unlocked. I also reloaded a slot-2 save from the same week and played on to the end: **timeout**, 2045-01-02 | Retire 6,764 (13 LP); timeout 6,786 |
| S2 | saas / 3 / 3000 | **Brutal** (ironman) | Ticks 3000 → 3496, about 500 weeks. A buyback in the bust to regain board control (48.4% → 50.9%), research queue, all events, and the Retire preview at 3475 (cancelled) | 6 | **Defeat: time ran out**. Market cap $24.9T of the $30.6T bar (81%) | 14,853 (the Retire preview 21 weeks earlier was 14,868) |
| S3 | moonshot / 11 / 2600 | **Hard** | Ticks 2600 → 2814, about 210 weeks. I aimed for Dominance (3 of 5 segments, Small Business at 49.4%). Events and guidance | 6 | **Legacy victory**, 2031-12-08 (the integrated Legacy hold started at about 2657, unnoticed while I chased Dominance) | 51,496 (102 LP if linked) |
| S4 | saas / 3 / 3000 | **Hard** | Ticks 3000 → 3496, about 500 weeks. I aimed for Market cap. Cash acquisition of Ironclad Semiconductor ($10.8T, revenue +38%), a second acquisition previewed and cancelled, events and guidance | 6 | **Defeat: time ran out**. Market cap $33.7T of $43.7T | 11,463 |
| S5 | saas / 3 / 3000 | Hard | Layout and performance checks at 1280x720 and 1920x1080 (Dashboard, Finance, People, 4x rate) | 6 | — | — |

Two runs reached an end screen by hand-played victory or defeat (S3, S4), plus the S1 Retire and timeout pair and the S2 Brutal timeout.

**Not achieved:** a hand-played **Market-cap** victory and a hand-played **Dominance** victory.
- S4 targeted Market cap from a save whose bot won it at tick 3287. I finished at 77% of the bar. Every lever I could pull moved market cap down or sideways (L3).
- S3 targeted Dominance from a save whose bot won Dominance at 2798. The run ended in a Legacy win first.
- Across the 60-run survey, the bots won 15 Legacy, 7 Market-cap and only 2 Dominance victories (moonshot bot, seed 11, Normal and Hard). No hardware-bot run won Dominance; every hardware win was Legacy (L12).

Not covered: Story, scenario starts, the leaderboard, touch, a profile-linked run (bot saves are imported, so LP shows as "would earn"), and a stock split (no save's share price reached $1,000).

## M28 rules checked

| Rule | Result |
|---|---|
| Score: victory 15,000 + 500 per year early; loss terms at half, capped at 9,000 | **Holds.** The score screens show "Counted at 50% for a loss", the flat outcome and the speed line (late-03, -04, -06, -07). Same-difficulty order holds in every run I saw: Hard win 51,496 against Hard loss 11,463, and Brutal losses 13–17k against Brutal wins 56–62k in the survey. No loss I saw hit the 9,000 cap. The cap is clear when it applies (`capped` row). |
| Retire now | **Works, but appears only about 94 weeks before the end in every timeout run** (L1). The preview is clear and fair: the S1 retire scored 6,764 against a timeout of 6,786. The near-miss bonus was 0 in every run I retired or timed out (L2). |
| No new events in the last 8 weeks | **Holds.** The last events opened at ticks 3484 (S1, S2, S4) and 3481 (S4). Nothing opened from 3488. |
| Per-difficulty bars | **Correct.** Market Cap: Normal $58.1T, Hard $46.5T, Brutal $32.5T before the bank (1.25 / 1 / 0.7 × $46.5T). Legacy hold: Hard 156, Brutal 218 weeks (×1.4). Third-party bar: Normal 71% (74% × 0.96), Hard and Brutal 74%; integrated 65% on Normal. The rule text, the bars, Finish dates and the Retire reach line all agree. **Dominance is the only path with no difficulty scaling** (104 weeks and 50% everywhere); see L12. |
| Cap table / equity log | **Works** (late-15). Every round, the IPO, the buyback and each retention grant has a row with before → after. That made it plain that 18 star-retention grants (−0.5% each) pushed the S2 founder under 50% (L7). |
| Display splits | Not observed: share prices stayed between $53 and $303. |
| Market mood chip | **Shown** in the header and Finance, ×0.61 in the bust and ×1.4 in a boom. The tooltip is wrong in two small ways (L14). |
| Event flat-cost floor and scaled text | The floor applies ("Sue for defamation" $41.2B, "Fight in court" $28.8B: M26 L17 is fixed). It creates new inversions against "weeks of burn" options and product-scoped events (L4, L5). Tokens cover cash, users and multipliers, but not board pressure, morale, burnout or rival demands (L6). |
| Device compute | No alert or throttle on unit products. Compute supply ran above demand in every save (101k / 98k CU in S1). No issue seen. |
| Staff policies at scale | **Work** (late-22). Pay floor 100% raised 69 people (+$574k/wk), then about 1–3 raises a quarter with one log line. Auto-rehire's preview reads "about 0.0 quits a year … +$45.6/wk in fees" (polish, L15). |

## Findings

Severity: blocker / major / minor. Kind: UI bug / display bug / rules bug / design question. **★ = top 5.**

### Major

#### L1 ★ Retire now unlocks only about 94 weeks before the end. Dominance stays "open" with 0 of 5 segments. (rules bug)
- **Where:** Dashboard → How to win → Retire now. Screenshots late-01, late-02.
- **What the player sees:**
  - In S1, from 2028 on, Market cap was out of reach ($23T against $54.6T).
  - At 2043-02 (115 weeks left), Dominance read "0 of 5 segments at 50%+" yet was not marked out of reach.
  - Retire stayed disabled with "A victory path can still finish before the end", without naming the path.
  - It unlocked at tick 3402 (2043-03), 94 weeks before the end.
- **Survey (`reach`, 10 timeout runs: hardware, platform and saas; Normal, Hard and Brutal):**
  - Retire first allowed at 2043.3–2043.5 in **all 10**.
  - The last path to close was Dominance in every run, at end − 97/104 weeks.
  - Moonshot closed at the start of era 6 in every run. Market cap closed between 2028.2 and 2043.2. Legacy closed between 2041.4 and 2042.5.
- **Cause:** `src/sim/retire.ts` `victoryReach` → `hold()` treats Dominance and Legacy as open whenever the full hold fits in the weeks left, whatever the current metric (0 of 5 segments counts as reachable). Dominance has the shortest hold, so it decides the unlock date for every run.
- **Effect:** the M26 L6 lull ("7 years with nothing to play for") is unchanged. Retire only trims the last 1.8 years.
- **Fix:**
  - Make the hold paths metric-aware. A path is open only if the metric is within reach, for example:
    - Dominance: segments within 10 pp of the bar ≥ `V.dominance.segments`;
    - Legacy: the share and third-party gap below a threshold.
  - Or let Retire open in era 6 when no path has been *holding* for N years, with a confirm that names the still-open paths.
  - At least, name the open path in the disabled reason: "Dominance can still finish: 0 of 5 segments now, a 97-week hold fits until Mar 2043."

#### L2 ★ The near-miss bonus is 0 when the bars read 60–84%. The score screen calls it "the furthest you got toward a win: 0%". (design question / display bug)
- **Where:** Retire preview, defeat score screen. Screenshots late-05, late-03, late-06.
- **What the player sees:**
  - S2 (Brutal): market cap at 84% of the bar, Dominance 4 of 5, and the Dashboard bars read 65–77%. The Retire preview showed "+ 0 near miss".
  - S1: 4 of 5 dominance segments at one point and a 60% peak platform share. Near miss 0.
  - S4: near miss 115 (one short Legacy hold).
- **Cause:** `victory.stats.peakLead` = `frontRunnerLead` (`src/sim/systems/victory.ts:530`), the best weeks-held fraction or active moonshot progress. The spec chose this on purpose (holds, not the 80% metric part). But the score text says "the furthest you got toward a win", and the bars the player watched all run are 80% metric.
- **Fix:**
  - Either count a capped share of the metric (e.g. `max(peakLead, 0.5 × peak metric progress)`),
  - or reword it to "best hold reached: 0 of 97 weeks (a path counts only while its condition holds)" and show the peak hold on the victory panel.

#### L3 ★ No player lever moves market cap toward the bar. A +38% revenue acquisition left it at −2%; the bot's win came from compounding, not decisions. (design question)
- **Where:** Finance (M&A, buyback), Dashboard Market cap. Screenshots late-16, late-23, late-27.
- **What the player sees in S4 (Hard, $34.4T of $43.7T at 3351):**
  - **Cash acquisition:** Ironclad for $10.8T. The confirm (now good, M26 L12 fixed) said "Market cap $34.4T now, about $34.6T after". Revenue rose $30B → $41.4B/wk, yet market cap ended at $33.7T 145 weeks later.
  - **A second acquisition:** "$34.4T now, about $29T after".
  - **Buyback:** cash leaves, so the value falls 0.75 × the amount (S2: −$470B).
  - **Startups:** $318–457B for 480 RP/wk.
  - **"Weeks of revenue" event options:** −$40–270B each.
  - The only positive levers are not spending and beating the quarter.
- **Cause:**
  - `valuation.ts`: idle cash above a year of revenue counts ×0.75, so any cash spend costs at most 25% less value than it removes.
  - Acquired revenue enters at "your multiple and sentiment, never as growth", while the growth factor (×1.04) and margin factor (×1.30) of the multiple are diluted by the target's lower margin.
- **Result:** the Market-cap path is decided by organic growth and macro timing. The bot won seed 3 at 3287, and I did not, by having slightly different sentiment draws.
- **Fix (design):**
  - Give the path one active lever with a visible payoff: count acquired revenue's growth for 4 quarters, or let a buyback raise sentiment by its share of market cap.
  - Or add a "Market cap plan" line to the victory panel: "at today's growth +x%/yr you reach $Y by 2045 (needed $43.7T)".

#### L4 ★ The era-5–6 flat-cost floor inverts event choices. "Send one recruiter" costs $9.9B against $1.2B for "Take a full booth"; "Fight" costs more than the settlement. (rules bug)
- **Where:** event dialogs, eras 5–6. Screenshots late-08, late-09, late-12.
- **What the player sees:**
  - Campus Recruiting: "Send one recruiter: Cash −$9.9B" against "Take a full booth: −3 weeks of burn [−$1.2B]".
  - Frontier Model Safety Act: "Lobby: −$52B" against "Full safety program: −10 weeks of burn [−$3.1B]".
  - Rival patent suit: Settle −$17.7B, but "Fight: −$73.2B in fees" (and −2× the demand if you lose).
  - Invoice event: pay "6 weeks of burn [−$2B]".
- **Cause:** B7 (`events.ts:cashBaseAmount`) floors harmful flat cash at `|value| / 20,000 × max(revenue, burn)`, about 1–3 weeks of **revenue**. But "weeks of burn" effects scale with burn only, and late-game burn is tiny: margins were 86–92% in every save ($2.5B burn against $18.5B revenue). So the cheapest-sounding option is now 8–15× dearer than the "big" one. The text gives no hint why.
- **Fix:**
  - Floor "weeks of burn" costs the same way (`max(burn, revenue × k)`).
  - Or apply the floor against burn only (as the narrative implies).
  - Cap a "Fight" fee at the demand it contests.

#### L5 Product-scoped events cost weeks of *company* revenue: $73B to keep one $199M/wk product on a platform. (rules bug)
- **Where:** "The Platform Changes Its Rules", "Prepare for the surge", "Non-exclusive deal". Screenshot late-10.
- **What the player sees:**
  - S1: "Comply: Cash −4 weeks of revenue [−$73.3B]" to keep security suite 1 on a rival's platform. The product earns $199M/wk, so that is 368 weeks of its revenue.
  - The alternative, "users −30%", shows users (123.5M → 86.4M) but not dollars.
  - It recurred 6 times in S1 and S2.
- **Cause:** `rev(-4)` in `src/data/events/market.ts:108` (and :120, :140) is company revenue. The other options act on `{product}`.
- **Fix:**
  - Scale product-scoped revenue effects by that product's revenue (a `prodRev(n)` effect).
  - Show the $/wk of a user loss on user-stock products, as B6 already does for unit products (late-30 shows that preview working).

#### L6 Event text and preview disagree on board pressure, morale, burnout and rival demands. (display bug)
- **Where:** event dialogs. Screenshots late-11, late-12, late-13.
- **What the player sees:**
  - "Board pressure +10" previews "0 → 20" (S2, Brutal). "+8" previews "0 → 16" (S3, Hard). "+8" previews "0 → 5" (S1, Normal).
  - "Morale −3" previews −3.6. "Burnout +10" previews +12.
  - Rival patent suit: "Settle: Cash −$14,715,426,036. [−$17.7B]".
- **Cause:**
  - B10 tokens exist for `cash`, `users`, `mul`, `awareness` and `quality`, but `board()`, morale, burnout and the `{amount}` param are literal text. The effects apply `sev` (difficulty) and `pressureMult` (modifiers × difficulty): `eventExplain.ts:186`, `finance.ts:62`.
  - `{amount}` in `src/data/events/finance.ts:89, 91` is the unscaled param, while `param(-1)` applies severity.
- **Fix:** add `{board:N}`, `{morale:N}`, `{burnout:N}` and `{param}` tokens that render the applied value, and extend the validator's literal-number check to them.

#### L7 Star-retention equity has no dollar value; 18 grants silently pushed a founder under board control. (display bug)
- **Where:** "A Rival Is After Your Star", cap table. Screenshots late-14, late-15.
- **What the player sees:**
  - "Offer retention equity: Founder equity −0.5%; loyalty +40; 90% chance they stay."
  - At an $11.9T market cap that is about $60B for one employee, against "Counter: $254,860 per week".
  - Other equity events show "(x% sold, worth about $912.8B at today's valuation)" (late-26).
  - In the S2 save the cap table shows 18 retention grants (about −9% in all, 13 of them after the IPO) that, with one other event, took the founder from 57.7% to 48.4%, under the 50% line.
- **Cause:** the `founderEquity` preview in `eventExplain.ts` adds the dollar value only for some effect paths (the funding ones). The retention choice does not get it.
- **Fix:**
  - Show "worth about $X at today's valuation" on every founder-equity effect.
  - Warn when it crosses 50%.

### Minor

#### L8 Ops and sales run at 4–7× their load while support is short, and nothing says so. (UI)
- **Where:** Dashboard alerts, Finance fulfilment. Screenshot late-21.
- **What the player sees:**
  - S1: ops in-house $15.2B against a load of $3.3B/wk, sales $25.7B against $4.8B, support $8.8B against $25.8B ($16.2B/wk unfilled).
  - S4/S5: ops $11B against $2.4B, sales $17.4B against $2.5B.
  - The support alert says "hire support staff … the office is full". It never mentions about 100 rows of idle ops and sales staff whose desks are the fix.
  - Only 2 of 24 candidates were support, so the restructure would take months anyway.
- **Cause:** `capacityExplain.ts` alerts only on shortfalls.
- **Fix:**
  - Add "Ops at 22% of capacity (about 70 rows more than needed)" to the shortfall alert's fix line.
  - Bias the candidate pool toward short roles.

#### L9 Neglected products all slide into Decline with no Dashboard warning, and Dominance quietly falls from 4 of 5 to 0. (UI)
- **Where:** Dashboard alerts, Products. Screenshot late-20.
- **What the player sees:**
  - In S1, 13 of 14 products read "Decline" by 2042.
  - Dominance went 4 of 5 → 0 of 5 and revenue fell from $24.6B to $20B/wk.
  - Alerts covered support, pay, idle research and wasted RP, but never "your portfolio is ageing" or "you lost the Enterprise segment lead".
- **Cause:** there is no alert for portfolio freshness or for a lost dominated segment.
- **Fix:** add a Dashboard alert "N live products in Decline (oldest: …): ship a new version", and log or alert when a dominated segment drops under the bar.

#### L10 A victory you are not watching arrives unannounced. (UI)
- **Where:** S3 (Hard), screenshot late-07.
- **What the player sees:**
  - I was chasing Dominance (3 of 5). The run ended in a **Legacy** victory 156 weeks after the integrated Legacy hold began at about tick 2657.
  - Nothing paused or alerted when the hold started, at 25% (when rivals turn aggressive), or at 75%.
- **Cause:** hold starts are not logged or alerted (`systems/victory.ts`).
- **Fix:**
  - Log "Legacy condition met: hold 1 of 156 weeks".
  - Add a one-time pause when any hold passes 50%.
  - Show held weeks on the bar itself.

#### L11 Acquisition confirm: "Adds about $11.6B/wk revenue and 0 products; 8 more would be shut down". "Market cap now" is stale after a deal. The tech count drops unexplained. (display bug)
- **Where:** Finance → M&A. Screenshots late-16, late-17.
- **What the player sees:**
  - After buying Ironclad (product cap reached), the Titanforge confirm promised its full revenue while shutting every product.
  - It still said "Market cap $34.4T now" from before the first deal.
  - Rival rows changed from "61 techs" to "15 techs" and from "47 techs" to "0 techs" right after the deal.
- **Cause:**
  - `src/sim/acquirePreview.ts:71` sums all live product revenue regardless of `productsDropped`.
  - `valueNow` comes from the last tick's valuation.
  - `q.nodes` counts techs you lack, but the label says "techs".
- **Fix:**
  - Count only the moving products' revenue.
  - Say "values update next week" after a deal.
  - Label the count "N techs you lack".

#### L12 Dominance is the rarest path and has no difficulty knob: 2 of 24 bot wins, and none from the hardware bot it was built for. (design question)
- **Where:** survey and How to win (late-05, late-29).
- **What the player sees:**
  - Market Cap and Legacy now scale per difficulty. Dominance reads 50% × 5 segments × 104 weeks on Normal, Hard and Brutal alike.
  - In the 60-run survey: Legacy 15 wins, Market cap 7, **Dominance 2** (both moonshot bot, seed 11).
  - The hardware bot ("aims for Dominance") won only Legacy (5 times).
  - The Dominance breakdown (late-29) is now good: it lists each segment against 50% and marks Hobbyists "doesn't count".
- **Fix:** consider a `dominanceBarMult` (share or hold) per difficulty, and check whether the hardware bot's Legacy wins mean Closed Legacy is easier than Dominance for device makers.

#### L13 Eras 5 and 6 arrive at their window cap: era 6 begins 2028.2 in 27 of 30 saves. (design question)
- **Where:** era transitions (late-28).
- **What the player sees:** era 6 starts 2028-01 in nearly every run (the window max), not near 2025. Era 5 starts at 2018.2 (its max) in 10 of 30. The AI era is 17 years, and Market cap (era 6+) opens 3 years later than the design's 2025.
- **Cause:** item 18 raised `eraTechTarget` for 2→3 and 3→4. Entries 4→5 and 5→6 stayed at 0.37, but the world is now behind, so they bind at `eraWindow` caps (`balance.ts:873, 889`).
- **Fix:** lower the 4→5 and 5→6 targets until the median is about 2015/2025, or accept 2028 and update the GDD dates.

#### L14 Mood chip tooltip: "Episode: The Intelligence Boom" next to "Bust ×0.61", and the Effect row repeats the label. (display bug)
- **Where:** header chip (late-18).
- **Cause:**
  - `marketMood` names the episode, not the phase. The episode's crash phase is shown as "The Intelligence Boom".
  - `MoodChip.tsx:13` strips the first sentence with `/^[^.]*\. /`, which stops at the decimal point in "×0.61". The Effect row then shows the whole sentence again.
- **Fix:**
  - Show "The Intelligence Boom (crash, 53 weeks left)".
  - Split `text` into head and effect in the view, not with a regex.

#### L15 Smaller things
- **Coach tips still cover the research-queue "Queue X first" buttons** (late-19; M26 L25). Three tips stacked in my first era-6 minutes, and clicks failed until I chose "Don't show tips".
- **Buyback confirm:** "raising your equity from 48.40%" doesn't say to what (50.9%) or what it does to market cap (late-23).
- **Auto-rehire preview:** "about 0.0 quits a year … +$45.6/wk in hiring fees" (late-22).
- **Retail chain flavour:** "A large retailer wants to stock cloud infra 1 on every shelf" (cloud infra is not shelf stock).
- **Retire panel in era 6:** a disabled red "Retire now" with the same sentence sits at the foot of How to win for up to 17 years (S3 from 2028). Hide it, or collapse it to one line, until it is close to unlocking.
- **Hosted revenue margins of 86–92%** make cash meaningless in eras 5–6: $5–21T idle, staff 0% of spending. This feeds L3 and L4.
- **People screen at 4x (1920x1080, 392 staff):** 4.2–4.7 weeks/s, against 5.0–6.2 on the Dashboard (M26 L10, about unchanged).
- **1280x720:** the Dashboard's alerts fill the first screen; Victory paths start below the fold (late-24). The header fits with the mood chip.

## What works

- **The score screen** is clear and honest:
  - outcome, wealth, tech, market, speed and near miss, each with its formula;
  - "Counted at 50% for a loss: 50% of 7,188 = 3,594";
  - "a victory is worth 15,000".
  - Any win beats any loss on the same difficulty in every run I saw.
- **The Retire preview and confirm** state the exact score, LP and calm-market stake. Retire is fair: 6,764 against 6,786 for playing out the last 94 weeks.
- **The timeout screen** now lists how close each path got, and the money narrative is sane (M26 L13 fixed). Victory and header dates match.
- **The Market cap tooltip adds up** (sentiment never multiplies cash; idle cash 75% is explained). The victory panel shows "operating value × sentiment needed at today's cash" (M26 L3 mostly fixed).
- **The acquisition confirm** shows net cost after their cash, market cap before and after, segment shares against the antitrust line, and product-cap losses (M26 L12 fixed, apart from L11).
- **Earnings calls** quantify every option and can be answered once for all quarters. With that ticked, era-6 interruptions fell to about one non-routine event every 6–10 weeks.
- **Per-difficulty bars** are consistent across the rule text, the bars, Finish dates and Retire reach.
- **The cap table** finally explains every equity change.
- **Event previews** show before → after for users, awareness, freshness and quality, and B6 turns unit-product user losses into an exact dollar figure.
- **The Dominance breakdown** names every segment against the bar (M26 L19 fixed).
- **Startups are priced by your size** (M26 L18 fixed).
- **Staff policies** do what they say at 400 staff, with one log line a week.

## Counts and top 10

Major 7 (L1–L7), minor 8 (L8–L15). 15 findings.

1. L1: Retire unlocks only about 94 weeks before the end; Dominance counts as reachable at 0 of 5 segments
2. L2: the near-miss bonus is 0 while the bars read 60–84%, and the text calls it "furthest toward a win"
3. L3: no player lever raises market cap; an acquisition, buybacks and events all lower it
4. L4: the era-5–6 flat floor inverts choices ("one recruiter" $9.9B against "full booth" $1.2B; Fight > Settle)
5. L5: product-scoped events cost weeks of company revenue ($73B for a $199M/wk product)
6. L6: event text and preview disagree on board pressure, morale, burnout and rival demands
7. L7: retention equity has no dollar value; 18 grants pushed a founder under 50%
8. L8: ops and sales at 4–7× their load while support is short; no alert says so
9. L9: no alert when the whole portfolio is in Decline or a dominated segment is lost
10. L10: a victory hold starts and completes without any notice
