// The selected segment (docs/specs/market-ui.md §5.5): revenue, why line, pools, share chart, what buyers want, you vs rival.
import { memo, useMemo } from 'react';
import type { ReactNode } from 'react';
import { segmentDetail } from '../../../sim';
import type { GameState, MarketHistorySeries, SegmentDrift, SegmentView } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct } from '../../format';
import { More } from '../../view';
import { useView } from '../../viewState';
import { BuyerWants } from './BuyerWants';
import { rankWants } from './wants';
import { CompareBars } from './CompareBars';
import { ShareChart } from './ShareChart';
import type { ChartOwner } from './chartModel';
import type { SegRow } from './rows';
import { TERM_NAME, whyLine } from './why';
import { useMarketUi } from './uiStore';
import { gameData } from '../../../data';
import { eraName } from '../../era';

interface Props {
  game: GameState;
  row: SegRow;
  view: SegmentView | undefined;
  drift: SegmentDrift | undefined;
  hist: MarketHistorySeries | null;
  /** The fulfillment channel under the most pressure (for the capacity copy). */
  tightChannel: string;
  onOpenRival: (id: string) => void;
  onOpenProduct: (id: string) => void;
  onDesign: (categoryId: string, segmentId: string) => void;
  onShowTech: (nodeId: string) => void;
}

/** Wraps product and company names in the copy, so they read as names (not numbers) to the number budget. */
function withNames(text: string, names: readonly (string | undefined)[]): ReactNode {
  const found = [...new Set(names.filter((n): n is string => !!n && text.includes(n)))].sort((a, b) => b.length - a.length);
  if (found.length === 0) return text;
  const re = new RegExp(`(${found.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
  return text.split(re).map((part, i) => (found.includes(part) ? <span key={i} className="mk-name">{part}</span> : part));
}

const segNames = new Map(gameData.segments.map((s) => [s.id, s.name]));
const segName = (id: string): string => segNames.get(id) ?? id;

export const SegmentDetail = memo(function SegmentDetail({ game, row, view, drift, hist, tightChannel, onOpenRival, onOpenProduct, onDesign, onShowTech }: Props) {
  const pool = useMarketUi((s) => s.pool[row.id] ?? null);
  const setPool = useMarketUi((s) => s.setPool);
  const range = useMarketUi((s) => s.range);
  const mode = useMarketUi((s) => s.mode);
  const setRange = useMarketUi((s) => s.setRange);
  const setMode = useMarketUi((s) => s.setMode);

  const detail = useMemo(() => segmentDetail(game, row.id, pool), [game, row.id, pool]);
  const poolName = detail.pools.find((p) => p.categoryId === detail.poolId)?.name ?? '';
  const wants = useMemo(() => (view ? rankWants(view.fw, drift) : []), [view, drift]);
  const why = useMemo(
    () =>
      whyLine(detail, {
        poolName,
        track: row.brandTrack,
        fw: view?.fw ?? [],
        segmentName: segName,
        mineTarget: detail.mine ? (game.products.find((p) => p.id === detail.mine?.productId)?.targetSegmentId ?? null) : null,
        channel: tightChannel,
        leaderName: row.leader && !row.leader.isYou ? row.leader.name : null,
      }),
    [detail, poolName, row.brandTrack, view, game.products, tightChannel, row.leader],
  );
  const owners = useMemo<ChartOwner[]>(() => game.rivals.map((r, i) => ({ id: r.id, name: r.name, slot: i, archetype: r.archetype })), [game.rivals]);
  const eras = useMemo(
    () => game.world.eraHistory.map((e) => ({ era: e.era, tick: e.tick, name: eraName(e.era) })),
    [game.world.eraHistory],
  );
  const open = detail.targetable && detail.buildable;
  const simple = useView() === 'simple';
  const rival = row.leader && !row.leader.isYou ? row.leader : null;

  return (
    <div className="mk-detail" data-tour="market-detail" aria-label={`Segment detail: ${row.name}`} role="region">
      <header className="mk-detail-head">
        <h3>{row.name}</h3>
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Your revenue / wk', row.revenue === null ? '-' : fmtMoneyExact(row.revenue)],
                ['Segment size / yr', fmtMoneyExact(row.size)],
              ]}
              total={['Your share', fmtPct(row.myShare, 1)]}
            />
          }
        >
          <span className="mk-rev">
            Your revenue <b className="num">{row.revenue === null ? '—' : fmtMoney(row.revenue)}</b>/wk
          </span>
        </Tooltip>
        {rival && (
          <span className="muted detail-only">
            Leader{' '}
            <button type="button" className="link mk-name" onClick={() => onOpenRival(rival.id)}>
              {rival.name}
            </button>
          </span>
        )}
      </header>
      <div className="mk-detail-body">
        {simple ? (
          <>
        <ShareChart hist={hist} owners={owners} eras={eras} range={range} mode={mode} onRange={setRange} onMode={setMode} />
            {view && <BuyerWants view={view} drift={drift} top={3} />}
            {open && (
              <button type="button" className="chip" onClick={() => detail.poolId && onDesign(detail.poolId, row.id)}>
                Design for this segment
              </button>
            )}
            <More id="mk-detail">
        {open ? (
          <>
            <Tooltip
              content={
                detail.gap.length === 0 ? (
                  'Model pool shares. The table shows realized revenue.'
                ) : (
                  <Breakdown
                    rows={detail.gap.map((g): [string, string] => [`${TERM_NAME[g.term]} multiplier`, `x${Math.exp(g.value).toFixed(2)}`])}
                    total={['Pool share, you / best rival', `${fmtPct(detail.mine?.poolShare ?? 0, 1)} / ${fmtPct(detail.rival?.poolShare ?? 0, 1)}`]}
                  />
                )
              }
            >
              <p className="mk-why" data-tour="market-why">
                {why.prefix && <b>{why.prefix} </b>}
                {withNames(why.text, [detail.rival?.name, detail.mine?.name, detail.rival?.ownerName, row.leader?.name])}
              </p>
            </Tooltip>
            <div className="mk-chips mk-pools" role="group" aria-label="Pools">
              {detail.pools.map((p) => (
                <Tooltip
                  key={p.categoryId}
                  variant="control"
                  content={<Breakdown rows={[['Spend / week', fmtMoneyExact(p.weeklySpend)], ['Segment share', fmtPct(p.mix, 0)], ['Buildable', p.buildable ? 'yes' : 'not yet']]} />}
                >
                  <button
                    type="button"
                    className={`chip mk-pool${p.buildable ? '' : ' is-dim'}`}
                    aria-pressed={p.categoryId === detail.poolId}
                    onClick={() => setPool(row.id, p.categoryId)}
                  >
                    {p.hasMine && <span className="mk-dot" aria-label="You sell here" />}
                    {p.name}
                  </button>
                </Tooltip>
              ))}
            </div>
          </>
        ) : (
          <HowToGetIn row={row} detail={detail} onShowTech={onShowTech} />
        )}
        {open && <CompareBars detail={detail} wants={wants} poolName={poolName} onOpenProduct={onOpenProduct} onDesign={() => detail.poolId && onDesign(detail.poolId, row.id)} />}
            </More>
          </>
        ) : (
          <>
        {open ? (
          <>
            <Tooltip
              content={
                detail.gap.length === 0 ? (
                  'Model pool shares. The table shows realized revenue.'
                ) : (
                  <Breakdown
                    rows={detail.gap.map((g): [string, string] => [`${TERM_NAME[g.term]} multiplier`, `x${Math.exp(g.value).toFixed(2)}`])}
                    total={['Pool share, you / best rival', `${fmtPct(detail.mine?.poolShare ?? 0, 1)} / ${fmtPct(detail.rival?.poolShare ?? 0, 1)}`]}
                  />
                )
              }
            >
              <p className="mk-why" data-tour="market-why">
                {why.prefix && <b>{why.prefix} </b>}
                {withNames(why.text, [detail.rival?.name, detail.mine?.name, detail.rival?.ownerName, row.leader?.name])}
              </p>
            </Tooltip>
            <div className="mk-chips mk-pools" role="group" aria-label="Pools">
              {detail.pools.map((p) => (
                <Tooltip
                  key={p.categoryId}
                  variant="control"
                  content={<Breakdown rows={[['Spend / week', fmtMoneyExact(p.weeklySpend)], ['Segment share', fmtPct(p.mix, 0)], ['Buildable', p.buildable ? 'yes' : 'not yet']]} />}
                >
                  <button
                    type="button"
                    className={`chip mk-pool${p.buildable ? '' : ' is-dim'}`}
                    aria-pressed={p.categoryId === detail.poolId}
                    onClick={() => setPool(row.id, p.categoryId)}
                  >
                    {p.hasMine && <span className="mk-dot" aria-label="You sell here" />}
                    {p.name}
                  </button>
                </Tooltip>
              ))}
            </div>
          </>
        ) : (
          <HowToGetIn row={row} detail={detail} onShowTech={onShowTech} />
        )}
        <ShareChart hist={hist} owners={owners} eras={eras} range={range} mode={mode} onRange={setRange} onMode={setMode} />
        {view && <BuyerWants view={view} drift={drift} />}
        {open && <CompareBars detail={detail} wants={wants} poolName={poolName} onOpenProduct={onOpenProduct} onDesign={() => detail.poolId && onDesign(detail.poolId, row.id)} />}
          </>
        )}
      </div>
    </div>
  );
});

function HowToGetIn({ row, detail, onShowTech }: { row: SegRow; detail: ReturnType<typeof segmentDetail>; onShowTech: (id: string) => void }) {
  return (
    <section className="mk-getin" aria-label="How to get in">
      <h4 className="mk-h">How to get in</h4>
      {detail.unlock.length === 0 && <p className="muted">Nothing you can research opens this segment right now.</p>}
      {detail.unlock.map((u) => {
        const node = gameData.techTree.find((n) => n.id === u.nodeId);
        const cat = u.categoryId ? detail.pools.find((p) => p.categoryId === u.categoryId)?.name : null;
        return (
          <p key={u.nodeId} className="mk-getin-row">
            {cat ? `${cat}: research ` : 'Research '}
            <b className="mk-name">{u.name}</b>
            {node ? ` (${node.discipline})` : ''}
            {cat ? '.' : ` to sell to ${row.name}.`}{' '}
            <button type="button" className="chip" onClick={() => onShowTech(u.nodeId)}>
              Show on Tech Tree
            </button>
          </p>
        );
      })}
    </section>
  );
}
