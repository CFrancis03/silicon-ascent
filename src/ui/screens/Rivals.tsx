import { useEffect, useMemo, useState } from 'react';
import { useRivalsUi } from './rivalsUi';
import { diffOrder, snapshotOf } from './rivalMoves';
import type { RivalMarker } from './rivalMoves';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { ROLES, playerValuation, poachQuote, pressureView, poachThreatPreview, rivalList, rivalMoves, rivalValuationParts, sortRivalViews } from '../../sim';
import type { CashBand, GameState, RivalSortKey, RivalView, Role, ThreatLevel } from '../../sim';
import { ConfirmButton } from '../components/Confirm';
import { MeterRow } from '../components/Meter';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct, fmtWeeks } from '../format';
import { useGameStore } from '../store';
import { cap, rivalProductLabel } from './products/labels';
import { gameData } from '../../data';
import { yearOfTick } from '../../sim/calendar';
import { StakePanel } from './StakePanel';
import { stakeBadgeText } from './stakeText';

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

const SORT_LABEL: Record<RivalSortKey, string> = { threat: 'Threat', value: 'Value', revenue: 'Revenue', name: 'Name' };
const SORT_KEYS: readonly RivalSortKey[] = ['threat', 'value', 'revenue', 'name'];

const fmtX = (n: number): string => (n >= 10 ? n.toFixed(0) : n.toFixed(1)) + 'x';

function valueTip(game: GameState, r: RivalView) {
  const p = rivalValuationParts(game, r.id);
  if (!p) return <Breakdown rows={[['Valuation', fmtMoneyExact(r.valuation)]]} />;
  const rows: [string, string][] = [
    ['Revenue/wk (EMA)', fmtMoneyExact(p.weeklyRevenue)],
    ['Yearly revenue (x 52)', fmtMoneyExact(p.annualRevenue)],
    [`Base multiple`, fmtX(p.baseMultiple)],
    [`x growth (${fmtPct(p.growth, 0)} year on year)`, p.growthAdj.toFixed(2)],
    [`x investor reputation (${p.investorRep.toFixed(0)})`, p.repAdj.toFixed(2)],
    [`x margin (${fmtPct(p.netMargin, 0)} net)`, p.marginAdj.toFixed(2)],
    ['x market mood', p.macro.toFixed(2)],
    ['= Multiple of yearly revenue', fmtX(p.multiple)],
    ['Revenue value (yearly revenue x multiple)', fmtMoneyExact(p.revenueValue)],
    [`Floor (techs and products; used if higher)`, fmtMoneyExact(p.floor)],
    [p.basis === 'floor' ? 'Operating value (floor applies)' : 'Operating value (revenue applies)', fmtMoneyExact(Math.max(p.floor, p.revenueValue))],
    ['+ Cash', fmtMoneyExact(p.cash)],
    ['- Debt', fmtMoneyExact(p.debt)],
  ];
  if (p.ratioToPlayer !== null) rows.push([`Your company value`, fmtMoneyExact(p.playerValue)]);
  return (
    <Breakdown
      rows={rows}
      total={['Value' + (p.ratioToPlayer !== null ? ` (${fmtX(p.ratioToPlayer)} yours)` : ''), fmtMoneyExact(p.fundamental)]}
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
        {r.label}: {r.blurb}
      </span>
      <span className="rival-stats">
        {r.status === 'active' ? (
          <>
            <Tooltip content={cashTip(r)}>
              <span className="num">cash {fmtMoney(r.cash)} ({r.cashBand})</span>
            </Tooltip>
            <Tooltip content={r.valuation > 0 ? valueTip(game, r) : <Breakdown rows={[['Valuation', 'not valued yet (first quarter close)']]} />}>
              <span className="num">value {fmtVal(r.valuation)}{ratioText(game, r)}</span>
            </Tooltip>
            <Tooltip content={<Breakdown rows={[['Revenue/wk (EMA)', fmtMoneyExact(r.revenue)], ['Per year (x 52)', fmtMoneyExact(r.revenue * BALANCE.time.weeksPerYear)]]} />}>
              <span className="num">revenue {fmtMoney(r.revenue)}/wk</span>
            </Tooltip>
            <Tooltip content={<Breakdown rows={r.products.map((p): [string, string] => [p.name, p.status])} total={['Live products', String(r.liveProducts)]} />}>
              <span className="num">{r.liveProducts} products</span>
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
        <p className="hint" data-testid="poach-preview">
          <Tooltip content={pv ? threatTip({ ...r, threat: pv.threatAfter }) : null}>
            <span>If you poach: {preview}</span>
          </Tooltip>
        </p>
      )}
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
        {r.status !== 'active' && <p className="hint">This company is out: {endText(r)}. It has no revenue or value any more.</p>}
        {r.status === 'active' && <div className="kpi">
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
            {' | '}
            <Tooltip content={<Breakdown rows={[['Price wars: times it cut a product\'s price to win share back from yours', String(r.stats.priceWars)], ['Copies: products it cloned from yours', String(r.stats.copies)], ['Poaches: times it hired away your staff', String(r.stats.poaches)], ['Patent suits: times it sued you over a component it owned first', String(r.stats.suits)], ['Acquisitions: companies it bought', String(r.stats.acquisitions)]]} />}>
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
      {r.status === 'active' && <StakePanel game={game} r={r} />}
    </div>
  );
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
  return (
    <div className="rivals-screen">
      <div className="screen-head">
        <h2>Rivals</h2>
        <span className="muted">{list.filter((r) => r.status === 'active').length} active of {list.length}</span>
        <label className="rival-sort">
          Sort by{' '}
          <select value={sort} onChange={(e) => setSort(e.target.value as RivalSortKey)} aria-label="Sort rivals by">
            {SORT_KEYS.map((k) => (
              <option key={k} value={k}>{SORT_LABEL[k]}</option>
            ))}
          </select>
        </label>
      </div>
      <p className="hint" data-testid="rivals-sort-note">
        {sort === 'threat' ? (
          <>
            Sorted by threat to you: <Tooltip content={<Breakdown rows={[['Overlap', 'their share in the markets your live products sell into'], ['Grudge', 'what you did to them (poaching, undercutting, declining offers); fades slowly'], ['Hostility', 'how aggressive their archetype is toward you']]} />}><span>overlap with your products + grudge + archetype hostility</span></Tooltip>. Poaching raises grudge, so that rival can move up. Arrows show rows that moved since you last looked.
          </>
        ) : (
          <>Sorted by {SORT_LABEL[sort].toLowerCase()}, highest first{sort === 'name' ? ' (A to Z)' : ''}. Arrows show rows that moved since you last looked.</>
        )}
      </p>
      <p className="hint" data-testid="rivals-value-note">
        Companies are valued at a multiple of yearly revenue plus cash (less debt), so an established rival with products on sale is worth far more than a pre-revenue startup. Hover a value for the full breakdown.
      </p>
      {pressure && (
        <p className={`hint ${pressure.pressure > 0 ? 'is-warn' : ''}`} data-testid="rivals-pressure">
          {pressure.text}
        </p>
      )}
      <div className="rival-you panel" aria-label="Your company value">
        <Tooltip content={<Breakdown rows={[['Company value (finance model)', fmtMoneyExact(mine)]]} total={['See Finance for the full breakdown', fmtMoney(mine)]} />}>
          <span className="kpi-value num">{fmtMoney(mine)}</span>
        </Tooltip>{' '}
        <span className="hint">your company value ({game.company.name}); each rival's value shows how many times yours it is</span>
      </div>
      <div className="rivals-body">
        <div className="rival-list">
          <div className="rival-list" role="list" aria-label="Rival companies" data-tour="rival-list">
            {list.map((r) => (
              <div role="listitem" key={r.id}>
                <RivalRow game={game} r={r} selected={current?.id === r.id} marker={live[r.id]} onSelect={() => setSel(r.id)} />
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
