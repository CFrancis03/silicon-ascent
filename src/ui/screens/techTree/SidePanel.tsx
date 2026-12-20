import { useMemo, useState } from 'react';
import { researchQueueWhy } from '../../../sim';
import type { GameData, GameState } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { afterEndNote } from '../../endDate';
import { fmtNum, fmtPct, fmtWeeks } from '../../format';
import { useGameStore } from '../../store';
import { describeEffect } from './effects';
import { MoonshotGrant } from './MoonshotGrant';
import { doctrineCompare, nodeDetail, pathTo, queueEta } from './model';
import type { NodeView } from './model';
import { useTreeUi } from './uiStore';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const STATUS_TEXT = {
  owned: 'Researched',
  researching: 'Researching',
  available: 'Available',
  locked: 'Locked',
  doctrineLocked: 'Locked out by doctrine',
} as const;

interface Props {
  game: GameState;
  data: GameData;
  views: Map<string, NodeView>;
  id: string;
}

export function SidePanel({ game, data, views, id }: Props) {
  const dispatch = useGameStore((s) => s.dispatch);
  const select = useTreeUi((s) => s.select);
  const requestFocus = useTreeUi((s) => s.requestFocus);
  const target = useTreeUi((s) => s.target);
  const setTarget = useTreeUi((s) => s.setTarget);
  const [confirm, setConfirm] = useState(false);
  const d = useMemo(() => nodeDetail(game, data, id, views), [game, data, id, views]);
  const queuedEta = useMemo(() => (game.research.queue.includes(id) ? (researchQueueWhy(game, data).find((w) => w.nodeId === id)?.etaWeeks ?? null) : null), [game, data, id]);
  const path = useMemo(() => (target ? pathTo(game, data, target) : null), [game, data, target]);
  // One ETA for the side panel and the queue: the queue's own replay (slots, order, prerequisites).
  const landsIn = useMemo(() => (d ? queueEta(game, data, id, 'front') : null), [game, data, id, d]);
  const compare = useMemo(() => (d?.node.type === 'doctrine' ? doctrineCompare(game, data, id, (n) => n.effects.map((e) => describeEffect(e, data))) : null), [game, data, id, d]);
  if (!d) return null;
  const { node, view, cost } = d;
  const eta = queuedEta !== null ? { ...d.eta, weeks: queuedEta } : d.eta;
  const isTarget = target === id;
  const canStart = view.status === 'available' || view.status === 'researching' || view.status === 'locked';
  const researchable = view.status !== 'owned' && view.status !== 'doctrineLocked';
  const isDoctrine = node.type === 'doctrine';

  const costTip = (
    <Breakdown
      rows={[
        ['Base cost', fmtNum(cost.base, 1)],
        [`Era ${String(node.era)} multiplier`, `x${fmtNum(cost.eraMult, 2)}`],
        ['Owned-tech scaling', `x${cost.scaling.toFixed(2)}`],
        ['Rival-observed discount', `x${cost.observed.toFixed(2)}`],
        ['Researching ahead of world era', `x${cost.ahead.toFixed(2)}`],
        ['Tech and doctrine modifiers', `x${cost.modifiers.toFixed(2)}`],
        ...(cost.victory !== 1 ? [['Victory moonshot penalty', `x${cost.victory.toFixed(2)}`] as [string, string]] : []),
        ['Difficulty', `x${cost.difficulty.toFixed(2)}`],
      ]}
      total={['Total RP', fmtNum(cost.total, 1)]}
    />
  );
  const etaTip = (
    <Breakdown
      rows={[
        ['Cost', fmtNum(cost.total, 1)],
        [d.inQueue ? 'Queue ETA (slots, order, prerequisites)' : 'Queue ETA if started first', landsIn === null ? 'not within 10 years' : fmtWeeks(landsIn)],
        ['Already invested', fmtNum(cost.total - eta.remainingRp, 1)],
        ['Remaining', fmtNum(eta.remainingRp, 1)],
        [`${cap(node.discipline)} RP banked`, fmtNum(eta.bank, 1)],
        [`${cap(node.discipline)} RP / week`, fmtNum(eta.rate, 2)],
      ]}
      total={['Research time alone at today\'s RP', eta.weeks === null ? 'no RP flowing' : fmtWeeks(eta.weeks)]}
    />
  );

  return (
    <section className="panel tt-side" aria-label={`Details: ${node.name}`}>
      <div className="tt-side-head">
        <h3>{node.name}</h3>
        <button type="button" onClick={() => select(null)} aria-label="Close details">x</button>
      </div>
      <p className="muted">
        {cap(node.type)} - {cap(node.discipline)} - Era {node.era} - <strong>{STATUS_TEXT[view.status]}</strong>
        {view.queued ? ' (queued)' : ''}
      </p>
      <p className="tt-flavor"><em>{node.flavor}</em></p>
      {view.reason && <p className="alert alert-warn" role="note">{view.reason}</p>}

      <h4 className="panel-sub">Effects</h4>
      <ul className="tt-list">
        {node.effects.map((e, i) => <li key={i}>{describeEffect(e, data)}</li>)}
      </ul>

      {d.prereqs.length > 0 && (
        <>
          <h4 className="panel-sub">Prerequisites</h4>
          <ul className="tt-list">
            {d.prereqs.map((p) => (
              <li key={`${p.kind}-${p.id}`}>
                <button type="button" className="link" onClick={() => { select(p.id); requestFocus(p.id); }}>{p.name}</button>{' '}
                <span className={p.owned ? 'tt-ok' : 'muted'}>{p.owned ? 'owned' : 'missing'}</span>
                {p.kind === 'any' && <span className="muted"> (any one of)</span>}
              </li>
            ))}
          </ul>
        </>
      )}

      {view.status !== 'owned' && (
        <>
          <h4 className="panel-sub">Cost</h4>
          <div className="kv">
            <span>Research cost</span>
            <Tooltip content={costTip}><span className="num tt-big">{fmtNum(cost.total, 1)} RP</span></Tooltip>
          </div>
          <div className="kv">
            <span>{d.inQueue ? 'ETA (in your queue)' : 'ETA (if started first)'}</span>
            <Tooltip content={etaTip}><span className="num">{landsIn === null ? 'no RP' : `${fmtWeeks(landsIn)}${afterEndNote(game.tick, landsIn)}`}</span></Tooltip>
          </div>
          {view.status === 'locked' && view.reason && (
            <p className="alert alert-warn" role="note">
              Can't start yet: {view.reason} You can queue it, but it waits until this is met.
            </p>
          )}
          {view.progressPct > 0 && <div className="kv"><span>Progress</span><span className="num">{view.progressPct}%</span></div>}
        </>
      )}

      {d.moonshot && (
        <>
          <h4 className="panel-sub">Moonshot</h4>
          <div className="kv">
            <span>Success chance</span>
            <Tooltip
              content={
                <Breakdown
                  rows={[
                    ['Base chance', fmtPct(d.moonshot.base)],
                    ...d.moonshot.related.map((r) => [`${r.name} (${r.owned ? 'owned' : 'not owned'})`, r.owned ? `+${fmtPct(r.bonus)}` : '+0%'] as [string, string]),
                    ['Tech and doctrine modifiers', `${d.moonshot.modifier >= 0 ? '+' : ''}${fmtPct(d.moonshot.modifier)}`],
                    ...(d.moonshot.victoryChanceAdd !== 0 ? [['Victory moonshot penalty', fmtPct(d.moonshot.victoryChanceAdd)] as [string, string]] : []),
                    ['Cap', fmtPct(d.moonshot.max)],
                  ]}
                  total={['Chance', fmtPct(d.moonshot.chance)]}
                />
              }
            >
              <span className="num tt-big">{fmtPct(d.moonshot.chance)}</span>
            </Tooltip>
          </div>
          <p className="muted">Needs {fmtNum(d.moonshot.computePerWeek, 1)} compute units per week while active. Failure sets you back and starts a cooldown.</p>
          <MoonshotGrant game={game} id={id} />
        </>
      )}

      {isDoctrine && (
        <p className="muted">
          {d.doctrineChosen === id
            ? 'You have adopted this doctrine.'
            : d.locksOut.length > 0 && `Adopting locks out: ${d.locksOut.map((o) => o.name).join(', ')}, for the whole run. Nothing is locked until its research finishes.`}
        </p>
      )}
      {compare && <DoctrineCompare rows={compare} />}

      <div className="tt-actions">
        {researchable && !isDoctrine && (
          <>
            <button type="button" className="primary" disabled={!canStart} onClick={() => dispatch({ type: 'queueResearch', nodeId: id, index: 0 })}>
              Research now
            </button>
            <button type="button" disabled={view.queued && !canStart} onClick={() => dispatch({ type: 'queueResearch', nodeId: id, index: null })}>
              {d.inQueue ? 'Move to end of queue' : 'Queue'}
            </button>
          </>
        )}
        {researchable && isDoctrine && !confirm && (
          <button type="button" className="primary" onClick={() => setConfirm(true)}>{`Queue doctrine (first in line, ${landsIn === null ? 'no RP flowing yet' : `lands in ${fmtWeeks(landsIn)}`})`}</button>
        )}
        {researchable && isDoctrine && confirm && (
          <div className="alert alert-warn" role="alertdialog" aria-label="Confirm doctrine">
            <p>
              This puts <strong>{node.name}</strong> first in the research queue; it lands in about {landsIn === null ? 'an unknown time (no RP flowing)' : fmtWeeks(landsIn)}, the same ETA the queue shows.
              Nothing changes until that research finishes. Then it permanently locks out {d.locksOut.map((o) => o.name).join(', ') || 'its alternatives'} and any
              technology that depends only on them, and that cannot be undone. Until then you can still cancel it.
            </p>
            <button type="button" className="danger" onClick={() => { dispatch({ type: 'queueResearch', nodeId: id, index: 0 }); setConfirm(false); }}>
              Confirm: queue doctrine
            </button>{' '}
            <button type="button" onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        )}
        {d.inQueue && (
          <button type="button" onClick={() => dispatch({ type: 'dequeueResearch', nodeId: id })}>Cancel research</button>
        )}
        {view.status !== 'owned' && (
          <button type="button" aria-pressed={isTarget} onClick={() => setTarget(isTarget ? null : id)}>
            {isTarget ? 'Clear target' : 'Set as target'}
          </button>
        )}
      </div>

      {path && target && (
        <PathSummary game={game} data={data} targetId={target} path={path} />
      )}
    </section>
  );
}

function PathSummary({ game, data, targetId, path }: { game: GameState; data: GameData; targetId: string; path: NonNullable<ReturnType<typeof pathTo>> }) {
  const select = useTreeUi((s) => s.select);
  const requestFocus = useTreeUi((s) => s.requestFocus);
  const names = (i: string): string => data.techTree.find((n) => n.id === i)?.name ?? i;
  return (
    <div className="tt-path">
      <h4 className="panel-sub">Path to {names(targetId)}</h4>
      {path.blocked ? (
        <p className="alert alert-bad">{path.blocked}</p>
      ) : path.nodes.length === 0 ? (
        <p className="muted">Nothing missing.</p>
      ) : (
        <>
          <ol className="tt-list">
            {path.nodes.map((n) => (
              <li key={n}><button type="button" className="link" onClick={() => { select(n); requestFocus(n); }}>{names(n)}</button></li>
            ))}
          </ol>
          <div className="kv">
            <span>Total cost (current prices)</span>
            <Tooltip
              content={
                <Breakdown
                  rows={Object.entries(path.byDiscipline).filter(([, v]) => v > 0).map(([k, v]) => [cap(k), fmtNum(v, 1)] as [string, string])}
                  total={['Total RP remaining', fmtNum(path.totalCost, 1)]}
                />
              }
            >
              <span className="num tt-big">{fmtNum(path.totalCost, 1)} RP</span>
            </Tooltip>
          </div>
          <div className="kv">
            <span>ETA</span>
            <Tooltip content={<Breakdown rows={[['Slowest discipline decides', 'disciplines research in parallel'], ['Costs rise as you own more techs', 'estimate is a lower bound']]} />}>
              <span className="num">{path.etaWeeks === null ? 'no RP' : `${fmtWeeks(path.etaWeeks)}${afterEndNote(game.tick, path.etaWeeks)}`}</span>
            </Tooltip>
          </div>
        </>
      )}
    </div>
  );
}

const STATE_TEXT = {
  chosen: 'Adopted',
  lockedOut: 'Locked out',
  queued: 'Queued',
  blockedByQueue: 'Another option is queued',
  open: 'Open',
} as const;

function DoctrineCompare({ rows }: { rows: NonNullable<ReturnType<typeof doctrineCompare>> }) {
  const select = useTreeUi((s) => s.select);
  const requestFocus = useTreeUi((s) => s.requestFocus);
  if (rows.length < 2) return null;
  // Side by side: one column per doctrine, one row per thing to compare.
  return (
    <div className="table-scroll">
      <table className="data-table tt-compare" aria-label="Doctrine comparison">
        <thead>
          <tr>
            <th />
            {rows.map((r) => (
              <th key={r.id} className={r.current ? 'is-selected' : undefined}>
                {r.current ? r.name : <button type="button" className="link" onClick={() => { select(r.id); requestFocus(r.id); }}>{r.name}</button>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Effects</th>
            {rows.map((r) => <td key={r.id}><ul className="tt-list">{r.effects.map((e, i) => <li key={i}>{e}</li>)}</ul></td>)}
          </tr>
          <tr>
            <th scope="row">Cost</th>
            {rows.map((r) => <td key={r.id} className="num">{fmtNum(r.cost, 1)} RP</td>)}
          </tr>
          <tr>
            <th scope="row">Lands in</th>
            {rows.map((r) => <td key={r.id} className="num">{r.etaWeeks === null ? '-' : fmtWeeks(r.etaWeeks)}</td>)}
          </tr>
          <tr>
            <th scope="row">Status</th>
            {rows.map((r) => <td key={r.id}>{STATE_TEXT[r.state]}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
