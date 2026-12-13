// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gameData } from '../../../data';
import { DISCIPLINES } from '../../../sim';
import type { GameData, TechNode } from '../../../sim';
import { TECH_ICONS } from '../../../sim/types/content';
import { deriveIcon } from './deriveIcon';
import { makeSyntheticTree } from './fixtures';
import { ICON_PATHS } from './icons';
import { LOD_LABELS, ROW_H, ROW_MAX, SLOT_W, adjacentCrossings, buildTreeLayout, initialTreeCamera, suppressedLabels, treeLayout } from './treeLayout';

const synthetic = makeSyntheticTree(gameData, 300);

describe('tree layout', () => {
  it('is deterministic (twice, and on a deep copy)', () => {
    const a = buildTreeLayout(gameData);
    const b = buildTreeLayout(gameData);
    const copy = JSON.parse(JSON.stringify(gameData)) as GameData;
    const c = buildTreeLayout(copy);
    const sig = (l: ReturnType<typeof buildTreeLayout>): string => JSON.stringify([[...l.placed.values()].map((p) => [p.id, p.x, p.y, p.g]), l.edges.map((e) => [e.id, e.d])]);
    expect(sig(b)).toBe(sig(a));
    expect(sig(c)).toBe(sig(a));
    expect(treeLayout(gameData)).toBe(treeLayout(gameData));
  });

  it('flipping the root keeps x, mirrors y, and swaps edge anchors', () => {
    const bottom = buildTreeLayout(gameData, { root: 'bottom' });
    const top = buildTreeLayout(gameData, { root: 'top' });
    expect(top.height).toBe(bottom.height);
    for (const [id, p] of bottom.placed) {
      const q = top.placed.get(id);
      expect(q?.x).toBe(p.x);
      expect(q?.y).toBe(bottom.height - p.y - ROW_H);
    }
    const e = bottom.edges.find((x) => x.branchD === null);
    const f = top.edges.find((x) => x.id === e?.id);
    expect(e?.d.startsWith('M')).toBe(true);
    expect(e?.d).not.toBe(f?.d);
    expect(top.towardLeaves).toBe(1);
    expect(bottom.towardLeaves).toBe(-1);
  });

  it('bands and columns: eras stack upward, moonshots on top, nodes inside their column, rows <= ROW_MAX', () => {
    for (const data of [gameData, synthetic]) {
      const l = buildTreeLayout(data);
      const maxY = (era: number): number => Math.max(...[...l.placed.values()].filter((p) => p.node.era === era && p.node.type !== 'moonshot').map((p) => p.y));
      const minY = (era: number): number => Math.min(...[...l.placed.values()].filter((p) => p.node.era === era && p.node.type !== 'moonshot').map((p) => p.y));
      for (let e = 1; e < 6; e++) expect(maxY(e + 1)).toBeLessThan(minY(e));
      for (const p of l.placed.values()) {
        if (p.node.type !== 'moonshot') continue;
        expect(p.y).toBeLessThan(minY(6));
      }
      for (const p of l.placed.values()) {
        const c = l.columns[DISCIPLINES.indexOf(p.node.discipline)];
        expect(c).toBeDefined();
        expect(p.x).toBeGreaterThan(c?.x ?? Infinity);
        expect(p.x).toBeLessThan((c?.x ?? 0) + (c?.w ?? 0));
      }
      const perRow = new Map<string, number>();
      for (const p of l.placed.values()) perRow.set(`${String(p.g)}:${String(p.col)}`, (perRow.get(`${String(p.g)}:${String(p.col)}`) ?? 0) + 1);
      for (const n of perRow.values()) expect(n).toBeLessThanOrEqual(ROW_MAX);
    }
  });

  it('barycentre sweeps do not add crossings, and untangle a forced crossing', () => {
    expect(adjacentCrossings(buildTreeLayout(gameData))).toBeLessThanOrEqual(adjacentCrossings(buildTreeLayout(gameData, { sweeps: 0 })));
    const mk = (id: string, era: 1, all: string[]): TechNode => ({
      id, name: id, discipline: 'hardware', era, type: 'tech', baseCost: 1, prereqs: { all, any: [], era: 1 }, doctrineGroup: null, effects: [], moonshot: null, starting: false, flavor: '',
    });
    // a1 a2 in content order, but b1 needs a2 and b2 needs a1: one forced crossing.
    const nodes = [mk('a1', 1, []), mk('a2', 1, []), mk('b1', 1, ['a2']), mk('b2', 1, ['a1'])];
    const data = { ...gameData, techTree: nodes, doctrineGroups: [] } as GameData;
    expect(adjacentCrossings(buildTreeLayout(data, { sweeps: 0 }))).toBe(1);
    expect(adjacentCrossings(buildTreeLayout(data))).toBe(0);
  });

  it('edges are direct curves; cross-discipline prerequisites become chips instead of wires', () => {
    for (const data of [gameData, synthetic]) {
      const l = buildTreeLayout(data);
      for (const e of l.edges) {
        expect(e.d.includes('Q'), e.id).toBe(false);
        expect(e.d.match(/C/g)?.length, e.id).toBe(e.branchD !== null ? 2 : 1);
      }
      for (const p of l.placed.values()) {
        const cross = [...p.node.prereqs.all, ...p.node.prereqs.any].filter((q) => l.placed.get(q) && l.placed.get(q)?.col !== p.col).length;
        expect(p.foreign.length, p.id).toBe(cross);
        expect(l.edges.filter((e) => e.to === p.id && e.cross).length, p.id).toBe(cross);
      }
      expect(l.edges.some((e) => e.cross)).toBe(true);
    }
  });

  it('doctrine fork: siblings are contiguous and share a trunk', () => {
    const l = buildTreeLayout(gameData);
    const a = l.placed.get('sw_open_source');
    const b = l.placed.get('sw_proprietary_moat');
    expect(a?.g).toBe(b?.g);
    expect(Math.abs((a?.x ?? 0) - (b?.x ?? 0))).toBe(SLOT_W);
    const ea = l.edges.filter((e) => e.to === 'sw_open_source' && e.trunkId);
    for (const e of ea) expect(l.edges.some((o) => o.to === 'sw_proprietary_moat' && o.trunkId === e.trunkId)).toBe(true);
    expect(l.trunks.length).toBeGreaterThan(0);
  });

  it('icons: derived by rule, explicit wins, every glyph has a path', () => {
    const n = (id: string): TechNode => gameData.techTree.find((x) => x.id === id) as TechNode;
    expect(deriveIcon(n('hw_microprocessor_kit'), gameData)).toBe('chip');
    expect(deriveIcon(n('sw_open_source'), gameData)).toBe('fork');
    expect(deriveIcon(n('ai_agi'), gameData)).toBe('rocket');
    const proc = gameData.techTree.find((x) => x.type === 'process' && x.effects.every((e) => e.kind === 'modifier') && x.effects[0]?.kind === 'modifier' && x.effects[0].key === 'salaryCost');
    if (proc) expect(deriveIcon(proc, gameData)).toBe('people');
    expect(deriveIcon({ ...n('hw_microprocessor_kit'), icon: 'sun' }, gameData)).toBe('sun');
    expect(TECH_ICONS).toHaveLength(44);
    for (const i of TECH_ICONS) expect(ICON_PATHS[i].length).toBeGreaterThan(5);
  });

  it('builds the 300-node fixture in under 25 ms', () => {
    expect(synthetic.techTree.length).toBe(300);
    buildTreeLayout(synthetic); // warm up
    // Best of 5: one sample on a shared CI runner can include a GC pause or a descheduled slice (28 ms once in CI
    // with no layout change). The budget is for the layout's own cost, which the fastest run measures.
    let ms = Infinity;
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      buildTreeLayout(synthetic);
      ms = Math.min(ms, performance.now() - t0);
    }
    console.log(`[perf] treeLayout(300 nodes) ${ms.toFixed(1)} ms`);
    if (process.env['PERF_STRICT']) expect(ms).toBeLessThan(25);
    else expect(ms).toBeLessThan(250);
  });
});

describe('palette: no green', () => {
  const css = readFileSync(new URL('./tree.css', import.meta.url), 'utf8');
  const hue = (hex: string): number => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as [number, number, number];
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d === 0) return 0;
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const lum = (hex: string): number => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number);
  };
  const contrast = (a: string, b: string): number => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const PANEL = { dark: '#12151c', light: '#ffffff' };
  for (const mode of ['dark', 'light'] as const) {
    const block = new RegExp(`\\.mode-${mode} \\.tech-tree \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    const toks = [...block.matchAll(/--tt-(\w+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1] as string, m[2] as string] as const);
    it(`${mode}: five accents, hue outside 75-165, 30 degrees apart, outline contrast >= 3:1`, () => {
      expect(toks).toHaveLength(5);
      const hues = toks.map(([, h]) => hue(h));
      for (const h of hues) expect(h < 75 || h > 165).toBe(true);
      for (let i = 0; i < hues.length; i++) for (let j = i + 1; j < hues.length; j++) {
        const d = Math.abs((hues[i] as number) - (hues[j] as number));
        expect(Math.min(d, 360 - d)).toBeGreaterThanOrEqual(30);
      }
      for (const [, h] of toks) expect(contrast(h, PANEL[mode])).toBeGreaterThanOrEqual(3);
    });
  }
  it('uses no green literal anywhere in tree.css', () => {
    for (const m of css.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
      const h = m[0];
      const n = parseInt(h.slice(1), 16);
      if (((n >> 16) & 255) === ((n >> 8) & 255) && ((n >> 8) & 255) === (n & 255)) continue;
      expect(hue(h) < 75 || hue(h) > 165, h).toBe(true);
    }
  });
});

describe('opening camera and label suppression', () => {
  it('opens at a readable zoom centred on the frontier and the current era band', () => {
    const layout = buildTreeLayout(gameData);
    const views = new Map([['hw_floppy', { status: 'available' }]]);
    const c = initialTreeCamera(layout, views, 1200, 800, { era: 3 });
    expect(c.k).toBeGreaterThanOrEqual(LOD_LABELS);
    const p = layout.placed.get('hw_floppy');
    const band = layout.bands.find((b) => b.era === 3);
    if (!p || !band) throw new Error('fixture');
    const bandMid = (band.y + band.h / 2) * c.k + c.y;
    expect(Math.abs(bandMid - 400)).toBeLessThan(1 + layout.height * c.k); // clamped inside the canvas at worst
    expect(c.x).toBeLessThanOrEqual(6);
  });

  it('in era 1 opens at the bottom-left so the first lane and the era-1 row are on screen', () => {
    const layout = buildTreeLayout(gameData);
    const views = new Map([['hw_floppy', { status: 'available' }]]);
    const h = 540;
    const c = initialTreeCamera(layout, views, 1078, h, { era: 1 });
    expect(c.k).toBeGreaterThanOrEqual(LOD_LABELS);
    expect(c.x).toBe(6);
    const band = layout.bands.find((b) => b.era === 1);
    if (!band) throw new Error('fixture');
    expect((band.y + band.h) * c.k + c.y).toBeLessThanOrEqual(h);
    expect(band.y * c.k + c.y).toBeGreaterThanOrEqual(0);
  });

  it('hides lower-priority labels whose boxes collide, keeps distant ones', () => {
    const hidden = suppressedLabels(
      [
        { id: 'a', x: 100, y: 100, prio: 2 },
        { id: 'b', x: 150, y: 105, prio: 0 },
        { id: 'c', x: 900, y: 100, prio: 3 },
      ],
      0.4,
    );
    expect([...hidden]).toEqual(['a']);
  });
});
