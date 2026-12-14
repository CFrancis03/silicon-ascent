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
Categories (content-author minimum, ~24; M15 adds `pda`, `security_suite`, `wearable`, 27 in all): kit_computer(1–2), hobby_software(1–2, on kit/pc), pc(2–5), os(1–6, platform), dev_tools(1–6), office_suite(2–5), business_db(2–6, b2b), game(1–6, on os/console/smartphone), console(2–6, platform), peripheral(1–4), network_gear(3–6, b2b), browser(3–5, platform), search(3–6), ecommerce(3–6), smartphone(4–6, platform), app_store(4–6, platform, on smartphone), mobile_app(4–6, on app_store), social_network(4–6), ad_network(4–6, platform for ad-funded apps), saas_app(5–6, on cloud_infra), cloud_infra(5–6, platform, b2b), foundation_model(6, platform), ai_app(6, on foundation_model), robotics(6), pda(3–4, hardware, carved from `pc`), security_suite(3–6, on os, b2b, carved from `business_db` and `os`), wearable(5–6, hardware, on smartphone, carved from `smartphone`). Segments (9): hobbyist, home, students, smb, enterprise, government(requiresUnlock), developers, gamers, creators.
**Money scale** (validator: Σ segment `size` at each era start within ±20% of `[4e7, 1.5e8, 2.5e9, 4e10, 5e11, 2.5e12]` $/yr, and `Σ size × (1 + growth)^eraYears` within ±30% of the next era's start; implied growth ≈ 21 / 33 / 32 / 29 / 18 %/yr for eras 1–5, ≈ 4.5 %/yr in era 6 → ≈ $6T by 2045). Early eras model the market addressable by companies like yours (micro → PC → web), not all of IT. World spend is a **demand ceiling, not income**: revenue is gated by per-product awareness (§5.3) and by company fulfillment capacity (§5.6b). Calibration (§5.11): a garage nets ≈ $1–5k/week; a strong company holds ≈ 2–6% of world spend in eras 1–4; a dominant, heavily staffed one reaches ≈ $0.4–0.6T revenue (≈ 10–15% of world spend) only in era 6, which is what the $2T Market Cap victory needs at a ~4.5× multiple.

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
  launchedTick: number | null;                       // launch buzz (§5.3)
  last: MarketResult;
}
interface MarketResult { units: number; revenue: number; feeRevenue: number; feesPaid: number; cogs: number;
                         demand: number;             // unconstrained weekly revenue = fulfillment load (§5.6b)
                         fill: number;               // 0..1 share of demand actually served
                         shareBySegment: Record<string, number>; computeDemand: number; dataGained: number }
type Channel = 'ops' | 'sales' | 'support';
interface MarketState {
  segments: Record<string, { size: number; weeksInEra: number }>;
  segmentShares: Record<string, Record<string, number>>;  // segment → owner → 13-wk revenue share (realized revenue)
  legacyShare: Record<string, number>;                    // owner → 13-wk hosted-revenue share on their platforms
  stockoutEma: Record<string, number>;                    // owner → EMA of unfilled demand fraction (§5.8)
  capacity: Record<Channel, { cap: number; load: number; fill: number }>;   // player, this tick (UI tooltips)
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
8. **Launch** when `progress ≥ devRequired`: `coverage = min(1, qpAccum / (devRequired × P.designRatio))`; `quality = clamp(qualityTarget × (P.qualityFloor + (1 − P.qualityFloor) × coverage) + P.modeQuality[devMode] + M('qualityBonus') − P.debtQualityK × debtRatio, 1, 100)`; `stage = 'launch'`, `launchedTick = tick`, `freshness = 1`, `awareness = predecessor ? predecessor.awareness × P.migrationFrac : K.awarenessMin` (launch buzz, §5.3, does the rest). Launch reputation: `rep[track] += P.launchRep × (quality − poolAvgQuality)/50` (clamped ±5). If `predecessorId`: predecessor → `retired`, transfers `installedBase × P.migrationFrac` and `users × P.migrationFrac`.
9. **Updates** finish: `freshness = min(1, freshness + P.updateFreshness)`, `quality = min(qualityTarget + 10, quality + P.updateQuality)`, `minor++`.
10. **Maintenance debt**: every live product adds `devRequired × P.maintDebtFrac` per week (more live products = more debt; retire to stop).

## 5. Market (pipeline step 5, `BALANCE.market` = `K`)
0. **View**: `mp: MarketProduct[]` = live player products (mapped) + live rival products (stored in this shape by rivals; rivals must compute `dims` with the exported `obsFactor`). Build `hostedCount[platformId]` and `byCategory` indexes in one pass.
1. **Obsolescence**: `dims_d = Σ_c score_{c,d} × obsFactor(c.era)`, `obsFactor(e) = max(K.obsFloor, 1 − K.obsRate × M_owner('obsolescence') × max(0, eraF − e − K.obsGrace))`.
2. **Segments & drift**: `size_s = era.size × (1 + era.growth)^(weeksInEra/52) × world.macroDemand`. All other `SegmentEra` params = `lerp(eras[E], eras[E+1], K.driftBlend × world.eraProgress)` (era 6 uses itself). Pool `(s, c)` spend = `size_s × mix_c`.
3. **Awareness** (per product, a 0–1 stock = how much of the market even considers it). With `poolWeekly = size_s × mix_c / 52` of the target pool:
   ```
   sov  = (marketingBudget × M('marketingEff') + marketingPower × K.mktPowerDollars[E] / ownerLiveProducts) / (K.sovRef × poolWeekly)
   buzz = K.launchBuzz × quality/100 × (1 + brand[track]/100) × max(0, 1 − (tick − launchedTick) / K.buzzWeeks)
   x    = K.wSpend × sov + K.wBrand × (brand[track]/100)² + K.wWom × lastTargetShare + buzz
   awareness = clamp(awareness + K.awareGain × (1 − awareness) × (1 − e^(−x)) − K.awareDecay × awareness, K.awarenessMin, 1)
   ```
   Share of voice is relative to the pool's size, so the same budget buys far less awareness in a bigger market. Steady state `a* = g·G / (g·G + d)`, `G = 1 − e^(−x)`: an unknown garage (consumer rep 15, no spend) ≈ 0.003; $150/wk in an era-1 kit pool (≈ $160k/wk) ≈ 0.05; `sov` 0.1 ≈ 0.32; an incumbent (rep 70, `sov` 0.3) ≈ 0.57. Without spend, awareness halves in ≈ 35 weeks (`ln 2 / awareDecay`) down to its brand/word-of-mouth floor. `freshness *= 1 − K.freshDecay`.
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
   ```
   `effPrice`: price (oneTime, licensing, subscription), `price × K.freemiumPriceWeight` (freemium), 0 (ads). `ref = cat.refPrice[E]`. (Support overload and compute shortfall no longer enter utility; they cap fulfillment in §5.6b.)
5. **Logit with awareness as consideration**: `share_p = a_p·e^{U_p} / (K.awarenessRef·e^{U0} + Σ_q a_q·e^{U_q})` with `a_p` = awareness (subtract max U for stability). Share scales linearly with awareness while a product is small; a product nobody has heard of sells nothing however good it is. `awarenessRef` keeps the outside option calibrated at typical awareness (test 3). Cheaper/better/better-known products also grow the inside market.
6. **Demand** (unconstrained): potential `Q = poolSpend / (ref × K.baseInsideShare)` (units/yr or users).
   - `oneTime`: desired `units = Q/52 × share`; `licensing`: same, plus maintenance `installedBase × price × K.maintenanceRate / 52` (not capacity-gated).
   - `subscription` / `freemium` / `ads` (user stock, summed over pools): target `T = Σ Q × share`. Revenue per user-week `rpu`: sub `price/52`; freemium `K.freemiumConv × price/52`; ads `ref × K.adArpuFrac × (1 + K.adDataWeight × log10(1 + ownerData/dataRef)) × M('adRevenue') / 52`.
   - **Load** `last.demand` = desired weekly revenue: `units × price` (one-time/licensing new sales) or `T × rpu` (user stock).
6b. **Fulfillment capacity** (one O(n) pass per owner; capacity in **weekly revenue dollars**, so raising prices can't multiply output). Channel per product: `ops` if `cat.kind = 'hardware'`; `support` for subscription/freemium/ads; `sales` for other `b2b` products (one-time/licensing deals); `ops` for consumer one-time/licensing software, with load × `K.softLoad` (boxes/downloads are light).
   - Player: `cap_ch = (K.founderCap + company.functions[ch]) × K.capPerOut[E] × K.channelMult[ch] × Mcap_ch`, `Mcap = { ops: M('opsCapacity'), sales: M('salesEff'), support: M('supportCapacity') }`. `functions` are economy's raw out-units (headcount × skill × morale × `unitSize` × `eraProd`); `founderCap` is founder hustle, so a garage sells something before its first Ops/Sales/Support hire.
   - Rival: one aggregate `rival.capacity` ($/wk) for all its products (rivals.md §3.2).
   - `fill_ch = min(1, cap_ch / max(1, Σ load_ch))`. User-stock products with `computePerKUser > 0` use `min(fill_support, 1 − ownerComputeShortfallFrac)` (player only; rivals' compute is inside their capacity).
   - Realized: `units = desired × fill`; user stock: `T_eff = T × fill`, `users += (T_eff − users) × (T_eff > users ? K.adoptRate : K.churnRate × M('churn'))`; revenue: `units × price` (+ maintenance), or `users × rpu`. **Unfilled demand is lost**, never redistributed to competitors (keeps it O(n); a stockout is a gift to nobody but costs you reputation, §5.8).
   - `last.fill = fill`; `fulfillCost = realized revenue × K.fulfillCost[ch]` (logistics, commissions, support tooling) goes into `cogs`.
   - **Fulfilment contracts** (M27, `midlate-game.md` §3, player only): from `K.contracts.minEra`, `cap_ch = inHouse_ch + contract_ch`, where the contracted part ramps toward `company.contracts[ch].target` and is clamped to `K.contracts.maxMult × inHouse_ch`. In-house capacity is used first; the share of a channel's realized sales that contracts carry pays `K.contracts.fee[ch]` (in `cogs`), and the retainer (`contract × K.contracts.retainer`) is opex (`burn.contracts`).
   - `installedBase = installedBase × (1 − 1/lifespanWeeks) + units` (realized).
7. **Platform fees** (`platformFees` is not a primary model; once unlocked it lets the owner's platform products collect fees): for each product hosted on a platform owned by someone else: `fee = revenue × clamp(cat.platformBaseFee + M_host('platformFee'), 0, K.maxFee)`; host `feeRevenue += fee`, product `feesPaid += fee`. Rivals pick hosts with the shared `choosePlatform` (M16, host families): live hosts are grouped by **(owner, host category)**, a *platform family* (e.g. all of one owner's consoles); the family with the highest `(Σ_family (installedBase + users))^K.hostIBExp × (1 − fee)^K.feeElasticity × M_host('platformAttract')` wins, and the product hosts on that family's member with the largest `installedBase + users` (ties: first in candidate order, player products first, then rivals in order). Re-evaluated every `K.rehostWeeks`. Before M16 the argmax was per product, so an owner that split its base across several SKUs lost third-party software to a single-SKU incumbent even with a larger total base.
8. **Costs/side effects** (all owners unless noted): `cogs = Σ units × unitCost + feesPaid + fulfillCost`, `unitCost = Σ comp.unitCost × K.costDecline^(eraF − comp.era) × M('unitCost')`. **Stockouts/outages**: `unfilled_o = 1 − Σ realized / max(1, Σ demand)` over the owner's products; `stockoutEma[o] += K.stockoutAlpha × (unfilled_o − stockoutEma[o])`; player `reputation.consumer −= K.stockoutRep × max(0, stockoutEma − K.stockoutTolerance)` per week (rivals apply the same in rivals.md §3.9). Player only: `company.revenueLastWeek = Σ revenue + feeRevenue`; `compute.demand = research.computeDemand + Σ (T + installedBase)/1000 × computePerKUser × M('computeNeed')` (desired `T`, so the shortfall shows the compute you are missing); `data.amount += Σ users/1000 × dataPerKUser × M('dataGain')`; `market.capacity` written for tooltips; `winsLosses += K.winMorale` when a product's target-pool share first exceeds `K.winShare`, `−= K.flopMorale` when a launch gets < `K.flopShare` after `launchWeeks`.
9. **Victory metrics** (EMA, α = `K.shareEma` ≈ 13 weeks): `segmentShares[s][owner]` = owner revenue in s / total revenue in s; `legacyShare[owner]` = revenue of all products hosted on owner's platforms (own + third-party) / revenue of all products in categories with non-empty `hostCategories`.
10. **Lifecycle labels**: `launch` for `P.launchWeeks`; `growth` while target-share EMA rising; `maturity` otherwise; `decline` when `freshness < P.declineFreshness` or `F/F_max < P.declineRel` in target pool. Lifecycle is emergent (freshness + obsolescence + rivals); updates/new versions restore it.
11. **Worked money examples** (calibration targets for M6; skill-50 staff, `out` per Employee object = `unitSize × eraProd`; burn = salaries + rent + other opex per economy.md; capacity is a ceiling, and revenue also needs demand):

| Era · year | Company (Employee objects; fulfillment staff) | Capacity $/wk ops / sales / support | Burn $/wk | Revenue at full fill | Notes |
|---|---|---|---|---|---|
| 1 · 1980 | Garage: founder + 1 engineer; founder hustle only | 6.0k / 9.0k / 7.2k | 440 (+150 marketing) | **$6.0k** = 10 kit computers ($600, unit cost $350) → profit **≈ $1.7k/wk**; at $700 ≈ $2.2k | Awareness ≈ 0.047 after a year of $150/wk → demand ≈ 13.7 units/wk > 10 → capacity binds. With no Ops/Sales/Support hire it plateaus here. One Ops hire (+$240/wk) adds $12k/wk capacity. |
| 1 · 1984 | Small Office, 12: 4 eng, 1 designer, 3 ops, 1 sales, 1 support, 1 mgr | 42k / 27k / 21.6k | ≈ 4.2k (+3k mkt) | ≈ $50k (≈ 2% of world) | Profit ≈ $16k/wk (hardware ~58% COGS). |
| 2 · 1990 | Office Floor, 40: 8 ops, 5 sales, 3 support | 194k / 188k / 95k | ≈ 25k | ≤ $0.48M (≈ 4% of world) | Needs awareness ≈ 0.2–0.3 in its pools: `sov` 0.05–0.1 ≈ $10–25k/wk marketing. |
| 3 · 2000 | HQ, 120 (`unitSize` 2): 15 ops, 15 sales, 10 support | 2.4M / 3.6M / 1.9M | ≈ 0.23M | ≤ $7.8M (≈ 4%) | Hosted products start needing compute in era 4. |
| 4 · 2010 | Campus, 300 (`unitSize` 5): 40 / 40 / 40 | 45M / 68M / 54M | ≈ 1.9M | ≤ $167M (≈ 6%) | |
| 5 · 2020 | Campus, 400 (`unitSize` 12): 60 / 60 / 60 | 0.49B / 0.73B / 0.59B | ≈ 7.4M + compute | ≤ $1.8B ≈ $94B/yr (≈ 8%) | |
| 6 · 2035 | Campus, 400 (`unitSize` 30): 67 / 67 / 66 | 3.0B / 4.5B / 3.6B | ≈ 22M + compute | ≤ $11.1B ≈ **$0.58T/yr** (≈ 15% of world) | Half the campus in fulfillment, plus dominant demand in several segments: the Market Cap path. |

Burn falls from ~5–10% of capacity revenue in eras 1–2 to ~0.2% in era 6. Late-game scarcity comes from headcount caps, share-of-voice marketing, COGS and fulfillment costs, compute and M&A, not from salaries (M6 should watch this).

Perf: ≤ 20 player + ≤ 10 per rival products ≈ 70 × 9 segments ≈ 630 `exp` per tick (~2.2M per game). No per-product sorting; F_max is a single pass per pool. Shares are EMAs, not ring buffers (history keeps sparklines). `dataRef` = `BALANCE.economy.dataRef`.

## 6. Player actions
| Action | Inputs | Validation | Effects / cost |
|---|---|---|---|
| `designProduct` | name, categoryId, componentIds, qualityTarget, price, businessModel, targetSegmentId, marketingBudget, platformId, devMode | category unlocked & in era; one unlocked, category-legal component per required slot; model allowed + unlocked; segment unlocked; `platformId` live product of a `hostCategories` category (required iff non-empty); `qualityTarget` 10–100; `price > 0` unless ads; products < `P.maxProducts` | New product in `development`; cost = team time + debt. |
| `editDesign` | productId, partial design | in development | progress × (1 − `P.redesignLoss`). |
| `setDevMode` | productId, mode | in development or updating | rush: speed ×1.35, debt ×2.5, quality −8; polish: ×0.75, debt ×0.7, +10. |
| `setPrice` | productId, price | live; cooldown `P.priceCooldown` | Subscription raise of r%: lose `users × K.priceRaiseChurn × r` immediately. Business model cannot change (needs `newVersion`). |
| `setMarketing` | productId, $/week | ≥ 0 | Weekly cost; awareness per §5.3 (share of voice relative to the target pool's size, diminishing via `1 − e^(−x)`, decays when cut). |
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
  launchRep: 2, migrationFrac: 0.7, updateFrac: 0.25, updateFreshness: 0.5, updateQuality: 3,
  maintDebtFrac: 0.0005, redesignLoss: 0.3, maxProducts: 20, priceCooldown: 4, launchWeeks: 8,
  declineFreshness: 0.25, declineRel: 0.6, retireRep: 5 }
BALANCE.market = { betaFeature: 3.0, betaFresh: 0.6, freshDecay: 0.01, obsRate: 0.35, obsGrace: 0.5, obsFloor: 0.15,
  driftBlend: 0.5, offTarget: 1.0, adNuisance: 0.4, priceFloorFrac: 0.05, baseInsideShare: 0.5,
  betaNet: 0.5, betaEco: 0.15, betaHost: 0.3, orphanPenalty: 1.0, betaSales: 0.4, salesRef: [5, 10, 20, 50, 120, 300],
  // awareness (§5.3, §5.5)
  awarenessMin: 0.001, awarenessRef: 0.3, awareGain: 0.1, awareDecay: 0.02, sovRef: 0.1,
  wSpend: 1.0, wBrand: 0.03, wWom: 0.5, launchBuzz: 0.05, buzzWeeks: 13,
  mktPowerDollars: [500, 1e3, 3e3, 8e3, 2e4, 5e4],
  // fulfillment capacity (§5.6b) — $ of weekly revenue per out-unit
  capPerOut: [12e3, 2e4, 6e4, 1.5e5, 4e5, 7.5e5], channelMult: { ops: 1, sales: 1.5, support: 1.2 }, founderCap: 0.5,
  softLoad: 0.3, fulfillCost: { ops: 0.04, sales: 0.08, support: 0.04 },
  stockoutAlpha: 0.05, stockoutTolerance: 0.3, stockoutRep: 0.05,
  adoptRate: 0.04, churnRate: 0.015, maintenanceRate: 0.18, freemiumConv: 0.05, freemiumPriceWeight: 0.3,
  adArpuFrac: 0.5, adDataWeight: 0.3, costDecline: 0.75, maxFee: 0.4, hostIBExp: 0.7, feeElasticity: 2, rehostWeeks: 52,
  priceRaiseChurn: 0.5, shareEma: 0.133,
  winShare: 0.3, winMorale: 3, flopShare: 0.02, flopMorale: 3 }
// removed by the money-scale amendment: products.launchAwareness, market.awarenessLerp, mktRef, womWeight,
// betaShortfall, betaSupport, ibSupportFrac, supportRepDrain (economy.usersPerSupport moves here as capPerOut/channelMult)
```
Content-side per-segment ranges (validator): `priceSensitivity` 0.5–3 (government 0.6, enterprise 0.8, developers 1.0, creators 1.2, hobbyist/gamers 1.5, smb 1.6, home 2.0, students 2.5); `qualityWeight` 0.5–2; `brandWeight` 0.3–1.5; `outsideUtility` −1..1.

## 8. Interactions
Reads: `company.dpByProduct/qpByProduct/functions/debtRatio/data/compute.shortfall/reputation`, `research.unlocked` + `M(key)` (incl. `opsCapacity`, `supportCapacity`, `salesEff`), `world.era/eraProgress/macroDemand`, rival products and `rivals[i].capacity`. Writes: `company.techDebt, revenueLastWeek, compute.demand, data.amount, reputation (launch/stockout/retire), winsLosses`; `market.segmentShares/legacyShare` (victory: Dominance, Legacy; realized revenue), `market.stockoutEma/capacity`; per-product `last` incl. `demand`/`fill` (finance P&L, rivals' capacity planning and targeting of your best segment, history). Finance 7a books `cogs` (incl. fulfillment cost) and Σ `marketingBudget`.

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
| Capacity-bound, so raise the price 5× | Capacity is in revenue dollars, so revenue can't exceed it; only the COGS share is saved, while share, word of mouth and segment share (victory) fall. |
| A tiny share of a huge market as free money | Awareness starts near 0.003, and share of voice is measured against the pool's size; even with demand, revenue stops at founder-hustle capacity until you hire Ops/Sales/Support. |
| Hire fulfillment far ahead of demand | Idle salaries and office rent; capacity without awareness sells nothing. |
| Ignore chronic stockouts | Unfilled demand goes to nobody, and consumer reputation drains while unfilled demand stays above 30% (brand → awareness → demand). |

## 11. Test cases
1. **Better product gains share**: two identical products in one pool; raise A's quality 50→70 (or one feature dim) → `share_A > share_B`, `share_A` > its baseline, inside share rises.
2. **Cheaper product gains share**: A at 0.8×ref, B at 1.0×ref → `share_A > share_B` and `units_A` up vs baseline; with `βP = 0` shares equal.
3. **Outside option & calibration**: all prices ×3 → Σ inside share falls; with all prices = ref, every awareness = `awarenessRef`, infinite capacity and `U0` tuned so Σ inside share = `baseInsideShare`, Σ one-time revenue = `poolSpend/52` (±1%).
4. **Obsolescence**: era-1 component at `eraF = 3.0` → `obsFactor = 1 − 0.35 × 1.5 = 0.475`; floor 0.15 at large age; an all-era-1 product loses share over 200 ticks vs a static modern rival.
5. **Brooks & modes**: 16 vs 4 equal engineers → speed ratio `16^0.75/4^0.75 ≈ 2.83`; rush finishes sooner with 2.5× debt and −8 quality; polish slower with +10.
6. **Network & fees**: platform with 2× installed base has higher U; hosted third-party revenue R pays `R × fee` to host owner; `legacyShare` counts it.
7. **Subscription stickiness**: a superior rival launch drops subscriber stock at `churnRate`/week (not instantly), while one-time units drop the same tick.
8. **Era drift**: at `eraProgress = 1`, segment weights equal the midpoint of era E and E+1 (`driftBlend` 0.5).
9. **Design validation**: rejects locked component, unallowed/locked model, missing host for hosted category, `maxProducts` exceeded; state unchanged with error.
10. **Determinism & perf**: 70 products × 9 segments, same seed twice → identical `market` slice; 3,500 market-only ticks < 100 ms.
11. **Awareness dynamics**: a new product (consumer rep 15, $0 marketing, buzz off) stays < 0.005 for 52 weeks and its share is < 1% next to three rivals at 0.3. With constant `sov` 0.1 and no brand or word of mouth it converges to `0.1·G/(0.1·G + 0.02)`, `G = 1 − e^(−0.1)` ≈ 0.322 (±0.01 after 300 ticks). Stopping spend from 0.32 roughly halves it in 35 ± 3 weeks. For a small product, doubling awareness doubles its share (±2%). The same budget gives lower `sov` in a pool twice as large.
12. **Capacity gate & garage economics**: era-1 garage (founder hustle only) → `cap.ops = 0.5 × 12,000 = 6,000`. Demand $8.2k → realized revenue exactly $6,000 and `fill ≈ 0.732`; two ops-channel products share one `fill`. A rival's realized sales are identical whether the player's fill is 1 or 0.5 (no redistribution). Seeded integration run, founder + 1 engineer, kit computer at ref, $150/wk marketing: mean weekly profit over weeks 52–104 is in [$1k, $5k]. Without Ops/Sales/Support hires, revenue in years 3–4 stays ≤ $6k/wk; adding 2 Ops raises it.
13. **Channels & compute**: hardware → ops, b2b licensing → sales, subscription/freemium/ads → support, consumer boxed software → ops at 0.3 load. A hosted service with `computeShortfallFrac` 0.4 gets `fill ≤ 0.6` and users converge to `T × fill` at the adopt/churn rates. Licensing maintenance revenue is never capacity-gated. `M('opsCapacity') = 1.2` raises `cap.ops` by exactly 20%.
14. **Stockout penalty**: fill 0.5 for 100 weeks → `stockoutEma → 0.5` and consumer reputation drops by `Σ 0.05 × max(0, ema − 0.3)` (≈ 0.63 total by week 100 with reputation drift disabled, ±0.05). Fill ≥ 0.7 throughout → no penalty. Rivals' EMAs are tracked separately.
15. **Host families (`choosePlatform`)**: owner A has two consoles with base 60 and 50, owner B one console with 100 → A's family (110) wins and the pick is A's 60 SKU; with B at 120 → B's console. A's phone (base 200) does not add to A's console family when the hosted category only allows consoles; when both categories are allowed, A-phone (200) and A-console (110) are separate families. A fee on A's family that makes `110^0.7 × (1 − fee)^2` fall below `100^0.7` sends the pick to B. No live host → null.
