# Spec: Meta-Progression: Legacy Points, Founder Tree, Scenarios, Achievements, Difficulty (M7)

Binding: `docs/specs/architecture.md` (state rules, `mod()` contract, perf budget), `victory.md` (`scoreRun`, `ScoreBreakdown.legacyPoints`, `endRun`), `events-eras.md` (`EventCondition`, `conditionHolds`, `statValue`, `activeMods`, macro episodes, era windows), `rivals.md` §3.10 (entrant tech budget), `research.md` (modifier fold, `purchasedCount`). Knobs: `BALANCE.meta` (`M`). Content: `src/data/founderTree.ts`, `src/data/scenarios.ts`, `src/data/achievements.ts`. Code: `src/sim/meta/` (pure; no React, DOM, clock or `Math.random`).

## 1. Purpose
Pillars: **long-term progression** (selling point) without breaking **meaningful scarcity**. Meta bonuses stay small (≤ 15% total), so skill decides runs. Player decisions:
- *Which trait and which passives do I take into this run?* One trait, limited slots, and every trait has a drawback.
- *Do I spend LP on power, on new starts (scenarios) or on new passive slots?* Spent LP is never refunded.
- *Which harder challenge do I chase next?* Difficulty multiplies LP, achievements unlock scenarios, and Brutal is ironman.

## 2. State
### 2.1 Meta profile (outside `GameState`; localStorage key `silicon-ascent:profile`)
```ts
interface MetaProfile {
  kind: 'silicon-ascent-profile'; version: 2;          // PROFILE_VERSION; migrations in src/sim/meta/profileSave.ts
  id: string;                                           // made once by the UI (crypto.randomUUID is fine: UI layer)
  lp: number; lifetimeLp: number;                       // integers ≥ 0
  owned: string[];                                      // founder-tree node ids (includes the free 'generalist')
  spent: Record<string, number>;                        // nodeId|`scenario:${id}` → LP paid (refunds if content is removed, §8)
  loadout: { traitId: string; passiveIds: string[] };   // last used; the UI preselects it
  scenarios: string[];                                  // unlocked scenario ids ('garage-1978' always)
  achievements: Record<string, { runId: number; tick: number; difficulty: Difficulty }>;  // run counter + game tick, no wall-clock
  nextRunId: number;                                    // run counter, starts at 1
  openRuns: number[];                                   // started, not yet credited (≤ M.openRunsMax; oldest dropped)
  ironman: Record<number, number>;                      // Brutal runId → highest tick autosaved
  totals: { finished: number; wins: number; byPath: Record<VictoryPath, number>;
            scenarioWins: string[]; bestScore: number };
  history: RunSummary[];                                // newest last, ≤ M.historySize
}
interface RunSummary { runId: number; scenarioId: string; difficulty: Difficulty; traitId: string;
  outcome: Outcome; score: number; lpFromScore: number; lpFromAchievements: number; newAchievements: string[] }
```
Export and import use the same JSON as the save files (`exportProfile`/`importProfile` give a byte-identical round-trip). The sim never reads the profile during a run.

### 2.2 Run meta slice (new top-level `GameState.meta`, set once by `createGame`)
```ts
interface RunMetaState {
  runId: number | null; profileId: string | null;       // null = unbound (harness, tests): never credited
  scenarioId: string;                                   // 'garage-1978' when none is given
  startTick: number;
  traitId: string; passiveIds: string[];
  bonuses: StartBonuses;                                // resolved and capped (§3.2); never recomputed from data
  lpMult: number;                                       // scenario.lpMult
  ironman: boolean; ironmanBroken: boolean;             // Brutal only (§5)
  earned: { id: string; tick: number }[];               // achievements earned during this run
  preSatisfied: string[];                               // tick achievements the start already satisfies (§4.2); never earned
  track: { minCash: number; maxTechDebt: number; peakStaff: number };   // O(1) per tick, read by achievements
  nextAchievementCheck: number;
}
interface StartBonuses {
  mods: Partial<ModifierTable>;                         // folded meta modifier effects after the cap
  cashMult: number; rep: Reputation;                    // start effects (rep = additive deltas)
  impact: { perStat: Record<string, number>; total: number; scale: number };   // for tooltips and tests
}
```
`createGame` options gain `loadout?: { traitId; passiveIds }`, `runId?`, `profileId?`. Defaults: `generalist`, no passives, null ids. createGame resolves the loadout from **content ids** (it does not read the profile). The UI checks ownership first with `validateLoadout(profile, loadout, data)`.

Because `bonuses` is stored in the save, a replay of the same seed, options and actions gives an identical run, even after the profile or the content changes.

**Contract change: player modifiers = techs ⊗ `meta.bonuses.mods` ⊗ `events.tempMods`.** `playerResearchCache` gains a `metaMods` argument. Every rebuild of the player cache uses it: create, research acquisition, `acquireNodes`, tempMod changes and `recomputeResearchCache`. Rivals never get it. `scoreRun`'s `legacyPoints = floor(total × state.meta.lpMult / S.scorePerLegacyPoint)`, and the score `total` itself is unchanged. `SAVE_VERSION` is bumped. The migration adds `meta` with garage defaults, neutral bonuses and null ids.

## 3. Founder tree
### 3.1 Content (`FounderNodeDef { id, kind: 'trait'|'passive'|'slot', cost, prereqs: { all: string[]; any: string[] }, effects: MetaEffect[], founder?: { role; specialty } }`)
`MetaEffect = { kind: 'mod'; key: ModifierKey; value } | { kind: 'startCash'; value } | { kind: 'startRep'; track; value }`. Modifier ops follow the key's kind (`MODIFIER_KINDS`).

| id | kind | LP | prereqs | effect (benefit / drawback) |
|---|---|---|---|---|
| generalist | trait | 0 (owned) | none | none; founder engineer |
| hacker | trait | 20 | none | `rp.software` ×1.06 / `marketingEff` ×0.96; engineer (software) |
| tinkerer | trait | 20 | none | `rp.hardware` ×1.06 / `salesEff` ×0.96; engineer (hardware) |
| dealmaker | trait | 30 | none | `fundingValuation` ×1.06 / `boardPressure` ×1.06; sales |
| showman | trait | 30 | dealmaker | `marketingEff` ×1.06 / `techDebtGain` ×1.06; marketing |
| data-whisperer | trait | 40 | hacker | `rp.data` ×1.06 / `privacyRisk` ×1.10; researcher |
| operator | trait | 40 | any(tinkerer, dealmaker) | `opsCapacity` ×1.06 / `rp.all` ×0.97; ops |
| visionary | trait | 50 | any(hacker, tinkerer) | `moonshotCost` ×0.94 / `burnoutGain` ×1.06; researcher |
| seed-money | passive | 15 | none | start cash ×1.03 |
| old-network | passive | 20 | none | start investor rep +3 |
| brand-heritage | passive | 20 | old-network | start consumer rep +3 |
| talent-scout | passive | 25 | none | `candidateSkill` +3 |
| lean-ops | passive | 25 | seed-money | `rentCost` ×0.97 |
| clean-code | passive | 30 | talent-scout | `techDebtGain` ×0.97 |
| loyal-crew | passive | 30 | talent-scout | `quitChance` ×0.97 |
| keen-eye | passive | 35 | lean-ops | `observedDiscount` +0.03 |
| second-slot | slot | 40 | owns ≥ 2 passives | passive slots 1 → 2 |
| third-slot | slot | 80 | second-slot | passive slots 2 → 3 |

That is 17 purchasable nodes plus the free root, 550 LP to buy everything. (Profile v2 removed the inert `planner`, `era-palettes` and `portraits` nodes and the `qol`/`cosmetic` kinds; see §8.) For scale, a Hard win gives roughly 40–50 LP and a Normal timeout roughly 10 LP. A run uses **one trait** (it sets `founderRole`/`specialty`, overriding the `createGame` option) and up to `slots` passives, where `slots = M.baseSlots + owned slot nodes`. Traits always carry a drawback. A passive costs LP and a slot. Drawbacks are never capped.

### 3.2 Hard cap: how it is measured and enforced
For each beneficial deviation, impact is measured with `dir = MODIFIER_GOOD_DIRECTION[key]`:
- mul key: `max(0, dir × (v − 1))`, so 0.94 on a −1 key gives 0.06.
- add key: `max(0, dir × v) / M.addScale[key]`.
- start cash: `max(0, cashMult − 1)`.
- start rep: `max(0, Δ) / M.repScale`.

Harmful deviations count as 0 and never offset a bonus.

`resolveStartBonuses(loadout, data, balance)` works in this order:
1. Fold the effects per stat (same key → multiply or sum).
2. **Per-stat clamp**: if `impact_s > M.perStatCap`, pull the beneficial part back so that `impact_s = M.perStatCap`.
3. **Total clamp**: `total = Σ_s impact_s`. If `total > M.totalCap`, set `scale = M.totalCap / total` and shrink every beneficial deviation by `scale` (mul `v' = 1 + (v − 1) × scale`, add `v' = v × scale`). Otherwise `scale = 1`.
4. Store the result in `impact`.

The resolver is the only place where meta numbers enter a run. The result holds `max_s impact_s ≤ 0.15` and `Σ_s impact_s ≤ 0.15` (±1e-9).

**Validator** (`npm run validate:data`) checks:
- (a) Every `mod` key is in `M.allowedKeys`.
- (b) Every trait has at least one harmful effect.
- (c) Every legal loadout has a raw total impact ≤ `M.totalCap`: the worst trait plus the top `M.maxPassiveSlots` passives. The shipped numbers give 0.06 + 3 × 0.03 = 0.15, so the clamp is only a safety net.
- (d) The tree is acyclic, every prereq exists, costs are > 0 except the root, and every `founder.role` is valid.

Scenarios are not meta bonuses. They are separate starts, balanced by §6.

### 3.3 Profile actions (pure functions in `src/sim/meta/profile.ts`, not sim `Action`s)
| Function | Validation | Effect |
|---|---|---|
| `buyNode(p, nodeId, data)` | exists; not owned; prereqs met; `lp ≥ cost` | `lp −= cost`; owned += id; `spent[id] = cost` |
| `buyScenario(p, id, data)` | `unlock.lpCost ≠ null`; not unlocked; `lp ≥ lpCost` | `lp −= lpCost`; add to `scenarios` |
| `setLoadout(p, loadout, data)` | trait owned; passives owned and distinct; count ≤ slots | stores the loadout |
| `beginRun(p, difficulty)` | none | returns `{ profile, runId: p.nextRunId }`; pushes the id to `openRuns`; sets `ironman[runId] = 0` on Brutal |
| `applyRunToProfile(p, finished, data, balance)` | §4.3 | returns the new profile |

## 4. Achievements
### 4.1 Schema (`src/data/achievements.ts`)
```ts
interface AchievementDef { id: string; name: string; description: string; hidden: boolean;
  storyOk: boolean;                      // can be earned on Story (§5)
  lpReward: number;                      // one-time, 0–15
  unlocksScenario: string | null;
  scenarios: string[] | null;            // starts it can be earned from; null = any (enforced as eligibility, §4.3 step 2)
  condition: AchCondition }
type AchCondition =
  | { kind: 'state'; cond: EventCondition }                                    // reuses events' conditionHolds/statValue
  | { kind: 'runStat'; stat: RunStatKey; op: '>=' | '<='; value: number }      // see below
  | { kind: 'outcome'; victory: VictoryPath | 'any' | null; defeat: DefeatReason | null }
  | { kind: 'endStat'; stat: 'score' | 'founderWealth'; op: '>=' | '<='; value: number }
  | { kind: 'difficulty'; min: Difficulty } | { kind: 'scenario'; id: string }
  | { kind: 'profile'; stat: 'finished' | 'distinctPaths' | 'scenarioWins' | 'lifetimeLp'; value: number }  // ≥
  | { kind: 'all'; of: AchCondition[] } | { kind: 'any'; of: AchCondition[] };
type RunStatKey = keyof VictoryStats | 'purchasedCount' | 'doctrines' | 'techDebt' | 'startYear' | 'year'
  | 'minCashTracked' | 'maxTechDebtTracked' | 'peakStaffTracked' | 'tick' | 'weeksPlayed';   // weeksPlayed = tick − meta.startTick
```
**Scenario restriction.** `scenarios` limits an achievement to the listed starts. It is used where a later start makes the condition impossible or trivial: `bootstrapped` (later starts begin with rounds already raised) and `specialist` (later starts own 14–50 techs, counted in `purchasedCount`) are garage-only, and their descriptions say so. The validator checks that the list is non-empty, has no duplicates, names known scenarios and includes every `scenario` leaf of the condition.

**When each achievement is checked.** An achievement is a **tick achievement** if its condition tree contains only `state`/`runStat`/`difficulty`/`scenario` leaves. Otherwise it is an **end achievement** (`outcome`/`endStat`), or a **profile achievement** (`profile`).

### 4.2 Per-tick evaluation (pipeline step 11, `src/sim/systems/achievements.ts`)
1. Update `meta.track` in O(1): `minCash = min(minCash, cash)`, then max tech debt and peak staff.
2. If `tick < nextAchievementCheck`, stop. Otherwise set `next = tick + M.achievementCheckWeeks`.
3. Evaluate each **tick achievement** that has not been earned in this run and is not in `meta.preSatisfied`, with one shared `StatMemo`. Push `{ id, tick }` when it holds. The UI shows a toast.

**Pre-satisfied achievements (earned during the run only).** A later start can already satisfy a milestone (the Desktop Era on a 1986 start, a public company on the 2016 start). `createGame` therefore stores in `meta.preSatisfied` every tick achievement that holds on the created state **or** at either of the first two checks of an idle run (ticks `startTick` and `startTick + M.achievementCheckWeeks`, simulated on a copy with no actions; the created state, its RNG and `earned` are untouched). The idle window is needed because some stats only settle after the start has been simulated: the weekly net behind `runwayWeeks` (ramen-profitable) and the share EMAs behind `legacyShare` (platform-builder on the 2016 start). The tick step and the run-end credit skip these ids: no LP, no toast, no record, even if they hold again later. The garage satisfies nothing there (no hire, no product, era 1), so the default start and the balance harness get an empty set. This generic snapshot was chosen over gating individual milestones to the garage: it covers every scenario, including future ones, without per-achievement lists, and an achievement such as `crunch-survivor` stays earnable from the 2007 start.

This step never reads the profile, and it skips nothing based on the profile. Budget: ≤ 5 ms per full game (about 45 conditions × 875 checks). `earned` only grows. Gameplay never reads it.

### 4.3 Run end: `applyRunToProfile(p, s, data, balance)`
It returns `p` unchanged when any of these holds: `s.status === 'running'`, `s.meta.profileId !== p.id`, `s.meta.runId ∉ p.openRuns`, or `s.victory.score === null`. This rule credits each run exactly once and gives no credit to foreign or harness saves. Otherwise:
1. Re-evaluate every tick achievement on the final state, then every end achievement (`outcome` reads `s.outcome`, `score` reads `victory.score.total`). Union the result with `s.meta.earned`. Ids in `s.meta.preSatisfied` are skipped.
2. Keep only eligible ones: on Story, only `storyOk`; with `ironmanBroken`, Brutal-gated achievements are dropped; with a `scenarios` list, only on those starts.
3. `lpFromScore = s.victory.score.legacyPoints`. With `ironmanBroken`, recompute it with Hard's `scoreMult`.
4. Update `totals`, then evaluate `profile` achievements.
5. Find the new achievements (those not already in `p.achievements`). `lpFromAchievements = Σ lpReward` over them, and they unlock their scenarios.
6. Then:
   - `lp += lpFromScore + lpFromAchievements`; `lifetimeLp` += the same.
   - Record the achievements as `{ runId, tick, difficulty }`.
   - Remove `runId` from `openRuns` and from `ironman`.
   - Append to `history` (trimmed to `M.historySize`).

### 4.4 List (49; H = hidden, S = storyOk, T/E/P = tick/end/profile)
| id | condition | T/E/P | LP | unlocks |
|---|---|---|---|---|
| first-hire (S) | stat staff ≥ 2 | T | 1 | |
| first-ship (S) | stat liveProducts ≥ 1 | T | 1 | |
| ramen-profitable (S) | stat runwayWeeks ≥ 1e9 (profitable) | T | 2 | |
| full-house | stat staff ≥ 50 | T | 2 | |
| campus-life | stat staff ≥ 200 | T | 4 | |
| star-power | stat stars ≥ 5 | T | 3 | |
| happy-shop | all(staff ≥ 20, moraleAvg ≥ 85) | T | 3 | |
| household-name | stat repConsumer ≥ 80 | T | 3 | |
| enterprise-grade | stat repEnterprise ≥ 80 | T | 3 | |
| investor-darling | stat repInvestor ≥ 85 | T | 3 | |
| ring-the-bell | stat isPublic ≥ 1 | T | 3 | cloud-2016 |
| unicorn | runStat peakValuation ≥ 1e9 | T | 2 | |
| decacorn | runStat peakValuation ≥ 1e10 | T | 4 | |
| trillion-club | runStat peakValuation ≥ 1e12 | T | 8 | |
| ten-million (S) | stat usersLog ≥ 7 | T | 2 | |
| billion-users | stat usersLog ≥ 9 | T | 6 | |
| market-leader | stat topSegmentShare ≥ 0.5 | T | 2 | |
| three-crowns | stat segmentsAbove50 ≥ 3 | T | 5 | |
| platform-builder | stat legacyShare ≥ 0.25 | T | 4 | pocket-2007 |
| pc-revolution (S) | era ≥ 2 | T | 1 | beige-box-1986 |
| into-the-web (S) | era ≥ 3 | T | 2 | web-1995 |
| bubble-survivor (S) | all(year ≥ 2003, runStat startYear ≤ 1998) | T | 4 | crash-2001 |
| crunch-survivor | all(year ≥ 2010, startYear ≤ 2007) | T | 4 | |
| frontier (S) | era ≥ 6 | T | 4 | |
| tech-hoarder | runStat purchasedCount ≥ 70 | T | 3 | |
| first-moonshot | runStat moonshotsCompleted ≥ 1 | T | 5 | |
| doctrinaire | runStat doctrines ≥ 8 | T | 3 | |
| spotless | all(staff ≥ 30, runStat techDebt ≤ 5) | T | 4 | |
| data-baron | stat dataLog ≥ 9 | T | 3 | |
| win-market-cap | outcome victory marketCap | E | 10 | |
| win-dominance | outcome victory dominance | E | 10 | |
| win-moonshot | outcome victory moonshot | E | 10 | frontier-2026 |
| win-legacy | outcome victory legacy | E | 10 | |
| specialist | all(victory any, purchasedCount ≤ 50); garage only | E | 8 | |
| bootstrapped | all(victory any, stat rounds ≤ 0); garage only | E | 15 | |
| majority-owner | all(victory any, stat founderEquity ≥ 0.5) | E | 8 | |
| phoenix | all(victory any, runStat minCashTracked ≤ 0) | E | 6 | |
| speedrun | all(victory any, runStat tick ≤ 2100) | E | 10 | |
| photo-finish (H) | all(victory any, runStat tick ≥ 3444) | E | 5 | |
| hard-won | all(victory any, difficulty ≥ hard) | E | 10 | |
| brutal-victory | all(victory any, difficulty ≥ brutal) | E | 15 | |
| comeback-kid | all(victory any, scenario web-1995) | E | 8 | |
| golden-exit | all(defeat sold, endStat founderWealth ≥ 1e9) | E | 4 | |
| survivor (S) | outcome defeat timeout | E | 3 | |
| smoking-crater (H, S) | all(defeat bankruptcy, runStat weeksPlayed ≤ 52) | E | 1 | |
| you-are-fired (H, S) | defeat fired | E | 1 | |
| veteran (S) | profile finished ≥ 10 | P | 5 | |
| grand-slam | profile distinctPaths ≥ 4 | P | 15 | |
| world-tour | profile scenarioWins ≥ 7 | P | 15 | |

The validator checks the ids of nodes, stats and scenarios. Money thresholds are nominal $ (they are milestones, not balance).

## 5. Difficulty
- **LP multiplier = `DIFFICULTY[d].scoreMult`** (0.5 / 1 / 1.6 / 2.2). It already sits in `score.total`, which feeds `legacyPoints`. There is no new field.
- **Story**: LP at 0.5×. Only `storyOk` achievements count (milestones and era-reach, so Story players can still unlock the early scenarios). Outcome achievements need Normal or higher. Meta bonuses apply on every difficulty.
- **Brutal = ironman** (the design's "no save-scumming"). `meta.ironman = true`. The UI offers one autosave slot only, written every quarter and on quit, and no manual slots. Each autosave writes `profile.ironman[runId] = tick`. Loading a Brutal save whose `tick < ironman[runId]`, or whose `runId` is not open, sets `ironmanBroken = true`. The run stays playable, but LP is computed at Hard's multiplier and Brutal-gated achievements are dropped. No other Brutal-only sim rules are needed: smarter rivals and harsher markets already sit in `DIFFICULTY.brutal`.

## 6. Scenarios
### 6.1 Content (`ScenarioDef`, extends the existing type)
```ts
{ id; name; blurb; startTick; era; lpMult;
  cash: number;                                         // 1978 $; × eraScale(era) × diff.startingCashMult
  officeTier; reputation: Reputation; techDebt;
  staff: { role; skill; specialty: Discipline | null; count }[];
  ownedTechs: string[];                                 // non-doctrine, non-moonshot
  doctrines: string[];                                  // chosen doctrine nodes
  products: { categoryId; componentIds; quality; priceMult /*× era refPrice*/; businessModel; segmentId;
              stage: 'growth' | 'maturity' | 'decline'; awareness; installedBaseScaled; marketingScaled }[];
  finance: { founderEquity; rounds: string[]; public: boolean; boardPressure; loanScaled: number };
  rivals: { required: RivalArchetype[]; cashMult: number };
  macro: { episodeId: string; phase: MacroPhase; weeksLeft: number } | null;
  rules: { key: ModifierKey; op: 'add' | 'mul'; value: number; weeks: number }[];   // timed modifiers
  unlock: { achievementId: string | null; lpCost: number | null } }   // either path; garage has both null and is always unlocked
```

### 6.2 The seven starts
| id | start | era | cash (1978 $) | staff (+founder) | techs / products | finance | rivals / special | unlock | lpMult |
|---|---|---|---|---|---|---|---|---|---|
| garage-1978 | tick 0 (1978) | 1 | 25k | none | starting nodes / none | 100% equity | difficulty default | always | 1.0 |
| beige-box-1986 | tick 416 | 2 | 120k | 4 hw eng, 1 designer, 2 sales, 1 ops (skill 45) | ~14 hw/design era 1–2 nodes, Vertical Integration / 1 PC clone (growth, q45, priceMult 0.8) | angel+seed, 70%, pressure 10 | Titan + Incumbent required; `unitCost` ×1.10 for 52 w (chip shortage) | pc-revolution or 40 | 0.9 |
| web-1995 "Struggling Web Co." | tick 884 | 3 | 60k (runway ≈ 12 w) | 8 sw/nw eng, 2 designers, 2 sales, 1 support, 1 manager (skill 50) | ~22 sw/nw nodes, tech debt 45 / portal (ads, maturity, q40) + boxed app (decline) | seed+A, 52%, pressure 55, investor rep 20 | Blitzscaler + Open Collective required; `brandConsumer` −5 for 26 w; dot-com may still hit | into-the-web or 60 | 0.85 |
| crash-2001 "After the Crash" | tick 1196 | 3 | 400k | 10 mixed (skill 55) | ~25 nodes / one product in dev at 60%, no revenue | A, 60%, pressure 30 | macro `dotcom` bust, 70 w left (`episodesDone` += dotcom) | bubble-survivor or 80 | 0.85 |
| pocket-2007 | tick 1508 | 4 | 300k | 14 mixed (skill 55) | ~30 nodes incl. mobile basics / feature-phone app (growth) | seed+A, 55% | credit crunch still pending (window 2007–09) | platform-builder or 100 | 0.75 |
| cloud-2016 "Cloud Contender" | tick 1976 | 5 | 2M | 50 mixed (skill 60), office tier 2 | ~45 nodes / 2 SaaS products (maturity), tech debt 50 | **public**, 30% equity (firing possible from week 1), pressure 35 | Incumbent cash ×1.5 | ring-the-bell or 150 | 0.6 |
| frontier-2026 "Last Lab Standing" | tick 2496 | 6 | 3M | 30 researchers (data) + 10 eng (skill 65) | ~50 nodes, data-heavy / 1 model API (growth) | A–C, 40%, pressure 25 | `computeCost` ×1.3 for 104 w (GPU shortage) | win-moonshot or 200 | 0.5 |

Late starts get a lower `lpMult`. This offsets the shorter run and an easier speed bonus: a 2016 start that wins in 2030 must not out-earn a garage run that wins in 2030.

### 6.3 Building a mid-history start consistently (`createGame` with a scenario; all draws from the seeded RNG, in this order)
1. **World**:
   - `era = scenario.era`; `eraHistory` = eras 1..era at the ticks of `eraYears`, with the last one capped at `startTick`; `eraStartTick` = that last entry.
   - `discoveredSig = −1` here; the discovery counts and `eraProgress` are filled in after step 6 (see 6b).
   - `episodesDone` = episodes whose window ended before the start year, plus the scenario macro episode, if any. That episode is installed as phase, `episodeId` and `weeksLeft`.
   - Fire-once events with `forceYear` before the start year are added to `events.fired`.
2. **Research**:
   - `owned` = starting nodes plus `ownedTechs` plus `doctrines`, all at `startTick`.
   - `doctrines`/`locked` are filled from the doctrine groups.
   - `purchasedCount += |non-starting ownedTechs|`, because cost scaling stays honest.
   - The cache is folded with the meta mods (§2.2).
3. **Company**:
   - `unitSize`/`wageScale` for **the scenario era**. Today `createGame` uses `world.startEra`; this must change.
   - Cash comes from §6.1.
   - Staff are generated per entry at the era's market ask for their skill (no RNG for stats, names from the pools), with `hiredTick = startTick`.
   - Then founder role/specialty from the trait, start bonuses (cash ×, rep +), and timed `rules` pushed to `events.activeMods` as `eventId: 'scenario:<id>'`.
4. **Products**: each one goes through the same legality check as the design action (components unlocked and category-legal, segment targetable), then gets `launchedTick = startTick − M.scenarioProductAgeWeeks`.
5. **Finance**:
   - `initialFinance` is called, then rounds, equity, `public` (IPO record at `startTick`), pressure and the loan are applied.
   - Valuation is recomputed with `valuationOf`.
6. **Rivals**: `diff.rivalCount` rivals. `required` archetypes come first, the rest follow the normal draw, and all are founded as **entrants of the scenario era** (rivals.md §3.10 tech budget, `cash × cashMult`), so they stand level with the world. `research.observed` is written from their nodes.
6b. **World progress** (no draws): the world step's discovery recount and era progress (events-eras.md step 9 (a)–(b), no transition) on the finished start, so week 0 shows the era progress the first tick uses (M25 F13). The rivals above are founded at progress 0.
7. **Market**: `initialMarket(data, era, diff.marketDemandMult)`.
8. **Meta**: `meta` slice.

**Validator and createGame assertions.** Both apply the same checks (`createGame` throws):
- Every owned node's AND prereqs are owned, its OR prereqs are satisfied and `prereqs.era ≤ era`.
- There is at most one doctrine per group, and no moonshots are owned.
- `startTick = (year − 1978) × 52`, and the start year lies within `[eraWindow[era−2][0], eraWindow[era−1][0])` (for era 1 this means tick 0).
- Products are legal and `rounds` are in order.

## 7. Tuning knobs (`BALANCE.meta`)
```ts
meta: {
  perStatCap: 0.15, totalCap: 0.15,                     // §3.2
  baseSlots: 1, maxPassiveSlots: 3,
  allowedKeys: ['rp.hardware','rp.software','rp.data','rp.all','fundingValuation','boardPressure','marketingEff','salesEff',
                'techDebtGain','privacyRisk','opsCapacity','moonshotCost','burnoutGain','rentCost','quitChance',
                'candidateSkill','observedDiscount'],
  addScale: { candidateSkill: 100, observedDiscount: 1 }, repScale: 100,
  achievementCheckWeeks: 4, historySize: 50, openRunsMax: 20,
  ironmanBrokenAs: 'hard', scenarioProductAgeWeeks: 52,
}
```
Content numbers live with their content, like tech costs do: node costs and effect values, achievement `lpReward`, and scenario `lpMult` and start values. LP per score point stays `victory.score.scorePerLegacyPoint`.

## 8. Interactions and edge cases
- **Reads**: `victory.score`, `victory.stats`, `outcome`, `research`, `finance`, `world`, and `statValue`/`conditionHolds` (events).
- **Writes** (only from `createGame` and the achievements step): the `meta` slice, the player modifier fold (`meta.bonuses.mods`), the start cash/rep, `events.activeMods` (scenario rules) and the scenario start state.
- **Balance harness and bots always run with an empty profile.** `createGame({ seed, difficulty })` gets no loadout (bonuses neutral, `impact.total = 0`), the garage scenario and null ids. The harness asserts `impact.total === 0`, so M6 results and fingerprints are unaffected. A separate `--scenario <id>` flag (still neutral bonuses) is used for the scenario check: on Hard, no scenario may raise any strategy bot's win rate by more than 15 pp over the garage. This is reported, not an M6 gate.
- **Corrupt profile** (bad JSON, or the schema check fails): keep the raw string under `silicon-ascent:profile.corrupt-<n>`, start a fresh profile and warn. Never overwrite without a backup.
- **Malformed nested parts** (a hand-edited import that passes the core schema check): `repairProfileShapes` drops malformed entries of `achievements`, `history`, `openRuns` (also duplicates), `ironman` and `spent`, and resets a malformed `loadout`, `scenarios` list or `totals` field to its default. A warning names the repaired parts and the repaired profile is written back. A valid profile is returned unchanged, so the round-trip stays byte-identical.
- **Version mismatch**: an older profile is migrated (`PROFILE_MIGRATIONS`; v1 → v2 drops the `cosmetics` slice, and the LP spent on the removed `planner`, `era-palettes` and `portraits` nodes is refunded once by the removed-content rule). A newer one opens **read-only**: no writes, no credit and a warning.
- **Ids missing from the content** (removed nodes, scenarios or achievements): they stay in the profile and are ignored. `spent` LP for removed nodes is refunded once. A loadout naming a missing node falls back to `generalist`.
- **A save from another profile** (or a harness or exported save): it loads and plays with the bonuses stored in it (determinism). At the end the score is shown but there is no LP and no achievements (`profileId` mismatch). Loading a finished run again cannot double-credit, because its `runId` is no longer in `openRuns`.
- **Story achievements**: decided in §5 (only `storyOk`, at full `lpReward`).
- **Abandoned runs** get no credit. Their `runId` ages out of `openRuns`.

## 9. Tradeoffs and exploits
| Exploit | Counter-pressure |
|---|---|
| Stack every passive with the best trait | 1 trait; slots cost 120 LP; the resolver caps per stat and in total; the validator keeps the shipped max at exactly 15% |
| Re-claim LP by reloading a finished save | `openRuns` credits each `runId` once |
| Farm LP on Story | 0.5× and outcome achievements locked; a Hard win is worth about 3× a Story win |
| Speed-win late scenarios for the speed bonus | scenario `lpMult` 0.5–0.9 |
| Save-scum Brutal | ironman: a rollback sets `ironmanBroken` → Hard LP, no Brutal achievements |
| Import a stranger's high-LP profile | allowed and local-only (single-player), so no counter needed; the UI asks first when the file is another profile (different id) and keeps the current one under `silicon-ascent:profile.backup-<n>` |
| Scenario start easier than the garage | the harness scenario check (§8) plus timed harmful `rules` |

## 10. Test cases
1. **Cap**: for every trait × every passive combination (and a synthetic tree with +50% effects), `max_s impact_s ≤ 0.15 + 1e-9` and `Σ ≤ 0.15 + 1e-9`; drawbacks stay unscaled; the synthetic case gives `scale < 1`.
2. **Validator**: it rejects a trait without a drawback, a disallowed key (`researchSlots`), a loadout above `totalCap` and a cyclic prereq; the shipped tree passes.
3. **Modifier composition**: Hacker's `rp.software` 1.06 survives a research acquisition, `acquireNodes`, a tempMod added and expired, and save→load→`recomputeResearchCache`; rivals' modifiers are unchanged.
4. **Determinism**: the same seed, loadout, scenario and actions give an identical state after 500 ticks; save→load→save is byte-identical; changing the profile after `createGame` doesn't change the run.
5. **Neutral default**: `createGame({ seed, difficulty })` gives `impact.total = 0` and `research.modifiers`, `company.cash` and rep equal to the pre-M7 values; harness runs assert it.
6. **Scenario validity** (every scenario × difficulty): the closure and doctrine checks pass; era, `eraHistory`, unitSize and wageScale match the era; products are live and legal; rivals have era-appropriate nodes; 26 idle ticks raise no exception and the era doesn't change; mutating a scenario (removing a prereq) makes `createGame` throw.
7. **Achievements**: one fixture per condition kind; tick achievements are earned on the first check tick at or after the condition holds and only once; end achievements never appear in `meta.earned`; Story filters non-`storyOk`; hidden flags are kept; the step costs ≤ 5 ms per full game. Pre-satisfied: the garage has none on every difficulty; each scenario's first 5 ticks earn nothing that was pre-satisfied; the run-end credit never pays one. `scenarios`: `bootstrapped`/`specialist` are eligible only on the garage, and the validator rejects a bad list.
8. **LP accrual**:
   - `lpFromScore = floor(total × lpMult / 500)`.
   - `lpReward` is paid only for new achievements.
   - Applying the same finished state twice → the second call is a no-op.
   - A foreign `profileId`, a null `runId` or a running state → unchanged.
   - `ironmanBroken` → Hard multiplier.
   - Achievement unlocks add scenarios.
9. **Profile actions**: `buyNode` rejects when LP is short, prereqs are unmet or the node is owned, and otherwise deducts exactly; `setLoadout` rejects too many passives or unowned ones; `buyScenario` works only when `lpCost ≠ null`.
10. **Profile round-trip and migration**: export→import→export is byte-identical; corrupt JSON gives a fresh profile plus a backup key; a newer version → read-only; a removed node refunds `spent` once; the save migration from v1 adds a neutral `meta`.
