# Spec: Research & Tech Tree (M2)

Binding: `docs/specs/architecture.md`; shares types with `economy.md` (`Discipline`, `rpRate`) and `market.md` (`BusinessModel`, component/category/segment ids). Numbers live in `BALANCE.research.*`.

## 1. Purpose
Pillars: **Meaningful scarcity** (cost rises with every tech owned, RP is discipline-locked) and **Decisions with tradeoffs** (doctrines lock out alternatives; moonshots can fail). Player decision: *which slice of the tree do I master, in what order, and which identity (doctrines) do I commit to?* A run can realistically buy about 65–130 nodes (more in long runs); with ~300 nodes that is roughly a quarter to two fifths of the tree, so every run leaves most branches unexplored.

## 2. Data schema (`src/data/techTree.ts`, content only)
```ts
type NodeType = 'tech' | 'process' | 'doctrine' | 'moonshot';
type BusinessModel = 'oneTime' | 'licensing' | 'subscription' | 'freemium' | 'ads' | 'platformFees';
type FeatureFlag = 'rentCompute' | 'ownCompute' | 'platformHosting' | 'acquisitions';
type VictoryMoonshot = 'agi' | 'quantum' | 'fusion';

type Effect =
  | { kind: 'unlockComponent'; componentId: string }
  | { kind: 'unlockCategory'; categoryId: string }
  | { kind: 'unlockBusinessModel'; model: BusinessModel }
  | { kind: 'unlockSegment'; segmentId: string }          // segment targetable (e.g. government needs certification)
  | { kind: 'unlockFeature'; feature: FeatureFlag }
  | { kind: 'modifier'; key: ModifierKey; op: 'add' | 'mul'; value: number };

interface MoonshotSpec {
  successBase: number;                          // 0..1
  related: { nodeId: string; bonus: number }[]; // owned related nodes add bonus
  maxChance: number;
  computePerWeek: number;                       // CU × company.unitSize while active (era ≥ 5)
  failure: { keepFrac: number; cooldownWeeks: number; investorRepHit: number; consumerRepHit: number };
  victory: VictoryMoonshot | null;              // null = non-victory moonshot (accelerator)
}

interface TechNode {
  id: string; name: string; discipline: Discipline; era: 1|2|3|4|5|6; type: NodeType;
  baseCost: number;                                   // RP before multipliers
  prereqs: { all: string[]; any: string[]; era: number };  // era = min world.era to start
  doctrineGroup: string | null;                       // required iff type === 'doctrine'
  effects: Effect[];
  moonshot: MoonshotSpec | null;                      // required iff type === 'moonshot'
  starting: boolean;                                  // owned at game start, excluded from techsOwned
  flavor: string;
}
interface DoctrineGroup { id: string; name: string; era: number; options: string[] /* 2–3 node ids */ }
```
**Modifier semantics.** Each `ModifierKey` has a fixed kind. `mul` keys: `M(key) = Π value` (0.85 = −15%), neutral 1. `add` keys: `M(key) = Σ value`, neutral 0. Validator rejects an op that doesn't match the key kind. `research.modifiers` caches all keys; recomputed only when a node is acquired (and on load).

| ModifierKey | kind | read by | ModifierKey | kind | read by |
|---|---|---|---|---|---|
| `rp.hardware` `rp.software` `rp.networking` `rp.data` `rp.design` `rp.all` | mul | staff | `devSpeed` | mul | development |
| `salaryCost` `hiringCost` `rentCost` | mul | staff | `techDebtGain` `debtPaydown` | mul | development |
| `moraleTarget` | add | staff | `brooksOverhead` | mul | development |
| `burnoutGain` `crunchOutput` `quitChance` `skillGrowth` | mul | staff | `qualityBonus` | add | development |
| `managerSpan` `candidateSkill` | add | staff | `updateCost` | mul | development |
| `computeCost` | mul | staff (burn) | `computeNeed` | mul | market, research |
| `researchCost` `moonshotCost` `breakthroughChance` | mul | research | `marketingEff` `salesEff` | mul | market |
| `observedDiscount` `moonshotChance` `researchSlots` | add | research | `unitCost` `priceSensitivity` `obsolescence` `churn` | mul | market |
| `outageChance` `breachChance` `privacyRisk` | mul | events | `networkEffect` `platformAttract` `adRevenue` `dataGain` | mul | market |
| `fundingValuation` `interestRate` `boardPressure` | mul | finance | `brandConsumer` `brandEnterprise` `platformFee` | add | market |
| `rivalCopySpeed` `poachChance` | mul | rivals | `opsCapacity` `supportCapacity` | mul | market (fulfillment, §5.6b) |

## 3. State
```ts
interface ResearchState {
  owned: Record<string, number>;            // nodeId → tick acquired (incl. starting)
  purchasedCount: number;                   // techsOwned in the cost formula (excludes starting)
  banks: Record<Discipline, number>;        // unspent RP
  queue: string[];                          // player order
  active: string[];                         // derived this tick: first `slots` startable queue entries
  progress: Record<string, number>;         // RP spent per node; kept when dequeued
  doctrines: Record<string, string>;        // groupId → chosen nodeId
  locked: Record<string, string>;           // nodeId → groupId that locked it
  moonshots: Record<string, { attempts: number; cooldownUntil: number; completed: boolean }>;
  observed: Record<string, number>;         // nodeId → tick a rival first owned it (written by rivals)
  modifiers: Record<ModifierKey, number>;   // cache
  unlocked: { components: string[]; categories: string[]; businessModels: BusinessModel[];
              segments: string[]; features: FeatureFlag[] };
  computeDemand: number;                    // CU requested this tick (added to company.compute.demand)
  lastBreakthrough: { nodeId: string; tick: number } | null;
  victoryMoonshot: VictoryMoonshot | null;  // set on success; read by victory step
}
```

## 4. Cost & per-tick logic (pipeline step 3)
**Cost** (recomputed every tick, so delaying a project costs more as you own more):
`cost(n) = n.baseCost × eraMult[n.era] × (1 + k × purchasedCount) × obs(n) × ahead(n) × M('researchCost') × (moonshot ? M('moonshotCost') : 1) × (victory moonshot ? BALANCE.victory.moonshot.costMult : 1) × ctx.diff.researchCostMult`
- `obs(n) = 1 − (B.observedDiscount + M('observedDiscount'))` if `observed[n.id]` exists, else 1 (0.25 → −25%).
- `ahead(n) = n.era > world.era ? B.aheadMult : 1` (leaders can research one era ahead when `prereqs.era ≤ world.era`, at a premium; this is how a leader pulls the world forward).
- **Discipline pays 100%.** Each node has one discipline and draws only from that bank. No split costs; cross-discipline coupling is done with prereqs (validator rule 9). Rationale: one readable formula; misallocated RP is the cost of poor planning (refocusing researchers has a 4-week ramp, economy §4).

**Startable(n)**: not owned, not locked, `world.era ≥ prereqs.era`, all `all` owned, ≥1 `any` owned (if non-empty), not in moonshot cooldown, `n.era ≤ world.era + 1`.

**Tick:**
1. `banks[d] += company.rpRate[d]`; `banks[d] = min(banks[d], B.bankCapWeeks × max(rpRate[d], B.bankCapFloor))` (overflow is lost: unspent research is waste).
2. `slots = min(B.maxSlots, B.baseSlots + floor(researcherCount / B.researchersPerSlot) + M('researchSlots'))`; `active` = first `slots` startable ids in `queue` order.
3. For each active `n` (queue order = priority): `spend = min(banks[d], cost(n) − progress[n], cost(n)/B.minWeeks)`; if moonshot and era ≥ 5: `spend × (1 − company compute shortfall frac)`. `banks[d] −= spend; progress[n] += spend`.
4. **Breakthrough** (one rng draw per active project): `p = min(B.btMax, B.btBase × (1 + B.btStarWeight × min(B.btStarCap, stars_d)) × (1 + B.btDesignWeight × designShare) × M('breakthroughChance'))`, `stars_d` = researchers assigned to `d` with skill ≥ `B.btStarSkill`, `designShare = rpRate.design / Σ rpRate`. On hit: `progress[n] += B.btProgress × cost(n)` (moonshots: × `B.btMoonshotFrac`), log "Eureka".
5. **Completion** when `progress[n] ≥ cost(n)`:
   - *Non-moonshot*: acquire → `owned[n]=tick`, `purchasedCount++`, remove from queue, delete progress, apply effects (append unlocks, recompute `modifiers`).
   - *Doctrine*: also `doctrines[group]=n`, every sibling → `locked`, removed from queue, their progress discarded.
   - *Moonshot*: roll `chance = min(m.maxChance, m.successBase + Σ_{owned related} bonus + M('moonshotChance') + (victory ? BALANCE.victory.moonshot.chanceAdd : 0))`. Success: acquire; if `victory` and no rival owns this node (rivals.md `moonshotAttemptChance`; a rival that got there first takes the victory away, the node's effects still apply), set `victoryMoonshot`. Failure: `progress[n] = cost × keepFrac`, `cooldownUntil = tick + cooldownWeeks`, `attempts++`, reputation hits, stays in queue.
6. `computeDemand = Σ_{active moonshots} m.computePerWeek × company.unitSize × M('computeNeed')`.

Perf: ≤ 6 active projects, startable checks only over the queue (≤ `B.maxQueue`), effects applied only on acquisition → O(queue) per tick.

## 5. Player actions
| Action | Inputs | Validation | Effects |
|---|---|---|---|
| `queueResearch` | `nodeId`, `index: number \| null` | node exists; not owned/locked; queue < `maxQueue`; no other node of the same doctrine group already queued | Insert (or move if already queued) at index (null = end). Not-yet-startable nodes may be queued; they wait. |
| `dequeueResearch` | `nodeId` | queued | Removed; `progress` kept but cost keeps rising with `purchasedCount`. |
| (focus) | via economy `assign` research discipline | — | Researcher output moves to that bank after a 4-week ramp. |

## 6. Tuning knobs (`BALANCE.research`)
```ts
k: 0.04, eraMult: [1, 4, 16, 80, 320, 1500], observedDiscount: 0.25, aheadMult: 1.5,
baseSlots: 1, researchersPerSlot: 5, maxSlots: 6, maxQueue: 20, minWeeks: 4,
bankCapWeeks: 26, bankCapFloor: 5,
btBase: 0.004, btStarSkill: 80, btStarWeight: 0.25, btStarCap: 8, btDesignWeight: 1.5,
btMax: 0.03, btProgress: 0.25, btMoonshotFrac: 0.4,
// content conventions the validator enforces (not sim constants):
nodeBaseCost: { tech: [15, 60], process: [20, 70], doctrine: [10, 30], moonshot: [200, 400] },
moonshotDefaults: { successBase: 0.25, relatedBonus: 0.06, maxChance: 0.85, keepFrac: 0.4,
                    cooldownWeeks: 26, investorRepHit: 10, consumerRepHit: 3 },
```
**Budget check** (strong company, RP per week incl. passive ≈ `[2, 7, 40, 225, 1000, 4800]` by era; ~60% of end-of-era rate on average; era 6 played ~500 weeks): lifetime RP ≈ 0.46k / 2.2k / 12k / 70k / 320k / 1.7M. With avg node base ≈ 30 and ~11 purchases per era (techsOwned ≈ 11·era), per-era spend ≈ `30 × eraMult × (1+0.04·n̄) × 11` = 0.4k / 2.2k / 11k / 67k / 315k / 1.69M — matches. So ~66 nodes ≈ **40% of 165**. Owning all 165 costs Σ(1+0.04n) = 706 base-units vs 152 for 66 nodes (4.6×), and ~17 doctrine nodes are locked anyway; a "research everything" bot spreads RP thin and wastes bank overflow. One moonshot ≈ `250 × 1500 × 3.4 ≈ 1.3M` RP ≈ 75% of a data-heavy era-6 budget → realistic only after ~tick 2,600, and a failed roll costs ~6 months.

## 7. Validator rules (`npm run validate:data`)
1. ≥ 290 nodes; ids unique; every `discipline × era` cell has 6–16 nodes (`CELL_UNDERFILLED`, `CELL_OVERFILLED`: the tree layout budget).
2. All `prereqs.all/any`, `doctrineGroup`, `related`, and effect target ids resolve.
3. No cycles over `all ∪ any`; prereq era ≤ node era; `prereqs.era ≤ node.era`.
4. Every node reachable from `starting` nodes treating `any` as OR and assuming one consistent doctrine choice per group; no node's `all` contains two options of the same group.
5. `doctrineGroup` set iff `type==='doctrine'`; each group has 2–3 options, all listed and pointing back; ≥ 20 groups; every option has ≥1 beneficial and ≥1 harmful modifier (sign judged per key: e.g. `mul > 1` on a cost key is harmful).
6. `moonshot` set iff `type==='moonshot'`; ≥ 4 moonshots; `victory` values `agi`, `quantum`, `fusion` each appear exactly once; each moonshot has ≥ 4 `related` nodes in ≥ 2 disciplines; `successBase + Σ bonus` ≥ `maxChance − 0.1` (full investment nearly maxes it).
7. Every `process` node has ≥1 modifier; every `tech` node has ≥1 unlock; every component and category in `gameData` is unlocked by exactly one node (or is `starting`). A business model or feature with more than one unlocker (`ALT_ROUTE`) must have unlockers in ≥ 2 disciplines and no unlocker in another's prerequisite closure.
8. Modifier op matches key kind; `mul` values in [0.5, 2.0]; `add` within per-key bounds.
9. ≥ 30% of era ≥ 2 nodes have a prereq in another discipline.
10. Base costs within `nodeBaseCost` ranges; each era has ≥ 2 `starting`-reachable entry nodes per discipline.
11. **Tech tree v2 (M15, tech-tree-v2.md §4.2/§5; `tools/validate/v2.ts`)**: `ID_FREEZE` (every M14 node, component, category and group id still exists; lists in `frozenIds.ts`); new content (nodes not in `frozenIds.ts`) obeys `NEW_PROCESS_NO_HARM`, `NEW_BENEFIT_CAP`, `NEW_FORBIDDEN_KEY` (`rp.*`, `researchCost`, `researchSlots`, `breakthroughChance`, `moonshotChance`, `moonshotCost`, `observedDiscount`, `fundingValuation`, `platformFee`, `managerSpan` are never benefits), `NEW_TECH_MODIFIER`, `NEW_DOCTRINE_HARM` (each option's largest harm ≥ 0.6 × its largest benefit, in 5%/step units), `NEW_COST_RANGE` and `NEW_PROCESS_MIX` (≥ 40% of new processes cross-discipline, ≥ 25% any-of); `STACK_CAP` (best-case stack per key vs `stackBaseline.ts`, see the headroom note in v2.ts); `COMPONENT_DOMINATED` (no component ≥ another in the same era, slot and overlapping category on every dimension at ≤ difficulty and ≤ unit cost); `CROSS_TECH` (every era has a tech whose `all` spans 2 disciplines); `ANY_ROUTES` (≥ 15% of era ≥ 2 nodes have an `any`); `ICON` (`icon` ∈ `TECH_ICONS`); `DUPLICATE_NAME`.

## 8. Doctrine groups (≥ 20; content-author implements these 20)
| # | Group (era) | Options | Playstyle (+ / −) | Leans |
|---|---|---|---|---|
| 1 | Licensing (1) | Open Source / Proprietary Moat | OS: `observedDiscount +0.15`, `rp.software ×1.15`, `rivalCopySpeed ×1.4` · PM: `rivalCopySpeed ×0.6`, `platformFee +0.05`, `hiringCost ×1.2` | Platform / HW |
| 2 | Velocity (1) | Move Fast / Five Nines | MF: `devSpeed ×1.25`, `techDebtGain ×1.5`, `outageChance ×1.5` · FN: `techDebtGain ×0.7`, `brandEnterprise +0.3`, `devSpeed ×0.85` | Platform / SaaS |
| 3 | Integration (2) | Vertical Integration / Platform Ecosystem | VI: `unitCost ×0.8`, `qualityBonus +5`, `platformAttract ×0.6` · PE: `platformAttract ×1.5`, `networkEffect ×1.3`, `unitCost ×1.1` | HW / Platform |
| 4 | Talent (1) | Hire Stars / Grow Talent / Mercenaries | HS: `candidateSkill +10`, `salaryCost ×1.25` · GT: `skillGrowth ×2`, `quitChance ×0.7`, `candidateSkill −5` · M: `hiringCost ×0.5`, `quitChance ×1.6`, `moraleTarget −5` | AI / HW / SaaS |
| 5 | Culture (2) | Hustle / Sustainable Pace | H: `crunchOutput ×1.15`, `burnoutGain ×1.3` · SP: `burnoutGain ×0.6`, `moraleTarget +6`, `crunchOutput ×0.85` | Platform / SaaS |
| 6 | Go-to-market (2) | Product-Led Growth / Enterprise Sales Machine | PLG: `marketingEff ×1.3`, `salesEff ×0.7` · ESM: `salesEff ×1.4`, `brandEnterprise +0.3`, `marketingEff ×0.8` | Platform / SaaS |
| 7 | Pricing (2) | Premium / Mass Market / Freemium-First | P: `priceSensitivity ×0.8`, `brandConsumer +0.3`, `unitCost ×1.1` · MM: `unitCost ×0.85`, `brandConsumer −0.2` · FF: `churn ×0.8`, `adRevenue ×1.1`, `brandEnterprise −0.2` | HW / HW / Platform |
| 8 | Data (3) | Data Maximalism / Privacy First | DM: `dataGain ×1.5`, `adRevenue ×1.2`, `privacyRisk ×2` · PF: `privacyRisk ×0.4`, `brandEnterprise +0.3`, `dataGain ×0.6` | Platform+AI / SaaS |
| 9 | Infrastructure (4) | Own the Metal / Asset-Light | OM: `computeCost ×0.6`, `fundingValuation ×0.9` (asset-heavy) · AL: `fundingValuation ×1.1`, `computeCost ×1.2` | AI+HW / SaaS |
| 10 | R&D (2) | Bell Labs / Applied Engineering | BL: `breakthroughChance ×1.6`, `moonshotChance +0.05`, `devSpeed ×0.85` · AE: `devSpeed ×1.15`, `researchCost ×1.1` | AI / SaaS+HW |
| 11 | Capital (2) | Bootstrapped / Blitzscale | B: `boardPressure ×0.6`, `interestRate ×0.9`, `fundingValuation ×0.8` · BS: `fundingValuation ×1.3`, `marketingEff ×1.15`, `boardPressure ×1.4` | SaaS / Platform |
| 12 | Silicon (3) | Custom Silicon / Commodity Parts | CS: `rp.hardware ×1.2`, `qualityBonus +4`, `researchCost ×1.05` · CP: `unitCost ×0.85`, `obsolescence ×1.2` | HW / Platform |
| 13 | Platform governance (4) | Walled Garden / Open Platform | WG: `platformFee +0.1`, `platformAttract ×0.75` · OP: `platformAttract ×1.4`, `platformFee −0.1`, `breachChance ×1.3` | HW / Platform |
| 14 | AI posture (5) | Safety-First / Race to Scale | SF: `moonshotChance +0.08`, `privacyRisk ×0.7`, `moonshotCost ×1.15` · RS: `moonshotCost ×0.8`, `computeNeed ×1.2`, `breachChance ×1.5` | AI |
| 15 | Customer Service (2, Design) | Ticket Factory / Customer Success | TF: `supportCapacity ×1.25`, `churn ×1.15` · CS: `churn ×0.85`, `brandEnterprise +0.15`, `supportCapacity ×0.85` | Platform / SaaS |
| 16 | Architecture (3, Software) | Monolith / Modular Services | MO: `devSpeed ×1.15`, `brooksOverhead ×1.2` · MS: `brooksOverhead ×0.8`, `updateCost ×0.85`, `computeNeed ×1.15` | HW / SaaS+Platform |
| 17 | Design Ethos (3, Design) | Craft / Data-Driven Design | CR: `qualityBonus +4`, `brandConsumer +0.1`, `devSpeed ×0.88` · DD: `churn ×0.88`, `dataGain ×1.15`, `privacyRisk ×1.3` | HW / Platform |
| 18 | Manufacturing (4, Hardware) | Volume Fabs / Precision Lines | VF: `unitCost ×0.85`, `opsCapacity ×1.15`, `brandConsumer −0.1` · PL: `qualityBonus +3`, `brandEnterprise +0.15`, `unitCost ×1.12` | HW (mass) / HW (premium) + AI |
| 19 | Security Posture (5, Networking) | Defense in Depth / Ship and Patch | DD: `breachChance ×0.7`, `brandEnterprise +0.1`, `devSpeed ×0.8` · SP: `devSpeed ×1.1`, `updateCost ×0.85`, `breachChance ×1.4` | SaaS / Platform |
| 20 | Automation Policy (6, Data/AI) | Augment Workers / Automate Roles | AW: `skillGrowth ×1.25`, `moraleTarget +4`, `salaryCost ×1.15` · AR: `salaryCost ×0.85`, `opsCapacity ×1.15`, `moraleTarget −5`, `brandConsumer −0.1` | SaaS / AI + HW |

**Moonshots** (≥ 4): *AGI* (data, e6, victory `agi`, related: transformer/scaling/RLHF/datacenter nodes, heavy compute); *Quantum Supremacy* (hardware, e6, `quantum`, related: cryogenics/error-correction/custom silicon); *Fusion-Powered Datacenters* (hardware, e6, `fusion`, related: power/networking/datacenter); *Planetary Mesh* (networking, e5, `victory: null`, success: `networkEffect ×1.5`, `platformAttract ×1.3` — Legacy accelerator); recommended 5th *Autonomous Robotics Fleet* (design/hardware, e6, null, `unitCost ×0.6` — Dominance/Market-Cap accelerator).

## 9. Interactions
Reads `company.rpRate`, staff skill/assignment (stars, researcher count), `world.era`, `research.observed` (written by rivals), compute shortfall (economy). Writes `modifiers` (read by every system via a selector `mod(state, key)`), `unlocked.*` (market/development validate product designs against it), `computeDemand` (economy adds to compute demand), `victoryMoonshot` (victory step), reputation hits on moonshot failure, `owned` count (world progress → era transitions).

## 10. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Hoard RP, then buy many nodes at once | Bank cap 26 wk of rate; `minWeeks` 4 per node; slots limit parallelism. |
| Research only cheap era-1 nodes to keep `techsOwned` low then jump | Era-1 nodes give obsolete components (market obsolescence); era gate + ahead premium. |
| Pure fast-follower (only observed nodes) | −25% only after a rival owns it → you're always ≥1 cycle behind; Proprietary-Moat rivals slow copying. |
| Doctrines as free buffs | Every doctrine has a harmful modifier and locks its siblings (validator rule 5). |
| Moonshot spam | Huge cost, `keepFrac` 0.4 on fail, 26-wk cooldown, investor rep hit, compute demand while active. |
| Breakthrough farming with many stars | `btStarCap` 8, `btMax` 3%/wk; stars cost 1.6–2.3× salary and get poached. |

## 11. Test cases
1. **Cost formula**: base 30, era 3, `purchasedCount` 10, no mods → `30 × 16 × 1.4 = 672`; observed → 504; ahead of era → ×1.5.
2. **Discipline isolation**: 1000 RP in hardware bank, active software node → no progress.
3. **Prereqs**: node with `all:[A,B]`, `any:[C,D]` startable only when A, B and one of C/D owned and `world.era ≥ prereqs.era`.
4. **Doctrine lock**: completing Move Fast locks Five Nines, removes it from queue, discards its progress; `queueResearch(FiveNines)` returns an error.
5. **Slots & min weeks**: 3 researchers → 1 slot; a node can't complete in < 4 ticks even with a full bank (no breakthrough).
6. **Breakthrough determinism**: seeded RNG; same seed → same breakthrough ticks; p clamps at `btMax` with 20 stars.
7. **Moonshot fail/success**: forced rng → fail keeps 40% progress, sets cooldown, investor rep −10; success with `victory:'agi'` sets `victoryMoonshot`.
8. **Modifier cache**: acquiring a `devSpeed ×1.25` and a `×0.85` node → `modifiers.devSpeed = 1.0625`; recomputed identically after save/load.
9. **Bank cap**: no active projects for 52 weeks → bank equals `26 × rate`.
10. **Validator**: a fixture tree with a cycle, a dangling prereq, a one-sided doctrine and a doctrine with only positive modifiers each produce a specific error.
