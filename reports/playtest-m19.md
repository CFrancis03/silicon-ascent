# Human play-test pass, M19 item 2

Date: 2026-12-08. Branch `m19/playtest`. Screenshots are in `reports/playtest-m19/`.

## Method

Chromium through Playwright against the Vite dev server (port 5411, with a dead leaderboard URL as in e2e), Normal difficulty unless noted.

**By hand through the UI (clicking and keyboard, as a new player):** start screen, New game (difficulty, scenario, founder loadout, seed), "New game with tutorial" (Story/Normal choice, first tutorial steps), People (candidates, hire), Products (New product designer, start development, 30 weeks of stepping with `.`, product detail), Tech Tree (early game), Dashboard, Finance, Help, Save / Load.

**From saves (the late game):** headless strategy bots (`tools/balance`, driven through `e2e/lateGame.ts`) produced saves for all four strategies (hardware, platform, SaaS, AI moonshot) at ticks 200, 700, 1700, 2500 and 3100 (era 1 through era 6), seed 11. They were loaded through the game's own Load button (save slot 1 in localStorage). Three more runs were played to the end (hardware and AI bots won Legacy, the platform bot timed out) to see the Victory and Defeat screens. On each save I visited Dashboard, People, Products, Tech Tree (Tree and List), Market, Rivals, Finance and Events, at 1366x768 (dsf 1 and 2) and 1920x1080, dark and light, and ran scripted checks for: console errors and warnings, horizontal overflow, WCAG contrast of every visible text node (computed, dark and light, eras 2/4/6), keyboard focus style on 60 Tab stops per screen, and screen-switch time (about 0.5 to 0.8 s including a 500 ms wait; nothing slow).

Not covered: a real multi-hour hand-played run; the leaderboard against a live server (only its offline state); touch input.

**Results of the automated checks:** zero console errors or warnings on every screen and save. No page-level overflow. Every Tab stop on every screen has a visible focus style. Contrast: only disabled controls and one dimmed chip style (4.49:1 in light mode, fixed) fell below 4.5:1.

## Issues

Severity: blocker / major / minor / polish. "Fixed" cites the commit: A = `78ecadc`, B = `440b1e4`.

### Major

| # | Screen | Issue | Steps | Screenshot | Status |
|---|---|---|---|---|---|
| M1 | Dashboard | The win conditions have no visible explanation or blocker. The Victory paths panel shows four bars with percentages; what each path needs and what is blocking it are only in a hover tooltip (not reachable by keyboard). A player at "Dominance 30%" cannot tell what to do. | Load any save, open Dashboard | `late-hw-dashboard.png` | Fixed in A: new "How to win" panel under the dashboard grid (`VictoryGuide.tsx`, `victoryRule.ts`) with each path's rule (numbers read from `BALANCE.victory`, including the M18 Legacy ecosystem row) and the current blocker. VictoryPanel itself untouched. See open items O1 and O2 for what still needs the sim or VictoryPanel. |
| M2 | Products > New product | Locked categories say only "locked: Not unlocked yet." with no way to know what to research. 25 of 27 categories read this way at the start. A dead end for a new player. | New game, P, New product | `07-newproduct.png` | Fixed in A: the line now names the technology and era ("research "X" in the Tech Tree (era 3)."), found from the tech data's `unlockCategory` effect. |
| M3 | New game | "New game with tutorial" opens its Story/Normal choice below the buttons, off screen at 1366x768, so the click looks like it did nothing (the run summary silently changes to Story). | 1366x768, New game, click the tutorial button | `03-tutorial-1.png` | Fixed in A: the choice scrolls into view when opened. |
| M4 | Market | The headline says "You lead no segment. Your best is Students at 26%" while the table's Leader column says "You" for Students. A segment only counts as led from 30% share, which is never said. | Load hardware 1700, M | `hw1700-market.png` | Fixed in A: the sentence adds "(a segment counts as led from 30% share)". Test updated. |

### Minor

| # | Screen | Issue | Status |
|---|---|---|---|
| m1 | Finance | Cap table says "Bootstrapped: you own 100% and no investors hold a stake" while equity above shows 82.4% (IPO float and events dilute it). Contradiction. Screenshot `hw1700-finance.png`. | Fixed in A: copy now says no private rounds and explains the current equity. |
| m2 | People | "The Campus is full. Move to a bigger office to keep hiring" while the office panel says "You are in the biggest office there is". Dead-end advice. Screenshot `hw1700-people.png`. | Fixed in A: the largest office now says to let someone go. |
| m3 | Dashboard | "1 staff (x1 people each)" and "400 staff (x30 people each)" read as jargon. | Fixed in A: unit shown only when above 1, "each stands for 30 people". |
| m4 | Tutorial step 1 | "Press 1, 2 or 3 for speed" while the buttons say 1x, 2x, 4x. | Fixed in A: text says "1, 2 or 3 for 1x, 2x or 4x speed". |
| m5 | Products | A new product shows "0% - ETA stalled" plus an "Assign engineers" button right after Start development, although engineers are on it (the ETA appears after the first week). Screenshot `08-dev-started.png`. | Fixed in B: "calculated after the first week"; the button shows only when no engineer is assigned. |
| m6 | Help button | The "?" button is labelled "Keyboard shortcuts" but opens the full Help (Learn, Tutorial, Shortcuts, Privacy). | Fixed in A: label and tooltip say "Help and shortcuts". Tests updated. |
| m7 | Header | At 1366 wide the header wraps and Save / Load drops to a second row (the 5-card dashboard row also orphaned its last card). Screenshot `hw1700-dashboard` style before, `light-dashboard.png` after. | Fixed in A: autosave note hidden below 1500 px (the Autosave slot is still in the menu); stat cards min width 190 px so five fit one row. |
| m8 | Products | With nothing selected the list takes 55% of the width and the table's right columns (Qual, Debt) are cut off with no scroll hint; product names wrap to 3 lines. Screenshot `hw1700-products.png`. | Fixed in A: with no selection the list uses the full width (`w1080-products.png`). With a selection open at 1366 the table still scrolls horizontally; open as O5. |
| m9 | Score screen | "Score before difficulty 15,622.905" shows an unrounded decimal. Screenshot `end-hardware-1.png`. | Fixed in B: rounded. |
| m10 | Market (light mode) | Dimmed segment chips are 4.49:1, just under AA. | Fixed in B (opacity 0.6 to 0.68). |

### Polish and open items (no fix in this pass)

| # | Screen | Issue | Status / suggested fix |
|---|---|---|---|
| O1 | Dashboard / VictoryPanel | The progress bars carry only a % and a hover tooltip. The moonshot bar reads 0% while a moonshot is under way (blocker is null). The vague blockers ("Company value below the target.", "Too little third-party revenue on your platforms.") do not give the target or the current value. | Open: VictoryPanel and `victorySelectors.ts` are off limits for this task. Suggest: show the blocker line under each bar, add current/target numbers to the blocker strings (e.g. "$23.5T of $72T"), a moonshot progress figure (RP done and success chance), and make the tooltip keyboard focusable. The new How to win panel covers the rule text meanwhile. |
| O2 | Victory | The Legacy "Rivals earn on your platforms" row appears only in the tooltip, and only when a target exists. Legacy needs four numbers at once (share, third-party share, ecosystem $/yr, hold weeks); the player sees one %. | Open (same files). The How to win rule text now names all four. |
| O3 | Score screen (won/lost) | Speed controls and sim clock stay live on a finished run; the win screen says only "Garage Computing won in 2039-05-23" without how (what Legacy meant for this run). | Fixed in 851833f: with a finished run the speed buttons give way to "Run over", the date reads "Final", the autosave note is gone, and the win panel states the path's rule and key figures (`polish-m21/o3-win-*.png`, `o3-loss-*.png`). |
| O4 | Events | The log colours entries red or blue with no legend (red reads as "bad outcome" but "Hotfix overnight" is just the option picked). | Fixed in the M21 polish commit: both lists have a colour legend; the colour is the kind of event, not the answer picked, and says so (`polish-m21/o4-events-*.png`). The red on "Hotfix overnight" was the event's tone, so it stays, now explained. |
| O5 | Products | With a product selected at 1366 the table (9 columns) is wider than its column and scrolls sideways. | Fixed in the M21 polish commit: with a product selected, Ver, Aware and Debt hide below 1700 px (still in the detail panel and tooltips); the table no longer scrolls sideways at 1366 (scrollWidth 700 > 591 before, 591 = 591 after; `o5-products-1366-*.png`). E2E guard in `e2e/polish.spec.ts`. |
| O6 | Rivals | Product rows render "$200 \| Q82 \| 4.1%" wrapped on three lines; "Q82", "wars, suits, poaches" are unexplained jargon. | Fixed in the M21 polish commit: rows are name on one line, then "Price $200 · Quality 82 · Share 4.1%"; the history reads "40 price wars, 0 patent suits, 1 staff poach" and its tooltip explains each term (`o6-rivals-*.png`). |
| O7 | Tutorial | The tutorial card sits over content it describes (Office panel, Runway card). | Fixed in 407bd81: the card is placed by measured size (below/above/right/left of the highlight, then viewport corners) and takes the first spot that does not overlap; unit tests plus an e2e overlap check on steps 1-2. Steps 1-2 never overlapped before either; the Office/Runway cases were not reachable headlessly without playing, so they are covered by the unit test on a tall target only. |
| O8 | Tech Tree | The tree opens zoomed so the Hardware lane header and era-1 row are off screen; at 1366x768 the canvas is only ~500 px tall. A search hit on an excluded doctrine is drawn struck through with no reason visible without hovering. | Fixed in 16d0497 (+ legend CSS in the polish commit): in era 1 the tree opens bottom-left at 75% so the Hardware header and era-1 row show; the legend is one line below 820 px high to give the canvas ~30 px more. Existing techTree.spec zoom/label assertions still pass; new check in `e2e/polish.spec.ts`. Not done: a reason line for an excluded doctrine in the selected-node panel (left open). |
| O9 | Sim / content (suggestion, not UI) | Bot-made products can share a name ("security suite 73" twice in one company). A saved late-game company is "Garage Computing" with `unitSize` 30 (each staff row stands for 30 people), which a new player meets at about 400 staff without a prior explanation. | Open, for sim-engineer: unique product names; one Learn glossary entry for "people per staff unit". |
| O10 | Finance | Equity falls under 50% after IPO in the AI save (46.2%) with no alert, although the board can then fire the player at full pressure. | Open, suggest a Dashboard alert when equity < `controlEquity` and public. |
| O11 | Header, a11y | Hiding the autosave note below 1500 px also hides its `role=status` announcement for screen readers there. | Fixed in the M21 polish commit: below 1500 px the note is visually hidden (1px clip) instead of `display:none`, so the `role=status` announcement remains; e2e check in `e2e/polish.spec.ts`. |

## Counts

Blocker 0, major 4 (all fixed), minor 10 (all fixed), polish and open 11 (all open with reasons or suggestions).

## Checks

`validate:data`, `typecheck`, `lint`, `npm test` (1219 tests), `build`, no-green guard (`src/ui/noGreen.test.ts`, part of `npm test`) and the full e2e suite: see the final results in `docs/PROGRESS.md`.
