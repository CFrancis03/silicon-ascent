# Mid-game play-test, M26 item 1 (eras 2 and 3)

Date: 2026-12-14. Branch `m26/playtest-mid` (from `release/v1`). Screenshots are in `reports/playtest-m26/` (`mid-NN-*.png`). This is the report only: no game code was changed. A second tester covers eras 4–6 and the endgame. Findings F1–F24 from M24 are not repeated unless they have regressed or were only half fixed (M11).

## Method

Chromium (Playwright) against the Vite dev server on port 5511, with no leaderboard URL. A small driver on port 5512 kept one browser open between commands. Both were stopped at the end. I played at 1440x900, and S3 at 1280x720. Screenshots use deviceScaleFactor 1.

Every session started from a bot-played save, built with the `e2e/lateGame.ts` strategy bots and loaded through the game's own **Load slot** button. After that, everything was played by hand:
- hires, poaching and bulk reassignment, and salary changes;
- the research queue and doctrines;
- new products, new versions and updates, and a port;
- price and marketing;
- office moves, an IPO, and funding and M&A screens;
- about 70 events.

Events were read one by one. Once I had picked an answer for a repeat event (for example "Quarterly Earnings Call" or "A Rival Is After Your Star"), I gave the same answer by title on later occurrences. I advanced time with `.`, a quarter at a time. To save clicks I queued research techs in batches through the UI store's `dispatch`, which sends the same action as the Queue button. Each candidate finding was traced to its cause in `src/` and checked with headless scratch scripts where needed (scratch only, not committed).

| # | Session | Seed | Played | Reached |
|---|---|---|---|---|
| S1 | **Hardware** on **Normal** | 31, bot save at tick 330 (1984-04-30, 27 staff) | By hand to about tick 812 (1993-05), about 480 weeks. Adopted Premium; launched a console and a PC (both hits); updates, new-version preview, price change; HQ then Campus moves; hired and poached up to 174 staff (117 ops); IPO 1987-08 ($51M) and 20+ earnings quarters; about 25 events | **Era 3** (began 1992-01-13); public company, 174 staff |
| S2 | **SaaS-strategy** company on **Hard**. SaaS unlocks in era 5, so in eras 2–4 this is a business-software company: office suite, databases, dev tools, then a web storefront | 44, bot save at tick 700 (1991-06, era 2) | By hand to tick about 1305 (2003-01), about 600 weeks. Research queue rebuilt several times; poaching; Corp Dev and the M&A screen; funding screen; Dot-Com Mania (1999-01), the crash (2001-07) and the era 4 event; about 35 events | **Era 4** (began 2002-01-14), so the era 2→3 and 3→4 transitions were both seen by hand. 243 staff, $4.1B cash, private |
| S3 | **Platform** (4 OSes plus games) on **Normal**, at **1280x720** | 52, bot save at tick 340 (1984-07-09, 25 staff) | About 100 weeks to 1986-06. New game on the newest OS, a port attempt, hires, research reorder, about 6 events, a screen-by-screen layout check | Era 2; 27 staff |

Lag measured (dev build, 1440x900):
- `.` single-step: 50–140 ms per week, at both 174 and 243 staff.
- Screen switch: 80–165 ms. People takes 217 ms at 174 staff.
- A tick takes about 180 ms with People open, against about 125 ms on the Dashboard (see M21).

## Findings

Severity: blocker / major / minor / polish. **★ = the top 5, fix these first.** Each finding gives the screen, what the player sees, what confuses them, the cause, and a proposed fix. Real sim bugs are flagged **[SIM BUG]** and listed again at the end.

### Blocker

None. Nothing stopped a session, and nothing corrupted a save.

### Major

#### M1 ★ Every revenue estimate in the product screens is 2–7x too low, and the successor comparison sets real revenue against that estimate
- **Screen:** Products → detail → Marketing ("est. revenue then"); New product / New version → Live quote "Est. revenue / wk"; New version → comparison table. Screenshot `mid-15-successor-compare-apples-oranges.png`.
- **What the player sees:**
  - S1, console: marketing preview "est. revenue then $60k/wk" while the product was already earning $182k/wk.
  - S1, Garage PC: the New version table puts "Revenue / wk: Garage PC now **$2.4M**" next to "New version at launch **$447.7k**". On that evidence, replacing a hit looks like a disaster.
  - S3, new Game: the quote said "Est. revenue / wk **$10.6**". It launched and earned $24.2k/wk.
  - S3, os 1: the marketing preview reads "est. revenue then $11.6k/wk" while it earns $21.9k/wk at the same awareness.
- **Confusion:** the only forward-looking numbers for marketing, pricing and successors are wrong by a large factor, and always in the same direction. Players learn to ignore them, or avoid good moves (successors, more marketing).
- **Cause:** `src/sim/marketingExplain.ts:marketingOutlook` (`revenueAt`) computes `pool $/yr ÷ 52 × share` for the **target segment only**. The real demand in `src/sim/systems/market.ts:runPools` covers every segment that buys the category. It converts the pool into units with `Q = size × mix / (ref × K.baseInsideShare)` and then multiplies by the product's own price, so a 0.5 base inside share alone doubles real demand. The designer's "Est. revenue / wk" (`Designer.tsx:382`, tooltip "Pool x share") uses the same naive formula, at launch-week awareness. Checked headlessly on the S2 save (scratch `verify_rev.ts`): real demand / preview "now" = 2.5x, 3.7x, 4.4x, 4.6x, 5.0x and 6.9x for its six live products. **[SIM BUG]** (display selector; no rules change).
- **Fix:**
  - Compute the estimates with the same per-segment unit/price path as `runPools`, for example a `demandAt(view, entry, awareness)` shared with the market system.
  - In the successor table, compare like with like: the old product's estimate against the new one's estimate, with actual revenue on its own row.
  - At launch, show the expected ramp ("week 1 ~$X, after ~N weeks ~$Y") instead of one launch-week figure.

#### M2 ★ Fulfillment capacity caps hits for years, and the only way out is quarterly poaching busywork
- **Screen:** Dashboard alert; product detail "Fulfillment: ops channel". Screenshots `mid-04-ops-483-dashboard.png`, `mid-05-pc-hit-capacity.png`.
- **What the player sees:**
  - S1, 1990: the PC was a hit with $1.27M/wk of demand but earned $262k/wk. Ops utilisation was **483%**.
  - When the PC launched, the console fell from $182k to $71k/wk, because both share one ops channel. The designer gave no warning.
  - The alert says "Hire for it." The hiring pool gives about one ops candidate every 6 weeks.
  - The only real lever is poaching, which has a 13-week cooldown per rival. So every quarter meant about 6 poaches plus 6 hires, for 4 years, until 117 of 174 staff were ops.
  - S2 (Hard) loaded with sales at 309%.
- **Confusion:**
  - The game never says how much money the cap loses each week, or that a second product splits the channel.
  - The alert never mentions poaching or the capacity techs (contract assembly x1.25, just-in-time x1.3, channel partners x1.25).
  - The fix is pure clicking, not a decision.
- **Cause:**
  - `src/sim/staff.ts` ops capacity: only the `ops` role adds to `fnOps`.
  - `BALANCE.market.capPerOut` per era.
  - Candidate pool `poolSize`/`refreshWeeks` in `balance.ts` do not scale with the size of the shortfall.
  - The alert (`src/ui/alerts.ts:44`) has no $ figure and no links.
- **Fix:**
  - Put the lost revenue in the alert ("ops at 483%: about $1.0M/wk of demand unfilled").
  - Add a "Hire N ops" bulk action, or an outsourcing contract ($/wk per unit of capacity). This turns it into a cost decision.
  - Scale candidate supply with company size.
  - Name the capacity techs in the alert.
  - Warn in the designer when a new product shares an over-used channel.

#### M3 ★ The New product designer pre-ticks every engineer, including the whole research staff, and benched managers
- **Screen:** Products → New product → Team. Screenshot `mid-01-designer-default-team.png`.
- **What the player sees:**
  - S1: opening the designer ticked 16 people. Pressing Start moved them all, and RP/week fell from 13.7 to 6.9.
  - S3: it pre-ticked 13 of 25 staff, namely all 10 engineers (all on research) plus the 3 benched managers, for a small game.
  - The quote shows dev weeks and quality but no research cost, and does not mention the 4-week ramp.
  - Undoing it took about four rounds of bulk reassignment and cost another 4-week ramp.
- **Confusion:** "start a product" silently means "stop most research". A mid-game company with 20–200 staff and no idle engineers always hits this.
- **Cause:** `src/ui/screens/products/labels.ts:defaultTeam`. When idle staff has no engineer, the pool becomes `free.filter(e => e.role === 'engineer' || idle.includes(e))`, which is every engineer on research plus every idle non-engineer.
- **Fix:**
  - Default to idle staff only, or to an empty team with a "suggest a team (N engineers, M designers)" button.
  - Cap the default size at what the quality target needs.
  - Show "RP/week: 13.7 → 6.9; 16 people ramp for 4 weeks" in the quote, as the research push preview already does.

#### M4 ★ Research quietly idles or wastes points at scale
- **Screen:** Tech Tree → research queue; People. Screenshots `mid-09-queue-slot-hog.png`, `mid-19-research-crawl-54-researchers.png`, `mid-20-queue-stuck-idle.png`.
- **What the player sees:**
  - **(a) Slot hog.** Slots go to the first startable items in the queue, even when their discipline earns about 1 RP/wk. In S1, "Local Area Networks" held one of 2 slots for over 3 years (69%, 53 wk) while the Hardware and Software banks sat at cap with "Points above the cap are lost". In S3 (1 slot), 3 of 5 banks were capped and losing points while one 47-week item ran. Fixing the order took about 15 Up/Down clicks.
  - **(b) Wrong default.** Every hired researcher goes to Hardware, whatever the company does. In S2, a software company, 43 researchers were on Hardware with no hardware tech queued: 62 RP/wk, half of all research, went straight into a capped bank.
  - **(c) Silent stall.** In S2 the queue ran down to two items whose prerequisite (Cryptography Libraries) was not queued. Research then sat idle for **34 weeks** at 248 RP/wk with every bank capped. The Dashboard gave no alert. "Set as target" only highlights the path; nothing queues the prerequisites.
- **Confusion:** big research teams look busy. The waste only shows in red text in the queue panel, on a screen you have no reason to open.
- **Cause:**
  - `src/sim/systems/research.ts` (lines 54–57): active items = the first `slots` startable entries in queue order, with no check that the discipline earns RP.
  - `src/sim/economy.ts:defaultAssignment`: researcher → `B.defaultResearchFocus` ('hardware').
  - The UI Hire button (`src/ui/screens/People.tsx:73`) passes no assignment.
  - Bank overflow is lost by design (bank cap = 26 weeks × rate).
- **Fix:**
  - Add a Dashboard alert when a bank is at cap or no research is active ("Research idle 6 wk: 248 RP/wk lost").
  - Add a "Queue path" button next to "Set as target".
  - Give slots to the items whose banks can pay, or show a per-slot rate.
  - Let the Hire row pick a discipline, defaulting to the discipline with the most queued work.

#### M5 ★ The mid-game has no visible goal: the victory paths are closed, cash piles up, and M&A is out of reach
- **Screen:** Dashboard → Victory paths; Finance → M&A. Screenshot `mid-17-dashboard-1992-no-goal.png`.
- **What the player sees:**
  - From 1984 to 2003, every victory bar reads 0% or "Opens in era 5/6". Dominance read 5% in 2002 with no way to act on it.
  - Revenue in S2 was flat at $6.6–7.2M/wk from 1993 to 1998, while cash grew to $2.4B (and $4.1B by 2003) with nothing to spend it on.
  - Corporate Development (the M&A unlock) took S2 until 1997. Even then, every buyable rival cost $26–38B: 5–8x the player's $4.7B valuation, and 6x the player's revenue on Hard.
  - The funding panel still offers a "Seed" round of $212M–$850M to a company with $395M/yr revenue and $2.4B cash.
- **Confusion:** a player in eras 2–3 cannot tell what they are working toward, or whether they are on track. Hard just makes rivals bigger, with no catch-up lever.
- **Cause:**
  - `BALANCE.victory`: paths open in era 5/6.
  - No mid-game milestones exist.
  - M&A prices come from `valuation.ts` rival valuations, with no mid-game target in range.
  - The funding ladder (`laterRounds`) ignores scale.
- **Fix:**
  - Add mid-game milestones with small rewards ("lead 2 segments", "IPO", "top-3 in revenue") and show them on the Dashboard as "next goal".
  - Show the progress the open-later paths would have today ("if Dominance were open: 1 of 5 segments").
  - Add buyable targets in range: startups that grow with the era, and distressed rivals during the dot-com crash.
  - Add cash sinks with a strategic payoff: buybacks, acquisitions of research teams, and moonshot funds.
  - Hide seed and angel rounds once revenue is above their range.

#### M6 Event choices that sell equity, give away tech or lay off staff are not priced
- **Screen:** event dialogs. Screenshots `mid-06-patent-crosslicense.png`, `mid-21-dotcom-mania-scale.png`, `mid-25-defensive-round-equity-unpriced.png`.
- **What the player sees:**
  - "Raise a bubble round": +$35.3M for **5% equity** of a $4.7B company (about $235M).
  - "Raise a defensive round" (S3): +$215.9k for 4% of a $117M company (about $4.7M).
  - "Take a bridge round": +$17.7M for 6%.
  - The cash side gets a computed `[+$35.3M]`; the equity side gets nothing.
  - The cross-license offer said only "they gain a technology". It gave Vanguard my **Open-Architecture Personal Computer**, the tech behind my PC monopoly. "Free Software → Embrace it" has the same hidden cost.
  - "Cut deep" does not say who would be let go.
- **Confusion:** the dangerous half of these choices is the half with no preview, and the cash half is tiny at mid-game scale.
- **Cause:** `src/sim/eventExplain.ts:previewEffect` has no case for `equity`, `investorTarget`, `boardPressure`, `rival` (`giveTech`) or `layoff` (`default: return`). Which tech is given is deterministic (`src/sim/events.ts:transferableTech`: the most recently acquired tech the rival lacks), so it can be shown.
- **Fix:**
  - Add preview lines such as "Equity 78.4% → 73.4% (about $235M at today's valuation)", "Vanguard gains Open-Architecture Personal Computer (you sell 3 products on it)", "Lays off 49 people, mostly ops (-$X/wk capacity)" and "Board expects $1.9B/yr by 2001".
  - Scale "N weeks of burn" bubble-round cash to valuation, so it is a real choice.

#### M7 IPO: the first-quarter expectations extrapolate hyper-growth, so a new public company misses every quarter
- **Screen:** Finance → IPO confirm; earnings call; Finance → Valuation. Screenshots `mid-07-ipo-confirm.png`, `mid-08-first-earnings-miss.png`, `mid-18-marketcap-below-cash.png`.
- **What the player sees:**
  - S1 IPO'd in 1987-08. The IPO confirm shows float, cash raised and equity after, but **not** the expectations you are signing up to.
  - The first quarter missed by 34%, and misses followed almost every quarter.
  - Board pressure reached 30.
  - By 1993 the market cap ($324M) was **below net cash** ($345M), even though the company was profitable.
- **Confusion:** the player did nothing wrong. The game set expectations from the pre-IPO growth spurt and gave no warning.
- **Cause:** `src/sim/finance.ts:withDefaultGuidance`. Next quarter = this quarter × (1 + QoQ growth), clamped to `guidanceGrowthMax` = **+30% per quarter** (`balance.ts:670`). A company that grew fast in its IPO quarter is expected to keep compounding 30% a quarter. The valuation's growth term then punishes the misses.
- **Fix:**
  - Show "first-quarter expectation: $X revenue, $Y net income" on the IPO confirm.
  - Base guidance on a trailing 4-quarter growth rate with a lower cap (for example +8% a quarter), or let the player issue guidance.

#### M8 An update or port on a product with no team is accepted, then stalls for years without a word
- **Screen:** Products list and detail. Screenshot `mid-16-update-stalled-3yr.png`.
- **What the player sees:**
  - S1: "Release update" on the console was accepted with 0 engineers assigned. It sat at **0%, "stalled", for 3 years**.
  - During that time the list's revenue column showed "0% stalled" instead of the $1.6M/wk the console was earning.
  - No Dashboard alert.
  - The S3 port confirm ("A port costs update-sized work (13.8 dev points)") is the same trap: none of the games had a team.
- **Confusion:** the player thinks the update is coming. Meanwhile the product's revenue disappears from the list.
- **Cause:** the update/port action does not check team size. The list row replaces the revenue cell while a build is pending. `src/ui/alerts.ts` has no alert for a stalled build.
- **Fix:**
  - Block, or warn, when the team is 0 ("Nobody works on console: assign engineers or this never finishes").
  - Keep revenue in the row and show the build state beside it.
  - Add a Dashboard alert for any build stalled more than 4 weeks.

#### M9 "Set salary to market" has no raise-only mode and cuts pay for poached staff
- **Screen:** People → bulk salary; Dashboard alert.
- **What the player sees:**
  - S1: the alert said 86 people were under 90% of market, and pointed to "Set salary to market". Pressing it also **cut** 40 poached people, who were paid about 3x market, back to market rate.
  - The underpay alert comes back every quarter as wages re-index: 97 people in S2 (2002) and 13 in S3.
- **Confusion:** a button offered as the fix for underpay quietly cuts pay too, which costs morale and raises quit risk. The recurring alert turns into a chore.
- **Cause:** the bulk salary action sets everyone selected to market, both ways. Market wages re-index each quarter.
- **Fix:**
  - Default to "Raise to market (only those below)", with a separate "Reset to market".
  - Offer an "index salaries to market automatically" policy, with its $/wk cost shown.

#### M10 Platform strategy is invisible on the platform itself
- **Screen:** Products → OS detail; game detail → Port to host. Screenshot `mid-24-port-no-comparison.png`.
- **What the player sees:**
  - S3 had 4 OSes. os 1 (quality 48) hosted all 4 games. os 3 (quality 70) hosted none.
  - The OS detail shows "USERS 0". It does not show the 71.7k installed base, the 4 hosted products, the ecosystem or network-effect bonus, or the 62% platform share the company holds.
  - The installed base is only in the Users tooltip. The hosted count only appears in the Retire confirm.
  - The Port dropdown lists hosts with their fee but **without** their installed base. The New product designer does show the base, so the two places disagree.
  - The port confirm shows only dev points, with no effect on share or revenue.
- **Confusion:** the core decisions of a platform company are hard to make with these screens: which OS to consolidate on, where to port, and whether to retire the old OS.
- **Cause:** `src/ui/screens/products/ProductDetail.tsx` renders platform data only in the Retire confirm (lines 308–309) and the Users tooltip (line 537). The port select (line 321) omits `base`. The ecosystem and network terms are computed in `src/sim/market.ts:constUtilityInto` but never exposed on the platform.
- **Fix:**
  - Add a "Platform" card to platform products: installed base, hosted products (yours and third-party), fees collected, and network plus ecosystem utility.
  - Show the base in the port list.
  - Preview the port's utility change, as the designer's attractiveness table already does.

### Minor

#### M11 Event `users` effects still do nothing for unit-sale products (F4's content half)
Screenshots `mid-03-event-users-unit-sale.png`, `mid-12-event-free-option.png`. M24/M25 added the preview line "Users: none, this product sells units, so the users part does nothing". That is honest, but the content was never changed:
- "A Retail Chain Wants You" (`src/data/events/market.ts`) has **only** users upsides, so for hardware and box software it is a dead event.
- "Move to a new supplier: sales -8% while you retool, but quality +2" (`src/data/events/ops.ts:69`) applies its cost as users, so it is a **free +2 quality**.
- "Critical bug → Recall and reship" (`ops.ts:111`, users -10%, quality +4) is likewise a free +4 quality.

About 23 effects use `users:`. Fix: map `users` to units or demand for unit-sale products (for example a demand multiplier for N weeks), or rewrite these choices per business model.

#### M12 Era transitions: what changes is unexplained, the numbers disagree, and the timing is fixed
Screenshots `mid-14-era3-transition.png`, `mid-23-era4-transition.png`.
- S1's revenue halved within 40 weeks of era 3. The era event says only "obsolescence x1.15", and nothing names which segments or categories shifted.
- On Hard (S2, era 4) the text says "obsolescence x1.15" but the computed line says "x1.18". The text is not scaled by difficulty.
- All three transitions I saw happened in the first week of their window's earliest year: 1992-01-13 (S1 and S2) and 2002-01-14 (S2). The tech-based era progress is met years early (`eraTechTarget` 0.37, `src/sim/systems/world.ts:eraProgressOf`), so era dates are in practice fixed. Both are about 3 years ahead of `eraYears` (1995, 2005).
- "The Phone Eats the Desktop: touchscreens, app marketplaces" lands in January 2002.

Fix:
- Show an era-change summary: segments growing or shrinking, categories obsoleted, and your products at risk with their expected revenue change.
- Write the difficulty-scaled value into the event text.
- Have balance check whether era 3 and era 4 should start nearer 1995 and 2005.

#### M13 Capacity alert gives impossible advice, and a full office is silent
Screenshot `mid-13-cap-alert-wrong-advice.png`.
- At the office cap, the ops alert says "The office is full, so you cannot hire: move staff from research or engineering over, or let someone go" (`src/ui/alerts.ts:13`, `CAP_FIX`). That is impossible, because only the `ops` role adds ops capacity. It also ignores the Campus move, which was available.
- With no capacity alert active, a full office gives no alert at all. Poaches and hires then fail with only a toast.

Fix: say "Move to Campus (cap 400) or let someone go"; drop the reassignment advice. Add a "Office full (130/130)" alert.

#### M14 Garage-era events fire for large public companies
Screenshot `mid-10-garage-event-public-co.png`. In 1988, "The Bank Manager Wants a Word" (an equipment loan and extension cords) fired for a public company with $92M cash. An "analyst who has covered you for three years" event came 8 weeks after the IPO.

Cause: the 11 events in `src/data/events/garage.ts` are gated `era(1, 2)` only.

Fix: add a size or stage condition (for example staff < 30 and not public), or gate them to era 1.

#### M15 The dot-com bubble barely registers for a profitable company
Screenshots `mid-21-dotcom-mania-scale.png`, `mid-22-bubble-bursts.png`.
- In S2 (Hard), Dot-Com Mania began 1999-01, the last year of its window, and the crash came 2001-07. Apart from the two dialogs, the bubble shows nowhere: no Dashboard or Finance indicator that valuations are running at up to x1.9 (`BALANCE.world.episodes.dotcom.bubble`), and no hint that this is the time to IPO or raise. Revenue moved with demand (+40%, then -30%), but the player cannot see why.
- The crash's choices (+15 board pressure, a 20% layoff, or a bridge round) mean little to a private company holding $3.5B.

Fix:
- Show a "Market mood: boom (valuations x1.6)" chip in the header or on Finance, with a hint that boom-time rounds and IPOs price higher.
- Let the crash offer distressed acquisitions (see M5).
- Scale the round sizes to valuation (see M6).

#### M16 Doctrines: no side-by-side comparison, and "Adopt" only queues
The doctrine panel lists one doctrine's effects. Its locked-out alternatives must be opened one by one. "Adopt doctrine" adds it to the research queue, and the queue label stays stale for a tick. The ETA differs between the side panel (4 wk) and the queue (6 wk). Fix: a comparison table of the alternatives in the doctrine panel; label the button "Queue doctrine (N wk)" and use one ETA.

#### M17 The price box has no preview
Typing a new price shows only "0.25x reference; unit margin $28.8 (96%)". Nothing shows the share or revenue effect until four weeks after you apply it (and you can only change it once per 4 weeks). Fix: show "at $X: share ~Y%, revenue ~$Z/wk, margin W" live, using the corrected estimate from M1.

#### M18 The quarterly earnings call is busywork, and some modifier text is opaque
Screenshot `mid-02-event-network-effects.png`.
- Every 13 weeks the same three choices come up. I gave the same answer for 20+ quarters.
- "Sentiment x0.94" is never turned into a share-price or valuation effect.
- "Network effects x1.1" does not say whether any of the player's products have network effects. None of S1's did.

Fix: make the call a standing policy (guidance style) that the player can revisit, and pause only on a miss or beat beyond a threshold. Translate effects into the player's terms ("valuation about -$20M"; "affects 0 of your products").

#### M19 Every product shows "Decline" while revenue grows, and dead products linger
Screenshot `mid-11-all-decline-stage.png`. In S1, all five live products read "Decline" in a year when total revenue rose. The stage tooltip explains freshness, but nothing on the Dashboard flags products under the freshness floor. Obsolete kit computers sat at $0/wk for years with no prompt to retire them. Fix: an alert for products below the freshness floor ("3 products need an update or successor"), and a "retire" suggestion for $0 products.

#### M20 M&A rows hide the real reason and the scale
- Fast followers and open collectives show the capability reason first; the "can't be bought, at any price" rule comes later in a long line.
- The cash reason prints a raw number: "Not enough cash ($37,610,827,850 needed)".
- "gain 17 techs, 10 products, 26.5 RP/wk (team costs $22k/wk)" does not say what those products earn.

Fix: lead with the blocking rule, format money, and show "their revenue $49M/wk".

#### M21 People screen lag at 170–240 staff
At 174 staff the People screen takes 217 ms to open. A tick with it open takes about 180 ms, which is over the 125 ms budget at 4x, so 4x drops frames there. The designer's team checkbox lists also run to 40+ rows. Fix: virtualise the staff table and the designer team list, or don't re-render the table on ticks when it is not visible.

#### M22 At 1280x720 the header wraps and the product detail clips
Screenshot `mid-24-port-no-comparison.png` (1280x720).
- The header wraps "Save / Load" to a second row, which costs about 40 px of a 720 px screen.
- In the product detail, the attractiveness table's last column is cut off ("$91.") and the Port select runs past the panel edge.
- While the detail is scrolled, the left half of the screen is empty, because the product list does not stay in view.
- The doctrine Tip popup covers the research queue's Up/Down buttons.
- The People table scrolls horizontally (1426 px in 980 px).

Dashboard, Finance, Rivals and Events fit. Fix: let the header compress (icon-only Save), make the detail table scroll horizontally inside its card, and make the list sticky or collapsible.

### Polish

#### M23 Money text: toast spam and mismatched figures
- Toast "Weekly net -$567/wk (Profitable runway)" reads as a loss, but it is the change in net. Four of them stack after one round of hiring (`mid-12-event-free-option.png`). Cause: `src/ui/moneyText.ts:runwayNoteText`. Fix: "Weekly net down $567 (still profitable)", collapsed into one toast.
- Event text and computed cost disagree: "-8k" vs [-$12.8k]; "Cash -30k on lawyers" vs [-$172.8k] (era scaling). Fix: generate the text figure from the computed one.
- "Their salary +30%" gives no $ amount.

#### M24 Market headline contradicts itself
"You lead no segment. Your best is Gamers at 39% (a segment counts as led from 30% share)" (S3; also S1 at 31%). Leading also needs the top share, which the line does not say. Cause: `src/ui/screens/market/headline.ts`. Fix: "…39%, second to Ironclad (43%)".

#### M25 Small wording and stale-state issues
- "find a ops".
- A stale bulk-salary result message stays in the product team panel after you leave and come back.
- The candidates table still lacks a "leaves in" column (F18's remainder; not a regression).
- The funding stage label stays "Angel" for a $4.7B company (see M5).

## Counts

Blocker 0, major 10 (M1–M10), minor 12 (M11–M22), polish 3 (M23–M25). 25 findings. All 25 screenshots are referenced.

**Top 5 to fix first:**
- M1: revenue estimates 2–7x low.
- M2: fulfillment cap plus poaching busywork.
- M3: the designer strips research.
- M4: research idles or wastes silently.
- M5: no mid-game goal.

## Real sim bugs (separate from design and display work)

1. **M1:** `src/sim/marketingExplain.ts:marketingOutlook` (and the designer and successor estimates built on the same formula) leaves out non-target segments and the `price / (ref × baseInsideShare)` unit conversion that `systems/market.ts:runPools` applies. Revenue previews are 2.5–6.9x below the sim's own demand (headless check on the S2 save). Selector fix; no rules change.
2. **M6:** `src/sim/eventExplain.ts:previewEffect` drops `equity`, `investorTarget`, `boardPressure`, `rival.giveTech` and `layoff` effects (`default: return`), so those choices preview as free. Selector fix.
3. **M11:** event `users` effects are no-ops on unit-sale products, which makes some cost-bearing choices free (`ops.ts:69`, `ops.ts:111`). Content/effect fix. F4's content half, still open.
4. **M14:** garage-flavoured events are gated `era(1, 2)` only and fire for large public companies. Content gating fix.

Design questions for the owner (not bugs):
- New researchers default to Hardware (M4b).
- IPO guidance clamp of +30% a quarter (M7).
- Era dates pinned to the window minimum (M12).
- Whether Hard rivals at 6x the player's revenue with no catch-up lever is intended (M5).

## Not covered

- Brutal and Story difficulty; scenario starts other than bot saves.
- Selling the company: I read the buyout quote but never solicited one.
- Acquiring a rival. All were out of cash reach, or "can't be bought", so the acquire flow was not completed. Buying a startup was not tried either.
- Taking a loan or a term sheet in S2 or S3 (only read the panels).
- Compute (era 4+).
- A full era 2→3 transition on a platform company: S3 stayed in era 2.
- Touch input; the leaderboard.
- Eras 4–6 and the endgame: the other tester.

## What already works well

- **Event previews:** before → after lines with computed cash in brackets (for example "Awareness 59% → 71%", "Quality 54 → 58"). The new "users does nothing" line is honest.
- **Tech Tree effect search:** typing "ops capacity" found all 9 techs that raise it, which made M2 solvable.
- **Research queue "waiting" reasons** ("waiting: 2 research slots, in use by … Each 5 researchers add a slot (you have 6)") and the red bank-cap lines. The information is there, just not surfaced (M4).
- **Office move, research push and poach previews:** cost, ramp and before/after are all stated.
- **Successor table:** the comparison exists and the "Launching this retires Garage PC; about 70% of awareness moves over" warning is clear. Only the revenue row is wrong (M1).
- **Doctrine lock confirm:** it clearly states what is locked out for the run.
- **Earnings call and quarter log:** they state expectations against actuals.
- **Designer host list:** shows each platform's installed base and fee, and the attractiveness table updates live.
- **Performance:** stepping stayed at 50–140 ms per week with 243 staff and 300 techs.
