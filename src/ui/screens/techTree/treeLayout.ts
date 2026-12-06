// Top-down tech-tree layout (docs/specs/tech-tree-v2.md section 3). Deterministic, content-only, cached per GameData.
// Works in abstract rows g (0 = root side); `rowY` is the single place that knows which way the tree grows.
import { DISCIPLINES } from '../../../sim';
import type { Discipline, GameData, TechNode } from '../../../sim';
import type { TechIconId } from '../../../sim/types/content';
import { deriveIcon } from './deriveIcon';

/** Flip this one constant and the whole tree grows from the top instead. */
export const TREE_ROOT: 'bottom' | 'top' = 'bottom';
export type TreeRoot = 'bottom' | 'top';

export const SLOT_W = 104;
export const BADGE = { circle: 44, square: 40, squareR: 10, diamond: 44, star: 56 } as const;
export const LABEL_GAP = 4;
export const LABEL_H = 30;
export const LABEL_MAX_W = 96;
export const ROW_GAP = 28;
export const ROW_H = 44 + LABEL_GAP + LABEL_H + ROW_GAP; // 106
export const GUTTER = 20;
export const RAIL_W = 132;
export const PAD = 24;
export const ROW_MAX = 5;
export const TIER_MAX = 4;
export const CROSS_W = 0.5;
export const SWEEPS = 4;
export const LANE_SP = 4;
export const CHANNEL_LANES_MAX = 6;
export const CORNER_R = 8;
export const LOD_LABELS = 0.55;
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
  /** Polylines (before corner rounding) of every routed edge and trunk, for tests. */
  routes: ReadonlyMap<string, readonly Pt[]>;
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
  const height = 2 * PAD + rowCount * ROW_H;
  const rowY = (row: number): number => (root === 'bottom' ? height - PAD - (row + 1) * ROW_H : PAD + row * ROW_H);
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
    });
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
  const routing = routeEdges({ nodes, byId, placed, columns, root, chY, towardLeaves });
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
    routes: routing.routes,
    towardLeaves,
  };
}

// --- edge routing -----------------------------------------------------------------------------------------

interface RouteCtx {
  nodes: readonly TechNode[];
  byId: ReadonlyMap<string, TechNode>;
  placed: ReadonlyMap<string, TreePlaced>;
  columns: readonly Column[];
  root: TreeRoot;
  chY: (k: number) => number;
  towardLeaves: 1 | -1;
}

interface Plan {
  id: string;
  /** Source leaf-side anchor. */
  sx: number;
  sy: number;
  /** Target (or fork dot) x and its root-side y. */
  tx: number;
  ty: number;
  k1: number;
  k2: number;
  gutterX: number | null;
  gutterKey: string;
  direct: boolean;
  /** Fork trunks end on the dot at the entry-channel lane instead of the badge. */
  toDot: boolean;
  h1: number;
  h2: number;
  vg: number;
}

const f = (n: number): string => String(Math.round(n * 100) / 100);

function leafAnchor(p: TreePlaced, towardLeaves: number): number {
  return p.cy + towardLeaves * p.half;
}
function rootAnchor(p: TreePlaced, towardLeaves: number): number {
  return p.cy - towardLeaves * p.half;
}

/** Greedy interval packing: lowest free lane per segment, in (start, end, id) order. Returns lane per id and the lane count. */
function packLanes(segs: { id: string; a: number; b: number }[], margin: number): { lane: Map<string, number>; lanes: number } {
  segs.sort((p, q) => p.a - q.a || p.b - q.b || (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
  const ends: number[] = [];
  const lane = new Map<string, number>();
  for (const s of segs) {
    let l = ends.findIndex((e) => e + margin < s.a);
    if (l < 0) {
      l = ends.length;
      ends.push(s.b);
    } else ends[l] = s.b;
    lane.set(s.id, l);
  }
  return { lane, lanes: ends.length };
}
const laneOffset = (lane: number, lanes: number): number => {
  const cap = Math.min(lanes, CHANNEL_LANES_MAX);
  return (Math.min(lane, CHANNEL_LANES_MAX - 1) - (cap - 1) / 2) * LANE_SP;
};

function routeEdges(ctx: RouteCtx): { edges: TreeEdge[]; trunks: Trunk[]; routes: Map<string, Pt[]> } {
  const { nodes, placed, columns, chY, towardLeaves } = ctx;
  const plans: Plan[] = [];
  const planOf = new Map<string, Plan>();

  const makePlan = (id: string, s: TreePlaced, tx: number, ty: number, gt: number, toDot: boolean, tcol: number): Plan => {
    const sx = s.x;
    const sy = leafAnchor(s, towardLeaves);
    const k1 = s.g;
    const k2 = gt - 1;
    const direct = s.col === tcol && gt - s.g === 1;
    let gutterX: number | null = null;
    let gutterKey = '';
    if (!direct && k1 !== k2) {
      const c = columns[tcol] as Column;
      const left = c.x - GUTTER / 2;
      const right = c.x + c.w + GUTTER / 2;
      let side: 'l' | 'r';
      if (sx < c.x) side = 'l';
      else if (sx > c.x + c.w) side = 'r';
      else side = Math.abs(sx - left) <= Math.abs(sx - right) ? 'l' : 'r';
      gutterX = side === 'l' ? left : right;
      gutterKey = `${String(tcol)}${side}`;
    }
    const p: Plan = { id, sx, sy, tx, ty, k1, k2, gutterX, gutterKey, direct, toDot, h1: 0, h2: 0, vg: 0 };
    plans.push(p);
    planOf.set(id, p);
    return p;
  };

  // Doctrine forks: options of one group in one row that share a prereq.
  interface ForkSpec {
    trunkId: string;
    from: string;
    members: TreePlaced[];
    dot: Pt;
  }
  const forkOf = new Map<string, ForkSpec>(); // edge id -> fork
  const forks: ForkSpec[] = [];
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
      if (!placed.has(pr)) continue;
      const l = counts.get(pr);
      if (l) l.push(m);
      else counts.set(pr, [m]);
    }
    for (const [pr, ms] of counts) {
      if (ms.length < 2) continue;
      const g0 = ms[0]?.g ?? 0;
      const dot = { x: ms.reduce((a, m) => a + m.x, 0) / ms.length, y: chY(g0 - 1) };
      const spec: ForkSpec = { trunkId: `trunk:${pr}>${gk}`, from: pr, members: ms, dot };
      forks.push(spec);
      for (const m of ms) forkOf.set(`${pr}>${m.id}`, spec);
    }
  }

  const edgeMeta: { id: string; from: string; to: string; kind: 'all' | 'any'; cross: boolean; fork: ForkSpec | null }[] = [];
  for (const n of nodes) {
    const t = placed.get(n.id);
    if (!t) continue;
    const add = (pid: string, kind: 'all' | 'any'): void => {
      const s = placed.get(pid);
      if (!s) return;
      const id = `${pid}>${n.id}`;
      const fork = forkOf.get(id) ?? null;
      edgeMeta.push({ id, from: pid, to: n.id, kind, cross: s.col !== t.col, fork });
      if (!fork) makePlan(id, s, t.x, rootAnchor(t, towardLeaves), t.g, false, t.col);
    };
    for (const p of n.prereqs.all) add(p, 'all');
    for (const p of n.prereqs.any) add(p, 'any');
  }
  for (const fk of forks) {
    const s = placed.get(fk.from);
    const first = fk.members[0];
    if (!s || !first) continue;
    makePlan(fk.trunkId, s, fk.dot.x, fk.dot.y, first.g, true, first.col);
  }

  // Lane assignment per channel and gutter.
  const hSegs = new Map<number, { id: string; a: number; b: number; slot: 1 | 2 }[]>();
  const vSegs = new Map<string, { id: string; a: number; b: number }[]>();
  const pushH = (k: number, id: string, a: number, b: number, slot: 1 | 2): void => {
    const l = hSegs.get(k);
    const seg = { id: `${id}#${String(slot)}`, a: Math.min(a, b), b: Math.max(a, b), slot };
    if (l) l.push(seg);
    else hSegs.set(k, [seg]);
  };
  for (const p of plans) {
    if (p.direct) continue;
    if (p.k1 === p.k2 || p.gutterX === null) {
      pushH(p.k1, p.id, p.sx, p.tx, 1);
      continue;
    }
    pushH(p.k1, p.id, p.sx, p.gutterX, 1);
    pushH(p.k2, p.id, p.gutterX, p.tx, 2);
    const l = vSegs.get(p.gutterKey);
    const seg = { id: p.id, a: Math.min(p.k1, p.k2), b: Math.max(p.k1, p.k2) };
    if (l) l.push(seg);
    else vSegs.set(p.gutterKey, [seg]);
  }
  const hLane = new Map<string, number>();
  for (const [, segs] of hSegs) {
    const { lane, lanes } = packLanes(segs, 6);
    for (const s of segs) hLane.set(s.id, laneOffset(lane.get(s.id) ?? 0, lanes));
  }
  const vLane = new Map<string, number>();
  for (const [key, segs] of vSegs) {
    const { lane, lanes } = packLanes(segs, -1);
    for (const s of segs) vLane.set(`${key}|${s.id}`, laneOffset(lane.get(s.id) ?? 0, lanes));
  }

  // Geometry.
  const routes = new Map<string, Pt[]>();
  const pathOf = new Map<string, { d: string; mid: Pt }>();
  for (const p of plans) {
    if (p.direct) {
      const dy = p.ty - p.sy;
      const d = `M${f(p.sx)},${f(p.sy)} C${f(p.sx)},${f(p.sy + dy * 0.5)} ${f(p.tx)},${f(p.ty - dy * 0.5)} ${f(p.tx)},${f(p.ty)}`;
      const mid = { x: (p.sx + p.tx) / 2, y: (p.sy + p.ty) / 2 };
      pathOf.set(p.id, { d, mid });
      continue;
    }
    const y1 = chY(p.k1) + (hLane.get(`${p.id}#1`) ?? 0);
    const pts: Pt[] = [{ x: p.sx, y: p.sy }];
    if (p.k1 === p.k2 || p.gutterX === null) {
      pts.push({ x: p.sx, y: y1 }, { x: p.tx, y: y1 });
      if (!p.toDot) pts.push({ x: p.tx, y: p.ty });
    } else {
      const y2 = chY(p.k2) + (hLane.get(`${p.id}#2`) ?? 0);
      const gx = p.gutterX + (vLane.get(`${p.gutterKey}|${p.id}`) ?? 0);
      pts.push({ x: p.sx, y: y1 }, { x: gx, y: y1 }, { x: gx, y: y2 }, { x: p.tx, y: y2 });
      if (!p.toDot) pts.push({ x: p.tx, y: p.ty });
    }
    routes.set(p.id, pts);
    pathOf.set(p.id, { d: roundedPath(pts), mid: polyMid(pts) });
  }

  const trunks: Trunk[] = [];
  for (const fk of forks) {
    const pl = pathOf.get(fk.trunkId);
    const route = routes.get(fk.trunkId);
    // The dot sits on the end of the trunk (its entry lane), so branches start exactly where the trunk stops.
    const end = route?.[route.length - 1];
    const dot = end ? { x: end.x, y: end.y } : fk.dot;
    fk.dot = dot;
    trunks.push({ id: fk.trunkId, d: pl?.d ?? '', dot });
  }

  const edges: TreeEdge[] = [];
  for (const m of edgeMeta) {
    const t = placed.get(m.to) as TreePlaced;
    if (m.fork) {
      const trunk = pathOf.get(m.fork.trunkId);
      const dot = m.fork.dot;
      const ty = rootAnchor(t, towardLeaves);
      const midY = (dot.y + ty) / 2;
      const branchD = `M${f(dot.x)},${f(dot.y)} C${f(dot.x)},${f(midY)} ${f(t.x)},${f(midY)} ${f(t.x)},${f(ty)}`;
      edges.push({
        id: m.id, from: m.from, to: m.to, kind: m.kind, d: `${trunk?.d ?? ''} ${branchD}`, branchD, trunkId: m.fork.trunkId,
        cross: m.cross, mid: { x: (dot.x + t.x) / 2, y: midY },
      });
    } else {
      const pl = pathOf.get(m.id);
      edges.push({ id: m.id, from: m.from, to: m.to, kind: m.kind, d: pl?.d ?? '', branchD: null, trunkId: null, cross: m.cross, mid: pl?.mid ?? { x: 0, y: 0 } });
    }
  }
  return { edges, trunks, routes };
}

function roundedPath(raw: Pt[]): string {
  const pts: Pt[] = [];
  for (const p of raw) {
    const last = pts[pts.length - 1];
    if (!last || last.x !== p.x || last.y !== p.y) pts.push(p);
  }
  // Drop collinear middle points so corners are real corners.
  const q: Pt[] = [];
  for (const p of pts) {
    while (q.length >= 2) {
      const a = q[q.length - 2] as Pt;
      const b = q[q.length - 1] as Pt;
      if ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y)) q.pop();
      else break;
    }
    q.push(p);
  }
  const first = q[0];
  if (!first) return '';
  let d = `M${f(first.x)},${f(first.y)}`;
  for (let i = 1; i < q.length; i++) {
    const prev = q[i - 1] as Pt;
    const cur = q[i] as Pt;
    const next = q[i + 1];
    if (!next) {
      d += ` L${f(cur.x)},${f(cur.y)}`;
      break;
    }
    const l1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const l2 = Math.hypot(next.x - cur.x, next.y - cur.y);
    const r = Math.min(CORNER_R, l1 / 2, l2 / 2);
    const ax = cur.x - ((cur.x - prev.x) / l1) * r;
    const ay = cur.y - ((cur.y - prev.y) / l1) * r;
    const bx = cur.x + ((next.x - cur.x) / l2) * r;
    const by = cur.y + ((next.y - cur.y) / l2) * r;
    d += ` L${f(ax)},${f(ay)} Q${f(cur.x)},${f(cur.y)} ${f(bx)},${f(by)}`;
  }
  return d;
}

function polyMid(pts: Pt[]): Pt {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot((pts[i] as Pt).x - (pts[i - 1] as Pt).x, (pts[i] as Pt).y - (pts[i - 1] as Pt).y);
  let acc = total / 2;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc <= l && l > 0) return { x: a.x + ((b.x - a.x) * acc) / l, y: a.y + ((b.y - a.y) * acc) / l };
    acc -= l;
  }
  return pts[0] ?? { x: 0, y: 0 };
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

/** Pure initial camera: fit era 1 and everything owned / researching / available, root edge at the bottom of the viewport. */
export function initialTreeCamera(layout: TreeLayout, views: ReadonlyMap<string, { status: string }>, w: number, h: number): { x: number; y: number; k: number } {
  const first = layout.bands[0];
  const pts: TreePlaced[] = [];
  for (const p of layout.placed.values()) {
    const st = views.get(p.id)?.status;
    if ((first && p.g >= first.g0 && p.g < first.g0 + first.rows) || st === 'owned' || st === 'researching' || st === 'available') pts.push(p);
  }
  if (pts.length === 0) return { k: 1, x: 0, y: 0 };
  const pad = 16;
  const minX = Math.min(...pts.map((p) => p.x - 52)) - pad;
  const maxX = Math.max(...pts.map((p) => p.x + 52)) + pad;
  const minY = Math.min(...pts.map((p) => p.y)) - pad;
  const maxY = Math.max(...pts.map((p) => p.y + ROW_H)) + pad;
  // Labels disappear below LOD_LABELS, so never open below it; a narrow window crops the sides instead.
  const k = Math.min(1, Math.max(LOD_LABELS + 0.05, Math.min(w / (maxX - minX), h / (maxY - minY))));
  // Too wide for the window: keep the left (Hardware) edge in view rather than cropping both sides.
  const x = (maxX - minX) * k > w ? 6 : w / 2 - ((minX + maxX) / 2) * k;
  const y = layout.root === 'bottom' ? h - layout.height * k - 6 : 6;
  return { k, x, y };
}
