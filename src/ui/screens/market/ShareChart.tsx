// Share over time in the selected segment (docs/specs/market-ui.md §5.5 item 4): you, the top rivals and the rest.
import { useView } from '../../viewState';
import { memo, useMemo } from 'react';
import type { MarketHistorySeries } from '../../../sim';
import { formatMonthYear } from '../../../sim';
import { pctText } from '../../components/chartLogic';
import { TrendChart } from '../../components/TrendChart';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact } from '../../format';
import { RivalLogo } from '../../art/RivalLogo';
import { chartModel } from './chartModel';
import type { ChartEra, ChartOwner } from './chartModel';
import { MUI } from './constants';
import { latest } from './history';
import type { ChartMode, ChartRange } from './uiStore';

interface Props {
  hist: MarketHistorySeries | null;
  owners: readonly ChartOwner[];
  eras: readonly ChartEra[];
  range: ChartRange;
  mode: ChartMode;
  onRange: (r: ChartRange) => void;
  onMode: (m: ChartMode) => void;
}

export const ShareChart = memo(function ShareChart({ hist, owners, eras, range, mode, onRange, onMode }: Props) {
  const simple = useView() === 'simple';
  const model = useMemo(() => (hist && hist.ticks.length >= 2 ? chartModel(hist, owners, eras, range) : null), [hist, owners, eras, range]);
  const money = useMemo(() => {
    if (!hist || hist.ticks.length < 2) return null;
    const from = range === 'recent' ? Math.max(0, hist.ticks.length - MUI.chartRecentWeeks) : 0;
    return { size: hist.size.slice(from), revenue: hist.playerRevenue.slice(from), ticks: hist.ticks.slice(from) };
  }, [hist, range]);
  return (
    <section className="mk-chart" aria-label="Share over time" data-tour="market-chart">
      <div className="mk-chart-head">
        <h4 className="mk-h">Share over time</h4>
        <div className="mk-chips detail-only" role="group" aria-label="Chart mode">
          {(['share', 'money'] as const).map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={mode === m} onClick={() => onMode(m)}>
              {m === 'share' ? 'Share' : 'Money'}
            </button>
          ))}
        </div>
        <div className="mk-chips detail-only" role="group" aria-label="Chart range">
          {(['recent', 'all'] as const).map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={range === r} onClick={() => onRange(r)}>
              {r === 'recent' ? 'Recent' : 'All time'}
            </button>
          ))}
        </div>
      </div>
      {!model || !money ? (
        <p className="muted mk-empty">History starts recording this week.</p>
      ) : mode === 'share' ? (
        <>
          <TrendChart
            series={model.series}
            legend={simple ? false : undefined}
            label="Revenue share in this segment"
            height={118}
            zeroBased
            format={pctText}
            markers={model.markers}
            xLabel={(i) => `${formatMonthYear(model.ticks[i] ?? 0)}${model.markerNames.has(i) ? ` · ${model.markerNames.get(i) ?? ''} began` : ''}`}
          />
          <p className="mk-ends detail-only">
            <Tooltip content={<Breakdown rows={[['Your share of revenue here (13-week average)', pctText(model.you ?? 0)]]} />}>
              <span>
                <span className="swatch" style={{ background: 'var(--accent)' }} aria-hidden="true" /> You {pctText(model.you ?? 0)}
              </span>
            </Tooltip>
            {model.leader && (
              <Tooltip content={<Breakdown rows={[[model.leader.name, pctText(model.leader.share)]]} />}>
                <span>
                  {model.leader.archetype && <RivalLogo id={model.leader.id} archetype={model.leader.archetype} name={model.leader.name} size={16} />} <span className="mk-name">{model.leader.name}</span> {pctText(model.leader.share)}
                </span>
              </Tooltip>
            )}
          </p>
        </>
      ) : (
        <>
          <p className="mk-cap">Segment size per year</p>
          <TrendChart
            series={[{ id: 'size', label: 'Segment size per year', values: money.size, color: 'var(--series-4)' }]}
            label="Segment size per year"
            height={54}
            format={fmtMoney}
            markers={model?.markers}
            xLabel={(i) => formatMonthYear(money.ticks[i] ?? 0)}
          />
          <p className="mk-cap">Your revenue here per week</p>
          <TrendChart
            series={[{ id: 'revenue', label: 'Your revenue per week', values: money.revenue, color: 'var(--accent)', width: 3 }]}
            label="Your revenue per week"
            height={54}
            zeroBased
            format={fmtMoney}
            markers={model?.markers}
            xLabel={(i) => formatMonthYear(money.ticks[i] ?? 0)}
          />
          <p className="mk-ends detail-only">
            <Tooltip content={<Breakdown rows={[['Segment size per year', fmtMoneyExact(latest(money.size) ?? 0)]]} />}>
              <span>Size {fmtMoney(latest(money.size) ?? 0)}/yr</span>
            </Tooltip>
            <Tooltip content={<Breakdown rows={[['Your revenue per week', fmtMoneyExact(latest(money.revenue) ?? 0)]]} />}>
              <span>You {fmtMoney(latest(money.revenue) ?? 0)}/wk</span>
            </Tooltip>
          </p>
        </>
      )}
    </section>
  );
});
