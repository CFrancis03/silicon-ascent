# Spec: Market screen redesign (M11)

Binding: `docs/RELEASE_PLAN.md` M11, `docs/specs/market.md` (the market model this screen explains), M9 shared components (`DataTable`, `Tabs`, `Collapsible`, `TrendChart`, `BarChart`, portalled `Tooltip`/`Breakdown`). This is a UI spec: no new game rules, no balance changes. The only sim work is the `history.market` slice (sim-engineer, in progress) and one read-only selector (§6).

## 1. Purpose
Pillars: **Readable depth** and **A living market**. Today the screen is a wall of 9 cards with 150–350 numbers late game and no history. The new screen answers three questions, in this order, and every number on it serves one of them:

1. **Where am I winning or losing?** Your share per segment, its trend, who leads, and a badge.
2. **Where is the money?** Segment size × growth × the share you don't have yet.
3. **What does each segment want, and how do my products compare?** Ranked buyer wants, your best product against the best rival product, and one line saying why you are behind.

Anything else (pool spend, exact weights, utility terms, price sensitivity values, capacity detail) lives in a tooltip, the detail panel or a collapsed tab.

Play-test target (from the plan): a player can say which segment to target within 10 seconds of opening the tab.

## 2. Layout at 1280×720

```
┌ Market ── The Network Era [■■■■■□□□□□] ─────────────────────────────────────────────────┐
│ HEADLINE: You lead 2 of 9 segments, but you are losing ground in Home Users.             │
│           Enterprise is growing fastest and you have no product there.                   │
├──────────────────────────────────────────────┬───────────────────────────────────────────┤
│ SEGMENT TABLE (scrolls: .mk-table-body)       │ SEGMENT DETAIL (scrolls: .mk-detail-body) │
│ Segment | Size/yr | Growth | Your share |     │ Enterprise · your revenue $1.2M/wk        │
│ Trend | Leader | Yours | Status               │ WHY: Too few buyers know your product...  │
│ 9 rows                                        │ [pool chips] [Share|Money] [Recent|All]   │
│                                               │ share-over-time chart                     │
│                                               │ What buyers want (ranked bars + arrows)   │
│                                               │ You vs best rival (paired bars)           │
├──────────────────────────────────────────────┴───────────────────────────────────────────┤
│ [Capacity ⚠] [Revenue mix]   ← collapsed tab bar; one tab body opens below (.mk-tab-body) │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

- Screen root is a CSS grid: `grid-template-rows: auto auto minmax(0,1fr) auto`, columns for the middle row `minmax(560px,3fr) minmax(380px,2fr)`. No fixed heights except the tab bar (36px).
- **Only three elements scroll**, each internally: `.mk-table-body` (sticky header row), `.mk-detail-body`, `.mk-tab-body`. The document never scrolls (M9 rule; Playwright check).
- At 1280 the main area is about 1064×668 after nav and top bar. Header 32px, headline ≤ 2 lines (≤ 56px), tab bar 36px; the middle row gets ≈ 530px. 9 rows × 32px + 32px header = 320px, so the table never scrolls with 9 segments; the detail panel may.
- When a tab is open its body takes `min(40% of main height, 320px)`, and the middle row shrinks (still `minmax(0,1fr)`).
- 1024–1279 (compact nav): same layout with the extra width going to the table. Below 1366 the Leader column truncates with an ellipsis (full name in tooltip).

## 3. Data sources (real fields)

| Need | Source |
|---|---|
| Segment list, size ($/yr), weekly spend, growth (annual, this era), targetable, pools with every product's pool share, owner revenue shares | `segmentOverview(game)` → `SegmentSummary` (`size`, `weeklySpend`, `growth`, `targetable`, `categories[].products[].share`, `ownerShares`) |
| Your share in a segment | `game.market.segmentShares[segId]['player'] ?? 0` (13-week EMA of realized revenue share; the same number the Dominance victory uses). Exposed as `ownerShares` |
| Feature weights now | `segmentViews(game)` → `SegmentView.fw` (FEATURE_DIMS order), `betaP`, `qW`, `bW`, `track` |
| Era drift | `segmentDrift(game)` → `features[].{now,target,delta,moving}`, `priceSensitivity`, `qualityWeight`, `brandWeight`, `towardEra` |
| Pool comparison, utility terms, awareness, fill | new selector `segmentDetail` (§6), built on `buildMarketView` + `poolBreakdown` + `utilityParts` |
| History (trend, chart, revenue by segment) | `game.history.market` (§4) |
| Buildable | `game.research.unlocked.categories`, category `eraFrom ≤ world.era ≤ eraTo`, `SegmentView.cats` |
| Lock reason | segment `requiresUnlock` and not in `research.unlocked.segments`; the unlocking node is the tech node whose effects include `segment(<id>)` (today: `ds_accessibility` → government) |
| Era name and progress | `gameData.eras[era-1].name`, `world.eraProgress`, `world.eraHistory` (for "era began N weeks ago") |
| Capacity tab | `capacityUtilization(game)` (unchanged) |
| Revenue mix tab | `revenueBreakdown(game)` (unchanged) + latest `history.market` player revenue per segment |
| Player products in a segment | live `game.products` with `targetSegmentId === segId` or `last.shareBySegment[segId] ≥ MUI.productInSegmentMinShare` |

## 4. `history.market` contract (UI side)
The sim-engineer owns the type and the save v3 migration. This screen needs these semantics; if names differ when it lands, the UI maps them, it does not change them.

```ts
interface MarketHistory {
  /** Tick of each sample, oldest first. Weekly for the newest 104 samples, every 4th week before that. */
  ticks: number[];
  /** segment id → arrays aligned with `ticks`. */
  segments: Record<string, {
    size: number[];                    // segment size, annual $, at the sample
    playerRevenue: number[];           // player's realized revenue in the segment, $/week (excl. platform fees)
    shares: Record<string, number[]>;  // ownerId → market.segmentShares[seg][owner] at the sample (0 when absent)
  }>;
}
```
- `Σ_seg playerRevenue[i]` should equal the player's product revenue that week (not platform fees). Test owned by sim-engineer.
- A new owner (rival founded later) gets a series padded with 0 for earlier samples. Owners that never reached 1% share may be dropped to save space; the UI treats a missing owner as 0.
- Helper (UI, `src/ui/screens/market/history.ts`): `shareAt(hist, seg, owner, ticksAgo)` returns the sample at `tick − ticksAgo` or the nearest older one, or `null` if history is shorter.

## 5. Elements

All thresholds below are named constants in **`src/ui/screens/market/constants.ts`** as `MUI` (UI-only; they do not change sim results or the balance fingerprint, so they stay out of `balance.ts`). The one exception is the lead threshold, which reuses `BALANCE.victory.score.leadMinShare` so "you lead" means the same thing on this screen and in the score.

```ts
export const MUI = {
  leadMinShare: BALANCE.victory.score.leadMinShare, // 0.30
  trendWeeks: 13, trendMinBase: 0.02, trendAbs: 0.03, trendRel: 0.25,
  oppHorizonYears: 5, oppLeaderWeight: 0.5, oppMaxBadges: 2, oppMinFracOfTotal: 0.10,
  productInSegmentMinShare: 0.01,
  sparkWeeks: 26, chartRecentWeeks: 104, chartMaxRivals: 3,
  eraNewsWeeks: 8,
  wantsMinWeight: 0.05, wantsMax: 6,
  whyMinGap: 0.10, priceSimilarBand: 0.10,
  growthFast: 0.25, growthSteady: 0.10,
  buyerLevels: { price: [1.0, 2.0], quality: [0.8, 1.4], brand: [0.5, 1.0] }, // [low ≤, high ≥]
  capacityWarnUtil: 0.85,          // CAPACITY_ALERT_UTIL (1) in alerts.ts stays the "over" line
  numberBudget: 40,
} as const;
```

### 5.1 Header
"Market", then the era name (`The Network Era`) and a thin progress bar for `world.eraProgress`. No digits. Tooltip: "{p}% through the era. Buyer tastes drift toward {next era name} as it goes." Replaces today's "N active rivals | era E, P% through".

### 5.2 Headline (plain language)
A pure function `marketHeadline(input): HeadlineSentence[]` in `src/ui/screens/market/headline.ts`. Input: the table rows (§5.3, including badges), live and in-development player products, `world.era`, ticks since the last `eraHistory` entry. Output: exactly two sentences, a **position** sentence then a **money** sentence. Each segment name in a sentence is a button that selects that row. At most 3 numbers in total.

Position sentence, first rule that applies:
| # | Condition | Copy |
|---|---|---|
| P1 | No live product, none in development | "You have nothing on sale yet." |
| P2 | No live product, ≥ 1 in development | "Your first product is in development, aimed at {target segment}." |
| P3 | You lead L ≥ 1 segments (badge Leader) | "You lead {L} of {N} segments." With any Losing ground row: "You lead {L} of {N} segments, but you are losing ground in {worst}." |
| P4 | Live products, lead none | "You lead no segment. Your best is {seg} at {share}." If that row is Losing ground: "…at {share}, and it is slipping." |

`N` = number of targetable segments. `worst` = the Losing ground row with the largest absolute 13-week share drop. `best` = highest `myShare`, ties by size.

Money sentence, first rule that applies:
| # | Condition | Copy |
|---|---|---|
| M0 | An era began ≤ `eraNewsWeeks` ago (and not at game start) | "{Era name} began: segment sizes and buyer tastes have shifted." |
| M1 | No targetable segment is buildable | "No market is open to you yet. Unlock a product category on the Tech Tree." |
| M2 | Top Opportunity row has no product of yours | "{Seg} is growing fastest and you have no product there." if its growth is the highest of all targetable segments, else "{Seg} is the biggest opening, and you have no product there." |
| M3 | Top Opportunity row has your product | "{Seg} has the most room left: you hold {share} of it." |
| M4 | No Opportunity row | "No clear opening right now. Fix the segments you are losing first." If none are losing: "No clear opening right now. New categories on the Tech Tree reach more buyers." |

Edge cases: all segments locked or unbuildable → P1 + M1. Start of game (tick 0, no history) → P1 + M2 (opportunity works without history). No rivals yet → rules unchanged (the leader can be you). The headline is recomputed every tick but only re-rendered when its text changes (no flicker at 4×).

### 5.3 Segment overview table
Built on `DataTable`, one row per segment in `gameData.segments` (9 today), row click or ↑/↓ selects it.

| Column | Shows | Format | Sort key | Tooltip (`Breakdown`) |
|---|---|---|---|---|
| Segment | name, lock icon if locked | text | name | brand track, price sensitivity word (§5.5) |
| Size /yr | `size` | `fmtMoney` | size | annual, weekly spend, top 3 pools by spend with $/wk |
| Growth | `growth` | `+21%` (sign, 0 dp) | growth | "Annual growth this era". If ≥ 52 weekly samples: "Last 52 weeks: {Δsize%}" from history |
| Your share | `myShare` | `fmtPct(…,0)`; `<1%` if 0 < s < 0.005; `—` if 0 | myShare | your rank among owners, top 3 owners with shares, 13-week change, "Dominance counts this number: {need}% in {n} segments" (from `BALANCE.victory.dominance`) |
| Trend | sparkline of `myShare`, last `sparkWeeks` samples | `TrendChart` mini, no digits, `aria-hidden` + text alternative | 13-week change | 13-week change in points |
| Leader | owner with the top `ownerShares` entry: "You", rival name, or "No sales yet" | text | leader's share | all owners ≥ 1% with shares; click a rival name → Rivals screen with that rival selected |
| Yours | one pip per player product in the segment (§3), max 3 pips then "+" | pips, no digits | count | product names, pool and pool share each |
| Status | one badge (§5.4) | word badge | badge priority | the rule that fired, with its numbers |

- **Default sort:** Size /yr descending. **Locked rows always sort last**, whatever the sort column. Ties break by `gameData.segments` order, so rows don't jump week to week.
- **Default selection** when the screen opens: last selected this session; else the first row (in display order) with a badge, by priority Losing ground > Opportunity > Leader; else the first row.
- Locked rows are dimmed (opacity 0.55), show Size and Growth, `—` for share, no trend, Status "Locked". They stay selectable.
- Your rows (where you lead) get a left accent bar in your colour; nothing else is coloured per row.

### 5.4 Status badges (one per row)
Let `s` = myShare now, `s13` = myShare `trendWeeks` ago from history (null if history is shorter), `Δ = s − s13`, `top` = largest rival share in `ownerShares`.

Evaluated in this priority order; the first match wins:
1. **Locked** (muted): `!targetable`.
2. **Losing ground** (bad): `s13 !== null && s13 ≥ trendMinBase && Δ ≤ −max(trendAbs, trendRel × s13)`.
3. **Leader** (good): you are first in `ownerShares` and `s ≥ leadMinShare`.
4. **Gaining** (good, outline): `s13 !== null && s ≥ trendMinBase && Δ ≥ max(trendAbs, trendRel × s13)`.
5. **Opportunity** (accent): row is in the opportunity set below.
6. **Can't build yet** (muted): targetable but no category in `SegmentView.cats` is unlocked and sellable this era.
7. none.

**Opportunity set.** Eligible rows: targetable, buildable, not Leader, not Losing ground.
```
headroom = size × (1 + growth)^oppHorizonYears × (1 − s) × (1 − oppLeaderWeight × top)
```
Annual dollars you don't have yet, five years out (a 5-year horizon so fast growth can beat sheer size; owner decision 2026-12-05), discounted when one rival already owns the segment (a rival at 80% share multiplies headroom by 0.6). The badge goes to the top `oppMaxBadges` eligible rows by headroom whose headroom is ≥ `oppMinFracOfTotal` × Σ headroom of eligible rows. Badge tooltip: "About {fmtMoney(headroom)}/yr of spend you don't have yet in five years. Leader {name} holds {top%}."

### 5.5 Segment detail panel (right)
Shows the selected segment. Top to bottom (the most useful line first, so it is visible without scrolling):

1. **Header:** segment name; "Your revenue {fmtMoney(latest playerRevenue)}/wk" (from history, `—` if none). Leader name as a link. 1 number.
2. **Why line** (§5.7). 0–1 numbers.
3. **Pool chips:** one chip per category the segment buys (`SegmentView.cats`, by mix desc): name, a dot if you have a product in it, dimmed if you can't build it. Selecting a chip sets the pool for items 2 and 6. Default pool: the largest-spend pool with a live product of yours; else the largest buildable pool; else the largest pool. Chip tooltip: pool $/wk and mix %.
4. **Share over time** (`TrendChart`): lines for You (accent, thicker), the top `chartMaxRivals` rivals by current share (stable palette colour per rival index), and "Others" (sum of the rest, grey). Range chips "Recent" (last `chartRecentWeeks` weeks, default) and "All time" (whole history, 4-week spacing beyond 104). Mode chips "Share" (default) and "Money": Money shows segment size as a faint area (right axis, $/yr) and your revenue as a line ($/wk). Vertical dashed lines at era starts (`eraHistory`) labelled with the era name on hover. **No axis numbers**; end-of-line labels for You and the leader only (2 numbers). Hover readout (date, each series) is a tooltip. Empty history: "History starts recording this week."
5. **What buyers want:** horizontal bars of the segment's feature weights `fw`, ranked high to low, only weights ≥ `wantsMinWeight`, at most `wantsMax`. Each bar has a drift arrow (▲/▼) when `segmentDrift.features[d].moving`, and a hollow tick on the bar at `target`. No digits. Bar tooltip: "{dim}: weight {now} (rank k). By the end of this era: {target}, drifting toward {towardEra name} tastes." Under the bars, three word chips from `betaP`, `qW`, `bW` against `buyerLevels`:
   - Price: "Shops on price" (≥ 2.0) / "Price matters" / "Pays for quality" (≤ 1.0)
   - Quality: "Quality matters a lot" (≥ 1.4) / "Quality matters" / "Quality matters little" (≤ 0.8)
   - Brand: "Buys {consumer|enterprise} brands" (≥ 1.0) / "Brand matters some" / "Ignores brand" (≤ 0.5)
   Each chip has an arrow when that parameter is `moving`, and a tooltip with the exact value now → target.
6. **You vs best rival** (in the selected pool): for each feature listed in item 5, two thin bars (you, rival) of the obsolescence-adjusted feature score `dims[d]`, scaled to the best product in the pool on that feature. Then three rows: Quality (0–100 bar), Awareness (0–1 bar), Price chip "cheaper" / "similar" / "pricier" (effective price within ±`priceSimilarBand` = similar). No digits; every bar has a tooltip with both values. Column headers name the products ("Cobalt OS 2.0" vs "Acme Windows 3"), with a link to your product on the Products screen.
   - No product of yours in the pool: your column reads "No product here" with a "Design one" button (opens the designer with category and target segment preset) when the pool is buildable.
   - No rival product in the pool: rival column reads "No rival sells this here yet."

**Locked or unbuildable segment:** items 1, 4 and 5 still show (you can study it before entering). Items 2, 3 and 6 are replaced by "How to get in":
- Locked: "Research {node name} ({discipline}) to sell to {segment}." + "Show on Tech Tree" (opens Tech Tree with the node selected and set as path target).
- Can't build yet: up to 2 categories this segment buys, each with the cheapest node that unlocks it by `pathTo` total cost: "{Category}: research {node name}." + "Show on Tech Tree".

### 5.6 What moves off the main view
| Today on the cards | Now |
|---|---|
| Feature weight values (`fw-list`) | bar lengths; values in bar tooltips |
| Drift arrows with dim names | arrows on the wants bars; values in tooltips |
| Price sensitivity value, brand track | buyer chips; values in tooltips |
| Every product's share in every pool | detail chart (owners), Leader and Yours tooltips, You vs rival |
| Pool $/wk and mix % | Size tooltip, pool chip tooltip |
| "Revenue share: A 40%, B 30%…" | Leader tooltip and the chart |
| Capacity and revenue panels at the top | collapsed tabs (§5.8) |

### 5.7 "Why you're losing" line
From `segmentDetail` (§6) for the selected pool. `mine` = your product with the highest pool share; `rival` = the non-player product with the highest pool share. The log share gap splits exactly into utility terms plus awareness and capacity:

```
ln(share_mine / share_rival) ≈ Σ_terms gap[t]
gap.features  = Δ parts.feature        gap.quality  = Δ parts.quality     gap.brand = Δ parts.brand
gap.price     = Δ parts.price          gap.freshness = Δ parts.fresh
gap.platform  = Δ (network + ecosystem + host)                            gap.sales = Δ parts.sales
gap.offTarget = Δ parts.offTarget      gap.ads = Δ parts.ads
gap.awareness = ln(awareness_mine / awareness_rival)
gap.capacity  = ln(max(fill_mine, 0.01) / max(fill_rival, 0.01))         (fill = last.fill)
Δx = x_mine − x_rival
```

Rules (first that applies):
1. Not buildable / locked: see §5.5 "How to get in" (no why line).
2. No product of yours in the pool: "You have no product in {pool}. {Rival product} leads it." (or "Nobody sells {pool} here yet.").
3. No rival product: "No rival sells {pool} here yet. Your share is limited by {weakest term vs the outside option}." Weakest term: the smallest of `parts.feature, quality, brand, price, fresh` and `ln(awareness / awarenessRef)`; copy as in the table below without the rival name.
4. `Σ gap ≥ 0`: "You lead {pool} here. Your biggest edge over {rival}: {term phrase of the largest gap}."
5. `min gap > −whyMinGap`: "You and {rival} are close. No single cause."
6. Otherwise name the most negative term:

| Term | Copy (≤ 140 chars, ends with an action) |
|---|---|
| features | "{Rival} has better {dim}, and buyers here rank it #{k}. Research or redesign for {dim}." (`dim` = argmax of `w_d × (dims_rival − dims_mine)`; 1 number) |
| quality | "{Rival} is higher quality. Polish the next version or release an update." |
| brand | "{Rival owner} has the stronger {consumer/enterprise} reputation here." |
| price | "You are too expensive for these buyers next to {Rival}." |
| freshness | "Your product is going stale. Release an update." |
| platform | "{Rival}'s platform is bigger, and buyers value that." |
| sales | "{Rival owner} has the bigger sales force. Hire sales staff." |
| offTarget | "Your product targets {its target segment}, so buyers here discount it." |
| ads | "Your ads put these buyers off." |
| awareness | "Too few buyers know your product. Raise its marketing budget." |
| capacity | "You can't serve all your demand. Hire {ops/sales/support} (see Capacity)." |

Tooltip on the line: every term as "this alone multiplies your share by ×{e^gap}" sorted worst first, so the line's claim can be checked. Prefix in the panel: "Why you're behind:" (rule 6), none for the others.

### 5.8 Bottom tabs: Capacity · Revenue mix
`Tabs` in a `Collapsible` bar, **collapsed by default**. Clicking a tab opens its body; clicking the open tab closes it; one open at a time. Open state is remembered for the session (market UI store), not saved.

- **Capacity:** today's capacity panel (three channel meters, compute shortfall, stockout EMA, hire hints), laid out as four columns. Badge: **bad** if any channel `utilization > CAPACITY_ALERT_UTIL` (1, from `alerts.ts`) with load > 0, or `computeShortfall > 0`, or `stockoutEma > stockoutTolerance`; **warn** if any channel `utilization > capacityWarnUtil`. The badge is an icon with `aria-label` and a tooltip listing each issue in one line (same text as the dashboard alerts).
- **Revenue mix:** today's revenue panel (total, gross profit, net; by product; by business model) plus **By segment** bars from the latest `history.market` player revenue. Badge: **bad** if `grossProfit < 0`; **warn** if any live product past `BALANCE.products.launchWeeks` has profit < 0 last week.
- Collapsed tab labels contain no digits.

## 6. New selector: `segmentDetail`
Pure, in `src/sim/productSelectors.ts` (sim-engineer or ui-engineer; it reads, never writes state). Builds one `MarketView` and one `poolBreakdown` for the chosen pool.

```ts
type GapTerm = 'features'|'quality'|'brand'|'price'|'freshness'|'platform'|'sales'|'offTarget'|'ads'|'awareness'|'capacity';
interface ProductCompare {
  productId: string; name: string; ownerId: string; ownerName: string;
  poolShare: number; dims: number[]; quality: number; effPrice: number; refPrice: number;
  awareness: number; freshness: number; fill: number; parts: UtilityParts;
}
interface SegmentDetail {
  segmentId: string; targetable: boolean; buildable: boolean;
  pools: { categoryId: string; name: string; weeklySpend: number; mix: number; buildable: boolean; hasMine: boolean }[];
  poolId: string | null;
  poolMaxDims: number[];                 // best dims[d] in the pool (bar scaling)
  mine: ProductCompare | null; rival: ProductCompare | null;
  gap: { term: GapTerm; value: number }[];   // most negative first; [] if mine or rival is null
  unlock: { nodeId: string; name: string; categoryId: string | null }[];  // "How to get in", ≤ 2
}
export function segmentDetail(state: GameState, segmentId: string, poolId: string | null, ctx?: SelectorCtx): SegmentDetail;
```
Pool shares here are the model shares this tick (`poolBreakdown.shares`); the table's "Your share" is the realized revenue EMA. Both are labelled in tooltips so they are not confused.

## 7. Visible numbers budget (≤ 40)
Counted with the Market screen at default state (no tab open, no tooltip open, a late-game save with 9 segments). A "number" is each match of `/\d[\d,.]*/` in visible text; tooltip content, `aria-hidden` nodes and closed tab bodies don't count.

| Element | Max numbers |
|---|---|
| Header | 0 |
| Headline | 3 |
| Table: Size, Growth, Your share × 9 rows | 27 |
| Table: Trend, Leader, Yours, Status | 0 |
| Detail header | 1 |
| Why line | 1 |
| Pool chips, wants bars, buyer chips, You vs rival | 0 |
| Share chart end labels | 2 |
| Tab bar | 0 |
| **Total** | **34** (6 spare) |

A new number on this screen must come out of this table or the budget.

## 8. Files
`src/ui/screens/market/`: `Market.tsx` (layout), `SegmentTable.tsx`, `SegmentDetail.tsx`, `ShareChart.tsx`, `BuyerWants.tsx`, `CompareBars.tsx`, `BottomTabs.tsx`, `headline.ts`, `badges.ts`, `history.ts`, `constants.ts`, `uiStore.ts` (selected segment, pool per segment, sort, chart range/mode, open tab; session only). The old `src/ui/screens/Market.tsx` is removed. Add `data-tour` anchors listed in `docs/specs/tutorial.md` §6.

## 9. Acceptance
1. `marketHeadline` unit tests cover P1–P4 and M0–M4 with fixed inputs, including: no products; product in development only; all segments locked; tick 0 with empty history; era began 3 weeks ago; no rivals. Each output has exactly two sentences and ≤ 3 numbers.
2. Badge unit tests: each of the 7 outcomes from a constructed row; priority holds when several rules match (a row both Losing ground and Opportunity-eligible shows Losing ground); no trend badge with < 13 weeks of history.
3. Opportunity test: with three eligible rows of headroom 60/30/10 (% of total), badges go to the first two; at 60/35/5 with `oppMinFracOfTotal` 0.10 the third gets none; a Leader row never gets Opportunity.
4. The table renders one row per segment; default sort is Size descending with locked rows last; clicking each sortable header sorts by its key; ties keep data order across two consecutive ticks.
5. Your share equals `market.segmentShares[seg].player` formatted per §5.3 (`—` for 0, `<1%` below 0.5%).
6. Selecting a row (click or ↑/↓) updates the detail panel; the selection survives ticks and leaving and returning to the screen in the same session.
7. The share chart reads `history.market`, shows You + ≤ 3 rivals + Others, and switches Recent/All time and Share/Money; with empty history it shows the "starts recording" text.
8. "What buyers want" lists weights ≥ 0.05 in descending order (≤ 6) and shows an arrow exactly when `segmentDrift(...).features[d].moving`.
9. `segmentDetail` tests: default pool choice follows §5.5 item 3; `Σ gap` equals `ln(share_mine/share_rival)` from `poolBreakdown` plus the capacity term, within 1e-6; `gap` is sorted ascending; `mine`/`rival` null cases.
10. Why line: a test save where the player product has awareness 0.01 against a rival at 0.3 (other terms equal) names awareness; one where the player's price is 3× ref names price; the features case names the right dim and rank.
11. Locked segment (government before `ds_accessibility`): dimmed row, Status Locked, detail shows "How to get in" with that node, and "Show on Tech Tree" opens it selected.
12. Capacity tab is collapsed on first open; its badge is bad at utilization 1.2, warn at 0.9, none at 0.5; the Revenue mix badge is bad when gross profit < 0.
13. Number budget test: a late-game fixture save (era 5, 9 segments, ≥ 5 player products, ≥ 4 rivals) renders ≤ 40 numbers by the §7 rule; an early-game save too.
14. Playwright: the Market screen has no document scroll at 1280×720, 1366×768, 1440×900 and 1920×1080, with no tab open and with each tab open; only `.mk-table-body`, `.mk-detail-body`, `.mk-tab-body` may have `scrollHeight > clientHeight`.
15. Every number on the screen has a tooltip (spot-check test over the table cells and chart labels).
16. Performance: at 4× speed with the fixture save, Market renders a tick in < 16 ms (segmentOverview once per tick, segmentDetail only for the selected segment).
17. The old Market.tsx tests are removed or moved; `npm test`, typecheck, lint and build pass.
18. Play-test (studio-lead): opening the tab on the fixture save, a tester names a target segment within 10 seconds.
