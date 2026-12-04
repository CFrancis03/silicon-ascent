// Deterministic tech-tree layout. Depends only on content, so it is computed once per GameData and cached.
import { DISCIPLINES } from '../../../sim';
import type { Discipline, GameData, TechNode } from '../../../sim';

export const NODE_W = 152;
export const NODE_H = 40;
export const GAP = 10;
export const CELL_COLS = 3;
export const CELL_PAD = 12;
export const CELL_W = CELL_COLS * (NODE_W + GAP) - GAP + CELL_PAD * 2;
export const HEADER_H = 34;
export const LANE_LABEL_W = 110;

export interface PlacedNode {
  node: TechNode;
  x: number;
  y: number;
}

export interface Edge {
  id: string;
  from: string;
  to: string;
  kind: 'all' | 'any';
}

export interface Lane {
  discipline: Discipline;
  y: number;
  height: number;
}

export interface TreeLayout {
  placed: ReadonlyMap<string, PlacedNode>;
  order: readonly string[];
  edges: readonly Edge[];
  lanes: readonly Lane[];
  width: number;
  height: number;
  /** Node ids that depend on each node (reverse edges), for highlighting. */
  dependents: ReadonlyMap<string, readonly string[]>;
}

const CACHE = new WeakMap<object, TreeLayout>();

export function treeLayout(data: GameData): TreeLayout {
  const hit = CACHE.get(data.techTree);
  if (hit) return hit;
  const layout = build(data.techTree);
  CACHE.set(data.techTree, layout);
  return layout;
}

function build(nodes: readonly TechNode[]): TreeLayout {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const cells = new Map<string, TechNode[]>();
  for (const n of nodes) {
    const key = `${n.discipline}:${String(n.era)}`;
    const list = cells.get(key) ?? [];
    list.push(n);
    cells.set(key, list);
  }
  // Slot (col,row) inside each cell: column = depth along same-cell prerequisites.
  const slot = new Map<string, { col: number; row: number }>();
  const laneRows = new Map<Discipline, number>();
  for (const list of cells.values()) {
    const depth = new Map<string, number>();
    const depthOf = (n: TechNode, guard: number): number => {
      const known = depth.get(n.id);
      if (known !== undefined) return known;
      let d = 0;
      if (guard < 8) {
        for (const p of [...n.prereqs.all, ...n.prereqs.any]) {
          const pn = byId.get(p);
          if (pn && pn.discipline === n.discipline && pn.era === n.era) d = Math.max(d, depthOf(pn, guard + 1) + 1);
        }
      }
      depth.set(n.id, d);
      return d;
    };
    const colCount = new Array<number>(CELL_COLS).fill(0);
    for (const n of list) {
      const col = Math.min(CELL_COLS - 1, depthOf(n, 0));
      const row = colCount[col] ?? 0;
      colCount[col] = row + 1;
      slot.set(n.id, { col, row });
    }
    const first = list[0];
    if (first) laneRows.set(first.discipline, Math.max(laneRows.get(first.discipline) ?? 1, ...colCount));
  }
  const lanes: Lane[] = [];
  let y = HEADER_H;
  for (const d of DISCIPLINES) {
    const height = (laneRows.get(d) ?? 1) * (NODE_H + GAP) - GAP + CELL_PAD * 2;
    lanes.push({ discipline: d, y, height });
    y += height;
  }
  const laneY = new Map(lanes.map((l) => [l.discipline, l.y]));
  const placed = new Map<string, PlacedNode>();
  for (const n of nodes) {
    const s = slot.get(n.id) ?? { col: 0, row: 0 };
    placed.set(n.id, {
      node: n,
      x: LANE_LABEL_W + (n.era - 1) * CELL_W + CELL_PAD + s.col * (NODE_W + GAP),
      y: (laneY.get(n.discipline) ?? 0) + CELL_PAD + s.row * (NODE_H + GAP),
    });
  }
  const edges: Edge[] = [];
  const dependents = new Map<string, string[]>();
  for (const n of nodes) {
    const add = (from: string, kind: Edge['kind']): void => {
      if (!placed.has(from)) return;
      edges.push({ id: `${from}>${n.id}`, from, to: n.id, kind });
      const list = dependents.get(from) ?? [];
      list.push(n.id);
      dependents.set(from, list);
    };
    for (const p of n.prereqs.all) add(p, 'all');
    for (const p of n.prereqs.any) add(p, 'any');
  }
  return {
    placed,
    order: nodes.map((n) => n.id),
    edges,
    lanes,
    width: LANE_LABEL_W + 6 * CELL_W,
    height: y,
    dependents,
  };
}

/** SVG path for an edge: right side of the source to left side of the target (or a loop for same-column links). */
export function edgePath(layout: TreeLayout, e: Edge): string {
  const a = layout.placed.get(e.from);
  const b = layout.placed.get(e.to);
  if (!a || !b) return '';
  const x1 = a.x + NODE_W;
  const y1 = a.y + NODE_H / 2;
  const x2 = b.x;
  const y2 = b.y + NODE_H / 2;
  if (x2 >= x1) {
    const dx = Math.max(20, (x2 - x1) / 2);
    return `M${String(x1)},${String(y1)} C${String(x1 + dx)},${String(y1)} ${String(x2 - dx)},${String(y2)} ${String(x2)},${String(y2)}`;
  }
  // Backwards or same column: route from bottom/top centres.
  const ax = a.x + NODE_W / 2;
  const bx = b.x + NODE_W / 2;
  const ay = y2 >= y1 ? a.y + NODE_H : a.y;
  const by = y2 >= y1 ? b.y : b.y + NODE_H;
  const mid = (ay + by) / 2;
  return `M${String(ax)},${String(ay)} C${String(ax)},${String(mid)} ${String(bx)},${String(mid)} ${String(bx)},${String(by)}`;
}

/** Smallest zoom the initial camera will use to fit the starting nodes. */
export const INITIAL_MIN_ZOOM = 0.5;

/**
 * Initial camera: zoom (100% down to INITIAL_MIN_ZOOM) so the box around what the player owns / can research and the
 * era-1 nodes of every lane is on screen, with the lane headers at the top. Pure.
 */
export function initialCamera(layout: TreeLayout, views: ReadonlyMap<string, { status: string }>, w: number, h: number): { x: number; y: number; k: number } {
  const pts: { x: number; y: number }[] = [];
  const firstEra = Math.min(...[...layout.placed.values()].map((p) => p.node.era));
  for (const [id, v] of views) {
    const p = layout.placed.get(id);
    if (p && ['owned', 'researching', 'available'].includes(v.status)) pts.push(p);
  }
  for (const p of layout.placed.values()) if (p.node.era === firstEra) pts.push(p);
  if (pts.length === 0) return { k: 1, x: 0, y: 0 };
  const pad = 16;
  const minX = Math.min(...pts.map((p) => p.x), LANE_LABEL_W) - pad;
  const maxX = Math.max(...pts.map((p) => p.x + NODE_W)) + pad;
  const minY = 0;
  const maxY = Math.max(...pts.map((p) => p.y + NODE_H)) + pad;
  const k = Math.max(INITIAL_MIN_ZOOM, Math.min(1, w / (maxX - minX), h / (maxY - minY)));
  return { k, x: w / 2 - ((minX + maxX) / 2) * k, y: -minY * k };
}
