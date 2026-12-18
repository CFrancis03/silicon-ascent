# M32: Clean screens (Simple / Detailed, "Needs you now", charts, shorter copy)

Source: `docs/ROADMAP.md` "Plan after M30", M32. Review complaint: "dense, like a spreadsheet; a lot of text and tooltips".
UI only. Nothing here touches `src/sim/` rules, `gameData` (event, tech or achievement text is part of the rules hash,
so it is not edited in M32) or `SIM_RULES_REV`. Builds on M31 (`first-hour-m31.md`): the dashboard panel below shows
M31's advisor items and does not define its own.

## 1. Purpose
Pillar 4, readable depth: the depth stays, but a screen leads with the few numbers that drive the next decision.
Simple hides numbers, never actions: every control stays reachable on the same screen within one click (a "More"
disclosure). Every number shown in Simple keeps its tooltip breakdown.

## 2. State (UI prefs only, never in saves)
```ts
// src/ui/prefs.ts, key 'silicon-ascent.prefs'
interface PrefsPersisted {
  pauseOnMoney: boolean;            // existing
  view: 'simple' | 'detailed';      // new
}
```
- Default `view`: `'simple'` for a profile with no finished run (`profile.history.length === 0`), else `'detailed'`
  (today's players keep today's view). Invalid stored values fall back to the default.
- Fix while here: every setter writes the whole object (today `setPauseOnMoney` writes `{ pauseOnMoney }` only and
  would wipe `view`). Session-only: per-screen "More" open state (`useViewUi`, not persisted).
- Hooks: `useView()`; `<DetailOnly>` (renders children in Detailed only); `<More title>` (a closed `Collapsible` in
  Simple, a plain fragment in Detailed).

## 3. Changes
**Switch.** A two-button group "Simple | Detailed" in the TopBar (before Help), hotkey `V` (free today; add it to
`SHORTCUT_GROUPS`), and a row in Help's settings. `aria-pressed` on the active button. Switching keeps the screen,
selection and scroll.

**Simple keeps, per main screen** (everything else moves into that screen's `More` disclosure, or Detailed):

| Screen | Simple shows (in this order) |
|---|---|
| Dashboard (7) | 1 Needs you now (§3 below). 2 Cash + sparkline. 3 Net / week (signed; replaces the "Fixed costs" card). 4 Runway (era cost note moves into its tooltip). 5 Revenue / week + sparkline (`history.revenue`). 6 Valuation or market cap, sub "Equity N%". 7 Closest victory path: one bar, % and `pathReach` label. M31's garage checklist also shows while active. |
| People (7) | 1 Headcount / office cap (+ "Move office" when full). 2 Payroll / week. 3 Average morale. 4 Idle staff (click filters the table to Bench). 5 Candidates: Name, Role, Skill, Ask, Hire (the Hire tooltip keeps fee and runway after). 6 Staff table: Name, Role, Skill, Assignment, Morale, Salary. 7 Crunch everyone. |
| Products (6) | 1 New product. 2 List: Product, Stage, Revenue / wk (sparkline), Share, Quality. 3 Company tech debt %. 4 Selected product: revenue and share TrendChart. 5 Its price and marketing controls. 6 Its next action (update, new version, retire). The Designer is a task flow and is unchanged. |
| Tech Tree (6) | 1 The tree; labels only on owned, available and queued nodes, others icon-only until hovered or zoom ≥ 1. 2 Search. 3 Queue with ETA per item. 4 Selected tech: cost, ETA, one-line effect, and for a doctrine what it locks out. 5 Queue / Set target. 6 RP / week and bank of its discipline. |
| Market (6) | 1 Era name and progress meter. 2 Headline, at most 2 sentences. 3 Segments: Segment, Size, Growth, Your share, Leader. 4 Selected segment share TrendChart (you and the top 3). 5 Top 3 buyer wants (BarChart). 6 The existing "design for this segment" link. |
| Rivals (5) | 1 Company value BarChart (you and every rival). 2 List: Name, Archetype, Threat, move marker. 3 Selected rival: threat level and its top cause, one line. 4 Latest 5 moves. 5 Poach / Buy entry buttons (Buy opens Finance M&A). |
| Finance (8) | 1 Net / week. 2 Runway. 3 Money over time TrendChart (`history.cash`, `history.revenue`, era markers). 4 Valuation and your equity, with the control line. 5 Board pressure meter + the next investor target and its pace (only with a board). 6 Next funding round: request button, dilution at max. 7 Debt + "Take loan" (opens the loan panel in place). 8 IPO button when eligible, or share price when public. |
| Events (3) | 1 Active effects. 2 Last 10 events: date, title, your choice. 3 Full log (closed disclosure). |

Detailed is today's view plus the charts below.

**Needs you now (Dashboard, top, both views).** Shows the first `ALERTS.m32.needsMax` (3) of M31's advisor items, in
M31's priority order. If M31 already places its advisor panel on the Dashboard, this panel is that panel, restyled
and capped at 3, not a second one. Each row: tone mark, text (≤ 14 words), a weeks-left chip when M31 gives one, and
one button to the screen that fixes it. With more items, "+N more" opens the full alert list (in Simple that list is
inside `More`). With none: one line, "Nothing urgent." Items do not repeat in the cards above it.

**Tables to charts** (reuse `TrendChart`, `Sparkline`, `BarChart`; `seriesColor` palette; only existing sim history,
no new state). Rule: a table becomes a chart when its rows are points in time or one measure across entities; a
table whose rows carry actions stays a table.
1. Finance cap table history → TrendChart of your equity (step series from `equityTimeline`, the control line as a
   flat second series, markers at rounds); the table moves under "Show table".
2. Finance money over time (new, Simple item 3): cash and revenue.
3. Rivals valuation column → BarChart, you in the accent colour.
4. Dashboard RP per discipline table → BarChart (Detailed); banks stay in the tooltip.
5. People headcount by role and by assignment lists → two BarCharts (Detailed).
6. Product detail revenue and share Sparklines → one TrendChart each, with launch and version markers.

**Copy cut (≥ 30% fewer words in tooltips and alerts).** Rules, in order:
1. Alert = problem with its number, then the fix and where: "3 people paid under 90% of market. Raise to market on
   People." At most `ALERTS.m32.alertMaxWords` (20) words. Today's underpaid alert is 48 words.
2. Drop the why when the tooltip's breakdown already shows it; drop UI mechanics ("the header shows this figure").
3. Never repeat a number or label shown on the same card.
4. Breakdown row labels ≤ 6 words; prose tooltips ≤ 25 words; glossary entries ≤ 30 words (from 45); screen guides
   ≤ 55 words (from 80). Sim selector text (`alerts()`, `researchAlerts`, hints) may be shortened (selectors are not
   in the rules hash); log entries are game state and stay as they are.

## 4. Measurement
- **Visible words per screen:** `e2e/wordBudget.spec.ts`, viewport 1280×720, two fixtures (early: `startSeededGame`
  at week 30; late: `buildLateGame()`), 8 screens × 2 views. Counts words (tokens with a letter or digit) in text
  nodes under `#main` whose element passes `checkVisibility()` and whose rect intersects the viewport at the screen's
  initial scroll, excluding TopBar, nav, `.tooltip-bubble`, `.sr-only` and `aria-hidden` subtrees. Also logs the
  total rendered words (not gated) so content pushed below the fold shows in review.
- **Baseline:** `e2e/wordBaseline.json`, recorded with `RECORD_WORDS=1` on the last commit before M32 (Detailed =
  today). Gate per screen and fixture: Simple ≤ 0.50 × baseline; Detailed ≤ 1.02 × baseline.
- **Alert words:** `src/ui/copyBudget.test.ts` builds every Dashboard alert id from the fixtures in `alerts.test.ts`,
  asserts each ≤ 20 words and the sum ≤ 0.70 × `src/ui/copyBaseline.json` (recorded before M32).
- **Learn text:** `tools/validate/learn.ts`: `maxGlossaryWords` 30, `maxGuideWords` 55, and `summarizeLearn` gains
  `totalWords`, gated at ≤ 0.70 × a `LEARN_BASELINE_WORDS` constant recorded before M32.
- **Tooltip words:** the word-budget spec also focuses each `.tooltip-host` in the viewport (cap 150 per screen) and
  sums the bubble words; gate: Detailed total ≤ 0.70 × baseline.

## 5. Knobs (`ALERTS.m32` in `src/data/balance.ts`, outside BALANCE, so not hashed)
`needsMax: 3`, `needsMaxWords: 14`, `alertMaxWords: 20`, `tooltipProseMaxWords: 25`, `breakdownLabelMaxWords: 6`.
Word-budget ratios (0.50, 0.70, 1.02) live in the tests next to the baselines.

## 6. Interactions and risks
- Reads M31's advisor list (owner of priorities and texts); reads `history`, `equityTimeline`, `victoryPaths`,
  `pathReach`. Writes only prefs.
- Tutorial: every `data-tour` anchor a step uses must render in Simple, or the step declares `view: 'detailed'` and
  the overlay switches view for that step and restores it after.
- e2e: `freshStart` seeds `view: 'detailed'` unless a test asks for Simple, so existing specs keep their targets.
- Gaming the gate: hiding text in collapsed panels is the intent, but a control may not move off its screen, and a
  number with a decision attached (doctrine lock-outs, dilution, hire runway) stays in Simple or its tooltip.

## 7. Acceptance
Word-budget spec passes (Simple ≤ 50% per screen and fixture; Detailed tooltips ≤ 70%); copy and learn budgets
pass; `noGreen.test.ts`, unit, typecheck, lint, validate:data and all e2e pass; `rulesHash()` equals the post-M31
value and `golden.test.ts` passes without regenerating.

## 8. Tests
1. prefs: default `simple` with an empty profile history, `detailed` with one finished run; bad value → default;
   `setPauseOnMoney` keeps `view` and `setView` keeps `pauseOnMoney` (update `moneyPause.test.tsx`'s exact-object check).
2. `V` toggles the view; TopBar buttons show `aria-pressed`; screen and selection survive the switch.
3. Each screen in Simple renders exactly its listed items (one test per screen, by role and label).
4. Every action reachable in Detailed is reachable in Simple through `More` (action audit by button name per screen).
5. Needs you now: 0 items → "Nothing urgent."; 5 items → 3 rows + "+2 more"; each button opens its screen.
6. Charts: equity TrendChart has one point per equity event and the control line; Rivals BarChart has rivals + 1 bars.
7. Tutorial anchors: each step's anchor renders in Simple or the step switches view and restores it.
8. `copyBudget.test.ts`, `learn.test.ts` caps, and `e2e/wordBudget.spec.ts` gates as in §4.
9. Rules hash unchanged; `noGreen` passes with the new charts.
