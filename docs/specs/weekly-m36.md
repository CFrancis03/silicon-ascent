# Spec: Weekly Challenge (M36)

Binding: `progression.md` (meta profile, scenarios §6, achievements §4, ironman §5, the 15% cap §3.2), `leaderboard.md` (replay opts, `RULES_HASH`, seeds, ranked rules), `events-eras.md` (`events.activeMods`). Content: new `src/data/weeklyMutators.ts`. Knobs: `BALANCE.weekly` (`W`). Code: `src/sim/meta/weekly.ts` (pure: no clock, no `Math.random`).

## 1. Purpose
Pillars: **long-term progression** and **hard strategy**. One shared, fixed puzzle a week gives a reason to come back and a known world to master. Player decisions:
- *Play the weekly or a normal run?* The weekly gives up the founder loadout (neutral bonuses) and save slots (always Ironman). In return it offers a set challenge, a personal best and a one-time LP bonus.
- *How do I beat these twists?* Every mutator either harms or trades (an upside paired with a downside). None is a pure buff.

## 2. Rotation: `weeklyChallenge(w, data, balance): WeeklyChallenge`
`w` is a safe integer ≥ 0, the number of whole weeks since `W.epochMs` (Mon 2026-12-14 00:00 UTC, so a challenge is live from launch). The function is pure; the UI supplies `w`:
`weekIndexAt(ms) = floor((ms − W.epochMs) / 604_800_000)` and `weekStartMs(w) = W.epochMs + w × 604_800_000`. Both take `ms` as an argument; only `src/ui` calls them with `Date.now()`.
```ts
interface WeeklyChallenge { weekIndex: number; scenarioId: string; mutatorIds: string[]; seed: number; difficulty: 'normal' | 'hard' }
```
Draw order (fixed; all draws use `createRng(keyedRngState(seedRngState(W.salt), key))`):
1. **Scenario (deck)**: `n = W.scenarioPool.length` (7), `b = floor(w / n)`. `deck(b) = shuffle(W.scenarioPool)` with key `silicon-ascent:weekly:deck:<b>`. If `b > 0` and `deck(b)[0] === deck(b−1)[n−1]`, swap `deck(b)[0]` and `deck(b)[1]`. `scenarioId = deck(b)[w mod n]`. Each block of n weeks has every scenario once, and the same scenario never runs two weeks in a row. Locked scenarios are playable in their week.
2. The rest use the key `silicon-ascent:weekly:<w>`, in this order:
   - `seed = rng.int(1, BALANCE.replay.rankedSeedMax)`
   - `difficulty = rng.weighted(W.difficulties, d => d.weight)`
   - `count = rng.chance(W.twoMutatorChance) ? 2 : 1`
3. **Mutators**:
   - `eligible` = mutators where `scenarioId ∉ excludeScenarios` and `severity ≤ W.severityBudget[difficulty]`.
   - `first = rng.pick(eligible)`.
   - If count is 2: `pool` = eligible minus `first`, minus `first`'s banned partners, minus anything with `first.severity + m.severity > budget`. If `pool` is empty, keep only `first`. Otherwise `second = rng.pick(pool)`.
   - `mutatorIds` are sorted in content order.
The validator guarantees `eligible ≠ ∅` for every pool scenario × difficulty, so a draw always ends. The result is O(1) per week with no recursion over past weeks.

## 3. Mutator pool (`src/data/weeklyMutators.ts`)
```ts
interface WeeklyMutatorDef {
  id: string; name: string /* ≤ 24 chars */; description: string /* ≤ 80 chars */; severity: 1 | 2 | 3;
  rules: { key: ModifierKey; op: 'add' | 'mul'; value: number; weeks: number | 'run' }[];  // 'run' = endTick − startTick
  start: { cashMult?; staffMult?; loanFrac?; techDebtAdd?; rep?: Partial<Reputation>; equityAdd?; rivalCashMult? };
  bans: { loans?: boolean; rounds?: boolean; ipoEraOffset?: number };   // new hook, §5.2
  excludeScenarios: string[];                                           // where it is inert or contradictory
}
```
Rule durations are the whole run unless a number of weeks is given. Everything here uses existing mechanisms except `bans` (§5.2).

| id | name | description | effects | sev | excluded |
|---|---|---|---|---|---|
| stagflation | Stagflation | Money is dear and wages keep climbing. | `interestRate` ×1.5, `salaryCost` ×1.1, `fundingValuation` ×0.9 | 2 | |
| founders-ego | Founder's ego | Brilliant, loud, and the board knows it. | `rp.all` ×1.08, `boardPressure` ×1.3, `quitChance` ×1.15 | 1 | |
| hostile-market | Hostile market | Rivals start richer and copy you faster. | rivalCashMult 1.3; `rivalCopySpeed` ×1.3, `poachChance` ×1.25 | 2 | |
| bootstrapped | Bootstrapped | No venture rounds. You start with more cash. | bans.rounds; cashMult 1.5 | 3 | cloud-2016 |
| cash-only | Cash only | No bank will lend to you. The board is calmer. | bans.loans; `boardPressure` ×0.9 | 1 | |
| patient-capital | Patient capital | No listing for two eras. The board is calmer. | bans.ipoEraOffset 2; `boardPressure` ×0.85 | 1 | cloud-2016, frontier-2026 |
| skeleton-crew | Skeleton crew | Half the team left. You kept their salaries. | staffMult 0.5; cashMult 1.2 | 2 | garage-1978 |
| leveraged | Leveraged | A big loan up front and more of your company. | loanFrac 0.6; equityAdd +0.10 | 2 | garage-1978 |
| legacy-codebase | Legacy codebase | Old shortcuts, and a team that's good at cleanup. | techDebtAdd 30; `debtPaydown` ×1.25 | 1 | |
| talent-drought | Talent drought | Fewer good hires, but they learn fast. | `candidateSkill` −8, `hiringCost` ×1.3, `skillGrowth` ×1.2 | 2 | |
| supply-shock | Supply shock | Parts and compute cost more for two years. | `unitCost` ×1.2 and `computeCost` ×1.25 for 104 w | 1 | |
| bad-press | Bad press | A scandal you didn't cause. Ads work harder. | rep consumer −10; `brandConsumer` −5 for 52 w; `marketingEff` ×1.1 | 1 | |
| moonshot-mania | Moonshot mania | Big bets cost less. Everything else costs more. | `moonshotCost` ×0.85, `researchCost` ×1.1 | 1 | |
| ad-winter | Ad winter | Ad money dries up. Direct sales hold up. | `adRevenue` ×0.7, `salesEff` ×1.1 | 1 | |
| crunch-culture | Crunch culture | Crunch pays more and burns faster. | `crunchOutput` ×1.2, `burnoutGain` ×1.3, `moraleTarget` −5 | 1 | |
| hacker-season | Hacker season | Breaches and outages are more likely. | `breachChance` ×1.5, `outageChance` ×1.3 | 2 | |
| privacy-crackdown | Privacy crackdown | Regulators watch every byte you keep. | `privacyRisk` ×1.5, `dataGain` ×0.85 | 1 | |
| hot-money | Hot money | Investors pay up and expect more. | `fundingValuation` ×1.2, `boardPressure` ×1.35 | 1 | cloud-2016 |
| remote-first | Remote first | Cheap rent, harder coordination. | `rentCost` ×0.6, `brooksOverhead` ×1.2, `moraleTarget` −3 | 1 | |

**Banned pairs** (`bannedPairs` in the data file): bootstrapped + hot-money (upside inert); bootstrapped + patient-capital (two finance locks); cash-only + leveraged (no loans, yet starts with one); cash-only + stagflation (interest part inert); skeleton-crew + talent-drought (no way to rebuild); founders-ego + hot-money (board pressure ×1.75); crunch-culture + remote-first (morale −8).

**Validator** (`npm run validate:data`) checks:
- Ids are unique; names and descriptions are within their lengths. Every rule key is in `MODIFIER_KINDS` and its `op` matches the key's kind.
- Mul values lie in `W.mulRange`; add keys must be in `W.addMax` with `|v| ≤ addMax[key]`; `weeks` is an integer in [1, endTick] or `'run'`; start tweaks and `ipoEraOffset` lie in `W.startRanges`.
- Every mutator has at least one harmful part (by `MODIFIER_GOOD_DIRECTION`, a harmful start tweak, or a ban).
- Banned pairs name known ids, with no self-pairs or duplicates; every `excludeScenarios` id and `W.scenarioPool` entry is a known scenario.
- Every pool scenario × difficulty has ≥ 2 eligible mutators, and `scenarioErrors` passes for every pool scenario × every legal (single or paired) mutator set after `applyMutators`.

## 4. State
```ts
// RunMetaState (GameState.meta); next SAVE_VERSION, migration sets weekly = null
weekly: { weekIndex: number; mutatorIds: string[]; bans: WeeklyBans } | null;
interface WeeklyBans { loans: boolean; rounds: boolean; ipoBeforeEra: number }  // absolute era; 0 = no ban
// NewGameOptions and ReplayOpts
weekly?: number;   // weekIndex
// MetaProfile v3 (PROFILE_MIGRATIONS[2]: weekly = {}, each history entry gets weekIndex null and lpFromWeekly 0)
weekly: Record<string /* weekIndex */, WeeklyRecord>;   // newest W.recordsMax kept
interface WeeklyRecord { scenarioId: string; mutatorIds: string[]; difficulty: Difficulty;  // copied at beginRun
  attempts: number; finished: number; best: { score: number; outcome: Outcome; runId: number } | null; bonusPaid: boolean }
// RunSummary gains: weekIndex: number | null; lpFromWeekly: number
```
`repairProfileShapes` drops malformed `weekly` entries. Records hold a copy of the challenge, so past weeks still display correctly after content changes.

## 5. Sim hooks (no new tick step)
### 5.1 `createGame` with `opts.weekly = w`
- `c = weeklyChallenge(w)`. Throw `Weekly: …` in any of these cases:
  - `scenarioId` is given and ≠ `c.scenarioId`;
  - `difficulty ≠ c.difficulty`;
  - the loadout is not the default (bonuses stay neutral);
  - `ranked === true` (not ranked for now).
- **The seed is not checked here** (the harness plays other seeds). Credit checks it instead (§6).
- `scenario' = applyMutators(scenario, mutators, balance)`, which is pure and resolves the `null` defaults first:
  - `cash = (cash ?? startCash) × Π cashMult`
  - `staff[i].count = floor(count × Π staffMult)`
  - `finance.loanScaled += round(Σ loanFrac × resolvedCash)`
  - `techDebt += Σ techDebtAdd`
  - `reputation` += the rep deltas, clamped to 0..scaleMax
  - `founderEquity = min(1, (eq ?? default) + Σ equityAdd)`
  - `rivals.cashMult ×= Π rivalCashMult`
- `scenarioErrors(scenario')` must pass. The rest of `createGame` runs unchanged on `scenario'`.
- Mutator rules go to `events.activeMods` with `eventId: 'weekly:<mutatorId>'`, so Active effects names each twist. `'run'` resolves to `endTick − startTick`.
- Set `meta.weekly` with `ipoBeforeEra = ipoEraOffset ? scenario.era + offset : 0`.
- `ironman = brutal || ranked || weekly`. `lpMult = scenario.lpMult`, unchanged.

### 5.2 New rule hook: `meta.weekly.bans`
This is the only new mechanism. When `meta.weekly` is null it has no effect, so normal runs are untouched.
- `termSheetBlocked` returns "Weekly twist: no venture rounds." when `bans.rounds`.
- `ipoBlockers` adds "Weekly twist: no listing before era N." when `era < ipoBeforeEra`.
- `takeLoan` (and its quote's `max = 0`) fails with "Weekly twist: no loans." when `bans.loans`.
- Event choices and buyout offers are not banned; the bans apply to player actions only.

## 6. Player actions and UI
- **Profile functions** (`profile.ts`):
  - `beginRun(p, difficulty, ranked, balance, weekly?: WeeklyChallenge)` creates the record if it is missing, then `attempts += 1`, then sets the ironman mark.
  - `applyRunToProfile` runs after §4.3 step 6 when `s.meta.weekly ≠ null`, the record exists and `s.seed === record seed` (recomputed from `weeklyChallenge`). It then does:
    - `finished += 1`.
    - Unless `ironmanBroken`: replace `best` on a higher score, or an equal score with a lower `outcome.tick`.
    - If `!bonusPaid && !ironmanBroken` and (`victory` or `weeksPlayed ≥ W.bonusMinWeeks`): `lp` and `lifetimeLp += W.bonusLp`, `bonusPaid = true` and `lpFromWeekly = W.bonusLp`.
- **"This week" card** (start screen):
  - Shows "Week N", the scenario name (tagged "Weekly only" if locked), each twist's name and one-line description, the difficulty and "Ironman".
  - Shows a countdown to `weekStartMs(w+1)` ("Next in 3d 4h", refreshed every minute and on tab focus), "Best: 18,234 · Legacy victory" or "Not played", and "+6 LP on first finish" or "Bonus claimed".
  - The **Play this week** button calls `beginRun`, then `createGame({ seed: c.seed, difficulty, scenarioId, weekly: w, runId, profileId })`.
  - Before the epoch (`w < 0`) the card shows "Weekly challenges start Mon 14 Dec 2026" and the countdown, with no button.
- **Past weeks**: a list of up to 26 records, newest first. Each row shows the Monday's date, scenario, twists, difficulty, best score and outcome, or "Not finished". It is view only: only the current week can be started.
- **In a run**: a "Weekly · W12" badge next to the Ironman badge. Twists appear in Active effects, and bans appear in the finance blocker lines.
- Text is short, with no green (outcomes use text and neutral or accent colours). The no-green guard covers the card.

## 7. Tuning knobs (`BALANCE.weekly`)
```ts
weekly: {
  epochMs: 1_799_020_800_000,            // Date.UTC(2027, 0, 4), a Monday
  salt: 36,                              // seedRngState input; change = a new rotation
  scenarioPool: ['garage-1978','beige-box-1986','web-1995','crash-2001','pocket-2007','cloud-2016','frontier-2026'],
  difficulties: [{ id: 'normal', weight: 0.65 }, { id: 'hard', weight: 0.35 }],
  twoMutatorChance: 0.5, severityBudget: { normal: 4, hard: 3 },
  bonusLp: 6, bonusMinWeeks: 520, recordsMax: 104,
  mulRange: [0.6, 1.6], addMax: { candidateSkill: 10, moraleTarget: 10, brandConsumer: 10, brandEnterprise: 10 },
  startRanges: { cashMult: [0.5, 2], staffMult: [0.25, 1], loanFrac: [0, 1], techDebtAdd: [0, 40], rep: [-20, 20],
                 equityAdd: [0, 0.2], rivalCashMult: [0.75, 1.5], ipoEraOffset: [1, 3] },
}
```
**15% rule:** LP buys founder nodes, and the resolver caps their power at 15% however much LP a player has, so the bonus only speeds up unlocks. 6 LP is about 13% of a Hard win (40–50 LP) and about 1% of the 550 LP tree. Weekly runs themselves always play with neutral bonuses.

## 8. Interactions, rules hash, versions
- **Reads**: `ScenarioDef`, `MODIFIER_KINDS`/`MODIFIER_GOOD_DIRECTION`, `scenarioErrors`, `rng.ts` (`seedRngState`, `keyedRngState`, `createRng`), `replay.rankedSeedMax`.
- **Writes**: `meta.weekly`, `events.activeMods`, the scenario start (via `scenario'`), finance blockers, profile `weekly`, `lp`.
- **Rules hash**: `weeklyMutators` joins `gameData` and `BALANCE.weekly` joins `BALANCE`, so `RULES_HASH` changes (a new season).
- **SIM_RULES_REV**: bump to the **next rev**. `createGame`, finance validation and the save shape are sim code. The golden replays of normal runs must keep **identical scores**: only their stored hash is regenerated, and the balance fingerprint for non-weekly runs is unchanged.
- **Versions**: next `SAVE_VERSION` (meta.weekly = null) and `PROFILE_VERSION` 3.
- **Leaderboard (door open)**: `ReplayOpts.weekly` is recorded. The server shape check still rejects it (`ineligible`, a non-default scenario). A future ranked weekly would allow `ranked + weekly`, key the stream by player id (§2.2), get its seed from the server (HMAC, like `dailySeed`) and add a `weekly:<w>` board.

## 9. Edge cases (decided)
- **Clock and time zones**: everything is in UTC, and the local time is shown for display only. A clock set back or forward only changes which week the card offers. Records are keyed by `weekIndex` and the bonus is paid once per index.
- **Week rolls over mid-run**: the run keeps its `meta.weekly.weekIndex` and credits that week's record whenever it finishes. The card switches to the new week.
- **Save and load**: `meta.weekly` is in the save, so a loaded weekly run is fully self-contained (rules, bans and the mutated start are stored, never re-derived). Ironman rules apply: one autosave slot and no export. Loading behind the mark gives `ironmanBroken`: no best and no bonus. LP is still credited (at the Hard rate only on Brutal, which is never weekly).
- **Ironman**: always on for weekly runs, on Normal and Hard alike.
- **Achievements: allowed.** Eligibility follows §4.3 (the `scenarios` lists apply; `preSatisfied` is computed on the mutated start automatically). A weekly win counts toward `scenarioWins`. A weekly run on a locked scenario doesn't unlock it, except through its achievement, as usual. Rationale: every mutator harms or trades, and the loadout is neutral, so nothing gets easier than a normal run.
- **Content changes** to the pool, the mutators or `salt` re-draw future weeks. Past records keep their stored challenge copy. Ship such changes with a new season.
- **Read-only profile**: no record and no credit. **Abandoned run**: counted in `attempts` only.

## 10. Tradeoffs and exploits
| Exploit | Counter-pressure |
|---|---|
| Farm the bonus by going bankrupt in week 1 | the bonus needs a victory or ≥ `bonusMinWeeks` (10 years) played |
| Move the clock to farm many weeks' bonuses | each bonus needs a full finish; 6 LP per run is below a normal win's LP; local single-player only |
| Restart until lucky | the world is identical every attempt (fixed seed); learning the week is the intended puzzle |
| Bring founder bonuses | `createGame` throws on a non-default loadout |
| Save-scum | always Ironman; `ironmanBroken` voids best and bonus |
| A contradictory or trivial pair | banned pairs, `excludeScenarios`, severity budget, harness gate |

## 11. Harness and acceptance
- `npm run balance -- --weekly <w> [--runs 50]`. The harness takes the challenge's scenario, mutators and difficulty (`--difficulty` together with it is an error). Game seeds are derived per run as usual. Report: `reports/weekly-<w>.md`.
- The `--scenario` flag from progression.md §8 is not in `args.ts` yet; add both.
- **Week-seed check**: each strategy bot × 10 bot seeds on `c.seed`. At least one win in total is needed, so the actual week isn't a dud.
- `npm run balance -- --weekly-sweep 0..25 --runs 50` writes `reports/weekly-sweep.md` (one row per week: challenge, win % per bot, pass or fail). It exits non-zero on any failure.
- **Gate (each w in 0..25)**: the best strategy bot wins ≥ 15% of 50 runs, no bot exceeds 85%, and the week-seed check passes.
- **Unchanged**: the normal Hard, Normal and Brutal gates and the fingerprint.

## 12. Test cases
1. **Purity and determinism**: `weeklyChallenge(w)` deep-equals itself across calls and processes for w in 0..200. A grep test finds no `Date`/`Math.random` in `src/sim/meta/weekly.ts`. `weekIndexAt(epochMs − 1) = −1`, `weekIndexAt(epochMs) = 0`, and Sun 23:59:59.999 UTC → w, Mon 00:00 → w+1.
2. **Rotation rules**: for w in 0..1,000 there are no two consecutive equal scenarios, and every block of 7 has each pool scenario once. There is no banned pair, no excluded scenario, the severity sum is within budget, and there are 1–2 distinct mutators. The difficulty share over 1,000 weeks is within ±5 pp of the weights.
3. **applyMutators**: on the garage, `cashMult 1.5` gives cash = `startCash × 1.5 × eraScale × diff`. `staffMult 0.5` on web-1995 gives 6 staff + founder (per-entry floor: 2+2+1+1+0+0). `leveraged` on web-1995 gives one loan of `0.6 × 60k × eraScale`. Equity is capped at 1. The input `ScenarioDef` is not mutated.
4. **Validator**: it rejects an unknown key, an `op`/kind mismatch, `×2.0`, `candidateSkill −15`, a mutator with no harmful part, a self-pair, an unknown excluded scenario, and a pool scenario with < 2 eligible mutators. The shipped data passes.
5. **createGame**: `weekly: w` with a wrong scenario, difficulty, a passive or `ranked` throws `Weekly: …`. A valid weekly run has `ironman = true`, neutral bonuses, `activeMods` with `weekly:<id>` entries and the bans resolved. The same opts and actions give an identical state after 500 ticks, and save→load→save is byte-identical.
6. **Bans**: under `bootstrapped`, `requestTermSheet` fails with the twist text. Under `cash-only`, `takeLoan` fails and `loanQuote.max = 0`. Under `patient-capital` on beige-box, `ipo` is blocked before era 4. Every failed action leaves the state and RNG unchanged. With `meta.weekly = null` all three behave exactly as before.
7. **Normal runs unchanged**: the golden replay scores for every bot are identical; only `rulesHash` differs. The save migration of a v4 save adds `meta.weekly = null`.
8. **Profile**: v2 → v3 adds `weekly: {}` and history defaults; `beginRun` with a challenge counts attempts; the credit sets `best` and pays `bonusLp` once (a second qualifying run for the week pays nothing); a bankruptcy at week 30 pays no bonus; `ironmanBroken` gives no best and no bonus; a mismatched seed gives no weekly credit; a run finished after the rollover credits its own week; malformed `weekly` entries are repaired and records trimmed to `recordsMax`.
9. **UI** (component and e2e, injected clock): the card shows scenario, twists, difficulty and countdown; before the epoch it shows the start date and no button; Play starts a run with the challenge's options; the past-weeks list renders a stored record; the no-green guard passes.
10. **Harness**: `parseBalanceArgs(['--weekly','3'])` sets the challenge, and `--weekly` with `--difficulty` throws. A `--runs 2` smoke run of week 0 completes and writes its report. The sweep marks a week failing when a stubbed bot wins > 85%.

## Lead decisions (2026-12-19)
- Epoch moved to Mon 2026-12-14 00:00 UTC, so a challenge is live at launch.
- Late-start scenarios that fail the 15% gate in the 26-week sweep are first tuned through their weekly mutator budget. Failing that, they are dropped from the weekly deck; the deck must keep at least 5 scenarios.
- The `--scenario` harness flag is part of this milestone.
