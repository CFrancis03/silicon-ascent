// M37 year-end report card (hooks-m37.md §3.5): a full-screen card in the era card's style. It pauses on a year
// end (unless switched off) and queues behind an era card; Finance's "Last year" link re-opens it without pausing.
import { useEffect, useMemo, useRef } from 'react';
import { yearReport } from '../../sim';
import type { YearProduct, YearReport } from '../../sim';
import { useGoalsStore } from '../advisor/goalsStore';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { useFeelUi } from '../feel/feelStore';
import { fmtMoney, fmtPct, formatMonthYear } from '../format';
import { simContext, useGameStore } from '../store';
import { runKeyOf } from '../tutorial/tutorialStore';
import { MINUS, moneyChange, pctChange, pointsChange, rankChange } from './hooksText';
import './hooks.css';

function ProductLine({ label, p }: { label: string; p: YearProduct }) {
  return (
    <div className="yc-product">
      <span className="yc-product-label">{label}</span>
      <span className="yc-product-name">
        {p.name}
        {p.isNew && <span className="tag yc-new">new</span>}
      </span>
      <Tooltip content={<Breakdown rows={[['This week: revenue + fees − costs − marketing', `${fmtMoney(p.perWeek)}/wk`]]} />}>
        <span className="num">{`${p.perWeek < 0 ? MINUS : ''}${fmtMoney(Math.abs(p.perWeek))}/wk`}</span>
      </Tooltip>
    </div>
  );
}

function Grade({ r }: { r: YearReport }) {
  if (r.grade === null) return <p className="yc-ungraded muted" data-testid="year-card-grade">Graded from your second full year</p>;
  const g = r.grade;
  const part = (x: number): string => `${x > 0 ? '+' : x < 0 ? MINUS : ''}${Math.abs(x).toFixed(2)}`;
  return (
    <Tooltip
      content={
        <Breakdown
          rows={[
            ['Revenue growth (35%)', part(g.parts.revenue)],
            ['Profit margin (35%)', part(g.parts.profit)],
            ['Market share change (20%)', part(g.parts.share)],
            ['Rank (10%)', part(g.parts.rank)],
          ]}
          total={['Score (A from 0.55, B 0.25, C −0.05, D −0.40)', part(g.score)]}
        />
      }
    >
      <span className={`yc-grade is-${g.letter.toLowerCase()}`} data-testid="year-card-grade" aria-label={`Grade ${g.letter}`}>
        {g.letter}
      </span>
    </Tooltip>
  );
}

function Body({ r }: { r: YearReport }) {
  const rows: [string, string, string, string][] = [
    ['Revenue', fmtMoney(r.revenue.now), r.revenue.prev === null ? '' : fmtMoney(r.revenue.prev), pctChange(r.revenue.now, r.revenue.prev)],
    ['Profit', fmtMoney(r.profit.now), r.profit.prev === null ? '' : fmtMoney(r.profit.prev), moneyChange(r.profit.now, r.profit.prev)],
    ['Market share', fmtPct(r.share.now, 1), r.share.prev === null ? '' : fmtPct(r.share.prev, 1), pointsChange(r.share.now, r.share.prev)],
    ['Rank', `#${String(r.rank.now)} of ${String(r.rank.of)}`, r.rank.prev === null ? '' : `#${String(r.rank.prev)}`, rankChange(r.rank)],
  ];
  const graded = r.revenue.prev !== null;
  return (
    <>
      <p className="era-card-kicker">Year-end report</p>
      <div className="yc-head">
        <div>
          <h2 className="era-card-title">Year {r.yearNo}</h2>
          <p className="era-card-year muted">
            {formatMonthYear(r.endTick - r.weeks)} – {formatMonthYear(r.endTick - 1)}
            {r.weeks < 52 ? ` (${String(r.weeks)} weeks played)` : ''}
          </p>
        </div>
        <Grade r={r} />
      </div>
      <table className="yc-table">
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Figure</span></th>
            <th scope="col">This year</th>
            {graded && <th scope="col">Last year</th>}
            <th scope="col">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, now, prev, change]) => (
            <tr key={label} data-testid={`year-row-${label.toLowerCase().replace(' ', '-')}`}>
              <th scope="row">{label}</th>
              <td className="num">{now}</td>
              {graded && <td className="num muted">{prev}</td>}
              <td className="num yc-change">{change}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(r.best || r.worst) && (
        <div className="yc-products">
          {r.best && <ProductLine label="Best earner now" p={r.best} />}
          {r.worst && <ProductLine label="Weakest now" p={r.worst} />}
        </div>
      )}
      {r.advice && <p className="yc-advice" data-testid="year-card-advice">{r.advice}</p>}
    </>
  );
}

/** Full-screen year card. Shown only while no era card is up (it queues behind one). */
export function YearCard() {
  const card = useFeelUi((s) => s.yearCard);
  const eraUp = useFeelUi((s) => s.eraCard !== null);
  const cont = useFeelUi((s) => s.continueYear);
  const game = useGameStore((s) => s.game);
  const goals = useGoalsStore((s) => s);
  const btn = useRef<HTMLButtonElement>(null);
  const shown = card !== null && !eraUp && game !== null;
  const report = useMemo(() => {
    if (!shown || !game) return null;
    const done = goals.runKey === runKeyOf(game) ? goals.done : [];
    return yearReport(game, simContext(game), undefined, done);
  }, [shown, game, goals]);
  useEffect(() => {
    if (!shown) return;
    btn.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Tab') return;
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        cont();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [shown, cont]);
  if (!shown || !game) return null;
  return (
    <div className="era-card year-card" role="dialog" aria-modal="true" aria-label={report ? `Year ${String(report.yearNo)} report` : 'Year report'} data-testid="year-card">
      <div className="era-card-body year-card-body">
        {report ? <Body r={report} /> : <p className="muted">No full year to report yet.</p>}
        <button type="button" ref={btn} className="primary" onClick={cont}>Continue</button>
        <p className="hint">Enter, Space or Esc</p>
      </div>
    </div>
  );
}
