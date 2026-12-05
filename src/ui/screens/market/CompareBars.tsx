// Your best product against the best rival product in the selected pool (docs/specs/market-ui.md §5.5 item 6).
import { memo } from 'react';
import type { ProductCompare, SegmentDetail } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoneyExact } from '../../format';
import { compareRows, priceWord } from './compare';
import type { Row } from './compare';
import type { Want } from './wants';

function Pair({ r }: { r: Row }) {
  const fmt = (v: number) => (r.id === 'awareness' ? `${(v * 100).toFixed(0)}%` : r.id === 'quality' ? v.toFixed(0) : v.toFixed(1));
  return (
    <div className="mk-cmp-row">
      <span className="mk-cmp-label">{r.label}</span>
      <Tooltip content={<Breakdown rows={[['You', fmt(r.mine)], ['Best rival', fmt(r.rival)]]} />}>
        <span className="mk-cmp-bars">
          <span className="bar-track">
            <span className="bar-fill mk-mine" style={{ width: `${(r.mineFrac * 100).toFixed(1)}%` }} />
          </span>
          <span className="bar-track">
            <span className="bar-fill mk-rival" style={{ width: `${(r.rivalFrac * 100).toFixed(1)}%` }} />
          </span>
        </span>
      </Tooltip>
    </div>
  );
}

function Head({ p, label, onOpen }: { p: ProductCompare | null; label: string; onOpen?: (id: string) => void }) {
  if (!p) return <span className="muted">{label}</span>;
  return (
    <span className="mk-cmp-head">
      <span className="mk-cmp-who">{label}</span>
      {onOpen ? (
        <button type="button" className="link mk-name" onClick={() => onOpen(p.productId)}>
          {p.name}
        </button>
      ) : (
        <span className="mk-name">{p.name}</span>
      )}
    </span>
  );
}

interface Props {
  detail: SegmentDetail;
  wants: readonly Want[];
  poolName: string;
  onOpenProduct: (id: string) => void;
  onDesign: () => void; // SegmentDetail binds the pool category and segment
}

export const CompareBars = memo(function CompareBars({ detail, wants, poolName, onOpenProduct, onDesign }: Props) {
  const { mine, rival } = detail;
  const pool = detail.pools.find((p) => p.categoryId === detail.poolId);
  const rows = compareRows(detail, wants);
  return (
    <section className="mk-compare" aria-label="You against the best rival" data-tour="market-compare">
      <h4 className="mk-h">You vs best rival in {poolName}</h4>
      <div className="mk-cmp-heads">
        {mine ? (
          <Head p={mine} label="You" onOpen={onOpenProduct} />
        ) : (
          <span className="mk-cmp-head">
            <span className="muted">No product here</span>
            {pool?.buildable && (
              <button type="button" className="chip" onClick={onDesign}>
                Design one
              </button>
            )}
          </span>
        )}
        {rival ? <Head p={rival} label={rival.ownerName} /> : <span className="muted">No rival sells this here yet.</span>}
      </div>
      {mine && rival && (
        <>
          {rows.map((r) => (
            <Pair key={r.id} r={r} />
          ))}
          <div className="mk-cmp-row">
            <span className="mk-cmp-label">Price</span>
            <Tooltip
              content={
                <Breakdown
                  rows={[
                    ['Your effective price', fmtMoneyExact(mine.effPrice)],
                    ['Best rival', fmtMoneyExact(rival.effPrice)],
                    ['Reference price this era', fmtMoneyExact(mine.refPrice)],
                  ]}
                />
              }
            >
              <span className={`mk-word is-${priceWord(mine.effPrice, rival.effPrice)}`}>{priceWord(mine.effPrice, rival.effPrice)}</span>
            </Tooltip>
          </div>
        </>
      )}
    </section>
  );
});
