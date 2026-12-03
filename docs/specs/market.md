# Spec: Products & Market (M3)

Binding: `docs/specs/architecture.md`. Uses `economy.md` (`dpByProduct`, `qpByProduct`, `functions`, `debtRatio`, `unitSize`, reputation, data/compute) and `research.md` (`unlocked.*`, `M(key)`, `BusinessModel`). Numbers: `BALANCE.products.*` (development) and `BALANCE.market.*`. Era arrays indexed `[era-1]`; `eraF = world.era + world.eraProgress` (0..1 progress through the current era, provided by world).

## 1. Purpose
Pillars: **A living market** (segments drift, components obsolesce, rivals share the same logit) and **Decisions with tradeoffs** (rush vs polish, price vs share, business model lock-in, hosting on someone else's platform vs building your own). Player decision: *what to build, for whom, at what price and model, and when to refresh or abandon it.*

## 2. Content types (`src/data/`)
```ts
type FeatureDim = 'performance' | 'usability' | 'capability' | 'reliability' | 'connectivity'
                | 'media' | 'security' | 'intelligence' | 'portability';

interface ProductCategory {
  id: string; name: string; eraFrom: number; eraTo: number | null;   // sellable while eraFrom ≤ era ≤ eraTo
  kind: 'hardware' | 'software' | 'service';
  businessModels: BusinessModel[];          // allowed (still needs unlockBusinessModel)
  isPlatform: boolean; platformBaseFee: number;  // fee share taken from hosted third-party revenue
  hostCategories: string[];                 // must run on a live product of one of these ([] = standalone)
  slots: { id: string; required: boolean }[];
  baseDP: number;                           // dev points, in units of its eraFrom
  refPrice: [number, number, number, number, number, number]; // $ one-time, or $/user-year (sub/freemium/ads)
  lifespanWeeks: number;                    // replacement cycle (installed-base decay)
  computePerKUser: number;                  // CU per 1,000 users/installs (service & hosted); 0 = none
  dataPerKUser: number;                     // data points per 1,000 users per week
  netRef: [number, number, number, number, number, number];   // installed base that gives ln(2) network bonus
  b2b: boolean;                             // sales power & enterprise brand apply
}
interface Component {
  id: string; name: string; slot: string; categories: string[]; era: number;
  scores: Partial<Record<FeatureDim, number>>;   // 0..10 at its era of origin
  difficulty: number;                            // DP in units of its era
  unitCost: number;                              // $ per unit at origin era (hardware only; else 0)
}
interface SegmentEra {
  size: number; growth: number;              // annual $ at era start; annual growth within era
  categoryMix: Record<string, number>;       // categoryId → fraction of size (Σ ≤ 1)
  priceSensitivity: number;                  // βP
  featureWeights: Record<FeatureDim, number>;// Σ = 1
  qualityWeight: number; brandWeight: number; brandTrack: 'consumer' | 'enterprise';
  outsideUtility: number;                    // U0: utility of "buy nothing"
}
interface Segment { id: string; name: string; requiresUnlock: boolean; eras: SegmentEra[] /* length 6 */ }
```
Categories (content-author minimum, ~24): kit_computer(1–2), hobby_software(1–2, on kit/pc), pc(2–5), os(1–6, platform), dev_tools(1–6), office_suite(2–5), business_db(2–6, b2b), game(1–6, on os/console/smartphone), console(2–6, platform), peripheral(1–4), network_gear(3–6, b2b), browser(3–5, platform), search(3–6), ecommerce(3–6), smartphone(4–6, platform), app_store(4–6, platform, on smartphone), mobile_app(4–6, on app_store), social_network(4–6), ad_network(4–6, platform for ad-funded apps), saas_app(5–6, on cloud_infra), cloud_infra(5–6, platform, b2b), foundation_model(6, platform), ai_app(6, on foundation_model), robotics(6). Segments (9): hobbyist, home, students, smb, enterprise, government(requiresUnlock), developers, gamers, creators.
**Money scale** (validator: Σ segment `size` at each era start within ±20%): `[5e9, 1.5e11, 6e11, 1.5e12, 3e12, 6e12]` $/yr. A $2T valuation needs ~$0.4–0.6T revenue (finance multiple ~4–5×), i.e. ≈ 8–10% of era-6 world spend — only a company dominating several segments gets there.

## 3. State
```ts
type Stage = 'development' | 'launch' | 'growth' | 'maturity' | 'decline' | 'retired';
type DevMode = 'rush' | 'normal' | 'polish';

interface ProductState {
  id: string; name: string; categoryId: string; componentIds: string[];   // one per slot
  qualityTarget: number;               // 10..100
  price: number;                       // $ (one-time/licensing) or $/user-year
  businessModel: BusinessModel; targetSegmentId: string;
  marketingBudget: number;             // $/week
  platformId: string | null;           // MarketProduct id of host (any owner) or null
  stage: Stage; devMode: DevMode;
  devRequired: number; devProgress: number; qpAccum: number;   // DP / QP
  update: { required: number; progress: number } | null;       // in-flight update
  version: { major: number; minor: number }; predecessorId: string | null;
  techDebtAdded: number;               // lifetime debt this product added (tooltip)
  launchedTick: number | null;
  // live market fields (mirrors MarketProduct):
  quality: number; awareness: number; freshness: number; installedBase: number; users: number;
  last: MarketResult;
}
// The market-side shape. Player products map into it each tick; rivals store theirs in this shape.
interface MarketProduct {
  id: string; ownerId: string;                  // 'player' | rival id
  categoryId: string; targetSegmentId: string;
  dims: Record<FeatureDim, number>;             // obsolescence-adjusted this tick
  quality: number; price: number; businessModel: BusinessModel; platformId: string | null;
  marketingBudget: number; awareness: number; freshness: number;
  installedBase: number; users: number;
  brand: { consumer: number; enterprise: number };   // owner rep (0..100)
  brandMod: { consumer: number; enterprise: number };// owner's M('brandConsumer'/'brandEnterprise')
  salesPower: number; marketingPower: number;        // owner's company functions
  unitCost: number;                                  // $/unit this tick (hardware)
  last: MarketResult;
}
interface MarketResult { units: number; revenue: number; feeRevenue: number; feesPaid: number; cogs: number;
                         shareBySegment: Record<string, number>; computeDemand: number; dataGained: number }
interface MarketState {
  segments: Record<string, { size: number; weeksInEra: number }>;
  segmentShares: Record<string, Record<string, number>>;  // segment → owner → 13-wk revenue share
  legacyShare: Record<string, number>;                    // owner → 13-wk hosted-revenue share on their platforms
}
```

## 4. Development (pipeline step 4, `BALANCE.products`)
For each product with `stage === 'development'` or an in-flight `update`:
1. `n` = engineers assigned; `dp = company.dpByProduct[id] × P.dpPerOut` (already coordination-adjusted by economy).
2. `brooks = max(1, n)^(−P.brooksAlpha × M('brooksOverhead'))` (team of 4 → ×0.71 each, 16 → ×0.50, 64 → ×0.35).
3. `drag = 1 / (1 + P.debtDragK × company.debtRatio)`; `mode = P.modeSpeed[devMode]`.
4. `work = dp × brooks × drag × mode × M('devSpeed')`; `paydown = work × company.debtPaydownFrac`; `progress += work − paydown`; `techDebt −= paydown × P.paydownRate × M('debtPaydown')`.
5. `debt = (work − paydown) × P.debtPerDP × P.modeDebt[devMode] × M('techDebtGain')`; `techDebt += debt; techDebtAdded += debt`.
6. `qpAccum += company.qpByProduct[id] × P.dpPerOut`.
7. **Required DP** (set at design, recomputed if design changes, which resets progress by `P.redesignLoss`): `devRequired = (cat.baseDP × P.devEraMult[cat.eraFrom] + Σ comp.difficulty × P.devEraMult[comp.era]) × (P.qualityCostBase + qualityTarget/100)`.
8. **Launch** when `progress ≥ devRequired`: `coverage = min(1, qpAccum / (devRequired × P.designRatio))`; `quality = clamp(qualityTarget × (P.qualityFloor + (1 − P.qualityFloor) × coverage) + P.modeQuality[devMode] + M('qualityBonus') − P.debtQualityK × debtRatio, 1, 100)`; `stage = 'launch'`, `launchedTick = tick`, `freshness = 1`, `awareness = P.launchAwareness`. Launch reputation: `rep[track] += P.launchRep × (quality − poolAvgQuality)/50` (clamped ±5). If `predecessorId`: predecessor → `retired`, transfers `installedBase × P.migrationFrac` and `users × P.migrationFrac`.
9. **Updates** finish: `freshness = min(1, freshness + P.updateFreshness)`, `quality = min(qualityTarget + 10, quality + P.updateQuality)`, `minor++`.
10. **Maintenance debt**: every live product adds `devRequired × P.maintDebtFrac` per week (more live products = more debt; retire to stop).

## 5. Market (pipeline step 5, `BALANCE.market` = `K`)
0. **View**: `mp: MarketProduct[]` = live player products (mapped) + live rival products (stored in this shape by rivals; rivals must compute `dims` with the exported `obsFactor`). Build `hostedCount[platformId]` and `byCategory` indexes in one pass.
1. **Obsolescence**: `dims_d = Σ_c score_{c,d} × obsFactor(c.era)`, `obsFactor(e) = max(K.obsFloor, 1 − K.obsRate × M_owner('obsolescence') × max(0, eraF − e − K.obsGrace))`.
2. **Segments & drift**: `size_s = era.size × (1 + era.growth)^(weeksInEra/52) × world.macroDemand`. All other `SegmentEra` params = `lerp(eras[E], eras[E+1], K.driftBlend × world.eraProgress)` (era 6 uses itself). Pool `(s, c)` spend = `size_s × mix_c`.
3. **Awareness** (per product, once): `x = (marketingBudget × M('marketingEff') + marketingPower × K.mktPowerDollars[E] / ownerLiveProducts) / K.mktRef[E] + K.womWeight × lastTargetShare`; `aTarget = clamp(1 − e^(−x), K.awarenessMin, 1)`; `awareness += (aTarget − awareness) × K.awarenessLerp`; `freshness *= 1 − K.freshDecay`.
4. **Utility** of product p in pool (s, c) (skip if segment `requiresUnlock` and owner lacks it):
   ```
   U = K.betaFeature × F/F_max                       F = Σ_d w_d × dims_d; F_max = best F in pool
     + qualityWeight × quality/100
     + brandWeight × brand[track]/100 + brandMod[track]
     − βP × M('priceSensitivity') × ln(max(effPrice, K.priceFloorFrac × ref) / ref)
     + K.betaFresh × freshness
     + [isPlatform] K.betaNet × M('networkEffect') × ln(1 + (installedBase + users)/netRef[E]) + K.betaEco × ln(1 + hostedCount)
     + [platformId]  K.betaHost × ln(1 + hostBase/hostNetRef[E])          (orphaned host: −K.orphanPenalty)
     + [b2b] K.betaSales × ln(1 + salesPower × M('salesEff') / K.salesRef[E])
     − [target ≠ s] K.offTarget − [ads] K.adNuisance
     − K.betaShortfall × ownerComputeShortfallFrac (service/hosted) − K.betaSupport × ownerSupportOverload
   ```
   `effPrice`: price (oneTime, licensing, subscription), `price × K.freemiumPriceWeight` (freemium), 0 (ads). `ref = cat.refPrice[E]`.
5. **Logit with outside option**: `share_p = a_p·e^{U_p} / (e^{U0} + Σ_q a_q·e^{U_q})` (subtract max U for stability). Cheaper/better products also grow the inside market.
6. **Demand**: potential `Q = poolSpend / (ref × K.baseInsideShare)` (units/yr or users).
   - `oneTime`: `units = Q/52 × share`; `revenue = units × price`.
   - `licensing`: as oneTime, plus `installedBase × price × K.maintenanceRate / 52`.
   - `subscription` / `freemium` / `ads` (user stock, summed over pools): `T = Σ Q × share`; `users += (T − users) × (T > users ? K.adoptRate : K.churnRate × M('churn'))`. Revenue/wk: sub `users × price/52`; freemium `users × K.freemiumConv × price/52`; ads `users × ref × K.adArpuFrac × (1 + K.adDataWeight × log10(1 + ownerData/dataRef)) × M('adRevenue') / 52`.
   - `installedBase = installedBase × (1 − 1/lifespanWeeks) + units`.
7. **Platform fees** (`platformFees` is not a primary model; once unlocked it lets the owner's platform products collect fees): for each product hosted on a platform owned by someone else: `fee = revenue × clamp(cat.platformBaseFee + M_host('platformFee'), 0, K.maxFee)`; host `feeRevenue += fee`, product `feesPaid += fee`. Rivals pick hosts with the shared `choosePlatform`: argmax `(installedBase + users)^K.hostIBExp × (1 − fee)^K.feeElasticity × M_host('platformAttract')`, re-evaluated every `K.rehostWeeks`.
8. **Costs/side effects** (player): `cogs = Σ units × unitCost + feesPaid`, `unitCost = Σ comp.unitCost × K.costDecline^(eraF − comp.era) × M('unitCost')`; `company.revenueLastWeek = Σ revenue + feeRevenue`; `compute.demand = research.computeDemand + Σ (users + installedBase)/1000 × computePerKUser × M('computeNeed')`; `data.amount += Σ users/1000 × dataPerKUser × M('dataGain')`; support `overload = clamp((Σ users + K.ibSupportFrac × Σ IB) / functions.supportCapacity − 1, 0, 1)`, `reputation.consumer −= K.supportRepDrain × overload`; `winsLosses += K.winMorale` when a product's target-pool share first exceeds `K.winShare`, `−= K.flopMorale` when a launch gets < `K.flopShare` after `launchWeeks`.
9. **Victory metrics** (EMA, α = `K.shareEma` ≈ 13 weeks): `segmentShares[s][owner]` = owner revenue in s / total revenue in s; `legacyShare[owner]` = revenue of all products hosted on owner's platforms (own + third-party) / revenue of all products in categories with non-empty `hostCategories`.
10. **Lifecycle labels**: `launch` for `P.launchWeeks`; `growth` while target-share EMA rising; `maturity` otherwise; `decline` when `freshness < P.declineFreshness` or `F/F_max < P.declineRel` in target pool. Lifecycle is emergent (freshness + obsolescence + rivals); updates/new versions restore it.

Perf: ≤ 20 player + ≤ 10 per rival products ≈ 70 × 9 segments ≈ 630 `exp` per tick (~2.2M per game). No per-product sorting; F_max is a single pass per pool. Shares are EMAs, not ring buffers (history keeps sparklines). `dataRef` = `BALANCE.economy.dataRef`.

## 6. Player actions
| Action | Inputs | Validation | Effects / cost |
|---|---|---|---|
| `designProduct` | name, categoryId, componentIds, qualityTarget, price, businessModel, targetSegmentId, marketingBudget, platformId, devMode | category unlocked & in era; one unlocked, category-legal component per required slot; model allowed + unlocked; segment unlocked; `platformId` live product of a `hostCategories` category (required iff non-empty); `qualityTarget` 10–100; `price > 0` unless ads; products < `P.maxProducts` | New product in `development`; cost = team time + debt. |
| `editDesign` | productId, partial design | in development | progress × (1 − `P.redesignLoss`). |
| `setDevMode` | productId, mode | in development or updating | rush: speed ×1.35, debt ×2.5, quality −8; polish: ×0.75, debt ×0.7, +10. |
| `setPrice` | productId, price | live; cooldown `P.priceCooldown` | Subscription raise of r%: lose `users × K.priceRaiseChurn × r` immediately. Business model cannot change (needs `newVersion`). |
| `setMarketing` | productId, $/week | ≥ 0 | Weekly cost; awareness per §5.3 (diminishing via `1 − e^(−x)`). |
| `releaseUpdate` | productId | live, no update in flight | `required = devRequired × P.updateFrac × M('updateCost')`. |
| `newVersion` | productId, design | same category; validations as design | New dev product with `predecessorId`; old keeps selling until launch. |
| `portProduct` | productId, platformId | valid host | Update-sized work, then switches host (new fees/network). |
| `retireProduct` | productId | live | Stops maintenance debt/COGS; users lost; `reputation[track] −= P.retireRep × min(1, users/1e6)`. |

## 7. Tuning knobs
```ts
BALANCE.products = { dpPerOut: 10, brooksAlpha: 0.25, debtDragK: 1.0,
  modeSpeed: {rush: 1.35, normal: 1, polish: 0.75}, modeDebt: {rush: 2.5, normal: 1, polish: 0.7},
  modeQuality: {rush: -8, normal: 0, polish: 10}, debtPerDP: 0.01, paydownRate: 0.08,
  devEraMult: [1, 1.6, 3, 7, 16, 40], qualityCostBase: 0.5, designRatio: 0.15, qualityFloor: 0.6, debtQualityK: 10,
  launchAwareness: 0.05, launchRep: 2, migrationFrac: 0.7, updateFrac: 0.25, updateFreshness: 0.5, updateQuality: 3,
  maintDebtFrac: 0.0005, redesignLoss: 0.3, maxProducts: 20, priceCooldown: 4, launchWeeks: 8,
  declineFreshness: 0.25, declineRel: 0.6, retireRep: 5 }
BALANCE.market = { betaFeature: 3.0, betaFresh: 0.6, freshDecay: 0.01, obsRate: 0.35, obsGrace: 0.5, obsFloor: 0.15,
  driftBlend: 0.5, offTarget: 1.0, adNuisance: 0.4, priceFloorFrac: 0.05, baseInsideShare: 0.5,
  betaNet: 0.5, betaEco: 0.15, betaHost: 0.3, orphanPenalty: 1.0, betaSales: 0.4, salesRef: [5, 10, 20, 50, 120, 300],
  betaShortfall: 1.5, betaSupport: 1.0, awarenessMin: 0.02, awarenessLerp: 0.1,
  mktRef: [2e3, 1e4, 5e4, 2e5, 6e5, 2e6], mktPowerDollars: [500, 1e3, 3e3, 8e3, 2e4, 5e4], womWeight: 3.0,
  adoptRate: 0.04, churnRate: 0.015, maintenanceRate: 0.18, freemiumConv: 0.05, freemiumPriceWeight: 0.3,
  adArpuFrac: 0.5, adDataWeight: 0.3, costDecline: 0.75, maxFee: 0.4, hostIBExp: 0.7, feeElasticity: 2, rehostWeeks: 52,
  ibSupportFrac: 0.2, supportRepDrain: 0.3, priceRaiseChurn: 0.5, shareEma: 0.133,
  winShare: 0.3, winMorale: 3, flopShare: 0.02, flopMorale: 3 }
```
Content-side per-segment ranges (validator): `priceSensitivity` 0.5–3 (government 0.6, enterprise 0.8, developers 1.0, creators 1.2, hobbyist/gamers 1.5, smb 1.6, home 2.0, students 2.5); `qualityWeight` 0.5–2; `brandWeight` 0.3–1.5; `outsideUtility` −1..1.

## 8. Interactions
Reads: `company.dpByProduct/qpByProduct/functions/debtRatio/data/compute.shortfall/reputation`, `research.unlocked` + `M(key)`, `world.era/eraProgress/macroDemand`, rival products. Writes: `company.techDebt, revenueLastWeek, compute.demand, data.amount, reputation (launch/support/retire), winsLosses`; `market.segmentShares/legacyShare` (victory: Dominance, Legacy); per-product `last` (finance P&L, history sparklines, rivals' targeting of your best segment). Finance 7a books `cogs` and Σ `marketingBudget`.

## 9. Strategy archetypes (content & bot targets)
| Archetype → victory | Disciplines | Category path | Segments | Models | Doctrines | Main risk |
|---|---|---|---|---|---|---|
| Hardware vertical → Dominance (also Market Cap) | hardware, design | kit_computer → pc + peripheral → console (+ own os/games) → smartphone + app_store → robotics | hobbyist, home, gamers, creators, students | oneTime, platformFees on own console/phone | Proprietary Moat, Vertical Integration, Premium or Mass Market, Custom Silicon, Walled Garden, Grow Talent, Own the Metal | COGS, obsolescence every era, capital-heavy dev |
| Platform + ads → Legacy | software, networking, design | os → browser → search + ad_network → app_store/social_network → foundation_model (as platform) | home, students, developers, creators | freemium, ads, platformFees | Open Source, Move Fast, Platform Ecosystem, Product-Led Growth, Freemium-First, Data Maximalism, Open Platform, Blitzscale, Commodity Parts | thin early revenue, privacy events, compute bills |
| Enterprise SaaS → Market Cap | software, networking, data | dev_tools → business_db + office_suite (licensing) → network_gear → saas_app + cloud_infra (subscription) → enterprise ai_app | smb, enterprise, government, developers | licensing → subscription | Five Nines, Enterprise Sales Machine, Privacy First, Asset-Light, Bootstrapped, Applied Engineering, Sustainable Pace, Hire Stars | slow sales ramp, salary-heavy, Open Collective price pressure |
| AI moonshot → Moonshot | data, hardware | dev_tools/search (data) → cloud_infra (cash + compute) → foundation_model → ai_app; AGI/Quantum/Fusion | developers, enterprise, creators | subscription, ads (data) | Bell Labs, Hire Stars, Data Maximalism, Own the Metal, Safety-First or Race to Scale, Blitzscale, Custom Silicon | dilution/board, failed roll, compute capex |
Each doctrine appears in ≥1 archetype row (research §8 "Leans"), so every doctrine can be chosen by a winning bot.

## 10. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Price at the floor to grab share | Revenue and margin collapse (hardware sells below COGS); rivals' price-war reactions (rivals spec). |
| Spam many cheap products | `maxProducts`, maintenance debt per live product, marketing power split across products, `offTarget` penalty. |
| Max marketing | `1 − e^(−x)` saturation; spend is weekly cash. |
| Ship once, milk forever | `freshDecay` + obsolescence; decline stage; updates cost DP. |
| Subscription bait-and-switch (cheap, then raise) | `priceRaiseChurn` immediate loss + cooldown. |
| Ads everywhere | `adNuisance`, data liability/privacy events, ARPU < paid price. |
| Walled garden with max fee | `feeElasticity` drives rivals to other hosts → lower legacyShare; antitrust events. |
| Rush everything | Debt drag on all products, morale, outages; quality −8 hurts launch rep. |

## 11. Test cases
1. **Better product gains share**: two identical products in one pool; raise A's quality 50→70 (or one feature dim) → `share_A > share_B`, `share_A` > its baseline, inside share rises.
2. **Cheaper product gains share**: A at 0.8×ref, B at 1.0×ref → `share_A > share_B` and `units_A` up vs baseline; with `βP = 0` shares equal.
3. **Outside option & calibration**: all prices ×3 → Σ inside share falls; with all prices = ref and `U0` tuned so Σ inside share = `baseInsideShare`, Σ one-time revenue = `poolSpend/52` (±1%).
4. **Obsolescence**: era-1 component at `eraF = 3.0` → `obsFactor = 1 − 0.35 × 1.5 = 0.475`; floor 0.15 at large age; an all-era-1 product loses share over 200 ticks vs a static modern rival.
5. **Brooks & modes**: 16 vs 4 equal engineers → speed ratio `16^0.75/4^0.75 ≈ 2.83`; rush finishes sooner with 2.5× debt and −8 quality; polish slower with +10.
6. **Network & fees**: platform with 2× installed base has higher U; hosted third-party revenue R pays `R × fee` to host owner; `legacyShare` counts it.
7. **Subscription stickiness**: a superior rival launch drops subscriber stock at `churnRate`/week (not instantly), while one-time units drop the same tick.
8. **Era drift**: at `eraProgress = 1`, segment weights equal the midpoint of era E and E+1 (`driftBlend` 0.5).
9. **Design validation**: rejects locked component, unallowed/locked model, missing host for hosted category, `maxProducts` exceeded; state unchanged with error.
10. **Determinism & perf**: 70 products × 9 segments, same seed twice → identical `market` slice; 3,500 market-only ticks < 100 ms.
