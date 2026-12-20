# Spec: Events, Eras & Macro (M5)

Binding: `docs/specs/architecture.md`. Owns pipeline step 8 (**events**) and step 9 (**world**: era transitions + macro cycle). Provides the contracts promised to `market.md` (`world.eraProgress`, `world.macroDemand`) and consumed by `finance.md` (`world.macro.valuation/rateAdd/credit`) and `rivals.md` (`world.eraStartTick`, `events.queue`). Numbers: `BALANCE.events` (`B`), `BALANCE.world` (`W`). Event content: `src/data/events.ts` (pure data, validated). `eraScale(E)` as in finance.md.

## 1. Purpose
Pillars: **A living market** (eras and cycles shift demand under the player; a leader can pull the world forward) and **Decisions with tradeoffs** (every event choice costs something; the default choice is never free). Player decisions: *how do I absorb shocks (cash, people, reputation, or future risk?)* and *do I push the tech frontier, knowing an earlier era obsoletes my own products too?*

## 2. Content schema & state
```ts
type CashBase = 'flat' | 'weeklyRevenue' | 'weeklyBurn' | 'cash' | 'param';   // flat = 1978 $ × eraScale(E)
type StatKey =                                       // pure selector statValue(state, key); money ÷ eraScale, counts are plain
  | 'runwayWeeks' | 'cashScaled' | 'revenueScaled' | 'valuationScaled' | 'debtToRevenue'
  | 'staff' | 'moraleAvg' | 'burnoutAvg' | 'stars' | 'subjectLoyalty' | 'subjectSkill'
  | 'debtRatio' | 'repConsumer' | 'repEnterprise' | 'repInvestor'
  | 'dataLog' | 'dataLiability' | 'usersLog'          // log10(1 + x)
  | 'liveProducts' | 'liveHardware' | 'liveService' | 'hostedOnRivals'
  | 'topSegmentShare' | 'segmentsAbove50' | 'legacyShare'
  | 'boardPressure' | 'founderEquity' | 'isPublic' | 'sentiment' | 'rounds'
  | 'computeRented' | 'macroValuation' | 'activeRivals'
  | 'roundsBanned'; // M35b: 1 under a weekly "no venture rounds" twist; gates equity-for-cash choices
type EventCondition =
  | { kind: 'era'; min: number; max: number } | { kind: 'year'; min: number; max: number }   // calendar year of tick
  | { kind: 'stat'; stat: StatKey; op: '>=' | '<='; value: number }
  | { kind: 'node'; nodeId: string; owned: boolean }                 // player owns tech/doctrine
  | { kind: 'liveCategory'; categoryId: string }
  | { kind: 'macro'; phase: MacroPhase; episodeId: string | null; startedWithinWeeks: number | null }
  | { kind: 'eraStarted'; era: number; withinWeeks: number }
  | { kind: 'eventFired'; eventId: string; fired: boolean; withinWeeks: number | null }
  | { kind: 'rival'; archetype: RivalArchetype | null }               // an active rival (of that archetype) exists
  | { kind: 'cashAtLeast'; base: CashBase; value: number }
  | { kind: 'any'; of: EventCondition[] };                            // OR, depth 1
type EventEffect =
  | { kind: 'cash'; base: CashBase; value: number }
  | { kind: 'reputation'; track: 'consumer' | 'enterprise' | 'investor'; delta: number }
  | { kind: 'morale'; delta: number }                                  // company.winsLosses, clamped ±20
  | { kind: 'staff'; who: 'subject' | 'all'; field: 'morale' | 'burnout' | 'loyalty'; delta: number }
  | { kind: 'salary'; who: 'subject' | 'all'; base: 'current' | 'param'; mult: number }   // ignores salaryChangeCooldown
  | { kind: 'loseStaff'; who: 'subject' | 'best' | 'random'; role: Role | null; count: number; toRival: boolean }
  | { kind: 'layoff'; frac: number }                                   // economy `fire` rules on the lowest-skill frac
  | { kind: 'techDebt'; capacityFrac: number }                         // × economy debtCapacity
  | { kind: 'rp'; discipline: Discipline | 'all'; weeks: number }      // ± weeks of rpRate into banks (floor 0)
  | { kind: 'researchProgress'; frac: number }                         // first active project, ± frac × cost
  | { kind: 'product'; who: 'subject' | 'best' | 'all'; quality: number; usersFrac: number; awarenessFrac: number; freshness: number }
  | { kind: 'data'; amountFrac: number; liability: number }
  | { kind: 'boardPressure'; delta: number }                           // > 0 goes through finance addPressure
  | { kind: 'equity'; delta: number }                                  // founderEquity, absolute
  | { kind: 'modifier'; key: ModifierKey; op: 'add' | 'mul'; value: number; weeks: number }
  | { kind: 'sentiment'; mult: number }                                // public only (else no-op)
  | { kind: 'guidance'; revenueMult: number; marginDelta: number }     // public only: expRev = trendRevenue × mult, expNi = expRev × (trendMargin + delta)
  | { kind: 'investorTarget'; revenueMult: number; weeks: number }     // new target = annualRevenue × mult
  | { kind: 'rival'; who: 'subject' | 'strongest' | 'all'; cashFrac: number; grudge: number; giveTech: number }
  | { kind: 'rivalAbsorbed' }                                          // subject rival absorbed by the strongest (rivals.md absorb)
  | { kind: 'acquireRival'; priceMult: number }                        // finance acquireRival rules at params.amount × mult
  | { kind: 'sellCompany'; priceMult: number }                         // endRun 'sold' at params.amount × mult
  | { kind: 'schedule'; eventId: string; delayWeeks: number }          // follow-up, same params
  | { kind: 'chance'; p: number; bonus: { stat: StatKey; per: number } | null; then: EventEffect[]; else: EventEffect[] };  // depth 1
interface EventChoice { label: string; tooltip: string; requires: EventCondition[]; effects: EventEffect[] }
interface EventDef {
  id: string; title: string; text: string;                     // placeholders {rival} {employee} {product} {amount}
  category: 'era' | 'macro' | 'ops' | 'people' | 'market' | 'finance' | 'legal';
  tone: 'good' | 'bad' | 'mixed'; major: boolean; priority: 0 | 1 | 2;   // major → UI auto-pauses
  trigger: { mode: 'random' | 'anchored' | 'reactive'; conditions: EventCondition[];
             chance: number;                                   // per week; 0 for reactive
             scale: { stat: StatKey; k: number; max: number } | null;
             chanceMods: ModifierKey[];                        // e.g. ['outageChance']
             forceYear: number | null;                         // anchored: fire at the first eligible tick of this year
             cooldownWeeks: number; once: boolean };
  subject: { employee: 'best' | 'random' | 'bestResearcher' | null;
             product: 'best' | 'newest' | 'service' | 'hardware' | 'hostedOnRival' | null;
             rival: 'strongest' | 'random' | 'host' | null };  // unbindable required subject → event ineligible
  reactiveParams: ('rival' | 'employee' | 'product' | 'amount')[];
  choices: EventChoice[];                                      // 2–3; choices[0] = default and auto-resolve
}
// --- runtime state ---
interface EventParams { rivalId: string | null; employeeId: string | null; productId: string | null; amount: number | null }
interface EventInstance { eventId: string; params: EventParams; queuedTick: number; expiresTick: number | null }
interface PendingEvent extends EventInstance { firedTick: number; autoResolveTick: number; major: boolean }
interface ActiveModifier { eventId: string; key: ModifierKey; op: 'add' | 'mul'; value: number; untilTick: number }
interface EventsState {
  pending: PendingEvent | null; queue: EventInstance[];        // queue ≤ B.maxQueue, priority desc then FIFO
  scheduled: { eventId: string; tick: number; params: EventParams }[];
  cooldowns: Record<string, number>; fired: string[]; lastFired: Record<string, number>; lastRandomTick: number;
  activeMods: ActiveModifier[]; tempMods: ModifierTable;      // cache, rebuilt only when activeMods changes
  history: { tick: number; eventId: string; choiceIndex: number; auto: boolean; params: EventParams | null }[];   // last B.historySize; params copied at resolve/drop (null = pre-params save)
}
interface MacroLevels { demand: number; valuation: number; rateAdd: number; credit: number }
interface WorldState {
  era: Era; eraStartTick: number; eraProgress: number;         // market contract (0..1, monotone within an era)
  techFrac: number; timeFrac: number;                          // tooltip parts
  discoveredByEra: number[]; discoveredSig: number;            // distinct non-starting, non-moonshot nodes owned by anyone
  eraHistory: { era: number; tick: number }[];
  macroDemand: number;                                         // market contract
  macro: { phase: MacroPhase; episodeId: string | null; weeksLeft: number; phaseStartTick: number; noise: number;
           demand: number; valuation: number; rateAdd: number; credit: number; lastEndTick: number; episodesDone: string[] };
}
```
**Modifier composition (cross-system contract):** `mod(state, key)` = `research.modifiers[key]` combined with `events.tempMods[key]` (`mul`: product, `add`: sum). Every system already reads modifiers through `mod`, so timed event modifiers need no per-system code.

## 3. Per-tick logic
**Step 8 — events** (`p_i` = per-week fire chance):
1. Drop `activeMods` with `untilTick ≤ tick` (rebuild `tempMods` if any dropped).
2. If `pending` and `tick ≥ autoResolveTick` → apply `choices[0]` (`auto: true`).
3. Move due `scheduled` into `queue`; drop queue items past `expiresTick` or whose bound subject vanished (rival inactive, employee gone, product retired).
4. If no pending and queue non-empty → pop the head into `pending` (`autoResolveTick = tick + B.autoResolveWeeks`).
5. If no pending: first eligible **anchored** event in data order (conditions hold, not `once`-fired, off cooldown, subject bindable) fires if `chance(p_i)` or `year ≥ forceYear`.
6. If no pending and `tick − lastRandomTick ≥ B.minRandomGap`: eligible **random** set; `pAny = min(B.maxWeeklyChance, Σ p_i)`; `chance(pAny)` → `rng.weighted(set, p_i)` → bind subject → pending; `lastRandomTick = tick`.
   `p_i = chance × (scale ? clamp(1 + k × statValue(stat), 0, max) : 1) × Π mod(chanceMods) × (tone = 'bad' ? ctx.diff.badEventChanceMult : 1)`.
Firing sets `cooldowns[id] = tick + cooldownWeeks`, `fired` (once), `lastFired`, logs the title. ≤ 2 rng draws per tick when nothing fires. Reactive events never self-fire; any system may push any event id with params into `queue` (rivals, finance).
**Resolving** (action or auto): apply the choice's effects in order through system helpers (finance `addPressure`, research bank/progress, economy `fire`, rivals `absorb`, finance `acquireRival`/`endRun`). Harmful numeric magnitudes (sign table §10) × `ctx.diff.eventSeverityMult`; beneficial ones unscaled. A `modifier` effect whose `(eventId, key)` is already active refreshes `untilTick` instead of stacking. `chance` draws `rng.chance(clamp(p + per × statValue(stat), 0, 1))`. Then `pending = null`, history appended.

**Step 9 — world.** (a) **Discovery**: `sig = |research.owned| + |research.observed|`; if changed, recount `discoveredByEra` over owned ∪ observed (O(nodes), ≈ a few hundred times per game). (b) **Era progress** (E < 6), with `tickOfYear(y)` = tick of the week containing 1 Jan `y` (new pure helper in `calendar.ts`), `[yMin, yMax] = W.eraWindow[E−1]`:
```
techFrac  = (discoveredByEra[E] + W.aheadWeight × discoveredByEra[E+1]) / (W.eraTechTarget × nodesInEra[E])
timeFrac  = clamp((tick − eraStartTick) / max(1, tickOfYear(yMax) − eraStartTick), 0, 1)
eraProgress = max(eraProgress, min(1, max(techFrac, timeFrac)))
transition ⇔ (techFrac ≥ 1 ∧ tick ≥ tickOfYear(yMin)) ∨ tick ≥ tickOfYear(yMax)
```
`createGame` runs (a) and (b) once on the finished start (after the rivals' head-start nodes are observed; no transition), so week 0 already holds the era progress the first tick uses: segment mixes and the designer's pool previews do not jump on the first tick (M25 F13). Era-(E+1) nodes count double, and research lets a leader buy them one era early at the 1.5× ahead premium (research.md §4), so the leader pulls the world forward; the window clamps it to sane dates. Era 6: `eraProgress = (tick − eraStartTick) / (endTick − eraStartTick)`. **Transition**: `era++`, `eraStartTick = tick + 1`, `eraProgress = 0`, `eraHistory` push, every `market.segments[s].weeksInEra = 0`, log. Consequences flow through existing contracts: segment sizes and weights jump to the new `SegmentEra` (market drift restarts), obsolescence keys off `eraF`, economy's `unitSize`/wages step up, research era gates open, rivals spawn entrants at `tick === eraStartTick`, and the `era{N}_dawn` event fires via its `eraStarted` condition.
(c) **Macro**: `noise = clamp(noise × persistence + normal(0, sd), ±maxAbs)` (M0 code). Phase machine:
- `normal`: the first `W.episodes` entry not done with `world.era ≥ ep.era` and current year in `ep.window` starts on `chance(ep.startChance)` or at `year = ep.window[1]` → `bubble` (`weeksLeft = ep.bubbleWeeks`) or straight to `recession` if `ep.bubble === null`. Otherwise if `tick − lastEndTick ≥ W.recession.cooldownWeeks`: `chance(W.recession.chance × ctx.diff.recessionChanceMult)` → `recession` (episode null, `weeksLeft = round(clamp(normal(meanWeeks, sdWeeks), minWeeks, maxWeeks))`).
- `bubble`: `weeksLeft−−`; at 0 → `recession` with `ep.bustWeeks`. `recession`: at 0 → `normal`, `lastEndTick = tick`, episode marked done. Each phase change sets `phaseStartTick = tick`.
- Levels: target `L` = `{1, 1, 0, 1}` (normal), `ep.bubble`, `ep.bust` or `W.recession.levels`; each of `demand/valuation/rateAdd/credit` moves `(L − x) × (phase = recession ? W.crashLerp : W.macroLerp)`.
- `macroDemand = macro.demand × (1 + noise) × ctx.diff.marketDemandMult` (Hard/Brutal "harsher markets" enter here).

## 4. Player actions
| Action | Inputs | Validation | Effects |
|---|---|---|---|
| `resolveEvent` | `choiceIndex` | pending exists; index in range; every `requires` holds | Applies the choice (§3). Ignoring it is also a choice: after `autoResolveWeeks` the default `choices[0]` is applied, and it always carries a cost (validator). |
Era and macro have no direct actions; the player moves them through research (ahead-of-era nodes) and reacts through finance/economy actions.

## 5. Tuning knobs
```ts
BALANCE.events = { autoResolveWeeks: 4, minRandomGap: 6, maxWeeklyChance: 0.1, maxQueue: 6, historySize: 100, queueLifeWeeks: 8,
  bounds: { flatCash: 2e6, revenueWeeks: 26, burnWeeks: 26, cashFrac: 0.5, rep: 25, morale: 10, staffDelta: 50, debtFrac: 1,
            rpWeeks: 26, progressFrac: 0.5, productFrac: 0.5, quality: 20, liability: 40, pressure: 40, equity: 0.1,
            modWeeks: [4, 156], chanceMax: 0.05 } }            // validator ranges for content numbers
BALANCE.world = { startEra: 1, eraYears: [1978, 1985, 1995, 2005, 2015, 2025],
  eraWindow: [[1983, 1988], [1992, 1998], [2002, 2008], [2012, 2018], [2022, 2028]],   // [earliest, latest] start of eras 2..6
  eraTechTarget: 0.37, aheadWeight: 2,   // M15: 0.6 → 0.37 keeps the M14 absolute discovery count on the 300-node tree
  macroNoise: { persistence: 0.95, sd: 0.01, maxAbs: 0.15 }, macroLerp: 0.04, crashLerp: 0.15,
  recession: { chance: 0.0025, cooldownWeeks: 260, meanWeeks: 52, sdWeeks: 13, minWeeks: 26, maxWeeks: 104,
               levels: { demand: 0.88, valuation: 0.7, rateAdd: 0.02, credit: 0.6 } },
  episodes: {   // anchored macro episodes (ids referenced by event data)
    dotcom:       { era: 3, window: [1997, 1999], startChance: 0.01,  bubbleWeeks: 130, bubble: { demand: 1.1,  valuation: 1.9, rateAdd: -0.01, credit: 1.3 },
                    bustWeeks: 104, bust: { demand: 0.82, valuation: 0.45, rateAdd: 0.01, credit: 0.6 } },
    creditCrunch: { era: 4, window: [2007, 2009], startChance: 0.01,  bubbleWeeks: 0,   bubble: null,
                    bustWeeks: 78,  bust: { demand: 0.8,  valuation: 0.55, rateAdd: 0.04, credit: 0.35 } },
    crypto:       { era: 5, window: [2017, 2021], startChance: 0.008, bubbleWeeks: 78,  bubble: { demand: 1.05, valuation: 1.5, rateAdd: -0.005, credit: 1.2 },
                    bustWeeks: 52,  bust: { demand: 0.95, valuation: 0.7, rateAdd: 0.02, credit: 0.8 } },
    aiBoom:       { era: 6, window: [2026, 2032], startChance: 0.006, bubbleWeeks: 156, bubble: { demand: 1.08, valuation: 1.4, rateAdd: 0, credit: 1.2 },
                    bustWeeks: 78,  bust: { demand: 0.9,  valuation: 0.6, rateAdd: 0.02, credit: 0.7 } } } }
```
**Difficulty**: `eventSeverityMult` 0.7 / 1 / 1.2 / 1.4 (exists); `badEventChanceMult`* 0.7 / 1 / 1.15 / 1.3; `recessionChanceMult`* 0.5 / 1 / 1.25 / 1.5; `marketDemandMult` 1.2 / 1 / 0.9 / 0.8 (exists, folded into `macroDemand`). **Calibration target** (balance harness): with an inert player on Normal, each transition lands within ±1.5 years of `eraYears` (tune `eraTechTarget` with `rivals.refRp`); a strong tech leader can pull a transition 1–3 years early.

## 6. Interactions
**Reads**: `research.owned/observed/modifiers`, tech tree (`nodesInEra`, starting/moonshot flags), everything behind `statValue` (company, products, market shares/legacy, finance, rivals), calendar. **Writes**: `events.*`, effect targets (company cash/reputation/winsLosses/staff/techDebt/data, research banks/progress, products, finance via helpers, rivals via helpers), `world.*`, `market.segments[*].weeksInEra` (at transition), `log`. **Consumed by**: market (`eraProgress`, `macroDemand`, `era`), finance (`macro.valuation/rateAdd/credit`), rivals (`eraStartTick`, `macro.valuation`), economy (`era`), victory (`era` for path gates). The UI auto-pauses when a new `pending.major` appears; the sim only sets the flag.

## 7. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Ignore every event (auto-resolve) | `choices[0]` always has a cost (validator rule 3); it is the passive cost, usually reputation, morale or future risk. |
| Leave an event pending to block bad random events | The random gap runs from the last fire, not from resolution; queued reactive events stack up; auto-resolve after 4 weeks. |
| Reload to re-roll an event | All rolls come from `state.rng`; same save + same actions = same outcome. Brutal disables manual saves (UI). |
| Pull the world forward to obsolete rivals | Your own components age too (`obsFactor` uses world `eraF`); ahead nodes cost 1.5×; each new era spawns entrants and raises wages. |
| Hold the world back | Rivals research on their own and `timeFrac` forces the transition by the window's latest year. |
| Raise or IPO at bubble valuations | Allowed (timing is skill), but targets and expectations are set at bubble levels, then the bust drops `macro.valuation` to 0.45–0.6 and tightens credit. |
| Stack a timed buff by re-triggering the event | Same `(eventId, key)` refreshes the duration and never stacks; cooldowns and once-only flags. |

## 8. Test cases
1. **Validator**: fixtures with (a) a choice with no harmful effect, (b) dangling `eventId`/`nodeId`/`episodeId`, (c) nested `chance`, (d) `who:'subject'` without a subject, (e) `sellCompany` in `choices[0]` each produce a specific error; the real data passes with ≥ 60 events and the quotas in §10.
2. **Chance formula**: `outage_major` with `debtRatio` 1.0, Move Fast (`outageChance` ×1.5), Hard → `0.002 × 5 × 1.5 × 1.15 = 0.01725`; `debtRatio` 3 → scale capped at 8.
3. **Determinism & spacing**: same seed and actions → identical `events.history` over 3,500 ticks; no two random events fire less than `minRandomGap` ticks apart; events step + world step for a full game < 30 ms.
4. **Auto-resolve & queue**: pending ignored → `choices[0]` applied exactly once at `firedTick + 4`; while pending no random event fires; a queued reactive event becomes pending the next tick; expired queue items are dropped.
5. **Once & cooldown**: `once` events never fire twice; a cooldown-26 event can't refire within 26 ticks even when forced.
6. **Timed modifier**: `marketingEff ×1.2, 26 weeks` → `mod()` = base × 1.2 for exactly 26 ticks; resolving the same event again refreshes rather than giving × 1.44; survives save/load.
7. **Severity**: `cash −10 weeklyBurn` on Hard → −12 × burn; `reputation +4` stays +4.
8. **Era window**: tech target met in 1981 → transition waits until `tickOfYear(1983)`; target never met → transition exactly at `tickOfYear(1988)`; `eraProgress` monotone in [0, 1]; at transition `weeksInEra = 0` and `era2_dawn` fires within 4 weeks.
9. **Pull forward**: same seed, player buys three era-(E+1) nodes early → transition strictly earlier than the baseline run, never before the window's earliest year.
10. **Macro**: dot-com starts within [1997, 1999] (forced in 1999 if not earlier), bubble 130 wk → bust 104 wk → normal; `dotcom_mania`/`dotcom_crash` each fire once at their phase starts; per-week change of `macro.valuation` ≤ `crashLerp × |gap|`; random recessions respect the 260-week cooldown.

## 9. Event catalog (content brief, 67 events; `0/1/2` = choices, 0 is the default)
| id | mode · trigger | choices (each has a cost) |
|---|---|---|
| `era2_dawn` … `era6_dawn` (5) | anchored · `eraStarted N, 4 wk`, major | 0 Stay the course: `obsolescence ×1.15` 52 wk · 1 Retool: cash −6 wk burn, techDebt +0.15, `devSpeed ×1.1` 52 wk · 2 Rebrand: cash −20k flat, consumer +4, `marketingEff ×1.1` 26 wk |
| `dotcom_mania` | anchored · macro bubble `dotcom` started ≤ 4 wk, major | 0 Stay disciplined: investor −3 · 1 Bubble round: cash +26 wk burn, equity −0.05, investorTarget ×2.5 in 104 wk · 2 Spend on growth: cash −8 wk burn, `marketingEff ×1.2` 52 wk |
| `dotcom_crash` | anchored · macro recession `dotcom` ≤ 4 wk, major | 0 Hold course: board +15, morale −3 · 1 Cut deep: layoff 0.2, investor +3 · 2 Bridge round: cash +13 wk burn, equity −0.06, investor −5 |
| `credit_crunch` | anchored · macro recession `creditCrunch` ≤ 4 wk, major | 0 Ride it out: board +10, morale −2 · 1 Cut costs: layoff 0.1 · 2 Buy distressed teams: cash −26 wk burn, rp all +8 wk |
| `privacy_regulation` | anchored · era ≥ 4, 2016–2018, forceYear 2018, `dataLog ≥ 3`, major | 0 Minimal compliance: liability +25, `privacyRisk ×1.3` 104 wk · 1 Full compliance: cash −13 wk burn, data −30%, enterprise +4 · 2 Lobby: cash −50k flat, consumer −5, chance 0.5 → `dataGain ×1.1` 104 wk else liability +20 |
| `crypto_mania` / `crypto_winter` | anchored · macro `crypto` bubble / recession ≤ 4 wk | mania: 0 Ignore: investor −2 · 1 Launch a token: cash +4 wk revenue, consumer −6, liability +10 · 2 Blockchain pivot: techDebt +0.2, `marketingEff ×1.2` 52 wk. winter: 0 Hold: board +5, sentiment ×0.9 · 1 Cut: layoff 0.1 · 2 Pivot to AI: cash −8 wk burn, rp data +6 wk |
| `antitrust_investigation` | random (also queued by finance M&A) · era ≥ 3, `any[segmentsAbove50 ≥ 2, legacyShare ≥ 0.4]`, 0.004 × (1 + 2·topSegmentShare, max 3), cooldown 156, major | 0 Consent decree: `platformFee −0.1` + `platformAttract ×0.85` 156 wk · 1 Fight: cash −8 wk revenue, chance 0.5 (+0.003/enterprise rep) → ok else best product users −25%, consumer −5 · 2 Divest: best product users −15%, cash −4 wk revenue |
| `outage_major` | random · `liveService ≥ 1`, 0.002 × (1 + 4·debtRatio, max 8) × `outageChance`, cooldown 26 | 0 Patch and pray: service product users −5%, consumer −4, `outageChance ×1.3` 13 wk · 1 All hands: rp all −3 wk, burnout all +10 · 2 Credits: cash −2 wk revenue, enterprise −1 |
| `security_breach` | random · `usersLog ≥ 4`, 0.0015 × (1 + 0.3·dataLog, max 3) × `breachChance`, major | 0 Quiet fix: liability +5, chance 0.4 → consumer −10, liability +20 · 1 Disclose: consumer −4, cash −2 wk revenue · 2 Security firm: cash −40k flat, rp networking −2 wk, `breachChance ×0.7` 52 wk |
| `star_poached` | reactive (rivals) · params rival, employee, amount | 0 Let go: loseStaff subject → rival · 1 Counter: salary := amount, morale −2, chance 0.5 (+0.005/loyalty) else leaves · 2 Equity retention: equity −0.005, loyalty +40, chance 0.9 else leaves |
| `viral_hit` | random good · `liveProducts ≥ 1`, 0.003 × (1 + 0.02·repConsumer, max 3), subject best | 0 Ride it: awareness +30%, freshness +0.3, burnout all +5, `outageChance ×1.5` 8 wk · 1 Scale up: cash −2 wk revenue, users +20%, awareness +30% · 2 Cash in: cash +2 wk revenue, consumer −3 |
| `patent_troll` | random · `liveProducts ≥ 1`, `revenueScaled ≥ 1e5`, 0.002, cooldown 52 | 0 Pay: cash −4 wk revenue · 1 Fight: cash −20k flat, chance 0.6 (+0.002/enterprise) → enterprise +2 else cash −8 wk revenue · 2 Design around: product quality −3, rp software −2 wk |
| `supplier_shortage` | random · `liveHardware ≥ 1`, 0.003, cooldown 52 | 0 Absorb: `unitCost ×1.3` 26 wk · 1 Pay for allocation: cash −4 wk revenue · 2 Redesign: hardware product quality −4, rp hardware −4 wk |
| `patent_suit` | reactive (rivals) · rival, product, amount | 0 Settle: cash −amount · 1 Fight: cash −30k flat, chance 0.45 (+0.003/enterprise) → rival grudge +10 else cash −2×amount, product awareness −30% · 2 Cross-license: rival giveTech 1 |
| `rival_acquisition_offer` | reactive (rivals) · rival, amount, major | 0 Decline: rival grudge +20, board +5 · 1 Accept: sellCompany ×1 · 2 Negotiate: chance 0.5 → sellCompany ×1.15 else grudge +25, investor −2 |
| `distressed_rival_sale` | reactive (rivals) · rival, amount | 0 Pass: rivalAbsorbed · 1 Buy (requires cashAtLeast param ×1): acquireRival ×1 |
| `earnings_call` | reactive (finance) · amount = surprise %, major, priority 2 | 0 Conservative: guidance ×0.95, sentiment ×0.97 · 1 Hype: guidance ×1.1 (+0.02 margin), sentiment ×1.06 · 2 Long-term vision: guidance ×1.0 (−0.05 margin), sentiment ×0.95, board +5 |
| `board_ultimatum` | reactive (finance), major, priority 2 | 0 Promise turnaround: investorTarget ×1.3 in 52 wk, board −15 · 1 Cut costs: layoff 0.15, board −25 · 2 Independent chair: equity −0.02, cash −50k flat, board −30 |

**Remaining ids** (same schema, author fills numbers within bounds): *era/macro anchored* — `y2k_bug` (1998–99), `open_source_wave` (1998–2001), `smartphone_shock` (2007–09), `remote_work_shift` (2020–21), `chip_export_controls` (era 6), `ai_safety_act` (era 6), `recession_hits` (random recession start, repeatable); *ops* — `outage_minor`, `ransomware`, `data_leak`, `fab_fire`, `legacy_code_crisis` (debtRatio ≥ 1), `cloud_bill_shock` (computeRented), `compute_provider_down`, `critical_bug`, `bug_bounty_report`; *people* — `burnout_wave` (burnoutAvg ≥ 60), `union_drive` (moraleAvg ≤ 40, staff ≥ 50), `founder_burnout`, `star_wants_startup`, `culture_scandal`, `visa_crunch`, `hiring_fair`, `mentor_offer`, `offsite_request`, `whistleblower`, `key_manager_quits`, `skills_gap`; *market* — `bad_review`, `celebrity_endorsement`, `trade_show` (eras 1–3), `enterprise_rfp`, `government_contract`, `standards_war` (eras 2–4), `platform_policy_change` (hostedOnRivals ≥ 1), `app_store_feature`, `influencer_backlash`, `distribution_deal`, `user_revolt`; *finance/legal* — `tax_audit`, `angel_cold_call` (era ≤ 2, rounds = 0), `activist_investor` (public, sentiment ≤ 0.8), `short_seller_report` (public), `class_action`, `analyst_downgrade` (public).

## 10. Validator rules (`npm run validate:data`, events part)
1. ≥ 60 events, unique ids; ≥ 15 `anchored` (era/macro), ≥ 6 `reactive`, ≥ 30 `random`; required ids present: `dotcom_crash`, `credit_crunch`, `privacy_regulation`, `antitrust_investigation`, `crypto_mania`, `outage_major`, `security_breach`, `star_poached`, `viral_hit`, `patent_troll`, `supplier_shortage`, `earnings_call`, `board_ultimatum`, `patent_suit`, `rival_acquisition_offer`, `distressed_rival_sale`, `era2_dawn`…`era6_dawn`.
2. 2–3 choices; `choices[0].requires` empty and contains no `sellCompany`/`acquireRival`.
3. **Every choice has ≥ 1 harmful effect** (incl. inside a `chance` branch). Harmful when: cash < 0; reputation/morale/staff morale or loyalty < 0; burnout > 0; salary (base `param`, or mult > 1); `loseStaff`, `layoff`, `investorTarget`, `rivalAbsorbed`, `acquireRival`, `sellCompany` always; techDebt > 0; rp/researchProgress < 0; any product field < 0; liability > 0 or amountFrac < 0; boardPressure > 0; equity < 0; modifier harmful by research.md rule 5's per-key sign; sentiment < 1; guidance revenueMult > 1 or marginDelta > 0; rival cashFrac/grudge/giveTech > 0; `schedule` of a `bad` event.
4. All ids resolve (nodes, categories, events, `W.episodes`, rival archetypes); modifier `op` matches the key kind; `mul` ∈ [0.5, 2].
5. `chance` and `any` nest at most one level; probabilities in [0, 1]; numbers inside `B.bounds`.
6. Mode rules: reactive → `chance = 0`, no conditions, `reactiveParams` non-empty; random/anchored → `0 < chance ≤ bounds.chanceMax`; anchored → has an `era`/`year`/`macro`/`eraStarted` condition and `forceYear` (if set) inside its year range; `once` → `cooldownWeeks = 0`.
7. `who: 'subject'` effects and `{placeholders}` only when the subject is declared in `subject` or `reactiveParams`; `cashAtLeast base 'param'` only with `amount` param.
