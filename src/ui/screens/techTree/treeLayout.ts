// Top-down tech-tree layout (docs/specs/tech-tree-v2.md section 3). Deterministic, content-only, cached per GameData.
// Works in abstract rows g (0 = root side); `rowY` is the single place that knows which way the tree grows.
import { DISCIPLINES } from '../../../sim';
import type { Discipline, GameData, TechNode } from '../../../sim';
import type { TechIconId } from '../../../sim/types/content';
import { deriveIcon } from './deriveIcon';

/** Flip this one constant and the whole tree grows from the top instead. */
export const TREE_ROOT: 'bottom' | 'top' = 'bottom';
export type TreeRoot = 'bottom' | 'top';

export const SLOT_W = 96;
export const BADGE = { circle: 44, square: 40, squareR: 10, diamond: 44, star: 56 } as const;
export const LABEL_GAP = 4;
export const LABEL_H = 30;
export const LABEL_MAX_W = 92;
export const ROW_GAP = 28;
export const ROW_H = 44 + LABEL_GAP + LABEL_H + ROW_GAP; // 106
export const GUTTER = 12;
export const RAIL_W = 112;
export const PAD = 24;
/** Extra room on the root side for the discipline pills under (or over) the first row's labels. */
export const ROOT_PAD = 36;
/** Opening zoom: above LOD_LABELS so tech names show. */
export const OPEN_ZOOM = 0.75;
export const ROW_MAX = 4;
export const TIER_MAX = 4;
export const CROSS_W = 0.5;
export const SWEEPS = 4;
export const LOD_LABELS = 0.5;
export const LOD_DOTS = 0.3;

export type Shape = 'circle' | 'square' | 'diamond' | 'star';
const SHAPE_OF = { tech: 'circle', process: 'square', doctrine: 'diamond', moonshot: 'star' } as const;
const HALF: Record<Shape, number> = { circle: 22, square: 20, diamond: 22, star: 28 };

export interface Pt {
  x: number;
  y: number;
}

export interface TreePlaced {
  node: TechNode;
  id: string;
  /** Column index into DISCIPLINES. */
  col: number;
  /** Abstract row (0 = root side). Moonshots sit in the last row. */
  g: number;
  /** Badge centre. */
  x: number;
  cy: number;
  /** Top of the row cell (the whole cell, channel included). */
  y: number;
  shape: Shape;
  half: number;
  icon: TechIconId;
  /** Disciplines of prerequisites that live in another column: drawn as "requires" chips on the badge, not as wires. */
  foreign: Discipline[];
}

export interface TreeEdge {
  id: string;
  from: string;
  to: string;
  kind: 'all' | 'any';
  /** Full path (for a fork edge: the shared trunk plus its own branch). */
  d: string;
  /** Fork edges only: the part that is unique to this edge. */
  branchD: string | null;
  trunkId: string | null;
  cross: boolean;
  mid: Pt;
}

export interface Trunk {
  id: string;
  d: string;
  dot: Pt;
}

export interface Band {
  key: string;
  /** Era number, or null for the moonshot stripe. */
  era: number | null;
  g0: number;
  rows: number;
  y: number;
  h: number;
}

export interface Column {
  discipline: Discipline;
  /** Left edge of the slot area (gutters excluded). */
  x: number;
  w: number;
  slots: number;
}

export interface EraGroup {
  era: number | null;
  ids: string[];
}

export interface TreeLayout {
  root: TreeRoot;
  placed: ReadonlyMap<string, TreePlaced>;
  /** Reading order: era, then column, then row, then slot; the moonshot stripe last. */
  order: readonly string[];
  eraGroups: readonly EraGroup[];
  edges: readonly TreeEdge[];
  trunks: readonly Trunk[];
  bands: readonly Band[];
  columns: readonly Column[];
  width: number;
  height: number;
  rowCount: number;
  /** Node ids on each abstract row, left to right. */
  rows: ReadonlyMap<number, readonly string[]>;
  dependents: ReadonlyMap<string, readonly string[]>;
  /** +1 / -1: the y direction of "toward the leaves". */
  towardLeaves: 1 | -1;
}

export interface BuildOptions {
  root?: TreeRoot;
  /** Barycentre sweeps; 0 keeps content order (used to measure the improvement). */
  sweeps?: number;
}

const CACHE = new WeakMap<object, TreeLayout>();

export function treeLayout(data: GameData): TreeLayout {
  const hit = CACHE.get(data.techTree);
  if (hit) return hit;
  const layout = buildTreeLayout(data);
  CACHE.set(data.techTree, layout);
  return layout;
}

// --- building ---------------------------------------------------------------------------------------------

interface Unit {
  nodes: TechNode[];
  tier: number;
  key: number;
}
interface RowCell {
  g: number;
  col: number;
  units: Unit[];
}

export function buildTreeLayout(data: GameData, opts: BuildOptions = {}): TreeLayout {
  const sweeps = opts.sweeps ?? SWEEPS;
  const swept = buildInner(data, opts.root ?? TREE_ROOT, sweeps);
  if (sweeps === 0) return swept;
  // The sweeps are a heuristic: never let them end up worse than content order.
  const plain = buildInner(data, opts.root ?? TREE_ROOT, 0);
  return adjacentCrossings(swept) <= adjacentCrossings(plain) ? swept : plain;
}

function buildInner(data: GameData, root: TreeRoot, sweeps: number): TreeLayout {
  const nodes = data.techTree;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const colOf = new Map<Discipline, number>(DISCIPLINES.map((d, i) => [d, i]));
  const towardLeaves: 1 | -1 = root === 'bottom' ? -1 : 1;

  // 1. Tiers inside each (discipline, era) cell; moonshots are laid out separately.
  const cells = new Map<string, TechNode[]>();
  const moons: TechNode[] = [];
  for (const n of nodes) {
    if (n.type === 'moonshot') {
      moons.push(n);
      continue;
    }
    const key = `${n.discipline}:${String(n.era)}`;
    const list = cells.get(key);
    if (list) list.push(n);
    else cells.set(key, [n]);
  }
  const tierMemo = new Map<string, number>();
  const tierOf = (n: TechNode, guard: number): number => {
    const known = tierMemo.get(n.id);
    if (known !== undefined) return known;
    let t = 0;
    if (guard < 12) {
      for (const p of [...n.prereqs.all, ...n.prereqs.any]) {
        const pn = byId.get(p);
        if (pn && pn.type !== 'moonshot' && pn.discipline === n.discipline && pn.era === n.era) t = Math.max(t, tierOf(pn, guard + 1) + 1);
      }
    }
    t = Math.min(TIER_MAX - 1, t);
    tierMemo.set(n.id, t);
    return t;
  };

  // 2. Units (a node, or a doctrine group's options in this cell) chunked into rows of at most ROW_MAX.
  const chunk = (units: Unit[]): Unit[][] => {
    const rows: Unit[][] = [];
    let cur: Unit[] = [];
    let len = 0;
    for (const u of units) {
      if (cur.length > 0 && len + u.nodes.length > ROW_MAX) {
        rows.push(cur);
        cur = [];
        len = 0;
      }
      cur.push(u);
      len += u.nodes.length;
    }
    if (cur.length > 0) rows.push(cur);
    return rows;
  };
  const cellRows = new Map<string, Unit[][]>();
  for (const [key, list] of cells) {
    const groups = new Map<string, Unit>();
    const units: Unit[] = [];
    for (const n of list) {
      const t = tierOf(n, 0);
      if (n.type === 'doctrine' && n.doctrineGroup !== null) {
        const g = groups.get(n.doctrineGroup);
        if (g) {
          g.nodes.push(n);
          g.tier = Math.max(g.tier, t);
          continue;
        }
        const u: Unit = { nodes: [n], tier: t, key: 0 };
        groups.set(n.doctrineGroup, u);
        units.push(u);
        continue;
      }
      units.push({ nodes: [n], tier: t, key: 0 });
    }
    const rows: Unit[][] = [];
    for (let t = 0; t < TIER_MAX; t++) rows.push(...chunk(units.filter((u) => u.tier === t)));
    cellRows.set(key, rows);
  }

  // 3. Bands: era e gets as many rows as its fullest cell; the moonshot stripe goes last.
  const bands: Omit<Band, 'y' | 'h'>[] = [];
  const rowCells: RowCell[] = [];
  let g = 0;
  for (let era = 1; era <= 6; era++) {
    let rows = 1;
    for (const d of DISCIPLINES) rows = Math.max(rows, cellRows.get(`${d}:${String(era)}`)?.length ?? 0);
    for (const d of DISCIPLINES) {
      (cellRows.get(`${d}:${String(era)}`) ?? []).forEach((units, i) => rowCells.push({ g: g + i, col: colOf.get(d) ?? 0, units }));
    }
    bands.push({ key: `era${String(era)}`, era, g0: g, rows });
    g += rows;
  }
  if (moons.length > 0) {
    let rows = 1;
    for (const d of DISCIPLINES) {
      const list = moons.filter((n) => n.discipline === d).map((n): Unit => ({ nodes: [n], tier: 0, key: 0 }));
      const ch = chunk(list);
      rows = Math.max(rows, ch.length);
      ch.forEach((units, i) => rowCells.push({ g: g + i, col: colOf.get(d) ?? 0, units }));
    }
    bands.push({ key: 'moon', era: null, g0: g, rows });
    g += rows;
  }
  const rowCount = g;

  // 4. Width.
  const slots = DISCIPLINES.map(() => 1);
  for (const rc of rowCells) slots[rc.col] = Math.max(slots[rc.col] ?? 1, rc.units.reduce((a, u) => a + u.nodes.length, 0));
  const columns: Column[] = [];
  let cx = RAIL_W;
  DISCIPLINES.forEach((d, i) => {
    const s = slots[i] ?? 1;
    columns.push({ discipline: d, x: cx + GUTTER, w: s * SLOT_W, slots: s });
    cx += s * SLOT_W + 2 * GUTTER;
  });
  const width = cx + PAD;
  const height = 2 * PAD + ROOT_PAD + rowCount * ROW_H;
  const rowY = (row: number): number => (root === 'bottom' ? height - PAD - ROOT_PAD - (row + 1) * ROW_H : PAD + ROOT_PAD + row * ROW_H);
  const badgeOff = root === 'bottom' ? ROW_GAP : 0;
  const chY = (k: number): number => (root === 'bottom' ? rowY(k) + ROW_GAP / 2 : rowY(k) + ROW_H - ROW_GAP / 2);

  // 5. Barycentre ordering.
  const rowGOf = new Map<string, number>();
  const colIdx = new Map<string, number>();
  for (const rc of rowCells) for (const u of rc.units) for (const n of u.nodes) {
    rowGOf.set(n.id, rc.g);
    colIdx.set(n.id, rc.col);
  }
  const dependentsAll = new Map<string, string[]>();
  for (const n of nodes) {
    for (const p of [...n.prereqs.all, ...n.prereqs.any]) {
      if (!byId.has(p)) continue;
      const l = dependentsAll.get(p);
      if (l) l.push(n.id);
      else dependentsAll.set(p, [n.id]);
    }
  }
  const xOf = new Map<string, number>();
  const place = (rc: RowCell): void => {
    const len = rc.units.reduce((a, u) => a + u.nodes.length, 0);
    const col = columns[rc.col] as Column;
    let slot = (col.slots - len) / 2;
    for (const u of rc.units) for (const n of u.nodes) {
      xOf.set(n.id, col.x + slot * SLOT_W + SLOT_W / 2);
      slot++;
    }
  };
  for (const rc of rowCells) place(rc);
  const byRow = new Map<number, RowCell[]>();
  for (const rc of rowCells) {
    const l = byRow.get(rc.g);
    if (l) l.push(rc);
    else byRow.set(rc.g, [rc]);
  }
  const nodeKey = (n: TechNode, nbrs: readonly string[]): number => {
    const gn = rowGOf.get(n.id) ?? 0;
    let sw = 0;
    let sx = 0;
    for (const m of nbrs) {
      const gm = rowGOf.get(m);
      const xm = xOf.get(m);
      if (gm === undefined || xm === undefined) continue;
      const w = (colIdx.get(m) === colIdx.get(n.id) ? 1 : CROSS_W) / Math.max(1, Math.abs(gn - gm));
      sw += w;
      sx += w * xm;
    }
    return sw > 0 ? sx / sw : (xOf.get(n.id) ?? 0);
  };
  for (let s = 0; s < sweeps; s++) {
    const up = s % 2 === 0; // rootward -> leafward first
    for (let i = 0; i < rowCount; i++) {
      const row = up ? i : rowCount - 1 - i;
      for (const rc of byRow.get(row) ?? []) {
        if (rc.units.length < 2) continue;
        const slotOf = new Map<Unit, number>(rc.units.map((u, idx) => [u, idx]));
        for (const u of rc.units) {
          let sum = 0;
          for (const n of u.nodes) {
            const nbrs = up
              ? [...n.prereqs.all, ...n.prereqs.any].filter((m) => (rowGOf.get(m) ?? Infinity) < row)
              : (dependentsAll.get(n.id) ?? []).filter((m) => (rowGOf.get(m) ?? -1) > row);
            sum += nodeKey(n, nbrs);
          }
          u.key = sum / u.nodes.length;
        }
        rc.units.sort((a, b) => a.key - b.key || (slotOf.get(a) ?? 0) - (slotOf.get(b) ?? 0) || (a.nodes[0]?.id ?? '').localeCompare(b.nodes[0]?.id ?? ''));
        place(rc);
      }
    }
  }

  // 6. Coordinates.
  const placed = new Map<string, TreePlaced>();
  const rowsMap = new Map<number, string[]>();
  for (const rc of rowCells) for (const u of rc.units) for (const n of u.nodes) {
    const shape = SHAPE_OF[n.type];
    const y = rowY(rc.g);
    placed.set(n.id, {
      node: n,
      id: n.id,
      col: rc.col,
      g: rc.g,
      x: xOf.get(n.id) ?? 0,
      y,
      cy: y + badgeOff + 22,
      shape,
      half: HALF[shape],
      icon: deriveIcon(n, data),
      foreign: [],
    });
  }
  for (const p of placed.values()) {
    for (const pr of [...p.node.prereqs.all, ...p.node.prereqs.any]) {
      const q = placed.get(pr);
      if (q && q.col !== p.col) p.foreign.push(q.node.discipline);
    }
  }
  for (const p of placed.values()) {
    const l = rowsMap.get(p.g);
    if (l) l.push(p.id);
    else rowsMap.set(p.g, [p.id]);
  }
  for (const l of rowsMap.values()) l.sort((a, b) => (placed.get(a)?.x ?? 0) - (placed.get(b)?.x ?? 0) || a.localeCompare(b));

  const bandOut: Band[] = bands.map((b) => {
    const top = Math.min(rowY(b.g0), rowY(b.g0 + b.rows - 1));
    return { ...b, y: top, h: b.rows * ROW_H };
  });

  // Reading order: era, column, row (root to leaf), slot.
  const eraGroups: EraGroup[] = [];
  for (const b of bandOut) {
    const ids: string[] = [];
    for (let c = 0; c < DISCIPLINES.length; c++) {
      for (let r = b.g0; r < b.g0 + b.rows; r++) {
        for (const id of rowsMap.get(r) ?? []) if (placed.get(id)?.col === c) ids.push(id);
      }
    }
    eraGroups.push({ era: b.era, ids });
  }
  const order = eraGroups.flatMap((e) => e.ids);

  // 7. Edges.
  const routing = routeEdges({ nodes, placed, chY, towardLeaves });
  const dependents = new Map<string, readonly string[]>(dependentsAll);

  return {
    root,
    placed,
    order,
    eraGroups,
    edges: routing.edges,
    trunks: routing.trunks,
    bands: bandOut,
    columns,
    width,
    height,
    rowCount,
    rows: rowsMap,
    dependents,
    towardLeaves,
  };
}

// --- edges ---------------------------------------------------------------------------------------------------
// Every edge is one direct curve from the parent's leaf side to the child's root side. Cross-discipline prerequisites are
// not drawn by default (the view shows a "requires" chip on the child); their curves are used by the highlight layer.

interface RouteCtx {
  nodes: readonly TechNode[];
  placed: ReadonlyMap<string, TreePlaced>;
  chY: (k: number) => number;
  towardLeaves: 1 | -1;
}

const f = (n: number): string => String(Math.round(n * 100) / 100);
const curve = (x1: number, y1: number, x2: number, y2: number): string => {
  const dy = y2 - y1;
  return `M${f(x1)},${f(y1)} C${f(x1)},${f(y1 + dy * 0.5)} ${f(x2)},${f(y2 - dy * 0.5)} ${f(x2)},${f(y2)}`;
};
const leafAnchor = (p: TreePlaced, tl: number): number => p.cy + tl * p.half;
const rootAnchor = (p: TreePlaced, tl: number): number => p.cy - tl * p.half;

function routeEdges(ctx: RouteCtx): { edges: TreeEdge[]; trunks: Trunk[] } {
  const { nodes, placed, chY, towardLeaves } = ctx;
  interface ForkSpec {
    trunkId: string;
    from: string;
    dot: Pt;
    d: string;
  }
  const forkOf = new Map<string, ForkSpec>();
  const trunks: Trunk[] = [];
  const byGroup = new Map<string, TreePlaced[]>();
  for (const n of nodes) {
    const p = placed.get(n.id);
    if (!p || n.type !== 'doctrine' || n.doctrineGroup === null) continue;
    const k = `${n.doctrineGroup}:${String(p.g)}`;
    const l = byGroup.get(k);
    if (l) l.push(p);
    else byGroup.set(k, [p]);
  }
  for (const [gk, members] of byGroup) {
    if (members.length < 2) continue;
    const counts = new Map<string, TreePlaced[]>();
    for (const m of members) for (const pr of [...m.node.prereqs.all, ...m.node.prereqs.any]) {
      const s = placed.get(pr);
      if (!s || s.col !== m.col) continue;
      const l = counts.get(pr);
      if (l) l.push(m);
      else counts.set(pr, [m]);
    }
    for (const [pr, ms] of counts) {
      const s = placed.get(pr);
      const first = ms[0];
      if (ms.length < 2 || !s || !first) continue;
      const dot = { x: ms.reduce((a, m) => a + m.x, 0) / ms.length, y: chY(first.g - 1) };
      const spec: ForkSpec = { trunkId: `trunk:${pr}>${gk}`, from: pr, dot, d: curve(s.x, leafAnchor(s, towardLeaves), dot.x, dot.y) };
      trunks.push({ id: spec.trunkId, d: spec.d, dot });
      for (const m of ms) forkOf.set(`${pr}>${m.id}`, spec);
    }
  }
  const edges: TreeEdge[] = [];
  for (const n of nodes) {
    const t = placed.get(n.id);
    if (!t) continue;
    const add = (pid: string, kind: 'all' | 'any'): void => {
      const s = placed.get(pid);
      if (!s) return;
      const id = `${pid}>${n.id}`;
      const cross = s.col !== t.col;
      const ty = rootAnchor(t, towardLeaves);
      const fork = forkOf.get(id);
      if (fork) {
        const branchD = curve(fork.dot.x, fork.dot.y, t.x, ty);
        edges.push({ id, from: pid, to: n.id, kind, d: `${fork.d} ${branchD}`, branchD, trunkId: fork.trunkId, cross, mid: { x: (fork.dot.x + t.x) / 2, y: (fork.dot.y + ty) / 2 } });
        return;
      }
      const sy = leafAnchor(s, towardLeaves);
      edges.push({ id, from: pid, to: n.id, kind, d: curve(s.x, sy, t.x, ty), branchD: null, trunkId: null, cross, mid: { x: (s.x + t.x) / 2, y: (sy + ty) / 2 } });
    };
    for (const p of n.prereqs.all) add(p, 'all');
    for (const p of n.prereqs.any) add(p, 'any');
  }
  return { edges, trunks };
}

// --- helpers for the view and tests ------------------------------------------------------------------------

/** Bounding box of a badge (its shape), for hit tests. */
export function badgeRect(p: TreePlaced): { x0: number; y0: number; x1: number; y1: number } {
  return { x0: p.x - p.half, x1: p.x + p.half, y0: p.cy - p.half, y1: p.cy + p.half };
}

/** Crossings between edges that join adjacent rows of one column (the ones the barycentre sweeps minimise). */
export function adjacentCrossings(layout: TreeLayout): number {
  const segs: { g: number; ax: number; bx: number }[] = [];
  for (const e of layout.edges) {
    const a = layout.placed.get(e.from);
    const b = layout.placed.get(e.to);
    if (!a || !b || a.col !== b.col || b.g - a.g !== 1) continue;
    segs.push({ g: a.g, ax: a.x, bx: b.x });
  }
  let n = 0;
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const s = segs[i] as { g: number; ax: number; bx: number };
      const t = segs[j] as { g: number; ax: number; bx: number };
      if (s.g === t.g && (s.ax - t.ax) * (s.bx - t.bx) < 0) n++;
    }
  }
  return n;
}

export interface OpenCtx {
  /** Current world era (the band the view centres on vertically). */
  era: number;
  /** Queued node ids (part of the frontier). */
  queued?: ReadonlySet<string>;
}

/**
 * Pure opening camera at a readable zoom (OPEN_ZOOM). In era 1 it sits at the bottom-left corner of the tree, so the
 * first lane (its header is an overlay at the top of the viewport) and the era-1 row with the root are on screen.
 * Later it centres horizontally on the player's frontier (startable, queued and researching nodes) and vertically on
 * the current era band.
 */
export function initialTreeCamera(
  layout: TreeLayout,
  views: ReadonlyMap<string, { status: string }>,
  w: number,
  h: number,
  ctx: OpenCtx = { era: 1 },
): { x: number; y: number; k: number } {
  const k = OPEN_ZOOM;
  const xs: number[] = [];
  for (const p of layout.placed.values()) {
    const st = views.get(p.id)?.status;
    if (st === 'researching' || st === 'available' || ctx.queued?.has(p.id)) xs.push(p.x);
  }
  const band = layout.bands.find((b) => b.era === ctx.era) ?? layout.bands[0];
  const clamp = (v: number, lo: number, hi: number): number => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  const fx = xs.length > 0 ? (Math.min(...xs) + Math.max(...xs)) / 2 : layout.width / 2;
  const cy = band ? band.y + band.h / 2 : layout.height / 2;
  const m = 6;
  if (ctx.era <= 1) {
    return { k, x: m, y: Math.min(m, h - layout.height * k - m) };
  }
  return {
    k,
    x: clamp(w / 2 - fx * k, w - layout.width * k - m, m),
    y: clamp(h / 2 - cy * k, h - layout.height * k - m, m),
  };
}

/** A label that may need to be hidden at low zoom. Positions are canvas units; `prio` 0 is the most important. */
export interface LabelCand {
  id: string;
  x: number;
  y: number;
  prio: number;
}

/** Counter-scaled compact labels: 160 canvas units wide, two 10.5px (screen) lines. */
export const COMPACT_LABEL_W = 160;

/** Greedy: the highest-priority labels keep their box, any later one whose box intersects an earlier one is hidden. */
export function suppressedLabels(cands: readonly LabelCand[], k: number): Set<string> {
  const hidden = new Set<string>();
  const kept: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const hh = (2 * 1.15 * 10.5 + 2) / k;
  const ww = COMPACT_LABEL_W;
  const sorted = [...cands].sort((a, b) => a.prio - b.prio || a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  for (const c of sorted) {
    const r = { x0: c.x - ww / 2, x1: c.x + ww / 2, y0: c.y, y1: c.y + hh };
    if (kept.some((o) => r.x0 < o.x1 && o.x0 < r.x1 && r.y0 < o.y1 && o.y0 < r.y1)) hidden.add(c.id);
    else kept.push(r);
  }
  return hidden;
}
