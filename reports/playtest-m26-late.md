# Late-game and endgame play-test, M26 item 1 (eras 4–6 to the end of a run)

Date: 2026-12-14. Branch `m26/playtest-late` (from `release/v1`). Screenshots are in `reports/playtest-m26/late-*.png`. This is the report only: no game code was changed. The mid game (eras 2–3) is covered by the other M26 tester.

## Method

Chromium (Playwright) against the Vite dev server on port 5521, with no leaderboard URL. A small driver on port 5522 kept one browser open between commands. Both were stopped at the end. I played at 1440x900, with checks at 1280x720 and 1920x1080 (deviceScaleFactor 1).

**How I got to the late game:**
- I used bot-built saves (`e2e/lateGame.ts` `buildLateGame` with the `hardware`, `platform`, `saas` and `moonshot` strategy bots) and loaded them through the game's own **Load slot 1** button.
- From there I played by hand for 180 to 550 weeks per session. I made the decisions myself: research queue, research push, product design, retire, price and marketing, salary, M&A, startups, guidance, and every event the first time it appeared.
- Long stretches ran at 4x. A repeat event (mostly the quarterly earnings call) got a fixed answer by title, and I read every new event.

**How I checked findings:**
- For each finding I traced the cause in `src/sim/` (or `src/ui/` where the sim is right and the screen is wrong).
- I checked numbers headlessly with scratch `tsx` scripts against the same saves; nothing was committed. The scripts:
  - a 48-run bot survey: 4 strategy bots × seeds 3, 7, 11, 21, 42, 99 × Normal and Hard
  - marketing estimate vs actual revenue
  - research push what-if
  - Legacy what-if
  - moonshot chance: tree vs sim
  - bot action counts per year
- The perf figures come from the store and `requestAnimationFrame` in the page.

| # | Save (bot / seed / tick) | Difficulty | Played by hand | Era reached | Outcome |
|---|---|---|---|---|---|
| S1 | hardware / 7 / 1400 | Normal | Ticks 1400 → 1945 (2004-11 → 2015-04), about 545 weeks. Stock acquisition of a rival, guidance, salary to market twice, a research push (reverted), a smartphone designed and launched, consoles retired, ops hires, startup buy, 60+ events | Era 4 (Mobile) | Still running at the end of the session. $117B cash, $374B market cap |
| S2 | platform / 42 / 2450 | **Hard** | Ticks 2450 → 2629, about 180 weeks. Retired my own games to push third-party share on my platform | Era 5 → 6 | **Legacy victory**, 2028-05-15. Score 26,107 (52 LP if linked) |
| S3 | moonshot / 7 / 2850 | Normal | Ticks 2850 → 3171, about 320 weeks. Queued AGI, three failed attempts, queued the chance-raising techs and their prerequisites | Era 6 (AI) | **Moonshot (AGI) victory**, 2038-10-11. Score 17,224 (34 LP) |
| S4 | platform / 7 / 3150 | Normal | Ticks 3150 → 3496, about 345 weeks. Startup buy, AGI set as target, events, guidance | Era 6 | **Defeat: time ran out**, 2045-01-02. Market cap $22T of $72T at the end. Score 12,660 |
| S5 | saas / 7 / 3300 | **Hard** | Ticks 3300 → 3496, about 196 weeks. Bought the Creators leader for $10.1T in cash, hyped guidance once (missed), played all events by hand | Era 6 | **Defeat: time ran out**, 2045-01-02, at 85% of the market-cap bar. Score 20,837 |
| S6 | New game from the end screen (garage, 1978) | Normal | A deliberate 21-week bankruptcy to see a **profile-linked** end screen, LP crediting, achievements and the Founder tree | Era 1 | Bankruptcy. +2 LP (two achievements) |

Two victories and two timeout defeats were played by hand. S6 shows the meta loop on a linked run.

Not covered:
- Brutal and Story
- scenario starts (all locked on a fresh profile)
- the leaderboard
- touch input
- a **profile-linked** late-game victory: bot saves count as imported, so S2 and S3 show "would earn" LP only
- a market-cap victory by hand (S5 came closest at 92% of the bar, but never for 13 weeks)
- a Dominance victory by hand

## Findings

Severity: blocker / major / minor / polish. **★ = the top 5, fix these first.** Each finding gives the screen, what the player sees, what confuses them, the real cause, and a proposed fix. Bugs verified headlessly are flagged **[SIM BUG]** (or **[UI BUG]** where the sim is right and the screen computes something else) and are also listed at the end.

### Blocker

#### L1 ★ [UI BUG] "Bench" managers are really running sales, marketing, support and ops. A research push or the designer's default team strips them, and revenue falls 76% with no warning.
- **Screen:** Company / People (summary strip, push panel), product designer (team picker), then the Dashboard. Screenshots `late-01-bench-tooltip.png`, `late-02-designer-team-prechecked.png`.
- **What the player sees:**
  - In S1, the People screen shows "Bench 42", highlighted as a warning. The tooltip says "Engineers, researchers, designers and managers with no team: idle."
  - Cleaning that up is the obvious move. I selected all and pushed to Hardware research. The push preview showed only "eligible, RP now → projected, ramp cost".
  - One week later revenue fell from $255M to $61.8M a week (−76%). The ops function dropped from 1,530 to 307, and debt capacity from 240k to 48k, so the tech-debt ratio jumped from 0.24 to 1.19.
  - Reverting the push restored revenue the next week ($259M).
  - The product designer's default team pre-checks the same 42 "bench" managers (156 of 199 checked). Building a 42-person team took 138 checkbox clicks.
- **Confusion:** the game tells me these people are idle and flags it as a problem. Fixing it wrecks the company, and nothing links cause and effect: the Dashboard shows an ops capacity alert, not "you moved the managers".
- **Cause:** managers with assignment `{kind:'company'}` add coordination to the company team (sales/marketing/support/ops) in `src/sim/systems/staff.ts` (lines 107–143). Ops output feeds fulfilment and `debtCapacity` (line 350). The UI labels every manager on `company` as "Bench" (`src/ui/screens/people/staffLogic.ts:13–20`, `assignment.ts:19`, tooltip in `SummaryStrip.tsx:34`). The push and the designer's default team then treat them as free. The sim is right; the label is wrong.
- **Fix:**
  - Label managers on `company` as "Company (coordination)" and stop counting them as bench or idle.
  - Exclude them from the designer's default team.
  - The push preview should show what the selected people do now: "42 managers coordinate company teams: ops output −80%, revenue at risk ~$190M/wk".
  - Add a Dashboard alert when ops or sales coordination drops sharply after a reassignment, naming the action.

#### L2 ★ [UI BUG] The Tech Tree shows moonshot cost and success chance without the victory penalty: AGI 74% shown, 48% real. Quantum 30% vs 4%, fusion 38% vs 12%.
- **Screen:** Tech Tree, AGI node and side panel. Screenshots `late-03-agi-chance-tree.png`, `late-04-agi-panel.png`.
- **What the player sees:**
  - In S3 the AGI panel read "3.07M RP, success 74%". I queued it, banked the RP and it failed.
  - It then failed twice more, at the 48% the sim actually uses (moonchk on the S3 save: cost 5.37M RP, 48%).
  - Quantum Computing reads 30% (sim: 4%) and fusion 38% (sim: 12%).
  - In S4 the target panel said "cost 3.3M, 55%". The queue said "ETA 59 wk / 2.9 yr" while the side panel said "0 wk".
- **Confusion:** the single most important late-game number is wrong by 26 to 34 points. A player choosing between Moonshot and the other paths is choosing on a fake number. Three failures in a row at "74%" feel rigged.
- **Cause:** `src/ui/screens/techTree/model.ts:48–50` calls `costBreakdown(node, game.research, era, B, diff)` and line 157 calls `moonshotChance(node, game.research)` **without** `balance.victory.moonshot` (`costMult 1.75`, `chanceAdd −0.26`). The sim (`src/sim/systems/research.ts:24`, `V = ctx.balance.victory.moonshot`) and `selectors.ts`/`victorySelectors.ts` do pass it, so the Dashboard's moonshot breakdown is right and the tree is not.
- **Fix:**
  - Pass the victory knobs in `model.ts` (two call sites).
  - Add a test that the tree's cost and chance for every victory moonshot equal the sim's.
  - Make the side-panel ETA use the same queue-aware ETA as the queue row.

### Major

#### L3 ★ The market-cap path is a black box: cash counts at ×sentiment, the tooltip leaves sentiment out, and the value swings ±35% in a quarter with flat revenue
- **Screen:** Dashboard Market cap card and Victory paths, Finance. Screenshots `late-05-mcap-tooltip.png`, `late-06-acquire-confirm-cash.png`, `late-37-hard-era6-dashboard.png`.
- **What the player sees:**
  - The market cap tooltip lists Annual revenue, Revenue multiple, Net cash and Market factor. The rows do not add up to the total:
    - S1: 11.87B × 5.84 + 33.66B = 103B, against a total of $156.2B
    - S5: the rows give $33.3T against $61.9T
  - In S5 (Hard, era 6) I bought the Creators leader for $10.1T in cash to push revenue and dominance. Revenue rose 25% ($33B → $41.5B a week). Market cap fell from $59.8T to $54.3T over nine weeks, then rose to $66.6T eight weeks later with revenue flat.
  - In S1 a stock acquisition moved the share price −18% and then +31% within three weeks. Market cap went from $215B to $115B in a year while revenue grew.
- **Confusion:** "What moves the number I need to hit?" The answer is invisible. Market cap is `(revenue × multiple + net cash) × sentiment`. Every dollar of cash counts ×1.5–1.9, so hoarding is the strongest market-cap play. Any spending (acquisitions, buybacks, event options priced in "weeks of revenue") lowers progress by about twice its cash cost. Sentiment then mean-reverts 2% a week, so a 13-week hold at $72T is mostly about timing earnings beats.
- **Cause:**
  - `src/sim/valuation.ts:47–48`: `fundamental = max(floor, revenue × multiple) + netCash`.
  - `src/sim/systems/finance.ts:318`: `marketCap = fundamental × sentiment`. Sentiment is a random walk with 2% weekly reversion (`balance.ts:655`, `sentimentRevert 0.02`, `stockVol 0.02`).
  - `src/ui/screens/Dashboard.tsx:37–67` (ValuationCard) leaves sentiment out of the rows.
- **Fix:**
  - Add a "Market sentiment ×1.76 (reverts toward ×1.0 about 2%/wk; earnings beats lift it)" row so the tooltip adds up.
  - Show the market-cap victory as "fundamental $33T × sentiment 1.86 = $62T; at sentiment 1.0 you'd need fundamental $72T".
  - Design question: should net cash be multiplied by sentiment? Consider valuing cash at ×1 (`(revenue × multiple) × sentiment + netCash`). That removes the hoarding incentive and makes acquisitions read sensibly.
  - In the acquisition confirm, show "market cap now → expected after".

#### L4 Earnings calls: hype has no number on its penalty (−35% market cap in S5), and the call is the most common interruption of the late game
- **Screen:** Quarterly Earnings Call dialog. Screenshot `late-16-earnings-call.png`.
- **What the player sees:**
  - The guidance options show the street's next-quarter numbers (good, M24 F10 fixed that part).
  - "Hype the outlook" says "sentiment ×1.06, but misses will be punished", with no size. In S5 I hyped at $65.8T. Revenue landed on trend, the combined surprise was "−20% versus expectations", and market cap fell to $42.5T (×0.67) with board pressure +7.9 while I owned under 50%.
  - In S1, 43 of 64 event interruptions in 545 weeks were earnings calls. Bot logs show 6–8 event pauses a year in era 5, and earnings calls are 4 of them.
- **Confusion:** the downside is ×0.67, which outweighs the ×1.06 upside unless revenue is growing more than 10% a quarter. The player can't see that. The "−20%" is a combined revenue + net-income figure that matches neither line.
- **Cause:** `src/sim/systems/finance.ts:157–164`: `s = revMiss + niWeight × niMiss`, `sentiment ×= exp(surpriseK × s)` with `surpriseK 2.0` and clamp 0.5 (`balance.ts:659–660`). The event text is in `src/data/events/finance.ts:117`.
- **Fix:**
  - Add a preview line to each option: "If revenue lands on trend: sentiment ×0.67, market cap ≈ $44T. Needs > +10% growth this quarter to break even."
  - Add a setting (or a default in era 5+) to auto-apply a standing guidance policy ("always guide at trend") and skip the dialog unless results are a big miss or beat.
  - Explain the combined percentage in the event text.

#### L5 ★ A failed moonshot is just a log line: no pause, no dialog. "Paused" really means "not queued".
- **Screen:** Dashboard Victory paths and log, Tech Tree. Screenshots `late-07-moonshot-failed-dash.png`, `late-29-after-win-panel.png`.
- **What the player sees:**
  - In S3 the moonshot breakdown said "Status: paused" at load; AGI simply wasn't queued.
  - After I queued it, AGI failed at ticks 2873, 3000 and 3087. Each failure was one red log line ("Moonshot AGI failed. The team can retry in N weeks"). Progress went 4.1M → 2.2M. Investor and consumer reputation dropped. At 4x the game kept running.
  - The chance-raising techs (Wafer-Scale Integration, Optical Datacenter Interconnects) needed prerequisites the queue did not add.
  - When AGI finally succeeded, the victory text did not name it. After the win the panel read "Moonshot 0%: No victory moonshot started".
  - The moonshot bar tops out at 80% before the roll because the weighting is "80% metric, 20% weeks held".
- **Confusion:** the biggest gamble of the run resolves silently, three times, at 125 ms a week. The player learns about it by scrolling the log.
- **Cause:**
  - `src/sim/systems/research.ts:96–112`: the failure only pushes a `bad` log, and `needsPause` (`src/ui/store.ts`) ignores logs.
  - The status in `src/ui/components/VictoryPanel.tsx:35` is `active ? 'researching' : 'paused'`.
  - The victory text in `ScoreScreen.tsx:42` is generic.
- **Fix:**
  - Auto-pause on a moonshot roll, either way. Show a small dialog: "AGI failed (48% chance). 55% of progress kept; retry in 26 weeks; investor −X, consumer −Y. Techs that raise the chance: …".
  - Say "not queued" instead of "paused", with a Queue button.
  - Offer "Queue with prerequisites" for the chance techs.
  - Name the moonshot in the victory text.
  - Don't weight a moonshot bar by "weeks held" (there is no hold).

#### L6 ★ The late-game lull: the outcome is decided years early, and three of four victory bars keep showing 70–80% for paths that can no longer finish
- **Screen:** Dashboard Victory paths, How to win, Finance board pressure. Screenshots `late-08-lull-dashboard.png`, `late-09-board-pressure.png`, `late-37-hard-era6-dashboard.png`.
- **What the player sees:**
  - S4 (Normal) from tick 3150 (2038) is a big, profitable company with $8.9T cash. Market cap was $17–23T of $72T, Dominance 0 of 5 segments, Legacy 0%, and AGI's path ETA was "9.6 yr (finishes after the run ends)".
  - For the last 345 weeks nothing I could do changed the result. I answered events, the quarter came round, and the bar moved ±5%.
  - In S5 (Hard), by tick 3413 the Legacy hold (156 weeks) and the Dominance hold (104 weeks) could no longer finish before Jan 2045. The bars still read 80% and 78%.
  - The warning ("Even if its conditions were met today, the 104-week hold finishes after the run ends") only appears inside the collapsed "How to win" panel.
  - Board pressure was 62/100 at 74% equity, with the note "the board can only pressure you". Above 50% the system has no teeth.
- **Confusion:**
  - "Am I still playing for anything?" On Normal, a bot-built company that misses all three paths by 2038 has 7 years of waiting left.
  - The only late lever is "win the quarter", which the dialog doesn't quantify (L4).
- **Cause:**
  - Hold lengths (Legacy 156, Dominance 104, market cap 13 weeks) and era gates (5+/6+) in `BALANCE.victory` against the run end at tick 3496.
  - `src/ui/endDate.ts:holdLate` is only rendered in `VictoryGuide.tsx`.
  - Board firing needs equity < 50% (`systems/finance.ts`).
- **Fix:**
  - Grey out a bar with "can't finish before Jan 2045" once its hold can no longer complete.
  - When no path is reachable, offer "Retire now" (end the run as a timeout with the current score and the remaining weeks' wealth projected) so the player isn't stuck idling.
  - Give the late game a stake: e.g. score for the best victory-path percentage reached, or a "near miss" outcome tier.
  - Let board pressure do something above 50% (forced dividend, CEO-replacement vote that costs score).

#### L7 Legacy's strongest lever (retire your own apps on your platform) is invisible, and the Retire confirm says nothing about Legacy
- **Screen:** Dashboard Legacy breakdown, Products → Retire. Screenshots `late-10-legacy-tooltip.png`, `late-11-retire-confirm.png`.
- **What the player sees:**
  - In S2 Legacy read "Third-party revenue 57% of 72%" with no hint what to do.
  - The legacywhatif script showed that retiring my three first-party games on my OS takes Legacy from 48% to **holding** within 26 weeks. The ecosystem rises from $86B to $197B a year, at −20% revenue.
  - I did it by hand and won 156 weeks later. The Retire confirm only lists the lost revenue.
- **Confusion:** the path asks for "72% of hosted revenue earned by other companies". Nothing says your own products on your own platform count *against* you, or which ones they are.
- **Cause:** the Legacy metric in `src/sim/victorySelectors.ts:163` (third-party share of hosted revenue). The Retire confirm (`src/ui/screens/products/ProductDetail.tsx`) has no victory preview.
- **Fix:**
  - Add a Legacy breakdown row: "Your own products on your platforms: game 1, game 2, game 3 ($X/wk, 15 points of third-party share)".
  - The Retire confirm on such a product should show "Legacy third-party share 57% → 72%".

#### L8 Capacity alerts at 140–1,362% can't be fixed under the 400-seat cap and become permanent red noise
- **Screen:** Dashboard alerts, Market capacity strip. Screenshot `late-12-capacity-compute.png`.
- **What the player sees:**
  - S1: Ops at 419–490% and 77% unfilled demand, with about 3 ops candidates in the pool.
  - S2: Support at 1,362% and 85% unfilled demand.
  - S5: Support at 183% and 38% unfilled ("you cannot hire: move staff from research or engineering over").
  - The alert stays for hundreds of weeks. "Unfilled demand is draining your reputation" keeps firing.
- **Confusion:** with every seat used, the only fix is to strip research or products. The alert gives no ratio and no sense of whether that trade is worth it. After a while I stopped reading alerts, and missed real ones (L13).
- **Cause:** ops and support capacity scale per staff row against a demand that grows with the user base. Campus caps headcount at 400 rows. `hw_fulfillment_automation` (×1.35, `src/data/tech/hardware.ts:138`) is the only multiplier I found.
- **Fix:**
  - Late-game capacity techs or outsourcing (pay $/unit to serve demand above capacity).
  - Have the alert quantify the trade: "moving 20 engineers to Support: +$X/wk served, −Y dev pts/wk".
  - Mute or collapse a chronic alert after N weeks with a "known issue" badge.

#### L9 [SIM BUG] Marketing "est. revenue" is off by more than 2x for most late-game products
- **Screen:** product designer Live quote and product marketing panel. Screenshot `late-13-designer-est-revenue.png`.
- **What the player sees:**
  - In S1 the smartphone designer estimated $6.5k a week. "Pocket One" became a 91%-share, $214M/wk hit.
  - The mktcheck script on two saves compared the marketing panel's "est. revenue" with actual revenue:
    - hardware-7 @ 1600: 8 of 14 products off by more than 2x
    - platform-42 @ 2700: 12 of 14 off by more than 2x
    - examples: os 4 shows 10x too much; app store 7 shows 7x too little
- **Confusion:** the only number that justifies a $3M/wk marketing budget is wrong by an order of magnitude, in both directions.
- **Cause:** `src/sim/marketingExplain.ts` `marketingOutlook`: `revenueAt` uses only the **target segment's** pool × share. It ignores the other segments the product sells in, platform and hosted revenue (app stores, OS fees), and unit vs subscription pricing.
- **Fix:** compute the estimate with the same segment loop the market system uses (all segments × attractiveness share × price model), or label it "target segment only".

#### L10 People screen at 4x with 400 staff: 5 weeks/s and 24 fps
- **Screen:** Company / People. Screenshot `late-14-people-1080.png`.
- **What the player sees:**

  | Screen | Real 4x rate (target 8 wk/s) | fps | Step lag p50 |
  |---|---|---|---|
  | Dashboard | 6.9 wk/s | 57 | 36–66 ms |
  | People | **5.0 wk/s** | **24.5** (frame p95 133 ms) | **119–137 ms** |
  | Products | 6.5 wk/s | 45 | 36–66 ms |
  | Market | 6.5 wk/s | 47 | 36–66 ms |
  | Tech Tree | 6.8 wk/s | 47 | 36–66 ms |

  Measured on S2's save at tick 2611 (era 6, Hard, 400 staff). The store tick alone is 2–13 ms.
- **Confusion:** at scale the People screen, where the busywork happens (L11), is the one that stutters.
- **Cause:** the 400-row staff table re-renders every tick (morale, burnout, quit risk and ramp all change weekly).
- **Fix:** virtualise the table, or throttle it to update every 4 weeks while running. Memoise rows on the fields they show.

#### L11 Busywork at scale: salary drift, team picking, rehiring and per-product updates
- **Screen:** People (bulk salary), designer team picker. Screenshots `late-15-bulk-salary.png`, `late-02-designer-team-prechecked.png`.
- **What the player sees:**
  - S1: "set salary to market" twice in 150 weeks for 139 and then 171 underpaid people. S5 opened with the alert again.
  - The bots send about 1,133–1,245 `setSalary` actions a year in era 5, out of about 1,264–1,301 actions in total.
  - A 42-person product team takes 138 clicks (L1).
  - Quits need rehiring row by row. Every live product needs its own update.
- **Confusion:** none of this is strategy. At 400 rows it is chores.
- **Cause:** market rates drift every week (`staff.ts`). There is no standing policy for pay, rehiring or updates.
- **Fix:**
  - Standing policies on People: "keep pay at ≥ 100% of market (auto, +$X/wk)", "auto-replace quits in role".
  - A product-level "auto-update when freshness < N%".
  - A team picker with role/discipline quick-filters and "N engineers, M designers" counters.

#### L12 Acquisitions: confirms show price only, and the list is mostly unbuyable rows
- **Screen:** Finance → Mergers and acquisitions. Screenshots `late-17-acquire-confirm-stock.png`, `late-06-acquire-confirm-cash.png`, `late-18-after-acquisition.png`.
- **What the player sees:**
  - **S5 cash deal:** the confirm said "Pay $10,060,257,303,160 in cash. Their research team joins at $4,007,200/wk". It did not mention:
    - the target's $3.4T cash coming with it (cash fell by $6.7T, not $10.1T)
    - that "1 product shut down"
    - the revenue and segment shares added
    - the effect on market cap (it fell, see L3)
  - **S1 stock deal:** the confirm showed dilution, but not equity after (78.3% → 57.6%) or the control risk at 50%. The acquired revenue then inflated the street's "trend", so guiding conservatively still produced a −23.6% miss the next quarter.
  - About half the rows read "Unavailable: … can't be bought, at any price" or "too large to pay in stock". In S4 every row was unaffordable or blocked.
- **Confusion:** a $10T decision with less preview than hiring an engineer.
- **Cause:** `src/sim/mna.ts` `acquireRivalDeal` (cash in at line 323, product shut-downs). The confirm text is in the Finance M&A panel. Guidance trend comes from last quarter's revenue (`withDefaultGuidance`) without separating acquired revenue.
- **Fix:**
  - Confirm rows: "net cost $6.7T (you take their $3.4T cash)", "+$8.8B/wk revenue, 7 products (1 shut down: …)", "Creators share 18% → ~41%", "equity 78% → 58% (below 50%: board can fire you)", "market cap ≈ −$5T at current sentiment".
  - Collapse unbuyable rivals into one line.
  - Base guidance trend on organic growth for the quarter after an acquisition.

#### L13 [SIM BUG] The timeout defeat screen blames costs for a company making $44B a week, and shows nothing about how close each path came
- **Screen:** Defeat (time ran out). Screenshots `late-19-timeout-defeat.png`, `late-20-hard-timeout-score.png`, `late-21-victory-moonshot.png`, `late-22-victory-legacy.png`.
- **What the player sees:**
  - **S4:** "Spending rose from $2.9B to $8.4B a week; revenue held near $12.3B a week. Costs grew faster than sales could cover. Hiring, rent and marketing add up fast against a thin product line." The header shows $8.9T cash and "Profitable".
  - **S5:** "Spending rose from $5.5B to $65.5B a week". Real spending was about $6B a week; one event charge of about $195B fell in the last four weeks.
  - Neither screen shows the victory paths' final state (S5 finished at 85% of the market-cap bar, with a peak valuation of $74T above the $72T bar, but never for 13 weeks).
  - **Victory screens:** "Garage Computing won in 2028-05-15" while the header says "Final 2028-05-22". The moonshot victory doesn't name AGI.
- **Confusion:** a timeout after building a $60T company reads like a bankruptcy post-mortem.
- **Cause:**
  - `src/sim/moneyView.ts:216–246` `postMortem`: it runs the same "costs grew / sales fell" lines for every defeat reason. "Spending" is revenue − Δcash averaged over 4 weeks, so a one-off event charge reads as a spending surge.
  - `ScoreScreen.tsx:42` uses `outcome.tick` for victories, while the header uses `g.tick` (outcome + 1). M24 F1 fixed this for defeats only.
- **Fix:**
  - For `reason: 'timeout'`, replace the money lines with the victory paths at the end ("Market cap 85% (peak $74T, held 0 of 13 weeks); Legacy 80% (hold could not finish)…").
  - Exclude one-off event charges from "spending", or use the ledger's cost lines.
  - Use one date on victory screens.
  - Name the moonshot.

### Minor

#### L14 Score: a Hard timeout outscores a Normal victory, and winning early barely counts
- **Screen:** Score. Screenshot `late-20-hard-timeout-score.png`.
- **What the player sees:**
  - S5's Hard timeout scored 20,837. S3's Normal victory scored 17,224.
  - The 48-run survey:

    | | Victory score | Timeout score |
    |---|---|---|
    | Normal | 16.3–17.2k | — |
    | Hard | 25–27k | 17–20k |

  - The Speed component was 0 on both timeouts and small on wins, with little difference between a 2028 and a 2038 win.
  - Win rates:

    | Bot | Hard wins | Normal wins |
    |---|---|---|
    | hardware | 4/6 | 2/6 |
    | platform | 5/6 | 2/6 |
    | moonshot | 5/6 | 5/6 |
    | saas | 2/6 (2 bankruptcies around ticks 450–550) | 5/6 |

    So two of the bots win Hard more often than Normal.
- **Cause:** the score weights (outcome 1,500 for a timeout vs a victory's outcome, wealth up to about 7,200, ×1.6 on Hard) in `BALANCE.victory.score` (`src/data/balance.ts:906`). The Normal/Hard gap is likely the board and rival tuning.
- **Fix:** raise the outcome share of a victory, scale Speed so a 2028 win clearly beats a 2038 win, and check the balance harness for Hard ≥ Normal win rates.

#### L15 Updates on products with no team stall at 0% for a year with no Dashboard alert
- **Screen:** Products (product detail). Screenshot `late-25-update-stalled.png`.
- **What the player sees:** in S1 an update on a product whose team I had moved sat at 0% for 73+ weeks. The product page said "ETA stalled"; the Dashboard said nothing.
- **Cause:** updates progress only from the product team's work (`src/sim/systems/development.ts:54–71`). There is no alert for an update with nobody on it.
- **Fix:** add a Dashboard alert "N updates stalled: no team", with a link.

#### L16 Compute "100% short / Hosted services throttled" in era 4, before compute can be bought and with nothing throttled
- **Screen:** Market capacity strip, Dashboard. Screenshot `late-12-capacity-compute.png`.
- **What the player sees:** in S1 (2011, era 4) the alert read "Compute 100% short. Hosted services are throttled. Buy or rent compute. Chronic stockouts are draining consumer reputation". The Finance compute controls didn't exist yet.
- **Cause:** `src/sim/systems/market.ts:276` counts compute demand from the installed base of non-stock categories (e.g. Game `computePerKUser 0.01`). The throttle at line 183 only applies to user-stock products, so the alert fires for demand nothing can serve or throttle.
- **Fix:** gate the compute alert on compute being purchasable and on a throttled product existing, or don't count non-hosted demand.

#### L17 Event costs: flat amounts are shown unscaled, which makes the "flat" option dominant; "users" effects do nothing on unit products; an event opens one week before the run ends
- **Screen:** event dialogs. Screenshots `late-26-short-seller-flat-cost.png`, `late-27-users-on-unit-product.png`.
- **What the player sees:**
  - The text says "Cash −40k" or "−30k" while the bracket shows −$600k, −$4.1M or −$6.6M. That is about 33 event texts, scaled ×15 in era 4.
  - With era-6 revenue of $50B a week, the flat option is free:
    - "Sue for defamation" (×0.97 sentiment for $6.6M) beats "Publish a rebuttal" (3 weeks of revenue for an expected ×0.95)
    - "Fight in court" costs $3.3M against $201B for "Pay the license"
  - "A Retail Chain Wants You" and "Divest" options promise users on unit-sale products and do nothing (M24 F4, still present).
  - "Immigration Rules Tighten" opened at tick 3495, one week before the end.
- **Cause:** `flat × eraScale` in event effects with literal amounts in `src/data/events/*.ts` (e.g. `finance.ts:50`). One event already says "(era-scaled)".
- **Fix:**
  - Render the scaled amount in the text.
  - Scale flat costs by company size (weeks of burn) in eras 5–6.
  - Drop `users` effects for unit products, or convert them to units.
  - Don't queue decisions in the last 4 weeks.

#### L18 Startups are trivially cheap in the late game
- **Screen:** Finance → startups.
- **What the player sees:** in S1, $2.1M for 22.5 RP a week. In S4, $27M for 480 Data RP a week with $8.9T in cash. It is always a yes.
- **Cause:** startup prices in `src/sim/mna.ts` don't scale with the buyer's size or era.
- **Fix:** price startups on RP × era RP value, or cap the number per year.

#### L19 Dominance blocker says "0 of 5" or "4 of 5 segments at 45%+" without naming them
- **Screen:** Dashboard Victory paths. Screenshot `late-28-dominance-detail.png`.
- **What the player sees:** the breakdown is Progress, Condition, Weeks held, Era and Blocker. Which segments count, and which is closest to 45%, is only on the Market screen (Creators 18%, needed 45%).
- **Fix:** list the segments with share vs 45%, and mark segments under 4% of the world market as "doesn't count".

#### L20 A smash hit is labelled "Decline"
- **Screen:** Products. Screenshot `late-30-hit-in-decline.png`.
- **What the player sees:** "Pocket One" at 91% share and $214M a week reads "Decline" (freshness 21%).
- **Cause:** `src/sim/products.ts:lifecycleStage` returns 'decline' whenever freshness < `declineFreshness`, before it looks at share.
- **Fix:** use share trend and revenue trend in the stage, or label it "Ageing (still #1)".

#### L21 The cap table stops at Series A: 72% → 47.5% is unexplained
- **Screen:** Finance cap table. Screenshot `late-31-cap-table.png`.
- **What the player sees:** in S5 the history shows Angel and Series A (equity 72%). Current equity is 47.5%. The IPO and stock deals are missing.
- **Cause:** only `finance.rounds` is rendered. The IPO and stock acquisitions don't append rows.
- **Fix:** append IPO, stock-deal, retention-equity and buyback rows with "equity before → after".

#### L22 1280x720 and 1920x1080 layout
- **Screen:** Market, People. Screenshots `late-32-720-market.png`, `late-33-720-people.png`.
- **What the player sees:**
  - At 1280 the Market leader names truncate ("Halvard &") and the Market and People tables overflow horizontally.
  - Even at 1440 the product detail's attractiveness table cuts off its "Rivals" column.
  - At 1920 the People screen puts office and candidates above the 400-row table, so the table starts below the fold.
- **Fix:** add a tooltip for truncated leader names, a narrower column set below 1400 px, and side-by-side office/candidates at ≥ 1800 px.

### Polish

#### L23 Share price $590k / $250k with no splits
Large numbers in S1/S5 ("$231942.55"). Add 10:1 splits or show market cap first.

#### L24 "Share 0.0%" on a product earning $170M a week
Screenshot `late-34-share-zero.png`. In S1, search 81 shows 0.0% share next to large revenue. I didn't trace the cause; the revenue probably comes from outside the segment pools (ads or hosting). Show "n/a (ad revenue)" or the right share.

#### L25 Coach tips cover the action buttons
Screenshot `late-35-tip-covers-retire.png`. In S2 the tip box sat over the Retire button, so the click hit the tip. Tips should avoid the focused panel's buttons, or be dismissible by Escape.

#### L26 Two dialogs stack (offer banner over event)
Screenshot `late-36-two-dialogs.png`. Both are `role="alertdialog"`. Show one at a time.

#### L27 Small things
- A "Push reverted" message stays on the product team panel.
- Hire buttons are shown at a full campus.
- "Accepts 100%" appears on every late candidate.
- Bot product names ("game 3", "saas app 3") come from the save builder, not the game.

## Meta progression and the next run (S6)

- On a linked run the end screen shows "+2 LP earned. Balance 2 (was 0)", the two new achievements (First Hire, Smoking Crater), "Newly unlocked: nothing", and an "Open the Founder tree" button. Screenshots `late-23-linked-run-achievements.png`, `late-24-founder-tree.png`.
- The flow from end screen → New game → difficulty/scenario/founder loadout is clear. Locked scenarios name the achievement or LP price.
- The scale feels thin for a late-game player. A 26-year Hard victory would earn 52 LP (S2) plus about 10–25 from achievements. That buys about one trait (20–50 LP) or one passive (+3% start cash, −3% rent). The bonuses are capped at 15% in total.
- Only "Visionary" (moonshot cost −6%) touches the late game. The late-game unlock (Last Lab Standing, 2026, from "Moonshot Victory") is a good hook.
- Imported or bot saves earn nothing ("This run is not linked to your profile…"), which is correct. The end screen of an unlinked run hides the achievements section entirely, so it isn't clear what a linked run would have earned.
- Suggested: show "would have earned: Legacy Victory +10, Hard Won +10…" on unlinked runs. Add a "best run" comparison on the score screen (no run timeline or history exists).

## Counts

Blocker 2 (L1–L2), major 11 (L3–L13), minor 9 (L14–L22), polish 5 (L23–L27). 27 findings.

**Top 5 to fix first:**
1. L1: the "Bench" label and push/designer defaults stripping company managers
2. L2: moonshot cost and chance in the tree are missing the victory knobs
3. L3: market cap = (rev × mult + cash) × sentiment, unexplained
4. L5: silent moonshot failure
5. L6: late-game lull and impossible bars

## Real bugs (separate from design work)

1. **L1 [UI BUG]:** `src/ui/screens/people/staffLogic.ts` / `assignment.ts` label managers on `{kind:'company'}` as "Bench/idle". The research push and the designer's default team then pull them off company coordination. Verified headlessly (pushcheck: revenue −76%, restored by revert) and in the browser.
2. **L2 [UI BUG]:** `src/ui/screens/techTree/model.ts:48–50, 157` compute moonshot cost and chance without `balance.victory.moonshot`. Verified headlessly (moonchk):

   | Moonshot | Tree | Sim |
   |---|---|---|
   | AGI cost | 3.07M RP | 5.37M RP |
   | AGI chance | 74% | 48% |
   | Quantum chance | 30% | 4% |
   | Fusion chance | 38% | 12% |

3. **L9 [SIM BUG]:** `src/sim/marketingExplain.ts` `marketingOutlook` estimates revenue from the target segment only. Off by more than 2x for 8/14 and 12/14 products on two late saves.
4. **L13 [SIM BUG]:** `src/sim/moneyView.ts:postMortem` gives the bankruptcy-style cost narrative for timeouts and counts one-off event charges as weekly spending ("spending rose to $65.5B a week" at a $44B/wk profit). Verified from `history.cash` on the S5 end state.
5. **L13 (display):** the victory screen date uses `outcome.tick` while the header uses `g.tick`, one week apart. It is the same mismatch M24 F1 fixed for defeats.
6. **L16 [SIM BUG, alert]:** `src/sim/systems/market.ts:276` counts compute demand for non-hosted installed bases, so "100% short / throttled" fires in era 4 when nothing is throttled and compute can't be bought.

Design questions for the owner (not bugs):
- Should net cash be multiplied by sentiment in market cap (L3)?
- Should board pressure matter above 50% equity (L6)?
- How much should a victory and an early win outscore a Hard timeout (L14)?
- Should there be a late-game "concede / retire now" option when no path can finish (L6)?

## What already works well

- **The Legacy and Moonshot paths are winnable by deliberate play.** In S2 one decision (retire my own games) turned 48% into a win. In S3 the chance-raising techs gave the AGI gamble real choices.
- **"How to win" with the run-end line** ("Run ends Jan 2045 (3.8 yr left) … every hold below has to finish before then") and the per-path late warnings, when the panel is open.
- **The earnings call now shows the street's numbers** for each guidance option (M24 F10).
- **Event dialogs** show before → after for users, awareness, freshness, morale and outage chance, and the real cash cost in brackets.
- **The board-control alert** names the risk and the levers in one line ("buy back shares … about 5% of market cap restores control").
- **Antitrust and "can't be bought" reasons** are stated on each M&A row.
- **The end screen's LP maths** (score × difficulty × scenario / 500) is transparent, and the linked-run achievement list with "+N LP" and "Newly unlocked" closes the loop.
- **The Market screen's top line** ("You lead 4 of 9 segments. Home Users has the most room left") was the quickest way to find the dominance gap.
- **Performance** is fine on every screen except People (L10). The store tick stays under 15 ms with 400 staff and 20 live products.
