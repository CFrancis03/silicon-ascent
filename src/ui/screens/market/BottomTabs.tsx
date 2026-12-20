// Capacity and Revenue mix tabs (docs/specs/market-ui.md §5.8): a collapsed tab bar; one tab body opens below it.
import { memo } from 'react';
import { capacityFixText, channelShortfalls, computeBundledText, computeTechLabels, computeThrottle, computeThrottleText, contractOfferText, contractQuote, serviceAlertText, serviceInfo, unfilledDemand, unfilledSummary, unfilledText } from '../../../sim';
import type { Channel, CapacityInfo, GameState, MarketHistorySeries, RevenueBreakdown } from '../../../sim';
import { BALANCE } from '../../../data/balance';
import { gameData } from '../../../data';
import { BarChart } from '../../components/BarChart';
import { Meter, MeterRow } from '../../components/Meter';
import { Tabs } from '../../components/Tabs';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct } from '../../format';
import { MODEL_LABEL } from '../products/labels';
import { capacityStatus, revenueStatus } from './tabStatus';
import type { TabStatus } from './tabStatus';
import { latest } from './history';
import type { MarketTab } from './uiStore';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const HIRE_HINT: Record<Channel, string> = {
  ops: 'Hire ops staff (Company / People) to ship more hardware per week.',
  sales: 'Hire salespeople (Company / People) to close more B2B and licensing deals.',
  support: 'Hire support staff (Company / People) to serve more subscribers.',
};

function StatusBadge({ status, what }: { status: TabStatus; what: string }) {
  if (!status.level) return null;
  return (
    <Tooltip variant="control" content={<ul className="mk-issues">{status.issues.map((t) => <li key={t}>{t}</li>)}</ul>}>
      <span className={`mk-alert is-${status.level}`} role="img" aria-label={`${what}: ${status.level === 'bad' ? 'problem' : 'warning'}`}>
        !
      </span>
    </Tooltip>
  );
}

function CapacityBody({ info, game }: { info: CapacityInfo; game: GameState }) {
  const throttle = computeThrottle(game);
  const computeText = computeThrottleText(throttle);
  const bundledText = computeBundledText(throttle, computeTechLabels(game), fmtMoney);
  // At a full office "hire" is not possible: use the same advice as the Dashboard alert (M26 M13).
  const shortfalls = channelShortfalls(game, 0);
  // M39 C: support is a cost of serving users (null while market.service is off).
  const svc = serviceInfo(game);
  return (
    <div className="mk-cols">
      {(['ops', 'sales', 'support'] as const).map((ch) => {
        const c = info.channels[ch];
        const hot = c.utilization > 1;
        const warm = c.utilization > 0.85;
        const unfilled = unfilledDemand(game, ch);
        const away = unfilledText(unfilledSummary(game, ch), fmtMoney);
        if (ch === 'support' && svc) {
          const svcText = serviceAlertText(svc, fmtMoney);
          return (
            <div key={ch} className="mk-col">
              <MeterRow
                label="Support"
                frac={svc.covered}
                value={`${fmtPct(svc.covered)} in-house`}
                tip={
                  <Breakdown
                    rows={[
                      ['Users\' load at reference prices $/wk', fmtMoneyExact(svc.load)],
                      ['Your team covers $/wk', fmtMoneyExact(svc.inHouse)],
                      ['Outsourced share', fmtPct(svc.outsourced)],
                      [`Outsourced service (${fmtPct(svc.overRate, 0)} of its load) $/wk`, fmtMoneyExact(svc.outsourcedCost)],
                      ...c.products.map((p): [string, string] => [p.name, `${fmtMoneyExact(p.load)} load`]),
                    ]}
                    total={['Service cost $/wk (in cogs)', fmtMoneyExact(svc.cost)]}
                  />
                }
              />
              <p className="hint num" data-testid={`cap-strip-${ch}`}>
                Team covers {fmtPct(svc.covered)} of users; outsourcing {fmtMoney(svc.outsourcedCost)}/wk
              </p>
              {svcText !== null && <p className="hint is-warn">{svcText}</p>}
            </div>
          );
        }
        return (
          <div key={ch} className="mk-col">
            <MeterRow
              label={cap(ch)}
              frac={c.utilization}
              value={fmtPct(c.utilization)}
              tone={hot ? 'bad' : warm ? 'warn' : undefined}
              tip={
                <Breakdown
                  rows={[
                    ['In-house capacity $/wk (your staff)', fmtMoneyExact(c.inHouse)],
                    ['Contracted capacity $/wk', fmtMoneyExact(c.contract)],
                    ['Capacity $/wk', fmtMoneyExact(c.cap)],
                    ['Load $/wk (soft-limited)', fmtMoneyExact(c.load)],
                    ['Demand turned away $/wk', fmtMoneyExact(unfilled)],
                    ['Fill (share of demand served)', fmtPct(c.fill)],
                    ...c.products.map((p): [string, string] => [p.name, `${fmtMoneyExact(p.load)} load`]),
                  ]}
                  total={['Utilization', fmtPct(c.utilization)]}
                />
              }
            />
            <p className="hint num" data-testid={`cap-strip-${ch}`}>
              In-house {fmtMoney(c.inHouse)} / contracted {fmtMoney(c.contract)} / load {fmtMoney(c.load)}
              {away !== '' ? `; turning away ${away}` : ''}
            </p>
            {(warm || hot) && (
              <p className={`hint ${hot ? 'is-bad' : 'is-warn'}`}>
                {hot ? 'Over capacity: demand is being turned away. ' : 'Nearly full. '}
                {(() => {
                  const sf = shortfalls.find((x) => x.channel === ch);
                  if (sf?.officeFull) return capacityFixText(sf, fmtMoney);
                  return `${HIRE_HINT[ch]}${contractOfferText(sf?.contract ?? contractQuote(game, ch), fmtMoney)}`;
                })()}
              </p>
            )}
          </div>
        );
      })}
      <div className="mk-col">
        <div className="meter-row">
          <span>Compute</span>
          <Meter frac={info.computeShortfall} tone={info.computeShortfall > 0 ? 'bad' : undefined} label="Compute shortfall" />
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Compute shortfall (caps hosted services)', fmtPct(info.computeShortfall)],
                  ['Stockout EMA (unfilled demand)', fmtPct(info.stockoutEma)],
                  ['Reputation drain above', fmtPct(info.stockoutTolerance)],
                ]}
              />
            }
          >
            <span className="num">{fmtPct(info.computeShortfall)} short</span>
          </Tooltip>
        </div>
        {bundledText !== null && (
          <p className="hint" data-testid="compute-bundled">
            {bundledText}
          </p>
        )}
        {computeText !== null ? (
          <p className="hint is-bad">{computeText}</p>
        ) : (
          info.computeShortfall > 0 && <p className="hint">Nothing is throttled: no hosted service of yours needs compute yet, and research only needs it from era {String(BALANCE.economy.computeEraGate)}.</p>
        )}
        {info.stockoutEma > info.stockoutTolerance && <p className="hint is-bad">Chronic stockouts are draining consumer reputation.</p>}
      </div>
    </div>
  );
}

function RevenueBody({ rev, hist }: { rev: RevenueBreakdown; hist: Readonly<Record<string, MarketHistorySeries>> }) {
  const maxModel = Math.max(1, ...Object.values(rev.byModel));
  const maxProduct = Math.max(1, ...rev.products.map((p) => p.revenue + p.feeRevenue));
  const bySegment = gameData.segments
    .map((s) => ({ id: s.id, label: s.name, value: latest(hist[s.id]?.playerRevenue) ?? 0 }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
  const maxSeg = bySegment[0]?.value ?? 1;
  return (
    <div className="mk-cols">
      <div className="mk-col">
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Product revenue', fmtMoneyExact(rev.total - rev.feeRevenue)],
                ['Platform fees', fmtMoneyExact(rev.feeRevenue)],
                ['- COGS', fmtMoneyExact(rev.cogs)],
                ['- Marketing', fmtMoneyExact(rev.marketing)],
              ]}
              total={['Gross profit', fmtMoneyExact(rev.grossProfit)]}
            />
          }
        >
          <span className="kpi-value num">{fmtMoney(rev.total)}</span>
        </Tooltip>
        <span className="hint">
          {' '}
          last week; gross profit {fmtMoney(rev.grossProfit)}; net after burn {fmtMoney(rev.net)}
        </span>
        <h4 className="panel-sub">By segment</h4>
        {bySegment.length === 0 && <p className="muted">No segment has paid you yet.</p>}
        <BarChart
          data={bySegment.map((d) => ({ ...d, tip: <Breakdown rows={[['Revenue per week', fmtMoneyExact(d.value)]]} /> }))}
          label="Revenue by segment"
          max={maxSeg}
          format={fmtMoney}
        />
      </div>
      <div className="mk-col">
        <h4 className="panel-sub">By product</h4>
        {rev.products.length === 0 && <p className="muted">No product has earned revenue yet.</p>}
        {rev.products.map((p) => (
          <MeterRow
            key={p.productId}
            label={p.name}
            frac={(p.revenue + p.feeRevenue) / maxProduct}
            value={fmtMoney(p.revenue + p.feeRevenue)}
            tip={
              <Breakdown
                rows={[
                  ['Revenue', fmtMoneyExact(p.revenue)],
                  ['Platform fees', fmtMoneyExact(p.feeRevenue)],
                  ['- COGS', fmtMoneyExact(p.cogs)],
                  ['- Marketing', fmtMoneyExact(p.marketing)],
                ]}
                total={['Profit', fmtMoneyExact(p.profit)]}
              />
            }
          />
        ))}
      </div>
      <div className="mk-col">
        <h4 className="panel-sub">By business model</h4>
        {(Object.keys(rev.byModel) as (keyof typeof rev.byModel)[])
          .filter((m) => rev.byModel[m] > 0)
          .map((m) => (
            <MeterRow
              key={m}
              label={MODEL_LABEL[m]}
              frac={rev.byModel[m] / maxModel}
              value={fmtMoney(rev.byModel[m])}
              tip={<Breakdown rows={[['Revenue', fmtMoneyExact(rev.byModel[m])]]} total={['Share of total', rev.total > 0 ? fmtPct(rev.byModel[m] / rev.total) : '-']} />}
            />
          ))}
      </div>
    </div>
  );
}

interface Props {
  game: GameState;
  capInfo: CapacityInfo;
  rev: RevenueBreakdown;
  hist: Readonly<Record<string, MarketHistorySeries>>;
  tab: MarketTab | null;
  onTab: (t: MarketTab | null) => void;
}

export const BottomTabs = memo(function BottomTabs({ game, capInfo, rev, hist, tab, onTab }: Props) {
  const capStatus = capacityStatus(capInfo, computeThrottle(game));
  const revStatus = revenueStatus(game, rev);
  return (
    <Tabs
      className="mk-tabs"
      label="Market details"
      value={tab}
      onChange={(id) => onTab(id === tab ? null : (id as MarketTab))}
      items={[
        {
          id: 'capacity',
          label: 'Capacity',
          badge: capStatus.level ? <StatusBadge status={capStatus} what="Capacity" /> : undefined,
          content: (
            <div className="mk-tab-body" aria-label="Capacity">
              <CapacityBody info={capInfo} game={game} />
            </div>
          ),
        },
        {
          id: 'revenue',
          label: 'Revenue mix',
          badge: revStatus.level ? <StatusBadge status={revStatus} what="Revenue mix" /> : undefined,
          content: (
            <div className="mk-tab-body" aria-label="Revenue mix">
              <RevenueBody rev={rev} hist={hist} />
            </div>
          ),
        },
      ]}
    />
  );
});
