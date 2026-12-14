# Roadmap

Tick a box only after its **Check** has been run and passed. Work top to bottom; items marked (∥) inside a milestone can run in parallel subagents because they touch different folders.

## M0 — Scaffold
- [x] Vite + React + TS strict + Vitest + ESLint project; scripts from CLAUDE.md exist (balance/validate may be stubs). **Check:** `npm test && npm run typecheck && npm run lint` pass.
- [x] Seeded RNG, tick loop, game state type, save/load (JSON round-trip). **Check:** test proving same seed + same actions → identical state after 500 ticks; save→load→save is byte-identical.

## M1 — Economy core
- [x] Spec: `docs/specs/economy.md` (cash, burn, staff salaries, revenue, bankruptcy).
- [x] Staff hiring/firing, salaries, morale basics, RP production per discipline. **Check:** unit tests.
- [x] Minimal UI: dashboard with cash, runway, RP; pause/speed controls. **Check:** `npm run build` passes; dashboard renders in a component test.

## M2 — Tech tree
- [x] (∥) Tech tree data schema + `npm run validate:data` (no cycles, all prereqs exist, every node reachable, doctrine groups exclusive, ≥ 160 nodes, all 5 disciplines × 6 eras covered). **Check:** validator passes and has its own tests that catch a deliberately broken tree.
- [x] (∥) Research system: costs with scaling, AND/OR/era/observed prereqs, doctrines lock-out, breakthroughs. **Check:** unit tests.
- [x] (∥) Tech tree UI: zoom/pan graph, lanes, search, path-to-target highlighting, cost/ETA. **Check:** build passes + component tests.

## M3 — Products & market
- [x] Spec: `docs/specs/market.md`.
- [x] Product design, dev time (Brooks overhead, tech debt), lifecycle, business models. **Check:** unit tests.
- [x] Segments + logit market share + era drift + obsolescence. **Check:** unit tests incl. a test that a better/cheaper product gains share.
- [x] Products & Market UI. **Check:** build + component tests.

## M4 — Rivals
- [x] 5 rival archetypes with research, product, pricing and reactive behaviors (price war, poaching, copying, acquisition offers). **Check:** unit tests; a 1,000-tick sim with only rivals shows each archetype shipping products.

## M5 — Finance, events, eras
- [x] Funding rounds, dilution, investor targets, board pressure, loans, IPO, stock price, M&A. **Check:** unit tests.
- [x] ≥ 60 events with choices; era transitions. **Check:** validator covers events; unit tests.
- [x] Victory/defeat conditions + end-of-run score screen. **Check:** tests for each condition.

## M6 — Balance pass (the big one)
- [x] `tools/balance/`: random bot, naive bot, and ≥ 4 strategy bots; harness writes `reports/balance-latest.md`.
- [x] Iterate on `src/data/balance.ts` until all "Strategy depth requirements" in GAME_DESIGN.md pass. **Check:** `npm run balance -- --runs 200 --difficulty hard` report shows every requirement PASS.

## M7 — Progression & polish
- [x] Legacy points, Founder tree, scenarios, 40+ achievements, difficulty levels. **Check:** unit tests; meta bonus total ≤ 15%.
- [x] Era-themed visuals, tooltips on every derived number, keyboard shortcuts, autosave, tutorial. **Check:** build passes; reviewer agent sign-off.

## M8 — Final
- [x] Full review by code-reviewer; all tests, typecheck, lint, validate, balance pass; README with how to play and run. **Check:** all commands green; PR opened from `build/silicon-ascent`.

## Release plan Phase 1 (see docs/RELEASE_PLAN.md)

## M9 — Foundation
- [x] Viewport-locked shell, portalled tooltips, no native `title=`, shared DataTable/Tabs/Collapsible/BarChart/TrendChart, Playwright overflow + tooltip suites. **Check:** Playwright passes; all commands pass; code-reviewer sign-off.

## M10 — Staff management
- [x] `assignMany` + `staffRows`; People screen on DataTable (sort, filter, bulk bar, research push, summary, bench); TeamPanel on the same table. **Check:** sim + UI tests; Playwright "50 engineers push to Hardware"; 400-staff save < 16 ms/frame.

## M11 — Market screen redesign
- [x] `history.market` + save v3; segment table, detail pane, Capacity/Revenue tabs, headline, ≤ 40 numbers. **Check:** spec acceptance; v2→v3 migration tests; Playwright overflow; code-reviewer sign-off.

## M12 — Tutorial
- [x] Chapters 1–3, contextual tips, Help → Learn; playable on Story/Normal. **Check:** UI tests per chapter + edge tests.

## Release plan Phase 2

## M13 — Online leaderboard with verified scores
- [x] Replay log + `replayRun`, Worker + D1 server verifying by replay, Submit/Leaderboard UI. **Check:** golden replay tests (bot runs verified locally with matching scores); tampered log, forged score and wrong version rejected; 50-submission burst processed with no errors; code-reviewer security sign-off.

## M14 — Release
- [x] Hosting, support link, launch checklist (see docs/RELEASE_PLAN.md). **Done (2026-12-13):** the owner chose GitHub Pages; `.github/workflows/github-pages.yml` publishes `main` to https://cfrancis03.github.io/silicon-ascent/ (both runs green, deployment status success) and the owner confirmed the live game works. Online leaderboard deferred (hidden without `VITE_LEADERBOARD_URL`; the Cloudflare path stays documented in docs/RELEASE.md); support link still hidden until `VITE_SUPPORT_URL` is set.

## M15 — Tech tree v2 (owner request, post-release)
- [x] Spec `docs/specs/tech-tree-v2.md`: top-down tree view (root at bottom, eras upward, icon badges, Tree/List toggle) and ~100 new nodes focused on choices (side-branches, any-of routes, ~6 new doctrine groups, cross-discipline techs). **Check:** spec reviewed against research.md / market.md.
- [x] Top-down tree view with current content. **Check:** owner approves screenshots; e2e + 300-node pan/zoom perf pass; a11y labels and keyboard nav kept.
- [x] Content expansion (~300 nodes) + validator updates. **Check:** `npm run validate:data` passes; old saves load; tutorial still works.
- [x] Balance re-tune and Season 2. **Check:** `npm run balance -- --runs 200 --difficulty hard` 6/6 PASS; rules hash bumped; code-reviewer sign-off. *(Done 2026-12-06: 6/6, rules hash 9534a6a25bad717c; the season itself is opened at deploy, see RELEASE.md step 4.)*

## M16 — Owner follow-ups to M15
- [x] Hardware Legacy later: rivals pick a host by the owner's total installed base in the category (spec first), then re-tune. **Check:** hardware and platform Legacy median win tick ≥ ~2,450; `npm run balance -- --runs 200 --difficulty hard` 6/6 PASS; goldens regenerated; full e2e passes. *(Done 2026-12-07: hardware Legacy median 2,501, platform 2,602; 6/6, fingerprint b5139cc3246244f2; rules hash 89062295e1675ecf; e2e 37/37.)*
- [x] No green anywhere in the UI (owner's rule): new non-green "good" colour and Web-era accent, WCAG AA contrast in both modes, plus a guard test that fails on green/teal colour literals. **Check:** guard test passes; screenshots of Dashboard, Finance and Tech Tree in two eras × dark/light show no green; full e2e passes. *(Done 2026-12-07: good #38bdf8/#0369a1, Web accent fuchsia; guard `src/ui/noGreen.test.ts`; e2e 37/37.)*

## M17 — Owner follow-ups to M16
- [x] Platform bot researches `sw_3d_engine` again (era-3 research list), then re-tune. **Check:** platform bot owns `sw_3d_engine` by tick 1,500 in most runs; `npm run balance -- --runs 200 --difficulty hard` 6/6 PASS; hardware and platform Legacy medians stay ≥ ~2,450. *(Done 2026-12-08: owned by ~tick 1,050 in 20/20 seeds; 6/6, spread 13.5 pp; hardware Legacy 2,501, platform 3,310; rules hash 0ed1a2b859ca8a59; e2e 37/37.)*
- [x] Mobile era accent moves off blue, distinct from the azure "good" colour and the other eras. **Check:** WCAG AA in both modes; no-green guard passes; screenshots of the Mobile theme in dark and light. *(Done 2026-12-08: pink #f472b6 dark / #be185d light, AA 5.6–7.3 / 4.9–6.0; e2e 37/37.)*

## M18 — Mobile-era ecosystem
- [x] Rivals ship smartphones in eras 4–5 (spec first), so platform app stores have mobile hosts before era 6. **Check:** in 20 Hard seeds a rival smartphone is live by the end of era 4 in most runs; unit tests for the rival launch rule.
- [x] Hardware Legacy robustness: the hardware path no longer hinges on one big rival game staying on its devices. **Check:** hardware Legacy wins come from ≥ 2 third-party products at the win in most runs; `npm run balance -- --runs 200 --difficulty hard` 6/6 PASS with all strategy bots within 15 pp and a spread margin ≥ 3 pp; hardware and platform Legacy medians ≥ ~2,450.

## M19 — Vertical Integration and a human play-test
- [x] Vertical Integration becomes a real hardware path (spec first): a hardware player who picks Vertical Integration over Platform Ecosystem has a fair route to a win, through rule or content changes that a human can use, not bot-only tweaks. **Check:** in 200 Hard runs the hardware bot's Vertical Integration runs win ≥ 30% and within 15 pp of its Platform Ecosystem runs; `npm run balance -- --runs 200 --difficulty hard` 6/6 PASS with all strategy bots within 15 pp and a spread margin ≥ 3 pp; hardware and platform Legacy medians ≥ ~2,450. **Done** (branch `m19/vertical-integration`): Integrated Legacy (victory.md §13): with Vertical Integration, Legacy needs platform share 0.5 (not 0.68) and third-party share 0.68 (not 0.72), and the player's own software on its own platforms counts toward the ecosystem; hardware bot draw VI/PE .5/.5 with Open Platform .9 after VI. 200 Hard runs: 6/6 PASS, VI 45.7% vs PE 54.7% (9.0 pp), spread 5.5 pp, hardware Legacy median 2,461, platform 2,858 (rules hash 09a45e6e3ee6505b).
- [x] Human play-test pass: an agent plays the real UI with Playwright through each of the four strategies into the late game and reports what is confusing, unexplained or broken; clear UI fixes (copy, tooltips, hints, layout) land in the same milestone. **Check:** report in `reports/playtest-m19.md` with screenshots; every issue rated and either fixed or listed as open; no-green guard and full e2e pass. *(Done 2026-12-08: `reports/playtest-m19.md`, 0 blockers, 4 major and 10 minor fixed in `78ecadc`/`440b1e4`, 11 polish/open items listed with suggested fixes, screenshots in `reports/playtest-m19/`; no-green guard and full e2e 37/37 pass.)*

## M20 — Owner follow-ups to M19
- [x] Vertical Integration with a Walled Garden gets a winning route (spec first): a player who owns both has a fair, explainable path to a win that does not depend on third-party software, usable by a human. **Check:** in 200 Hard runs the hardware bot's VI × Walled Garden runs (draw raised so the arm has ≥ 30 runs) win ≥ 25%; `npm run balance -- --runs 200 --difficulty hard` 6/6 PASS with all strategy bots within 15 pp and spread ≤ 12 pp; the AI bot ≤ 55%; hardware, platform and the new route's median win ≥ ~2,450. **Done** (branch `m20/vi-walled-garden`): Closed Legacy (victory.md §14): with Vertical Integration and Walled Garden, Legacy needs 25% of world device (console + smartphone) revenue and $60B/yr of software on the player's devices (own or rivals') for 156 weeks, instead of platform share and third-party share; new tracker `victory.deviceShareEma`, SIM_RULES_REV 6 (rules hash b0a43b278def0fca); hardware bot Walled Garden .5 after VI. 200 Hard runs: 6/6 PASS, VI × Walled Garden 24/56 = 42.9% (median 2,783), hardware 51.0% (2,489), platform 48.5% (2,858), SaaS 52.0%, AI 53.5%, spread 5.0 pp.
- [x] Victory panel shows real progress: every blocker states the current and target figure ("$X of $Y", "N of M weeks"), each bar shows its blocker as visible text (not only a tooltip, which must also be keyboard-focusable), and a moonshot under way shows its progress instead of 0%. **Check:** unit tests for the selector figures; e2e covering the panel; screenshots early, mid and late game in dark and light; no-green guard and full e2e pass. **Done:** blockers carry figures (`src/sim/victorySelectors.ts`), blocker text under each bar, focusable tooltip, moonshot RP/chance/compute; tests `victorySelectors.test.ts`, `VictoryPanel.test.tsx`, `e2e/victory.spec.ts`; screenshots `reports/victory-panel-m20/`; validate:data, typecheck, lint, npm test 1,236, build, e2e 41/41 pass.

## M21 — Player-facing polish
- [x] Board warning: before a public company's board can fire the player (founder equity under the threshold), the player gets a clear, early warning with what it means and how to fix it (buy back shares, avoid dilution). **Check:** unit tests for when the warning fires and clears; e2e or component test showing it; it reads numbers from `src/data/balance.ts`; full e2e passes. **Done:** pure selector `boardWarning` (`src/sim/boardWarning.ts`, finance.md §3 7g′) feeds the Dashboard alert `board-control` and a note above the Finance cap table; warns from 55% (controlEquity + `ALERTS.board.equityMargin`) when there is a board, red under 50% at pressure ≥ `ALERTS.board.dangerPressure`; knobs in `src/data/balance.ts` `ALERTS` (outside BALANCE, rules hash unchanged b0a43b278def0fca); tests `src/sim/boardWarning.test.ts`, `src/ui/boardWarning.test.tsx`; validate:data, typecheck, lint, npm test 1,255, build, server 172, e2e 41/41 pass.
- [x] Play-test polish (reports/playtest-m19.md O3–O8, O11): finished runs stop the clock and the win screen says how you won; Events log legend; rival product rows readable without jargon; Products table fits at 1366 with a product selected; tutorial card doesn't cover what it describes; Tech Tree opens with the first lane and era-1 row visible; autosave status still announced to screen readers when hidden. **Check:** each item fixed or explained in the report; screenshots before/after; no-green guard and full e2e pass. *Done: all seven items fixed (O8's excluded-doctrine reason line left open); screenshots in `reports/polish-m21/`; unit tests, `e2e/polish.spec.ts`, no-green guard and the full e2e (45) pass.*
- [x] README shows real game screenshots (dashboard, tech tree, market, victory panel; dark and light). **Check:** images committed under `docs/images/`, referenced from README, render on GitHub, reasonable file sizes. **Done:** six 1600px PNGs (each under 230 KB) in `docs/images/`, hero + Screenshots table in README; rerun with `tools/screenshots/capture.ts`.

## M22 — Money clarity and difficulty curve
- [x] "Where your money goes" panel on Finance (spec first): weekly cash flow broken down (salaries by role, research spend, product costs, marketing, interest, other) against revenue, net burn, and how many weeks of runway the current pace leaves, with plain-language hints when research spend outruns revenue. Read-only selectors over existing state, numbers from balance.ts, no rules change. **Check:** selector unit tests (figures sum to the real weekly cash change); component/e2e test; screenshots early (pre-revenue), mid and late game in dark and light; no-green guard and full e2e pass. **Done (2026-12-12):** `cashFlow` selector + Finance panel (revenue vs spending bars, net, runway, research share, hints); categories sum to the cash change the finance step books (tested over a bot game); screenshots in `reports/money-panel-m22/`.
- [x] Normal and Brutal rebalanced via `DIFFICULTY` only (Hard untouched). **Check:** 200 runs per difficulty: Normal — every strategy bot 50–75% and ≥ its Hard rate + 5 pp, spread ≤ 20 pp; Brutal — every strategy bot 15–45%, average 25–35%, bankruptcy before tick 1,000 ≤ 10% for every bot; Hard 200-run gate still 6/6 with an unchanged results fingerprint; goldens regenerated for the new rules hash. **Done 2026-12-12:** Normal HW 65.5 / PL 54.0 / SA 69.5 / AI 66.5 (spread 15.5); Brutal 26.5 / 40.5 / 22.5 / 37.0 (avg 31.6), bankrupt before tick 1,000 ≤ 8% per bot; Hard 6/6, fingerprint 1891e876e6af04fe unchanged; new knob `easeInWeeks` (economy.md §9), SIM_RULES_REV 7, rules hash 6bb3d527a1a2114c, goldens regenerated. reports/balance-normal.md, reports/balance-brutal.md, reports/balance-log.md "M22".

## M23 — Rivals clarity (owner play-test feedback)
- [x] Rivals list order is explained and controllable, and poaching's effect is visible. Today the list is sorted by a hidden threat score; your poach adds grudge to that rival (`rivalActions.ts`), its threat rises and it jumps up the list with no explanation. **Check:** a visible "Sort by" control (threat by default, plus value, revenue, name) that persists; the poach panel states the grudge and threat change before you confirm; a row that changes position after your action shows why (e.g. "▲ grudge from your poach"); component/e2e test that poaching shows the cause; no rules change (rules hash unchanged).
- [x] Rival valuations are explained. **Check:** the value tooltip shows yearly revenue × multiple (growth, investor reputation, margin, market mood) + cash − debt (or the floor), equal to the sim's valuation (selector unit test against `r.valuation` after a tick); the Rivals screen shows how each rival compares with your own company value; screenshots dark and light; no-green guard and full e2e pass.

## M24 — New-player play-test ("why did that happen?")
- [x] Play-test as a first-time player on the live build's code (Normal, garage start, tutorial on and off), several full sessions into the late game; log every moment where a number, list, alert or outcome changes without the screen saying why, or a decision has no visible consequence preview. **Check:** `reports/playtest-m24.md` with ranked findings (severity, where, what the player sees, what the cause is in the sim, proposed fix), each with a screenshot in `reports/playtest-m24/`; at least 3 sessions, one reaching era 4+.
- [x] Fix the top findings (display/explanation only unless a finding is a real bug). **Check:** each fixed finding has a test; no rules change unless it is a bug fix (then goldens regenerated and noted); no-green guard, full unit and e2e pass. **Done (2026-12-13):** F1–F10, F12, F14–F18 (partly), F20, F21 fixed (auto-pause on money trouble + defeat post-mortem, one committed net/runway everywhere with hire/move previews, research waiting reasons and bank caps, event before→after previews and Active effects, morale target breakdown and slow-start wording, product stage reasons and chart markers, successor preview, end date, quarterly results text, term sheet, M&A reasons, era timing, marketing preview); tests for each; rules hash 6bb3d527a1a2114c unchanged, goldens untouched; unit 1,331, server 172, e2e 49/49. Deferred: F11 and F13 (rules changes), F19, F22–F24.

## M25 — Play-test leftovers (rules fixes and polish)
- [x] F13 + F11 sim fixes: `createGame` computes the starting era progress (no first-tick jump in segment mixes and pool previews); company value no longer snaps ×2.5 when year-on-year growth first counts (growth measured against a floor / phased in). **Check:** unit tests for both (week-0 pool preview within 2% of week-1; no single-week valuation jump above a stated bound on the play-test seed); SIM_RULES_REV bumped, goldens regenerated; after all M25 merges: Hard 200-run gate 6/6, Normal and Brutal still meet the M22 bands. **Done 2026-12-13:** world.test.ts (week-0 era progress) and valuation.test.ts (growth premium phased in, |Δ growthAdj| ≤ 0.25 a week on the play-test seed); SIM_RULES_REV 8; after all M25 merges and the garage-event chance pass (rules hash 1de779cc80953a70, goldens regenerated): Hard 6/6 (HW 50.5 / PL 48.0 / SA 43.5 / AI 52.0, spread 8.5, fingerprint 9b3203f05558c71e); Normal 64.5 / 58.0 / 69.5 / 71.5 (spread 13.5, each ≥ Hard + 10); Brutal 28.5 / 36.5 / 23.0 / 40.5 (avg 32.1, bankrupt before tick 1,000 ≤ 7.0%). reports/balance-log.md "M25".
- [x] F23 early-game event variety: enough era-1 events, with era-appropriate wording, that the first two years differ between runs. **Check:** validate:data passes; a test over 20 seeds shows the first 4 events are not the same set in most runs; balance gates above still pass. **Done 2026-12-13:** 11 garage-era events (src/data/events/garage.ts); validate:data passes; tools/balance/earlyEvents.test.ts (20 seeds: first four events vary; every garage event fires in 60 seeds). The set first added ~55% more early events and twice the bad ones (Normal hardware lost its margin over Hard, Brutal SaaS early bankruptcy 10.5%), so its chances were halved (Σ 0.0214 → 0.0109/wk); gates then pass as in the item above.
- [x] F19, F22, F24 polish: tutorial design-step card no longer covers the quote; one consistent margin vocabulary on the product screen (unit margin vs net margin, explained, fulfillment and event cost multipliers in the unit-cost tooltip); "Why you're behind" names the segment leader (or says why another rival is the relevant one). **Check:** a test each; no rules change from this item; full e2e pass. **Done 2026-12-13 (lead):** F19, F22 and F24 fixed with a test each; no rules change from this item; e2e 51 passed + 1 skipped.

## M26 — Mid- and late-game play-test
- [x] Play-test the mid game (Desktop and Network eras, 2–3) and the late game (Mobile, Cloud and Intelligence eras, 4–6) plus the endgame (victory, defeat, score screen) by hand on the live build's code, as a player who has finished the early game: log every place where a decision is hard to make, a number or outcome changes without the screen saying why, a system is invisible or dull, the screen gets slow or cluttered at scale, or a victory path is unclear. **Check:** `reports/playtest-m26.md` with ranked findings (severity, where, what the player sees, cause in the sim, proposed fix), each with a screenshot in `reports/playtest-m26/`; at least 4 sessions covering eras 2–6, at least one played to a victory or defeat screen, Normal and Hard both covered. **Done 2026-12-14:** `reports/playtest-m26.md` (combined ranking and design questions) with halves `playtest-m26-mid.md` (M1–M25, 3 sessions, eras 2→4) and `playtest-m26-late.md` (L1–L27, 6 sessions, eras 4→6, 2 victories, 2 timeout defeats); 62 screenshots in `reports/playtest-m26/`.
- [x] Fix the top findings. **Check:** each fixed finding has a test; rules changes only for real bugs (SIM_RULES_REV bumped, goldens regenerated, balance gates re-run: Hard 6/6, Normal and Brutal in the M22 bands); no-green guard, full unit, server and e2e pass. **Done 2026-12-14 (display only, rules hash 1de779cc80953a70 unchanged, goldens untouched):** part A M1/L9 one market-path estimator, M17 price preview, M6/M23/L17 event effect previews, L1/M3 company-team managers and designer default team, M4 research alerts, M8/L15 stalled builds, M13/M2 capacity advice and $ unfilled, L13 post-mortem, L24 share elsewhere; part B M21/L10 People perf, M9 raise-only salaries, M10 platform card and host comparison, M16 doctrines, M20/L12 M&A, M19/L20 stage labels, M22/L22 layout, M23 toasts, M24, M25, M18/L4 earnings call; part C L2 moonshot parity, L5 failed-moonshot report, L3 market-cap breakdown, L6 path reach, L7 Legacy lever, L19 Dominance segments, L21 equity history, L25–L27, L14 score build. Checks: validate, typecheck, lint, unit 1,472, server 172, build, e2e 63 passed + 1 skipped. Rules-level items (M2 contracts, M5, M7, L3 cash) go to M27; L16 compute era gate, L24 target fallback, content money rewrite and the rest are held.

## M27 — Mid- and late-game design pass (owner-approved 2026-12-14)
- [x] Spec `docs/specs/midlate-game.md` for the four M26 design questions: (1) a mid-game goal and an end to the late-game lull, (2) market cap no longer rewards hoarding cash, (3) the capacity cap stops strangling hits for years, (4) IPO expectations a new public company can meet. **Check:** spec gives formulas, `BALANCE` knobs, edge cases and the expected effect on each bot; owner-visible summary in PROGRESS. **Done 2026-12-14:** 380-line spec, 3 build chunks (street, capacity, mid-game race), knobs and test list; summary in PROGRESS.
- [ ] Build it (sim plus UI). **Check:** a test per rule; SIM_RULES_REV bumped and goldens regenerated; balance gates re-run: Hard 6/6, Normal and Brutal in the M22 bands; median win tick still ≥ 2,000; full unit, server and e2e pass.
