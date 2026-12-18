# M31: The first hour (advisor, bankruptcy post-mortem, garage goals, novice bot)

Source: `docs/ROADMAP.md` "M31 — The first hour" and an outside review ("the tutorial exists, but new players still go
bankrupt early"). Builds on `docs/specs/tutorial.md` (M12) and the M24/M26 money displays (`cashFlow`, `moneyView`,
`postMortem`). **No rules change**: everything here is a pure selector, UI or bot. `SIM_RULES_REV` stays 14, the rules
hash and goldens are untouched, and strategy-bot results are bit-identical (§7). New knobs are display-only and live in
`ALERTS` (outside the rules hash).

## 1. Purpose

Pillar: **Readable depth** (and **Meaningful scarcity** made visible). New players die in the garage and early PC era
because nothing turns the money numbers into a decision. The naive bot (our stand-in for a new player) dies the same
way: on Normal it goes bankrupt in 130 of 200 runs, median tick 397 among early deaths (era 2 arrives at 260). It hires
every candidate (peak 232 staff), moves office every time it fills, keeps marketing at a fixed share of the pool, and
borrows when cash is below 0. The decisions this creates:

- **Advisor:** "Which of my costs is killing me, and what does fixing it cost?" Every fix has a named cost (severance,
  morale, dilution, slower research, fading awareness). The advisor never proposes a growth move, only survival.
- **Post-mortem:** "What should I do differently next run?" Three causes, with the week each started.
- **Garage goals:** "What do I do in my first two years?" Five goals that teach the loop without a wall of text.

Experts lose nothing and gain nothing in rules terms: the panel can be hidden, and following it gets you to break-even,
not to a win (§6).

## 2. Advisor (`src/sim/advisor.ts`)

A pure selector. It is not a tick system, never changes state, and is not in the rules hash.

```ts
export type AdviceCause = 'payroll' | 'no-product' | 'office' | 'idle-staff' | 'marketing' | 'debt' | 'cash-out' | 'research';
export type AdviceScreen = 'dashboard' | 'people' | 'products' | 'tech' | 'market' | 'rivals' | 'finance' | 'events'; // = SCREENS ids (UI test)
export interface Advice {
  cause: AdviceCause;
  severity: 'bad' | 'warn' | 'info';
  text: string;                     // ≤ 14 words, names the number: "Payroll is 3.1× revenue: cash runs out in 14 weeks."
  fixText: string;                  // ≤ 14 words, names the cost: "Let 4 people go: saves $2.1k/wk, $12.6k severance now."
  fix: Action[];                    // existing action types, valid on `state` in this order; [] = no direct fix
  hold: ActionType[];               // actions that would undo the fix while this item shows ("Hold: hiring")
  screen: AdviceScreen;
  focus: string | null;             // an existing data-tour anchor on that screen
  replaces: string[];               // Dashboard alert / cash-flow hint ids hidden while this item shows (§2.4)
  numbers: Record<string, number>;  // every figure in text/fixText, for tests and tooltips
  runwayAfter: number | null;       // committed runway after `fix` (null = not losing money)
}
export function advise(state: GameState, ctx: TickContext, k = ALERTS.advisor): Advice[]; // ≤ k.maxItems
```

`ctx` is the UI's `simContext` or the bot's ctx; `ctx.rng` is never read.

### 2.1 Shared figures (one runway everywhere, M24 F2)
- `mv = moneyView(state).committed`; `N = mv.net`; `runway = mv.runway` (what the top bar shows). `broke = negativeCashWeeks > 0`.
- `Rs` = mean of the last `ALERTS.money.smoothWeeks` (8) of `history.revenue` (else `revenueLastWeek`). Used only in ratios.
- `losing = N < 0 && (broke || runway < k.watchRunwayWeeks)`. Money causes require `losing`, except `debt` and `no-product`.
- `age = tick − meta.startTick`. `P` = committed salaries of non-founders.
- **Fix check.** Each candidate fix is applied with `applyAction` to a scratch copy, one action at a time; if any action
  fails, the fix becomes `[]`. `runwayAfter = moneyView(scratch).committed.runway`, so severance, move costs and loan
  penalties are counted exactly. A cost-cutting fix (payroll, office, idle-staff) is offered only if
  `runwayAfter > runway` (or the company stops losing money). The scratch state is discarded.
- **Firing order** (payroll, idle-staff): non-founders, skipping (a) the last engineer on a product in development and
  (b) sales/ops/support whose channel utilization is ≥ `k.keepUtil`. Order: Bench (People screen's chip), then research
  staff in a discipline with nothing queued, then lowest `skill / salary`; ties by id. At most
  `max(1, floor(k.maxFireFrac × non-founders))` per item.

### 2.2 Causes (formulas; fixed priority order = table order)

| # | cause | Fires when | Fix (actions) | Hold | Screen / focus | Replaces |
|---|---|---|---|---|---|---|
| 1 | `payroll` | `losing`, a product live ≥ `ALERTS.estimates.rampWeeks` (13), `P ≥ k.payrollMult × Rs` | `fire` × k, the smallest k (firing order) giving `runwayAfter ≥ k.targetRunwayWeeks` or `P ≤ k.payrollMult × Rs`, capped | `hire`, `poachFromRival`, `moveOffice` | people / `staff-table` | hint `research` |
| 2 | `no-product` | `age ≥ k.noProductWeeks` and no live product (launched, not retired) | In development: `assignMany` idle engineers (Bench or research) to it, plus `setDevMode rush` if ETA > `k.rushEtaWeeks`. None: `designProduct` with `starterDesign` (below) and those engineers as `team`. | none | products / `product-list` or `new-product` | none |
| 3 | `office` | `losing`, `officeTier ≥ 1`, staff ≤ cap of tier − 1, `officeInfo.down.blockedReason === null` | `moveOffice(tier − 1)` | `moveOffice` | people / `office` | none (`office-full` is the opposite case and stays) |
| 4 | `idle-staff` | `losing`, a channel with in-house utilization `u < ALERTS.m29.capacityIdleLoad` (0.5) and ≥ 2 staff in its role | `fire` × `max(1, floor(n × (1 − u / k.targetUtil)))` of that role (firing order) | `hire` | market / `market-tabs` (Capacity tab) | `capacity-imbalance` |
| 5 | `marketing` | `losing`; a product live ≥ 13 weeks with `marketingBudget > k.marketingRevenueMult × its weekly revenue` (`revenueBreakdown`); the largest excess first | `setMarketing(p, round(k.marketingTargetFrac × revenue_p))` | `setMarketing` | products / `marketing` | none |
| 6 | `debt` | loans exist and `interest + principal ≥ ALERTS.money.debtVsRevenue × Rs` (any service when `Rs = 0`) | If the payment leaves `runwayAfter ≥ k.targetRunwayWeeks` or no loss: `repayLoan` (the highest-rate loan, `min(principal, spare cash)`). Else `[]` ("No spare cash: don't borrow more"). | none (borrowing at 0 cash can be the only way to survive the 4-week countdown) | finance / `funding` | hint `debt` |
| 7 | `cash-out` | `broke`, or `N < 0` and `runway < economy.runwayCautionWeeks` (26), or `eraCostOutlook().alert` with `runwayAfter < 26` | First that works: open term sheet → `acceptTermSheet` (amount = clamp(`k.targetRunwayWeeks × −N`, min, max)); a round in `fundingOptions` → `requestTermSheet`; `creditLimit > 0` → `takeLoan(min(limit, k.targetRunwayWeeks × −N), longest term)`. A raise is skipped if it would take founder equity under `controlEquity + ALERTS.board.equityMargin`. | none | finance / `funding` | `bankrupt`, `runway`, `runway-caution`, `era-costs`, hint `runway` |
| 8 | `research` | **Idle:** `researchAlerts()` non-empty or `researchQueuedButUnstaffed()`. **Thin:** `era ≤ k.thinMaxEra`, research staff in more than `k.thinMaxFields` disciplines and more than the active items use | Idle: `queueResearch` (the missing prerequisite at index 0, or the cheapest available node in the overflowing discipline). Thin: `assignMany` staff in unqueued disciplines to the discipline with the most queued RP left (cost: 4 weeks at half output). | none | tech / `research-queue` | `research-stalled`, `research-overflow`, `research-unqueued`, `research-unstaffed` |

`starterDesign(state, ctx)`: the available category with the largest `weeklySpend` segment, the newest component per
required slot, quality `k.starterQuality`, reference price, first unlocked model, first host. It is the naive bot's
`defaultDesign` moved into the sim (the naive bot then imports it; same output, so its results don't change).

**Severity.** Money causes (1–7): `bad` if `broke` or `runway < economy.alertRunwayWeeks` (12), else `warn`. `research`: `info`.
**Ranking.** Severity (bad > warn > info), then table order. One item per cause; the first `k.maxItems` (3) are returned.
`status !== 'running'` → `[]`.

### 2.3 Text templates (numbers in `numbers`)
- payroll: "Payroll is {r}× revenue: cash runs out in {w} weeks." / fix "Let {k} people go: saves {$}/wk, {$} severance now."
- no-product: "No product on sale after {n} weeks; {name} ships in about {eta}." or "No product after {n} weeks: nothing pays the {$}/wk." / fix "Put {k} more engineers on it" (+ "and rush it: more tech debt") or "Start a {category} with your {k} engineers."
- office: "Rent is {$}/wk; your {n} people fit the {smaller office} ({$}/wk)." / fix "Move down: {$} now, morale −{m}, 4 slow weeks."
- idle-staff: "{Channel} staff are {u}% busy: {k} of {n} have little to do." / fix "Let {k} go: saves {$}/wk, {$} severance now."
- marketing: "{Product}: {$}/wk of marketing for {$}/wk of sales." / fix "Cut it to {$}/wk; awareness fades slowly."
- debt: "Loan payments take {p}% of revenue ({$}/wk)." / fix "Repay {$} now ({$} penalty)."
- cash-out: "Cash runs out in {w} weeks: you lose {$}/wk." / broke "Out of cash: bankrupt in {n} weeks." / era "{Era} pay rises ×{f} within {n} weeks: cash then lasts {w} weeks." / fix "Take {$} for {d}% of the company." / "Pitch a {round} ({$} fee)." / "Borrow {$}: {$}/wk interest."
- research: "{x} RP/wk is wasted: {node} waits for {prereq}." / "Research is split over {n} fields; the queue uses {m}." / fix "Queue {node}." / "Move {k} people to {discipline}: 4 weeks at half speed."

### 2.4 What it replaces or complements
- **Dashboard alerts** (`src/ui/alerts.ts` `dashboardAlerts`): an alert whose id is in a shown item's `replaces` is
  dropped. Ids not listed (`board-control`, `morale`, `event`, `office-full`, `capacity-<channel>`, `compute-throttle`,
  `stockout`, `underpaid`, `build-stalled`, decline, holds) stay: they are not about survival money, or the advisor has
  no better fix.
- **Finance money panel hints** (`cashFlow().hints`): `runway`, `research` and `debt` hints are hidden while
  `cash-out`, `payroll` or `debt` shows.
- **Money pause toast** (`newMoneyTrouble`): keeps the pause; its text becomes the top item's `text`, plus a Go button.
- **Tutorial tip `runway`** is removed (the advisor and the pause cover it). The `capacity` and `board` tips stay.
- `boardWarning` stays as it is; the advisor uses its margin to avoid advising a raise that loses control.

## 3. Bankruptcy post-mortem (`bankruptcyCauses` in `src/sim/postMortem.ts`)

```ts
export interface DeathCause {
  cause: 'payroll' | 'no-product' | 'office' | 'marketing' | 'debt' | 'revenue-drop' | 'era-costs' | 'one-off';
  startTick: number;      // the week it started (clamped to the first history week)
  clipped: boolean;       // started before the history window: show "before {date}"
  cost: number;           // $ it cost over the window: the ranking key
  text: string;           // ≤ 24 words with the numbers
  numbers: Record<string, number>;
  screen: AdviceScreen;
}
export function bankruptcyCauses(state: GameState, fmt: (n: number) => string, k = ALERTS.postMortem): { headline: string; causes: DeathCause[] }; // ≤ 3
```

**Data (all already in state, so no new state field):** `history.cash` / `history.revenue` (weekly, last 260 weeks;
sample i is tick `tick − (n − 1 − i)`), staff `hiredTick` and `salary`, products `createdTick` / `launchedTick` /
`marketingBudget`, loans `takenTick` / `original` / `rateAnnual` / `termWeeks`, `finance.rounds` (`tick`, `raised`),
`world.eraHistory`, `meta.startTick`, and `BALANCE` for office caps, rent and `wageIndex`.

**Weekly spend:** `spend_t = max(0, rev_t − (cash_t − cash_{t−1}) + inflow_t)`, where `inflow_t` is the rounds raised
and loans taken that week. `headline` is the existing "Cash ran out over N weeks: from $A to $B." line.

| cause | Start week | Cost over the window (to death) |
|---|---|---|
| payroll | First week of the final unbroken stretch with `P̂_t > k.payrollMult × rev_t`, where `P̂_t` = Σ salaries of current non-founders with `hiredTick ≤ t` | Σ `(P̂_t − payrollMult × rev_t)+` |
| no-product | `startTick + noProductWeeks`, if the first launch came later or never | Σ `spend_t` from start to the first launch (or death) |
| office | `hiredTick` of the (cap(tier − 1) + 1)-th earliest current hire (the week the office was needed) | Σ `(rent − k.officeRentFrac × rev_t)+` |
| marketing | per live product: `launchedTick + 13` | `(budget − marketingRevenueMult × rev_p)+ × weeks` (current figures) |
| debt | earliest `takenTick` of an outstanding loan | Σ interest + scheduled principal |
| revenue-drop | the last week at the window's peak 13-week mean revenue, if the final 13-week mean is < `(1 − k.dropFrac)` × peak | Σ `(peak − rev_t)+`; names a rival `priceWar`/`copy` move against you within 13 weeks of the start, if any |
| era-costs | the last `eraHistory` entry in the window (era ≥ 2) | Σ `P̂_t × (1 − wPrev / w_t)`, with `w_t` ramping over `wageRampWeeks` |
| one-off | the first week with `spend_t > k.oneOffMult × median(spend)` | Σ the excess of those weeks (events, severance, deals) |

The top 3 by `cost` (ties: table order); causes with `cost < k.minShare × Σ cost` are dropped. Known approximation: staff
who were fired or quit are not in `P̂`, and salaries are today's. That under-counts old payroll, which is acceptable
for "what killed you".

**Only if** the fixture tests (§8, cases 7–8) show the payroll start week off by more than 13 weeks on the bot fixtures,
add the smallest field: `history.payroll: number[]` (weekly committed salaries, bounded like `history.cash`). That needs
`SIM_RULES_REV` 15, a default `[]` in `saveDefaults.ts`, and regenerated goldens. It is not expected to be needed.

The existing `postMortem` stays for timeout, fired and sold endings. For bankruptcy, the score screen shows
`bankruptcyCauses` instead.

## 4. Garage goals (`garageGoals` in `src/sim/advisor.ts`)

```ts
export type GoalId = 'hire' | 'research' | 'ship' | 'sell' | 'break-even' | 'fund';
export function garageGoals(state: GameState, k = ALERTS.checklist): { id: GoalId; label: string; met: boolean; screen: AdviceScreen; focus: string }[];
```

| id | Label (≤ 8 words) | `met` when | Screen / focus |
|---|---|---|---|
| hire | Hire your first engineer | a non-founder engineer on staff | people / `candidates` |
| research | Finish one technology | `research.purchasedCount ≥ 1` | tech / `tech-graph` |
| ship | Ship a product | any product `launchedTick !== null` | products / `new-product` |
| sell | Sell {$} a week | `revenueLastWeek ≥ k.sellWeekly` | products / `marketing` |
| break-even | Break even for a quarter | a closed quarter with `netIncome ≥ 0` and `revenue > 0` | finance / `runway` |
| fund | Raise a round, or bank {n} weeks of costs | `rounds.length ≥ 1`, or `N ≥ 0` and `cash ≥ k.fundWeeks × outflow` | finance / `funding` |

`fund` has two routes, each with a cost: dilution, or slower growth. Neither is the "right" one.

**Display rules.** Shown in era 1 of the default garage scenario only. It is on by default while the profile has fewer
than `k.showUntilRuns` finished runs or a tutorial chapter is active. Help → Tutorial has a "Show garage goals" toggle.
Completion is latched in localStorage (`silicon-ascent.goals` v1: `{ runKey, done: GoalId[], hidden: boolean }`, never
in saves), so a goal never un-ticks. When all six are done the panel shows "Garage done." for 13 weeks, then hides. On
era 2 it hides for good.

**Tutorial (Story and Normal tutorial modes alike).** Chapter 1 drops `runway` (7) and `funding` (8): the advisor panel
and goals 5–6 now carry them. Steps `hire`, `research`, `design` and `launch` keep their advance rule and anchors, but
each body is cut to ≤ 20 words because the goal line now states the "what". Chapter 1 goes from 10 steps to 8.
Migration: stored step ids `runway` and `funding` resume at `events`. Chapters 2–3 are unchanged. Without the tutorial,
the goals are the whole onboarding.

## 5. Novice bot (`tools/balance/bots/novice.ts`)

`naive` is unchanged and stays the baseline (requirement 2 still names it). The novice bot is `kind: 'baseline'`, id
`novice`, in `BASELINE_BOTS`. Each week:
1. `A = advise(state, ctx)` on the start-of-week state.
2. `holds` = the union of `hold` over all of `A` (the ≤ 3 shown items), plus any hold still within
   `NOVICE.holdWeeks` (13, in `policy.ts`) of when it was last shown. This models a player who heeded a warning
   and stops hiring for a quarter.
3. Run the naive policy (`createNaiveBot({ skip })`, where the optional `skip` drops actions whose type is in `holds`).
   With no `skip`, naive is byte-identical, which a fingerprint test checks.
4. Apply the `fix` of the highest-ranked item whose fix is non-empty, with `tryAction` on the post-naive state, one
   action at a time (a failing action is skipped).

**Harness:** add a "Top bankruptcy causes" column per bot (a tally of `bankruptcyCauses(...).causes[0].cause` over
bankrupt runs) to the defeat table. Adding `novice` changes the `all` fingerprint once. Per-bot results of the other
bots are unchanged.

**Acceptance (M31 Check):** novice on Normal, 200 runs, seed 1: bankrupt before tick 1,000 in < 50% (naive: 65%).
Strategy gates: no rule changed, so Hard 6/6 and the Normal and Brutal bands (Normal: every strategy bot 50–75% and
≥ Hard + 5 pp, spread ≤ 20; Brutal: every bot 15–45%, average 25–35%, bankrupt before tick 1,000 ≤ 10% per bot) hold
by construction. To check this, a run without novice (`--bots random,naive,strategy,probes`) must reproduce the M30
fingerprints: Hard `1d1f7066c35eff39`, Normal `cd11e71ff492787e`, Brutal `e39aa83fcd0a259d`. Also reported, not gated: novice on Hard and Brutal, and the novice win rate on Hard (watch: ≤ 5%; §6).

**If < 50% is missed, in this order:** (1) tune `ALERTS.advisor` (display-only: `watchRunwayWeeks` 52 → 78,
`payrollMult` 1.0 → 0.8, `targetRunwayWeeks` 39 → 52) and re-run. (2) Only then a rule knob, off by default:
`BALANCE.finance.bridge = { weeksOfBurn: 0, beforeWeeks: 520, rate: 0.25 }`. The first time cash goes ≤ 0 before
`startTick + beforeWeeks`, the bank offers one bridge loan of `weeksOfBurn × burn`, once per run. At 0 nothing changes.
Turning it on needs `SIM_RULES_REV` 15, goldens and all three gate runs. Owner sign-off first.

## 6. Tradeoffs and exploits

- **Advisor as autopilot.** It only proposes survival moves (cut, raise, borrow, ship the first product, unstick
  research), never growth (hiring, tech choice, segments, doctrines). Following it gets a company to break-even, not to
  a win. Watch: novice Hard win rate ≤ 5%. Naive's Hard loss floor (≥ 80%) is untouched.
- **Hire/fire churn.** A layoff costs 6 weeks of severance plus morale, and a rehire costs a 4-week fee and an 8-week
  ramp. The advisor proposes a layoff only if runway after severance beats runway before, and it holds hiring while it
  shows.
- **Raise spiral into a firing.** Advice never takes equity under the control line + margin. Past that it offers a
  loan or nothing.
- **Office yo-yo.** Moving down costs the move fee, morale −8 and 4 weeks at 85%. It is offered only if it improves
  runway, and moving holds `moveOffice`.
- **Marketing cut.** Awareness fades. The fix says so, and the cut is to `marketingTargetFrac` of revenue, not to 0.
- **Leaderboard / Ironman.** Display only: replays, rules hash and ranked verification are unaffected. Hiding the panel
  changes nothing.

## 7. Tuning knobs (`src/data/balance.ts`, all in `ALERTS`, display-only)

```ts
advisor: {
  maxItems: 3, watchRunwayWeeks: 52, targetRunwayWeeks: 39, payrollMult: 1.0, maxFireFrac: 0.25, keepUtil: 0.9,
  noProductWeeks: 26, rushEtaWeeks: 13, starterQuality: 60, targetUtil: 0.8,
  marketingRevenueMult: 0.5, marketingTargetFrac: 0.25, thinMaxEra: 2, thinMaxFields: 2,
},
postMortem: { payrollMult: 1.0, officeRentFrac: 0.1, dropFrac: 0.3, oneOffMult: 3, minShare: 0.1 },
checklist: { sellWeekly: 2_000, fundWeeks: 26, showUntilRuns: 3 },
```

Reused: `ALERTS.money.smoothWeeks` / `debtVsRevenue`, `ALERTS.estimates.rampWeeks`, `ALERTS.m29.capacityIdleLoad`,
`ALERTS.board.equityMargin`, `economy.alertRunwayWeeks` / `runwayCautionWeeks`. Calibrate `sellWeekly` so that the novice
bot's median week for that goal falls between 60 and 90. `ONE_OFF_MULT` and `WINDOW` in `moneyView.ts` move into
`postMortem`.

## 8. UI notes (ui-engineer)

- **One advisor panel, "Fix next":** at the top of the Dashboard, above the stat walls, with ≤ 3 rows. This is the
  panel M32's "Needs you now" will reuse. Each row has a severity mark (red bad, amber warn, neutral info: **no
  green**), `text`, a muted `fixText`, a "Hold: hiring" chip when `hold` is set, and **Go**.
- **Go** does `setScreen(screen)`, scrolls to `focus`, and stages the fix without applying it. People: the rows are
  pre-selected in the bulk bar. Office: the down option is highlighted. Finance: the term sheet or loan form is
  prefilled. Products: the designer opens with `starterDesign`. Tech: the node is selected. The player confirms with
  the usual button, so the existing runway preview shows the cost.
- **Top bar:** a chip with the count of bad + warn items ("2 to fix"). Clicking it opens the Dashboard panel. No toast
  per item: the alert list drops `replaces` ids, and the money pause toast uses the top item's text.
- **Settings:** "Show advisor" (default on for every difficulty). It hides the panel and the chip; alerts then come
  back in full.
- **Score screen (bankruptcy):** `headline`, then 3 rows: cause name, "from {date} (week {n})" or "before {date}",
  `text`. Each row has a **Next run** hint pointing to the matching advisor cause.
- **Garage goals:** a Dashboard card under the advisor panel, garage era only. Six lines, each with a neutral check
  glyph and a Go link. Collapsible.
- **Words:** advice `text` and `fixText` ≤ 14 words each, goal labels ≤ 8, post-mortem rows ≤ 24, checked by the
  `learn` word-count test. No new tooltip text over 30 words.

## 9. Edge cases

| Case | Behaviour |
|---|---|
| Ironman, Brutal, ranked | Same as any run: display only, no replay or rules effect. |
| Loaded or old save | Pure over state. Short history only clips the post-mortem (`clipped`). Garage goals latch from that point. |
| Scenario start (not the garage) | No garage goals. `no-product` counts `age` from `meta.startTick`; the starting products count as live. |
| Eras past the garage | The advisor runs in every era (all ratios). `research` thin applies only up to `thinMaxEra`. `no-product` fires whenever nothing is live, e.g. after retiring everything. |
| Public company | `cash-out` has no rounds, so it falls back to a loan or `[]`. Covenant calls show as `debt` service. |
| Rivals | No rival input except the post-mortem `revenue-drop` line naming a recent price war or copy. |
| Event pending / game over | Items still show while an event is pending (Go works after it is resolved). `status !== 'running'` → `[]`. |
| Profitable company | Only `debt`, `no-product` and `research` can fire, so the panel is usually empty for an expert. |

## 10. Hard SaaS early bankruptcy (carried from M30)

Hard SaaS bankrupt before tick 1,000: 10.5%. Target ≤ 6.5%. First tally its early deaths with the new harness column
(the post-mortem doubles as the diagnostic). If the top cause is a bot policy gap (e.g. its runway model missing the
era pay ramp), fix it in the bot as an incompetence fix (bots.md rule, before/after in PROGRESS). If it is a rule, the
owner decides (open question 2).

## 11. Test cases

1. `advise` on a garage state (1 engineer, $25k, no product, week 30): `no-product` warn with `designProduct` in `fix`; applying `fix` through `applyAction` succeeds.
2. Payroll fixture (product live 20 weeks, payroll 3× revenue, runway 14): the first item is `payroll` bad, `text` contains "3.0×" and "14 weeks", `fix` is `fire` actions, `runwayAfter > runway` including severance; `hold` includes `hire`.
3. A layoff that loses runway (severance > savings before cash runs out): no `payroll` fix. `cash-out` is the top item with a fix.
4. `cash-out` never proposes a raise that takes founder equity under `controlEquity + equityMargin` (fixture at 0.53 equity).
5. `office`: 9 staff in the Office Floor while losing money → `moveOffice(1)`. 16 staff → no office item.
6. `replaces`: with `cash-out` shown, `dashboardAlerts` has no `runway`/`runway-caution`/`bankrupt`/`era-costs`. Hide the advisor → they return.
7. `bankruptcyCauses` on a constructed history (payroll above revenue from week 300, death at 400) → `payroll` first with `startTick` 300 ± 4.
8. Naive-bot fixtures (5 seeds, Normal, bankrupt): 3 causes, `startTick` ascending within the window, costs sum ≤ total loss, text ≤ 24 words. Payroll start within 13 weeks of the true over-hire week, using a test-only trace that records payroll.
9. `garageGoals`: each goal flips on its exact condition; `fund` is met by either route; hidden in era 2 and in a non-garage scenario.
10. Purity: `advise` and `bankruptcyCauses` leave `state` deep-equal and `state.rng` unchanged; the rules hash is unchanged after the build.
11. Novice: `createNaiveBot()` with no `skip` gives the same fingerprint as today. Novice is deterministic per seed. Holds drop the naive `hire` while `payroll` shows.
12. Tutorial migration: stored step `runway` resumes at `events`. Chapter 1 has 8 steps. The `runway` tip no longer fires.
13. UI: Go from each cause opens its screen with `focus` present (anchor test). No-green guard. Word limits.
