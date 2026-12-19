import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameData } from '../../../sim';
import { eraName } from '../../era';
import { initialCamera } from './layout';
import { CELL_W, LANE_LABEL_W, NODE_H, NODE_W, edgePath, treeLayout } from './layout';
import type { TreeLayout } from './layout';
import type { NodeView } from './model';
import { tourSignal } from '../../tutorial/signals';
import { clampZoom, useTreeUi } from './uiStore';
import type { Camera } from './uiStore';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const TYPE_TAG = { tech: 'T', process: 'P', doctrine: 'D', moonshot: 'M' } as const;
const STATUS_LABEL = {
  owned: 'owned',
  researching: 'researching',
  available: 'available',
  locked: 'locked',
  doctrineLocked: 'locked out by doctrine',
} as const;

interface NodeButtonProps {
  id: string;
  name: string;
  type: keyof typeof TYPE_TAG;
  x: number;
  y: number;
  view: NodeView;
  selected: boolean;
  matched: boolean;
  dimmed: boolean;
  onPath: boolean;
  isTarget: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  hinted: boolean;
}

const NodeButton = memo(function NodeButton(p: NodeButtonProps) {
  const { view } = p;
  const label = `${p.name}, ${p.type}, ${STATUS_LABEL[view.status]}${view.status === 'researching' ? ` ${String(view.progressPct)}%` : ''}${
    view.queued ? ', queued' : ''
  }${view.reason ? `. ${view.reason}` : ''}`;
  const cls = [
    'tt-node',
    `tt-type-${p.type}`,
    `tt-st-${view.status}`,
    p.selected ? 'is-selected' : '',
    p.matched ? 'is-match' : '',
    p.dimmed ? 'is-dim' : '',
    p.onPath ? 'is-path' : '',
    p.isTarget ? 'is-target' : '',
  ].join(' ');
  return (
    <button
      type="button"
      className={cls}
      style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H }}
      aria-label={label}
      aria-pressed={p.selected}
      aria-describedby={p.hinted ? 'tt-hover-hint' : undefined}
      data-node={p.id}
      data-status={view.status}
      onClick={() => p.onSelect(p.id)}
      onMouseEnter={() => p.onHover(p.id)}
      onMouseLeave={() => p.onHover(null)}
      onFocus={() => p.onHover(p.id)}
      onBlur={() => p.onHover(null)}
    >
      <span className="tt-tag" aria-hidden="true">{TYPE_TAG[p.type]}</span>
      <span className="tt-name">{p.name}</span>
      {view.queued && <span className="tt-q" aria-hidden="true">Q</span>}
      {(view.status === 'researching' || view.progressPct > 0) && view.status !== 'owned' && (
        <span className="tt-prog" style={{ width: `${String(view.progressPct)}%` }} aria-hidden="true" />
      )}
    </button>
  );
});

const StaticLayer = memo(function StaticLayer({ layout }: { layout: TreeLayout }) {
  return (
    <svg className="tt-svg" width={layout.width} height={layout.height} aria-hidden="true">
      {layout.lanes.map((l, i) => (
        <g key={l.discipline}>
          <rect x={0} y={l.y} width={layout.width} height={l.height} className={i % 2 ? 'tt-lane tt-lane-odd' : 'tt-lane'} />
          <text x={8} y={l.y + 22} className="tt-lane-label">{cap(l.discipline === 'data' ? 'data / AI' : l.discipline)}</text>
        </g>
      ))}
      {[1, 2, 3, 4, 5, 6].map((e) => (
        <g key={e}>
          <line x1={LANE_LABEL_W + (e - 1) * CELL_W} x2={LANE_LABEL_W + (e - 1) * CELL_W} y1={0} y2={layout.height} className="tt-col-line" />
          <text x={LANE_LABEL_W + (e - 1) * CELL_W + 10} y={22} className="tt-era-label">{`Era ${String(e)}: ${eraName(e)}`}</text>
        </g>
      ))}
      {layout.edges.map((e) => (
        <path key={e.id} d={edgePath(layout, e)} className={e.kind === 'any' ? 'tt-edge tt-edge-any' : 'tt-edge'} />
      ))}
    </svg>
  );
});

const HighlightLayer = memo(function HighlightLayer({ layout, ids }: { layout: TreeLayout; ids: ReadonlySet<string> }) {
  const edges = layout.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
  return (
    <svg className="tt-svg tt-svg-hl" width={layout.width} height={layout.height} aria-hidden="true">
      {edges.map((e) => (
        <path key={e.id} d={edgePath(layout, e)} className={e.kind === 'any' ? 'tt-edge tt-edge-hl tt-edge-any' : 'tt-edge tt-edge-hl'} />
      ))}
    </svg>
  );
});

export interface GraphProps {
  data: GameData;
  views: ReadonlyMap<string, NodeView>;
  matches: ReadonlySet<string> | null;
  pathIds: ReadonlySet<string>;
}

const camRef = {
  get current(): Camera {
    return useTreeUi.getState().cameras.list;
  },
};

export function ListView({ data, views, matches, pathIds }: GraphProps) {
  const layout = useMemo(() => treeLayout(data), [data]);
  const camera = useTreeUi((s) => s.cameras.list);
  const selected = useTreeUi((s) => s.selected);
  const target = useTreeUi((s) => s.target);
  const focus = useTreeUi((s) => s.focus);
  const selectRaw = useTreeUi((s) => s.select);
  // A click on a doctrine or moonshot node is a tutorial signal (user input only; the store's select is also used by links).
  const select = useCallback(
    (id: string) => {
      selectRaw(id);
      const type = layout.placed.get(id)?.node.type;
      if (type === 'doctrine') tourSignal('tech.doctrineSelected');
      else if (type === 'moonshot') tourSignal('tech.moonshotSelected');
    },
    [selectRaw, layout],
  );
  const ref = useRef<HTMLDivElement>(null);

  const setCam = useCallback((c: Camera) => useTreeUi.getState().setCamera('list', c), []);
  const size = (): { w: number; h: number } => ({ w: ref.current?.clientWidth || 900, h: ref.current?.clientHeight || 600 });

  const fit = useCallback(() => {
    const { w, h } = size();
    const k = clampZoom(Math.min(w / layout.width, h / layout.height));
    useTreeUi.getState().setCamera('list', { k, x: (w - layout.width * k) / 2, y: (h - layout.height * k) / 2 }, true);
  }, [layout]);

  const zoomAt = useCallback(
    (factor: number, cx?: number, cy?: number) => {
      const c = camRef.current;
      const { w, h } = size();
      const px = cx ?? w / 2;
      const py = cy ?? h / 2;
      const k = clampZoom(c.k * factor);
      const r = k / c.k;
      setCam({ k, x: px - (px - c.x) * r, y: py - (py - c.y) * r });
    },
    [setCam],
  );

  const centerOn = useCallback(
    (id: string) => {
      const p = layout.placed.get(id);
      if (!p) return;
      const { w, h } = size();
      const c = camRef.current;
      const k = Math.max(c.k, 0.8);
      setCam({ k, x: w / 2 - (p.x + NODE_W / 2) * k, y: h / 2 - (p.y + NODE_H / 2) * k });
    },
    [layout, setCam],
  );

  // First visit: open at a readable zoom, centred on what the player owns or can research next.
  useEffect(() => {
    if (useTreeUi.getState().fitted.list) return;
    const { w, h } = size();
    const c = initialCamera(layout, views, w, h);
    useTreeUi.getState().setCamera('list', c, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  useEffect(() => {
    if (focus) centerOn(focus.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  // Wheel zoom needs a non-passive listener to prevent page scroll.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent): void => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, cx: camRef.current.x, cy: camRef.current.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent): void => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    d.moved = true;
    setCam({ k: camRef.current.k, x: d.cx + dx, y: d.cy + dy });
  };
  const endDrag = (): void => {
    drag.current = null;
  };
  const onClickCapture = (e: React.MouseEvent): void => {
    // A drag that ends on a node must not select it.
    if (drag.current?.moved) {
      e.stopPropagation();
      e.preventDefault();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const c = camRef.current;
    const step = 80;
    switch (e.key) {
      case 'ArrowLeft': setCam({ ...c, x: c.x + step }); break;
      case 'ArrowRight': setCam({ ...c, x: c.x - step }); break;
      case 'ArrowUp': setCam({ ...c, y: c.y + step }); break;
      case 'ArrowDown': setCam({ ...c, y: c.y - step }); break;
      case '+': case '=': zoomAt(1.25); break;
      case '-': case '_': zoomAt(0.8); break;
      case '0': fit(); break;
      default: return;
    }
    e.preventDefault();
  };

  // Tabbing to an off-screen node: bring it into view instead of letting the browser scroll the clipped box.
  const onFocus = (e: React.FocusEvent): void => {
    const el = ref.current;
    if (el) {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    }
    const id = (e.target as HTMLElement).dataset.node;
    if (!id) return;
    const p = layout.placed.get(id);
    if (!p) return;
    const { w, h } = size();
    const c = camRef.current;
    const sx = p.x * c.k + c.x;
    const sy = p.y * c.k + c.y;
    if (sx < 0 || sy < 0 || sx + NODE_W * c.k > w || sy + NODE_H * c.k > h) centerOn(id);
  };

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
  const pathSet = pathIds;
  // One shared hover/focus hint for the whole graph (a Tooltip per node would cost hundreds of subscriptions).
  const [hover, setHover] = useState<string | null>(null);
  const hoverPlaced = hover ? layout.placed.get(hover) : undefined;
  const hoverView = hover ? views.get(hover) : undefined;

  const nodes = useMemo(
    () =>
      layout.order.map((id) => {
        const pl = layout.placed.get(id);
        const view = views.get(id);
        if (!pl || !view) return null;
        return (
          <NodeButton
            key={id}
            id={id}
            name={pl.node.name}
            type={pl.node.type}
            x={pl.x}
            y={pl.y}
            view={view}
            selected={selected === id}
            matched={matches?.has(id) ?? false}
            dimmed={matches !== null && !matches.has(id)}
            onPath={pathSet.has(id)}
            isTarget={target === id}
            onSelect={select}
            onHover={setHover}
            hinted={hover === id}
          />
        );
      }),
    [layout, views, selected, matches, pathSet, target, select, hover],
  );

  return (
    <div className="tt-graph tt-graph-list" data-tour="tech-graph">
      <div className="tt-controls" role="group" aria-label="Zoom controls">
        <button type="button" onClick={() => zoomAt(1.25)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoomAt(0.8)} aria-label="Zoom out">-</button>
        <button type="button" onClick={fit}>Fit</button>
        <span className="muted tt-zoom num" data-plain="" aria-label="Zoom level">{Math.round(camera.k * 100)}%</span>
      </div>
      <div
        ref={ref}
        className="tt-viewport"
        role="group"
        aria-label="Tech tree graph. Arrow keys pan, plus and minus zoom, 0 fits the whole tree."
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={onClickCapture}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
      >
        <div
          className="tt-canvas"
          style={{ width: layout.width, height: layout.height, transform: `translate(${String(camera.x)}px, ${String(camera.y)}px) scale(${String(camera.k)})` }}
        >
          <StaticLayer layout={layout} />
          <HighlightLayer layout={layout} ids={hl} />
          {nodes}
          {hoverPlaced && hoverView && (
            <span
              id="tt-hover-hint"
              role="tooltip"
              className="tt-hover-hint"
              style={{ left: hoverPlaced.x, top: hoverPlaced.y + NODE_H + 4 }}
            >
              <strong>{hoverPlaced.node.name}</strong> {hoverView.reason ?? STATUS_LABEL[hoverView.status]}
            </span>
          )}
        </div>
      </div>
      <p className="muted tt-legend detail-only">
        <span>T tech</span> <span>P process</span> <span>D doctrine</span> <span>M moonshot</span> <span>Solid line: required</span>{' '}
        <span>Dashed: any one of</span> <span>Q queued</span> 
      </p>
    </div>
  );
}
