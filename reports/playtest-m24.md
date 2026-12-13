# New-player play-test, M24 item 1 ("why did that happen?")

Date: 2026-12-13. Branch `m24/playtest` (from `release/v1`, the live build). Screenshots are in `reports/playtest-m24/`. This is the report only: no game code was changed.

## Method

Chromium (Playwright) against the Vite dev server on port 5501, with no leaderboard URL (as on GitHub Pages), at 1440x900. A small driver on port 5502 kept one browser open between commands. Both were stopped at the end. All runs were on Normal from the 1978 garage start, played as someone who has not read the design doc. Before and after each decision I wrote down what changed on screen and whether the game said why. For each candidate finding I then traced the cause in `src/sim/`, using headless scripts or the dev store's state where needed (scratch only, not committed).

| # | Session | Seed | Played | Reached |
|---|---|---|---|---|
| S1 | **With the tutorial** (chapter 1 in full, chapter 2 step by step) | 2424 | 1978-01 to 1980-12, about 160 weeks by hand | Era 1. 6 then 9 staff, 2 products, an update, an angel round, a loan, a seed round, an office move, 6 events |
| S2 | **Without the tutorial** | 77 | 1978-01 to 1980-04, 119 weeks | Era 1. **Went bankrupt** (see F1) |
| S3 | **Pushed as far as I could** by hand | 5150 | 1978-01 to 1983-09, about 300 weeks | **Era 2** (1983-01). 31 staff, a hit Game, an OS, a seed round |
| S3b | S3 carried into the late game on bot-played saves (the M19 method: `e2e/lateGame.ts` strategy bots, loaded through the game's own **Load slot** button), then played by hand | hardware/11 @ tick 1450, platform/7 @ 2600, moonshot/11 @ 3000 | 8 to 15 weeks on each, across quarter closes, earnings calls, events, M&A, a moonshot | **Era 4** (2005), **era 5** (2027), **era 6** (2035) |

I made every early-game decision by hand: hires, research queue, product design (category, parts, quality, mode, price, marketing, team, host), price and marketing changes, an update, a new version, angel and seed rounds, a loan, office moves, reassignments, a research push, bulk salary changes and about 25 events. In long stretches I advanced time with `.`. Events were still read one by one, but repeat events got a fixed answer by title. To save clicks in S3, I queued about 20 era-1 techs in one go through the UI store's `dispatch`, which sends the same action as the Queue button.

Not covered: Story, Hard and Brutal; scenario starts; touch input; the leaderboard.

## Findings

Severity: blocker / major / minor / polish. **★ = the top 5, fix these first.** Each finding gives the screen, what the player sees, what confuses them, the real cause in the sim, and a proposed fix. Real sim bugs are flagged **[SIM BUG]** and also listed at the end.

### Blocker

#### F1 ★ The game does not pause when cash runs out. You can go bankrupt at 4x before you can react, and the defeat screen does not say why.
- **Screen:** any screen at speed, then the Defeat screen. Screenshot `03-bankrupt-defeat.png`.
- **What the player sees:** in S2 I hired two engineers and moved office (week 95). Runway fell from "Profitable" to about 18 weeks. Cash went down in a straight line, then negative, and four weeks later the run ended. Only events stop the clock, so nothing interrupted the run. The defeat screen says "Bankruptcy: cash stayed at or below zero too long. The run ended on 1980-04-07", while the header says "Final 1980-04-14".
- **Confusion:** at 4x a week is 125 ms. The whole four-week countdown takes half a second and an 18-week runway takes about 2 s. A newcomer never sees the red "Out of cash: bankruptcy in N weeks" alert. Afterwards they cannot tell what went wrong: spending had risen from about $1.8k to $3k a week, and revenue had dropped from about $2.6k to $1.5k after a rival price war (F7).
- **Cause:** `src/ui/store.ts:needsPause` returns true only for a pending event or a finished game. The bankruptcy countdown (`src/sim/selectors.ts:dashboardAlerts`, id `bankrupt`, `BALANCE.economy.bankruptWeeks` = 4) and the runway alerts never pause. `TICK_MS` is `{1: 500, 2: 250, 4: 125}`.
- **Fix:** auto-pause, with a toast saying why, the first week that (a) cash goes to zero or below (the bankruptcy countdown starts), and (b) runway first drops below `alertRunwayWeeks`. Add a setting to turn this off. On the defeat screen, add a three-line post-mortem from `history.cash`/`history.revenue`, for example: "Cash ran out in 24 weeks. Spending rose from $1.8k to $3k a week (2 hires, office move, week 95). Revenue fell from $2.6k to $1.5k a week (Consolidated price war, week 65)." Also make the defeat date match the header.

### Major

#### F2 ★ Runway and burn ignore your decisions until next week, and three screens give three different answers about money
- **Screen:** header, Dashboard (Burn and Runway cards), Finance "Where your money goes". Screenshots `01-hire-runway-before.png`, `02-hire-runway-week-after.png`, `04-runway-header-vs-money-panel.png`, `05-dashboard-burn-net.png`.
- **What the player sees:**
  - Hiring three people leaves the header at "8.3 yr" runway. One week later it reads "3.6 yr", with no note.
  - In S1 the first hire left "9.3 yr". It became "76 wk" a week later.
  - "Runway: Profitable" stays on after hires that already make the company lose money.
  - On the Finance screen with a loan, the **header says 4.2 yr and the money panel right below it says 3.2 yr**.
  - The Dashboard says "Weekly burn $376 / Net -$455", which reads as spending less than you lose even though revenue is +$242. Burn leaves out marketing and product costs.
  - "Debt ratio 0%" sits under Revenue / week while the player has $43k of loans. That figure is the *tech* debt ratio.
- **Confusion:** this is the owner's "always lost on money" problem, still present outside the new panel. A decision never shows its cost. The jump comes a week later and looks random.
- **Cause:** `src/sim/economy.ts:weeklyNet` / `runwayWeeks` (used by `selectors.ts:runwayWeeks`, the header, the Dashboard and `dashboardAlerts`) use *last week's* revenue − COGS − marketing − `burn.total`. That leaves out loan principal and interest, which `src/sim/cashFlow.ts:cashFlow` includes. Hiring, office moves and marketing changes only enter `company.burn` at the next tick. **[SIM BUG]**: the runway selector the alerts use leaves out loan repayments and interest, so a company whose cash is falling can still show "Profitable" (display/selector only, no rules change).
- **Fix:** use one "net per week" figure everywhere, `cashFlow`'s, including loans. Add a "committed" projection (current salaries + rent + marketing budgets) so the header and runway update the moment you hire, move or change a budget. Show the change briefly ("Runway 8.4 yr → 3.6 yr: +$962/wk salaries"). The Hire button tooltip should read "+$374/wk, fee $1,496 now, runway 8.4 yr → 6.1 yr". Rename the Dashboard card "Fixed costs (salaries, rent, compute)", or show "All spending" as in Finance. Relabel "Debt ratio" to "Tech debt".

#### F3 ★ Research queue items "waiting" with no reason, while banked RP sits idle and is later lost
- **Screen:** Tech Tree, research queue and side panel. Screenshots `11-queue-waiting-with-bank.png`, `12-queue-nobody-researching.png`.
- **What the player sees:**
  - In S1 (1980) five of six queued techs say "waiting". The Hardware bank holds **100.4 RP**, enough to buy "Punched Paper Tape" (13 RP) and "Dense DRAM" (18 RP) at once. Only the software project advances.
  - In S1 and S2 the tutorial's first product pulled every engineer off research. The queued tech then crawled at about 1% a week (3% after 4 weeks; ROM Monitor 66% after 94 weeks in S2). The Dashboard said "All quiet".
  - "ETA at current rate: no RP" shows on week 0 although two people are on research. Cassette Tape showed "ETA 64 wk" while its 9.8 RP was already in the bank.
  - Queuing a locked era-2 tech with missing prerequisites is accepted silently and it reads "waiting" for good.
- **Confusion:** "Why isn't my research moving? I have the points."
- **Cause:** `src/sim/systems/research.ts:researchSystem` runs at most `researchSlotCount` projects at once (`baseSlots` 1, plus 1 per `researchersPerSlot` researchers). Items past the slot limit, items not startable (prerequisites, era) and items whose discipline earns no RP all just "wait". Banks are capped at `bankCapWeeks` (26) × max(rate, 5), and **the overflow is dropped without notice**. ETAs use last week's `rpRate` and ignore the bank and the slot queue (`SidePanel`/`QueuePanel` in `src/ui/screens/techTree/`).
- **Fix:** give each queue row a reason: "waiting: 1 research slot, in use by Sprite and Sound (each 5 researchers add a slot)", "waiting: needs Floppy Disk Drives and era 2", "waiting: no Networking RP; nobody researches Networking". Show bank / cap per discipline and a warning "Hardware bank 100 of 130: points above the cap are lost". Base ETAs on bank, rate and slot order. Add a Dashboard alert for "Research queued but nobody is on research".

#### F4 ★ Event effects say one thing and do another, and timed effects are never shown again
- **Screen:** event dialog, then Products and Events. Screenshots `07-event-dialog.png`, `08-viral-event-after.png`.
- **What the player sees:**
  - "It Went Viral → Scale up fast: users of Kit Computer +20%, awareness +30%." Awareness went from **20% to 27%**, not 50%. Users stayed at **0**, because Kit Computer is a one-time sale.
  - "Reset the culture: morale +6 for all staff" cost $33.3M. Morale went 56.4 → 61.0, then back to 57.2 within 12 weeks.
  - "Absorb the cost: unit costs x1.3 for 26 weeks" (and "outages x1.5 for 8 weeks", "price sensitivity x1.15 for 52 weeks") is never mentioned again. The Events history lists only the title and the answer picked.
- **Confusion:** "+30%" reads as 30 points. Effects with no visible result feel like a lie. Months later margins are mysteriously lower and nothing says a temporary effect is still running.
- **Cause:** `src/sim/events.ts:applyEventEffect`, case `product`: awareness and users are *multiplied* (`awareness × (1 + frac)`, `users × (1 + frac)`). Users only exist for subscription, freemium and ads products (`products.ts:isUserStock`). Staff morale shocks are lerped back to the morale target by `staffSystem`. Timed modifiers go to `state.events.activeMods` (`addModifier`), and **no UI component reads `activeMods`**. Effects are also scaled by `DifficultyMods.eventSeverityMult` (Hard 1.2, Brutal 1.1) but the text is not. **[SIM BUG / content]**: the `users` part of "Scale up fast" (and other `prod(..., {users})` effects) does nothing for unit-sale products.
- **Fix:** in the dialog, show computed before → after values for the subject product ("Awareness 20% → 26%", "Users: none, this product sells units"). Write relative changes as "x1.3" or "+30% of current". Say "for N weeks" or "fades over ~12 weeks" for shocks. Add an "Active effects" list (Dashboard or Events) built from `activeMods`, with weeks left. Content fix: in the effect builder, map `users` to `fresh` or `awareness` for unit-sale products, or pick a different option text.

#### F5 ★ Morale drifts down with no reason, and "flopped" is called on products that go on to sell well
- **Screen:** People (morale, pay vs market), Dashboard Team, log. Screenshots `10-morale-tooltip.png`, `29-bulk-set-salary.png`, `09-flopped-but-growing.png`.
- **What the player sees:**
  - A new hire arrives at morale 66, and the Dashboard shows team morale 65 with the founder at 100. It falls to 57 then 51.
  - "Pay vs mkt" goes from 94% at hire to 86% and 81% two years later with no raise warning.
  - The morale tooltip lists morale, burnout, loyalty, crunch and quit chance, but no *reason*.
  - Week 11: "Kit Computer flopped: hardly anyone is buying it" (red). Five weeks later the product is in **Growth at $2.5k a week and profitable**. In S3 the OS "flopped" and was earning $6.3k a week in Growth.
- **Confusion:** "What did I do to my team?" and "Is my product a failure or not?"
- **Cause:** `src/sim/systems/staff.ts:staffSystem` moves morale toward a hidden target: `moraleBase` 62 − tech-debt term + `company.winsLosses` + pay term (skill grows, so market salary grows and pay falls behind) − crunch − burnout − overload `(1 − team.coord)`. `winsLosses` (`systems/market.ts:marketSystem`) adds +3 for a hit, −3 for a flop and −1.5 per quit, decaying by 0.97 a week. **It is never displayed** (no UI reference). A flop is judged once, exactly `launchWeeks` (8) after launch, if target share < `flopShare` (2%), while awareness is still building.
- **Fix:** give the morale tooltip the target and its parts ("Target 58 = base 62 − 3 recent flop − 2 underpaid (81% of market) + 1 hit"). Add a People alert "3 people are paid under 90% of market (morale −x)". Reword the flop line to "Kit Computer is off to a slow start (1% share after 8 weeks; team morale −3). Awareness 6%: marketing lifts it." Optionally judge it later, or on revenue against the preview (design call).

#### F6 Board-pressure drivers list a one-off "if missed" penalty next to weekly ones
- **Screen:** Finance, Board pressure. Screenshot `06-board-pressure-driver.png`.
- **What the player sees:** right after the seed round: "Weekly cool-off −0.1 / Revenue target behind (due in 78 wk) **+15.1**". Four weeks later pressure is still **0 / 100**.
- **Confusion:** it reads as +15 a week, a panic number. Nothing says it lands only at the due date, scaled by how far short you are then.
- **Cause:** `src/sim/financeSelectors.ts:financeSummary` builds `drivers` from per-week items, the per-quarter loss item and each target's `pressureIfMissed = targetMissPressure × (1 − ratio)`. `systems/finance.ts:financeSystem` applies the latter once at `dueTick`.
- **Fix:** label the units: "per week", "per losing quarter", "once at week 112 if still short (now 40% of target: +15)". Add a pace line to Investor targets ("needs revenue ×2.5 in 78 weeks").

#### F7 Product sales fall and stages change with no stated cause
- **Screen:** Products list and detail (stage badge, 52-week charts). Screenshot `15-decline-and-price-war-drop.png`.
- **What the player sees:**
  - Kit Computer revenue drops **−37% in one week** (S2, week 65: $2.6k to $1.6k). The chart shows a cliff and nothing else.
  - The stage badge reads "Decline". After a "Release update" (which promises to restore freshness) it **still** reads "Decline" (S3).
- **Confusion:** "What happened?" and "I updated it; why is it still declining?"
- **Cause:**
  - The drop: that week "Consolidated Datagraph launched Consolidated Kit Computer 2" and "**slashed the price by 20% to fight you**". This appears only as one line among a dozen rival launches in the log; no alert, no chart marker.
  - The stage: `src/sim/products.ts:lifecycleStage` returns `decline` when `freshness < declineFreshness` (0.25) **or** `relFeatures < declineRel` (0.6). Kit Computer had freshness 0.75; it was declining because its parts are outdated relative to rivals, which an update does not fix.
- **Fix:** give the stage badge a tooltip naming the trigger ("Decline: features at 55% of the market's best; an update won't help, build a new version with newer parts" / "freshness 20%: release an update"). Put markers on the product revenue and share charts for own launches and updates, price changes, events and rival launches or price cuts in the target segment. Add a "biggest change this week" line to the product detail when revenue moves more than 15%, and an alert for "price war against your product".

#### F8 The "New version" quote looks like a disaster and does not say the old version retires
- **Screen:** Products, New version designer. Screenshot `16-new-version-quote.png`.
- **What the player sees:** the current Kit Computer earns **$2.6k a week** at 24% awareness. The v2 quote says "Est. revenue / wk **$5.8**", with launch quality 30 against the current 32 and no side-by-side comparison. Nothing says the current version will be **retired** at launch (only the log says so afterwards).
- **Confusion:** a newcomer either never makes a new version, or makes one and sees the old one vanish.
- **Cause:** `src/sim/productSelectors.ts:previewProduct` estimates at launch awareness (`awarenessMin`). At launch, `systems/development.ts:developmentSystem` carries `pred.awareness × migrationFrac`, plus installed base and users, into the successor and retires the predecessor.
- **Fix:** when designing a successor, preview with the carried-over awareness and base. Show "v1 now / v2 at launch" columns (quality, features, unit cost, est. revenue). Add the line "Launching v2 retires Kit Computer v1; 70% of its awareness and buyers move over" (`migrationFrac` 0.7).

#### F9 The game's end date (2045) is never shown, so late goals can be out of reach without the player knowing
- **Screen:** Tech Tree (moonshot), Dashboard victory paths and How to win. Screenshot `20-moonshot-eta-past-end.png`.
- **What the player sees:** in 2035 (era 6), Artificial General Intelligence shows "ETA at current rate **14.7 yr**". The run ends at tick 3496 (early 2045), **9.5 years away**, and nothing says so. Legacy needs a 156-week hold and Dominance 104 weeks; neither is compared with the time left.
- **Cause:** `BALANCE.time.endTick` = 3496 ("Reaching it without a victory is a loss"). No UI reads it (grep: only the leaderboard). The GAME_DESIGN doc says 1978 → 2045, but the game never does.
- **Fix:** show "Run ends Jan 2045 (9.5 yr left)" in the header date tooltip and in How to win. Flag any ETA or hold that ends after `endTick` ("finishes after the run ends"). Show the "Survivor: still standing in 2045" rule in Help.

#### F10 Quarterly results: the message hides why you "missed", the panel resets to $0, and guidance choices have no numbers
- **Screen:** Finance, Public stock; Events log; the Quarterly Earnings Call dialog. Screenshots `17-quarter-panel-reset.png`, `18-quarter-log.png`, `19-earnings-call.png`.
- **What the player sees:**
  - Era 4 log, in red: "Quarterly results: revenue $2,113,771,616 vs $2,095,045,723 expected (**0% surprise**)". Revenue *beat*, yet it is logged as bad and the share price fell 5.7% the next week.
  - Era 6: "revenue $398.7B vs $387.6B (+5% surprise)". Revenue was +2.9%; the other part is not shown.
  - The panel "This quarter vs expectations" shows quarter-to-date against the *full* quarter's expectation ("$1.1B / $2.1B" at mid-quarter reads as a miss). At the close it resets to "$0 / $2.3B" with no record of how the last quarter ended. The expectation then changes again after the earnings call ($397.7B → $377.8B).
  - The call options say "Guide 5% under trend" / "10% above trend" without saying what "trend" is.
- **Cause:** `src/sim/systems/finance.ts:financeSystem` (7f quarter close): the surprise `s` = revenue surprise + `niWeight` × net-income surprise. The log text prints only revenue, `Math.round(100*s)`, and colours by the sign of `s`. Sentiment, pressure and investor reputation all move on `s`. Guidance comes from `withDefaultGuidance` and the event's `guidance(x)` effect. **[SIM BUG, text]**: the results message shows a figure that did not decide the outcome.
- **Fix:** log "Quarter missed by 0.4%: revenue +0.9%, net income −6% vs expected → share price −x%, board pressure +y, investor reputation −z". Keep a "Last quarter" row on the Public stock panel. Show quarter-to-date as "on pace for $2.2B of $2.1B expected". In the call dialog, print the next-quarter expectations each option sets ("expects $378B revenue / $341B net income").

### Minor

#### F11 Company value jumps x2.5 in one week when year-on-year growth "switches on", then falls back
- **Screen:** Dashboard Valuation, Finance. Screenshot `13-valuation-growth-jump.png`.
- **What the player sees:** S1: valuation went from $873k to **$3.1M** while revenue *fell* from $5.2k to $4.1k a week. A year later it was back at $866k. A headless check of the same seed: $457,732 → $1,136,099 in one week (tick 65).
- **Cause:** `src/sim/valuation.ts:valuationOf`. `growth` is 0 until `revQ` holds `revQKept` quarter closes. After that it is measured against the first quarter, when revenue was near zero, so `growthAdj` jumps straight to its cap (`growthAdjMax` 2.5). The tooltip shows the parts but not what changed.
- **Fix:** show a "changed this week" line on the Valuation tooltip ("+148%: YoY growth now counts, 534% vs a year ago, capped at x2.5"). Design note for the sim owner (a rules change, so not for this milestone): measure growth against a floor, or phase it in.

#### F12 The era meter reads 100% from 1979, but era 2 cannot start before 1983
- **Screen:** Market header (era meter); header era badge. Screenshot `14-era-meter-full.png`.
- **What the player sees:** "100% through the era. Buyer tastes drift toward The Desktop Era as it goes." from about week 56 until 1983. The header badge "Era 1: Garage" has no tooltip.
- **Cause:** `src/sim/systems/world.ts:eraProgressOf`. `eraProgress` is max(techFrac, timeFrac) capped at 1, but the transition needs `techFrac ≥ 1 && tick ≥ tMin` with `eraWindow[0]` = [1983, 1988].
- **Fix:** tooltip "Next era (Desktop) arrives between 1983 and 1988, once enough of this era's tech is discovered (100% now): earliest Jan 1983". Put the same on the header era badge.

#### F13 [SIM BUG] Week-0 previews overstate market pools by 17–35%
- **Screen:** New product designer on week 0, then the same product after launch. Screenshots `24-designer-week0-pool.png`, `25-launched-week3-pool-marketing.png`.
- **What the player sees:** week 0: Hobbyists $119.9k a week, Home Users $40.6k. Week 3: **$99.1k and $26.6k**, while the Market screen says those segments are *growing*.
- **Cause:** `src/sim/create.ts` sets `world.eraProgress: 0`. The first tick sets it to 0.819 (era-1 tech already discovered), so the category mixes (`market.ts:computeSegmentViews` → `driftOf`) shift toward era-2 mixes in one step. Kit Computer's share of Hobbyist spend goes from 0.45 to 0.368.
- **Fix (sim, a rules change, so regenerate goldens):** compute `eraProgress` (with `eraProgressOf`) in `createGame`. A display-only workaround would be to not show the pool until week 1, but the real fix is better.

#### F14 Marketing spend has no preview of what it buys
- **Screen:** New product designer and product detail, "Price and marketing". Screenshot `25-launched-week3-pool-marketing.png`.
- **What the player sees:** "Marketing $200/week" leaves "Est. revenue / wk $26.5" unchanged. Detail: "Awareness 0%; share of voice 0.02 drives it up (brand 0.00, word of mouth 0.00)". Typing a new budget does not update the text until you press Apply.
- **Cause:** `src/sim/market.ts:awarenessDriversInto` / `nextAwareness`. Steady-state awareness is a closed form: a* = g(1−e^−x)/(g(1−e^−x)+decay).
- **Fix:** preview as you type: "At $400/wk awareness settles near 18% (about 20 weeks); est. revenue then about $1.9k/wk". Drop "share of voice" or explain it.

#### F15 Capacity alerts say "Hire for it" when you cannot hire
- **Screen:** Dashboard alerts, era 5. Screenshot `21-capacity-alert-full-campus.png`.
- **What the player sees:** "Support is at **2568%** of capacity: you are turning away demand. Hire for it." The company is at 400/400 in the Campus, the largest office. The People screen correctly says "let someone go".
- **Cause:** `src/ui/alerts.ts` (capacity alerts) does not check `officeTier`/headcount cap.
- **Fix:** at the cap, say "move staff from Research/Engineering to Support, or let someone go". Link to People with the right filter. Add what the gap costs ("about $X/wk of sales lost").

#### F16 The term sheet price differs from your valuation for no stated reason
- **Screen:** Finance, Funding. Screenshot `26-term-sheet.png`.
- **What the player sees:** valuation $704.5k, but "Pre-money $623.1k" (S1); $361k vs $273k (S3). The $2k pitch fee is paid before you see this. "Cash in" is 3% below the raise. The target is "by week 112", but the header shows dates, not week numbers.
- **Cause:** `src/sim/financeActions.ts:requestTermSheet`: preMoney = valuation × `fundingValuation` mod × difficulty × `1 + normal(0, termNoise)`.
- **Fix:** show "Investors valued you at 88% of your $704k valuation (market mood)" and the fee line ("3% placement fee"). Write the due date as a date ("by Feb 1980").

#### F17 Greyed-out deals with reasons that are not reasons
- **Screen:** Finance, Mergers and acquisitions. Screenshot `27-finance-mna-reasons.png`.
- **What the player sees:** "Unavailable: Echo Valley Computing can't be bought." (several rivals). Early game: "You need the Acquisitions capability (research)", which does not name the tech, unlike the product unlock lines fixed in M19.
- **Cause:** `src/sim/mna.ts` (`blocked` when `!arch.acquirable`, and when `!hasAcquisitions`). `BALANCE.rivals.arch`: fast followers, blitzscalers and open collectives have `acquirable: false`. The capability comes from the era-3 networking tech `nw_corp_dev` "Corporate Development Office".
- **Fix:** name the archetype rule, for example "Echo Valley is a <archetype>: fast followers, blitzscalers and open collectives never sell." Write "Research 'Corporate Development Office' (Networking, era 3) to buy companies." Hide the stock-payment row when the cash row is blocked for the same rival.

#### F18 Reassignments and bulk salary changes have hidden costs
- **Screen:** People. Screenshots `28-people-candidates-ramp.png`, `29-bulk-set-salary.png`.
- **What the player sees:** moving the founder from a product to research resets "Ramp 4 wk" (half output). The assignment dropdown does not warn about this; only the Ramp column header tooltip does. "Set salary to market" applies at once. Its tooltip counts raises and cuts but gives no $/week or morale effect. "Hire" is one click and charges a 4-week fee shown only in the Ask tooltip. Candidates leave after 8 weeks (`candidateLifeWeeks`) and the table does not say when.
- **Cause:** `economyActions.ts` (reassign sets `rampWeeksLeft`; hire fee `hireFee`), `staff.ts` candidate expiry.
- **Fix:** add "(4 wk at 50% output)" next to the dropdown options that change focus. Bulk salary tooltip: "+$1,140/wk; morale +x over ~8 weeks". Hire button tooltip: fee + weekly cost + runway after (see F2). Add a "Leaves in" column for candidates.

#### F19 The tutorial's design step hides the numbers it asks you to check
- **Screen:** New product designer, tutorial chapter 1 step 4. Screenshot `24-designer-week0-pool.png`.
- **What the player sees:** the card ("The preview shows how buyers will see it") covers **Launch quality** and **Unit cost**, two of the four quote figures. Quality target 50 gives launch quality 30, and the reason (no designers) is only in a tooltip under the card.
- **Cause:** tutorial card placement (`src/ui/tutorial/TutorialOverlay.tsx`) anchors to the New product button, and the live quote sits under it.
- **Fix:** anchor step 4 to the left column or dock it bottom-left. Add a line under Launch quality: "below target: no designers (coverage 0%)".

### Polish

#### F20 Unrounded "people per staff" in the late game
`22-unitsize-float.png`: "400 staff (each stands for **4.998767103086699** people)". `Dashboard.tsx:TeamPanel` and `people/SummaryStrip.tsx` print `String(company.unitSize)`; after a rescale `unitSize` is not an integer. Fix: round to a whole number or one decimal ("about 5 people").

#### F21 Host platform options show raw category ids
`23-host-raw-ids.png`: "Consolidated Datagraph **kit_computer** (Consolidated Datagraph, base 5.4k, fee 0%)", "Brightwater Industries **os**"; the product detail later reads "hosted on Brightwater Industries os". `src/sim/productSelectors.ts:productName` returns `` `${r.name} ${rp.categoryId}` `` for rival products. Fix: use the rival product's name, and explain "base" ("installed base: machines your software can sell to").

#### F22 Three different margins on one product screen
`25-launched-week3-pool-marketing.png` (S3 example): "margin $241/unit" (40%), "Unit margin 36%", "Net margin 30%". The unit-cost tooltip says "Components" only. COGS also includes per-sale fulfillment cost (`systems/market.ts`: `units × unitCost + sales × fulfillCost`) and the event's x1.3 unit-cost modifier. Fix: show components, fulfillment and active cost modifiers in the unit-cost tooltip, so the three figures reconcile.

#### F23 The same four events open every run
Events dialog (`07-event-dialog.png`). In all three runs, years 1–2 brought A Brutal Review, The Big Trade Show, It Went Viral and Key Component Shortage, in almost the same order. "Half the internet is now trying it" appears in 1979. Fix: content variety or era-gated wording for early events (content task, not UI).

#### F24 "Why you're behind" names a rival that is not the leader
`30-why-behind-not-leader.png` (hardware bot save, 1986, era 2, Market > Creators): the header says "Leader **Grandmark Instruments**", but the why line says "You are too expensive for these buyers next to **Mimic Computer Peripheral**". In S3 the line also said "... has better features, and buyers here rank it #2"; that "#2" is the feature's rank in buyer priorities, but it reads like the rival's rank. Cause: `src/sim/segmentDetail.ts` compares you with the top rival *product* in the selected pool (Computer Peripheral) by current share. The Leader is the *owner* with the largest 13-week revenue share across all pools (`ui/screens/market/rows.ts`). Fix: name the pool and the basis, for example "next to Mimic Computer Peripheral (the top rival in Computer Peripheral; the segment leader is Grandmark Instruments)", and write "buyers here rank capability 2nd of N".

## Counts

Blocker 1 (F1), major 9 (F2–F10), minor 9 (F11–F19), polish 5 (F20–F24). 24 findings, each with a screenshot.

**Top 5 to fix first:** F1 (auto-pause + defeat post-mortem), F2 (one projected net/runway, previews on hire/move/budget), F3 (why research is waiting; bank cap), F4 (event effects shown as before → after, active effects list), F5 (morale reasons; flop wording).

## Real sim bugs (separate from display work)

1. **F2:** `economy.ts:runwayWeeks`/`weeklyNet` leave out loan principal and interest, so the runway alerts and the header disagree with the Money panel and can show "Profitable" while cash falls. Selector fix, no rules change.
2. **F4:** event effects with `users` (e.g. viral_hit "Scale up fast") do nothing on unit-sale products, while the text promises "users +20%". Content/effect fix.
3. **F10:** the quarterly-results log line shows the revenue figure and a rounded combined surprise, colouring a revenue beat red. Text fix in `systems/finance.ts` (log only; no rules change).
4. **F13:** `create.ts` starts `eraProgress` at 0, so every segment's category mix jumps on the first tick and week-0 previews overstate pools by up to 35%. Rules change; goldens to regenerate.
5. **F21:** `productSelectors.ts:productName` labels rival platforms by category id. Display fix.

Design questions for the owner (not bugs): the week-8 flop verdict on share < 2% (F5), the YoY-growth snap in valuation (F11), no auto-pause on money trouble (F1, possibly intended for "hard strategy", but at 4x it is not a decision).

## What already works well

- **Market screen:** the top line and "Why you're behind: … has better capability … Research or redesign for capability" answered my "why am I losing" question every time.
- **"Where your money goes" (M22):** the clearest money view in the game. Its "at this pace" figure is right, which is why the header disagreeing with it (F2) stands out.
- **Decision previews that already exist and work:**
  - office move ("Pay $6,000 once; rent $400/wk; 4 weeks at 85% output")
  - dev mode (Rush/Normal/Polish with quality and debt effects)
  - Release update ("8 dev points, restores freshness, up to +3 quality")
  - research push (RP now → projected, ramp cost)
  - term sheet consequences (dilution, equity after, promised target, control warning)
  - loan total interest
  - host choice changing the attractiveness table live
- **Locked categories name the tech and era** (M19 fix). New players found the path from Products to the Tech Tree without help.
- **Event dialogs** list every option's effects and cash cost up front, with number-key shortcuts.
- **Rivals (M23):** sort control, "N x you" value ratio and the latest-moves feed made the rival side readable.
- **Board control warning** in era 6 ("you own 51.9%, close to the 50% control line … buy back shares") gives the risk and the levers in one line.
- **Tutorial chapter 1** walks hire → research → design → launch → marketing → runway → funding → events in about 10 minutes, and its "Open the X screen (key)" hints teach the shortcuts.
- **Staff-related toasts** (e.g. "The Garage is full. Open the Office panel") give a reason and a link instead of silently refusing.
