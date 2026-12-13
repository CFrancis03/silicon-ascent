# Spec: Rivals (M4)

Binding: `docs/specs/architecture.md`. Uses `economy.md` (`Discipline`, `Role`, salary/output units), `research.md` (`TechNode`, startable rules, cost formula, `ModifierKey`, `research.observed`), `market.md` (`MarketProduct`, pools, exported `obsFactor` and `choosePlatform`, `K.sovRef/salesRef/capPerOut`, awareness and fulfillment §5.3/§5.6b), `finance.md` (`valuationOf`, `acquireRival`), `events-eras.md` (`events.queue`, `world.eraStartTick`). Numbers: `BALANCE.rivals` (`B`); `econ` = `BALANCE.economy`, `R` = `BALANCE.research`, `P` = `BALANCE.products`, `K` = `BALANCE.market`. Era arrays `[E−1]`, `E = world.era`. Content (names, priority lists, preferences) lives in `src/data/rivals.ts`.

## 1. Purpose
Pillars: **A living market** (other companies occupy segments, research, ship and die without the player) and **Decisions with tradeoffs** (success attracts reactions, so every win has a follow-on cost). Player decision: *where do I fight and where do I hide, whom do I provoke, and whom do I buy (or sell to)?* Rivals are aggregate companies: no individual staff, a handful of numbers per company, cheap per tick.

## 2. Content & state
```ts
type RivalArchetype = 'incumbent' | 'fastFollower' | 'blitzscaler' | 'openCollective' | 'hardwareTitan';
interface RivalArchetypeDef {                        // src/data/rivals.ts (content, no numbers to tune)
  id: RivalArchetype; names: string[];               // ≥ 6 each
  nodePriority: string[];                            // ordered tech ids; each entry's prereqs appear earlier or are `starting`;
                                                     // includes its doctrine stance; never moonshots (validator)
  categoryPrefs: Record<string, number>;             // categoryId → weight (missing = 0 = never)
  segmentPrefs: Record<string, number>;              // segmentId → weight
  modelPrefs: BusinessModel[];                       // first allowed + unlocked wins
}
type RivalStatus = 'active' | 'dead' | 'acquired';
interface RivalProduct extends MarketProduct {       // market.md shape; ownerId = rival id; id from state.nextId
  componentIds: string[]; qualityTarget: number;
  status: 'development' | 'live';                   // market view includes only 'live'; retired products are deleted
  devRequired: number; devProgress: number;
  basePrice: number;                                 // list price; MarketProduct.price = basePrice × warFactor
  priceWarUntil: number;                             // tick; −1 = none
  launchedTick: number | null; lastHostCheck: number;
  copyOf: string | null; readyTick: number;          // Fast-Follower copy: player productId, earliest launch tick
  shareFast: number; shareSlow: number;              // target-pool share EMAs (α B.shareFastA / B.shareSlowA)
}
interface RivalState {
  id: string; name: string; archetype: RivalArchetype; status: RivalStatus;
  foundedTick: number; endedTick: number | null; acquiredBy: string | null;   // 'player' | rival id
  cash: number; negativeCashWeeks: number;
  revenueEma: number; cogsEma: number;              // $/wk, α = B.emaAlpha
  revQ: number[];                                    // revenueEma at the last 5 quarter closes (growth for valuation)
  valuation: number; scale: number;                  // finance.valuationOf; size factor (§3.2)
  capacity: number; demandEma: number;               // aggregate fulfillment capacity and Σ last.demand EMA, $/wk (market §5.6b)
  spend: { rd: number; dev: number; marketing: number; sales: number; fulfillment: number; overhead: number; total: number };
  rpRate: Record<Discipline, number>; dpRate: number; salesPower: number;
  banks: Record<Discipline, number>; targets: Record<Discipline, string | null>;
  progress: Record<string, number>; owned: Record<string, number>; purchasedCount: number;
  doctrines: Record<string, string>; locked: Record<string, string>;
  modifiers: Record<ModifierKey, number>;            // same fold as research.modifiers, own nodes only
  unlocked: { components: string[]; categories: string[]; businessModels: BusinessModel[]; segments: string[] };
  reputation: { consumer: number; enterprise: number; investor: number };
  products: RivalProduct[];                          // ≤ arch.maxProducts (≤ 10, market perf budget)
  grudge: number;                                    // 0..100 hostility toward the player
  rpBoost: number;                                   // from poached staff, decays
  distressOffered: boolean; raises: number; nextPlanTick: number;
  cooldownUntil: { priceWar: number; poach: number; patent: number; offer: number; copy: number; absorb: number };
  stats: { launched: number; copies: number; priceWars: number; poaches: number; suits: number; acquisitions: number };
}
```
`state.rivals` keeps dead/acquired rivals for the UI (≤ ~16 per run). **Setup** (`createGame`): `ctx.diff.rivalCount` rivals; ≥ 5 → one of each archetype, extras by `B.extraArchetypeWeights`; 4 → Incumbent + 3 of the other 4 (rng). Each starts like an entrant (§3.10) with `arch.headStart` priority nodes, `cash = arch.startCash × eraScale(E) × ctx.diff.rivalCashMult` (`eraScale(E) = econ.wageIndex[E] × econ.unitSizeByEra[E]`, shared helper `src/sim/scale.ts`), `capacity = demandEma = arch.startCapShare × Σ_s size_s / 52`, launch awareness `arch.startAwareness` for setup products only, one live product (Incumbent two), `nextPlanTick = tick + 3 × index` (staggered).

## 3. Per-tick logic (pipeline step 6; active rivals in array order)
Shared per tick: `comp = ctx.diff.rivalCompetence`; `aggr(r) = ctx.diff.rivalAggressionMult × (1 + r.grudge / B.grudgeRef)`; `ramp = B.refStartFrac + (1 − B.refStartFrac) × world.eraProgress`; reference strong-company outputs `refRp = B.refRp[E] × ramp`, `refDp = B.refDp[E] × ramp`. Unit prices (the player's $ per output at skill 50; `unitSize` cancels): `rpPrice = econ.roleBaseSalary.researcher × econ.wageIndex[E] / econ.eraProd[E] × B.costOverhead`; `dpPrice = econ.roleBaseSalary.engineer × wageIndex / (eraProd × P.dpPerOut × B.aggBrooks) × B.costOverhead`; `salesPrice = econ.roleBaseSalary.sales × wageIndex / eraProd`. `playerBest` = (segment, category) of the player's top-revenue live product if its target share ≥ `B.bestShareMin`, else null. `M_r(key)` = rival's own modifier; `M(key)` = player's (`mod` selector).

1. **Book** last week's market results (live products): `rev = Σ last.revenue + last.feeRevenue`, `cogs = Σ last.cogs` (incl. fees paid). `cash += rev − cogs`; EMAs (incl. `demandEma` of `Σ last.demand`); push `revQ` at quarter close (`(tick+1) % 13 === 0`, keep 5).
2. **Scale & budget.** `scale = clamp((revenueEma × 52 / (Σ_s market.segments[s].size × B.refShare))^B.scaleExp, B.scaleMin, B.scaleMax)`. `netBurn = max(1, spend.total + cogsEma − revenueEma)` (last tick's spend); `runway = cash / netBurn`; `aust = clamp(runway / B.cutRunwayWeeks, B.minAusterity, 1)^(1 − arch.risk)` (1 if profitable). Then
   - `rpTotal = refRp × arch.rdX × scale × comp × aust × (1 + rpBoost)`; `rpRate[d] = rpTotal × arch.disc[d] × M_r('rp.'+d) × M_r('rp.all')`
   - `dpRate = refDp × arch.devX × scale × comp × aust × M_r('devSpeed')`; `salesPower = K.salesRef[E] × arch.salesX × scale × aust`
   - per live product `marketingBudget = aust × max(arch.sovX × min(1, scale) × K.sovRef × poolWeekly, arch.mktRevFrac × last.revenue)` (target share of voice in its pool, market §5.3); `marketingPower = 0`
   - **Capacity** (aggregate, all channels): `capTarget = demandEma × B.capHeadroom × aust`; `capacity += (capTarget − capacity) × (capTarget > capacity ? B.capGrowth × arch.capSpeed : B.capShrink)`, floor `B.capMinShare × Σ_s size_s / 52`. Growing capacity takes time (Blitzscaler `capSpeed` 3, Incumbent 0.7), so demand a rival can't serve is lost like the player's. Cost: `fulfillment = capacity / (K.capPerOut[E] × B.capChannelMult) × fulfillPrice`, `fulfillPrice = econ.roleBaseSalary.ops × wageIndex / eraProd × B.costOverhead` (the out-units the player would pay for; per-revenue fulfillment cost is in market `cogs`).
   - `spend = { rd: rpTotal × rpPrice × arch.paidRpFrac, dev: dpRate × dpPrice, marketing: Σ budgets, sales: salesPower × salesPrice, fulfillment, overhead: B.overheadFrac × (rd+dev+sales+fulfillment) + arch.opexRevFrac × revenueEma }`; `cash −= spend.total`.
   R&D is anchored to the research spec's strong-company RP curve, not to revenue, so rival tech pace is tunable independently of the market's money scale; margins come from the revenue-proportional terms (`mktRevFrac`, `opexRevFrac`, price vs COGS).
3. **Funding, distress, death.** If `arch.raiseChance > 0` and `runway < B.raiseRunway`: `chance(arch.raiseChance × world.macro.valuation²)` → `cash += B.raiseWeeks × netBurn × world.macro.valuation`, `raises++` (recessions starve Blitzscalers). If `runway < B.distressRunway`, `!distressOffered`, rival acquirable, player has feature `acquisitions` → queue `distressed_rival_sale` (params rival, `amount = valuation × B.fireSaleMult`), `distressOffered = true`. `negativeCashWeeks = cash ≤ 0 ? +1 : 0`; at `≥ B.bankruptWeeks`: buyer = richest other active rival with `arch.absorb > 0` and `cash ≥ valuation` → `absorb(target, buyer)` with `chance(arch.absorb)`; else `status = 'dead'`, products deleted (their users simply vanish from the market), log. Owned techs stay in `research.observed` (knowledge persists).
4. **Research** (≤ 5 projects, one per discipline). `banks[d] = min(banks[d] + rpRate[d], B.bankCapWeeks × rpRate[d])`. If `targets[d]` is null or no longer startable: first `nodePriority` id with discipline `d` that is startable for this rival (research.md §4 rules with the rival's `owned/locked`, `world.era`, ahead rule; moonshots excluded), fallback cheapest startable non-moonshot node in `d`. Spend `min(banks[d], cost_r − progress, cost_r / B.minWeeks)`, where
   `cost_r(n) = n.baseCost × R.eraMult[n.era] × (1 + R.k × purchasedCount) × obs_r(n) × ahead(n) × M_r('researchCost')`, `obs_r = 1 − (seen ? arch.obsDiscount : 0) − (copyNeed ? B.copyDiscount : 0)`, `seen` = owned by the player or any other rival, `copyNeed` = needed by an in-flight copy. On completion: `owned[n] = tick`, `purchasedCount++`, apply effects to `unlocked`/`modifiers` (doctrine → lock siblings for this rival only), **`research.observed[n] ??= tick`** (contract), `targets[d] = null`.
   **Victory moonshots (balance lever, off by default):** if `B.moonshotAttemptChance > 0` and `E = 6`, at each plan a rival whose `owned` satisfies a victory moonshot's prereqs may, on `chance(B.moonshotAttemptChance × arch.risk)`, make it `targets[d]` (cost formula above × `M_r('moonshotCost')`). On completion it rolls `min(maxChance, successBase + Σ related bonuses it owns)`. Success → `owned[n] = tick`, `research.observed[n] ??= tick`, log a major alert; from then on **that moonshot no longer grants the player a victory** (research.md §4.5; its effects still apply if the player completes it). Failure → keep `keepFrac` progress and wait `cooldownWeeks`, as for the player.
5. **Products.** Development: `devProgress += dpRate / nDev`; launch when `devProgress ≥ devRequired && tick ≥ readyTick`: `quality = clamp(qualityTarget × (B.execBase + (1 − B.execBase) × min(1, comp)) + M_r('qualityBonus') + normal(0, B.qualityNoise), 1, 100)`, `awareness = K.awarenessMin` (new version: predecessor × `P.migrationFrac`; market's launch buzz, brand and spend do the rest), `freshness = 1`, `stats.launched++`, log. Live (every tick): `dims` via exported `obsFactor` with `M_r('obsolescence')`; `unitCost = Σ comp.unitCost × K.costDecline^(eraF − comp.era) × M_r('unitCost')`; `brand = reputation`, `brandMod = M_r('brandConsumer'/'brandEnterprise')`; `price = basePrice × (priceWarUntil > tick ? 1 − arch.warCut : 1)`, floored at `unitCost × arch.minMarkup` (Blitzscaler `minMarkup 0` → sells below cost); `freshness *= 1 − K.freshDecay` is applied by market; share EMAs from `last.shareBySegment[target]`. Blitzscaler **monetize**: if `shareSlow ≥ B.monetizeShare`, `basePrice += (ref × B.monetizePrice − basePrice) × B.monetizeLerp`. Hosted products re-run `choosePlatform` (host families by owner and host category, market.md §5.7) every `K.rehostWeeks`.
6. **Plan** (`tick ≥ nextPlanTick`; then `nextPlanTick += arch.planWeeks`):
   a. *Lifecycle*: retire live products with `shareSlow < B.retireShare` after 52 weeks or category out of era. New version (dev, same pool, replaces on launch) if the best owned design scores `F ≥ (1 + B.refreshGain) × F_current`; else if `freshness < B.updateFresh`: update = `cash −= devRequired × P.updateFrac × dpPrice`, `freshness += P.updateFreshness`, `quality += P.updateQuality`.
   b. *Enter* if `products < arch.maxProducts` and `nDev < B.maxDevParallel`. For each feasible pool (category unlocked & in era, segment targetable, host available, no own product there):
      `score = spend_{s,c} × catPref_c × segPref_s × (1 + arch.risk × [c.eraFrom = E]) × (1 + arch.marginHunt × max(0, avgPrice/ref − 1)) × (1 − arch.crowdAversion × topShare_{s,c}) × ([(s,c) = playerBest] ? 1 + arch.enterBest × aggr : 1)`;
      pick with `rng.weighted` among the top 3. Design: per slot the owned component maximizing `Σ_d w_d(s) × score_d × obsFactor`; model = first `modelPrefs` entry allowed & unlocked; `qualityTarget = arch.quality`; `basePrice = cat.refPrice[E] × arch.priceMult × (1 + normal(0, B.priceNoise))`; platform = own live host if `arch.ownPlatform`, else `choosePlatform`; `devRequired` = market.md §4.7 formula; `readyTick = tick + B.minDevWeeks`.
   b′. *Rotate into a new category* (M18). A full portfolio must not lock a rival out of a new era's flagship category (before M18 Hardware Titans sat on 8 PCs/consoles/peripherals until era 6 retired the PCs, so no rival smartphone shipped before ~tick 2,600). When b is blocked only by a full portfolio (`products = arch.maxProducts` exactly, so a new version waiting to replace its predecessor defers rotation to the next plan; and `nDev < B.maxDevParallel`): the *rotation categories* are those with `c.kind ∈ B.rotate.kinds` (hardware only), `catPref_c ≥ B.rotate.prefMin`, `c.eraFrom ≥ E − B.rotate.eraLag`, in era, and no own product (live or in development). If some feasible pool (b's rules) is in a rotation category and a *victim* exists, the rival retires the victim (log `retire`) and enters as in b, picking among the top `B.topPools` pools of rotation categories only. Victim = the live product with the lowest `last.revenue + last.feeRevenue` (ties: lower id) among those that are not platforms (`!cat.isPlatform`, so no hosted product loses its host), live ≥ `B.retireMinWeeks`, and not the predecessor of an in-development version. At most one rotation per plan. The rule is symmetric to the player's position (rivals rotate whatever the player does) and only reaches hardware categories the archetype strongly prefers: smartphone (Hardware Titan 1, Fast Follower 0.9) and robotics (Titan, era 6). Software and service kinds were tried and dropped (80-run Hard pass 1, reports/balance-log.md): Incumbents rotated into SaaS in era 5 and their apps filled the AI bot's cloud (its Legacy wins 2 → 10 of 80).
   c. *Strategic reactions* (at most one per plan, in order; each needs its cooldown): **acquisition offer** → **patent suit** → **absorb a threat** (§3.8).
7. **Weekly reactions** (each ≤ 1 rng draw, cooldown-gated):
   - **Price war**: a live product whose pool contains a player product with higher share, and either `shareFast < shareSlow × (1 − B.warDrop)` or player price ≤ `price × (1 − B.undercut)`; requires `runway ≥ B.warMinRunway`; `chance(arch.priceWar × aggr)` → `priceWarUntil = tick + B.warWeeks`, log alert (no event), `stats.priceWars++`.
   - **Poach**: if the player has non-founder staff with `skill ≥ B.poachMinSkill`: `chance(B.poachBase × arch.poach × aggr × M('poachChance'))` → target = `rng.weighted` over the top `B.poachPool` by skill, weight `skill × (1 − loyalty/100) × max(0.2, 1.3 − salary/mkt)` (`mkt` from economy's exported `marketSalary`); queue `star_poached` (params rival, employee, `amount = mkt × (B.poachOffer + 0.15 × (comp − 1))`).
   - **Copy** (`arch.copy > 0`): for each player live product with target share ≥ `B.hitShare`, live ≥ `B.hitMinWeeks`, not yet copied by this rival: `chance(arch.copy × aggr)` → dev product with `copyOf`, same category/segment/model (if unlocked), player's components where owned (missing unlocking nodes become `targets` with `copyNeed`), `qualityTarget = min(95, player.quality × B.copyQuality)`, `basePrice = player.price × arch.copyPriceMult`, `readyTick = tick + round(B.copyWeeks / (M('rivalCopySpeed') × comp))`; `stats.copies++`.
8. **Strategic reaction details.** *Offer to buy the player* (`arch.offer > 0`): player valuation `V_p ∈ [B.offerMinFrac, B.offerMaxFrac] × valuation`, `cash ≥ V_p × (1 + arch.acqPremium)`, `chance(arch.offer × aggr)` → queue `rival_acquisition_offer` (`amount = V_p × (1 + arch.acqPremium)`). *Patent suit* (`arch.patent > 0`): a player live product using a component whose unlocking node `n` has `owned[n] < research.owned[n]` (rival had it first; data index component→node built once per `GameData`) → `chance(arch.patent × aggr)` → queue `patent_suit` (params rival, product, `amount = max(B.suitWeeks × last.revenue, B.suitMin × eraScale(E))`). *Absorb a threat* (`arch.absorb > 0`): another active acquirable rival with `valuation ≤ B.buyCashFrac × cash` and (YoY growth ≥ `B.threatGrowth` or shares a pool with it at ≥ `B.threatShare`) → `chance(arch.absorb × ctx.diff.rivalAggressionMult)` → `absorb`. `absorb(t, buyer)`: `buyer.cash −= t.valuation × (1 + arch_t.acqPremium)`, merge `owned` (doctrine nodes and buyer-locked nodes skipped; `purchasedCount += new`), move products (`ownerId` = buyer; overflow beyond `maxProducts` deleted lowest-revenue first), `t.status = 'acquired'`, `stats.acquisitions++`.
9. **Drift**: `reputation[t] += (arch.rep[t] + B.repShareK × maxShareSlow − reputation[t]) × B.repLerp`; `reputation.consumer −= K.stockoutRep × max(0, market.stockoutEma[id] − K.stockoutTolerance)`; `grudge *= 1 − B.grudgeDecay`; `rpBoost *= 1 − B.rpBoostDecay`; `valuation = valuationOf({ revenueEma, revQ, investorRep: reputation.investor, netMargin, cash, debt: 0, techs: purchasedCount, liveProducts }, E, world.macro.valuation, balance).fundamental` (finance.md §3 7d).
10. **Entrants** (global, once, when `tick === world.eraStartTick`): `n = min(B.entrantsPerEra, rivalCount + B.extraAlive − active)`, plus enough to restore `active ≥ rivalCount − 1`. Archetype `rng.weighted(B.entrantWeights[E])`; cash as setup; owned = walk `nodePriority` taking nodes with `era < E` whose prereqs are already owned until `arch.headStart + B.entrantTechFrac × eligible` are taken; one live product in its best pool at `quality = arch.quality × 0.9`, awareness and capacity as setup × `B.entrantFrac`; unused name.

**Grudge** (toward the player, capped 100): `+B.grudge.undercut` when a war trigger fires, `.poach` when the player poaches from it, `.declineOffer`, `.winSuit` when the player wins a suit, `.overtake` when a player product passes its share in a pool. **Perf**: per rival per tick O(products + player products + 5); planning O(pools ≈ 90) every 13–26 weeks; ≤ 6 rng draws per rival-tick. Budget: rivals step ≤ 25 ms of the 0.5 s game.

## 4. Player actions
| Action | Inputs | Validation | Effects / cost |
|---|---|---|---|
| `poachFromRival` | rivalId, role | rival active; `staff.length < cap`; cash ≥ fee; per-rival cooldown `B.playerPoach.cooldown` | Creates a Candidate (`skill = B.playerPoach.skill + normal(0, 5)`, `askSalary = mkt × B.playerPoach.premium`, expires in 2 weeks); headhunter fee `feeWeeks × askSalary` paid now even if never hired; rival `rpBoost −= 0.05`, `grudge += B.grudge.poach`. |
| `acquireRival` | see finance.md | | |
| Event responses | `star_poached`, `patent_suit`, `rival_acquisition_offer`, `distressed_rival_sale` | events-eras.md | |

## 5. Tuning knobs (`BALANCE.rivals`)
```ts
emaAlpha: 0.077, shareFastA: 0.25, shareSlowA: 0.03, costOverhead: 1.25, aggBrooks: 0.6, overheadFrac: 0.15,
refRp: [2, 7, 40, 225, 1000, 4800], refDp: [40, 80, 200, 700, 2300, 7500], refStartFrac: 0.4,
refShare: 0.05, scaleExp: 0.35, scaleMin: 0.4, scaleMax: 2.5,
cutRunwayWeeks: 26, minAusterity: 0.3, raiseRunway: 26, raiseWeeks: 78, distressRunway: 8, fireSaleMult: 0.6, bankruptWeeks: 8,
bankCapWeeks: 26, minWeeks: 4, copyDiscount: 0.4, minDevWeeks: 13, maxDevParallel: 2,
execBase: 0.85, qualityNoise: 4, priceNoise: 0.05, refreshGain: 0.2, updateFresh: 0.4, retireShare: 0.01,
monetizeShare: 0.35, monetizePrice: 1.0, monetizeLerp: 0.02,
warDrop: 0.25, undercut: 0.1, warWeeks: 26, warCooldown: 52, warMinRunway: 26,
poachBase: 0.004, poachMinSkill: 70, poachPool: 5, poachOffer: 1.4, poachCooldown: 26, poachRpGain: 0.002, rpBoostDecay: 0.02,
hitShare: 0.2, hitMinWeeks: 8, copyWeeks: 26, copyQuality: 0.9, copyCooldown: 26,
suitWeeks: 13, suitMin: 20_000, suitCooldown: 52, offerMinFrac: 0.02, offerMaxFrac: 0.4, offerCooldown: 104,
buyCashFrac: 0.5, threatGrowth: 0.4, threatShare: 0.15, absorbCooldown: 104,
bestShareMin: 0.25, grudgeRef: 50, grudgeDecay: 0.01,
grudge: { undercut: 5, poach: 15, declineOffer: 20, winSuit: 10, overtake: 5 }, repLerp: 0.01, repShareK: 30,
entrantsPerEra: 1, extraAlive: 1, entrantTechFrac: 0.5, entrantFrac: 0.5,
capHeadroom: 1.1, capGrowth: 0.03, capShrink: 0.01, capMinShare: 0.0005, capChannelMult: 1.2,
rotate: { prefMin: 0.9, eraLag: 1, kinds: ['hardware'] },   // M18 §3.6 b′: new-category rotation at a full portfolio
moonshotAttemptChance: 0,   // lever for the AI path: > 0 lets rivals race for victory moonshots in era 6
entrantWeights: [ /* per era Record<RivalArchetype, number>; e.g. era 3 {blitzscaler: 3, openCollective: 2, fastFollower: 2, hardwareTitan: 1, incumbent: 0} */ ],
extraArchetypeWeights: { incumbent: 0, fastFollower: 2, blitzscaler: 2, openCollective: 1, hardwareTitan: 1 },
playerPoach: { feeWeeks: 8, premium: 1.5, skill: 72, cooldown: 26 },
arch: {   // startCash in 1978 $ (× eraScale × rivalCashMult); disc Σ = 1; rep = drift anchors
  incumbent:      { startCapShare: .06, capSpeed: .7, startAwareness: .4, sovX: .25,
                    risk: .2, rdX: 1.2, devX: 1.0, salesX: 2.0, mktRevFrac: .05, opexRevFrac: .5,  paidRpFrac: 1,  quality: 70, priceMult: 1.15, copyPriceMult: 1,  minMarkup: 1.4,  maxProducts: 10, planWeeks: 26, obsDiscount: .25, headStart: 6, startCash: 2e6,
                    warCut: .2,  priceWar: .3, poach: 1.0, copy: 0,   patent: .25, offer: .3, absorb: .6, enterBest: 1.0, crowdAversion: .2, marginHunt: 0,  ownPlatform: true,  raiseChance: 0,   acqPremium: .4, acquirable: true,
                    disc: { hardware: .3, software: .3, networking: .2, data: .1, design: .1 }, rep: { consumer: 50, enterprise: 70, investor: 60 } },
  fastFollower:   { startCapShare: .008, capSpeed: 1.2, startAwareness: .1, sovX: .15,
                    risk: .4, rdX: 0.8, devX: 1.3, salesX: 1.0, mktRevFrac: .08, opexRevFrac: .4,  paidRpFrac: 1,  quality: 60, priceMult: 0.9,  copyPriceMult: .8, minMarkup: 1.15, maxProducts: 8,  planWeeks: 13, obsDiscount: .4,  headStart: 2, startCash: 1e5,
                    warCut: .15, priceWar: .5, poach: .6,  copy: .35, patent: 0,   offer: 0,  absorb: 0,  enterBest: 2.0, crowdAversion: 0,  marginHunt: .3, ownPlatform: false, raiseChance: .02, acqPremium: .2, acquirable: true, /* disc, rep */ },
  blitzscaler:    { startCapShare: .01, capSpeed: 3, startAwareness: .15, sovX: .6,
                    risk: .9, rdX: 0.6, devX: 1.2, salesX: 1.0, mktRevFrac: .7,  opexRevFrac: .5,  paidRpFrac: 1,  quality: 55, priceMult: 0.6,  copyPriceMult: .7, minMarkup: 0,    maxProducts: 6,  planWeeks: 13, obsDiscount: .25, headStart: 2, startCash: 3e5,
                    warCut: .25, priceWar: .6, poach: 1.2, copy: .1,  patent: 0,   offer: 0,  absorb: 0,  enterBest: 1.5, crowdAversion: 0,  marginHunt: .5, ownPlatform: false, raiseChance: .05, acqPremium: .1, acquirable: true },
  openCollective: { startCapShare: .008, capSpeed: .8, startAwareness: .15, sovX: .03,
                    risk: .3, rdX: 0.9, devX: 0.8, salesX: 0.2, mktRevFrac: .02, opexRevFrac: .3,  paidRpFrac: .3, quality: 55, priceMult: 0.15, copyPriceMult: .2, minMarkup: 1.0,  maxProducts: 6,  planWeeks: 26, obsDiscount: .25, headStart: 3, startCash: 2e4,
                    warCut: 0,   priceWar: 0,  poach: .4,  copy: .15, patent: 0,   offer: 0,  absorb: 0,  enterBest: .5,  crowdAversion: 0,  marginHunt: 1.0, ownPlatform: false, raiseChance: 0,  acqPremium: 0,  acquirable: false },
  hardwareTitan:  { startCapShare: .02, capSpeed: 1, startAwareness: .25, sovX: .25,
                    risk: .5, rdX: 1.0, devX: 1.0, salesX: 1.0, mktRevFrac: .1,  opexRevFrac: .35, paidRpFrac: 1,  quality: 80, priceMult: 1.3,  copyPriceMult: 1,  minMarkup: 1.5,  maxProducts: 8,  planWeeks: 26, obsDiscount: .2,  headStart: 4, startCash: 5e5,
                    warCut: .1,  priceWar: .1, poach: .8,  copy: 0,   patent: .4,  offer: .2, absorb: .3, enterBest: .8,  crowdAversion: .3, marginHunt: 0,  ownPlatform: true,  raiseChance: 0,   acqPremium: .5, acquirable: true },
},
```
**Difficulty** (`DIFFICULTY[level]`, new fields marked *): `rivalCount`* 4 / 5 / 5 / 6 (story/normal/hard/brutal); `rivalCompetence`* 0.8 / 1 / 1.15 / 1.3 (RP, DP, launch quality, copy speed); `rivalCashMult`* 0.7 / 1 / 1.2 / 1.5; `rivalAggressionMult` 0.7 / 1 / 1.25 / 1.5 (all reaction chances).
**Archetype identity** (content `nodePriority` doctrine stance; `categoryPrefs`): Incumbent — Proprietary Moat, Five Nines, Enterprise Sales, Premium; enterprise/government/smb, b2b categories; slow, rich, buys threats, sues. Fast Follower — Open Source, Move Fast, Mass Market, Commodity Parts; follows whatever pool the player leads. Blitzscaler — Move Fast, Blitzscale, Freemium-First, Data Maximalism; consumer software/services, sells at a loss, raises VC, dies in recessions or monetizes after winning. Open Collective — Open Source, Sustainable Pace, Open Platform, Privacy First; os/dev_tools/browser/cloud_infra/foundation_model at ~0.15× ref; cannot be bought, never sues. Hardware Titan — Vertical Integration, Proprietary Moat, Custom Silicon, Walled Garden, Premium; hardware + own platforms.

## 6. Interactions
**Reads**: `market.segments/segmentShares` (and pool sizes for share-of-voice budgets and the capacity floor), `market.stockoutEma[rivalId]`, own products' `last.demand/fill/revenue`, live player products (`last`, price, quality, componentIds, launchedTick); `research.owned/observed`, player `mod()` (`rivalCopySpeed`, `poachChance`); `company.staff` (+ economy `marketSalary`); `world.era/eraProgress/eraStartTick/macro.valuation`; `research.unlocked.features` (distress offers); tech tree, components, categories, segments; finance `valuationOf` and player valuation. **Writes**: `rivals`; `research.observed` (first-owner tick, never overwritten); `events.queue` (`star_poached`, `patent_suit`, `rival_acquisition_offer`, `distressed_rival_sale`, with `EventParams`); `log`; `nextId` (product ids). Market consumes live `RivalProduct`s as `MarketProduct`s (fees paid to/from the player's platforms happen there), their `marketingBudget`/`awareness`, and `rival.capacity` as the rival's single fulfillment cap (§5.6b). With `moonshotAttemptChance > 0`, a rival-owned victory moonshot is read by research (§4.5) and victory (moonshot path) to deny that path to the player. Finance's `acquireRival` sets `status = 'acquired'`, `acquiredBy = 'player'`. World counts rival discoveries through `research.observed`.

## 7. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Undercut to trigger a price war, then raise once the rival cuts | War runs a fixed 26 wk regardless; grudge +5 raises every future reaction chance; your margin pays too. |
| Never ship a hit to avoid the Fast Follower | That *is* the cost. Hits are copied in ~26 wk (19 with Open Source); counter by refreshing (updates/new versions) or Proprietary Moat (×0.6 copy speed, costs hiring ×1.2 and locks Open Source). |
| Buy every rival early to empty the market | Premiums, acquired techs raise your `purchasedCount` (all future research dearer), integration debt and morale hit (finance.md), antitrust block at 70% share, Open Collective can't be bought, entrants each era. |
| Farm fire sales of dying Blitzscalers | Needs cash at the worst time (recessions); one offer per rival; otherwise an Incumbent absorbs it and grows. |
| Serial poaching of rival stars | 8-week fee paid upfront, 1.5× salary, grudge +15 → retaliation (poaching, wars, suits); 26-wk cooldown per rival. |
| Pure fast-follow on observed techs | You own nodes later than rivals → their patent suits on those components. |
| Out-wait a rival's stockout: lead a pool it can't serve | Rival capacity chases its own demand EMA (3%/wk; Blitzscaler 9%/wk), so the window is months, not years; your own capacity has the same lag and payroll cost. |
| Hide in a niche no rival targets | `enterBest` pulls rivals into your top pool once you lead it with ≥ 25% share; Fast Follower doubles down there. |

## 8. Test cases
1. **Rivals-only 1,000 ticks** (fixed seed, one rival per archetype, inert player): every archetype has `stats.launched ≥ 1`; ≥ 3 distinct categories live across rivals; each rival's `owned` grows; `research.observed` non-empty and every entry ≤ the owning rival's `owned` tick.
2. **Determinism & perf**: same seed twice → identical `rivals`; 3,500 ticks with 6 rivals (rivals step + market) < 100 ms in Node.
3. **Priority research**: `nodePriority [A, B]`, A startable → `targets[A.discipline] = A`; on completion `research.observed[A]` set once (a later rival doesn't overwrite it); completing a doctrine locks siblings for that rival only (player can still queue them).
4. **Rival cost**: base 30, era 3, `purchasedCount` 10, seen, Fast Follower → `30 × 16 × 1.4 × 0.6 = 403.2`; with `copyNeed` → `× 0.2 / 0.6` ⇒ 134.4.
5. **Copy timing**: player product at share 0.25 for 8 weeks, forced `chance` → FF copy `readyTick = tick + 26` (M = 1, comp = 1); Open Source (×1.4) → +19; Hard (comp 1.15) → +23; copy price = 0.8 × player price; never launches before `readyTick`.
6. **Price war**: forced trigger → `price = basePrice × (1 − warCut)` for exactly 26 ticks, then restored; cooldown blocks a second war for 52 weeks; no war when `runway < 26`.
7. **Poach weighting**: employees (skill 85, loyalty 10, 0.9× mkt) vs (85, 90, 1.2×) → weights ratio ≥ 5; founder never targeted; event queued with rival/employee/amount params.
8. **Death & absorption**: Blitzscaler with `macro.valuation = 0.5` and cash < 0 for 8 weeks; an Incumbent with cash → status `acquired`, products' `ownerId` = Incumbent; without a buyer → `dead`, products absent from the market view next tick, observed entries kept.
9. **Austerity**: runway 13 wk → risk 0.2 spend factor `0.5^0.8 ≈ 0.574`; Blitzscaler (0.9) `0.5^0.1 ≈ 0.933`.
10. **Entrants**: era transition on Normal (count 5) with 2 active rivals → 2 spawned (1 per era + refill to ≥ 4); with 6 active → 0; every entrant node respects prereqs; each entrant has one live product the tick it spawns, with awareness = `0.5 × arch.startAwareness` and capacity = `0.5 ×` its setup capacity.
11. **Capacity & awareness ramp**: `demandEma = 1,000,000`, `capacity = 500,000`, `aust = 1` → next tick `capacity = 518,000` (capSpeed 1), `554,000` (Blitzscaler 3), `512,600` (Incumbent 0.7); `capacity = 2,000,000` → `1,991,000` (shrink 1%); never below `0.0005 × Σ size / 52`; `spend.fulfillment` rises monotonically with capacity. A rival product launched in a pool with no marketing has awareness `K.awarenessMin` and share < 0.1% for its first week; with demand above `capacity`, Σ realized rival revenue ≤ capacity and `market.stockoutEma[rivalId]` rises.
12. **Moonshot lever**: default `moonshotAttemptChance = 0` → 1,000 era-6 ticks, no rival `targets` or `owned` contain a victory moonshot. Set to 1 with forced success → rival owns `ai_agi` and `research.observed.ai_agi` is set; the player then completes `ai_agi` → its effects apply, `victoryMoonshot` is not set and no Moonshot victory fires (other moonshots still can).
13. **New-category rotation** (§3.6 b′): a Hardware Titan at `maxProducts` live PCs/peripherals in era 4 that owns `hw_smartphone` → after one plan it has a smartphone in development, its lowest-revenue non-platform product is gone and the product count is unchanged; with `rotate.prefMin` above its smartphone pref, with `rotate.kinds` not listing `hardware`, or when every live product is a platform or younger than `retireMinWeeks`, nothing is retired and no smartphone is started; a rival that already has a smartphone does not rotate.
14. **Priority lists** (M18): the Hardware Titan and Fast Follower lists put `hw_touch_glass`, `nw_cellular_data`, `hw_smartphone` right after `hw_lowpower_soc` (the phone's networking prereq used to sit behind `nw_broadband_edge` and `nw_own_the_metal`, on a 10% networking budget).

## 9. Rivals screen clarity (M23, display only)
Owner feedback: poaching reorders the list with no explanation, and rival values look huge. No rules change (the rules hash stays); knobs live in `ALERTS.rivals` (`src/data/balance.ts`, outside `BALANCE`).
1. **Sort.** A "Sort by" control: Threat (default, the order of `rivalList`), Value, Revenue (highest first) or Name (A to Z); active rivals first, dead and acquired last. `sortRivalViews(list, key)` is a pure selector; the choice is kept in the rivals UI store and localStorage. A one-line note names the order and, for Threat, its three parts (overlap with your live products + grudge + archetype hostility, §5).
2. **Poach preview.** `poachThreatPreview(state, rivalId)` returns the grudge before/after (`balance.rivals.grudge.poach`, capped at `grudgeMax`), the threat parts and level before/after, and the threat rank before/after. The poach panel shows it permanently and the confirm box repeats it.
3. **Position markers.** The UI keeps a snapshot of the order and figures the player last saw (UI store, never sim state). When the list differs from it, the row gets an up/down marker with the main cause: the largest change among grudge, overlap and hostility (e.g. "threat +0.07 from grudge (you poached their staff)", the poach being remembered in the UI store), the sorted figure for Value/Revenue, or "overtaken by X" for rows pushed down without a change of their own. Markers last `markerWeeks` weeks and clear when the player leaves the screen.
4. **Valuation breakdown.** `rivalValuationParts(state, rivalId)` rebuilds the inputs of `valuationOf` the rivals system uses (revenue EMA, `revQ`, investor reputation, margin `(revenue - cogs - spend) / revenue`, cash, debt 0, techs, live products, macro) and returns yearly revenue, each factor, the multiple, the revenue value, the floor, the basis (revenue/floor/minimum), cash, debt, the fundamental and the ratio to your company value. Its fundamental equals `RivalState.valuation` (unit-tested over a played game). The value tooltip lists it; each row says "N x you". A note explains values are a multiple of yearly revenue plus cash, so established rivals with products are worth far more than a pre-revenue startup.
5. **You.** A reference line shows your own company value above the list.
