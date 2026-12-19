// Top-down tech tree (tech-tree-v2.md section 3). The camera lives outside React (CameraBus): pan and zoom write the
// canvas transform directly, so they never re-render a node. Badges are memoised on primitive props.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameData } from '../../../sim';
import { DISCIPLINES } from '../../../sim';
import { eraName } from '../../era';
import { useGameStore } from '../../store';
import { tourSignal } from '../../tutorial/signals';
import './tree.css';
import { HoverHint } from './HoverHint';
import { Minimap } from './Minimap';
import type { NodeView } from './model';
import { CameraBus, animateCamera, reducedMotion } from './camera';
import { setHover } from './hover';
import { BaseEdgeLayer, HighlightTreeLayer, LitLayer, LockedEdgeLayer, StaticTreeLayer } from './TreeLayers';
import { NodeBadge } from './TreeNodes';
import { GUTTER, LOD_DOTS, LOD_LABELS, ROW_GAP, initialTreeCamera, suppressedLabels, treeLayout } from './treeLayout';
import type { TreePlaced } from './treeLayout';
import { clampZoom, useTreeUi } from './uiStore';
import type { Camera } from './uiStore';

const HEAD_NAME = { hardware: 'Hardware', software: 'Software', networking: 'Networking', data: 'Data / AI', design: 'Design' } as const;
const PAN_STEP = 80;

export interface TreeProps {
  data: GameData;
  views: ReadonlyMap<string, NodeView>;
  /** Compact current research cost per node (already formatted). */
  costs: ReadonlyMap<string, string>;
  /** 1-based queue positions. */
  queuePos: ReadonlyMap<string, number>;
  matches: ReadonlySet<string> | null;
  pathIds: ReadonlySet<string>;
  /** World era, for the current-era band tint. */
  era: number;
}

const closestNode = (t: EventTarget | null): HTMLElement | null => (t instanceof Element ? t.closest<HTMLElement>('[data-node]') : null);

export function TreeView({ data, views, costs, queuePos, matches, pathIds, era }: TreeProps) {
  const layout = useMemo(() => treeLayout(data), [data]);
  const selected = useTreeUi((s) => s.selected);
  const target = useTreeUi((s) => s.target);
  const focus = useTreeUi((s) => s.focus);
  const focusBranch = useTreeUi((s) => s.focusBranch);
  const minimap = useTreeUi((s) => s.minimap);
  const selectRaw = useTreeUi((s) => s.select);

  const graphRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLSpanElement>(null);
  const headRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [bus] = useState(() => new CameraBus(useTreeUi.getState().cameras.tree));
  const [initialZoom] = useState(() => `${String(Math.round(bus.get().k * 100))}%`);

  const size = useCallback((): { w: number; h: number } => ({ w: viewportRef.current?.clientWidth || 900, h: viewportRef.current?.clientHeight || 600 }), []);

  // --- camera -> DOM, no React ------------------------------------------------------------------------------
  const lodRef = useRef('');
  // Low zoom: the few counter-scaled labels (selected, researching, queued, searched) must not overlap each other.
  const declutterK = useRef(0);
  const declutter = useCallback(
    (k: number, force = false): void => {
      const g = graphRef.current;
      if (!g || g.getAttribute('data-lod') !== 'compact') return;
      if (!force && Math.abs(k - declutterK.current) < 0.004) return;
      declutterK.current = k;
      const els = g.querySelectorAll<HTMLElement>('.tt-node.is-selected, .tt-node.is-queued, .tt-node.is-match, .tt-node.tt-st-researching');
      const cands = [];
      for (const el of els) {
        const p = layout.placed.get(el.dataset.node ?? '');
        if (!p) continue;
        const cl = el.classList;
        const prio = cl.contains('is-selected') ? 0 : cl.contains('tt-st-researching') ? 1 : cl.contains('is-queued') ? 2 : 3;
        cands.push({ id: p.id, x: p.x, y: p.y + (layout.root === 'bottom' ? ROW_GAP : 0) + 48, prio });
      }
      const hide = suppressedLabels(cands, k);
      for (const el of els) el.classList.toggle('lbl-off', hide.has(el.dataset.node ?? ''));
    },
    [layout],
  );
  const apply = useCallback(
    (c: Camera): void => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.style.transform = `translate(${String(c.x)}px, ${String(c.y)}px) scale(${String(c.k)})`;
        canvas.style.setProperty('--k', String(c.k));
      }
      const lod = c.k < LOD_DOTS ? 'dots' : c.k < LOD_LABELS ? 'compact' : 'full';
      if (lod !== lodRef.current) {
        lodRef.current = lod;
        graphRef.current?.setAttribute('data-lod', lod);
        declutterK.current = 0;
      }
      declutter(c.k);
      const z = zoomRef.current;
      const txt = `${String(Math.round(c.k * 100))}%`;
      if (z && z.textContent !== txt) z.textContent = txt;
      layout.columns.forEach((col, i) => {
        const el = headRefs.current[i];
        if (!el) return;
        el.style.transform = `translateX(${String((col.x - GUTTER) * c.k + c.x)}px)`;
        el.style.width = `${String((col.w + 2 * GUTTER) * c.k)}px`;
      });
    },
    [layout, declutter],
  );
  useLayoutEffect(() => {
    let raf = 0;
    const off = bus.subscribe((c) => {
      if (typeof requestAnimationFrame === 'undefined') apply(c);
      else if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        apply(bus.get());
      });
    });
    apply(bus.get());
    return () => {
      off();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [bus, apply]);

  const settle = useRef<number | undefined>(undefined);
  const persist = useCallback(() => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => useTreeUi.getState().setCamera('tree', bus.get()), 160);
  }, [bus]);
  useEffect(
    () => () => {
      window.clearTimeout(settle.current);
      useTreeUi.getState().setCamera('tree', bus.get());
    },
    [bus],
  );
  const panTimer = useRef<number | undefined>(undefined);
  const panning = useCallback((): void => {
    graphRef.current?.classList.add('is-panning');
    window.clearTimeout(panTimer.current);
    panTimer.current = window.setTimeout(() => graphRef.current?.classList.remove('is-panning'), 140);
  }, []);
  const setCam = useCallback(
    (c: Camera) => {
      bus.set(c);
      panning();
      persist();
    },
    [bus, panning, persist],
  );

  const fit = useCallback(() => {
    const { w, h } = size();
    const k = clampZoom(Math.min(w / layout.width, h / layout.height));
    setCam({ k, x: (w - layout.width * k) / 2, y: (h - layout.height * k) / 2 });
  }, [layout, setCam, size]);
  const zoomAt = useCallback(
    (factor: number, cx?: number, cy?: number) => {
      const c = bus.get();
      const { w, h } = size();
      const px = cx ?? w / 2;
      const py = cy ?? h / 2;
      const k = clampZoom(c.k * factor);
      const r = k / c.k;
      setCam({ k, x: px - (px - c.x) * r, y: py - (py - c.y) * r });
    },
    [bus, setCam, size],
  );
  const centerOn = useCallback(
    (id: string) => {
      const p = layout.placed.get(id);
      if (!p) return;
      const { w, h } = size();
      const k = Math.max(bus.get().k, 0.8);
      setCam({ k, x: w / 2 - p.x * k, y: h / 2 - p.cy * k });
    },
    [layout, bus, setCam, size],
  );

  // First visit: root edge at the bottom, era 1 and everything researchable in view.
  useLayoutEffect(() => {
    if (useTreeUi.getState().fitted.tree) return;
    const { w, h } = size();
    const c = initialTreeCamera(layout, views, w, h, { era, queued: new Set(queuePos.keys()) });
    bus.set(c);
    useTreeUi.getState().setCamera('tree', c, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  // Selection, queue, search or status changes alter which labels are candidates.
  useLayoutEffect(() => {
    declutter(bus.get().k, true);
  }, [declutter, bus, selected, queuePos, matches, views]);

  useEffect(() => {
    if (focus) centerOn(focus.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  // Focus branch: fit that column's width (keeping the vertical position), animated unless motion is reduced.
  useEffect(() => {
    if (!focusBranch) return;
    const col = layout.columns[DISCIPLINES.indexOf(focusBranch)];
    if (!col) return;
    const { w, h } = size();
    const c = bus.get();
    const k = clampZoom(Math.min(1.1, w / (col.w + 2 * GUTTER + 48)));
    const ly = (h / 2 - c.y) / c.k;
    return animateCamera(bus, { k, x: w / 2 - (col.x + col.w / 2) * k, y: h / 2 - ly * k }, reducedMotion() ? 0 : 250, persist);
  }, [focusBranch, layout, bus, persist, size]);

  // Wheel zoom needs a non-passive listener to prevent page scroll.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // --- pointer ------------------------------------------------------------------------------------------------
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent): void => {
    if (e.button !== 0) return;
    const c = bus.get();
    drag.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent): void => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    d.moved = true;
    setCam({ k: bus.get().k, x: d.cx + dx, y: d.cy + dy });
  };
  const endDrag = (): void => {
    // `moved` stays readable for the click that follows the pointer-up.
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      suppress.current = true;
      window.setTimeout(() => (suppress.current = false), 0);
    }
  };
  const suppress = useRef(false);
  const select = useCallback(
    (id: string) => {
      selectRaw(id);
      const type = layout.placed.get(id)?.node.type;
      if (type === 'doctrine') tourSignal('tech.doctrineSelected');
      else if (type === 'moonshot') tourSignal('tech.moonshotSelected');
    },
    [selectRaw, layout],
  );
  const onClick = (e: React.MouseEvent): void => {
    if (suppress.current) {
      e.preventDefault();
      return;
    }
    const id = closestNode(e.target)?.dataset.node;
    if (id) select(id);
  };

  // --- keyboard -------------------------------------------------------------------------------------------------
  const [rovingDefault] = useState(() => layout.order.find((id) => views.get(id)?.status === 'available') ?? layout.order[0] ?? '');
  const [tabId, setTabId] = useState<string | null>(null);
  const tabEff = tabId ?? rovingDefault;

  const focusEl = (id: string): void => {
    document.querySelector<HTMLElement>(`[data-node="${id}"]`)?.focus({ preventScroll: true });
  };
  const neighbour = (from: TreePlaced, key: string): string | null => {
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const row = layout.rows.get(from.g) ?? [];
      const i = row.indexOf(from.id);
      return row[i + (key === 'ArrowRight' ? 1 : -1)] ?? null;
    }
    // Screen-up is leafward when the root is at the bottom.
    const dg = (key === 'ArrowUp') === (layout.towardLeaves === -1) ? 1 : -1;
    const pick = (sameCol: boolean): string | null => {
      for (let g = from.g + dg; g >= 0 && g < layout.rowCount; g += dg) {
        let best: string | null = null;
        let bd = Infinity;
        for (const id of layout.rows.get(g) ?? []) {
          const q = layout.placed.get(id);
          if (!q || (sameCol && q.col !== from.col)) continue;
          const dx = Math.abs(q.x - from.x);
          if (dx < bd) {
            bd = dx;
            best = id;
          }
        }
        if (best !== null) return best;
        if (!sameCol && (layout.rows.get(g)?.length ?? 0) > 0) break;
      }
      return null;
    };
    return pick(true) ?? pick(false);
  };

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = e.key.startsWith('Arrow');
    const nodeEl = closestNode(e.target);
    const id = nodeEl?.dataset.node;
    const c = bus.get();
    const pan = (): boolean => {
      switch (e.key) {
        case 'ArrowLeft': setCam({ ...c, x: c.x + PAN_STEP }); return true;
        case 'ArrowRight': setCam({ ...c, x: c.x - PAN_STEP }); return true;
        case 'ArrowUp': setCam({ ...c, y: c.y + PAN_STEP }); return true;
        case 'ArrowDown': setCam({ ...c, y: c.y - PAN_STEP }); return true;
        default: return false;
      }
    };
    const key = e.key.toLowerCase();
    let handled = true;
    if (arrow && (e.shiftKey || !id)) handled = pan();
    else if (arrow && id) {
      const from = layout.placed.get(id);
      const to = from ? neighbour(from, e.key) : null;
      if (to) focusEl(to);
    } else if (e.key === '+' || e.key === '=') zoomAt(1.25);
    else if (e.key === '-' || e.key === '_') zoomAt(0.8);
    else if (e.key === '0') fit();
    else if (key === 'm') useTreeUi.getState().setMinimap(!useTreeUi.getState().minimap);
    else if (id && key === 'f') {
      const d = layout.placed.get(id)?.node.discipline;
      if (d) useTreeUi.getState().setFocusBranch(useTreeUi.getState().focusBranch === d ? null : d);
    } else if (id && key === 'q') {
      // Doctrines lock out their alternatives for good: Q only selects them, so the side panel's confirm is the one way in.
      if (layout.placed.get(id)?.node.type === 'doctrine') select(id);
      else {
        const st = views.get(id)?.status;
        if (st === 'available' || st === 'researching' || st === 'locked') useGameStore.getState().dispatch({ type: 'queueResearch', nodeId: id, index: null });
      }
    } else if (id && key === 'p') {
      const n = layout.placed.get(id)?.node;
      const miss = n ? [...n.prereqs.all, ...n.prereqs.any].find((p) => layout.placed.has(p) && views.get(p)?.status !== 'owned') : undefined;
      if (miss) {
        select(miss);
        useTreeUi.getState().requestFocus(miss);
        focusEl(miss);
      }
    } else handled = false;
    if (handled) {
      // Letters here must not also switch screens (P, M, F, Q are global shortcuts elsewhere).
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onFocus = (e: React.FocusEvent): void => {
    const el = viewportRef.current;
    if (el) {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    }
    const id = closestNode(e.target)?.dataset.node;
    if (!id) return;
    setTabId(id);
    setHover(id);
    const p = layout.placed.get(id);
    if (!p) return;
    const { w, h } = size();
    const c = bus.get();
    const sx = p.x * c.k + c.x;
    const sy = p.cy * c.k + c.y;
    const m = 56 * c.k;
    if (sx < m || sy < m || sx > w - m || sy > h - m) centerOn(id);
  };

  // --- highlight ------------------------------------------------------------------------------------------------
  const hl = useMemo(() => {
    const s = new Set<string>(pathIds);
    if (selected) {
      s.add(selected);
      const n = layout.placed.get(selected)?.node;
      if (n) for (const p of [...n.prereqs.all, ...n.prereqs.any]) s.add(p);
      for (const d of layout.dependents.get(selected) ?? []) s.add(d);
    }
    return s;
  }, [pathIds, selected, layout]);

  const owned = useMemo(() => {
    const s = new Set<string>();
    for (const [id, v] of views) if (v.status === 'owned') s.add(id);
    return s;
  }, [views]);
  const locked = useMemo(() => {
    const s = new Set<string>();
    for (const [id, v] of views) if (v.status === 'doctrineLocked') s.add(id);
    return s;
  }, [views]);
  const dimmed = useMemo(() => {
    const s = new Set<string>();
    for (const [id, v] of views) if (v.status === 'locked' || v.status === 'doctrineLocked') s.add(id);
    return s;
  }, [views]);
  const dimSig = useMemo(() => `${String(dimmed.size)}:${[...dimmed].sort().join(',')}`, [dimmed]);
  const lockedSig = useMemo(() => [...locked].sort().join(','), [locked]);

  const groups = layout.eraGroups.map((eg) => (
    <div key={eg.era ?? 'moon'} role="group" aria-label={eg.era === null ? 'Moonshots' : `Era ${String(eg.era)}: ${eraName(eg.era)}`} className="tt-era">
      {eg.ids.map((id) => {
        const p = layout.placed.get(id);
        const v = views.get(id);
        if (!p || !v) return null;
        return (
          <NodeBadge
            key={id}
            p={p}
            root={layout.root}
            status={v.status}
            pct={v.progressPct}
            queuePos={queuePos.get(id) ?? 0}
            cost={costs.get(id) ?? '-'}
            reason={v.reason}
            selected={selected === id}
            matched={matches?.has(id) ?? false}
            dimmed={matches !== null && !matches.has(id)}
            onPath={pathIds.has(id)}
            isTarget={target === id}
            tab={tabEff === id}
          />
        );
      })}
    </div>
  ));

  return (
    <div className="tt-graph tt-graph-tree" data-tour="tech-graph" data-era={era} data-lod="full" ref={graphRef}>
      <div className="tt-controls" role="group" aria-label="Zoom controls">
        <button type="button" onClick={() => zoomAt(1.25)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoomAt(0.8)} aria-label="Zoom out">-</button>
        <button type="button" onClick={fit}>Fit</button>
        <span ref={zoomRef} className="muted tt-zoom num" data-plain="" aria-label="Zoom level">{initialZoom}</span>
      </div>
      <div className="tt-heads" role="group" aria-label="Focus a discipline branch (F on a node, Escape to leave)">
        {layout.columns.map((c, i) => (
          <button
            key={c.discipline}
            type="button"
            ref={(el) => {
              headRefs.current[i] = el;
            }}
            className={`tt-head tt-d-${c.discipline}`}
            aria-pressed={focusBranch === c.discipline}
            title={`Focus the ${HEAD_NAME[c.discipline]} branch`}
            onClick={() => useTreeUi.getState().setFocusBranch(focusBranch === c.discipline ? null : c.discipline)}
          >
            {HEAD_NAME[c.discipline]}
          </button>
        ))}
      </div>
      <div
        ref={viewportRef}
        className="tt-viewport tt-viewport-tree"
        role="group"
        aria-label="Tech tree. Arrow keys move between technologies, Shift plus arrows pan, plus and minus zoom, 0 fits the whole tree, Q queues, P jumps to a missing prerequisite, F focuses the branch."
        tabIndex={-1}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={() => setHover(null)}
        onMouseOver={(e) => setHover(closestNode(e.target)?.dataset.node ?? null)}
        // Moving straight onto another badge hands the hover over instead of blinking the hint off and on.
        onMouseOut={(e) => setHover(closestNode(e.relatedTarget)?.dataset.node ?? null)}
      >
        <div ref={canvasRef} className="tt-canvas" data-focus={focusBranch ?? undefined} style={{ width: layout.width, height: layout.height }}>
          <StaticTreeLayer layout={layout} />
          <BaseEdgeLayer layout={layout} dim={dimmed} sig={dimSig} />
          <LitLayer layout={layout} owned={owned} count={owned.size} />
          <LockedEdgeLayer layout={layout} locked={locked} sig={lockedSig} />
          <HighlightTreeLayer layout={layout} ids={hl} />
          {groups}
          <HoverHint layout={layout} views={views} />
        </div>
      </div>
      {minimap && <Minimap layout={layout} views={views} bus={bus} size={size} onSettle={persist} />}
      <p className="muted tt-legend detail-only">
        <span>Circle tech</span> <span>Square process</span> <span>Diamond doctrine</span> <span>Star moonshot</span> <span>Solid line: required</span>{' '}
        <span>Dashed: any one of</span> <span>Number: queue position</span> <span>L list view</span> <span>M minimap</span>
      </p>
    </div>
  );
}
