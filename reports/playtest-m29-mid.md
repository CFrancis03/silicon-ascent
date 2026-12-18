# Mid-game play-test, M29 item 1 (eras 3 to 5, about 1995 to 2023)

Date: 2026-12-17. Branch `m29/playtest-mid`, cut from `release/v1` at 7bf7dac (rules after M28). Screenshots are in `reports/playtest-m29/` (`mid-*.png`). This is the report only: no game code was changed. Other testers cover the early game and the late game.

## Method

I ran Chromium (Playwright) against the Vite dev server on port 5541, with no leaderboard URL. A small driver on port 5542 kept one browser open between commands. Both were stopped at the end. I played at 1440x900, with checks at 1280x720 and 1920x1080. Screenshots use deviceScaleFactor 1.

**Saves.** Every session started from a bot-played save, loaded through the game's own **Load slot 1** button (as `e2e/helpers.ts` does). The saves were built with the `e2e/lateGame.ts` loop: the strategy bots from `tools/balance/bots`. I used a scratch copy that takes a difficulty, because `buildLateGame` always plays Normal.

**Play.** After loading, everything was played by hand:
- hiring and poaching, and standing pay and rehire policies;
- research queue and prerequisites, and a research push (bulk reassign);
- product teams;
- support and ops contracts;
- startup purchase, a strategic stake, and a 45% stake as a step toward a takeover;
- an angel round and an IPO in the dot-com boom;
- loans and buyback screens, and earnings guidance;
- about 70 distinct events, each read the first time.

**Speed.** I advanced with `.` one week at a time, in long stretches (the 4x equivalent). On a repeat event I gave the answer I had already chosen for that title. In S2 and S3, after about 2008, I let a standing rule answer new events: "the first choice that costs no cash or equity". Every event text was still logged and read (quoted below). To save clicks, research items were sometimes queued in batches through the UI store's `dispatch`, which sends the same action as the Queue button.

**Checks.** I traced each finding to its cause in `src/` and checked it headlessly with scratch `tsx` scripts where needed: per-product compute bills, the handoff on four bot runs, and an M&A affordability scan over six bot runs. The scripts are not committed.

## Sessions

| # | Save (bot, seed, tick) | Difficulty | Weeks played by hand | Era reached | Outcome |
|---|---|---|---|---|---|
| S1 | platform, seed 7, tick 1240 (2001-10, era 3, 190 staff, public) | Normal | 1,145 (to tick 2385, 2023-09) | 3 → 5 (era 4 began 2002-01, era 5 2018-01) | Alive, $431B cash. Compute handoff at tick 2172; startup bought; 15% stake in a rival; no rival purchase possible |
| S2 | hardware, seed 12, tick 1440 (2005-09, era 3, 388 staff, public) | Hard | 867 (to tick 2307, 2022-04) | 3 → 5 (era 4 began 2006-05, era 5 2018-02) | Alive, $74B cash, revenue flat at about $36M/wk; still bundled (no compute tech) |
| S3 | moonshot, seed 21, tick 900 (1995-04, era 2, 47 staff, private) | Brutal (Ironman) | 708 (to tick 1608, 2008-11) | 2 → 4 (era 3 began 1996-04, era 4 2008-10) | Alive, small. Angel round, IPO at ×1.72 boom, through the crash |
| S4 | saas, seed 9, tick 880 (1994-11, era 2, private) | Normal | 663 (to tick 1543, 2007-07) | 2 → 3 | Researched Corporate Development and bought a 45% stake to take over a rival. The takeover price ran away (3.2x → 7.1x cash) |
| S5 | platform, seed 7, tick 1986 (2016-01, era 5) | Normal | 6 (handoff check) | 5 | Watched the compute handoff week by week in the UI (D1) |

That is about 3,400 weeks in all. Normal, Hard and Brutal are each covered for several hundred weeks. The era-4 compute era is covered for a hosted platform (S1, S5), a hardware maker (S2) and a Brutal company (S3).

**Lag** (dev build, 1440x900, 388 staff in S2):
- `.` takes 115 ms per week on the Dashboard and 145 ms with People open.
- Opening a screen: People 482 ms, Tech Tree 472 ms, Market 360 ms, Products 324 ms.
- No overflow at 1280x720 or 1920x1080 on the Dashboard or Finance.

## M28 rules checked

| Rule | Result |
|---|---|
| No compute before era 4 | **Holds.** Demand and bill are 0 in eras 2 and 3. Finance says "Compute is not available in this era yet (from era 4)." |
| From era 4, bundled at 1.5x rent until a rent/own tech | **Holds.** But it arrives unannounced as the biggest cost line, and the techs it names are locked until era 5 (D3). |
| Handoff on the unlock tick | **Fires.** But it rents full *desired* demand. A capacity-starved company's bill doubles (D1). After the handoff, rented compute does not follow demand, and the throttle is silent (D2). |
| Devices draw compute from era 4, never throttled | **Holds.** Hardware device fill stays 1.00 and the bill is small (S2: $0.41M/wk, 2% of spending). The game never says why a device maker pays for compute (D4). |
| Screens say it clearly, no surprise costs | **Not met** (D1–D5). |
| Staff policies at scale | Work (auto-rehire refilled a resigned manager the same week). Log spam (D11). The rehire preview undercounts departures (D12). |
| Coordination seats | Nothing visibly wrong. Not observable from the screens as a player (see Not covered). |
| Researcher default | Works: "→ Data (most queued work: 14 wk)", "→ Hardware (most queued work: 5 wk)". |
| Event flat-cost floor in era 5, scaled event text | Floor works ("Rebrand" $360k in era 4 → $535.9M in era 5). Cash, users and multipliers are scaled. Board, burnout and morale numbers and rival-offer amounts are not (D9, D10). |
| Market mood chip, boom and bust | Shows in both. But the tone word can contradict the multiplier, and the dot-com bust is labelled "The Dot-Com Mania" (D7). |
| Stock splits at $1,000 | Work: "10-for-1 stock split: $1,010 → $101 a share" (S1, 2003-11). |
| Cap table and equity log | Correct and complete across events, angel, Series A, IPO, retention equity and COO. Rows chain (S1, S2, S3). |

## Findings

Severity: blocker / major / minor. Each finding gives the kind tag, where it shows, what the player sees, the cause, and a proposed fix. Ranked by impact on decisions.

### Blocker

None. Nothing stopped a session or corrupted a save.

### Major

#### D1. Researching cloud *doubles* the compute bill of a capacity-starved hosted company (handoff rents full desired demand)
- **Kind:** rules bug.
- **Where:** Finance → Compute and Where your money goes; the handoff tick. Screenshots `mid-s5-handoff-before-bundled.png`, `mid-s5-handoff-after-bill-doubles.png`, `mid-s5-dashboard-after-handoff.png`.
- **What the player sees:**
  - S5 (platform, Normal, 2016): the week before Elastic Cloud Virtualization completes, compute is "bought for you at 1.5× rent ($231.8M/wk)", 63% of spending.
  - The week after: "Supply / demand 389.4k / 394.6k, Compute cost / wk **$467.3M**", 77% of spending. Revenue is unchanged at $2.0B/wk.
  - The search, ads and app-store products run at fill **0.21** (support is at 469%), so about 79% of the rented compute serves no one.
  - There is no log line, toast or alert. The research the info line told the player to do cost them $235M a week.
  - The same happens on the bot runs: platform seed 5 Brutal goes $175M → $394M/wk (+125%). Where fill was 1.0 (S1, moonshot 3 Hard, saas 44 Hard), the bill fell by a third as the spec intends (S1: $98.4M → $65.6M).
- **Cause:**
  - `src/sim/economy.ts:computeHandoffRented` returns `ceil(max(compute.demand, compute.bundled))`. `demand` is *desired* users' compute; `bundled` is served (demand × fill).
  - `systems/research.ts:181` and `systems/staff.ts:522` apply it.
  - While bundled, the bill is `bundled × price × 1.5`. After, it is `rented × price`. So once fill is below 2/3, the handoff costs more than the bundle.
  - In era 4, platform companies sit at fill 0.1–0.5 for years: support caps them (S1 2016: demand 132,867 CU against 24,326 served). The held-fixes spec picked `demand` so "a product whose fill was < 1 for other reasons is not throttled the week after". That trade is right for a fill of 0.95, and wrong for 0.2.
- **Fix:**
  - Hand off `ceil(bundled × (1 + headroom))`, with headroom about 10%, or `bundled / max(fill, 0.8)`. Then the first rented week costs about 2/3 of the last bundled week.
  - Also show a preview on the tech's card and in the queue: "On completion compute switches to renting about N CU at $X/wk (now $Y/wk bundled)".
  - Add a log line on the handoff tick.

#### D2. After the handoff, rented compute is frozen while demand grows; the throttle is silent outside the Market tab
- **Kind:** UI bug + design question.
- **Where:** Dashboard alerts; Finance → Compute; Market → Capacity. Screenshots `mid-s1-finance-compute-after-handoff.png`, `mid-s1-dashboard-no-compute-alert-after-handoff.png`.
- **What the player sees:**
  - S1, from tick 2172: rented 54,674 CU against demand 55,470 → 56,263 over four weeks.
  - Shortfall goes 414 → 1,365 CU. The search products' fill falls to 0.976. Data/AI research is throttled (`computeMult` 0.976 on 735 RP/wk).
  - The Dashboard shows no compute alert.
  - The Finance compute panel turns the numbers amber, but has no sentence about what is throttled or what to do.
  - Only Market → Capacity says "Compute is 2% short, throttling search 1, search 2, search 3 (sales capped); data research and moonshots."
  - To keep up, the player must retype "Rent units" every few weeks for the rest of the run.
- **Cause:**
  - `src/ui/alerts.ts` has no compute alert.
  - `src/ui/screens/finance/OperationsPanels.tsx` renders `computeBundledText` but not `computeThrottleText` (it is only used in `market/BottomTabs.tsx` and `tabStatus.ts`).
  - `company.compute.rented` is only changed by `setRentedCompute`.
- **Fix:**
  - Add a Dashboard alert from `computeThrottleText` when shortfall > 0, with the $ of sales lost.
  - Show the same line in the Finance panel.
  - Design: add a "Rent to match demand (+N% headroom)" standing option, like the pay floor, so renting is a policy, not weekly typing.

#### D3. Era-4 compute arrives unannounced as the largest cost, and the way out is locked for another era
- **Kind:** display bug.
- **Where:** era-4 event "The Phone Eats the Desktop"; Finance → Compute; Dashboard "Fixed costs / week". Screenshot `mid-s1-finance-compute-bundled-era4.png`.
- **What the player sees:**
  - S1, 2002-01: fixed costs per week jump from $737.5k to **$5.2M** in the week the era changes. Compute is $4.1M/wk, 50% of all spending; by 2003 it is $9.3M, 57%.
  - The era event and the log ("A new era begins: The Mobile Era") say nothing about compute.
  - The info line says "Research Hyperscale Rack Design, Elastic Cloud Virtualization or Shared Colocation Cages to rent or own it." All three have `prereqs.era: 5`, so they can't even start until the next era: 16 years later in S1 and S2.
  - A player who queues one only finds out from the queue's "waiting" reason.
- **Cause:**
  - `capacityExplain.ts:computeTechNames` lists unowned feature techs without checking the era gate (`research.ts:186`, `eraGate`).
  - The era-4 event (`src/data/events`, era events) has no compute line.
  - There is no alert or log on the first bundled week.
- **Fix:**
  - Write "(available from era 5)" after locked tech names in the info line.
  - Add one log line and a toast on the first bundled week: "Compute starts: your hosted products and devices now need N CU, bought for you at 1.5× rent ($X/wk)".
  - Mention compute in the era-4 event text.

#### D4. Compute cost is never attributed to a product, so margins and decisions ignore it
- **Kind:** display bug.
- **Where:** Products list and detail (Net margin, Unit margin); Finance. Screenshots `mid-s1-product-margin-no-compute.png`, `mid-s2-finance-compute-hardware-era4.png`.
- **What the player sees:**
  - S1, 2004: search 1, 2 and 3 show **95% net margin**. Their compute is about $3.3M, $2.4M and $2.3M a week, so the real margins are 83–84%.
  - The games show 94%, but also draw compute (their installed base, at 1.5×), so they are really 88%.
  - In S2 a hardware maker pays $0.41M → $3.8M/wk for compute, and no screen says which products cause it.
  - With compute at 57–77% of spending, the player can't tell which product to price up, retire or move.
- **Cause:** checked headlessly on the S1 save (scratch `percompute.ts`).
  - The per-product CU is already computed (`MarketResult.computeDemand`, `systems/market.ts:335`).
  - But the bill is only booked in `burn.compute` (`economy.ts:computeBurn`).
  - The product margins in `productSelectors` use `last.cogs` and marketing only.
- **Fix:**
  - Add a "Compute $/wk" line to the product detail and a column to the Products table, as `computeDemand × fill (user stock) × price × (bundled ? 1.5 : 1)`.
  - Include it in net margin.
  - Name the top compute products in the Finance compute panel.

#### D5. "Weeks of burn" event prices balloon with the compute bill
- **Kind:** rules bug (design call).
- **Where:** events priced in weeks of burn, from era 4. Screenshot `mid-s1-offsite-47m-burn-includes-compute.png`.
- **What the player sees** (S1, about 200 staff):
  - "Fund a proper offsite" costs **$47.2M**.
  - "Counteroffer" for one resigning manager costs **$56M**.
  - "Investigate properly" costs $78.7M.
  - "Hybrid with stipends" costs $301.5M (2020).
  - "Open an overseas office" costs $183.8M.
  - Before era 4 the same 3–4 weeks of burn was about $2–3M. The people-cost choices now cost more than years of the whole payroll, because 80–90% of "burn" is compute.
- **Cause:** `src/sim/events.ts:268` (`base: 'burn'`) multiplies by `co.burn.total`, which includes `burn.compute` (and contracts).
- **Fix:** price `burn` effects on payroll + rent + other (exclude compute and contracts), or use a separate `payroll` base for people events. Keep compute in for compute events ("The Invoice Has a Comma in It").

#### D6. Buying a rival never becomes possible in the mid game; the rivals you could afford can't be bought
- **Kind:** design question (plus a small UI gap).
- **Where:** Finance → M&A; Rivals → Strategic stake. Screenshots `mid-s1-mna-rivals-out-of-reach-2019.png`, `mid-s4-mna-after-45pct-stake.png`, `mid-s1-startup-priced-by-size.png`.
- **What the player sees:**
  - **S1** (Normal, platform, the leading company): the cheapest acquirable rival cost 4.6x cash in 2001, 6.0x in 2002, 7.1x in 2006 and 6.8x in 2019 ($1.6T against $236B). Stock deals are capped at 50% of market cap, and that never covered it either.
  - **S2** (Hard): 14–18x cash.
  - **S4** (Normal, SaaS) was a deliberate try. I researched Corporate Development (4 years at 3 RP/wk of Networking). I bought the 45% maximum stake in Cinderfall Hardware for $2.4B, which cut its takeover price from $7.3B to $4.0B. That is about 12% cheaper in total than buying outright: the stake premium is 10–14%, the takeover premium 50%. But the price then ran from $3.8B (3.2x cash) in the dot-com bust to **$66.7B (7.1x cash)** in 2007, while my cash grew from $1.2B to $9.4B.
  - An IPO was blocked in the bust ("market too depressed"). The credit limit was $156M.
  - In every session, the small rivals (0.1–0.5x my value) were "Can't be bought, at any price" (fast followers, open collectives, blitzscalers). Only the Incumbent and the Hardware Titan are acquirable, and they are by design the two biggest.
  - Startups are priced "by your size": $903.6M for a team whose techs and staff alone are worth $1.5M (S1).
- **Cause:**
  - `src/data/balance.ts:603/640`: only `incumbent` and `hardwareTitan` have `acquirable: true`.
  - `mna.ts:acquisitionQuote`: price = valuation × (1 + acqPremium 0.4–0.5 + grudge). Rival valuations compound faster than player cash in eras 3–5.
  - A headless scan over six bot runs found affordable moments only before Corporate Development was owned, or blocked by antitrust.
- **Fix (design):**
  - Make one mid-size archetype acquirable (for example the fast follower, at a high premium). Or allow mixed cash + stock, and loans sized to the target.
  - Say on the Finance row when a held stake reduces the price ("$4.0B: 55% after your 45% stake").
  - Show what an integrated startup team adds (RP/wk and discipline), not only its cost.

#### D7. The market-mood chip can say "Boom … price lower" and "Bust … price higher"
- **Kind:** display bug.
- **Where:** header chip and tooltip; Finance → Equity and valuation line. Screenshots `mid-s3-mood-chip-boom-below-one.png`, `mid-s3-mood-chip-bust-above-one.png`, `mid-s1-mood-chip-dotcom-bust-named-mania.png`, `mid-s1-mood-chip-2008-bust.png`, `mid-s3-header-chip-1280.png`, `mid-s3-header-chip-1920.png`.
- **What the player sees:**
  - S3, 1997-07, the first week of the dot-com bubble: the chip reads "**Boom: valuations ×0.97. Rounds, IPOs and acquisitions price lower**".
  - 2000-02, the first weeks of the crash: "**Bust: valuations ×1.09 … price higher**".
  - S1, 2001: the bust tooltip names the episode "**The Dot-Com Mania**".
  - At 1280 and 1440 px the chip shows only "×0.6" or "×1.09", with no word, so the colour alone carries boom or bust.
  - The 2008 Credit Crunch chip was correct (×0.67, "Bust").
- **Cause:** `src/sim/marketMood.ts`:
  - `tone` comes from `macro.phase` first, but `effect` comes from `mult`. The macro valuation ramps, so the two disagree for many weeks at each phase change.
  - `episode` is the episode name whatever the phase.
- **Fix:**
  - Take the word from the direction of the multiplier, and the phase as "(bubble building)" or "(crash under way)".
  - Name the bust "Crash after The Dot-Com Mania" (or use the bust event's title).
  - Keep "Boom" or "Bust" visible at 1280–1440 if the header has room, or put it in the aria-label only.

#### D8. Equity-for-cash event choices are priced off burn, not valuation, so they are dead options
- **Kind:** design question.
- **Where:** "The Domain Name Gold Rush", "The Bubble Bursts", "The Economy Turns". Screenshots `mid-s3-bubble-round-equity-underpriced.png`, `mid-s3-bridge-round-6pct-for-1-9m.png`.
- **What the player sees** (the previews are honest, which makes the problem plain):
  - "Raise a bubble round: Cash +26 weeks of burn [+$3.8M] … 5.5% sold, worth about **$22.5M**" (S3, 1997).
  - "Take a bridge round: [+$1.9M] … 6.6% sold, worth about **$62M**" (S3, 2000).
  - "Raise a defensive round: [+$116.6M], founder equity -4.8%" for a company valued at $134.8B (S2, 2015), so 4.8% is worth $6.5B.
  - A sale at a 6–56x discount is never right, so a third of each of these events is noise.
- **Cause:** `src/data/events/world.ts:36, 49` (and the macro event for The Economy Turns) pair `burn(n)` cash with a fixed `equity(-x)`.
- **Fix:** price these rounds at the current valuation × the mood multiplier with a discount, for example `cash = x × valuation × 0.7`. Or make the cash a fraction of a normal round of that size. Then a bubble round in a boom is a real temptation.

### Minor

#### D9. Rival offers skip the computed preview: equity has no $ value, and amounts are unscaled
- **Kind:** display bug.
- **Where:** offer dialogs "A Rival Is After Your Star" and "Patent Suit from a Rival". Screenshots `mid-s1-retention-equity-no-dollar-value.png`, `mid-s2-patent-suit-text-vs-bracket.png`.
- **What the player sees:**
  - "Offer retention equity: Founder equity -0.5%" with no worth. In S1 (2017) that 0.5% was about **$1.4B** of stake to keep one $21k/wk employee.
  - The event "Hire a chief operating officer" does show "2.0% sold, worth about $10.8B". The cap table in S2 has eight retention rows (-4.8% in all).
  - The patent suit reads "Settle: Cash -$25,684,174.[-$30.8M]": the text and the bracket disagree in the same line (Hard severity ×1.2).
  - "Cross-license: give one of your technologies" does not say which; the log later said "Reduced-Instruction Processors".
- **Cause:** `src/sim/rivalSelectors.ts:389 pendingOffers` builds choices with `scaleTextFigures` and `choiceCashHint` only. It never runs `eventExplain.previewEffect` (the lines events get from `pendingEventPreviews`), and the `{amount}` parameter text is not severity-scaled.
- **Fix:** give offers the same preview lines as events. Render `{amount}` through the cash scaling. Name the tech that cross-licensing gives away.

#### D10. Event text still prints unscaled numbers for board pressure, burnout and morale, and roll losses have no $
- **Kind:** display bug.
- **Where:** event dialogs. Screenshot `mid-s2-event-text-unscaled-burnout.png`.
- **What the player sees:**
  - "Board pressure +10", previewed as "0 -> 14 of 100" (S1, a tech modifier ×1.4).
  - "Burnout +4 for all staff", previewed as "+4.8" (Hard).
  - "Morale -4", previewed as -4.8 (Hard).
  - Losing branches have no amount: "otherwise cash -8 weeks of revenue" ("Fight in court", "Contest the findings", "Dispute the charges").
- **Cause:** the `src/sim/eventText.ts` token kinds cover cash, users, awareness, quality, freshness, equity, mul and add. There is no token for `board`, `burnout` or `morale`, and no $ for the `else` branch of a roll.
- **Fix:** add those tokens (with severity × `pressureMult`) and a bracketed amount for the losing branch of a roll.

#### D11. The pay-policy log line floods the log
- **Kind:** UI bug.
- **Where:** Dashboard → Log; Events. Screenshot `mid-s1-log-pay-policy-spam.png`.
- **What the player sees:** "Pay policy: 2 raises (+$309/wk)" nearly every week. It was 5 of the 8 visible log lines in S1, burying earnings results and rival moves.
- **Cause:** `src/sim/systems/staff.ts:354` logs every week with any raise.
- **Fix:** roll it up quarterly ("Pay policy this quarter: 31 raises, +$4.1k/wk"), or log at the `detail` level only.

#### D12. The auto-rehire preview says "about 0.0 quits a year" but people leave every year through events
- **Kind:** display bug.
- **Where:** People → Standing policies. Screenshot `mid-s2-policies-preview-388-staff.png`.
- **What the player sees:**
  - S2, 388 staff: "about 0.0 quits a year at today's morale, about +$0/wk in hiring fees".
  - Yet the cap table shows eight "A Rival Is After Your Star" departures, and S1's auto-rehire fired after "A Key Manager Resigns".
- **Cause:** `src/ui/screens/people/PolicyPanel.tsx:131` uses the staff-step quit model only. Event and offer losses (`star_poached`, manager resigns) are not counted.
- **Fix:** add the trailing 52-week departure count (all causes) next to the model estimate.

#### D13. The People "Hardware … Design" chips filter by engineer specialty, not research assignment; product names collide
- **Kind:** UI bug.
- **Where:** People → Staff filters; Products → Team picker. Screenshot `mid-s1-people-data-chip-is-specialty.png`.
- **What the player sees:**
  - The research alert says "9 on Data / AI … move them on the People screen". Clicking the "Data" chip shows "Nobody matches these filters", and there is no chip for "researching Data".
  - In S2 the assignment menu lists "Product: pc 1" twice (the live v4.4 and the v5.0 in development).
- **Cause:** `src/ui/screens/people/staffLogic.ts:35` defines the chips as `spec:<discipline>` with `group: 'specialty'`, and the group has no visible label. The assignment labels (`assignment.ts:17`) use the name only.
- **Fix:**
  - Label the group "Specialty".
  - Add an "On research: Hardware … Design" chip group.
  - Show the version in product assignment labels ("pc 1 v5.0 (in development)").

#### D14. Research can sit idle for years at speed; the alert exists but nothing stops the clock
- **Kind:** design question.
- **Where:** Dashboard alerts; Tech Tree queue. Screenshot `mid-s1-research-idle-years-at-speed.png`.
- **What the player sees:**
  - S1: after Multicore Processors finished at tick 1431, the remaining queue item waited on an unqueued prerequisite. Research stayed idle until tick 2020: **about 590 weeks at 864 RP/wk**.
  - The Dashboard said so ("Research is idle (864 RP/wk going into the banks)"), but at 4x a player only sees the Dashboard between events.
  - It happened again in S3 (120 weeks).
- **Cause:** `researchExplain.ts:researchAlerts` raises the alert, but no auto-pause exists for it (only the money pause does).
- **Fix:** add a one-time auto-pause or toast when research goes idle, as the money pause does, with the "Queue X first" button inline.

#### D15. Hard and Brutal mid games stagnate with idle cash and few sinks
- **Kind:** design question.
- **Where:** Dashboard; Finance. Screenshots `mid-s2-dashboard-2005-hard.png`, `mid-s3-dashboard-1995-brutal.png`.
- **What the player sees:**
  - **S2 (Hard):** revenue $37.8M/wk in 2006 and $36.0M/wk in 2024, while cash went $5.9B → $74B.
  - **S3 (Brutal):** revenue $0.72M → $0.70M/wk over 1995–2008, while cash went $111M → $807M.
  - Research was 70 RP/wk with capped banks, morale 33, and 18 of 36 staff in sales against a 539% sales overload.
  - In both, rivals were not for sale (D6). New categories were 3–6 research-years away ("Touchscreen Smartphone Hardware" needs three prerequisites at 2.9, 5.3 and 5.9 years). Hiring pools offer 4–7 candidates.
  - Caveat: S2 and S3 were played mostly at speed with standing answers after about 2008, so some of this is under-management. But the only levers that turn cash into growth (more researchers, capacity) are rate-limited by the candidate pool, not by money.
- **Cause:** design (M26 M5, still open). The candidate pool size (`economy.poolSize`) does not scale with cash or size. Research costs scale `× (1 + 0.04 × owned)` and with the era multiplier (80 in era 4).
- **Fix:** an owner decision. For example, a paid recruiting drive (cash → candidates), contract research (cash → RP at a premium), or acquirable mid-size rivals (D6).

## Also seen (known, not re-filed)
- **Fulfilment capacity still caps hits for years (M2).** S1 support at 590% → 1,523% (84.6% of demand unfilled in 2016) until era 5's capacity step. Contracts are capped at 0.5x in-house. This is also what drives D1.
- **Earnings calls and board pressure on Hard.** Board pressure on Hard rose to 57 by 2020 from missed quarters while equity stayed at 67%. It is harmless, but alarming to read.

## What works
- **No compute before era 4.** The bundle works, and device compute is small and never throttles (fill 1.00 on every device in S2). When fill is 1.0, the handoff saves a third, as designed (S1: $98.4M → $65.6M/wk).
- **B6 users → cash** previews are exact and readable: "Users: this product sells units, so the change is cash: −$20.3M (26 weeks of its $7.8M/wk gross profit)".
- **B7 floor and B10 era text.** "Rebrand" $300k–$360k in era 4 → $535.9M in era 5. Era text reads obsolescence ×1.18 on Hard and ×1.17 on Brutal.
- **Standing policies.** The raise preview is clear ("Raises now: 173 people, +$45.4k/wk"). Auto-rehire filled a vacancy the same week with a log line.
- **Researcher default** names its reason on the Hire row.
- **Cap table** chains every change: events, angel ("15.0% of your stake sold, −14.2%"), Series A, IPO, retention equity, COO. The investor target is shown with weeks left and the board effect.
- **Stock split** at $1,010 → $101, logged on the Events screen.
- **Strategic stake** flow: the price, premium, board seat and value-after are all stated before the confirm.
- **Event previews for equity** in events (COO, veteran stake, bubble round) give the $ worth of the stake.
- **Term sheet** explains pre-money vs valuation ("they priced you at 77% of it: market mood, negotiation noise …").
- **Performance and layout** held at 388 staff and 61 products. No overflow at 1280 or 1920.

## Not covered
- Coordination seats: no screen shows seat weights, so a player can't see them. No anomaly in team RP was noticed.
- A completed rival acquisition (D6: never affordable by hand). The confirm and integration screens for a rival were not reached.
- Owning compute (no datacenter tech was finished in any session). Device compute after the handoff on a hardware company (S2 never got a compute tech).
- Story difficulty; touch input; the leaderboard.

## Counts and top 10

Blocker 0, major 8 (D1–D8), minor 7 (D9–D15). 15 findings, each with at least one screenshot.

1. D1: the compute handoff doubles the bill when fill < 2/3 (rents desired demand); no preview or log.
2. D2: rented compute is frozen after the handoff; the throttle has no Dashboard alert and no Finance line.
3. D3: era-4 compute appears unannounced at 50–57% of spending; the named exit techs are era-5 locked.
4. D4: no per-product compute cost; margins read 95% for products that pay 12 points of compute.
5. D5: "weeks of burn" event prices include compute ($47M offsite, $56M counteroffer).
6. D6: no rival purchase is ever affordable in eras 3–5; the small rivals can't be bought; a stake-first route is unlabelled.
7. D7: the mood chip says "Boom … price lower" and "Bust … price higher"; the bust is named "Mania".
8. D8: equity-for-cash event rounds are priced at a 6–56x discount: dead options.
9. D9: rival offers show no $ for equity, and their amounts are unscaled ($25.7M text vs $30.8M bracket).
10. D10: board, burnout and morale numbers in event text are unscaled; roll losses show no $.
