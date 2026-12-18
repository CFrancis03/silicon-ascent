# Early-game play-test, M29 item 1 (eras 1–3, 1978 to about 1998)

Date: 2026-12-18. Branch `m29/playtest-early` (from `release/v1` at `7bf7dac`). Screenshots are in `reports/playtest-m29/` (`early-NN-*.png`, plus `early-vp-*` for the viewport check). This is the report only: no game code was changed. Other testers cover the mid game and the endgame. Findings from M24 and M26 are only repeated when they are still present or have come back.

## Method

I used Chromium (Playwright) against the Vite dev server on port 5531, with no leaderboard URL. A small driver on port 5532 kept one browser open between commands, with a persistent profile so autosaves survived. Both were stopped at the end. I played at 1440x900 with deviceScaleFactor 1, and checked the main screens at 1280x720 and 1920x1080.

Every session started as a new **Garage, 1978** run from the title screen (difficulty radio, seed box, **Start company**). Session A used **New game with tutorial**. Things I did by hand:
- designing products, new versions and price changes;
- hiring, assigning and poaching;
- the research queue and doctrines;
- office moves, standing policies (pay floor, auto-rehire), funding (an angel event, a Seed term sheet) and an IPO;
- reading and answering events.

Clicks went through the UI, with one exception. To save clicks I sent some assignments, hires and queue moves through the UI store's `dispatch`, which sends the same action as the button. Virtualised People rows were sometimes off-screen.

Long stretches were advanced with a scratch helper that steps a week at a time. It answers events with a fixed policy: the best cash or awareness option, and never sell equity or lay people off. Each event's full text and previews were logged, and I read the log after every stretch. I read events one by one, and took screenshots, wherever a rule under test was involved: unit-product `users`, garage gating, era events, and rival offers.

I traced each finding to its cause in `src/`, and checked some with scratch `tsx` scripts in the session scratchpad. Those scripts are not committed.

Tester problem, not a game bug: another agent overwrote a shared scratch driver, and my first browser died at tick 745 of Session A. That session's in-memory state and its only autosave profile were lost. Everything after that ran in a private folder with a persistent profile.

| # | Save | Difficulty | Ticks played | Era reached | Outcome |
|---|---|---|---|---|---|
| A | Seed 2901, tutorial on, hardware-leaning (kit computer, keyboard, games, then a PC) | Normal | 0 → 745 (1978-01 → 1992-04-13), by hand with 4x stretches | Era 2 (began 1983-01-10). The world was at 1992 but not yet in era 3 when the session was lost | **Running** when the browser died. IPO 1987 (10% float), $224M cash, $1.19M/wk revenue, 46 staff, Garage PC a capacity-capped hit |
| B | Seed 2902, kit computer only (Game was not yet unlocked) | Brutal (ironman) | 0 → 195 (1981-09-28). By hand to tick 129, then auto-advance with the event policy | Era 1 | **Bankrupt** 1981-09-28 |
| C | Seed 2903, software-leaning (BASIC, DOS, assembler, games, then a business-software and subscription plan) | Hard | 0 → 1131 (1999-09-06). By hand to about tick 460, then 13–26-week auto stretches with my own decisions in between (queue, hires, a sequel, a Seed round) | **Era 3** (began at tick 1043, end of 1997, at the window cap) | **Bankrupt** 1999-09-06, about 90 weeks into era 3 |
| D | Seed 2904, kit computer | Normal | 0 → 28 | Era 1 | Viewport check only (1280x720, 1920x1080) |

About 60 events were read across A and C. Repeats included Rival After Your Star, the Local Paper, Offsite, It Went Viral and Platform Rules.

### M28 rules probed

| Rule | Result |
|---|---|
| Hosted products need no compute before era 4 | **Pass, partly checked.** In eras 1–3 the Finance compute card says "Compute is not available in this era yet (from era 4)", and company compute demand and shortfall stayed 0 through 1999. I could not launch a subscription product in era 3: Annual Maintenance Plans was still being researched when C went bankrupt. |
| Garage events only for small private companies in eras 1–2 | **Gate passes.** No garage event fired after the IPO or in era 3. The flavour text does not fit the upper end of the gate (E13). |
| Event texts show real, difficulty-scaled amounts, including `users` on unit products as cash | **Pass for cash and users.** Retail Chain +15% → +$27k = 0.15 × 26 × $6.9k, and cash moved by exactly that. Recall −$1.5M, supplier −$32.3k and Platform rules −$218.9k all matched. Burnout, morale, reputation and "weeks of" texts are still literal (E8). |
| Target-segment fallback | **Not reached.** I never had a product whose target segment moved on while its category was still sellable. The only case seen was a whole category ending with its era, which falls to null and $0 (E7). |
| New researchers join the discipline with the most queued work | **Works but miscounts.** It counts era-locked and blocked work (E6). |
| Seat-based coordination (losing someone never raises output) | **Not probed.** |
| Staff policies | **Pay floor pass:** preview "+$366/wk", actual +$368, log "Pay policy: 9 raises (+$368/wk)". **Auto-rehire:** the preview ignores event departures (E16). The People strip summary was correct. |
| Market-mood chip and era text | Chip shown in a recession and in the Dot-Com boom. It only talks about valuations (E9). The era 3 event shows ×1.18 on Hard, and the era chip tooltip explains era timing. |

## Findings

Severity: blocker / major / minor. Kind tags: **UI bug**, **display bug**, **rules bug**, **design question**.

### Blocker

None. No session froze and no save broke. The bankruptcies in B and C came from my own play, made worse by E2 and E1.

### Major

#### E1 A research slot goes to a queued item that earns no RP, while other banks sit full
- **Kind:** rules bug. **Where:** Tech Tree queue, Dashboard research card, Dashboard alerts. Screenshots: `early-04-slot-hog-garage.png`, `early-06-design-item-holds-only-slot.png`, `early-09-dashboard-research-zero-rp-slot.png`, `early-10-queue-zero-rp-item-holds-slot.png`.
- **What the player sees:**
  - Session A, garage: the only slot held Homebrew User Groups (Networking, **0.0 RP/wk**) for about a year. Meanwhile the Hardware and Software banks were capped at 130, losing points every week, and Box Art was affordable.
  - Session A, 1992: Operations Research (Data, 0 RP/wk) held a slot the same way.
  - Session C: a design item at 0.5 RP/wk held the only slot while the Software bank sat at 82, more than the cost of the Sprite item behind it ("ETA 73 wk"). ai_text_parser also sat in the queue at 0 progress all game.
  - The alert says "Move a Hardware item up the research queue". In 1980–82 that advice cannot be followed, because every queued Hardware item was era-2-locked.
- **Cause:** `src/sim/systems/research.ts:57-63` fills slots with the first `isStartable` items in queue order. It never checks that the item's discipline earns RP, or that a later item could finish from its full bank. Slots are scarce early: `researchSlotCount` gives 1 + researchers/5.
- **Fix:**
  - When filling slots, skip items whose discipline has rate 0 and an empty bank. Alternatively, rank startable items by "can make progress this week" before queue order.
  - Make the alert say why ("Homebrew User Groups earns 0 RP/wk and holds your only slot") and offer "Move it down".
  - Leave era-locked items out of the "Move a Hardware item up" advice.

#### E2 Era changes raise costs 1.6× overnight and then 3× over era 3, and nothing tells you
- **Kind:** display bug and design question. **Where:** header cash and runway, Dashboard "Fixed costs / week", era event, defeat summary. Screenshots: `early-13-era2-event.png`, `early-14-era2-wage-jump.png`, `early-24-era3-wage-ramp-burn.png`, `early-25-hard-bankrupt-era3.png`.
- **What the player sees:**
  - Session A, 1983-01: fixed costs went from $6.2k to $10k a week overnight, and revenue fell from $79.8k to $68.6k in the same week. The log and the era event ("Stay the course / Retool / Rebrand") do not mention pay.
  - Session C, end of 1997: salaries were $6.4k/wk in 1991. They went to $12.2k at the era 3 change, then kept rising every week to $17.8k a year later, with one person fewer. Rent went $640 → $1,169 → $1,822. Revenue fell 83% in the same week (E7).
  - The runway read "10+ yr" with $1.1M in the bank. About 80 weeks later the company was bankrupt, even after a $498k Seed round.
  - The defeat summary blames "Hiring, rent and marketing", but I hired nobody in that time.
- **Cause:** `src/sim/systems/staff.ts:118-124` re-indexes every salary to `wageIndex[era] × unitSize`. `src/data/balance.ts:91-93` sets wageIndex 1.6 → 2.4 (×1.5) and unitSizeByEra 1 → 2, with `unitSizeLerp` 0.04, so the second doubling arrives over about a year. Rent and opex scale the same way. Revenue does not scale with it for a company whose products and segments are not growing. The only hint in the UI is "(each stands for about 2 people)" on the Dashboard team card.
- **Fix:**
  - Era event: add a line "Pay and rent rise to era-3 levels: about ×1.5 now and ×2 more over the next year (−$X/wk at your size)".
  - Runway: project with the scheduled cost ramp, not today's burn.
  - Defeat summary: name the cost growth that came from the era ("salaries ×2.8 from wage indexing").
  - **Design question:** should a 10-person company really pay for "2 people per seat" without hiring anyone? For a company that stays small, the unitSize rescale works like a hidden tax.

#### E3 The tutorial's "Design a product" step shows $0 revenue and 0 RP everywhere
- **Kind:** display bug. **Where:** New product designer at tick 0 (tutorial and non-tutorial). Screenshot: `early-02-designer-tick0-zero-revenue.png`.
- **What the player sees:**
  - At tick 0 the Live quote shows "Est. revenue / wk $0, week 1 about $0, about $0 after 13 weeks".
  - The marketing preview says "est. revenue then $0/wk".
  - The research line reads "Research 0.0 → 0.0 RP/wk … no RP is lost", and tech ETAs read "no RP".
  - On the same screen, the attractiveness table says "Hobbyists … at typical awareness 5.2% of $113k". Reproduced on Brutal, seed 2902.
  - One week later the same design quotes $345 rising to $2.8k.
  - The very first decision of the game is made against zeros.
- **Cause:** At tick 0 the state has no market pass yet (`last` demand and pools are empty) and `company.rpRate` is all zero. `draftRevenueEstimate` and `liveRevenueEstimate` in `src/sim/estimateSelectors.ts` go through `projectRevenue`, which returns 0. `src/ui/screens/products/Designer.tsx:36-42` (`useSnapshot`) also freezes that snapshot until tick 13. A scratch script confirmed 0 at tick 0 and non-zero at tick 1.
- **Fix:** run the market and staff systems once inside `createGame`, or have the estimator compute pools on demand when `last` is empty. Refresh the Designer snapshot when the tick bucket is 0.

#### E4 Launching a product that shares a full ops channel quietly cuts your other products
- **Kind:** display bug / UI bug. **Where:** Live quote, product detail "Fulfillment: ops channel", Dashboard capacity alert. Screenshots: `early-17-pc-launch-starves-game.png`, `early-21-pc2-successor-quote.png`.
- **What the player sees:**
  - Session A: launching Garage PC dropped Star Raiders II from $151k to $38k/wk, and total revenue from $182k to $118k/wk. The quote only showed the PC's own "$77k".
  - Earlier, the kit and keyboard had run at a fill of 0.57 for months.
  - The PC successor quote said $519k/wk whether I chose better parts or not, because the result was capacity-bound, and the quote did not say so.
  - The PC ran at 20–52% fill for years. Poaching ops every 13 weeks was the only way out. This is the M26 M2 problem, still present in eras 1–2.
- **Cause:** In `src/sim/systems/market.ts` fulfilment shares each channel's capacity pro rata across all products on it. The designer quote (`estimateSelectors.ts`) estimates demand for one product, without the channel cap or the effect on others.
- **Fix:**
  - Add a quote line: "Ops channel at 140% after launch: about −$Y/wk on Star Raiders II, −$Z on Garage Kit".
  - When the estimate is capacity-bound, label it "capped by ops".
  - Keep M26 M2's proposal (a faster ops supply) on the table for the early game.

#### E5 Rival offers in the banner have no effect previews
- **Kind:** display bug. **Where:** OfferBanner (Patent Suit from a Rival, A Rival Is After Your Star). Screenshot: `early-15-rival-offer-crosslicense-no-preview.png`.
- **What the player sees:**
  - "Cross-license" does not say which technology you give away.
  - "Fight" gives no expected cost or odds.
  - "Let them go" does not say how many RP/wk the star takes with them.
  - Every EventModal choice now has a preview line, so these stand out as blind choices.
- **Cause:** `src/ui/components/OfferBanner.tsx` renders the choices from the event text only. It never calls `previewEffect` from `src/sim/eventExplain.ts`, even though eventExplain already renders rival `giveTech` lines (around line 222), and EventModal uses those through `pendingEventPreviews`.
- **Fix:** pass the offer's choices through the same `pendingEventPreviews` path, or a small `offerPreviews` selector, and render the lines under each button.

### Minor

#### E6 New researchers are sent to a discipline whose queued work cannot start
- **Kind:** rules bug. **Where:** People → candidate hire row ("→ Hardware (most queued work: 195 wk)"). Screenshot: `early-07-researcher-default-era-locked.png`.
- **What the player sees:** in 1980–82 every hire was routed to Hardware ("most queued work: 147 / 195 / 405 wk"), while every queued Hardware item was era-2-locked. Software had startable work.
- **Cause:** `src/sim/economy.ts:324-364` (`researchFocus`) adds up `cost − progress` for every queued node, including ones blocked by era or prerequisites.
- **Fix:** count only nodes that `isStartable` now, or will be soon (prerequisites in the queue, era already reached). Otherwise fall through to the product-kind default.

#### E7 Products in a category that ends with the era drop to $0 at the era change, and the screen says "No segment buys this product yet"
- **Kind:** display bug. **Where:** Products → detail → Attractiveness by segment. Screenshot: `early-23-era3-target-gone-basicplus.png`.
- **What the player sees:**
  - Session C: BasicPlus (Hobbyist Software) went from $1.3k/wk to $0 the week era 3 began.
  - The detail pane still offers marketing, price and "Port to host", and says "No segment buys this product yet." The word "yet" is wrong 20 years after launch.
  - Nothing warned before the era change that Hobbyist Software ends with era 2.
  - Company revenue fell from $8.3k to $1.4k/wk that week.
- **Cause:** `src/data/categories.ts:13` sets `eraTo: 2` for `hobby_software`. `categoryInEra` (`src/sim/products.ts:87`) is used by the designer ("Obsolete in this era.", `productSelectors.ts:136`) but not by the live product detail. `common.tsx:26` prints the generic empty text.
- **Fix:**
  - On live products whose category is out of era, say "Hobbyist Software is obsolete in this era: no one buys it. Retire it or replace it."
  - Add an era-preview alert ("At the next era, Hobbyist Software stops selling: $X/wk at risk").

#### E8 Some event effect labels are still literal and not difficulty-scaled
- **Kind:** display bug. **Where:** EventModal. Screenshot: `early-11-shortage-unit-cost-no-dollar.png`.
- **What the player sees:**
  - On Hard the label says "Burnout +6 for all staff" and the preview says "+7.2".
  - "Cash −2 weeks of revenue" has no dollar line of its own, only the net bracket.
  - The "unit cost ×1.3" options give no $ estimate.
  - "Offsite: research −2 weeks" is not previewed.
  - "Lose a manager" does not say who.
  - The counteroffer "+30%" gives no $.
- **Cause:** `src/sim/eventText.ts` `TOKEN_KINDS` covers cash, users, awareness, quality, fresh, equity, mul and add. Burnout, morale, reputation, board, "N weeks of burn/revenue" and research weeks stay as literal text in about 13 event files (for example `src/data/events/garage.ts:61`). `previewEffect` has no unit-cost-to-$ line.
- **Fix:** add tokens for burnout, morale, reputation and weeks-of. Add a "$ per week at current volume" line for unit-cost multipliers, and name the person in staff-loss effects.

#### E9 The market-mood chip only talks about valuations
- **Kind:** display bug. **Where:** header chip and tooltip. Screenshot: `early-22-market-mood-chip.png`.
- **What the player sees:**
  - In the 1991 recession the chip said "Bust ×0.7 … Rounds, IPOs and acquisitions price lower".
  - The same macro state also cut demand (×0.88, with `macroDemand` 0.80 after Hard), added 2 points to loan rates and cut credit ×0.6. None of that is shown, and those are the numbers that matter to a bootstrapped garage.
  - Below 1500 px the chip shows a bare red "×0.7" with no word.
- **Cause:** `src/sim/marketMood.ts` builds the text from `macro.valuation` only.
- **Fix:** add tooltip rows for "Sales demand ×0.88", "Loan rate +2 pts" and "Credit ×0.6". Keep "Bust" or "Boom" visible at narrow widths, or shorten it to an icon plus a word.

#### E10 Chance outcomes of event choices are not reported
- **Kind:** UI bug. **Where:** after the event closes. No screenshot: the outcome only shows up as a log line in Session A, and that browser was lost. The offer that started this chain is in `early-15-rival-offer-crosslicense-no-preview.png`.
- **What the player sees:** I paid 0.5% equity to keep a star, and the star left anyway at the 10% chance. The only record is a log line. There was no toast and no "it failed" message.
- **Cause:** `src/ui/store.ts` has no toast for chance-branch outcomes.
- **Fix:** show a toast or banner with the branch result ("The retention offer failed: Ana left").

#### E11 Tutorial chooser and coach tips get in the way
- **Kind:** UI bug. **Where:** title screen, and the left nav at 1440x900 and 1280x720. Screenshots: `early-01-tutorial-chooser-story.png`, `early-03-coach-offer-covers-nav.png`, `early-27-1280-coach-tip-covers-nav.png`.
- **What the player sees:**
  - With the Normal card selected, **New game with tutorial** opens a chooser that defaults to Story. The run summary flips to "story", and the tooltip covers the radio buttons.
  - In game, the coach stack ("A doctrine is available…", 340×147 px at top-left) sits on top of Dashboard, People, Products and Tech Tree in the nav. At 1280x720 it blocked nav clicks until dismissed.
- **Fix:**
  - Default the chooser to the difficulty already picked.
  - Anchor the coach stack inside the main column, not over the nav, or offset it by the nav width.

#### E12 A bankrupt rival still shows revenue and a valuation
- **Kind:** display bug. **Where:** Rivals. Screenshot: `early-18-rivals-bankrupt-rival-revenue.png`.
- **What the player sees:** Sprinter Digital, dead with 0 products, is listed at $174.4k/wk revenue and $44.9M value.
- **Cause:** `src/sim/systems/rivals.ts:766` `fail()` sets `status: 'dead', products: [], capacity: 0` but keeps `revenue` and `valuation`.
- **Fix:** zero them in `fail()`, or render dead rivals as "Shut down 1985" in the UI.

#### E13 Flavour text does not fit the company it fires for
- **Kind:** design question (content). Screenshots: `early-16-garage-event-office-floor-14M.png`, `early-19-network-effects-no-relevance.png`.
- **What the player sees:**
  - "The Local Paper Sends a Reporter" ("the computer company in the garage") fired for an 18-staff company on an Office Floor with $14M. That is inside the gate: private, 25 staff or fewer, era 2.
  - "An Analyst Downgrades You" says "covered you for three years" less than a year after the IPO.
  - "Network effects" does not say which of my products it affects.
- **Cause:**
  - `src/data/events/garage.ts` uses `GARAGE = [era(1,2), atMost('isPublic',0), atMost('staff',25)]`, with no office or cash condition.
  - `src/data/events/finance.ts:65-67` only checks `isPublic`.
- **Fix:**
  - Add `atMost('officeTier', 1)` to GARAGE, or reword the text.
  - Gate the analyst event on years public, or drop "three years".
  - List the affected products in the network-effects preview (the M26 M18 residual).

#### E14 Event funding offers sized "weeks of burn" are worthless to a frugal garage
- **Kind:** design question. **Where:** "An Angel Investor Calls". No screenshot: the event is random and I only have it in my event logs for C and B. The Session C cap table in `early-25-hard-bankrupt-era3.png`'s run shows "Event: An Angel Investor Calls, week 69, −12.0%".
- **What the player sees:**
  - Session C (1979): "Cash +10 weeks of burn for 12% equity". That came to **$7.5k for 12% of a $2.7M company**, so I sold $321k of equity for $7.5k.
  - Session B: the same event added a few thousand dollars on Brutal.
  - The more careful your spending, the worse the deal.
- **Cause:** the cash amount is scaled by burn (`src/sim/events.ts` `cashBaseAmount`), while the equity is a flat percentage.
- **Fix:** price the offer from valuation (for example 12% × valuation × 0.6) with a burn-based floor, or scale the equity to the cash.

#### E15 "Waits for X or Y" reads as "either", but both are needed, and era locks are ignored
- **Kind:** display bug. **Where:** Dashboard research-stalled alert. Screenshot: `early-28-waits-for-or-era-locked.png` (reproduced on a fresh Normal game, seed 2905, by queuing Open-Architecture Personal Computer).
- **What the player sees:** "… waits for Sixteen-Bit Processors or Disk Operating System, which is not in your queue". Both prerequisites are required (`all`), and both were era-2-locked at the time. It also says "which is not in your queue" in the singular, and it does not mention that Sixteen-Bit Processors cannot start before era 2.
- **Cause:** `src/sim/researchExplain.ts:263` joins unqueued prerequisites with `' or '`.
- **Fix:** join `all`-prerequisites with "and", keep "or" for `any`, and add "(era 2)" for era-locked ones.

#### E16 The auto-rehire preview ignores event departures
- **Kind:** display bug. **Where:** People → Change policies. Screenshot: `early-08-policy-preview.png`.
- **What the player sees:** "Auto-rehire: about 0.0 quits a year at today's morale". In the same stretch I lost 3 people to "A Rival Is After Your Star", "A Star Wants Their Own Company" and the Key Engineer offer.
- **Cause:** `src/ui/screens/people/PolicyPanel.tsx:131` uses morale-driven quits only.
- **Fix:** add an "events took N people in the last year" line, or include the event rate in the estimate.

## What works

- **Unit-product `users` effects are now real cash, and the previews match to the dollar** (`early-05-retail-chain-unit-cash.png`, `early-12-platform-rules-unit-cash.png`). Net brackets include the users cash.
- **Event previews in the modal** are clear: awareness "1.9% → 2.5% (×1.3 of current)" and freshness "points, not a multiplier". The era 3 event shows Hard's ×1.18.
- **Finance screen** is the best screen in the early game. It shows where the money goes, "Research staff cost 4.8x your revenue", the runway in weeks, and a term sheet that explains pre-money against valuation.
- **IPO confirm** shows the first-quarter expectation (`early-20-ipo-confirm.png`). The earnings-call preview is detailed, and "answer the same way" saves clicks.
- **Pay-floor policy**: the preview matches the result to within $2/wk, and the log says what it did.
- **Compute in eras 1–3**: clearly "not available until era 4", with no false shortfall.
- **Doctrine comparison table**, the **era-chip tooltip**, and the **research-idle, bank-full and capacity alerts**. The capacity alert gives $ unfilled and a contract hint.
- **Defeat screen**: explains the score part by part and gives a plain-language cause, though see E2 for the era-cost blind spot.
- **Layout**: no page-level horizontal scroll at 1280x720 or 1920x1080 on Dashboard, Products, People, Finance or Market (`early-vp-1280-dashboard.png`, `early-vp-1280-products.png`, `early-vp-1920-dashboard.png`, `early-vp-1920-company.png`). The M28 header fix holds at 1280.
- **Determinism and saves**: reloading the autosave after a dev-server restart resumed at the last quarter, as expected.

## Not covered

- Seat-based coordination (removing someone from a team and watching output).
- A subscription or hosted product actually launched in era 3.
- A target segment moving on while its category stays sellable.
- Era 3 on Normal: Session A was lost at 1992-04, before the era 3 change.
