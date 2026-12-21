# M37: Hooks (next goal bar, year-end report card, personal bests)

Source: `docs/ROADMAP.md` "M37 — Hooks" (the owner asked how to make the game more addictive, 2026-12-19). Binding:
`first-hour-m31.md` (`advise`, `garageGoals`, the latched goals store), `midlate-game.md` (milestones),
`victory.md` (paths, holds, `victoryPaths`), `progression.md` (profile, founder tree, LP), `weekly-m36.md` (profile v3,
weekly records), `feel-m33.md` (the era card). **No rules change.** Everything new is a pure selector over `GameState`
and profile data, plus UI. `SIM_RULES_REV` stays 17, `SAVE_VERSION` is unchanged, and the goldens and balance
fingerprints are unchanged. New knobs are display-only and go in `ALERTS.hooks` (outside the rules hash). The only
version bump is **`PROFILE_VERSION` 4** (§4.2).

Code: `src/sim/hooks.ts` (goal bar and year report, pure) and `src/sim/meta/bests.ts` (bests and next perk, pure).
UI: `src/ui/hooks/` (GoalBar, YearCard, the goal pace sampler).

## 1. Purpose

Pillar: **long-term progression** (a reason to play one more year, and one more run), made through **readable depth**.
The design adds no rewards and no rules, so experts lose nothing. What it gives the player:

- **Goal bar:** "What is the nearest thing I can reach, and how long will it take at my current pace?" It answers
  "what now?" in one line, and its pace makes a slowdown visible. Any reach still costs what it already costs: claims
  add grudge, holds slow other plans, research has an opportunity cost.
- **Year card:** "Was this a good year, and is it time to change course?" It gives a short pause on a fixed rhythm
  (the yearly beat of a tycoon game), with a letter grade that rewards growth *or* profit, but not both for free (§3.4).
- **Bests:** "Can I beat my last run?" Records are kept per difficulty and scenario, so an easy mode never inflates a
  hard one. The next-perk line turns LP into a near goal across runs.

## 2. Next goal bar (`nextGoal` in `src/sim/hooks.ts`)

```ts
export type GoalSource = 'garage' | 'milestone' | 'victory' | 'era';
export interface GoalCandidate {
  key: string;             // 'garage:sell' | 'milestone:<path>:<era>' | 'victory:<path>' | 'era:<n>'
  source: GoalSource;
  label: string;           // ≤ 10 words: "Dominance milestone: 3 of 4 segments"
  meter: number;           // 0..1, what the bar fills to
  paced: number;           // 0..1, the value the pace is measured on (the "reach" part)
  holdLeft: number;        // weeks of hold still needed after reaching (0 = none)
  exactEta: number | null; // the state's own clock (holds, era window), when it has one
  screen: AdviceScreen; focus: string | null;
}
export type GoalSamples = Readonly<Record<string, readonly { tick: number; v: number }[]>>; // UI ring buffer, §2.3
export interface NextGoal extends GoalCandidate { eta: number | 'stalled' | 'too-slow' | null }  // null = pace unknown yet
export function goalCandidates(state: GameState, ctx: AdvisorCtx, garageDone: readonly GoalId[]): GoalCandidate[];
export function nextGoal(state: GameState, ctx: AdvisorCtx, samples: GoalSamples, garageDone: readonly GoalId[], k = ALERTS.hooks.goal): NextGoal | null;
```

### 2.1 Candidates (all from existing selectors)
| source | When it is a candidate | meter / paced | holdLeft, exactEta | screen / focus |
|---|---|---|---|---|
| garage | `garageGoalsApply(state)` and an unmet goal in `garageGoals`, after removing the latched `garageDone` ids. **Overrides every other source.** Only the first unmet goal in list order counts. | `sell`: `revenueLastWeek / sellWeekly` (paced the same). Others: meter = done / 6, paced = meter. | 0, null | the goal's own screen and focus |
| milestone | `milestonesVisible`, and this era's status for the path is `open` (`milestoneCards`). Met, claimed and missed milestones are excluded; the M27 notice already handles claims. | `min(1, value / target)` | value ≥ target: holdLeft = `holdWeeks − weeks` and exactEta = holdLeft. Otherwise holdLeft = `holdWeeks`. | dashboard / `next-goals` |
| victory | `era ≥ minEra` for the path, and `victoryReach` says it can still finish. Moonshot only once a victory moonshot has progress or is queued. | paced = `pathMetrics(state)[path]`, the metric part of `progressFrom` (a new export, below). meter = `victoryProgress`. Moonshot: `fraction` of the shot. | Holding Market Cap or Legacy: `holdWeeks − weeks`. Dominance: `ceil((hold − credit) / rate)` when `rate > 0`, else stalled. Not holding: the full bar (Dominance: `hold − credit`). | dashboard / `victory-panel` |
| era | `era < eraCount` | paced = `min(1, techFrac)`. meter = `eraOutlook().meter`. | exactEta = `weeksToEarliest` once `techFrac ≥ 1` | tech / `tech-graph` |

The `next-goals` (Dashboard MilestoneCards) and `victory-panel` (VictoryPanel) anchors are new `data-tour` attributes
to add. `tech-graph` exists.

`pathMetrics` is extracted from `progressFrom` in `systems/victory.ts` (the first argument of each `progressOf`, clamped
to 0..1). `progressFrom` then calls it, so the numbers are identical and nothing in the rules hash changes.

Labels (≤ 10 words, numbers from the selector): "Sell $2.0k a week", "Era 3 Dominance milestone: 3 of 4 segments",
"Market Cap: $0.9T of $2.0T", "Hold Legacy: 40 of 156 weeks", "AGI moonshot 62% (48% chance)", "Web era: 71% of era
techs found".

### 2.2 Pace and weeks to go
For a candidate with samples `S = samples[key]` and the current tick `t`:
1. If `exactEta !== null`, then `eta = exactEta`. Done.
2. Let `(t0, v0)` be the oldest sample in `S` with `t0 ≥ t − k.paceWeeks`. If none exists or `t − t0 < k.minPaceWeeks`,
   then `eta = null` (shown "—", tooltip "Judging your pace…").
3. `rate = (paced − v0) / (t − t0)`. If `rate ≤ 0`, then `eta = 'stalled'`.
4. Otherwise `eta = ceil((1 − paced) / rate) + holdLeft`.
5. **Era only:** `eta = min(max(weeksToEarliest, step 4), weeksToLatest)`. The era comes by its window end regardless
   of tech. `weeksToLatest = tickOfYear(win[1]) − t`.
6. If `eta > weeksLeft` (= the run's end tick − `t`), then `eta = 'too-slow'`.

### 2.3 Picking the one goal
1. If a garage candidate exists, return it.
2. Drop candidates with `meter = 0` and no exactEta (nothing in motion). The era candidate is kept only if its
   `eta ≤ k.eraHorizonWeeks`, or if it is the only candidate left.
3. Sort: numeric `eta` ascending, then `null`, then `stalled`, then `too-slow`. Within the non-numeric groups, sort by
   `meter` descending. Remaining ties: source order (milestone, victory, era), then `BALANCE.victory.order`.
4. Return the first. If none is left (for example era 6 with nothing started), return `null`. The bar then reads
   "Pick a path" and links to the Victory guide.

**Sampler (UI, `src/ui/hooks/goalPace.ts`):** after each played tick (`next.tick − prev.tick === 1`, the same
subscription as `useFeelCues`), push `{ tick, v: paced }` for every candidate key and keep the newest `k.samplesMax`.
Clear everything on a seed change, a load, or any tick jump. Clear a key when its target changes (an era change
resets milestone targets). The samples are display memory only and never go in a save. The selector stays pure over
`(state, samples)`.

## 3. Year-end report card (`yearReport` in `src/sim/hooks.ts`)

### 3.1 When
A year is 4 closed quarters on the global quarter grid. A quarter closes on `(tick + 1) % weeksPerQuarter === 0`, so
after the tick advances, a year ends when `state.tick % weeksPerYear === 0`. Let `T` be that tick, so the year covers
weeks `T − 52 … T − 1`. The card fires when all of these hold:
- the played step is `prev.tick + 1 === next.tick`;
- `next.tick % 52 === 0`;
- `next.status === 'running'`;
- `yearReport(next) !== null`;
- the setting is on.

It pauses like the era card: speed goes to 0, and Continue (Enter, Space, Esc or a click) restores the speed unless an
event is waiting. If the era card fires on the same tick, the era card shows first and the year card queues behind it
(`useFeelUi.yearCard`).

### 3.2 Data: no new state
| Figure | Source (already in state) |
|---|---|
| Revenue, profit | `finance.quarters` (`quartersKept` = 8 = this year + last year): Σ `revenue`, Σ `netIncome` of the quarters with `endTick` in the year. If any of last year's 4 quarters is missing, `prev = null`. |
| Market share, per owner o | `history.market` (weekly for the last 104 weeks, every 4 weeks before that). Over the sample ticks in the window: `S_o = Σ_t Σ_seg share_{o,seg,t} × size_{seg,t} / Σ_t Σ_seg size_{seg,t}`. One formula covers the player and every rival, including rivals that died during the year (their shares fall to 0). |
| Rank | `1 + #{rival o : S_o > S_player}` among the player and every rival with `S_o > 0` in the window. `ahead` is the name of the owner one place above (null at #1). It is computed for this year and for last year. |
| Best / worst product | Live products at `T` (launched, not retired). Each has a weekly contribution `c = last.revenue + last.feeRevenue − last.cogs − marketingBudget`. Best = max `c`. Worst = min `c`, shown only with ≥ 2 live products. A product gets the "new" tag if `launchedTick ≥ T − 52`. |
| Advice | `advise(state, ctx)[0]?.text`. If that is empty, "Next: " + `nextGoal(...).label`. If that is also null, the line is omitted. |

No snapshot is needed. At the moment the card fires, both years are in `quarters` and in the weekly part of the market
history. Re-opening the card later (Finance, §3.5) may show `prev = null` for profit once older quarters have rolled
off. That is acceptable. Known approximation: best/worst use **this week's** contribution, not a full-year total, so
the card labels them "Best earner now" and "Weakest now". A full-year figure would need a per-product field, which is a
rules change (open question 1).

```ts
export interface YearReport {
  endTick: number; yearNo: number; weeks: number;            // yearNo = ceil((T − startTick) / 52); weeks ≤ 52
  revenue: { now: number; prev: number | null }; profit: { now: number; prev: number | null };
  share: { now: number; prev: number | null };
  rank: { now: number; prev: number | null; of: number; ahead: string | null };
  best: { id: string; name: string; perWeek: number; isNew: boolean } | null; worst: (same) | null;
  advice: string | null;
  grade: { letter: 'A' | 'B' | 'C' | 'D' | 'F'; score: number; parts: Record<'revenue' | 'profit' | 'share' | 'rank', number> } | null;
}
export function yearReport(state: GameState, ctx: AdvisorCtx, k = ALERTS.hooks.year): YearReport | null; // latest closed year
```
`T = floor(state.tick / 52) × 52`. The function returns `null` if `T − startTick < k.minWeeks`.

### 3.3 First year and partial years
The **grade and every "vs last year" figure** need `T − startTick ≥ 104`, meaning both years were fully played. Before
that, the card shows this year's figures only, with "Graded from your second full year". If a scenario starts off the
year grid, its first year is partial: it is skipped while under `minWeeks`, and otherwise shown ungraded.

### 3.4 Grade
Every part is clamped to −1..1:
- `R = (rev / revPrev − 1) / k.growthRef`. If `revPrev = 0`: R = 1 if rev > 0, else 0.
- `P = (profit / rev) / k.marginRef`. If `rev = 0`: P = −1 if profit < 0, else 0.
- `H = (S / Sprev − 1) / k.shareRef`. If `Sprev = 0`: H = 1 if S > 0, else 0.
- `K = 1` if rank is 1; otherwise `K = clamp(rankPrev − rank, −1, 1)`.

`G = w.revenue × R + w.profit × P + w.share × H + w.rank × K`, with weights 0.35 / 0.35 / 0.2 / 0.1.

Bands: **A ≥ 0.55, B ≥ 0.25, C ≥ −0.05, D ≥ −0.4, else F** (as specced; the shipped bands are in `ALERTS.hooks.year`,
retuned in M37 and for #12, see `reports/yeargrade/`). Worked cases:
- +50% revenue, 10% margin, +20% share, same rank: G = 0.74 → A.
- A VC-funded burn year (+100% revenue, −50% margin, +50% share, up one rank): G = 0.30 → B.
- A flat, slightly profitable year (0%, +5% margin, −5% share): G = 0.08 → C.
- A decline (−20%, −10% margin, −20% share, down one rank): G = −0.73 → F.

Growth and profit weigh the same, so neither playstyle gets a free A.

### 3.5 UI
- **Card:** a full-screen dialog in the era card's style (`data-testid="year-card"`). It shows:
  - a title like "Year 7 · Jan 1984 – Dec 1984" (from `dateOfTick`);
  - four rows (revenue, profit, market share, rank), each with now, last year, and a signed delta such as
    "+18%" or "▲2 (behind Apex)";
  - best and weakest product, the advice line, and the grade letter with its four parts as a tooltip.
- **Colours:** no green; deltas use text signs and neutral or accent colours.
- **Finance screen:** a "Last year" link re-opens the card for the latest closed year, without pausing.
- **Setting:** "Year-end report" (`prefs.showYearCard`, default on). When off, nothing pauses and the Finance link stays.

## 4. Personal bests and the next perk (`src/sim/meta/bests.ts`)

### 4.1 Profile shape
```ts
// MetaProfile v4
bests: Record<string /* `${difficulty}:${scenarioId}` */, PersonalBest>;
interface PersonalBest {
  score: { value: number; runId: number } | null;                    // victory.score.total
  fastestWin: { weeks: number; runId: number; path: VictoryPath } | null;  // outcome.tick − meta.startTick
  peakValue: { value: number; runId: number } | null;                // victory.stats.peakValuation
}
// RunSummary gains: bestBefore: { score: number | null; winWeeks: number | null; peakValue: number | null } | null
//   (null = the run was not eligible); this lets the end screen compare after the credit, even after a reload.
```

### 4.2 Credit and migration
- **Credit:** a new step 6b in `applyRunToProfile`, after the weekly credit (6a).
  - A run is eligible iff `meta.weekly === null` and `!meta.ironmanBroken`. Weekly runs keep their own per-week best
    from M36.
  - `bestBefore` is copied from the bucket first. Then each field is replaced on improvement: a higher score, fewer
    weeks to win, a higher peak value. The win time counts victories only.
  - Story, ranked and scenario runs count in their own bucket.
  - `totals.bestScore` is unchanged and remains the all-time figure.
- **Migration:** `PROFILE_MIGRATIONS[3]` (v3 → v4) sets `bests` from the history (≤ 50 runs) for non-weekly entries.
  Only `score` can be seeded; `fastestWin` and `peakValue` start `null`, because the history lacks start ticks and
  values. Every history entry gets `bestBefore: null`. `repairProfileShapes` drops malformed `bests` entries (bad key,
  unknown difficulty, non-finite value).

### 4.3 Selectors
- `bestKey(difficulty, scenarioId)`; `bestsFor(p, difficulty, scenarioId): PersonalBest | null`.
- `bestDeltas(summary, s)` returns `{ score, winWeeks, peakValue }`, each a pair `{ now, best, delta }`:
  - `delta > 0` means the run beat the record. The win-time delta is `best − now`.
  - `best = null` means a first record.
  - The end screen text is "Beat your best by 1,204", "2,310 short of your best" or "First run on Hard · Garage: new
    best".
- `nextPerk(p, data)`:
  - Candidates are the unowned founder nodes whose prereqs (`all`, `any`, `minPassives`) are met. Pick the cheapest;
    ties go by content order.
  - It returns `{ nodeId, name, cost, need: max(0, cost − p.lp) }`, or `null` once every node is owned.
  - Text: "6 LP to Talent Scout" or "Talent Scout is ready (25 LP)". LP-priced scenarios are not perks and are not
    shown here.

### 4.4 UI
- **Start screen:** under the difficulty and scenario pickers, one line for the selected bucket, such as "Best 18,234 ·
  Fastest win 31.2 yrs · Peak $1.2T", or "No finished run yet". A second line shows the next perk.
- **End screen:** three lines from `bestDeltas` (the win line only on a victory), then the LP gained and the next perk
  after the credit.
- **Ineligible runs:** a weekly run shows its week's best (M36). A broken ironman run reads "Save reloaded: not
  counted for bests". An unbound or read-only profile shows the bests read-only, without deltas.

## 5. Tuning knobs (`ALERTS.hooks`, display-only)
```ts
hooks: {
  goal: { paceWeeks: 13, minPaceWeeks: 4, samplesMax: 26, eraHorizonWeeks: 52, maxLabelWords: 10 },
  year: { minWeeks: 26, growthRef: 0.3, marginRef: 0.15, shareRef: 0.25,
          weights: { revenue: 0.35, profit: 0.35, share: 0.2, rank: 0.1 },
          bands: { A: 0.55, B: 0.25, C: -0.05, D: -0.4 } },   // below D → F
},
```
Reused: `ALERTS.checklist`, `ALERTS.advisor`, `BALANCE.time.weeksPerYear`/`weeksPerQuarter`, `victory.milestones`, `world.eraWindow`.

## 6. Interactions
- **Reads:**
  - `milestoneCards` / `milestonesVisible`, `victoryPaths` / `victoryProgress` / `victoryReach`, `pathMetrics` (new
    export), `eraOutlook`;
  - `garageGoals` with the latched `silicon-ascent.goals`, and `advise`;
  - `finance.quarters`, `history.market` (`marketHistoryAll`), `products`, `rivals` (names), `meta`, `victory.stats`,
    `victory.score`, `outcome`;
  - the profile and `founderTree`.
- **Writes:**
  - the profile only: `bests`, and `RunSummary.bestBefore`;
  - UI prefs: `showYearCard` and `showGoalBar` (default on);
  - UI memory: goal samples and the year card queue.
  - Nothing in `GameState`.
- **Rules hash, replays, leaderboard:** untouched. A ranked replay never runs this code.

## 7. Tradeoffs and exploits
| Risk | Counter-pressure |
|---|---|
| The bar steers everyone to the same goal | It shows the *nearest* goal, not the best one. Reaching any goal keeps its own costs (milestone claims still add grudge and are not shown in the bar). Players can hide it. |
| The grade pushes short-termism (cutting R&D for profit) | Growth and profit carry equal weight, and share and rank reward investment. The grade is display only: no LP, no score. |
| Farming bests on Story | Buckets are per difficulty and scenario, so Story bests never compare with Hard. |
| Save-scumming a best | Broken ironman runs don't count; Brutal and ranked runs are ironman already. |
| Fastest win by a cheap path or scenario | It is per scenario, so each start has its own record. This is a legitimate speedrun goal. |
| Restarting bad runs to protect a record | Only bests are kept (no averages), so abandoning does nothing. |
| Pause fatigue (~67 cards in a full run) | One keypress continues, the card sits behind the era card, and there is an off switch. See open question 4. |

## 8. Edge cases
| Case | Behaviour |
|---|---|
| First year / scenario start off the grid | §3.3: ungraded, "vs last year" hidden; under `minWeeks` no card. Goal pace shows "—" for the first 4 weeks. |
| Bankrupt, fired, sold or won in the year-end week | `status !== 'running'`: no card; the end screen (post-mortem, bests) takes over. |
| Load mid-run | Samples cleared (pace "—" for 4 weeks). No card on load (ticks must advance by 1). Finance "Last year" works at once. |
| Weekly run | Card and bar as normal. Bests: not credited per scenario (week's own best shows). |
| Story / tutorial active | Same formulas. While a tutorial step is open the year card doesn't fire (the Finance link has it), and the garage goal in the bar matches the step. |
| Ironman / Brutal / ranked | Display only; ranked counts toward bests. Broken ironman: no bests (§4.2). |
| Era 6, nothing in motion | Bar reads "Pick a path" (Victory guide). Era candidate gone (last era). |
| Read-only (newer) profile | Bests shown read-only; nothing written. |

## 9. Test cases
1. **Purity:** `nextGoal`, `yearReport`, `bestDeltas` and `nextPerk` leave `state` and the profile deep-equal, and
   `state.rng` unchanged. `pathMetrics` feeds `progressFrom` with identical results on all goldens. `RULES_HASH` and
   the golden scores are unchanged.
2. **Garage override:** a week-30 garage state with `hire` latched returns `garage:research`. With all six latched, it
   returns the era goal or a victory candidate. A non-garage scenario never returns `garage`.
3. **Pace:** with samples `v = 0.40` at t−10 and `0.50` at t and holdLeft 13, `eta = ceil(0.5 / 0.01) + 13 = 63`.
   - Only 3 weeks of samples: `null`.
   - A falling value: `'stalled'`.
   - `eta` greater than the weeks left: `'too-slow'`.
   - Era: `eta` is clamped to `[weeksToEarliest, weeksToLatest]`.
4. **Pick order:** given milestone eta 20, victory eta 15 and era eta 10 (inside the horizon), era wins. With era eta
   60, victory wins. Equal etas go to the milestone first (source order). A met or claimed milestone is never a
   candidate. Dominance with `rate ≤ 0` is `'stalled'`.
5. **Year window:** a state at tick 520 from start 0, with 8 quarters, returns `yearNo` 10, revenue and profit sums
   equal to the 4 quarters, and the prev values equal to the 4 before. At tick 26 it returns null. At tick 52 it has
   no grade and `prev = null`. A start at tick 30 gives no card at 52 (22 weeks played) and an ungraded card at 104.
6. **Share and rank:** a constructed market history with 2 segments and 3 owners gives `S_o` matching a hand
   calculation. A rival that died mid-year counts until its shares hit 0. A tie with the player does not push the
   player down. `ahead` names the owner one place above.
7. **Grade:** the four §3.4 cases give A, B, C and F. The zero-denominator rules hold (revPrev 0, rev 0, Sprev 0).
8. **Card flow (UI):** the card fires on the step to tick 52k, but not on a load or a jump, and not when the run ended
   that tick. With the era card on the same tick, the era card comes first and then the year card. Continue restores
   the speed. Setting off means no pause. The tutorial step suppresses it.
9. **Profile v4:**
   - Migrating v3 gives `bests` with only the seeded score, and `bestBefore: null` on each history entry.
   - A credit writes `bestBefore` and then improves each field.
   - A weekly run and an ironman-broken run leave `bests` unchanged.
   - A malformed entry is repaired.
   - `bestDeltas` text covers "beat by", "short of" and "first run".
10. **nextPerk:** on a fresh profile with 10 LP it returns Seed Money with need 5. Owning `talent-scout` makes Clean
    Code and Loyal Crew eligible. When all nodes are owned it returns null.
11. **UI guards:** the header layout test passes at 1280 and 1024 px with the bar present: one line, label ≤ 10 words.
    The no-green guard covers the bar, the card and the bests lines. Word counts hold. The e2e test plays to week 52
    and sees the card.

## 10. Open questions for the lead (with recommendations)
1. **Best/worst product uses this week's contribution, not a full-year total.** A true yearly figure needs a
   per-product `revenueYtd` field, which means `SIM_RULES_REV` 18, a save migration and new goldens.
   *Recommend:* keep it display-only and label it "Best earner now".
2. **Goal pace lives in a UI-side sample buffer**, because the state has no history of milestone or victory metrics. A
   load shows "—" for 4 weeks. The roadmap check says report data must come from selectors over state; the selector is
   pure over `(state, samples)`. *Recommend:* accept this. Persisting samples would add save state for a display
   feature.
3. **Profile v4.** It is needed for per-bucket fastest win and peak value. *Recommend:* bump to 4 and seed only the
   score from history; the win time and peak value fill in from the next run on.
4. **Year card on by default on every difficulty?** That is about 67 pauses in a full 1978–2045 run. *Recommend:* on by
   default, with an off switch. Revisit with an "every 5 years" option if M34 play reports call it nagging.
5. **Should weekly and broken-ironman runs count toward bests?** *Recommend:* no to both. Weekly mutators change the
   puzzle (weekly has its own best), and broken ironman matches M36's rule.
6. **Grade weights (growth = profit = 0.35).** *Recommend:* ship them as-is and check the grade spread over 200 novice
   and strategy bot runs. The target is no letter above 40% of years. Retune `ALERTS.hooks.year` only.

## Lead decisions (2026-12-19)
1. Best/worst product: display-only from this week's contribution, labelled "Best earner now" / "Weakest now". No rules change.
2. Goal pace: UI-side sample buffer; "—" for the first 4 weeks after a load is fine.
3. Profile v4: yes. Seed only the best score from run history; fastest win and peak value fill from the next run.
4. Year card: a setting with three values: every year (default), every 5 years, off. It pauses like the era card and queues behind it.
5. Weekly runs and broken-ironman runs do not count toward personal bests.
6. Grade weights ship as written; check the spread over 200 bot runs (no letter above 40% of years) and retune only `ALERTS.hooks.year`.
