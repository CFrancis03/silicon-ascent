# Spec: Tech Tree v2 — top-down tree view + ~100 new choices (M15)

Binding: `architecture.md`, `research.md` (schema, §7 rules, §8 doctrines), `market.md` (§2 content types, money scale), `bots.md` (§4 draws, §7 watch), `leaderboard.md` (seasons). Sim code is **unchanged**: no new mechanics, Effect kinds or ModifierKeys. The work is UI, content, validator, bot data and balance.

## 1. Purpose
Pillars: **Decisions with tradeoffs** and **Deep tech tree**. Today the tree is mostly chains: about 1 real alternative per cell. v2 adds *sideways* choices: sidegrade components in the same slot, alternative routes to business models and features, 6 new doctrine forks, and cross-discipline techs that need two branches. The player's decision becomes *which of 2–3 startable options in this era fits my build*, not *which order do I buy the chain in*. The new view makes that legible: the root (garage) is at the bottom, eras grow upward, the five disciplines are columns, and forks visibly split.
Note for the lead: the current view (`layout.ts`/`GraphView.tsx`) is a lane grid (rows = disciplines, columns = eras), not radial. That grid becomes the **List** view unchanged.

## 2. Step 0 — shared type (land first, before A and B split)
`src/sim/types/content.ts` (types and a const list only; the sim never reads it):
```ts
// --- tech-tree badge glyphs (tech-tree-v2.md §3.4). UI-only; the sim never reads `icon`.
export const TECH_ICONS = [
  'chip', 'memory', 'disk', 'display', 'keyboard', 'printer', 'gamepad', 'handheld', 'phone', 'watch',
  'rack', 'factory', 'robot', 'atom', 'sun',
  'terminal', 'window', 'code', 'database', 'gear', 'shield', 'lock', 'puzzle', 'layers',
  'antenna', 'globe', 'link', 'cloud', 'satellite', 'network', 'handshake',
  'chart', 'brain', 'eye', 'funnel', 'spark',
  'pen', 'cursor', 'speaker', 'people', 'megaphone', 'coin', 'fork', 'rocket',
] as const; // 44 glyphs
export type TechIconId = (typeof TECH_ICONS)[number];

export interface TechNode {
  // ...all existing fields unchanged...
  /** Optional badge glyph; omitted = derived by the UI (§3.4). */
  icon?: TechIconId;
}
```
The field is optional, not `| null`, so that A leaves data JSON (and so `RULES_HASH`) byte-identical. A **must not** set `icon` in `src/data`. Only B does, sparingly, where the derived glyph is wrong. The `lane()` helpers in `src/data/tech/helpers.ts` get an optional trailing `opts?: { icon?: TechIconId }`; that is B's change.

## 3. Tree view (work package A)
**State** (UI only; `uiStore.ts`; no sim or save change): `view: 'tree' | 'list'` (default `'tree'`, persisted in localStorage `sa.tech.view`), `cameras: { tree: Camera; list: Camera }` (geometry differs per view), `focusBranch: Discipline | null`, `minimap: boolean` (default on when viewport ≥ 1100 px). **Per-tick logic:** none. **Player actions:** none new; the view dispatches the existing `queueResearch` and `dequeueResearch`. All reads go through `model.ts` (`computeViews`, `nodeDetail`, `pathTo`, `queueEntries`) unchanged, so tutorial tips keep working.

### 3.1 Geometry and direction
- `export const TREE_ROOT: 'bottom' | 'top' = 'bottom'` in `src/ui/screens/techTree/treeLayout.ts`. The layout works in abstract **rows** `g` (0 = root side). One function maps rows to y: `rowY(g) = TREE_ROOT === 'bottom' ? H − PAD − (g + 1)·ROW_H : PAD + g·ROW_H`. Edge anchors (`leafSide`/`rootSide` of a badge), keyboard Up/Down and band labels all go through `rowY` and `towardLeaves = TREE_ROOT === 'bottom' ? −1 : +1`. Flipping the constant is the only change needed.
- Columns follow `DISCIPLINES` order: Hardware, Software, Networking, Data/AI, Design. Each column is a vertical band tinted with its accent at 5% (§3.5). Discipline header pills sit on the root edge, plus a sticky overlay header row outside the transform. The overlay is positioned from the camera and holds 5 elements.
- Era bands are horizontal stripes across all columns, labelled on a left rail as "Era N · name", using the era accent for the current era only. Moonshots go in a dedicated **Moonshot stripe** at the leaf edge, inside their own discipline column, with an era tag on the badge.

| UI constant (UI geometry, so it lives in `treeLayout.ts`, not `balance.ts`) | Value |
|---|---|
| `SLOT_W` horizontal slot | 104 px |
| Badge: circle (tech) Ø / rounded square (process) side, r / diamond (doctrine) bbox / star (moonshot) bbox | 44 / 40, r 10 / 44 / 56 px |
| Glyph | 20 px, 24-unit viewBox, 1.75 stroke, monoline |
| Label below badge | ≤ 2 lines, 11.5 px, max width 96, ellipsis (full name in aria-label and tooltip) |
| Cost pill (current cost, compact "1.2k RP") overlapping the badge's root edge | 10 px font |
| `ROW_GAP` (edge channel) / `ROW_H` = 44 + 4 + 30 + ROW_GAP | 28 / 106 px |
| `GUTTER` (each side of each column) / `RAIL_W` / `PAD` | 20 / 132 / 24 px |
| `ROW_MAX` nodes per row / `TIER_MAX` | 5 / 4 |
| `CROSS_W` barycentre weight of cross-discipline neighbours / `SWEEPS` | 0.5 / 4 |
| `LANE_SP` / `CHANNEL_LANES_MAX` / corner radius | 4 px / 6 / 8 px |
| LOD: hide labels and cost pills below k / badges become dots below k | 0.55 / 0.30 |

### 3.2 Layout algorithm (deterministic, content-only, cached in a `WeakMap` on `data.techTree`, as today)
The algorithm uses only node data and array order: no Math.random, no hashing of object identity.
1. **Tiers.** In each cell `(discipline, era)` (moonshots excluded), `tier(n)` = 0 if n has no prereq in the same cell, else `1 + max tier(p)` over same-cell prereqs. Clamp to `TIER_MAX − 1`.
2. **Rows.** In each `(cell, tier)`, in content order, chunk into rows of ≤ `ROW_MAX` units. A unit is one node, or one doctrine group's options in that cell; groups are never split. A cell's rows are ordered by tier, then chunk, and are **root-aligned** inside the band.
3. **Bands.** `bandRows(e) = max_d cellRows(d, e)` (≥ 1). Global row `g = Σ_{e'<e} bandRows(e') + i`. The Moonshot stripe takes row `g = Σ bandRows`. Era bands line up across all columns.
4. **Width.** `colSlots(d) = max` row length in column d. `colX(d) = RAIL_W + Σ_{d'<d}(colSlots(d')·SLOT_W + 2·GUTTER) + GUTTER`.
5. **Barycentre ordering** (edge crossings). Start from content order. Run `SWEEPS` alternating sweeps: rootward→leafward using prereqs (`all ∪ any`) in lower rows, then leafward→rootward using dependents in higher rows. For each unit, `key = Σ w·x(m) / Σ w` over its neighbours m on that side, with `w = (same column ? 1 : CROSS_W) / max(1, |g_n − g_m|)` and `x(m)` = m's current centre x. A unit with no neighbours keeps its current x as key. A doctrine block's key is the mean of its members. Stable sort by `(key, current slot, id)`. Rows are centred in their column: `offset = (colSlots − rowLen)/2` (half slots allowed). Cross-discipline neighbours therefore pull a node toward the column edge that faces them, which shortens cross edges.
6. **Coordinates**: `x = colX(d) + (offset + slot)·SLOT_W + SLOT_W/2`, `y = rowY(g)`. Budget: build ≤ 25 ms for 300 nodes in Node.

### 3.3 Edges (precomputed path strings, part of the cached layout)
- **Direct** (same column, `|Δg| = 1`): a cubic Bézier from the source's leaf-side anchor to the target's root-side anchor. Control points are offset vertically by `0.5·Δy`.
- **Routed** (cross-column, or `|Δg| > 1`): orthogonal through node-free channels, with corners rounded at r 8. Path: leave the source into the row gap on its leaf side → run horizontally to the nearest gutter of the target column (the source's own column gutter for same-column edges) → run vertically in that gutter to the row gap on the target's root side → run horizontally to the target x → enter the target. Each row gap and gutter is a channel. Its segments are sorted by `(start, end, edgeId)` and given the lowest free lane by greedy interval packing. Lane offset is `(lane − (lanes−1)/2)·LANE_SP`. Beyond `CHANNEL_LANES_MAX`, segments share the last lane. Badges are never crossed.
- **Doctrine forks.** If ≥ 2 options of one group share a prereq, those edges merge into one trunk that ends at a fork dot just rootward of the block, then splits into one branch per option.
- Style: `all` edges solid, `any` edges dashed (as today). Cross-column edges are 1 px at 35% opacity. Path-to-target highlighting reuses the current `HighlightLayer` pattern over the precomputed paths.

### 3.4 Icons (original monoline set, `src/ui/screens/techTree/icons.tsx` = `Record<TechIconId, string /* path d */>`)
Draw all glyphs in-house on a 24-unit grid. Do not reference any existing game or icon pack. `deriveIcon(node, data)` is pure, memoised in the layout, and takes the first rule that matches:
1. `node.icon` if set.
2. `moonshot` → `rocket`. `doctrine` → `fork`.
3. First unlock effect: category → `CATEGORY_ICON` (kit_computer chip, hobby_software code, pc display, os terminal, dev_tools code, office_suite window, business_db database, game/console gamepad, peripheral keyboard, network_gear network, browser globe, search eye, ecommerce coin, smartphone/mobile_app phone, app_store puzzle, social_network people, ad_network megaphone, saas_app/cloud_infra cloud, foundation_model spark, ai_app brain, robotics robot, pda handheld, security_suite shield, wearable watch). Component → `SLOT_ICON[slot]` (cpu chip, memory memory, storage disk, display display, connectivity antenna, sensors eye, actuator robot, device keyboard, switching network, security shield, core code, kernel terminal, ui window, engine gamepad, media speaker, backend layers, ai brain, compute rack, model spark). Business model → `coin`. Segment → `people`. Feature → `{rentCompute: cloud, ownCompute: rack, platformHosting: puzzle, acquisitions: handshake}`.
4. First modifier key, by group: `rp.*` spark · staff keys (salary, hiring, morale, quit, skill, burnout, crunch, candidate, managerSpan, rent) people · development keys (devSpeed, techDebt, debtPaydown, brooks, update) gear · qualityBonus pen · marketing/brand megaphone · sales, price, unitCost, platformFee and finance keys coin · ops/support capacity factory · compute rack · outage/breach/privacy shield · data/adRevenue chart · network/platform network · research and moonshot keys atom · rival keys eye.
5. Discipline default: hardware chip, software code, networking globe, data brain, design pen.

### 3.5 Visual states and palette (no green anywhere: every tree token's hue must be outside 75°–165°)
| Discipline | Dark | Light | | Status | Treatment |
|---|---|---|---|---|---|
| Hardware | `#ff8a65` copper | `#a8401c` | | owned | solid accent fill, glyph in `--bg`. An edge is lit (accent of its target's discipline, 2 px, full opacity) when both ends are owned |
| Software | `#5aa8ff` azure | `#1d5fc4` | | researching | progress ring (3 px stroke, clockwise), inner fill at progress × 35% accent |
| Networking | `#e879c9` magenta | `#a3237f` | | available | accent outline plus a gentle pulse (2.4 s, opacity 0.35↔0.7 halo). Off under `prefers-reduced-motion` and while panning |
| Data/AI | `#a78bfa` violet | `#5b3cc4` | | locked | 45% opacity, desaturated; its edges at 25% |
| Design | `#f2c94c` gold | `#7a5c00` | | doctrineLocked | 35% opacity, a neutral grey diagonal slash across the badge, label struck through, its fork branch dashed with a "×" at mid-branch |

Accents differ from each other by ≥ 30° of hue. Outlines have ≥ 3:1 contrast against the panel in both themes. The queue position appears as a chip at the badge's top-right. The page-level era accent only tints the current era band and the selection/focus ring.

### 3.6 Interaction
Zoom, pan, Fit, search (match ring + dim others; Enter centres the first match), side panel, queue and path-to-target all carry over. New:
- A **Tree/List** segmented toggle (`L`).
- **Focus branch**: header pill or `F` on a focused node. It animates (250 ms; instant under reduced motion) to fit that column and dims other columns to 30%. Only cross edges that touch the focused column stay visible. `Esc` exits.
- **Minimap** (`M`), bottom-right, 200×130 `<canvas>`. Static dots are drawn once per layout into an offscreen bitmap. Status colours are redrawn when the views change, and the viewport rect is redrawn on camera change via rAF. Click or drag pans. Hidden below 900 px viewport width.
- Initial camera: fit era 1 plus every owned/researching/available node, with the root edge at the bottom of the viewport.
- New keys must not collide with the global keymap in `src/ui` (the implementer checks).

### 3.7 Accessibility
- **Roving tabindex**: the graph is one tab stop; exactly one node has `tabIndex=0` (last focused, else the first available).
- On a node: Arrow Up/Down moves to the nearest node in the next row leafward/rootward (direction-aware via `towardLeaves`). Left/Right moves to the neighbour slot, crossing into the adjacent column at row ends. `Enter` selects, `Q` queues, `P` jumps to the first missing prereq. Shift+Arrows always pan. Arrows on the bare viewport pan (as today).
- DOM order is reading order. Each era is an element with `role="group"` and `aria-label="Era 3: Web"`, starting from era 1, with nodes inside it in column then row then slot order.
- Badge `aria-label`: "{name}, {type}, {discipline}, era {n}, {status}[ {pct}%][, queued {pos}], cost {cost} RP[. {reason}]".
- Edges, minimap and decoration are `aria-hidden`; prerequisites are read from the side panel. The List view stays the linear alternative.
- Keep the testing hooks in **both** views: `.tt-node`, `.tt-type-{type}`, `.tt-st-{status}`, `data-node`, `data-status`, `.tt-viewport`, and `data-tour="tech-graph"`, `tech-search`, `tech-side-panel`, `research-queue`.

### 3.8 Performance budget (≈ 300 nodes, ≈ 520 edges)
| Layer | Re-renders when | Budget |
|---|---|---|
| Static SVG (bands, labels, all base edge paths, fork dots) | layout changes (never in a session) | memo on `layout` |
| Lit-edge SVG | owned set changes (key `purchasedCount` + `doctrines` count) | ≤ 520 paths |
| Highlight SVG | selection or target changes | subset of the precomputed paths |
| Node badges (300 memoised `<button>`s) | that node's `(status, int pct, queuePos, selected, matched, onPath, isTarget)` change | 1 badge per changed node |
| Camera | every pan or zoom frame | **0 React renders**: transform written to the canvas element by a tiny subscriber via ref + rAF; ≤ 2 ms scripting per frame, 60 fps on a mid laptop |
| Hover hint | hover | separate component (today hover re-memoises the whole node list; fix this) |
The LOD switch is a `data-lod` attribute on the container, so CSS handles it and nodes don't re-render. Animations use CSS opacity and transform only, and are paused with an `.is-panning` class.

## 4. Content expansion (work package B): 202 → 300 nodes
### 4.1 Targets (new nodes per cell, T tech / P process / D doctrine; brackets = resulting cell total)
| | Era 1 | Era 2 | Era 3 | Era 4 | Era 5 | Era 6 | New | Total |
|---|---|---|---|---|---|---|---|---|
| Hardware | 2/1/0 [7] | 3/0/0 [12] | 3/1/0 [13] | 2/1/2 [14] | 2/1/0 [10] | 2/1/0 [13] | 21 | 69 |
| Software | 1/1/0 [8] | 3/1/0 [13] | 4/1/2 [14] | 2/1/0 [11] | 2/1/0 [9] | 1/1/0 [8] | 21 | 63 |
| Networking | 1/1/0 [7] | 1/1/0 [8] | 1/2/0 [10] | 2/1/0 [10] | 2/1/2 [13] | 2/1/0 [8] | 18 | 56 |
| Data/AI | 1/1/0 [6] | 1/1/0 [9] | 2/1/0 [10] | 1/1/0 [7] | 2/1/0 [12] | 2/1/2 [15] | 17 | 59 |
| Design | 1/1/0 [7] | 1/1/2 [11] | 2/1/2 [11] | 2/2/0 [9] | 1/2/0 [7] | 2/1/0 [8] | 21 | 53 |
Totals: +54 tech (48 carry a component; 6 are alternative routes), +32 process, +12 doctrine (6 groups × 2), 0 moonshots. The 9 cross-discipline techs (✕ in §4.3) give 1/1/2/2/2/1 per era.

### 4.2 Authoring rules (rules marked V are enforced by the validator, §5)
- **Side branch (‖ X)**: copy X's era and prereqs (optionally move one `all` into `any`), so both are startable together. It unlocks a **sidegrade** component in X's slot: a different top feature dimension, and neither component may dominate the other (V `COMPONENT_DOMINATED`). baseCost = X × [0.9, 1.1]; difficulty within ±20% of the component X unlocks.
- **Cross tech (✕)**: `all` contains prereqs from 2 disciplines; baseCost in [40, 60].
- **Alternative route (alt)**: a second unlocker of an existing business model or feature, in a different discipline, with neither unlocker in the other's prereq closure (V `ALT_ROUTE`). It carries no other effect. baseCost = original unlocker × [0.9, 1.15]. Owning both is waste, and that waste is the cost of not choosing.
- **New processes**: baseCost [22, 45]. Every new process has ≥ 1 harmful term (≥ 5% mul or ≥ 1 add step). Benefits are capped at mul |Δ| ≤ 0.15 and add ≤ ½ of the `ADD_BOUNDS` max. ≥ 40% of new processes have a cross-discipline prereq; ≥ 25% use `any`.
- **New doctrines**: baseCost [15, 25]. Benefits are capped at mul |Δ| ≤ 0.25 (≤ 0.40 for `outageChance`/`breachChance`/`privacyRisk`) and add ≤ 0.8 × bound max. Each option needs a harmful term ≥ 0.6 × its largest benefit.
- **Forbidden as a *benefit* on any new node** (shared or victory knobs, bots.md §6): `rp.*`, `researchCost`, `researchSlots`, `breakthroughChance`, `moonshotChance`, `moonshotCost`, `observedDiscount`, `fundingValuation`, `platformFee`, `managerSpan`. These keys may appear as harms. Tech nodes carry no modifiers.
- No existing node, component, category or group id is renamed or removed (V `ID_FREEZE`). Proposed ids and names below are checked against existing ones and `FORBIDDEN_NAMES` (none of "Token Ring", "E Ink", "GPS"). One-sentence flavour, as today.

### 4.3 New tech nodes and their unlocks (new component: slot; categories; era dims)
| Era | Hardware | Software | Networking | Data/AI | Design |
|---|---|---|---|---|---|
| 1 | `hw_paper_tape` ‖ hw_cassette_storage → `sto_paper_tape` (storage; kit_computer) rel 2 cap 1, $20 · `hw_expansion_cards` ✕ [hw_microprocessor_kit, sw_assembler] → `mem_expansion_card` (memory; kit_computer) cap 3 perf 1, $150 | `sw_threaded_code` ‖ sw_assembler → `sw_threaded_interp` (core; hobby_software, dev_tools) perf 3 cap 2 | `nw_serial_links` ‖ nw_acoustic_coupler → `con_serial_port` (connectivity; kit_computer, pc) conn 2 cap 2, $30 | `ai_chatter_programs` ‖ ai_text_parser → `sw_chatter_bot` (core; hobby_software) int 2 use 2 | `ds_light_pens` ‖ ds_pixel_art → `per_light_pen` (device; peripheral) use 4, $25 |
| 2 | `hw_bubble_memory` ← hw_dram_chips → `mem_bubble` (memory; kit_computer, pc) rel 5 cap 2, $300 · `hw_firmware_licensing` alt **licensing** ← hw_16bit_cpu · `hw_joysticks` ‖ ds_pointing_devices → `per_joystick` (device; peripheral) use 3 media 4, $35 | `sw_flat_file_db` ‖ sw_relational_db → `sw_flat_file_db` (core; business_db, office_suite) use 5 cap 4 rel 3 · `sw_sound_tracker` ✕ [sw_sprite_engine, ds_sound_design] → `med_sampled_audio` (media; game, hobby_software) media 4 cap 2 · `sw_text_menus` ‖ sw_windowed_gui → `ui_text_menus` (ui; os, office_suite) use 4 perf 4 | `nw_token_passing_lan` ‖ nw_lan → `con_token_lan` (connectivity; pc) conn 4 rel 5, $70 | `ai_fuzzy_logic` ‖ ai_expert_shells → `ai_fuzzy_controller` (ai; business_db) int 2 rel 4 cap 2 | `ds_ergonomic_keyboards` ‖ ds_pointing_devices → `per_ergo_keyboard` (device; peripheral) use 6 rel 4, $45 |
| 3 | `hw_risc_cpu` ‖ hw_32bit_cpu + all sw_compiler_suite → `cpu_risc` (cpu; pc, console, pda) perf 7 cap 3, $150 · `hw_lv_microcontroller` ← hw_16bit_cpu → `cpu_low_power` (cpu; pda) perf 3 port 7, $60 · `hw_handheld_organizer` ✕ [hw_lv_microcontroller, ds_pointing_devices] → **cat `pda`** + `dsp_lcd_mono` (display; pda) port 6 use 3, $30 | `sw_maintenance_plans` alt **subscription** ← sw_relational_db · `sw_plugin_apis` alt **platformHosting** ← sw_windowed_gui · `sw_visual_builders` ‖ sw_ide → `sw_visual_builder` (core; dev_tools, office_suite) use 8 cap 4 · `sw_security_suite` ✕ [sw_sec_crypto, nw_routers] → **cat `security_suite`** + `sec_signature_scan` (security; security_suite, os) sec 5 rel 2 | `nw_vpn_tunnels` ← nw_routers, any [sw_sec_crypto] → `sec_vpn_tunnel` (security; network_gear, security_suite, os) sec 5 conn 4 | `ai_audience_segments` alt **ads** ← ai_data_warehousing · `ai_document_ocr` ‖ ai_link_analysis → `ai_ocr_indexer` (ai; search, business_db) cap 6 int 2 | `ds_shareware_funnels` alt **freemium** ← [ds_usability_labs, sw_disk_os] · `ds_stylus_tablets` ‖ ds_multimedia_authoring → `per_graphics_tablet` (device; peripheral) use 5 media 5, $120 |
| 4 | `hw_e_paper` ‖ hw_touch_glass → `dsp_e_paper` "Electrophoretic Paper Display" (display; pda, smartphone) port 8 use 4, $40 · `hw_optical_disc` ‖ hw_flash → `sto_optical` (storage; pc, console) cap 6 media 4, $25 | `sw_microkernel` ‖ sw_mobile_kernel → `os_microkernel` (kernel; os) rel 8 sec 5 perf 4 · `sw_offline_web_apps` ‖ sw_app_framework, any [sw_script_vm] → `sw_offline_app` (core; mobile_app, ecommerce) port 6 conn 6 use 4 | `nw_satellite_links` ‖ nw_cellular_data → `con_satellite` (connectivity; console, smartphone, pda) conn 6 port 7, $80 · `nw_tap_to_pay` ✕ [nw_secure_payments, sw_app_framework] → `be_mobile_payments` (backend; app_store, ecommerce) sec 5 conn 6 use 4 | `ai_bayesian_filters` ‖ ai_collab_filtering → `ai_bayes_filter` (ai; search, ecommerce, security_suite) int 3 sec 5 | `ds_location_services` ✕ [ds_touch_design, nw_cellular_data] → `sen_positioning` (sensors; smartphone) port 5 cap 5, $12 · `ds_haptic_feedback` ‖ ds_touch_design → `sen_haptic` (sensors; smartphone) use 6 media 3, $10 |
| 5 | `hw_chiplets` ‖ hw_accel_soc → `cpu_chiplet` (cpu; pc, console) perf 9 cap 7, $160 · `hw_smartwatch` ✕ [hw_lowpower_soc, ds_touch_design] → **cat `wearable`** + `cpu_wear_mcu` (cpu; wearable) port 9 perf 3, $25 | `sw_low_code_platforms` ‖ sw_multitenant → `sw_low_code` (core; saas_app, dev_tools) use 9 cap 6 · `sw_behavioral_defense` ‖ sw_zero_trust → `sec_behavioral` (security; security_suite, saas_app, os) sec 8 int 3 | `nw_colocation` alt **ownCompute** ← nw_broadband_edge, any [nw_routers] · `nw_software_defined_net` ← nw_routers, any [nw_cloud_virtualization, sw_container] → `net_sdn_switch` (switching; network_gear) cap 8 rel 6 conn 7, $600 | `ai_on_device_models` ✕ [ai_deep_learning, hw_accel_soc] → `ai_on_device` (ai; mobile_app, security_suite) int 5 port 6 sec 3 · `ai_graph_analytics` ‖ ai_data_lake → `sw_graph_engine` (core; business_db) cap 8 int 4 perf 5 | `ds_health_sensing` ← ds_touch_design, any [hw_biometrics, ai_speech_vision] → `sen_health` (sensors; wearable, smartphone) cap 6 use 4 sec 3, $20 |
| 6 | `hw_neuromorphic` ‖ hw_neural_edge → `cpu_neuromorphic` (cpu; smartphone, wearable, robotics) int 9 port 6 perf 5, $90 · `hw_soft_actuators` ‖ hw_actuators → `act_soft` (actuator; robotics) rel 7 cap 6 perf 3, $3500 | `sw_mixed_reality_shell` ‖ sw_spatial_os → `ui_spatial` (ui; os, mobile_app) media 8 use 7 int 3 | `nw_home_mesh` ‖ nw_leo → `con_home_mesh` (connectivity; console, wearable) conn 8 rel 7, $30 · `nw_sovereign_regions` ← nw_cloud_virtualization, any [sw_zero_trust, ai_privacy_first] → `be_sovereign_region` (backend; cloud_infra) sec 7 rel 8 conn 5 | `ai_distilled_models` ‖ ai_reasoning_models → `mdl_distilled` (model; foundation_model) int 7 perf 8 cap 6 · `ai_synthetic_data` ‖ ai_robot_policy → `ai_sim_trained_policy` (ai; robotics) cap 8 rel 7 int 6, $150 | `ds_adaptive_interfaces` ✕ [ds_conversational_ui, ai_llm_assist] → `ui_adaptive` (ui; os, mobile_app) use 9 int 5 sec 2 · `ds_procedural_media` ← ds_streaming_formats, any [ai_transformers, sw_gen_engine] → `med_generative` (media; game, social_network) media 9 int 4 |
Components: 111 → **159** (+48). Content-only edit: B **may append** the new category ids to existing components' `categories`: `pda` → sto_flash, con_modem; `wearable` → dsp_oled_hdr, con_lte, con_mesh6g; `security_suite` (ai slot) → ai_deep_learning. This changes no unlock count.

### 4.4 New categories (3; market.md §2 list 24 → 27). Each is unlocked by one ✕ node.
| id · name | eras | kind | models | platform / host | slots (req*) | baseDP | refPrice | life wk | CU/k · data/k | netRef | b2b |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `pda` Handheld Organizer | 3–4 | hardware | oneTime | no / [] | cpu*, display*, storage, connectivity | 80 | 500,500,450,350,300,300 | 156 | 0 · 0.05 | 1e3,1e4,5e4,2e5,2e5,2e5 | no |
| `security_suite` Security Software | 3–∞ | software | oneTime, licensing, subscription | no / [os] | security*, ai | 70 | 60,60,60,50,60,80 | 156 | 0.005 · 0.05 | 500,5e3,5e4,3e5,1e6,2e6 | yes |
| `wearable` Wearable Device | 5–∞ | hardware | oneTime, subscription | no / [smartphone] | cpu*, sensors*, display, connectivity | 120 | 300,300,300,300,350,400 | 130 | 0.01 · 0.4 | 1e4,1e4,1e4,1e4,2e5,1e6 | no |
**Demand is re-split, not added**, so the money scale and segment totals don't move:
- `pda` = 20% of `pc` mix in home/smb/creators/students, eras 3–4.
- `security_suite` = 25% of `business_db` mix in smb/enterprise/government, plus 10% of `os` mix in home, eras 3–6.
- `wearable` = 15% of `smartphone` mix in home/students/creators/gamers, eras 5–6.
The donor categories are reduced by the same amount.
Rivals (`src/data/rivals.ts`), because otherwise the pools are uncontested free money:
- `categoryPrefs`: pda {hardwareTitan .6, fastFollower .5}; security_suite {incumbent .7, openCollective .6}; wearable {hardwareTitan .8, fastFollower .6, blitzscaler .3}.
- Each of those archetypes appends the unlocking node, with its missing prereqs, to `nodePriority`.

### 4.5 New doctrine groups (20 total; 12 new options). Only existing keys are used.
| # | Group (era, lane) · prereq | Option A (+ / −) | Option B (+ / −) | Leans A / B |
|---|---|---|---|---|
| 15 | `service` Customer Service (2, Design) ← ds_usability_labs | `ds_ticket_factory` Ticket Factory: `supportCapacity ×1.08` / `churn ×1.08` | `ds_customer_success` Customer Success: `brandEnterprise +0.05`, `salesEff ×1.08` / `supportCapacity ×0.9` | PL / SA |
| 16 | `architecture` Architecture (3, Software) ← sw_version_control | `sw_monolith` Monolith: `devSpeed ×1.08` / `brooksOverhead ×1.1` | `sw_modular_services` Modular Services: `brooksOverhead ×0.88`, `updateCost ×0.95` / `computeNeed ×1.1` | HW / SA+PL |
| 17 | `designethos` Design Ethos (3, Design) ← ds_usability_labs | `ds_craft` Craft: `qualityBonus +2` / `devSpeed ×0.92` | `ds_data_driven` Data-Driven Design: `dataGain ×1.08`, `adRevenue ×1.08` / `privacyRisk ×1.3` | HW / PL |
| 18 | `manufacturing` Manufacturing (4, Hardware) ← hw_fab_yield | `hw_volume_fabs` Volume Fabs: `unitCost ×0.85`, `opsCapacity ×1.05` / `brandConsumer −0.1` | `hw_precision_lines` Precision Lines: `rivalCopySpeed ×0.85` / `unitCost ×1.1` | HW-mass / HW-premium+AI |
| 19 | `security` Security Posture (5, Networking) ← nw_vpn_tunnels, any [sw_zero_trust, nw_cloud_virtualization] | `nw_defense_in_depth` Defense in Depth: `privacyRisk ×0.91`, `boardPressure ×0.92` / `devSpeed ×0.9` | `nw_ship_and_patch` Ship and Patch: `devSpeed ×1.05`, `updateCost ×0.94` / `breachChance ×1.4` | SA / PL |
| 20 | `automation` Automation Policy (6, Data/AI) ← ai_llm_assist | `ai_augment_workers` Augment Workers: `skillGrowth ×1.18`, `moraleTarget +2` / `salaryCost ×1.12` | `ai_automate_roles` Automate Roles: `salaryCost ×0.85`, `opsCapacity ×1.08` / `moraleTarget −5`, `brandConsumer −0.1` | SA / AI+HW |
These rows go into research.md §8. Values here are the built ones after M15-E's per-key `STACK_CAP` (§12.2) and B's harm adjustments (§12.3).
**Archetypes** (`src/data/archetypes.ts`; required by `ARCH_DOCTRINE_COVERAGE`):
- hardware_premium += precision_lines, craft, monolith.
- hardware_mass += volume_fabs, craft, automate_roles.
- platform_ads += ticket_factory, data_driven, modular_services, ship_and_patch.
- enterprise_saas += customer_success, modular_services, defense_in_depth, augment_workers.
- AI variants += precision_lines, automate_roles.

**Bot draws** (`BOT_POLICY.DOCTRINE_DRAWS`, bots.md §4, behaviour data; bold = carrier):
| Group | HW | PL | SA | AI |
|---|---|---|---|---|
| service | .5 · .5 | **.8** · .2 | .1 · **.9** | .4 · .6 |
| architecture | **.7** · .3 | .4 · .6 | .2 · **.8** | .5 · .5 |
| designethos | **.8** · .2 | .1 · **.9** | .5 · .5 | .4 · .6 |
| manufacturing | **.6** · .4 | .5 · 0 (— .5) | 0 · .6 (— .4) | .4 · **.6** |
| security | .5 · .5 | .2 · **.8** | **.9** · .1 | .5 · .5 |
| automation | .4 · .6 | .5 · .5 | **.7** · .3 | .3 · **.7** |

### 4.6 New processes (32; every one has a harm; built values, §12.2)
| Lane | Processes (era: id "name": + / −) |
|---|---|
| HW | 1 `hw_hand_soldering` "Hand-Soldered Batches": crunchOutput ×1.06 / opsCapacity ×0.9 · 3 `hw_burn_in` "Burn-In Test Racks": obsolescence ×0.95 / unitCost ×1.06 · 4 `hw_repairable` "Repairable Modular Chassis": obsolescence ×0.93 / unitCost ×1.07 · 5 `hw_liquid_cooling` "Liquid-Cooled Racks": computeCost ×0.88 / rentCost ×1.08 · 6 `hw_closed_loop` "Closed-Loop Materials": obsolescence ×0.95 / unitCost ×1.06 |
| SW | 1 `sw_code_review` "Peer Code Review": techDebtGain ×0.9 / devSpeed ×0.94 · 2 `sw_coding_standards` "Shared Coding Standards": brooksOverhead ×0.95 / hiringCost ×1.08 · 3 `sw_nightly_builds` "Nightly Builds": updateCost ×0.95 / rentCost ×1.06 · 4 `sw_feature_flags` "Feature Flags": burnoutGain ×0.94 / techDebtGain ×1.08 · 5 `sw_chaos_drills` "Chaos Drills": outageChance ×0.91 / burnoutGain ×1.08 · 6 `sw_mutation_testing` "Mutation Testing Farms": techDebtGain ×0.95 / computeNeed ×1.06 |
| NW | 1 `nw_mail_order` "Mail-Order Catalogs": marketingEff ×1.06 / brandConsumer −0.05 · 2 `nw_trade_shows` "Trade Show Circuit": salesEff ×1.06 / salaryCost ×1.05 · 3 `nw_call_centers` "Outsourced Call Centers": supportCapacity ×1.05 / churn ×1.08 · 3 `nw_affiliate_programs` "Affiliate Programs": marketingEff ×1.06 / adRevenue ×0.92 · 4 `nw_regional_pops` "Regional Points of Presence": networkEffect ×1.06 / rentCost ×1.07 · 5 `nw_zero_rating` "Zero-Rating Deals": networkEffect ×1.1 / privacyRisk ×1.12 · 6 `nw_carbon_aware` "Carbon-Aware Scheduling": computeCost ×0.95 / computeNeed ×1.06 |
| AI | 1 `ai_survey_tabulation` "Survey Tabulation": dataGain ×1.05 / salaryCost ×1.05 · 2 `ai_operations_research` "Operations Research Group": opsCapacity ×1.05 / salaryCost ×1.05 · 3 `ai_churn_models` "Churn Prediction Models": churn ×0.91 / privacyRisk ×1.1 · 4 `ai_fraud_scoring` "Fraud Scoring": breachChance ×0.92 / churn ×1.05 · 5 `ai_feature_store` "Shared Feature Stores": dataGain ×1.05 / computeNeed ×1.06 · 6 `ai_inference_caching` "Inference Caching": computeNeed ×0.92 / qualityBonus −2 |
| DS | 1 `ds_box_art` "Box Art and Shelf Appeal": marketingEff ×1.06 / unitCost ×1.05 · 2 `ds_focus_groups` "Focus Groups": priceSensitivity ×0.93 / devSpeed ×0.95 · 3 `ds_brand_book` "Corporate Brand Book": brandConsumer +0.05 / devSpeed ×0.95 · 4 `ds_rapid_prototyping` "Rapid Prototyping Studio": devSpeed ×1.05 / qualityBonus −2 · 4 `ds_guided_onboarding` "Guided Onboarding": supportCapacity ×1.05 / devSpeed ×0.95 · 5 `ds_inclusive_panels` "Inclusive Research Panels": candidateSkill +3 / salaryCost ×1.05 · 5 `ds_notification_tuning` "Notification Tuning": adRevenue ×1.06 / brandConsumer −0.1 · 6 `ds_calm_technology` "Calm Technology": priceSensitivity ×0.94 / adRevenue ×0.88 |
Prereqs are the author's call, within the §4.2 quotas. No new mechanic is needed. Moonshot `related` lists are **not** changed in B (C may change them).

## 5. Validator diffs (`tools/validate/validate.ts`, `modifierMeta.ts`; research.md §7)
| # | Rule | Change |
|---|---|---|
| 1 | counts | `minNodes 160 → 290`; `minCellNodes 4 → 6`; **new** `maxCellNodes: 16` (layout budget), `CELL_OVERFILLED` |
| 5 | doctrines | `minDoctrineGroups 12 → 20` |
| 7 | unlocks | **new `ALT_ROUTE`**: a business model or feature with > 1 unlocker must have its unlockers in ≥ 2 disciplines, with no unlocker in another unlocker's prereq closure. Components, categories and requiresUnlock segments stay at exactly 1 |
| 8 | modifiers | `minProcessTradeoffFrac 0.6 → 0.7` (B measures first; if the existing content plus the new processes falls short, B adds harms to old processes). **New `STACK_CAP`**: per key, best-case stack = fold of every *beneficial* non-moonshot value, taking the most beneficial option per doctrine group. It must satisfy `|ln s_new| ≤ |ln s_base| + ln 1.10` (mul) or `s_new ≤ s_base + step` (add), against `tools/validate/stackBaseline.ts`, which is generated once from the M14 content and committed before any new node |
| 11 | **new `ID_FREEZE`** | `tools/validate/frozenIds.ts` = the M14 node, component, category and group ids. Every one must still exist. Nodes **not** in it are "new content", and the §4.2 caps apply to them: `NEW_PROCESS_NO_HARM`, `NEW_BENEFIT_CAP`, `NEW_FORBIDDEN_KEY`, `NEW_TECH_MODIFIER` |
| 12 | **new `COMPONENT_DOMINATED`** | within one era and slot, with overlapping categories, no component may be ≥ another on every dim (missing = 0) at ≤ difficulty and ≤ unitCost. M14 pairs that trip it are listed in `DOMINANCE_ALLOW` with a comment |
| 13 | **new `CROSS_TECH`** | every era has ≥ 1 `tech` node whose `prereqs.all` spans ≥ 2 disciplines |
| 14 | **new `ANY_ROUTES`** | `minAnyFrac: 0.15` of era ≥ 2 nodes have a non-empty `any` (B measures the M14 value; if it is already ≥ 0.15, set the threshold to measured + 0.05) |
| 15 | **new `ICON`** | `icon`, if present, ∈ `TECH_ICONS` |
| — | report (`tools/balance`, bots.md §7) | "Research everything" changes from `purchasedCount > 0.6 × nodes` to an absolute `> 121` (= 0.6 × 202, frozen). Otherwise the watch silently loosens to 180 |

## 6. Balance (work package C)
- **Tree share becomes an absolute count.** `cost ∝ 1 + k·purchasedCount`, so how many nodes a run can buy is set by its RP budget, not by tree size. Adding 98 nodes adds choice, not purchases. New wording for GAME_DESIGN §Tech tree and research.md §1: "A run can realistically buy about 65–130 nodes (more in long runs); with ~300 nodes that is roughly a quarter to two fifths of the tree, so every run leaves most branches unexplored." Measurable check: the median `purchasedCount` of each strategy bot's wins stays within ±15% of M14.
- Cost ranges (`nodeBaseCost`) are unchanged; §4.2 fixes where new nodes sit inside them. `research.k`, `eraMult` and `moonshotDefaults` don't change (shared knobs).
- Acceptance: `npm run balance -- --runs 200 --difficulty hard` gives **6/6 PASS**, with gate 5 at **42/42** doctrines; no strategy bot above 60%; spread ≤ 15 pp; median win tick ≥ 2,000. Record the fingerprint in PROGRESS.
- Expected risk: more filler processes make bots stronger (gate 4). Levers, in order:
  1. Soften the benefits of new nodes (their own data).
  2. Adjust the new `DOCTRINE_DRAWS` rows.
  3. Use per-path primary knobs (bots.md §6), in ≤ 10% steps.
  Never `research.k`. If a new doctrine's lift is < 0.4, soften its harm (bots.md §6).

## 7. Consequences
- **Leaderboard**: data changes alter `RULES_HASH`, which opens **Season 2** under the existing policy (new season per balance update). Season 1 closes after `seasonGraceDays` (14). A Season-1 run that loads afterwards stays playable, with submission disabled and the "older ruleset" notice. `SIM_RULES_REV` is not bumped (no sim code change). The release must deploy `server/bundles/<newHash>` and add the seasons row. C regenerates the golden replay `{rulesHash, score}` fixtures last.
- **Saves**: `deserialize` rebuilds modifiers and unlocks from `owned` against the current data, and nothing is keyed on the node list. New nodes are simply unowned, and `ID_FREEZE` guarantees that queue, owned and locked ids still resolve. A run past era 2 can still adopt the new era-2 doctrines (normal startability). The save version is unchanged.
- **Tutorial/coach**: `steps.ts` anchors `tech-graph`/`research-queue`, the tests use `hw_dram_chips` and `.tt-type-*`, and the e2e clicks `.tt-node.tt-st-available` then Queue. All are kept by §3.7. `src/data/screenGuides.ts:72` ("Columns are eras, lanes are disciplines.") changes to "Columns are disciplines; eras grow upward from your garage at the bottom. Press L for the list view."
- **Bots**: bots.md §3 research lists keep working (frozen ids). New nodes reach bots only through filler and the §4.5 draws.
- **Docs**: research.md §1/§7/§8, market.md §2 (category list), bots.md §4/§7, and GAME_DESIGN lines 36 ("~300 nodes"), 40 ("At least 20 doctrine choices"), 43 (§6 wording), 46 ("top-down tree, root at the bottom, eras upward, discipline columns; List view").

## 8. Work order
| Pkg | Depends on | Scope | Done when |
|---|---|---|---|
| 0 | — | §2 type only (5-line commit by the lead) | typecheck passes |
| A | 0 | `treeLayout.ts`, `TreeView.tsx`, `icons.tsx`, minimap, toggle; the current `GraphView` becomes `ListView`. Tests use current content plus a synthetic 300-node fixture (`makeSyntheticTree(300)`: the current tree cloned with renamed ids). No data edits | tests §9.1–9.9, typecheck, lint; `RULES_HASH` unchanged |
| B | 0 | §4 data (tech, components, categories, segments mix, doctrines, archetypes, rivals), §5 validator, `DOCTRINE_DRAWS`, report threshold, doc diffs | `validate:data` 0 errors; counts match §4.1; tests §9.10–9.11 |
| C | B | §6 tuning; golden replays | 6/6 PASS, fingerprint logged |
| D | A (+B for screen copy) | screenGuides, TechTree/tutorial tests, e2e (tree toggle, focus branch, no-green colour probe) | `npm test`, e2e green |
A and B touch disjoint files. A never reads node ids, and B never edits `src/ui`.

## 9. Test cases
1. **Determinism**: `treeLayout(gameData)` twice, and on a deep copy, gives identical positions and path strings (JSON-equal).
2. **Direction flip**: building with `TREE_ROOT='top'` keeps every x the same, maps y to `H − y − ROW_H`, and swaps the edge anchor sides.
3. **Bands and columns** (root bottom): every era-(e+1) node is above every era-e node; moonshots are above all era-6 nodes; every node lies inside its discipline column; no cell row has > `ROW_MAX` nodes.
4. **Barycentre**: crossings (adjacent-row, same-column edges) after the sweeps ≤ crossings in content order on `gameData`; on a 2×2 fixture with one forced crossing, the result has 0.
5. **Routing**: no routed segment intersects any badge rectangle; parallel segments in one channel are ≥ `LANE_SP` apart (up to the lane cap).
6. **Doctrine fork**: siblings are contiguous in one row and share a trunk. After `queueResearch` and completion of `sw_open_source`, `sw_proprietary_moat` renders `.tt-st-doctrineLocked` with the slash element, and its branch is dashed.
7. **Icons**: `deriveIcon` gives `chip` for `hw_microprocessor_kit` (via kit_computer), `people` for a salaryCost process, `fork` for a doctrine, `rocket` for a moonshot; an explicit `icon` wins; all 44 ids have a glyph path.
8. **Performance**: 20 pan steps cause 0 `NodeBadge` renders. One node's status change re-renders exactly 1 badge. The lit-edge layer re-renders only when the owned set changes. Layout build on the 300-node fixture takes < 25 ms (`[perf]`, `PERF_STRICT`).
9. **Accessibility and toggle**: every badge label has name, type, discipline, era, status and cost. Exactly one node has `tabIndex=0`. ArrowUp from a focused era-1 node moves focus to a higher row in the same column. `Esc` clears the focus branch. Toggling `L` shows the old grid (existing lane test passes), and the hooks of §3.7 exist in both views.
10. **Validator fixtures**, each giving its specific error: two same-discipline alt-route unlockers (`ALT_ROUTE`); a dominated new component; a missing frozen id; a new process with `unitCost ×0.5` (`STACK_CAP` + `NEW_BENEFIT_CAP`); a new process with `rp.all ×1.1` (`NEW_FORBIDDEN_KEY`); a cell of 17 nodes. Real `gameData` gives 0 errors and §4.1 counts (300 nodes, 20 groups, 159 components, 27 categories).
11. **Save compatibility**: a committed M14 save fixture deserializes under the v2 data. Its modifiers equal a fresh recompute, its queue is intact, and all new nodes are unowned.
12. **No green**: every tree palette token (both themes) has hue ∉ [75°, 165°], and discipline accents are ≥ 30° apart.

## 10. Tradeoffs & exploits
| Exploit | Counter-pressure |
|---|---|
| Buy every side branch | Every purchase raises all later costs by 4% of base. A product uses one component per slot, and sidegrades are non-dominated, so the second buy is mostly sunk |
| Own both routes to a model | The duplicate unlock does nothing, and the cost scaling still applies |
| Stack the many small new processes | Every new process carries a harm; `STACK_CAP` holds the best-case stack of each key near the M14 best case: within ln 1.10 (one new 5–10% benefit) or one `ADD_BOUNDS` step for chance/churn/risk keys and brand, quality and morale, within ln 1.20 (two or three small benefits) or two steps for every other key (§12.2); shared knobs are forbidden as benefits |
| New categories as empty, free pools | Demand is carved from existing pools (no new money); rivals get prefs; `pda` dies after era 4; `wearable` pays fees to the phone platform owner |
| 20 doctrines as free buffs | Each option has a harmful term ≥ 0.6 × its largest benefit and locks its sibling; gate 5 forces every option to be viable |
| Tree view hides prerequisites | The side panel, path-to-target and the List view are unchanged |

## 11. Open questions for the owner
1. Existing UI tokens already break "no green anywhere": `--good` (`#34d399` dark / `#046c4e` light) and arguably the Web-era accent teal (`#2dd4bf` / `#0b6b63`). The tree avoids both. Should they be replaced app-wide, and with what (e.g. azure for "good", amber-gold for era 3)? This is outside M15 unless you say otherwise.
2. GAME_DESIGN changes from "own 35–45% of the tree" to an absolute "about 65–130 nodes" (§6). This is a source-of-truth edit and needs your confirmation.

## 12. Implementation notes (work package B, as built)
Where the built content differs from the text above, and why. The validator (`tools/validate/v2.ts`) and tests follow what is built.
1. **Components 106 → 154, not 111 → 159.** The M14 tree has 106 components; §4.3's "+48" is right, the starting figure in §4.3/§9.10 was a miscount.
2. **`STACK_CAP` headroom, per key** (M15-E, lead decision after code review; replaces B's "four maximal new benefits" rule, which allowed |ln| +0.56 on every mul key and let e.g. `churn` reach ×0.35 against ×0.58 in M14). Best-case stack per key (every beneficial non-moonshot value, the best option per doctrine group) against `stackBaseline.ts`:
   - **tight** (the literal §5 rule): `|ln s_new| ≤ |ln s_base| + ln 1.10`, or `s_new ≤ s_base + 1 step` for add keys. Keys: `churn`, `breachChance`, `outageChance`, `privacyRisk`, `quitChance`, `poachChance`, `breakthroughChance`, `moonshotChance`, `brandConsumer`, `brandEnterprise`, `qualityBonus`, `moraleTarget` (`STACK_TIGHT_KEYS`). With the 5% minimum per effect, a tight mul key admits one new contributor;
   - **moderate**: `ln 1.20` for every other mul key, two `ADD_BOUNDS` steps for every other add key (`STACK_HEADROOM_MUL`, `STACK_HEADROOM_ADD_STEPS` in `v2.ts`).
   To fit, M15-E cut or re-keyed the benefits of new nodes only (M14 nodes unchanged; every harm kept or reduced so harm ≥ 0.6 × the largest benefit still holds for every new process and doctrine): one new contributor kept per tight key (`ai_churn_models` churn ×0.91, `ai_fraud_scoring` breachChance ×0.92, `sw_chaos_drills` outageChance ×0.91, `nw_defense_in_depth` privacyRisk ×0.91, `ds_brand_book` brandConsumer +0.05, `ds_customer_success` brandEnterprise +0.05, `ds_craft` qualityBonus +2, `ai_augment_workers` moraleTarget +2); the others moved to keys with room (`hw_closed_loop`/`hw_burn_in` obsolescence ×0.95, `hw_precision_lines` rivalCopySpeed ×0.85, `hw_hand_soldering` crunchOutput ×1.06, `ds_calm_technology` priceSensitivity ×0.94, `ds_data_driven` + `ds_notification_tuning` adRevenue, `ds_customer_success` + `nw_trade_shows` salesEff, `ds_inclusive_panels` candidateSkill +3, `nw_defense_in_depth` boardPressure ×0.92, `sw_feature_flags` burnoutGain ×0.94, `nw_regional_pops` networkEffect ×1.06); moderate keys with three contributors cut to 5–8% each. §4.5, §4.6 and research.md §8 rows 15–20 carry the built numbers. Measured after the change: the largest growths over M14 are |ln| 0.179 (brooksOverhead, computeCost, techDebtGain) and +1 step on the tight add keys.
3. **Three doctrine harms raised** (B; M15-E later cut the benefits and some of these harms again, see 2 and research.md §8) so every option satisfies "harm ≥ 0.6 × largest benefit" (measured in 5% / one-`ADD_BOUNDS`-step units, `NEW_DOCTRINE_HARM`): Modular Services `computeNeed ×1.1 → ×1.15`; Defense in Depth `breachChance ×0.6 → ×0.7` and `devSpeed ×0.92 → ×0.8`; Augment Workers `salaryCost ×1.1 → ×1.15`. The final built values (after M15-E: Modular Services `computeNeed ×1.1`, Defense in Depth `devSpeed ×0.9` with `privacyRisk ×0.91` and `boardPressure ×0.92` instead of breachChance/brandEnterprise, Augment Workers `salaryCost ×1.12`) are in §4.5 and research.md §8.
4. **`ANY_ROUTES`.** M14 measured 3.4% of era ≥ 2 nodes with an `any`, so the threshold stays 0.15; the built tree measures 18.1%.
5. **Dominance.** No M14 pair trips `COMPONENT_DOMINATED`, so `DOMINANCE_ALLOW` is empty. Where a §4.3 sidegrade would have been dominated (`sto_paper_tape`, `sw_threaded_interp`, `con_serial_port`, `sec_signature_scan`, `sw_flat_file_db`, …) difficulty was set just above the dominating part (inside the ±20% band) or one extra low dimension was added (`sw_flat_file_db` has `performance 2`).
6. **`nw_vpn_tunnels`** keeps the spec's single-entry `any [sw_sec_crypto]`. `hw_chiplets`, `sw_microkernel` and `sw_offline_web_apps` use real two-entry `any` lists (move-one-`all`-into-`any`).
7. Extra validator rules beyond §5, all cheap and all holding: `NEW_DOCTRINE_HARM`, `NEW_COST_RANGE` (new process [22, 45], new doctrine [15, 25]), `NEW_PROCESS_MIX` (≥ 40% cross-discipline, ≥ 25% any-of), `DUPLICATE_NAME`, and `Token Ring` / `E Ink` / `GPS` in the real-name list.
8. `icon` is set on 12 new nodes where the derived glyph would be wrong (joysticks, light pens, tablets, serial/token/satellite links, location, haptics, health sensing, chatter bot, flat-file database, low-code).

## 13. Balance as built (work package C)
Final check: `npm run balance -- --runs 200 --difficulty hard` → **6/6 PASS** (fingerprint `adc33c45ba65aa08`, rules hash `5d43cc9a34f385eb`): hardware 53.5 / platform 56 / saas 55 / moonshot 48.5 (spread 7.5 pp; M14 46–56.5), random and naive 100% loss, probes ≤ 3%, doctrines 42/42, median win tick 2769. The §6 levers did not apply: the gap came from three structural effects of the bigger tree, fixed at the cause.
1. **Era pacing.** Era progress is `eraTechTarget × nodesInEra`, a tree share; with ~1.5× the nodes per era, eras 5–6 slipped to their window caps. `world.eraTechTarget` 0.6 → 0.37 restores the M14 absolute discovery count (era 4/5/6 back at the M14 ticks; inert-player timing unchanged).
2. **Filler research.** The bots' "no idle researcher" filler bought every cheap new era 1–3 node, and under `1 + k·purchasedCount` that made all later research ~28% dearer. Filler now stays within one era of the world and skips tech that leads to nothing the archetype uses (bots.md §2.1). Median `purchasedCount` of wins vs M14 (the §6 check): hardware 115 vs 109 (+6%), platform 113 vs 132 (−14%), saas 162 vs 147 (+10%), moonshot 158 vs 148 (+7%).
3. **Carved-out demand.** `security_suite`, `pda` and `wearable` took demand from business_db, pc and smartphone, which no archetype sold. `enterprise_saas` now sells security_suite; both hardware archetypes sell pda and wearable.
Then per-path primary knobs: `legacy.minThirdParty` 0.5 → 0.7, `marketCap.threshold` 5.6e13 → 7.0e13, `moonshot.costMult` 2.5 → 1.85, `dominance.share` 0.5 → 0.45, `rivals.arch.hardwareTitan.quality` 76 → 72. No M14 or M15 node modifier changed; `research.k`, `eraMult`, `moonshotDefaults` unchanged.

## 14. As built: tree view (packages A and D)
Owner-approved after a lead review rejected the first pass (gutter-routed wires read as a circuit board). Differences from §3:
- **Edges:** no gutter or lane routing. Every same-column edge is one direct curve (root side → leaf side). Cross-discipline prerequisites are not drawn by default: the child badge shows one small dot per foreign prerequisite in that discipline's accent, and its aria-label adds "also requires X techs". The real cross curves appear only in the highlight layer for the selected or targeted chain, so focus-branch does not show touching cross edges. §9.5 (routing test) was dropped; `CHANNEL_LANES_MAX` / `LANE_SP` are unused.
- **Base edges** sit in their own layer that re-renders only when the locked / doctrine-locked set changes; edges into locked nodes draw at 25%, others at 45%.
- **Geometry:** `SLOT_W` 96, `ROW_MAX` 4, `GUTTER` 12, `RAIL_W` 112, `ROOT_PAD` 36, label threshold `LOD_LABELS` 0.5. Era bands use the max row count across columns, so sparse columns keep gaps (per-column rows would break the shared row index).
- **Opening camera** (owner choice): `OPEN_ZOOM` 0.75, centred horizontally on the frontier (startable / researching / queued) and vertically on the current era band. Fit shows the whole tree. Below the label threshold, only selected / researching / queued / searched labels show, and colliding ones are suppressed in that priority order.
- **Minimap:** 160×104, off by default (toggle button or `M` while the tree has focus); no hide-below-900 px rule.
- **Keys:** `M`, `F`, `Q`, `P` act only while the tree viewport has focus and stop propagation, so they don't switch screens; `L` works anywhere on the Tech screen. `Q` on a doctrine only selects it, so the side panel's lock-out confirm is the only way to adopt one.
- **State:** tree UI state (camera, selection, target, focus branch) resets on new game and load; the Tree/List choice persists (`sa.tech.view`).
- **Palette:** light-mode copper is `#a8381c` (spec said `#a8401c`) for contrast.
