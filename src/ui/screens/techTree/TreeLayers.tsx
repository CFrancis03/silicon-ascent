import { memo } from 'react';
import { eraName } from '../../era';
import { treePerf } from './treeShared';
import { GUTTER, PAD, ROOT_PAD } from './treeLayout';
import type { TreeLayout } from './treeLayout';

const DISC_NAME = { hardware: 'Hardware', software: 'Software', networking: 'Networking', data: 'Data / AI', design: 'Design' } as const;

/** Bands, column tints, rail labels, root-edge discipline pills and every base edge: rebuilt only when the layout changes. */
export const StaticTreeLayer = memo(function StaticTreeLayer({ layout }: { layout: TreeLayout }) {
  treePerf.staticRenders++;
  const rootY = layout.root === 'bottom' ? layout.height - PAD - ROOT_PAD + 10 : PAD + ROOT_PAD - 10 - 18;
  return (
    <svg className="tt-svg tt-svg-static" width={layout.width} height={layout.height} aria-hidden="true">
      {layout.columns.map((c) => (
        <rect key={c.discipline} x={c.x - GUTTER} y={0} width={c.w + 2 * GUTTER} height={layout.height} className={`tt-colband tt-d-${c.discipline}`} />
      ))}
      {layout.bands.map((b, i) => (
        <g key={b.key} className={`tt-band${i % 2 ? ' tt-band-odd' : ''}`} data-era={b.era ?? 'moon'}>
          <rect x={0} y={b.y} width={layout.width} height={b.h} className="tt-band-bg" />
          <text x={10} y={layout.root === 'bottom' ? b.y + b.h - 56 : b.y + 44} className="tt-rail-title">
            <tspan x={10}>{b.era === null ? 'Moonshots' : `Era ${String(b.era)}`}</tspan>
            {b.era !== null && <tspan x={10} dy="1.25em" className="tt-rail-sub">{eraName(b.era).split(' ')[0]}</tspan>}
          </text>
        </g>
      ))}
      {layout.columns.map((c) => (
        <g key={c.discipline} className={`tt-pill tt-d-${c.discipline}`}>
          <rect x={c.x + c.w / 2 - 52} y={rootY} width={104} height={18} rx={9} />
          <text x={c.x + c.w / 2} y={rootY + 13} textAnchor="middle">{DISC_NAME[c.discipline]}</text>
        </g>
      ))}
    </svg>
  );
});

/**
 * Every base edge. Edges into nodes that are not startable yet (locked, or locked out by a doctrine) are drawn at 25%.
 * Re-renders only when that set changes (a purchase or an era change), never per tick, pan or zoom.
 */
export const BaseEdgeLayer = memo(
  function BaseEdgeLayer({ layout, dim }: { layout: TreeLayout; dim: ReadonlySet<string>; sig: string }) {
    treePerf.edgeRenders++;
    return (
      <svg className="tt-svg tt-svg-edges" width={layout.width} height={layout.height} aria-hidden="true">
        {layout.edges.map((e) =>
          e.cross ? null : (
            <path key={e.id} d={e.branchD ?? e.d} className={`tt-edge${e.kind === 'any' ? ' tt-edge-any' : ''}${dim.has(e.to) ? ' tt-edge-dim' : ''}`} />
          ),
        )}
        {layout.trunks.map((t) => (
          <g key={t.id}>
            <path d={t.d} className="tt-edge" />
            <circle cx={t.dot.x} cy={t.dot.y} r={3} className="tt-fork-dot" />
          </g>
        ))}
      </svg>
    );
  },
  (a, b) => a.layout === b.layout && a.sig === b.sig,
);

/** Edges between two owned nodes, lit in the accent of the target's discipline. Re-renders only when the owned set changes. */
export const LitLayer = memo(
  function LitLayer({ layout, owned }: { layout: TreeLayout; owned: ReadonlySet<string>; count: number }) {
    treePerf.litRenders++;
    return (
      <svg className="tt-svg tt-svg-lit" width={layout.width} height={layout.height} aria-hidden="true">
        {layout.edges.map((e) =>
          !e.cross && owned.has(e.from) && owned.has(e.to) ? (
            <path key={e.id} d={e.d} className={`tt-lit tt-d-${layout.placed.get(e.to)?.node.discipline ?? 'hardware'}`} />
          ) : null,
        )}
      </svg>
    );
  },
  (a, b) => a.layout === b.layout && a.count === b.count,
);

/** Fork branches into doctrine options that are locked out: dashed, with a cross at mid-branch. */
export const LockedEdgeLayer = memo(
  function LockedEdgeLayer({ layout, locked }: { layout: TreeLayout; locked: ReadonlySet<string>; sig: string }) {
    const edges = layout.edges.filter((e) => !e.cross && locked.has(e.to));
    return (
      <svg className="tt-svg tt-svg-locked" width={layout.width} height={layout.height} aria-hidden="true">
        {edges.map((e) => (
          <g key={e.id}>
            <path d={e.branchD ?? e.d} className="tt-edge-locked" />
            <path d={`M${String(e.mid.x - 4)},${String(e.mid.y - 4)} l8,8 m0,-8 l-8,8`} className="tt-edge-x-mark" />
          </g>
        ))}
      </svg>
    );
  },
  (a, b) => a.layout === b.layout && a.sig === b.sig,
);

export const HighlightTreeLayer = memo(function HighlightTreeLayer({ layout, ids }: { layout: TreeLayout; ids: ReadonlySet<string> }) {
  const edges = layout.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
  return (
    <svg className="tt-svg tt-svg-hl" width={layout.width} height={layout.height} aria-hidden="true">
      {edges.map((e) => (
        <path key={e.id} d={e.d} className={e.kind === 'any' ? 'tt-edge tt-edge-hl tt-edge-any' : 'tt-edge tt-edge-hl'} />
      ))}
    </svg>
  );
});
