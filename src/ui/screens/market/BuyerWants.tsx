// "What buyers want" (docs/specs/market-ui.md §5.5 item 5): ranked feature weights with era drift, and three buyer chips.
import { memo, useMemo } from 'react';
import type { SegmentDrift, SegmentView } from '../../../sim';
import { BarChart } from '../../components/BarChart';
import type { BarDatum } from '../../components/BarChart';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { eraName } from '../../era';
import { buyerChips, rankWants } from './wants';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const BuyerWants = memo(function BuyerWants({ view, drift, top }: { view: SegmentView; drift: SegmentDrift | undefined; top?: number }) {
  const ranked = useMemo(() => rankWants(view.fw, drift), [view.fw, drift]);
  const wants = top === undefined ? ranked : ranked.slice(0, top);
  const chips = useMemo(() => buyerChips(view, drift), [view, drift]);
  const max = wants[0]?.weight ?? 1;
  const toward = eraName(drift?.towardEra ?? 1);
  const data: BarDatum[] = wants.map((w, k) => ({
    id: w.dim,
    value: w.weight,
    marker: w.target,
    label: (
      <Tooltip
        content={
          <Breakdown
            rows={[
              [`${cap(w.dim)} weight now (rank ${String(k + 1)})`, w.weight.toFixed(2)],
              ['By the end of this era', w.target.toFixed(2)],
              ['Drifting toward', `${toward} tastes`],
            ]}
          />
        }
      >
        <span className="mk-want-label">
          {cap(w.dim)}
          {w.moving && (
            <span className={w.up ? 'drift-up' : 'drift-down'} aria-label={w.up ? 'rising' : 'falling'}>
              {w.up ? ' ▲' : ' ▼'}
            </span>
          )}
        </span>
      </Tooltip>
    ),
  }));
  return (
    <section className="mk-wants" aria-label="What buyers want" data-tour="market-wants">
      <h4 className="mk-h">What buyers want</h4>
      {wants.length === 0 ? (
        <p className="muted">Buyers here have no strong feature preferences.</p>
      ) : (
        <div className="mk-wants-bars">
          <BarChart data={data} label="Features buyers want, most wanted first" max={max} hideValues />
        </div>
      )}
      <div className={`mk-chips mk-buyer-chips${top === undefined ? '' : ' detail-only'}`}>
        {chips.map((c) => (
          <Tooltip
            key={c.id}
            content={
              <Breakdown
                rows={[
                  [c.id === 'price' ? 'Price sensitivity' : c.id === 'quality' ? 'Quality weight' : 'Brand weight', c.now.toFixed(2)],
                  ['By the end of this era', c.target.toFixed(2)],
                ]}
              />
            }
          >
            <span className="mk-word">
              {c.text}
              {c.moving && (
                <span className={c.up ? 'drift-up' : 'drift-down'} aria-label={c.up ? 'rising' : 'falling'}>
                  {c.up ? ' ▲' : ' ▼'}
                </span>
              )}
            </span>
          </Tooltip>
        ))}
      </div>
    </section>
  );
});
