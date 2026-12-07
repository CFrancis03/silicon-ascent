import { useEffect } from 'react';
import { fmtNum } from '../../format';
import { useGameStore } from '../../store';
import { costOf } from './model';
import type { NodeView } from './model';
import { STATUS_LABEL } from './treeShared';
import { useHover } from './hover';
import { LABEL_GAP, LABEL_H, ROW_GAP } from './treeLayout';
import type { TreeLayout } from './treeLayout';

/** One shared hint for the whole tree: name, status or reason, and the research-cost breakdown. */
export function HoverHint({ layout, views }: { layout: TreeLayout; views: ReadonlyMap<string, NodeView> }) {
  const id = useHover();
  const p = id ? layout.placed.get(id) : undefined;
  const view = id ? views.get(id) : undefined;
  useEffect(() => {
    if (!id) return;
    const el = document.querySelector(`[data-node="${id}"]`);
    el?.setAttribute('aria-describedby', 'tt-hover-hint');
    return () => el?.removeAttribute('aria-describedby');
  }, [id]);
  if (!p || !view) return null;
  const game = useGameStore.getState().game;
  const c = game && view.status !== 'owned' ? costOf(game, p.node) : null;
  const top = layout.root === 'bottom' ? p.y + ROW_GAP + 44 + LABEL_GAP + LABEL_H : p.y + 44 + LABEL_GAP + LABEL_H;
  return (
    <span id="tt-hover-hint" role="tooltip" className="tt-hover-hint" style={{ left: p.x - 100, top }}>
      <strong>{p.node.name}</strong> {view.reason ?? STATUS_LABEL[view.status]}
      {c && (
        <span className="tt-hint-cost num">
          {' '}Cost {fmtNum(c.total, 1)} RP = base {fmtNum(c.base, 1)} x era {c.eraMult.toFixed(2)} x owned-tech {c.scaling.toFixed(2)}
          {c.observed !== 1 ? ` x rival-observed ${c.observed.toFixed(2)}` : ''}
          {c.ahead !== 1 ? ` x ahead of era ${c.ahead.toFixed(2)}` : ''} x modifiers {c.modifiers.toFixed(2)} x difficulty {c.difficulty.toFixed(2)}
        </span>
      )}
    </span>
  );
}
