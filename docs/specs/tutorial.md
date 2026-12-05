# Spec: Tutorial, tips and Help → Learn (M12)

Binding: `docs/RELEASE_PLAN.md` M12. Builds on today's `src/ui/tutorial/` (step list, overlay with `data-tour` anchors, progress in localStorage keyed by run). Anchors target the **new** People layout (M10: sortable staff table, bulk *Set focus*, research push panel) and the **new** Market layout (`docs/specs/market-ui.md`). UI only: no sim changes, nothing stored in game saves.

## 1. Purpose
Pillar: **Readable depth**. The game is hard and deep; new players need a way in that doesn't slow down players who already know it. Everything here is optional and can be skipped at any level: a step, a chapter, the whole tutorial, or all tips.

Pieces:
1. **Chapters 1–3**, guided steps with a highlight and a short card.
2. **Contextual tips**: one-time cards the first time something happens, in any run.
3. **Help → Learn**: a glossary and a "How to read this screen" card per screen.
4. Entry points: "New game with tutorial" (Story or Normal), and replaying any chapter from Help.

Copy rules for all text in this spec: short sentences, plain words, second person, no exclamation marks. Step cards, tips and glossary entries ≤ 45 words; screen guide cards ≤ 80 words. Keys in copy match `src/ui/shortcuts.ts`.

## 2. State (localStorage, never in saves)

```ts
// key 'silicon-ascent.tutorial' (v2; replaces v1 { status, step, runKey })
type ChapterId = 1 | 2 | 3;
interface TutorialPersisted {
  v: 2;
  runKey: string | null;          // runKeyOf(game) of the run the tutorial is running in (unchanged helper)
  mode: 'off' | 'active' | 'ended'; // 'ended' = "End tutorial" pressed for this run (no more offers)
  chapter: ChapterId | null;      // active chapter
  step: number;                   // index in that chapter
  offered: ChapterId[];           // chapter offers already shown in this run (each offered once)
  completed: ChapterId[];         // finished in any run (Help shows a tick)
}
// key 'silicon-ascent.tips'
interface TipsPersisted { v: 1; enabled: boolean; seen: string[] }   // enabled defaults to true
```
- **v1 migration** (on load): `status 'active'` → `mode 'active', chapter 1`, step mapped by step id (ids are kept, §4.1); `'done'` → `completed [1]`, `mode 'off'`; `'skipped'` → `mode 'ended'`.
- Tutorial progress belongs to one run (`runKey`). Tips `seen` belongs to the browser: a tip seen in one run never shows again in any run or save.
- Corrupt or missing values fall back to defaults (existing `readJson` behaviour).

## 3. Entry points

**New game with tutorial.** On the New game screen, next to *Start company*. Clicking it shows an inline choice, not a new page:
> Tutorial difficulty: (•) Story: forgiving, extra cash, gentle rivals ( ) Normal: the real game
> [Start with tutorial]

- Story is preselected. Hard and Brutal are not offered with the tutorial.
- Scenario is forced to the default garage start (`BALANCE.meta.defaultScenarioId`); the side summary shows this while the choice is open. Founder loadout and seed are kept.
- Starting sets `runKey` to the new run, `mode 'active'`, `chapter 1`, `step 0`, `offered []`. The run is credited normally.
- A profile with no finished runs sees the hint line "New here? Try New game with tutorial." under the buttons. Nothing is forced.
- *Start company* (plain) ends any tutorial state tied to an earlier run (`runKey`, offers and active chapter cleared; completed chapters stay). Runs without a profile run id get a per-game UI nonce in their `runKey`, so two games on one seed never share tutorial state.

**Help → Tutorial tab** (§7): start any chapter in the current run, turn tips on or off, reset tips.

**Chapter offers** (only while `runKey` matches, `mode` is not `'ended'`, no chapter active, and the chapter isn't in `offered`):
| Offer | Condition (checked each tick) |
|---|---|
| Chapter 2 | chapter 1 completed or skipped in this run, and (non-founder staff ≥ 5, or ≥ 26 weeks since the first player launch) |
| Chapter 3 | chapter 2 completed or skipped in this run, and (`world.era ≥ 2`, or any doctrine node has status `available`, or ≥ 156 weeks since run start) |

An offer is a small non-modal card (bottom right): "Ready for Chapter 2: Running the company? About 3 minutes." [Start] [Not now]. Either choice adds the chapter to `offered`. "Not now" adds: "You can start it any time from Help → Tutorial."

## 4. Step engine

```ts
interface TutorialStep {
  id: string; chapter: ChapterId; title: string; body: string;
  screen: ScreenId;               // if another screen is open, the card says "Open the X screen (key)" and highlights nav-<screen>
  anchors: string[];              // data-tour ids, first present wins
  onAction?: (a: Action, g: GameState) => boolean;   // advance on a successful player action
  check?: (g: GameState) => boolean;                  // advance when the state matches
  signal?: TourSignal;                                // advance on a UI signal (sort, filter, select)
  requires?: { test: (g: GameState) => boolean; missing: string };  // when false, the step is info-only and shows `missing`
  pauseOnEnter?: boolean;         // set speed to 0 when the step opens
}
type TourSignal = 'staff.sorted' | 'staff.filtered' | 'market.segmentSelected' | 'tech.doctrineSelected' | 'tech.moonshotSelected';
```
- `tourSignal(name)` lives in `src/ui/tutorial/signals.ts`. Components call it on user input only (not on default sort or default row selection): People table sort change and filter chip on; Market row click/keyboard selection; Tech Tree node selection of a `doctrine` or `moonshot` node.
- Steps with `onAction`, `check` or `signal` show "This step completes when you do it." and a **Skip step** button. Other steps show **Next** (last step: **Finish**).
- Every card shows "Chapter N · Step k of n", **Skip chapter**, and a small **End tutorial** link (sets `mode 'ended'`).
- The first step of each chapter has `pauseOnEnter`. No other step changes speed.
- Finishing or skipping a chapter adds it to `completed` only when finished; a skipped chapter counts as "done" for the next offer but gets no tick in Help.
- `requires` failing (e.g. replaying Chapter 2 in a fresh run with one employee): the step becomes info-only with the `missing` line in amber, and Next is enabled.

### 4.1 Chapter 1: First steps (10 steps; today's steps, tightened)
Ids kept from v1 so saved progress maps across.

| # | id | Screen | Anchors | Advance | Title | Copy |
|---|---|---|---|---|---|---|
| 1 | welcome | dashboard | `speed`, `topbar` | Next (pauseOnEnter) | One week per tick | "Each tick is one week. The game starts paused. Press Space to run, 1, 2 or 3 for speed, and . to step one week. Hover any number to see where it comes from." |
| 2 | hire | people | `candidates` | action `hire` | Hire someone | "Engineers build and research. Designers raise quality. Sales, ops and support let you sell more. Hire a candidate you can afford. Salary is paid every week." |
| 3 | research | tech | `tech-graph`, `research-queue` | action `queueResearch` | Queue research | "Tech unlocks parts, products and bonuses. Click a node you can research, check its cost and time on the right, and press Queue." |
| 4 | design | products | `new-product`, `designer` | action `designProduct` | Design a product | "Press New product. Pick a category, parts, quality, price and a team with at least one engineer. The preview shows how buyers will see it. Then start development." |
| 5 | launch | products | `product-list` | check: any product `launchedTick !== null` | Wait for launch | "Development takes a few weeks. Press 2 to go faster. The game pauses by itself when an event needs you." |
| 6 | marketing | products | `marketing`, `product-list` | action `setMarketing` with `budget > 0` | Tell people about it | "Nobody buys what they haven't heard of. Select your product and set a weekly marketing budget. Awareness grows slowly and fades if you stop paying." |
| 7 | runway | dashboard | `runway`, `cash` | Next | Watch your runway | "Runway is how many weeks of cash you have left at this burn. Amber means act soon. Four weeks at zero cash is bankruptcy." |
| 8 | funding | finance | `funding` | Next | Raising money | "You can sell part of the company for cash, or take a loan. Raise before you are desperate. The term sheet shows what you give up before you sign." |
| 9 | events | events | `event-history`, `nav-events` | Next | Events | "Events pause the game and ask you to choose. Press 1 to 9 or click a choice. This screen keeps the history." |
| 10 | victory | dashboard | `victory` | Finish | Four ways to win | "Market Cap, Dominance, Moonshot and Legacy. They open in later eras. That's the core loop: hire, research, build, sell, fund. Chapter 2 starts once you have a team." |

### 4.2 Chapter 2: Running the company (10 steps)

| # | id | Screen | Anchors | Advance | Requires (missing text) | Title | Copy |
|---|---|---|---|---|---|---|---|
| 1 | staff-table | people | `staff-table` | Next (pauseOnEnter) | ≥ 2 non-founder staff ("Hire a few people first.") | Your staff | "One row per person. Late in the game you may have hundreds. Sort and filter instead of scrolling." |
| 2 | staff-sort | people | `staff-table-head` | signal `staff.sorted` | same | Sort | "Click a column header to sort. Try Skill or Quit risk. Shift-click adds a second sort." |
| 3 | staff-filter | people | `staff-filters` | signal `staff.filtered` | same | Filter | "Chips narrow the list. Bench shows people with nothing useful to do. At risk shows people who may quit." |
| 4 | bulk-focus | people | `staff-bulk-bar`, `staff-table` | action `assignMany` with ≥ 2 `employeeIds` and ≥ 1 moved | ≥ 2 staff of one role ("You need two people with the same role.") | Move people together | "Select rows (shift-click for a range), then use Set focus. Moved people work at half speed for 4 weeks while they settle in." |
| 5 | research-push | people | `research-push` | action `assignMany` with `assignment.kind === 'research'` | ≥ 1 engineer or researcher ("Hire an engineer or researcher first.") | Research push | "Pick a discipline to see research per week now and after the move. One click moves the group. Revert push puts them back, with another ramp." |
| 6 | market-headline | market | `market-headline` | Next | — | The Market screen | "This screen answers three questions: where you win or lose, where the money is, and what buyers want. The top line is the short answer." |
| 7 | market-table | market | `market-table` | signal `market.segmentSelected` | — | Segments | "Each row is a group of buyers. Size and Growth show the money. Your share and Trend show whether you are winning. Click a row." |
| 8 | market-why | market | `market-why`, `market-detail` | Next | ≥ 1 live product ("This line appears once you sell something.") | Why you're behind | "This line compares your best product with the best rival here and names the biggest reason you are behind. Hover it for the full list." |
| 9 | lifecycle | products | `product-stage-col`, `product-list` | Next | — | Products age | "Products go through launch, growth, maturity and decline. Newer rivals and older parts make yours look dated. An update or new version keeps it fresh." |
| 10 | tech-debt | finance | `tech-debt` | Finish | — | Tech debt | "Rushing and running many products builds tech debt. It slows development and lowers quality and morale. Set a paydown share here to work it off." |

### 4.3 Chapter 3: Strategy (9 steps)
Tech Tree search must match node types: add the node `type` word (`doctrine`, `moonshot`, `process`) to `searchText` in `src/ui/screens/techTree/effects.ts`.

| # | id | Screen | Anchors | Advance | Title | Copy |
|---|---|---|---|---|---|---|
| 1 | doctrine-find | tech | `tech-search` | signal `tech.doctrineSelected` (pauseOnEnter) | Doctrines | "Doctrines are big choices. Taking one locks out its alternatives for the whole run. Type doctrine in the search box and click one." |
| 2 | doctrine-read | tech | `tech-side-panel` | Next | Read before you pick | "The panel shows what it gives, what it costs, and what it locks out. No doctrine is best for every company. Pick the ones that fit your plan." |
| 3 | moonshot | tech | `tech-search`, `tech-side-panel` | signal `tech.moonshotSelected` | Moonshots | "Moonshots are huge, risky projects and three of them win the game. Search moonshot and click one. Related techs raise the chance. A failure costs time." |
| 4 | rounds | finance | `funding` | Next | Funding rounds | "Each round gives cash for part of your company. Investors set revenue targets. The term sheet shows the dilution and the target before you sign." |
| 5 | board | finance | `board` | Next | The board | "Missed targets raise board pressure. If it fills up while you own less than half the company, the board fires you." |
| 6 | rivals | rivals | `rival-list` | Next | Know your rivals | "Each rival has a style. Incumbents buy threats. Fast followers copy hits. Blitzscalers sell at a loss. Open collectives undercut. Hardware titans charge premium prices." |
| 7 | rival-moves | rivals | `rival-moves` | Next | Rivals react | "Win a segment and rivals respond: price wars, poaching, lawsuits, copies, buyout offers. This feed shows what they did recently." |
| 8 | paths | dashboard | `victory` | Next | Pick a path | "Market Cap, Dominance, Moonshot and Legacy each open in a later era. Choose one or two early and build toward them." |
| 9 | tracking | dashboard | `victory` | Finish | Track it | "Hover each bar here. Dominance uses Your share on Market. Market Cap uses company value on Finance. Moonshots live on the Tech Tree. Legacy counts sales on your platforms. Help has the rest." |

## 5. Contextual tips
- Evaluated by a store subscriber after every tick (`prev` → `next` game state) and after every successful action. **Edge** triggers compare `prev` and `next`; they never fire on the first state after a load or new game (`prev` null or a different `runKey`). **Level** triggers can fire any time their condition holds.
- A tip shows only if tips are `enabled`, its id is not in `seen`, and no tutorial chapter is active. One tip visible at a time; others wait in a FIFO queue (max 3; when full the oldest is dropped and stays unseen). Queued edge tips expire after 13 weeks.
- Display: non-modal card bottom right; doesn't pause the game. Buttons: **Show me** (goes to the screen and applies the noted state), **Got it**, and a link **Don't show tips** (sets `enabled false`). Any of the three marks the tip seen. A tip still visible when the page reloads is shown again (not yet seen).
- Hidden (not dismissed) while an event modal, the Help overlay or any confirm dialog is open; reappears after.

| id | Kind | Exact condition | Copy | Show me |
|---|---|---|---|---|
| price-war | edge | a new `rivalActivity.moves` entry with `kind 'priceWar'` (tick > prev tick) | "Price war. {rival} cut prices against you. You can match, hold and compete on quality, or move to another segment. Deep cuts lose money on every sale." | Market |
| term-sheet | edge | `finance.termSheet` goes from null to non-null | "A term sheet. Investors offer cash for part of the company. Check the dilution and the revenue target. It expires soon." | Finance, `funding` |
| era-change | edge | `world.era > prev.world.era` | "{era name} has begun. Segment sizes jumped and buyers want new things. Older parts lose appeal. Look for openings on the Market screen." | Market |
| quit-risk | level | any non-founder in `quitRisk(game).employees` with `pQuit ≥ AT_RISK_QUIT_P` (0.005; shared with M10's "At risk" chip, in `src/ui/screens/people/constants.ts`) | "{name} may quit soon. Low morale or burnout drives it. Raise pay, stop crunch or ease the load. The At risk filter on People shows everyone like this." | People, filter At risk |
| capacity | level | any channel in `capacityUtilization(game)` with `load > 0` and `utilization > CAPACITY_ALERT_UTIL` (1) | "You are turning buyers away. Demand is above what your {channel} staff can handle. Lost sales go to nobody, and long shortages hurt your reputation." | Market, Capacity tab open |
| rival-copy | edge | a new move with `kind 'copy'` | "{rival} is copying {product}. A cheaper clone arrives in a few months. Update yours or move up-market first." | Rivals |
| poached | edge | a new move with `kind 'poach'` | "{rival} hired away one of your people. Well-paid, loyal staff are harder to poach." | People |
| decline | edge | a player product's `stage` becomes `'decline'` | "{product} is in decline. It looks old next to newer products. Release an update, ship a new version, or retire it." | Products, product selected |
| tech-debt | level | `debtInfo(game).ratio ≥ 0.5` | "Tech debt is piling up. It slows development and lowers quality and morale. Set a paydown share on Finance." | Finance, `tech-debt` |
| runway | edge | `runwayTone` goes from `'ok'` to `'warn'` or `'danger'` | "Cash is running low. At this burn you have {weeks} weeks left. Cut costs, raise prices or raise money." | Finance |
| doctrine | level | any doctrine node with status `available` | "A doctrine is available. Doctrines lock out their alternatives for the whole run. Read every option before you pick." | Tech Tree, search "doctrine" |
| board | level | `finance.boardPressure ≥ 0.5 × BALANCE.finance.maxPressure` | "The board is getting restless. Missed targets raise pressure. If it fills while you own under half the company, you are fired." | Finance, `board` |

Tip thresholds (0.5 debt ratio, 0.5 board pressure, 13-week expiry, queue of 3) live in `src/ui/tutorial/tips.ts` as `TIP_K`.

## 6. Anchors (`data-tour`)
Existing and kept: `topbar`, `speed`, `cash`, `runway`, `victory`, `candidates`, `office`, `tech-graph`, `research-queue`, `new-product`, `designer`, `product-list`, `product-team`, `marketing`, `funding`, `compute`, `nav-<screen>` (also on compact-nav icons).

New, added by the milestone that builds the element (M12 adds any that are missing and tests them all):
| Screen | Anchor | Element |
|---|---|---|
| People (M10) | `staff-table` | the staff DataTable (replaces `staff`) |
| | `staff-table-head` | its header row |
| | `staff-filters` | the filter chip row |
| | `staff-bulk-bar` | bulk action bar (exists only with rows selected) |
| | `research-push` | research push panel |
| Market (M11) | `market-headline`, `market-table`, `market-detail`, `market-why`, `market-chart`, `market-wants`, `market-compare`, `market-tabs` | per `market-ui.md` §5 |
| Products | `product-stage-col` | Stage column header |
| Tech Tree | `tech-search`, `tech-side-panel` | search box; node side panel |
| Finance | `board`, `tech-debt` | "Board and investors" panel; "Tech debt" panel |
| Rivals | `rival-list`, `rival-moves` | rival company list; "Recent moves" panel |
| Events | `event-history` | event history list |
| Help | `help-learn`, `help-tutorial` | the two Help tabs |

## 7. Help: Learn, Tutorial, Shortcuts
The `?` button and key open **Help**, a modal with three tabs: **Learn** (default), **Tutorial**, **Shortcuts** (today's overlay content). Help remembers the last tab for the session. Esc closes it.

**Learn tab:** a search box (filters glossary terms and cards), the "How to read this screen" card for the current screen pinned on top, then the other screens' cards (collapsed), then the glossary A–Z. Glossary text lives in `src/data/glossary.ts` (`{ id, term, text, seeAlso?: string[] }`, content-author owns wording). A `<Term id>` component renders a word with a dotted underline whose tooltip is the glossary text; static concept tooltips and hints use `<Term>` or import the same text, so the words match everywhere. `validate:data` checks ids are unique and every `seeAlso` exists.

**Tutorial tab:** three rows, one per chapter: name, length ("10 steps"), a tick if in `completed`, and **Start** (begins it in the current run: sets `runKey`, `mode 'active'`, `chapter`, `step 0`). A "Show tips" checkbox (`enabled`), "Reset tips" (clears `seen`, with a confirm), and "New game with tutorial" (goes to the New game screen with the choice open). Outside a run, Start is replaced by "Start a game first".

### 7.1 Glossary (initial entries)
- **Tick**: One week of game time. The game runs from 1978 to 2045.
- **Era**: One of six periods of computing. A new era resizes markets, changes what buyers want and opens new tech. Research by you and rivals moves the world forward.
- **Cash**: Money in the bank. Four weeks in a row at zero or below is bankruptcy.
- **Burn**: What you spend each week: salaries, rent, marketing and other costs.
- **Runway**: Weeks until cash runs out at the current net burn.
- **Research points (RP)**: What researchers and engineers produce each week, in one of five disciplines. Tech costs RP.
- **Discipline**: Hardware, Software, Networking, Data/AI or Design. Each tech belongs to one.
- **Tech cost**: Every tech you own makes the next one dearer. You can't research everything, so specialize.
- **Process**: A tech that changes how your company works, permanently.
- **Doctrine**: A big strategic choice. Taking it locks out its alternatives for the rest of the run.
- **Moonshot**: A huge, risky project with a success chance. Related techs raise the chance. Three of them win the game.
- **Focus**: What a person works on: a product, a research discipline, or company work. Roles limit which focus is allowed.
- **Ramp**: After a focus change a person works at half output for 4 weeks.
- **Research push**: Moving a group of people into one research discipline at once. Revert puts them back.
- **Bench**: People with nothing useful to do. They cost salary and produce nothing.
- **Crunch**: Extra output now, burnout later.
- **Morale**: How happy staff are. Low morale cuts output and makes people quit.
- **Burnout**: Builds during crunch. High burnout cuts output, forces leave and can make people quit.
- **Loyalty**: Grows with time at the company. Loyal people quit less.
- **Quit risk**: A person's weekly chance of leaving.
- **Office**: Sets your headcount limit and your rent.
- **Tech debt**: Builds when you rush or run many products. Slows development, lowers quality and morale. Paid down with engineering time.
- **Lifecycle**: Launch, growth, maturity, decline. Updates and new versions restart the clock.
- **Quality**: 1 to 100. Set by your quality target, designers, dev mode and tech debt.
- **Freshness**: Falls a little every week. Updates restore it.
- **Obsolescence**: Parts from older eras lose appeal as time passes.
- **Awareness**: The share of buyers who even consider your product. Marketing, brand and word of mouth raise it. It fades without spending.
- **Business model**: How a product earns: one-time sale, licensing, subscription, freemium, ads, or platform fees.
- **Platform**: A product others build on, like an OS, console, phone or app store. Its owner can charge a fee.
- **Network effect**: Platforms with more users attract more buyers.
- **Segment**: A group of buyers, like Home Users or Enterprise, with its own size, growth and tastes.
- **Pool**: One product category inside a segment, like PCs for Home Users. Products compete inside a pool.
- **Share**: Your part of all revenue in a segment, averaged over about 13 weeks. Dominance uses it.
- **Buyer wants**: How much a segment values each feature. Wants drift during an era.
- **Price sensitivity**: How strongly a segment shops on price.
- **Reputation**: Consumer, Enterprise and Investor. Affects sales, deals and funding terms.
- **Capacity**: How much revenue your ops, sales and support staff can serve each week. Demand above it is lost.
- **Stockout**: Demand you couldn't serve. Long shortages hurt your consumer reputation.
- **Compute**: Needed for hosted services and AI research from the Cloud era. Buy it or rent it.
- **Data**: Comes from users. Feeds AI research and ad revenue. Privacy events can make it a liability.
- **Equity**: The share of the company you own.
- **Dilution**: The share you give up when you raise money.
- **Term sheet**: An investor's offer: cash, price, and a revenue target. It expires.
- **Investor target**: Revenue you promised by a date. Missing it raises board pressure.
- **Board pressure**: Fills when you miss targets. Full pressure while you own under half the company gets you fired.
- **Valuation**: What the company is worth. After the IPO, its market cap.
- **Price war**: A rival cuts prices to take your buyers.
- **Copy**: A fast follower clones your hit product, cheaper, months later.
- **Poaching**: A rival hires away your people, or you hire away theirs.
- **Victory paths**: Market Cap (company value), Dominance (share in several segments), Moonshot (finish one), Legacy (your platforms host most sales).
- **Legacy points (LP)**: Earned at the end of each run. Spent in the Founder tree.

### 7.2 "How to read this screen" cards
Each card: one line on what the screen is for, three "read it like this" lines, one "watch out" line.

- **Dashboard.** Your company at a glance. (1) Cash and runway first: amber or red means act now. (2) Research per week shows where your tech effort goes. (3) Alerts list what needs fixing, most urgent first. Watch out: revenue alone can hide a loss; check net burn.
- **Company / People.** Who works for you and on what. (1) Sort by any column; filters narrow the list. (2) Select rows and use Set focus to move people together. (3) The summary strip shows headcount and research per week by discipline. Watch out: every move costs 4 weeks at half output.
- **Products.** What you sell and what you're building. (1) Stage shows where each product is in its life. (2) Revenue, margin and share tell you if it pays. (3) Select a product to change price, marketing or team. Watch out: every live product adds tech debt each week.
- **Tech Tree.** What you can research. (1) Columns are eras, lanes are disciplines. (2) Click a node for cost, time and what it unlocks. (3) Set a target to see the path to it. Watch out: each tech raises the cost of the next.
- **Market.** Where you win and where the money is. (1) The top line is the short answer. (2) Size and Growth show the money; Your share and Trend show if you're winning. (3) Click a segment to see what buyers want and why you're behind. Watch out: tastes drift during an era.
- **Rivals.** Who you're up against. (1) Each rival has a style that predicts its moves. (2) Recent moves show what they did to you. (3) You can poach their staff or buy them on Finance. Watch out: beating a rival in its best segment makes it hostile.
- **Finance.** Money in and out of the company. (1) Equity and valuation at the top. (2) Board pressure and investor targets: missing targets is how founders get fired. (3) Funding, loans, IPO and acquisitions below. Watch out: each round dilutes you.
- **Events.** Decisions and what came of them. (1) Pending decisions first. (2) History shows past choices and results. (3) Hover a result to see what changed. Watch out: an ignored event applies its first choice.

## 8. Edge cases
| Case | Behaviour |
|---|---|
| Load another save mid-chapter | `runKey` doesn't match: card and offers hidden. Tips keep working. Loading a save of the original run resumes at the stored chapter and step. Steps never move backwards, even if the loaded save is older. |
| Plain new game while a chapter is active | Tutorial state untouched; it doesn't match the new run. |
| Replay a chapter in another run | Start in Help moves `runKey` to the current run (the old run's progress is replaced). |
| Small screen, 1024–1279 (compact nav) | Nav anchors are on the icons. Card max width 340px. |
| Small screen, below 1024 | Card docks full width at the bottom, max 40% of the height, scrolls inside. The "best on a larger screen" notice doesn't block it. |
| Anchor not found for 2 s | Card centres on screen with "This part isn't on screen right now." Next or Skip step works. |
| Anchor inside a scrolled panel | Scroll it into view inside its named panel (existing `scrollIntoView` with `block: 'nearest'`); the page itself never scrolls. |
| Event modal open (`events.pending !== null`) or run over | Card and tips hidden; step state unchanged. Reappear when the modal closes. |
| Event fires during an action step | The game pauses for the event as usual. If the event's result satisfies the step (`check`), it advances. Event choices count as actions only for steps that ask for that action. |
| Game paused by the tutorial | Only `pauseOnEnter` steps pause. Resuming is the player's choice. |
| Help overlay open | Card and tips hidden. |
| Run ends mid-chapter (bankrupt, fired, victory, sold) | Card hidden; state kept but unused. |
| Ironman / Brutal | Tutorial can't be started there from New game; Help → Start still works if a player asks. Tips work on every difficulty. |
| localStorage unavailable | Tutorial and tips work for the session; nothing persists. |
| Two browser tabs | Last write wins. Not supported beyond that. |

## 9. Files
`src/ui/tutorial/`: `steps.ts` (chapters 1–3), `tutorialStore.ts` (v2 state, migration, offers), `TutorialOverlay.tsx` (chapter label, Skip chapter, End tutorial, small-screen docking, missing-anchor fallback), `signals.ts`, `tips.ts` (trigger table, `TIP_K`), `TipCard.tsx`, `tipsStore.ts`. `src/ui/components/HelpOverlay.tsx` → `Help.tsx` with three tabs. `src/data/glossary.ts` and `src/data/screenGuides.ts` (content-author). New game choice in `src/ui/screens/newGame/NewGame.tsx`.

## 10. Acceptance
1. "New game with tutorial" shows the Story/Normal choice; both start a run on that difficulty in the default scenario with Chapter 1 step 1 showing; Hard and Brutal are not offered.
2. A plain new game shows no tutorial card and doesn't change stored tutorial state.
3. Each chapter starts, shows "Chapter N · Step k of n", and its first step pauses the game.
4. Every action step advances on its action (hire, queueResearch, designProduct, setMarketing with budget > 0, assignMany ≥ 2, assignMany to research) and not on a failed or unrelated action.
5. Every signal step advances on its signal and not on default sort or default row selection.
6. Check step: launching a product advances step 1.5.
7. A step whose `requires` fails is info-only, shows its missing line, and Next advances.
8. Skip step, Skip chapter and End tutorial each work; End tutorial stops all offers for that run; skipping a chapter doesn't add it to `completed`.
9. Chapter 2 is offered once its condition holds and only once per run; same for Chapter 3.
10. v1 → v2 migration: stored `{status:'active', step:4}` resumes Chapter 1 at step id `launch`; `done` gives `completed [1]`; `skipped` gives `mode 'ended'`.
11. Loading another save hides the card; loading the original run's save resumes at the same chapter and step.
12. The card and tips are hidden while an event is pending or Help is open, and reappear after.
13. Anchor test: for each step, on a fixture where its `requires` holds, the first listed anchor exists on its screen. Every anchor in §6 exists on its screen.
14. Missing anchor: with the anchor removed, the card centres and shows the fallback line after 2 s.
15. Below 1024 px wide the card is docked at the bottom and fully inside the viewport (Playwright at 1000×700).
16. Tips: each trigger in §5 fires once on a constructed state change, shows its copy, and never again after Got it (also after a reload and in a new run). Edge tips don't fire on the first state after a load. "Don't show tips" stops all tips; "Reset tips" clears `seen`.
17. Tips don't show during an active chapter; a queued edge tip shows after the chapter ends if within 13 weeks; the queue holds at most 3.
18. Help opens on Learn with the current screen's card on top; search filters glossary and cards; the Tutorial tab starts any chapter in the current run; Shortcuts shows today's list.
19. `validate:data` checks glossary ids are unique, `seeAlso` ids exist, and there's a screen guide for every `SCREENS` id.
20. Tech Tree search for "doctrine" and "moonshot" returns only nodes of that type.
21. Word limits hold (unit test): ≤ 45 words per step, tip and glossary entry; ≤ 80 per screen guide card.
22. `npm test`, typecheck, lint and build pass; existing tutorial tests are updated, not deleted.
