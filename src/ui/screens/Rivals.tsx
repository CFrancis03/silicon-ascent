import { useMemo, useState } from 'react';
import { useRivalsUi } from './rivalsUi';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { ROLES, poachQuote, rivalList, rivalMoves } from '../../sim';
import type { CashBand, GameState, RivalView, Role, ThreatLevel } from '../../sim';
import { ConfirmButton } from '../components/Confirm';
import { MeterRow } from '../components/Meter';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct, fmtWeeks } from '../format';
import { useGameStore } from '../store';
import { cap, rivalProductLabel } from './products/labels';
import { gameData } from '../../data';

/** Valuation is 0 until the first quarter close values the rival. */
const fmtVal = (v: number): string => (v > 0 ? fmtMoney(v) : '\u2014');

const segName = (id: string): string => gameData.segments.find((s) => s.id === id)?.name ?? cap(id);


const BAND_TIP: Record<CashBand, string> = {
  distressed: 'Out of cash or under the distress runway: close to bankruptcy.',
  tight: 'Runway is short; it will cut spending.',
  healthy: 'Comfortable runway.',
  rich: 'Cash is above the era "rich" threshold: able to buy companies and fight price wars.',
};
const THREAT_TONE: Record<ThreatLevel, string> = { low: '', medium: 'is-warn', high: 'is-bad', severe: 'is-bad' };

function threatTip(r: RivalView) {
  const t = r.threat;
  return (
    <Breakdown
      rows={[
        ['Overlap with your live products (their share in your pools)', fmtPct(t.overlap, 1)],
        ['Grudge toward you', t.grudge.toFixed(2)],
        ['Hostility of archetype (price wars, poaching, copying, suits, offers)', t.hostility.toFixed(2)],
      ]}
      total={['Threat score', t.score.toFixed(2)]}
    />
  );
}

function cashTip(r: RivalView) {
  return (
    <Breakdown
      rows={[
        ['Cash', fmtMoneyExact(r.cash)],
        ['Revenue/wk (EMA)', fmtMoneyExact(r.revenue)],
        ['Spend/wk', fmtMoneyExact(r.spend)],
        ['Runway', Number.isFinite(r.runwayWeeks) ? fmtWeeks(r.runwayWeeks) : 'profitable'],
      ]}
      total={['Band', `${r.cashBand}: ${BAND_TIP[r.cashBand]}`]}
    />
  );
}

function StatusTag({ r }: { r: RivalView }) {
  if (r.status === 'active') return <span className="tag">alive</span>;
  const text = r.status === 'dead' ? 'bankrupt' : `acquired${r.acquiredByName ? ` by ${r.acquiredByName}` : ''}`;
  return <span className="tag is-bad">{text}</span>;
}

function RivalRow({ r, selected, onSelect }: { r: RivalView; selected: boolean; onSelect: () => void }) {
  const segs = Object.entries(r.shareBySegment).sort((a, b) => b[1] - a[1]);
  return (
    <button type="button" className={`rival-row ${selected ? 'is-selected' : ''} ${r.status === 'active' ? '' : 'is-dead'}`} aria-pressed={selected} onClick={onSelect}>
      <span className="rival-name">
        <strong>{r.name}</strong> <StatusTag r={r} />
      </span>
      <span className="hint">
        {r.label}: {r.blurb}
      </span>
      <span className="rival-stats">
        <Tooltip content={cashTip(r)}>
          <span className="num">cash {fmtMoney(r.cash)} ({r.cashBand})</span>
        </Tooltip>
        <Tooltip content={<Breakdown rows={[['Valuation (finance model)', r.valuation > 0 ? fmtMoneyExact(r.valuation) : 'not valued yet (first quarter close)'], ['Revenue/wk (EMA)', fmtMoneyExact(r.revenue)]]} />}>
          <span className="num">value {fmtVal(r.valuation)}</span>
        </Tooltip>
        <Tooltip content={<Breakdown rows={r.products.map((p): [string, string] => [p.name, p.status])} total={['Live products', String(r.liveProducts)]} />}>
          <span className="num">{r.liveProducts} products</span>
        </Tooltip>
        {r.status === 'active' && (
          <Tooltip content={threatTip(r)}>
            <span className={`num ${THREAT_TONE[r.threat.level]}`}>threat: {r.threat.level}</span>
          </Tooltip>
        )}
      </span>
      {segs.length > 0 && (
        <span className="hint">
          share:{' '}
          {segs.slice(0, 4).map(([id, v], i) => (
            <span key={id}>
              {i > 0 && <span aria-hidden="true"> · </span>}
              <Tooltip content={<Breakdown rows={[['Revenue share in ' + segName(id) + ' (EMA)', fmtPct(v, 2)]]} />}>
                <span>{segName(id)} {fmtPct(v, 1)}</span>
              </Tooltip>
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

function PoachPanel({ game, r }: { game: GameState; r: RivalView }) {
  const [role, setRole] = useState<Role>('engineer');
  const dispatch = useGameStore((s) => s.dispatch);
  const q = poachQuote(game, r.id, role, { balance: BALANCE, diff: DIFFICULTY[game.difficulty] });
  return (
    <section className="panel" aria-label="Poach staff">
      <h3 className="panel-title">Poach staff</h3>
      <div className="action-row">
        <label>
          Role{' '}
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((x) => (
              <option key={x} value={x}>{cap(x)}</option>
            ))}
          </select>
        </label>
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Expected candidate skill', q.skill.toFixed(0)],
                ['Asking salary/wk (market x premium)', fmtMoneyExact(q.askSalary)],
                ['Headhunter fee (paid now)', fmtMoneyExact(q.fee)],
                ['Success', 'certain: a candidate appears in your hiring pool; you still make the offer'],
                ['Side effects', 'rival loses research momentum and its grudge toward you grows'],
              ]}
              total={['Cost now', fmtMoneyExact(q.fee)]}
            />
          }
        >
          <span className="num">fee {fmtMoney(q.fee)}, asks {fmtMoney(q.askSalary)}/wk, skill ~{q.skill.toFixed(0)}</span>
        </Tooltip>
        <ConfirmButton
          label={`Poach ${role}`}
          disabled={q.blocked !== null}
          reason={q.blocked}
          cost={<span>Pay {fmtMoneyExact(q.fee)} to find a {role} at {r.name}. They will hold a grudge.</span>}
          onConfirm={() => dispatch({ type: 'poachFromRival', rivalId: r.id, role })}
        />
      </div>
      {q.blocked !== null && <p className="hint is-warn">{q.blocked}</p>}
    </section>
  );
}

function Detail({ game, r }: { game: GameState; r: RivalView }) {
  const owned = game.rivals.find((x) => x.id === r.id)?.purchasedCount ?? 0;
  return (
    <div className="rival-detail" aria-label={`${r.name} detail`}>
      <section className="panel">
        <h3>
          {r.name} <StatusTag r={r} />
        </h3>
        <p className="hint">{r.label}: {r.blurb}</p>
        <div className="kpi">
          <Tooltip content={cashTip(r)}><span className="kpi-value num">{fmtMoney(r.cash)}</span></Tooltip>
          <span className="hint">cash ({r.cashBand})</span>
          <Tooltip content={<Breakdown rows={[['Revenue/wk (EMA)', fmtMoneyExact(r.revenue)]]} total={['Valuation', r.valuation > 0 ? fmtMoneyExact(r.valuation) : 'not valued yet']} />}>
            <span className="kpi-value num">{fmtVal(r.valuation)}</span>
          </Tooltip>
          <span className="hint">valuation</span>
          <Tooltip content={<Breakdown rows={[['Techs researched', String(owned)], ['Products launched', String(r.stats.launched)]]} />}>
            <span className="kpi-value num">{owned}</span>
          </Tooltip>
          <span className="hint">techs owned</span>
        </div>
        {r.status === 'active' && (
          <p className="hint">
            <Tooltip content={threatTip(r)}><span className={THREAT_TONE[r.threat.level]}>threat {r.threat.level} ({r.threat.score.toFixed(2)})</span></Tooltip>
            {' | '}
            <Tooltip content={<Breakdown rows={[['Price wars: times it cut a product\'s price to win share back from yours', String(r.stats.priceWars)], ['Copies: products it cloned from another company', String(r.stats.copies)], ['Poaches: times it hired away your staff', String(r.stats.poaches)], ['Patent suits: times it sued you over a component it owned first', String(r.stats.suits)], ['Acquisitions: companies it bought', String(r.stats.acquisitions)]]} />}>
              <span>
                history: {r.stats.priceWars} price {r.stats.priceWars === 1 ? 'war' : 'wars'}, {r.stats.suits} patent {r.stats.suits === 1 ? 'suit' : 'suits'}, {r.stats.poaches} staff {r.stats.poaches === 1 ? 'poach' : 'poaches'}
              </span>
            </Tooltip>
          </p>
        )}
      </section>

      <section className="panel" aria-label="Rival products">
        <h3 className="panel-title">Products</h3>
        {r.products.length === 0 && <p className="muted">No products.</p>}
        {r.products.map((p) => (
          <MeterRow
            key={p.id}
            label={`${rivalProductLabel(p)}${p.priceWar ? ' [price war]' : ''}${p.status === 'development' ? ' [in development]' : ''}`}
            frac={p.share}
            value={`Price ${fmtMoney(p.price)} · Quality ${p.quality.toFixed(0)} · Share ${fmtPct(p.share, 1)}`}
            tone="rival"
            stacked
            tip={
              <Breakdown
                rows={[
                  ['Price', fmtMoneyExact(p.price)],
                  ['Quality', p.quality.toFixed(1)],
                  ['Share of its target pool', fmtPct(p.share, 2)],
                  ['Revenue/wk', fmtMoneyExact(p.revenue)],
                  ...(p.copyOfName ? ([['Copies your product', p.copyOfName]] as [string, string][]) : []),
                ]}
              />
            }
          />
        ))}
      </section>

      <section className="panel" aria-label="Recent moves" data-tour="rival-moves">
        <h3 className="panel-title">Recent moves</h3>
        {r.recentMoves.length === 0 && <p className="muted">Nothing notable yet.</p>}
        <ul className="moves">
          {r.recentMoves.map((m, i) => (
            <li key={`${String(m.tick)}-${String(i)}`}>
              <span className="tag">{m.kind}</span> <span className="muted">wk {m.tick}</span> {m.text}
            </li>
          ))}
        </ul>
      </section>

      {r.status === 'active' && <PoachPanel game={game} r={r} />}
    </div>
  );
}

/** Rivals screen: list, detail, poaching, and the global moves feed. */
export function Rivals() {
  const game = useGameStore((s) => s.game) as GameState;
  const sel = useRivalsUi((s) => s.selected);
  const setSel = useRivalsUi((s) => s.select);
  const list = useMemo(() => rivalList(game), [game]);
  const feed = useMemo(() => rivalMoves(game, 8), [game]);
  const current = list.find((r) => r.id === sel) ?? list[0] ?? null;
  return (
    <div className="rivals-screen">
      <div className="screen-head">
        <h2>Rivals</h2>
        <span className="muted">{list.filter((r) => r.status === 'active').length} active of {list.length}</span>
      </div>
      <div className="rivals-body">
        <div className="rival-list">
          <div className="rival-list" role="list" aria-label="Rival companies" data-tour="rival-list">
            {list.map((r) => (
              <div role="listitem" key={r.id}>
                <RivalRow r={r} selected={current?.id === r.id} onSelect={() => setSel(r.id)} />
              </div>
            ))}
          </div>
          <section className="panel" aria-label="Market moves">
            <h3 className="panel-title">Latest moves (all rivals)</h3>
            {feed.length === 0 && <p className="muted">Quiet so far.</p>}
            <ul className="moves">
              {feed.map((m, i) => (
                <li key={`${String(m.tick)}-${String(i)}`}>
                  <span className="muted">wk {m.tick}</span> <strong>{m.rivalName}</strong>: {m.text}
                </li>
              ))}
            </ul>
          </section>
        </div>
        {current && <Detail game={game} r={current} />}
      </div>
    </div>
  );
}
