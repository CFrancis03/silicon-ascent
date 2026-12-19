// M32 "Needs you now": the Dashboard's one list of what to fix. It is M31's "Fix next" panel (same rows, same Go
// staging) capped at ALERTS.m32.needsMax, with the plain alerts after it. Simple shows at most three rows in all and a
// "+N more" button; Detailed lists every alert below the advisor rows.
import { useState } from 'react';
import type { Alert, GameState } from '../../sim';
import { ALERTS } from '../../data/balance';
import { dashboardAlerts } from '../alerts';
import { useGameStore } from '../store';
import type { ScreenId } from '../store';
import { useView } from '../viewState';
import { AdviceItem } from './AdviceItem';
import { useAdvice, useReplaced } from './useAdvice';
import './advisor.css';

/** The screen that fixes each plain alert (none: the alert is information). */
function alertScreen(id: string): ScreenId | null {
  if (id.startsWith('runway') || id.startsWith('board') || id === 'era-costs' || id === 'bankrupt') return 'finance';
  if (id.startsWith('capacity-') && id !== 'capacity-imbalance') return 'people';
  if (id === 'office-full' || id === 'underpaid') return 'people';
  if (['capacity-imbalance', 'compute-throttle', 'stockout', 'build-stalled', 'portfolio-decline', 'category-ends', 'dominance-lost'].includes(id)) return 'products';
  if (id === 'research-unstaffed') return 'tech';
  return null;
}

function AlertRow({ a }: { a: Alert }) {
  const setScreen = useGameStore((s) => s.setScreen);
  const to = alertScreen(a.id);
  const mark = a.level === 'bad' ? 'Urgent' : 'Soon';
  return (
    <li className={`adv-item adv-${a.level === 'bad' ? 'bad' : 'warn'} alert-row alert-${a.level}`} role={a.level === 'bad' ? 'alert' : undefined}>
      <span className={`adv-mark adv-mark-${a.level === 'bad' ? 'bad' : 'warn'}`}>{mark}</span>
      <div className="adv-body">
        <span className="adv-text">{a.text}</span>
      </div>
      <span />
      {to ? (
        <button type="button" className="adv-go" onClick={() => setScreen(to)} aria-label={`Open ${to}: ${a.text}`}>
          Go
        </button>
      ) : (
        <span />
      )}
    </li>
  );
}

export function NeedsYouNow({ g }: { g: GameState }) {
  const view = useView();
  const items = useAdvice();
  const replaced = useReplaced();
  const notices = useGameStore((s) => s.notices);
  const [all, setAll] = useState(false);
  const plain: Alert[] = [
    ...dashboardAlerts(g, replaced),
    ...notices.filter((n) => g.tick - n.tick < ALERTS.m29.noticeWeeks).map((n) => ({ id: n.id, level: 'warn' as const, text: n.text })),
  ];
  const max = ALERTS.m32.needsMax;
  const simple = view === 'simple';
  const shownAdvice = simple ? items.slice(0, max) : items;
  const shownAlerts = simple && !all ? plain.slice(0, Math.max(0, max - shownAdvice.length)) : plain;
  const hidden = simple && !all ? items.length - shownAdvice.length + plain.length - shownAlerts.length : 0;
  const empty = items.length === 0 && plain.length === 0;
  return (
    <section className="panel adv-panel needs-panel" aria-label="Needs you now" data-tour="advisor">
      <h3 className="panel-title">Needs you now</h3>
      {empty ? (
        <p className="muted">Nothing urgent.</p>
      ) : (
        <ul className="adv-list">
          {shownAdvice.map((a) => (
            <AdviceItem key={a.cause} advice={a} />
          ))}
          {shownAlerts.map((a) => (
            <AlertRow key={a.id} a={a} />
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <button type="button" className="link" onClick={() => setAll(true)}>
          +{hidden} more
        </button>
      )}
    </section>
  );
}
