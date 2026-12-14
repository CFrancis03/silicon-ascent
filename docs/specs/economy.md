# Spec: Economy (M1)

Covers cash, burn, staff, salaries, morale, burnout, RP production, office tiers, reputation basics, tech-debt basics, compute/data pools, bankruptcy. Binding: `docs/specs/architecture.md`. All numbers below are `BALANCE.economy.*` (section 5); era arrays are indexed `[era-1]`.

## 1. Purpose
Pillars: **Meaningful scarcity** (cash and people are the hard caps on everything else) and **Decisions with tradeoffs** (every hire, raise, crunch week and office move trades money/morale/time). Core player decision each week: *how much burn can I afford for how much output, and where does that output go (research vs products vs go-to-market)?* Runway is always visible; the game is lost by running out of it.

## 2. State
```ts
type Discipline = 'hardware' | 'software' | 'networking' | 'data' | 'design';
type Role = 'engineer' | 'researcher' | 'designer' | 'sales' | 'marketing' | 'support' | 'manager' | 'ops';
type Assignment =
  | { kind: 'product'; productId: string }        // engineers, designers, managers
  | { kind: 'research'; discipline: Discipline }  // researchers (focus), engineers/designers allowed at reduced eff.
  | { kind: 'company' };                          // sales/marketing/support/ops; also "bench"

interface Employee {
  id: string; name: string; role: Role;
  isFounder: boolean;              // founder: salary 0, cannot quit/be fired/poached
  skill: number;                   // 1..100, float internally, UI rounds
  specialty: Discipline | null;    // engineers: hardware|software|networking; researchers: null (focus via assignment)
  salary: number;                  // $/week, nominal (current-era dollars)
  morale: number;                  // 0..100
  burnout: number;                 // 0..100
  loyalty: number;                 // 0..100
  crunch: boolean;                 // crunching this week
  hiredTick: number;
  rampWeeksLeft: number;           // new-hire / refocus ramp, output × rampMult while > 0
  leaveWeeksLeft: number;          // burnout leave: produces nothing, still paid
  assignment: Assignment;
}

interface Candidate {
  id: string; name: string; role: Role; skill: number; specialty: Discipline | null;
  askSalary: number;               // $/week
  expiresTick: number;
}

interface CompanyState {
  name: string;
  cash: number;                    // $; may go negative
  negativeCashWeeks: number;       // consecutive ticks ending with cash < 0
  staff: Employee[];               // length ≤ OFFICE[tier].cap
  candidates: Candidate[];
  nextCandidateRefreshTick: number;
  officeTier: number;              // 0..4 index into BALANCE.economy.officeTiers
  officeMoveWeeksLeft: number;     // >0 → moving disruption
  unitSize: number;                // people represented by one Employee object; lerps to unitSizeByEra
  reputation: { consumer: number; enterprise: number; investor: number };  // 0..100 each
  techDebt: number;                // debt points (same unit as dev points, DP)
  debtPaydownFrac: number;         // 0..maxPaydownFrac, share of product-team DP diverted to paydown
  morale: { avg: number; min: number; quitsLast13w: number };            // aggregates for UI/events
  compute: { owned: number; building: { units: number; readyTick: number }[]; rented: number;
             demand: number; shortfall: number };                       // compute units (CU)
  data: { amount: number; liability: number };                           // data points; liability 0..100
  rpRate: Record<Discipline, number>;   // RP produced this tick (read by research)
  dpByProduct: Record<string, number>;  // dev points produced this tick per product (read by development)
  qpByProduct: Record<string, number>;  // design/quality points this tick per product
  burn: { salaries: number; rent: number; compute: number; other: number; total: number }; // last tick, $/wk
  revenueLastWeek: number;              // written by market (step 5)
  winsLosses: number;                   // decaying morale event score, −20..+20 (written by market/events)
  functions: { sales: number; marketing: number; support: number; ops: number }; // this tick's output (step 2.12)
  debtRatio: number;                    // techDebt / debtCapacity, this tick (step 2.13)
}
```
**Role → allowed assignments**: engineer: product | research (eff 0.5) | company; researcher: research; designer: product | research(`design` only); manager: product | research | company (as coordinator of that team); sales/marketing/support/ops: company only.
Starting state (1978, tier 0 Garage): cash `startCash`, founder (role chosen at start; default engineer, skill 60, salary 0), 3 candidates, reputation `{consumer: 15, enterprise: 5, investor: 25}`, everything else 0/empty.

## 3. Per-tick logic
Runs in pipeline step 2 (**staff**), plus step 7a (**cash flow**, executed at the start of the finance system; finance spec extends it). Let `E = world.era`, `B = ctx.balance.economy`, `M(key)` = combined tech/doctrine modifier (research spec §2).

**Step 2 — staff** (single pass over `staff`, O(n)):
1. `unitSize += (B.unitSizeByEra[E] − unitSize) × B.unitSizeLerp` (~1 year to converge after an era change).
2. **Market salary** for each employee: `mkt(e) = B.roleBaseSalary[role] × B.wageIndex[E] × (skill/50)^B.salarySkillExp × unitSize × M('salaryCost')`.
3. **Burnout**: `burnout += crunch ? B.crunchBurnout × M('burnoutGain') : −B.burnoutRecovery`; clamp 0..100. If `burnout ≥ 100` → `leaveWeeksLeft = B.burnoutLeaveWeeks`, `burnout = 60`, `crunch = false`.
4. **Morale target**:
   `T = B.moraleBase + clamp(B.payWeight × (salary/mkt − 1), B.payMin, B.payMax) − (crunch ? B.crunchMorale : 0) − B.burnoutMorale × burnout/100 − B.debtMorale × min(1, debtRatio) − B.overloadMorale × (1 − coordMult(team)) + winsLosses + M('moraleTarget')`.
   `morale += (T − morale) × B.moraleLerp`; clamp 0..100. Founder morale fixed at 100.
5. **Loyalty**: `loyalty = min(100, loyalty + B.loyaltyGrowth)`.
6. **Quits** (non-founder, not on leave): `pQuit = B.quitBase × max(0, (B.quitMoraleThreshold − morale)/B.quitMoraleThreshold)^2 × (1 − loyalty/200) × M('quitChance')` + `B.burnoutQuit` if `burnout > 90`. Draw `ctx.rng.chance(pQuit)`. A quit removes the employee, `winsLosses −= B.quitMoraleShock`, logs it.
7. **Skill growth**: if `burnout < 70`, `skill = min(B.skillCap, skill + B.skillGrowth × M('skillGrowth') × (1 − skill/100))`.
8. **Individual output** (abstract "work units"):
   `out(e) = skillCurve(skill) × moraleMult × burnoutMult × crunchMult × rampMult × unitSize × B.eraProd[E] × moveMult`
   - `skillCurve(s) = (s/50)^B.skillExp`; `moraleMult = B.moraleOutMin + (1 − B.moraleOutMin) × morale/B.moraleOutFull` (cap 1.15)
   - `burnoutMult = burnout < 70 ? 1 : 1 − (burnout − 70)/100`; `crunchMult = crunch ? B.crunchOutput × M('crunchOutput') : 1`
   - `rampMult = rampWeeksLeft > 0 ? B.rampMult : 1`; `moveMult = officeMoveWeeksLeft > 0 ? B.moveOutputMult : 1`; 0 if on leave.
9. **Teams & coordination**: a *team* = all employees with the same assignment key (`product:<id>`, `research:<d>`, `company`). For a team with `n` non-managers and managers of total `mgrSkillSum`: `capacity = B.freeSpan + Σ_mgr (B.managerSpan × skillCurve(skill)) + M('managerSpan') × mgrCount`; `coordMult = min(1, capacity/n)^B.coordExp`. Managers produce no output themselves. (Brooks's law on product teams is applied by development, market spec §4.)
10. **RP** (`rpRate`): for each `research:<d>` team: `Σ out(e) × roleEff × coordMult × M('rp.'+d) × M('rp.all')`, where `roleEff` = 1 for researcher, `B.engineerResearchEff` for engineers, designers only in `design` (eff 1). Plus *passive* RP: every engineer on a product team adds `B.engineerPassiveRp × out(e)` to its `specialty`; every designer on a product team adds `B.designerPassiveRp × out(e)` to `design`. `data` RP additionally × `(1 + B.dataRpWeight × log10(1 + data.amount/B.dataRef))`, and from era ≥ `B.computeEraGate` × `(1 − computeShortfallFrac)`.
11. **DP/QP**: for each product team: `dpByProduct[id] = Σ_engineers out × coordMult`; `qpByProduct[id] = Σ_designers out × coordMult`.
12. **Company functions** (team `company`): `functions = { sales: Σ sales out, marketing: Σ marketing out, support: Σ support out, ops: Σ ops out }`, all raw out-units (same tick, read by market/events). Market turns sales/support/ops into **fulfillment capacity** (market.md §5.6b: `(founderCap + functions[ch]) × capPerOut[E] × channelMult[ch]`) and marketing into awareness (`× mktPowerDollars[E]`). Without fulfillment staff a company can only sell what founder hustle covers.
13. **Tech-debt basics**: `debtCapacity = B.debtCapBase + Σ_engineers out × B.debtPerEngineerOut × (1 + opsPower × B.opsDebtCap)`; `debtRatio = techDebt / debtCapacity` (cached for this tick). Development (step 4) adds debt; this step only computes ratio and applies natural decay `techDebt × (1 − B.debtDecay)`.
14. **Compute**: move `building` entries with `readyTick ≤ tick` into `owned`. `demand` is written by market/research last tick; `shortfall = max(0, demand − owned − rented)`; `computeShortfallFrac = shortfall / max(1, demand)`.
15. **Data**: `amount *= (1 − B.dataDecay)`; `liability = max(0, liability − B.liabilityDecay)` (market adds data; events add liability).
16. **Reputation drift**: each track `r += (B.repAnchor − r) × B.repDrift`.
17. **Counters**: decrement `rampWeeksLeft`, `leaveWeeksLeft`, `officeMoveWeeksLeft`; `winsLosses *= B.winsLossesDecay`; recompute `morale` aggregates.
18. **Candidates**: drop expired; if `tick ≥ nextCandidateRefreshTick`: generate `B.poolSize[E]` candidates (role by `ctx.rng.weighted(B.roleWeights[E])`; `skill = clamp(normal(B.candSkillMean[E] + B.candRepSkill × repAvg/100 + M('candidateSkill'), B.candSkillSd), 5, 95)`; specialty by role; `askSalary = mkt × (1 + normal(0, B.askNoise))`; `expiresTick = tick + B.candidateLifeWeeks`), set next refresh `tick + B.refreshWeeks[E]`.

**Burn** (computed end of step 2, $/week): `salaries = Σ salary`; `rent = officeTiers[tier].rent × B.wageIndex[E] × unitSize × M('rentCost')`; `compute = rented × B.computeRentPrice[E] × M('computeCost') + owned × B.computeUpkeep[E]`; `other = B.otherOpexPerHead × B.wageIndex[E] × unitSize × staff.length`. (COGS, marketing spend and platform fees are product costs owned by market and booked in 7a.)

**Step 7a — cash flow** (first thing in finance): `cash += revenueLastWeek − cogs − marketingSpend − burn.total − interest` (cogs/marketing from market results; interest from finance). Then `negativeCashWeeks = cash <= 0 ? negativeCashWeeks + 1 : 0` (design doc: "zero cash for 4 consecutive weeks"). **Bankruptcy** (step 10 victory/defeat): `negativeCashWeeks ≥ B.bankruptWeeks` → `status = 'lost'`, outcome `bankruptcy`. Runway selector: `cash / max(1, burn.total + cogs + marketingSpend − revenueLastWeek)` weeks, or `null` (= "profitable") if net ≥ 0.

## 4. Player actions
| Action | Inputs | Validation | Effects |
|---|---|---|---|
| `hire` | `candidateId`, `salary` | candidate exists; `staff.length < cap`; `salary ≥ askSalary × B.minOfferFrac`; cash ≥ fee | Employee created (`nextId`), `cash −= B.hireFeeWeeks × salary × M('hiringCost')`, `rampWeeksLeft = B.rampWeeks`, morale 70 + pay term, loyalty `B.startLoyalty`, assignment `company` (or default by role). Offer below ask: accept chance `(salary/ask − minOfferFrac)/(1 − minOfferFrac)` via rng; refusal removes candidate. |
| `fire` | `employeeId` | exists, not founder | `cash −= B.severanceWeeks × salary`; all others `morale −= B.fireMoraleHit`, `loyalty −= B.fireLoyaltyHit`. |
| `setSalary` | `employeeId`, `salary` | not founder; `salary > 0` | Raise: `loyalty += B.raiseLoyalty × min(1, raise%/0.1)`. Cut: `morale −= B.cutMoraleHit`, `loyalty −= B.cutLoyaltyHit`. Max one change per employee per `B.salaryChangeCooldown` weeks. |
| `setCrunch` | `employeeIds: string[] \| null` (null = all), `on` | on-leave employees skipped | Sets `crunch`. |
| `assign` | `employeeId`, `assignment` | role permits it (table §2); product exists & not cancelled | Changing to a different *research discipline* or product: `rampWeeksLeft = B.refocusRampWeeks` (switch cost). |
| `setDebtPaydown` | `frac` | `0 ≤ frac ≤ B.maxPaydownFrac` | Development diverts that share of DP to debt removal. |
| `moveOffice` | `tier` | `tier = officeTier ± 1`; down only if `staff.length ≤ cap(tier)`; no move in progress; cash ≥ cost | `cash −= officeTiers[tier].moveCost × wageIndex × unitSize`; `officeMoveWeeksLeft = B.moveWeeks`; downgrade: all `morale −= B.downgradeMoraleHit`. |
| `buyCompute` / `setRentedCompute` | `units` | era ≥ `B.computeUnlockEra` and research feature `ownCompute` (buy) / `rentCompute` (rent) unlocked | Buy: `cash −= units × B.computeCapex[E]`, ready in `B.computeBuildWeeks`. Rent: sets `rented` (weekly opex, instant). |

## 5. Tuning knobs (`BALANCE.economy`)
```ts
startCash: 25_000, bankruptWeeks: 4,
wageIndex: [1, 1.6, 2.4, 3.0, 3.8, 4.6],            // nominal wage inflation per era
unitSizeByEra: [1, 1, 2, 5, 12, 30], unitSizeLerp: 0.04,
eraProd: [1, 1.15, 1.3, 1.5, 1.7, 2.0],              // per-person tooling productivity
roleBaseSalary: { engineer: 320, researcher: 360, designer: 280, sales: 260, marketing: 250, support: 180, manager: 380, ops: 240 }, // $/wk 1978 @skill 50
salarySkillExp: 1.2, skillExp: 1.5, skillCap: 95, skillGrowth: 0.06,
officeTiers: [ {name:'Garage',cap:4,rent:0,moveCost:0}, {name:'Small Office',cap:15,rent:400,moveCost:6_000},
  {name:'Office Floor',cap:45,rent:1_500,moveCost:30_000}, {name:'HQ Building',cap:130,rent:5_000,moveCost:150_000},
  {name:'Campus',cap:400,rent:18_000,moveCost:800_000} ],   // rent/moveCost × wageIndex × unitSize
moveWeeks: 4, moveOutputMult: 0.85, downgradeMoraleHit: 8,
otherOpexPerHead: 60,
hireFeeWeeks: 4, minOfferFrac: 0.85, rampWeeks: 8, rampMult: 0.5, refocusRampWeeks: 4, startLoyalty: 30,
severanceWeeks: 6, fireMoraleHit: 4, fireLoyaltyHit: 5,
raiseLoyalty: 6, cutMoraleHit: 15, cutLoyaltyHit: 15, salaryChangeCooldown: 13,
moraleBase: 62, payWeight: 60, payMin: -30, payMax: 15, crunchMorale: 12, burnoutMorale: 15,
debtMorale: 12, overloadMorale: 10, moraleLerp: 0.15, loyaltyGrowth: 0.08,
quitBase: 0.02, quitMoraleThreshold: 50, burnoutQuit: 0.01, quitMoraleShock: 1.5, winsLossesDecay: 0.97,
crunchOutput: 1.3, crunchBurnout: 5, burnoutRecovery: 2, burnoutLeaveWeeks: 6,
moraleOutMin: 0.6, moraleOutFull: 70,
freeSpan: 8, managerSpan: 7, coordExp: 0.6,
engineerResearchEff: 0.5, engineerPassiveRp: 0.10, designerPassiveRp: 0.25,
dataRpWeight: 0.35, dataRef: 1_000, computeEraGate: 5,
debtCapBase: 20, debtPerEngineerOut: 6, opsDebtCap: 0.02, debtDecay: 0.002, maxPaydownFrac: 0.5,
computeUnlockEra: 4, computeRentPrice: [0,0,0,900,1_200,1_500], computeUpkeep: [0,0,0,250,300,350],
computeCapex: [0,0,0,30_000,40_000,50_000], computeBuildWeeks: 26,
dataDecay: 0.01, liabilityDecay: 0.2,
repAnchor: 30, repDrift: 0.005,
poolSize: [3, 5, 7, 9, 11, 12], refreshWeeks: [8, 6, 5, 4, 4, 3], candidateLifeWeeks: 8,
candSkillMean: [40, 42, 45, 47, 50, 52], candSkillSd: 15, candRepSkill: 10, askNoise: 0.1,
roleWeights: [ /* per era, Record<Role, number> */
  {engineer:5,researcher:2,designer:1,sales:1,marketing:1,support:1,manager:1,ops:0.5}, /* … eras 2–6: researchers & ops rise, sales/support steady */ ],
```
Money-scale sanity (for finance/market): 1978 garage + 2 hires ≈ $820/wk burn → ~30 weeks runway on $25k. Revenue is gated by fulfillment capacity and awareness (market.md §5.3, §5.6b). A founder-hustle garage tops out near $6k/wk of revenue (≈ $1–5k/wk profit on a decent kit computer). Every Ops/Sales/Support hire adds `capPerOut[E] × channelMult` of weekly revenue capacity. Late game: 400 objects × unitSize 30 ≈ 12k people ≈ $18–22M/wk burn; with ~200 objects in fulfillment that buys ≈ $0.58T/yr of capacity, the scale the $2T Market Cap path needs. See the per-era table in market.md §5.11.

## 6. Interactions
- **Reads**: `world.era`; research modifiers `M(key)` (`salaryCost, hiringCost, moraleTarget, burnoutGain, crunchOutput, quitChance, managerSpan, candidateSkill, skillGrowth, rentCost, computeCost, rp.*`); `company.data/compute.demand` (written by market/research); difficulty mods `ctx.diff` (quit chance, salary).
- **Writes**: `rpRate` → research; `dpByProduct/qpByProduct`, `debtRatio` → development; `functions.{sales,marketing,support,ops}` (raw out-units) → market (fulfillment capacity, awareness, b2b sales utility); `burn` → finance 7a; `reputation` fields (other systems add deltas); `negativeCashWeeks` → victory/defeat; morale/quit log entries → events (poaching targets highest-skill, low-loyalty staff).
- Rivals spec will poach via an event that removes an Employee; this spec guarantees `loyalty` and `salary/mkt` are the inputs.

## 7. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Permanent crunch | Burnout +5/wk → leave at 100 (paid, zero output), quits above 90, morale −12; net output over 26 weeks is lower than no crunch (test 4). |
| Hire-and-fire churn to cherry-pick skill | Hire fee 4 wk + severance 6 wk + 8 wk half-output ramp + morale/loyalty hit to everyone else. |
| Underpay everyone | Pay term down to −30 morale → output ×~0.7 and quadratic quit risk; loyalty never builds. |
| Huge single team | Coordination `(cap/n)^0.6` plus Brooks on products; managers cost salary and produce nothing. |
| Research with no Data/compute in era 5+ | Data/AI RP throttled by compute shortfall; compute is capex (26-wk lag) or opex. |
| Stay in garage forever (no rent) | Headcount cap 4; growth requires rent that scales with era and unitSize. |
| Hire only builders (engineers/researchers) | Revenue stops at founder-hustle fulfillment capacity (market §5.6b); Ops/Sales/Support headcount is what turns demand into revenue. |
| Downgrade office to cut burn in a crisis | Allowed (it's a real lever) but costs move disruption + morale hit; only possible after layoffs. |
| Ignore tech debt | Debt ratio drags dev speed (development), morale (−12), and raises outage events. |

**Archetype staffing shapes** (full paths in `market.md` §9): *Hardware vertical* — engineers (hardware) heavy, ops for COGS, early office upgrades, high burn/high margin. *Platform + ads* — software/networking engineers, designers, support (big user base), cheap early, compute-hungry later. *Enterprise SaaS* — sales + support heavy, `enterprise` rep, salaries high, steady cash. *AI moonshot* — researchers (data) + stars, compute capex, lowest revenue/head, needs funding.

## 8. Test cases
1. **Burn & runway**: founder + 2 engineers (skill 50, era 1) → `burn.total = 320×2 + 0 + 60×3 = 820`; runway with $25k = 30.5 weeks.
2. **Bankruptcy**: cash ≤ 0 (e.g. exactly 0 or −1) for 3 ticks → still running; 4th consecutive → `lost/bankruptcy`; a positive tick in between resets the counter.
3. **Skill curve**: identical teams, skill 75 vs 50 researchers → RP ratio = 1.5^1.5 ≈ 1.837 (±1e-9).
4. **Crunch net-negative long term**: 26 weeks crunch vs none (seeded, quits disabled) → crunch has higher RP for weeks 1–8 and lower cumulative RP by week 26.
5. **Coordination**: 16 unmanaged researchers in one discipline produce `(8/16)^0.6 ≈ 0.66` of 16× individual; adding 1 manager (skill 50) raises it to `(15/16)^0.6`.
6. **Morale/quits**: salary 0.6× market → morale converges below 40; with seed fixed, quit count over 52 weeks > 0; at 1.1× market, 0 quits.
7. **Fire**: severance deducted exactly; remaining staff morale −4, loyalty −5; founder cannot be fired (error, state unchanged).
8. **Office**: hire beyond cap rejected; downgrade with too many staff rejected; upgrade deducts scaled moveCost and applies 0.85 output for 4 weeks.
9. **Determinism & purity**: 500 ticks on deep-frozen state with seed S twice → identical `company` slice; candidate pools differ across eras in size/role mix.
10. **unitSize scaling**: forcing era 5 → after 100 ticks `unitSize` within 2% of 12; both salaries and RP scale by the same factor (RP per $ unchanged except via `eraProd`).

## 9. Difficulty curve (M22)
`DIFFICULTY` rows (src/data/balance.ts) scale the run; M22 retuned Normal and Brutal and left Story and Hard as they
were (the Hard 200-run gate is the reference; its results fingerprint must not move).

**Ease-in** (`DifficultyMods.easeInWeeks`, src/sim/easeIn.ts). A difficulty may phase in its market-side knobs:
`marketDemandMult`, `researchCostMult`, `rivalCompetence`, `rivalAggressionMult`, `rivalCashMult`, `rivalCount`,
`badEventChanceMult`, `recessionChanceMult`. For `w = weeks since the run's start`, `E = easeInWeeks`:
`f = clamp(2w/E − 1, 0, 1)` and each eased knob is `n + (v − n) × f` (n = the Normal row's value, v = the
difficulty's; rivalCount rounded). So the first half of E plays on Normal's market, the second half ramps to the
difficulty's, and from week E on the row applies in full. `easeInWeeks = 0` (Story, Normal, Hard) changes nothing.
Salary, quits, event severity, board pressure, funding valuations, starting cash and the score multiplier are never
eased. The eased row is what `step` passes to the systems, what `applyAction` passes to the handlers and what the
selectors read (`diffModsOf`, the selector context fallbacks, the tech-tree cost breakdown), so a tooltip's
"difficulty ×" factor is the one the sim uses that week. Rivals created at the start use the week-0 row.

Why: on Brutal the bots' early cash crunch (hire to the runway target around year 5–6, then miss the Series B gate
in era 2 and run dry at tick ~370–550) killed 62% of SaaS runs before the business got going, and no Brutal row
that is harsher than Hard from week 1 can avoid it (Hard itself loses 17% of SaaS runs that way). Brutal now starts
on Normal's market and tightens over its first twenty years.

Test cases (src/sim/easeIn.test.ts): rows with easeInWeeks 0 come back unchanged; the eased keys hold the Normal
value for the first half and ramp linearly (rivalCount rounded); easing an eased row is a no-op; a stepped game's
macro demand starts at Normal's and reaches the row's value at week E; `researchCost` returns the eased cost.

**M22 rows** (before → after; Story and Hard unchanged):

| Knob | Normal | Brutal |
| --- | --- | --- |
| startingCashMult | 1 → 1.2 | 0.8 → 1 |
| researchCostMult | 1 → 0.875 | 1.3 → 1.45 (eased) |
| marketDemandMult | 1 → 0.825 | 0.8 (eased) |
| salaryMult | 1 → 1.2 | 1.1 → 1.2 |
| quitChanceMult | 1 | 1.4 → 1.2 |
| eventSeverityMult | 1 | 1.4 → 1.1 |
| rivalCompetence | 1 | 1.3 → 1.5 (eased) |
| rivalAggressionMult / rivalCashMult / rivalCount | 1 / 1 / 5 | 1.5 / 1.5 / 6 (now eased) |
| badEventChanceMult / recessionChanceMult | 1 / 1 → 0.6 | 1.3 / 1.5 (eased) |
| fundingValuationMult | 1 | 0.8 → 1 |
| easeInWeeks | 0 | 0 → 1040 |

**Before/after** (seed 1; before = 40 runs per bot at rules b0a43b278def0fca, Hard 200; after = 200 runs at rules
6bb3d527a1a2114c; reports/balance-normal.md, reports/balance-brutal.md, reports/balance-latest.md):

| | HW | PL | SA | AI | Spread | Bankrupt before tick 1,000 (SA / AI) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Normal before | 52.5 | 45.0 | 72.5 | 52.5 | 27.5 | 10% / 0% |
| Normal after | 65.5 | 54.0 | 69.5 | 66.5 | 15.5 | 6.0% / 2.5% |
| Hard (reference, unchanged) | 51.0 | 48.5 | 52.0 | 53.5 | 5.0 | 17.0% / 7.5% |
| Brutal before | 22.5 | 47.5 | 10.0 | 30.0 | 37.5 | 62.5% / 20% |
| Brutal after | 26.5 | 40.5 | 22.5 | 37.0 | 18.0 | 8.0% / 5.0% |

Normal is "research cheaper, people dearer": a tech costs about the same in dollars (salary × research = 1.05), sales,
support and ops cost 20% more (the SaaS bot dominated Normal), and the extra start cash keeps the garage's opening
runway at ~30 weeks. Tuning passes: reports/balance-log.md "M22".

**M25 re-check** (rules hash 1de779cc80953a70 after F13, F11 and the F23 garage events; no DIFFICULTY row changed,
the garage events' chances were halved instead; reports/balance-log.md "M25"):

| | HW | PL | SA | AI | Spread | Bankrupt before tick 1,000 (SA / AI) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Normal | 64.5 | 58.0 | 69.5 | 71.5 | 13.5 | 10.5% / 6.0% |
| Hard (6/6) | 50.5 | 48.0 | 43.5 | 52.0 | 8.5 | 24.5% / 6.5% |
| Brutal | 28.5 | 36.5 | 23.0 | 40.5 | 17.5 | 7.0% / 7.0% |

**M27 chunk 1 re-check** (rules hash 4d195419125733ff, SIM_RULES_REV 9: market cap = operating × sentiment + cash
value + stakes − debt, street expectations anchored; Market Cap threshold re-derived 7.2e13 → 3.84e13; no DIFFICULTY
row changed; reports/balance-log.md "M27 chunk 1"):

| | HW | PL | SA | AI | Spread | Bankrupt before tick 1,000 (SA / AI) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Normal | 63.5 | 58.5 | 66.0 | 69.5 | 11.0 | 10.5% / 6.0% |
| Hard (6/6) | 48.0 | 47.5 | 43.5 | 53.5 | 10.0 | 24.5% / 6.5% |
| Brutal | 28.5 | 40.5 | 17.0 | 43.0 | 26.0 | 7.0% / 7.0% |
