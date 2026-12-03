import { useMemo } from 'react';
import { BALANCE } from '../../data/balance';
import { gameData } from '../../data';
import { FEATURE_DIMS, capacityUtilization, revenueBreakdown, segmentOverview, segmentParams, segmentViews } from '../../sim';
import type { Channel, FeatureDim, GameState, SegmentView } from '../../sim';
import { Meter, MeterRow } from '../components/Meter';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct } from '../format';
import { useGameStore } from '../store';
import { MODEL_LABEL, cap } from './products/labels';

const K = BALANCE.market;

const HIRE_HINT: Record<Channel, string> = {
  ops: 'Hire ops staff (Company / People) to ship more hardware per week.',
  sales: 'Hire salespeople (Company / People) to close more B2B and licensing deals.',
  support: 'Hire support staff (Company / People) to serve more subscribers.',
};

function Drift({ seg, era, eraProgress }: { seg: SegmentView; era: number; eraProgress: number }) {
  const def = gameData.segments.find((s) => s.id === seg.id);
  if (!def) return null;
  const future = segmentParams(def, era, 1, K);
  const start = segmentParams(def, era, 0, K);
  const rows: [string, string][] = [];
  const arrows: { dim: FeatureDim; up: boolean }[] = [];
  FEATURE_DIMS.forEach((d, i) => {
    const now = seg.fw[i] ?? 0;
    const delta = (future.featureWeights[d] ?? 0) - now;
    if (Math.abs(delta) >= 0.01) {
      arrows.push({ dim: d, up: delta > 0 });
      rows.push([cap(d), `${now.toFixed(2)} -> ${(future.featureWeights[d] ?? 0).toFixed(2)} (era start ${(start.featureWeights[d] ?? 0).toFixed(2)})`]);
    }
  });
  const pDelta = future.priceSensitivity - seg.betaP;
  if (arrows.length === 0 && Math.abs(pDelta) < 0.01) return <span className="muted">stable</span>;
  return (
    <Tooltip
      content={
        <Breakdown
          rows={[...rows, ['Price sensitivity', `${seg.betaP.toFixed(2)} -> ${future.priceSensitivity.toFixed(2)}`], ['Era progress', fmtPct(eraProgress)]]}
          total={['Drift', `toward era ${String(Math.min(6, era + 1))} tastes (blend up to ${fmtPct(K.driftBlend)})`]}
        />
      }
    >
      <span>
        drift:{' '}
        {arrows.map((a) => (
          <span key={a.dim} className={a.up ? 'drift-up' : 'drift-down'}>
            {a.up ? '▲' : '▼'}
            {a.dim}{' '}
          </span>
        ))}
      </span>
    </Tooltip>
  );
}

/** Product name with the company shown once (rivals' names often already start with it). */
function ProductLabel({ name, owner }: { name: string; owner: string | null }) {
  const showOwner = owner !== null && !name.toLowerCase().startsWith((owner.split(' ')[0] ?? owner).toLowerCase());
  return (
    <span className="clip">
      {name}
      {showOwner && <span className="muted"> ({owner})</span>}
    </span>
  );
}

function SegmentCard({ game, seg, view }: { game: GameState; seg: ReturnType<typeof segmentOverview>[number]; view: SegmentView | undefined }) {
  const pools = seg.categories.filter((c) => c.products.length > 0);
  const rivalNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of game.rivals) for (const rp of r.products) m.set(rp.id, rp.name);
    return m;
  }, [game.rivals]);
  return (
    <section className={`panel seg-card ${seg.targetable ? '' : 'is-locked'}`} aria-label={`Segment: ${seg.name}`}>
      <h3>
        <span>{seg.name}</span>
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Annual spend', fmtMoneyExact(seg.size)],
                ['Weekly spend', fmtMoneyExact(seg.weeklySpend)],
                ['Annual growth this era', fmtPct(seg.growth, 1)],
              ]}
              total={['Size', fmtMoney(seg.size)]}
            />
          }
        >
          <span className="num">{fmtMoney(seg.size)}/yr</span>
        </Tooltip>
      </h3>
      <p className="hint">
        <Tooltip content={<Breakdown rows={[['Annual growth within the era', fmtPct(seg.growth, 1)]]} />}>
          <span className={seg.growth < 0 ? 'drift-down' : 'drift-up'}>growth {fmtPct(seg.growth, 1)}</span>
        </Tooltip>
        {' | '}
        <Tooltip content={<Breakdown rows={[['Price sensitivity (higher = shops on price)', seg.priceSensitivity.toFixed(2)]]} />}>
          <span>price sens. {seg.priceSensitivity.toFixed(2)}</span>
        </Tooltip>
        {' | '}
        {seg.brandTrack} brand
        {!seg.targetable && ' | locked: research to unlock'}
      </p>
      {view && (
        <>
          <div className="fw-list" aria-label="Feature weights">
            {FEATURE_DIMS.map((d, i) => ((view.fw[i] ?? 0) > 0 ? (
              <Tooltip key={d} content={<Breakdown rows={[['Weight of ' + d + ' in this segment (drifted this era)', (view.fw[i] ?? 0).toFixed(2)]]} />}>
                <span>
                  {d} {(view.fw[i] ?? 0).toFixed(2)}
                </span>
              </Tooltip>
            ) : null))}
          </div>
          <p className="hint">
            <Drift seg={view} era={game.world.era} eraProgress={game.world.eraProgress} />
          </p>
        </>
      )}
      {pools.length === 0 && <p className="muted">No live products in this segment yet.</p>}
      {pools.map((c) => (
        <div key={c.categoryId}>
          <p className="panel-sub">
            {c.name} <span className="muted">({fmtMoney(c.weeklySpend)}/wk, {fmtPct(c.mix)} of segment)</span>
          </p>
          {c.products.map((p) => (
            <MeterRow
              key={p.productId}
              label={<ProductLabel name={rivalNames.get(p.productId) ?? p.name} owner={p.isPlayer ? null : p.ownerName} />}
              frac={p.share}
              value={fmtPct(p.share, 1)}
              tone={p.isPlayer ? 'me' : 'rival'}
              tip={
                <Breakdown
                  rows={[
                    ['Owner', p.ownerName],
                    ['Share of this pool (realized)', fmtPct(p.share, 2)],
                    ['Pool $/wk', fmtMoneyExact(c.weeklySpend)],
                  ]}
                  total={['Approx. revenue/wk', fmtMoneyExact(c.weeklySpend * p.share)]}
                />
              }
            />
          ))}
        </div>
      ))}
      {seg.ownerShares.length > 0 && (
        <p className="hint">
          Revenue share:{' '}
          {seg.ownerShares.slice(0, 4).map((o) => `${o.ownerName} ${fmtPct(o.share)}`).join(', ')}
        </p>
      )}
    </section>
  );
}

/** Market screen: segments with share bars, capacity per channel, revenue breakdown. */
export function Market() {
  const game = useGameStore((s) => s.game) as GameState;
  const segments = useMemo(() => segmentOverview(game), [game]);
  // Cheap per-segment selector (no product pass); recomputed only when the market, era progress or tick changes.
  const views = useMemo(() => {
    const m = new Map<string, SegmentView>();
    for (const v of segmentViews(game)) m.set(v.id, v);
    return m;
  }, [game.tick, game.market, game.world.era]); // eslint-disable-line react-hooks/exhaustive-deps
  const capInfo = useMemo(() => capacityUtilization(game), [game]);
  const rev = useMemo(() => revenueBreakdown(game), [game]);
  const rivalCount = game.rivals.filter((r) => r.status === 'active').length;
  const maxModel = Math.max(1, ...Object.values(rev.byModel));
  const maxProduct = Math.max(1, ...rev.products.map((p) => p.revenue + p.feeRevenue));
  return (
    <div className="market-screen">
      <div className="screen-head">
        <h2>Market</h2>
        <span className="muted">
          {rivalCount === 0 ? 'No rivals have entered yet.' : `${String(rivalCount)} active rivals`} | era {game.world.era}, {fmtPct(game.world.eraProgress)} through
        </span>
      </div>

      <div className="pr-body">
        <section className="panel" aria-label="Capacity">
          <h3 className="panel-title">Capacity utilization</h3>
          {(['ops', 'sales', 'support'] as const).map((ch) => {
            const c = capInfo.channels[ch];
            const hot = c.utilization > 1;
            const warm = c.utilization > 0.85;
            return (
              <div key={ch}>
                <MeterRow
                  label={cap(ch)}
                  frac={c.utilization}
                  value={fmtPct(c.utilization)}
                  tone={hot ? 'bad' : warm ? 'warn' : undefined}
                  tip={
                    <Breakdown
                      rows={[
                        ['Capacity $/wk', fmtMoneyExact(c.cap)],
                        ['Load $/wk (soft-limited)', fmtMoneyExact(c.load)],
                        ['Fill (share of demand served)', fmtPct(c.fill)],
                        ...c.products.map((p): [string, string] => [p.name, `${fmtMoneyExact(p.load)} load`]),
                      ]}
                      total={['Utilization', fmtPct(c.utilization)]}
                    />
                  }
                />
                {(warm || hot) && <p className={`hint ${hot ? 'is-bad' : 'is-warn'}`}>{hot ? 'Over capacity: demand is being turned away. ' : 'Nearly full. '}{HIRE_HINT[ch]}</p>}
              </div>
            );
          })}
          <div className="meter-row">
            <span>Compute</span>
            <Meter frac={capInfo.computeShortfall} tone={capInfo.computeShortfall > 0 ? 'bad' : undefined} label="Compute shortfall" />
            <Tooltip
              content={
                <Breakdown
                  rows={[
                    ['Compute shortfall (caps hosted services)', fmtPct(capInfo.computeShortfall)],
                    ['Stockout EMA (unfilled demand)', fmtPct(capInfo.stockoutEma)],
                    ['Reputation drain above', fmtPct(capInfo.stockoutTolerance)],
                  ]}
                />
              }
            >
              <span className="num">{fmtPct(capInfo.computeShortfall)} short</span>
            </Tooltip>
          </div>
          {capInfo.computeShortfall > 0 && <p className="hint is-bad">Hosted services are throttled. Buy or rent compute.</p>}
          {capInfo.stockoutEma > capInfo.stockoutTolerance && <p className="hint is-bad">Chronic stockouts are draining consumer reputation.</p>}
        </section>

        <section className="panel" aria-label="Revenue breakdown">
          <h3 className="panel-title">Revenue last week</h3>
          <div className="kpi">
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
            <span className="hint">gross profit {fmtMoney(rev.grossProfit)}; net after burn {fmtMoney(rev.net)}</span>
          </div>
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
        </section>
      </div>

      <div className="seg-cards">
        {segments.map((s) => (
          <SegmentCard key={s.id} game={game} seg={s} view={views.get(s.id)} />
        ))}
      </div>
    </div>
  );
}
