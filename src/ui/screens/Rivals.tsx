import { useEffect, useMemo, useState } from 'react';
import { useRivalsUi } from './rivalsUi';
import { diffOrder, snapshotOf } from './rivalMoves';
import type { RivalMarker } from './rivalMoves';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { ROLES, playerValuation, poachQuote, pressureView, poachThreatPreview, rivalList, rivalMoves, rivalValuationParts, sortRivalViews } from '../../sim';
import type { CashBand, GameState, RivalSortKey, RivalView, Role, ThreatLevel } from '../../sim';
import { ConfirmButton } from '../components/Confirm';
import { MeterRow } from '../components/Meter';
import { BarChart } from '../components/BarChart';
import { More } from '../view';
import { useView } from '../viewState';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct, fmtWeeks, pluralize } from '../format';
import { useGameStore } from '../store';
import { cap, rivalProductLabel } from './products/labels';
import { gameData } from '../../data';
import { yearOfTick } from '../../sim/calendar';
import { StakePanel } from './StakePanel';
import { stakeBadgeText } from './stakeText';
import { RivalLogo } from '../art/RivalLogo';
import { EmptyState } from '../art/EmptyState';

/** Valuation is 0 until the first quarter close values the rival. */
const fmtVal = (v: number): string => (v > 0 ? fmtMoney(v) : '\u2014');

const segName = (id: string): string => gameData.segments.find((s) => s.id === id)?.name ?? cap(id);


const BAND_TIP: Record<CashBand, string> = {
  distressed: 'Close to bankruptcy.',
  tight: 'Runway is short; it will cut spending.',
  healthy: 'Comfortable runway.',
  rich: 'Can buy companies and fight price wars.',
};
const THREAT_TONE: Record<ThreatLevel, string> = { low: '', medium: 'is-warn', high: 'is-bad', severe: 'is-bad' };

function threatTip(r: RivalView) {
  const t = r.threat;
  return (
    <Breakdown
      rows={[
        ['Overlap with your products', fmtPct(t.overlap, 1)],
        ['Grudge', t.grudge.toFixed(2)],
        ['Hostility', t.hostility.toFixed(2)],
      ]}
      total={['Threat score', t.score.toFixed(2)]}
    />
  );
}

const SORT_LABEL: Record<RivalSortKey, string> = { threat: 'Threat', value: 'Value', revenue: 'Revenue', name: 'Name' };
const SORT_KEYS: readonly RivalSortKey[] = ['threat', 'value', 'revenue', 'name'];

const fmtX = (n: number): string => (n > 0 && n < 0.05 ? '<0.1' : n >= 10 ? n.toFixed(0) : n.toFixed(1)) + 'x';

function valueTip(game: GameState, r: RivalView) {
  const p = rivalValuationParts(game, r.id);
  if (!p) return <Breakdown rows={[['Valuation', fmtMoneyExact(r.valuation)]]} />;
  const rows: [string, string][] = [
    ['Yearly revenue', fmtMoneyExact(p.annualRevenue)],
    [`Multiple (growth ${fmtPct(p.growth, 0)}, rep ${p.investorRep.toFixed(0)}, margin ${fmtPct(p.netMargin, 0)})`, fmtX(p.multiple)],
    [p.basis === 'floor' ? 'Operating value (floor)' : 'Operating value', fmtMoneyExact(Math.max(p.floor, p.revenueValue))],
    ['+ Cash', fmtMoneyExact(p.cash)],
    ['- Debt', fmtMoneyExact(p.debt)],
  ];
  return (
    <Breakdown
      rows={rows}
      total={['Value' + (p.ratioToPlayer !== null ? ` (${fmtX(p.ratioToPlayer)} you)` : ''), fmtMoneyExact(p.fundamental)]}
    />
  );
}

function cashTip(r: RivalView) {
  return (
    <Breakdown
      rows={[
        ['Cash', fmtMoneyExact(r.cash)],
        ['Revenue/wk', fmtMoneyExact(r.revenue)],
        ['Spend/wk', fmtMoneyExact(r.spend)],
        ['Runway', Number.isFinite(r.runwayWeeks) ? fmtWeeks(r.runwayWeeks) : 'profitable'],
      ]}
      total={['Band', `${r.cashBand}: ${BAND_TIP[r.cashBand]}`]}
    />
  );
}

function StatusTag({ r }: { r: RivalView }) {
  if (r.status === 'active') return <span className="tag detail-only">alive</span>;
  const text = r.status === 'dead' ? 'bankrupt' : `acquired${r.acquiredByName ? ` by ${r.acquiredByName}` : ''}`;
  return <span className="tag is-bad">{text}</span>;
}

/** "shut down 1985" / "acquired 2004" for a rival that is out (M29 E12: no revenue or value is shown for it). */
function endText(r: RivalView): string {
  const year = r.endedTick === null ? '' : ` ${String(yearOfTick(r.endedTick, BALANCE.time.epoch))}`;
  return `${r.status === 'dead' ? 'shut down' : 'acquired'}${year}`;
}

/** " (3.2x you)" next to a rival's value. */
function ratioText(game: GameState, r: RivalView): string {
  const mine = playerValuation(game);
  return r.valuation > 0 && mine > 0 ? ` (${fmtX(r.valuation / mine)} you)` : '';
}

function MarkerTag({ m }: { m: RivalMarker }) {
  const word = m.dir === 'up' ? 'moved up' : 'moved down';
  return (
    <Tooltip content={<Breakdown rows={[[`Position ${m.from} to ${m.to}`, word], ['Main cause', m.cause]]} />}>
      <span className={`rival-move is-${m.dir}`} aria-label={`${word} from ${m.from} to ${m.to}: ${m.cause}`}>
        {m.dir === 'up' ? '\u25B2' : '\u25BC'}
        <span className="rival-move-why"> {m.dir === 'up' ? 'moved up' : 'moved down'}: {m.cause}</span>
      </span>
    </Tooltip>
  );
}

function RivalRow({ game, r, selected, marker, onSelect }: { game: GameState; r: RivalView; selected: boolean; marker?: RivalMarker; onSelect: () => void }) {
  const segs = Object.entries(r.shareBySegment).sort((a, b) => b[1] - a[1]);
  return (
    <button type="button" className={`rival-row ${selected ? 'is-selected' : ''} ${r.status === 'active' ? '' : 'is-dead'}`} aria-pressed={selected} onClick={onSelect}>
      <RivalLogo id={r.id} archetype={r.archetype} name={r.name} size={34} />
      <span className="rival-name">
        <strong>{r.name}</strong> <StatusTag r={r} />
        {marker && <MarkerTag m={marker} />}
        {stakeBadgeText(game, r.id) !== null && (
          <span className="tag stake-badge" data-testid={`stake-badge-${r.id}`}>
            {stakeBadgeText(game, r.id)}
          </span>
        )}
      </span>
      <span className="hint">
        {r.label}<span className="detail-only">: {r.blurb}</span>
      </span>
      <span className="rival-stats">
        {r.status === 'active' ? (
          <>
            <Tooltip className="detail-only" content={cashTip(r)}>
              <span className="num">cash {fmtMoney(r.cash)} ({r.cashBand})</span>
            </Tooltip>
            <Tooltip className="detail-only" content={r.valuation > 0 ? valueTip(game, r) : <Breakdown rows={[['Valuation', 'not valued yet (first quarter close)']]} />}>
              <span className="num">value {fmtVal(r.valuation)}{ratioText(game, r)}</span>
            </Tooltip>
            <Tooltip className="detail-only" content={<Breakdown rows={[['Revenue/wk (EMA)', fmtMoneyExact(r.revenue)], ['Per year (x 52)', fmtMoneyExact(r.revenue * BALANCE.time.weeksPerYear)]]} />}>
              <span className="num">revenue {fmtMoney(r.revenue)}/wk</span>
            </Tooltip>
            <Tooltip className="detail-only" content={<Breakdown rows={[['In development', String(r.products.filter((p) => p.status === 'development').length)]]} total={['Live products', String(r.liveProducts)]} />}>
              <span className="num">{pluralize(r.liveProducts, 'product')}</span>
            </Tooltip>
          </>
        ) : (
          <span className="num" data-testid="rival-ended">{endText(r)}</span>
        )}
        {r.status === 'active' && (
          <Tooltip content={threatTip(r)}>
            <span className={`num ${THREAT_TONE[r.threat.level]}`}>threat: {r.threat.level}</span>
          </Tooltip>
        )}
      </span>
      {segs.length > 0 && (
        <span className="hint detail-only">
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
  const notePoach = useRivalsUi((s) => s.notePoach);
  const pv = poachThreatPreview(game, r.id);
  const preview = pv
    ? `Grudge +${pv.grudgeDelta.toFixed(0)} (${pv.grudgeBefore.toFixed(0)} to ${pv.grudgeAfter.toFixed(0)} of ${String(BALANCE.rivals.grudgeMax)}). Threat score ${pv.threatBefore.score.toFixed(2)} to ${pv.threatAfter.score.toFixed(2)} (${pv.threatBefore.level}${pv.threatBefore.level === pv.threatAfter.level ? ', stays' : ' to ' + pv.threatAfter.level}); threat rank #${String(pv.rankBefore)} to #${String(pv.rankAfter)} of ${String(pv.activeCount)}.`
    : null;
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
          cost={<span>Pay {fmtMoneyExact(q.fee)} to find {/^[aeiou]/i.test(role) ? 'an' : 'a'} {role} at {r.name}. {preview ?? 'They will hold a grudge.'}</span>}
          onConfirm={() => {
            notePoach(r.id, game.tick);
            dispatch({ type: 'poachFromRival', rivalId: r.id, role });
          }}
        />
      </div>
      {q.blocked !== null && <p className="hint is-warn">{q.blocked}</p>}
      {preview && (
        <p className="hint detail-only" data-testid="poach-preview">
          <Tooltip content={pv ? threatTip({ ...r, threat: pv.threatAfter }) : null}>
            <span>If you poach: {preview}</span>
          </Tooltip>
        </p>
      )}
    </section>
  );
}

/** The biggest reason a rival is a threat, as one short phrase (Simple view). */
function topCause(r: RivalView): string {
  const t = r.threat;
  const parts: [number, string][] = [
    [t.overlap, `overlaps ${fmtPct(t.overlap, 0)} of your markets`],
    [t.grudge / Math.max(1, BALANCE.rivals.grudgeMax), 'holds a grudge'],
    [t.hostility, 'is hostile by nature'],
  ];
  return parts.reduce((best, p) => (p[0] > best[0] ? p : best))[1];
}

function Detail({ game, r }: { game: GameState; r: RivalView }) {
  const simple = useView() === 'simple';
  const owned = game.rivals.find((x) => x.id === r.id)?.purchasedCount ?? 0;
  return (
    <div className="rival-detail" aria-label={`${r.name} detail`}>
      <section className="panel">
        <div className="rival-head-art">
          <RivalLogo id={r.id} archetype={r.archetype} name={r.name} size={60} title={`${r.name} logo, ${r.label}`} />
          <h3>
            {r.name} <StatusTag r={r} />
          </h3>
        </div>
        <p className="hint detail-only">{r.label}: {r.blurb}</p>
        {r.status !== 'active' && <p className="hint">This company is out: {endText(r)}. It has no revenue or value any more.</p>}
        {r.status === 'active' && <div className="kpi detail-only">
          <Tooltip content={cashTip(r)}><span className="kpi-value num">{fmtMoney(r.cash)}</span></Tooltip>
          <span className="hint">cash ({r.cashBand})</span>
          <Tooltip content={r.valuation > 0 ? valueTip(game, r) : <Breakdown rows={[['Valuation', 'not valued yet']]} />}>
            <span className="kpi-value num">{fmtVal(r.valuation)}</span>
          </Tooltip>
          <span className="hint">valuation</span>
          <Tooltip content={<Breakdown rows={[['Techs researched', String(owned)], ['Products launched', String(r.stats.launched)]]} />}>
            <span className="kpi-value num">{owned}</span>
          </Tooltip>
          <span className="hint">techs owned</span>
        </div>}
        {r.status === 'active' && (
          <p className="hint">
            <Tooltip content={threatTip(r)}><span className={THREAT_TONE[r.threat.level]}>threat {r.threat.level} ({r.threat.score.toFixed(2)})</span></Tooltip>
            {simple && <span> {topCause(r)}</span>}
            <span className="detail-only">{' | '}</span>
            <Tooltip className="detail-only" content={<Breakdown rows={[['Price wars', String(r.stats.priceWars)], ['Copies of your products', String(r.stats.copies)], ['Poaches of your staff', String(r.stats.poaches)], ['Patent suits', String(r.stats.suits)], ['Acquisitions', String(r.stats.acquisitions)]]} />}>
              <span>
                history: {r.stats.priceWars} price {r.stats.priceWars === 1 ? 'war' : 'wars'}, {r.stats.suits} patent {r.stats.suits === 1 ? 'suit' : 'suits'}, {r.stats.poaches} staff {r.stats.poaches === 1 ? 'poach' : 'poaches'}
              </span>
            </Tooltip>
          </p>
        )}
      </section>

      {simple ? (
        <>
      <section className="panel" aria-label="Recent moves" data-tour="rival-moves">
        <h3 className="panel-title">Recent moves</h3>
        {r.recentMoves.length === 0 && <p className="muted">Nothing notable yet.</p>}
        <ul className="moves">
          {(simple ? r.recentMoves.slice(-3) : r.recentMoves).map((m, i) => (
            <li key={`${String(m.tick)}-${String(i)}`}>
              <span className="tag detail-only">{m.kind}</span> <span className="muted detail-only">wk {m.tick}</span> {m.text}
            </li>
          ))}
        </ul>
      </section>

      {r.status === 'active' && <PoachPanel game={game} r={r} />}
          <More id="rival-detail">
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

      {r.status === 'active' && <StakePanel game={game} r={r} />}
          </More>
        </>
      ) : (
        <>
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
      {r.status === 'active' && <StakePanel game={game} r={r} />}
        </>
      )}
    </div>
  );
}

/** Small logo in front of a rival named in a feed line (nothing when the name is not in the list). */
function RivalByName({ list, name }: { list: readonly RivalView[]; name: string }) {
  const r = list.find((x) => x.name === name);
  return r ? <RivalLogo id={r.id} archetype={r.archetype} name={r.name} size={16} /> : null;
}

function sameMarkers(a: Record<string, RivalMarker>, b: Record<string, RivalMarker>): boolean {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
}

/** Rivals screen: list, detail, poaching, and the global moves feed. */
export function Rivals() {
  const game = useGameStore((s) => s.game) as GameState;
  const sel = useRivalsUi((s) => s.selected);
  const setSel = useRivalsUi((s) => s.select);
  const sort = useRivalsUi((s) => s.sort);
  const setSort = useRivalsUi((s) => s.setSort);
  const markers = useRivalsUi((s) => s.markers);
  const list = useMemo(() => sortRivalViews(rivalList(game), sort), [game, sort]);
  const feed = useMemo(() => rivalMoves(game, 8), [game]);
  const current = list.find((r) => r.id === sel) ?? list[0] ?? null;
  const mine = playerValuation(game);
  const pressure = useMemo(() => pressureView(game), [game.victory, game.world.era, game.tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compare with the order the player last saw (UI state only), then remember this one.
  useEffect(() => {
    const st = useRivalsUi.getState();
    const next = diffOrder(st.seen, list, sort, game.tick, st.markers, st.lastPoach);
    const seen = snapshotOf(list, sort, game.tick);
    if (sameMarkers(next, st.markers)) useRivalsUi.setState({ seen });
    else st.setSeen(seen, next);
  }, [list, sort, game.tick]);
  // Markers are cleared once the player has seen them and left the screen.
  useEffect(() => () => useRivalsUi.setState({ markers: {} }), []);

  const live = markers;
  const simple = useView() === 'simple';
  const valueBars = [
    { id: 'you', label: <strong>{game.company.name}</strong>, value: mine, color: 'var(--accent)', tip: <Breakdown rows={[['Company value (finance model)', fmtMoneyExact(mine)]]} total={['Details', 'see Finance']} /> },
    ...list
      .filter((r) => r.status === 'active')
      .map((r) => ({ id: r.id, label: <span className="art-mark art-mark-sm"><RivalLogo id={r.id} archetype={r.archetype} name={r.name} size={24} />{r.name}</span>, value: r.valuation, tip: <Breakdown rows={[['Value', fmtMoneyExact(r.valuation)], ['Times yours', mine > 0 ? fmtX(r.valuation / mine) : '-']]} /> })),
  ];
  return (
    <div className="rivals-screen">
      <div className="screen-head">
        <h2>Rivals</h2>
        <span className="muted detail-only">{list.filter((r) => r.status === 'active').length} active of {list.length}</span>
        <label className="rival-sort detail-only">
          Sort by{' '}
          <select value={sort} onChange={(e) => setSort(e.target.value as RivalSortKey)} aria-label="Sort rivals by">
            {SORT_KEYS.map((k) => (
              <option key={k} value={k}>{SORT_LABEL[k]}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="hint detail-only" data-testid="rivals-sort-note">
        {sort === 'threat' ? (
          <>
            Sorted by threat to you: <Tooltip content={<Breakdown rows={[['Overlap', 'their share where you sell'], ['Grudge', 'what you did to them; fades slowly'], ['Hostility', 'archetype aggression']]} />}><span>overlap with your products + grudge + archetype hostility</span></Tooltip>. Poaching raises grudge, so that rival can move up. Arrows show rows that moved since you last looked.
          </>
        ) : (
          <>Sorted by {SORT_LABEL[sort].toLowerCase()}, highest first{sort === 'name' ? ' (A to Z)' : ''}. Arrows show rows that moved since you last looked.</>
        )}
      </p>
      
      {pressure && (
        <p className={`hint detail-only ${pressure.pressure > 0 ? 'is-warn' : ''}`} data-testid="rivals-pressure">
          {pressure.text}
        </p>
      )}
      <section className="rival-you panel" aria-label="Company value">
        <h3 className="panel-title">
          Company value{' '}
          <Tooltip content="Valued at a multiple of yearly revenue plus cash, less debt.">
            <span className="muted detail-only">how?</span>
          </Tooltip>
        </h3>
        <BarChart data={valueBars} label="Company value, you and each rival" format={fmtVal} />
      </section>
      {list.length === 0 && <section className="panel"><EmptyState kind="rivals" title="No rivals yet" hint="Competitors show up as your markets grow." /></section>}
      <div className="rivals-body">
        <div className="rival-list">
          <div className="rival-list" role="list" aria-label="Rival companies" data-tour="rival-list">
            {list.map((r) => (
              <div role="listitem" key={r.id}>
                <RivalRow game={game} r={r} selected={current?.id === r.id} marker={live[r.id]} onSelect={() => setSel(r.id)} />
              </div>
            ))}
          </div>
          {simple && (
          <More id="rivals-feed">
          <section className="panel" aria-label="Market moves">
            <h3 className="panel-title">Latest moves (all rivals)</h3>
            {feed.length === 0 && <p className="muted">Quiet so far.</p>}
            <ul className="moves">
              {feed.map((m, i) => (
                <li key={`${String(m.tick)}-${String(i)}`}>
                  <span className="muted">wk {m.tick}</span> <RivalByName list={list} name={m.rivalName} /> <strong>{m.rivalName}</strong>: {m.text}
                </li>
              ))}
            </ul>
          </section>
          </More>
          )}
          {!simple && (
          <section className="panel" aria-label="Market moves">
            <h3 className="panel-title">Latest moves (all rivals)</h3>
            {feed.length === 0 && <p className="muted">Quiet so far.</p>}
            <ul className="moves">
              {feed.map((m, i) => (
                <li key={`${String(m.tick)}-${String(i)}`}>
                  <span className="muted">wk {m.tick}</span> <RivalByName list={list} name={m.rivalName} /> <strong>{m.rivalName}</strong>: {m.text}
                </li>
              ))}
            </ul>
          </section>
          )}
        </div>
        {current && <Detail game={game} r={current} />}
      </div>
    </div>
  );
}
