import { CategoryIcon } from '../../feel/categoryIcons';
import { retireLegacyEffect } from '../../legacyLever';
import { prefersReducedMotion } from '../../feel/useReducedMotion';
import { useMemo, useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { DEV_MODES, activeEffects, biggestChange, channelGatesDemand, designOptionsFor, fulfillmentRate, hostComparison, marketingPreviewLive, formatDate, priceOutlook, productDetail, productService, serviceInfo, updateRequired } from '../../../sim';
import type { DevMode, FulfillmentRate, GameState, MarketingPreview, ProductDetail as Detail } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { Meter } from '../../components/Meter';
import { TrendChart } from '../../components/TrendChart';
import { More } from '../../view';
import { useView } from '../../viewState';
import type { SparkMarker } from '../../components/Sparkline';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtWeeks } from '../../format';
import { useGameStore } from '../../store';
import { useAdvisorStage } from '../../advisor/stage';
import type { ProductHistory } from '../../store';
import { useProductsUi } from './uiStore';
import { AttractivenessTable, ModeTradeoff, StageBadge } from './common';
import { ProductAge } from './ProductAge';
import { ProductTeam } from './TeamPanel';
import { followNotices } from '../../followNotice';
import { FollowCountdown } from './FollowCountdown';
import { marketingContext, priceCliffText } from './estimateText';
import { MODEL_LABEL, MODE_INFO, cap, dedupeHosts, obsoleteCategoryText, priceUnit, unitEconomics } from './labels';
import { HostComparisonTable, PlatformCard } from './PlatformCard';
import { serviceRows } from './serviceRows';
import { hostOptionText } from './platformText';

const P = BALANCE.products;

function Kpi({ label, value, tip, tone }: { label: string; value: string; tip: React.ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <Tooltip content={tip}>
        <span className={`kpi-value num ${tone === 'good' ? 'log-good' : tone === 'bad' ? 'log-bad' : ''}`}>{value}</span>
      </Tooltip>
    </div>
  );
}

function BuildPanel({ d }: { d: Detail }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const mode = d.design.devMode;
  // No ETA yet with engineers on it means the first week has not run (or they are ramping up); only 'no engineers' is a real stall.
  const etaIdle = d.team.engineers > 0 ? 'calculated after the first week' : 'stalled';
  const label = d.building === 'development' ? 'Development' : d.building === 'port' ? 'Port to new host' : 'Update';
  return (
    <section aria-label="Build progress">
      <h4 className="panel-title">{label}</h4>
      <div className="build-head">
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Work needed', `${fmtNum(d.devRequired)} DP`],
                ['Done', `${fmtNum(d.devProgress)} DP`],
                ['Work per week (after Brooks, debt, mode)', `${fmtNum(d.workPerWeek, 2)} DP`],
                ['Team', `${String(d.team.engineers)} eng, ${String(d.team.designers)} des, ${String(d.team.managers)} mgr`],
              ]}
              total={['ETA', d.etaWeeks === null ? etaIdle : fmtWeeks(d.etaWeeks)]}
            />
          }
        >
          <span className="num">
            {fmtPct(d.buildProgress ?? 0)} - ETA {d.etaWeeks === null ? etaIdle : fmtWeeks(d.etaWeeks)}
          </span>
        </Tooltip>
        {d.etaWeeks === null && d.team.engineers === 0 && (
          <button
            type="button"
            className="primary"
            onClick={() => {
              const el = document.getElementById(`product-team-${d.id}`);
              el?.scrollIntoView?.({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
              el?.querySelector('button')?.focus();
            }}
          >
            Assign engineers
          </button>
        )}
      </div>
      <Meter frac={d.buildProgress ?? 0} label="Build progress" />
      {d.estLaunchQuality !== null && (
        <p className="hint">
          Design coverage {fmtPct(d.coverage)}; quality if launched now{' '}
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Quality target', String(d.qualityTarget)],
                  ['Design coverage', fmtPct(d.coverage)],
                  ['Dev mode', `${String(P.modeQuality[mode])}`],
                ]}
                total={['Estimated launch quality', d.estLaunchQuality.toFixed(0)]}
              />
            }
          >
            <span className="num">{d.estLaunchQuality.toFixed(0)}</span>
          </Tooltip>
          . Designers raise coverage; engineers do the work.
        </p>
      )}
      <div className="seg-btns" role="group" aria-label="Development mode">
        {DEV_MODES.map((m: DevMode) => (
          <Tooltip key={m} content={<ModeTradeoff mode={m} />}>
            <button type="button" aria-pressed={mode === m} onClick={() => dispatch({ type: 'setDevMode', productId: d.id, mode: m })}>
              {MODE_INFO[m].label}
            </button>
          </Tooltip>
        ))}
      </div>
      <p className="hint">{MODE_INFO[mode].text}</p>
    </section>
  );
}

function NumberControl({
  label,
  value,
  onApply,
  hint,
  step,
  confirmFor,
}: {
  label: string;
  /** M39 #8: when it returns text for a typed value, Apply first asks to confirm and shows that text. */
  confirmFor?: (n: number) => React.ReactNode | null;
  value: number;
  onApply: (n: number) => void;
  hint: React.ReactNode | ((typed: number | null) => React.ReactNode);
  step: number;
}) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(String(value));
  }
  const n = Number(text);
  const valid = text.trim() !== '' && Number.isFinite(n) && n >= 0;
  const [confirming, setConfirming] = useState(false);
  const warn = valid && n !== value && confirmFor ? confirmFor(n) : null;
  const confirmOpen = confirming && warn !== null;
  return (
    <div className="field">
      <label>
        {label}{' '}
        <input type="number" min={0} step={step} value={text} onChange={(e) => setText(e.target.value)} style={{ width: 110 }} />
      </label>
      <div className="action-row">
        <button
          type="button"
          disabled={!valid || n === value}
          onClick={() => {
            if (warn !== null) setConfirming(true);
            else onApply(n);
          }}
        >
          Apply
        </button>
      </div>
      {confirmOpen && (
        <div className="confirm-box" role="alertdialog" aria-label={`Confirm ${label}`} data-testid="price-confirm">
          <div>{warn}</div>
          <div className="action-row">
            <button
              type="button"
              className="danger"
              onClick={() => {
                setConfirming(false);
                onApply(n);
              }}
            >
              Confirm: apply {fmtMoneyExact(n)}
            </button>
            <button type="button" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <div className="hint">{typeof hint === 'function' ? hint(valid ? n : null) : hint}</div>
    </div>
  );
}

/** F14: where awareness settles at this budget, how long that takes and the revenue then. */
export function MarketingHint({ game, productId, budget }: { game: GameState; productId: string; budget: number }) {
  const m = useMemo(() => marketingPreviewLive(game, productId, budget), [game, productId, budget]);
  if (!m) return null;
  return <MarketingText m={m} />;
}

export function MarketingText({ m, draft = false }: { m: MarketingPreview; draft?: boolean }) {
  return (
    <Tooltip
      content={
        <Breakdown
          rows={[
            ['Awareness now', fmtPct(m.awarenessNow)],
            ['Marketing push (budget vs market size)', m.spendTerm.toFixed(2)],
            ['Brand', m.brandTerm.toFixed(2)],
            ['Word of mouth (today)', m.womTerm.toFixed(2)],
            ['Weeks to cover 90% of the way', String(m.weeksToSettle)],
            ['Target pool $/wk', fmtMoneyExact(m.poolWeekly)],
            ['Est. revenue now', fmtMoneyExact(m.revenueNow)],
          ]}
          total={['Est. revenue at steady state', fmtMoneyExact(m.revenueSteady)]}
        />
      }
    >
      <span className="num">
        At {fmtMoney(m.budget)}/wk awareness settles near {fmtPct(m.awarenessSteady)}
        {m.weeksToSettle > 0 ? ` (about ${fmtWeeks(m.weeksToSettle)})` : ''}; est. revenue then {fmtMoney(m.revenueSteady)}/wk.{marketingContext(m, draft, fmtMoney)}
      </span>
    </Tooltip>
  );
}

/** M17: units (or users), revenue and profit per week at the typed price against the current one, before applying it. */
export function PricePreview({ game, productId, price }: { game: GameState; productId: string; price: number }) {
  const o = useMemo(() => priceOutlook(game, productId, price), [game, productId, price]);
  if (!o) return null;
  const stock = game.products.find((p) => p.id === productId)?.businessModel;
  const users = stock === 'subscription' || stock === 'freemium' || stock === 'ads';
  const vol = (x: typeof o.current): string => (users ? `${fmtNum(x.users)} users` : `${fmtNum(x.units, 1)} units/wk`);
  return (
    <Tooltip
      content={
        <Breakdown
          rows={[
            ['Weeks averaged (the price is then locked)', String(o.weeks)],
            [users ? 'Users after those weeks' : 'Units per week', `${vol(o.current)} -> ${vol(o.typed)}`],
            ['Target segment share', `${fmtPct(o.current.targetShare, 1)} -> ${fmtPct(o.typed.targetShare, 1)}`],
            ['Revenue / wk', `${fmtMoneyExact(o.current.revenue)} -> ${fmtMoneyExact(o.typed.revenue)}`],
            ['Profit / wk (after unit cost, fulfillment, fees, marketing)', `${fmtMoneyExact(o.current.profit)} -> ${fmtMoneyExact(o.typed.profit)}`],
            ...(users ? [['Once users settle (market as now)', `${vol({ ...o.typed, users: o.typed.settledUsers })}, ${fmtMoneyExact(o.typed.settledRevenue)}/wk`] as [string, string]] : []),
          ]}
          total={['Same estimate as the marketing preview', 'every segment, units x price, capacity cap']}
        />
      }
    >
      <span className="num" data-testid="price-preview">
        At {fmtMoneyExact(o.typed.price)}: {vol(o.typed)}, revenue {fmtMoney(o.typed.revenue)}/wk, profit {fmtMoney(o.typed.profit)}/wk (now{' '}
        {fmtMoneyExact(o.current.price)}: {vol(o.current)}, {fmtMoney(o.current.revenue)}/wk, profit {fmtMoney(o.current.profit)}/wk), next {String(o.weeks)} wk.
        {users && o.typed.weeksToSettle > o.weeks && ` Then users come back: about ${fmtMoney(o.typed.settledRevenue)}/wk in ${fmtWeeks(o.typed.weeksToSettle)} (rough).`}
      </span>
    </Tooltip>
  );
}

function PriceAndMarketing({ d, game }: { d: Detail; game: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const refPrice = useMemo(() => designOptionsFor(game, d.categoryId)?.refPrice ?? 0, [game, d.categoryId]);
  const raw = game.products.find((p) => p.id === d.id);
  const last = raw?.lastPriceChangeTick ?? null;
  const cooldownLeft = last === null ? 0 : Math.max(0, last + P.priceCooldown - game.tick);
  const ratio = refPrice > 0 ? d.price / refPrice : 0;
  const fr = fulfillmentRate(game, d.id);
  const eco = unitEconomics(d.price, d.unitCost, fr.rate);
  const sub = d.businessModel === 'subscription';
  // M31: the advisor staged a marketing cut for this product; show the figure, the player types and applies it.
  const stagedBudget = useAdvisorStage((st) => {
    for (const f of st.staged?.fix ?? []) if (f.type === 'setMarketing' && f.productId === d.id) return f.budget;
    return null;
  });
  return (
    <section aria-label="Price and marketing" data-tour="marketing">
      <h4 className="panel-title">Price and marketing</h4>
      {stagedBudget !== null && (
        <p className="hint adv-staged-note" data-testid="staged-marketing">
          Advisor: cut marketing to {fmtMoney(stagedBudget)}/wk. Type it below and apply.
        </p>
      )}
      <NumberControl
        label={`Price ${priceUnit(d.businessModel)} ($)`}
        value={d.price}
        step={d.price >= 100 ? 5 : 1}
        confirmFor={(n) => {
          const o = priceOutlook(game, d.id, n);
          return o ? priceCliffText(o, sub || d.businessModel === 'freemium' || d.businessModel === 'ads') : null;
        }}
        onApply={(n) => dispatch({ type: 'setPrice', productId: d.id, price: n })}
        hint={(typed) => (
          <>
            {typed !== null && typed > 0 && typed !== d.price && (
              <>
                <PricePreview game={game} productId={d.id} price={typed} />{' '}
              </>
            )}
            <Tooltip
              content={
                <Breakdown
                  rows={[
                    ['Your price', fmtMoneyExact(d.price)],
                    ['Reference price this era', fmtMoneyExact(refPrice)],
                    ['Unit cost (see Unit cost tooltip)', fmtMoneyExact(d.unitCost)],
                    [fulfillLabel(fr, d.capacity.channel), fmtMoneyExact(eco.fulfill)],
                    ['Unit margin per sale', `${fmtMoneyExact(eco.margin)} (${fmtPct(eco.pct)})`],
                  ]}
                  total={['Price vs reference', ratio > 0 ? `${ratio.toFixed(2)}x` : '-']}
                />
              }
            >
              <span>{ratio > 0 ? `${ratio.toFixed(2)}x reference` : 'no reference'}</span>
            </Tooltip>
            {d.businessModel === 'oneTime' || d.businessModel === 'licensing' ? `; unit margin ${fmtMoney(eco.margin)} (${fmtPct(eco.pct)}) after unit cost and fulfillment` : ''}. Higher price: more
            margin, lower share (segment price sensitivity applies).{' '}
            {cooldownLeft > 0 ? `Price locked for ${String(cooldownLeft)} more wk.` : `Can change once per ${String(P.priceCooldown)} wk.`}
            {sub ? ' Raising a subscription price loses some users at once.' : ''}
          </>
        )}
      />
      <NumberControl
        label="Marketing ($/week)"
        value={d.design.marketingBudget}
        step={500}
        onApply={(n) => dispatch({ type: 'setMarketing', productId: d.id, budget: n })}
        hint={(typed) => (
          <>
            Costs {fmtMoneyExact((typed ?? d.design.marketingBudget) * BALANCE.time.weeksPerYear)}/yr. Awareness {fmtPct(d.awareness)} now.{' '}
            <MarketingHint game={game} productId={d.id} budget={typed ?? d.design.marketingBudget} />
          </>
        )}
      />
    </section>
  );
}

function EditDesign({ d, game }: { d: Detail; game: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const raw = game.products.find((p) => p.id === d.id);
  const [name, setName] = useState(d.name);
  const [q, setQ] = useState(d.qualityTarget);
  return (
    <section aria-label="Edit design">
      <h4 className="panel-title">Edit design</h4>
      <div className="action-row">
        <label>
          Name <input type="text" value={name} maxLength={P.maxNameLength} onChange={(e) => setName(e.target.value)} aria-label="Edit product name" />
        </label>
        <button type="button" disabled={name.trim() === '' || name === d.name} onClick={() => dispatch({ type: 'editDesign', productId: d.id, design: { name: name.trim() } })}>
          Rename
        </button>
      </div>
      <label className="field">
        Quality target: <span className="num" data-plain="">{q}</span>
        <input type="range" min={P.qualityTargetMin} max={P.qualityTargetMax} step={1} value={q} onChange={(e) => setQ(Number(e.target.value))} aria-label="Edit quality target" />
      </label>
      <ConfirmButton
        label="Change quality target"
        disabled={q === (raw?.qualityTarget ?? d.qualityTarget)}
        cost={<>Changing the quality target changes the build, so progress so far ({fmtPct(d.buildProgress ?? 0)}) is lost.</>}
        onConfirm={() => dispatch({ type: 'editDesign', productId: d.id, design: { qualityTarget: q } })}
      />
    </section>
  );
}

function Actions({ d, game }: { d: Detail; game: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const openDesigner = useProductsUi((s) => s.openDesigner);
  const [portTo, setPortTo] = useState('');
  const live = d.stage !== 'development' && d.stage !== 'retired';
  const comparison = useMemo(() => hostComparison(game, d.id), [game, d.id]);
  const hosts = dedupeHosts(comparison, d.design.platformId).filter((p) => p.id !== d.design.platformId);
  const work = updateRequired(d.devRequired, game.research.modifiers, P);
  const busy = d.building !== null && live;
  const legacyNote = live ? retireLegacyEffect(game, d.id) : null;
  // M8: an update or port only advances from this product's engineers.
  const noTeam = d.team.engineers === 0 ? (
    <strong className="is-warn" data-testid="no-team-warning">
      {' '}No team: nobody works on {d.name}, so this will not progress. Assign engineers in the Team panel first.
    </strong>
  ) : null;
  const upd = (
    <>
      Update costs {fmtNum(work)} dev points of your team&apos;s time ({fmtPct(P.updateFrac)} of the original build). It restores freshness and adds up to{' '}
      {String(P.updateQuality)} quality. No cash cost; the team is busy meanwhile.
      {noTeam}
    </>
  );
  return (
    <section aria-label="Product actions">
      <h4 className="panel-title">Actions</h4>
      <div className="action-row">
        {live && (
          <>
            <ConfirmButton
              label="Release update"
              cost={upd}
              disabled={busy}
              reason={busy ? 'Already building' : undefined}
              onConfirm={() => dispatch({ type: 'releaseUpdate', productId: d.id })}
            />
            <button type="button" disabled={busy} onClick={() => openDesigner(d.id)}>
              New version...
            </button>
          </>
        )}
        <ConfirmButton
          label={d.stage === 'development' ? 'Cancel development' : 'Retire'}
          danger
          cost={
            d.stage === 'development' ? (
              <>Development progress ({fmtPct(d.buildProgress ?? 0)}) is lost. The team goes to the bench.</>
            ) : (
              <>
                Retiring loses all {fmtNum(d.users)} users and {fmtNum(d.installedBase)} installed base, and ends {fmtMoney(d.revenue)}/wk revenue
                {d.hostedCount > 0 ? `; ${String(d.hostedCount)} hosted products lose their platform` : ''}. Cannot be undone.
                {legacyNote && <span className="legacy-note" data-testid="retire-legacy"> {legacyNote.text}</span>}
              </>
            )
          }
          onConfirm={() => dispatch({ type: 'retireProduct', productId: d.id })}
        />
      </div>
      {live && hosts.length > 0 && (
        <div className="field">
          <label>
            Port to host{' '}
            <select value={portTo} onChange={(e) => setPortTo(e.target.value)}>
              <option value="">Choose a platform...</option>
              {hosts.map((h) => (
                <option key={h.id} value={h.id}>
                  {hostOptionText(h)}
                </option>
              ))}
            </select>
          </label>
          <HostComparisonTable rows={dedupeHosts(comparison, d.design.platformId)} selected={portTo} />
          {portTo !== '' && (
            <ConfirmButton
              label="Port product"
              disabled={busy}
              cost={<>A port costs update-sized work ({fmtNum(work)} dev points), then switches host and its platform fee.{noTeam}</>}
              onConfirm={() => dispatch({ type: 'portProduct', productId: d.id, platformId: portTo })}
            />
          )}
        </div>
      )}
    </section>
  );
}

/** Marker point indexes for TrendChart (launch, versions, price moves). */
function chartMarks(hist: ProductHistory, length: number): number[] {
  return markersOf(hist, length).map((m) => m.index);
}

function markersOf(hist: ProductHistory, length: number): SparkMarker[] {
  return hist.marks
    .map((m) => ({ index: length - 1 - (hist.lastTick - m.tick), label: m.text, kind: m.kind }))
    .filter((m) => m.index >= 0 && m.index < length);
}

/** The biggest revenue move this week with its likely causes, then the recent changes around the product. */
function WhatChanged({ hist }: { hist: ProductHistory }) {
  const big = biggestChange(hist.revenue, hist.marks, hist.lastTick);
  const recent = hist.marks.slice(-5).reverse();
  if (!big && recent.length === 0) return null;
  return (
    <div className="what-changed" aria-label="What changed">
      {big && (
        <p>
          <strong>Biggest change this week:</strong> revenue {big.change < 0 ? 'fell' : 'rose'}{' '}
          <Tooltip content={<Breakdown rows={[['Last week', fmtMoneyExact(hist.revenue[hist.revenue.length - 2] ?? 0)], ['This week', fmtMoneyExact(hist.revenue[hist.revenue.length - 1] ?? 0)]]} total={['Change', fmtPct(big.change)]} />}>
            <span className="num">{fmtPct(Math.abs(big.change))}</span>
          </Tooltip>
          .{' '}
          {big.causes.length > 0 ? big.causes.map((c) => c.text).join(' ') : 'No rival launch, price cut, price change or event was recorded this week (a drift in awareness or shares).'}
        </p>
      )}
      {recent.length > 0 && (
        <ul className="hint what-changed-list" aria-label="Recent changes (marked on the charts)">
          {recent.map((m, i) => (
            <li key={`${String(m.tick)}-${String(i)}`}><span className="muted">{formatDate(m.tick)}</span> {m.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "Fulfillment per sale (4% of price, ops)", or the service cost of a served support product (M39 C). */
function fulfillLabel(fr: FulfillmentRate, channel: string): string {
  return fr.service ? `Service per sale (${fmtPct(fr.rate)} of price: base plus outsourced)` : `Fulfillment per sale (${fmtPct(fr.rate)} of price, ${channel})`;
}

/** The product's channel: utilization, or for served support (M39 C) the team's coverage, since nothing is turned away. */
function ChannelSection({ d, game }: { d: Detail; game: GameState }) {
  const title = <h4 className="panel-title">Fulfillment: {cap(d.capacity.channel)} channel</h4>;
  if (!channelGatesDemand(d.capacity.channel)) {
    const svc = serviceInfo(game);
    return (
      <section aria-label="Channel capacity">
        {title}
        {svc === null ? (
          <p className="hint">No users to serve yet.</p>
        ) : (
          <>
            <div className="meter-row">
              <span>Team covers</span>
              <Meter frac={svc.covered} label="Support covered in-house" />
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ["Users' load at reference prices $/wk", fmtMoneyExact(svc.load)],
                      ['Your team covers $/wk', fmtMoneyExact(svc.inHouse)],
                      ['Outsourced share', fmtPct(svc.outsourced)],
                    ]}
                    total={['Service cost $/wk, all products', fmtMoneyExact(svc.cost)]}
                  />
                }
              >
                <span className="num">{fmtPct(svc.covered)} in-house</span>
              </Tooltip>
            </div>
            <p className="hint num">Outsourcing the rest costs {fmtMoney(svc.outsourcedCost)}/wk.</p>
          </>
        )}
      </section>
    );
  }
  return (
    <section aria-label="Channel capacity">
      {title}
      <div className="meter-row">
        <span>Utilization</span>
        <Meter frac={d.capacity.utilization} tone={d.capacity.utilization > 1 ? 'bad' : d.capacity.utilization > 0.85 ? 'warn' : undefined} label="Channel utilization" />
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Capacity $/wk', fmtMoneyExact(d.capacity.cap)],
                ['Load $/wk (all products on channel)', fmtMoneyExact(d.capacity.load)],
                ['This product load factor', `x${d.capacity.loadFactor.toFixed(2)}`],
                ['Fill', fmtPct(d.capacity.fill)],
              ]}
              total={['Utilization', fmtPct(d.capacity.utilization)]}
            />
          }
        >
          <span className="num">{fmtPct(d.capacity.utilization)}</span>
        </Tooltip>
      </div>
    </section>
  );
}

/** Detail panel for one product. Recomputed per tick for this product only. */
export function ProductDetailPanel({ productId }: { productId: string }) {
  const game = useGameStore((s) => s.game) as GameState;
  const hist = useGameStore((s) => s.productHistory[productId]);
  const d = useMemo(() => productDetail(game, productId), [game, productId]);
  const follow = useMemo(() => followNotices(game).get(productId), [game, productId]);
  const simple = useView() === 'simple';
  if (!d) return <section className="panel">Product not found.</section>;
  const live = d.stage !== 'development' && d.stage !== 'retired';
  const cogsPerUnit = d.units > 0 ? d.cogs / d.units : 0;
  const fr = fulfillmentRate(game, d.id);
  const eco = unitEconomics(d.price, d.unitCost, fr.rate);
  const svcSplit = productService(game, d.id);
  const costMods = activeEffects(game).filter((e) => e.key === 'unitCost');
  return (
    <section className="panel detail" aria-label={`Details: ${d.name}`}>
      <div className="screen-head">
        <h3>
          <span className="detail-icon"><CategoryIcon categoryId={d.categoryId} size={22} /></span>{d.name} <span className="muted">v{d.version}</span>
        </h3>
        <StageBadge game={game} productId={d.id} stage={d.stage} revenue={hist?.revenue} share={d.targetShare} income={d.revenue + d.feeRevenue} />
      </div>
      <p className="hint detail-only">
        {d.categoryName}, {MODEL_LABEL[d.businessModel]}
        {d.host ? `, hosted on ${d.host.name} (${d.host.ownerName}, ${fmtPct(d.host.feeRate)} fee)` : ''}
        {d.launchedTick !== null ? `, launched ${formatDate(d.launchedTick)}` : ''}
      </p>
      {follow && <FollowCountdown notice={follow} />}

      {simple ? (
        <>
          {live && hist && (
            <>
          {hist && (
            <div className="detail-grid">
              <div>
                <span className="kpi-label">Revenue, 52 wk</span>
                <TrendChart series={[{ id: 'revenue', label: 'Revenue', values: hist.revenue }]} label="Revenue history" format={fmtMoney} markers={chartMarks(hist, hist.revenue.length)} height={56} />
              </div>
              <div>
                <span className="kpi-label">Target share, 52 wk</span>
                <TrendChart series={[{ id: 'share', label: 'Share', values: hist.share }]} label="Share history" format={(v) => fmtPct(v, 1)} markers={chartMarks(hist, hist.share.length)} height={56} />
              </div>
            </div>
          )}
            </>
          )}
      {d.stage !== 'retired' && <PriceAndMarketing d={d} game={game} />}
      {d.stage !== 'retired' && <Actions d={d} game={game} />}
          <More id={`pd-${d.id}`}>
      {live && <ProductAge game={game} productId={d.id} />}
      {d.building && <BuildPanel d={d} />}
      {d.stage !== 'retired' && <ProductTeam game={game} productId={d.id} building={d.building !== null} />}
      {d.stage === 'development' && <EditDesign d={d} game={game} />}

            {live && (
              <>
          <div className="detail-grid">
            <Kpi
              label="Revenue / wk"
              value={fmtMoney(d.revenue + d.feeRevenue)}
              tip={
                <Breakdown
                  rows={[
                    ['Product revenue', fmtMoneyExact(d.revenue)],
                    ['Platform fees collected', fmtMoneyExact(d.feeRevenue)],
                    ['Units / active users', fmtNum(d.units)],
                    ['Demand (unconstrained)', fmtMoneyExact(d.demand)],
                    ['Fulfilled', fmtPct(d.fill)],
                  ]}
                  total={['Total', fmtMoneyExact(d.revenue + d.feeRevenue)]}
                />
              }
            />
            <Kpi
              label="Unit cost"
              value={fmtMoney(d.unitCost)}
              tip={
                <Breakdown
                  rows={[
                    ['Components x era cost decline x tech discounts', fmtMoneyExact(d.unitCost)],
                    ...costMods.map((e): [string, string] => [`Active event: ${e.title} (${e.valueText}, ${String(e.weeksLeft)} wk left)`, 'included above']),
                    [fulfillLabel(fr, `${d.capacity.channel} channel`), fmtMoneyExact(eco.fulfill)],
                  ]}
                  total={[fr.service ? 'Unit cost + service, per sale' : 'Unit cost + fulfillment, per sale', fmtMoneyExact(d.unitCost + eco.fulfill)]}
                />
              }
            />
            <Kpi
              label="COGS / wk"
              value={fmtMoney(d.cogs)}
              tip={
                <Breakdown
                  rows={[
                    ...(svcSplit
                      ? serviceRows(svcSplit)
                      : ([
                          ['Unit cost', fmtMoneyExact(d.unitCost)],
                          ['Units', fmtNum(d.units)],
                          ['Per unit sold (actual, incl. fulfillment)', fmtMoneyExact(cogsPerUnit)],
                        ] as [string, string][])),
                    ...costMods.map((e): [string, string] => [`Active event: ${e.title}`, e.valueText]),
                  ]}
                  total={[fr.service ? 'COGS last week = service (base plus outsourced) + platform fees' : 'COGS last week = units x unit cost + sales x fulfillment', fmtMoneyExact(d.cogs)]}
                />
              }
            />
            <Kpi
              label="Unit margin"
              value={fmtPct(d.revenue + d.feeRevenue > 0 ? (d.revenue + d.feeRevenue - d.cogs) / (d.revenue + d.feeRevenue) : 0)}
              tip={
                <Breakdown
                  rows={[
                    ['Price per unit', fmtMoneyExact(d.price)],
                    ['- Unit cost (incl. active event multipliers)', fmtMoneyExact(d.unitCost)],
                    [fr.service ? '- Service per sale' : '- Fulfillment per sale', fmtMoneyExact(eco.fulfill)],
                    ['Revenue + fees / wk', fmtMoneyExact(d.revenue + d.feeRevenue)],
                    ['- COGS / wk', fmtMoneyExact(d.cogs)],
                  ]}
                  total={['Unit margin = (revenue - COGS) / revenue, before marketing', fmtPct(d.revenue + d.feeRevenue > 0 ? (d.revenue + d.feeRevenue - d.cogs) / (d.revenue + d.feeRevenue) : 0, 1)]}
                />
              }
            />
            <Kpi
              label={d.compute > 0 ? "Net margin (after marketing and compute)" : "Net margin (after marketing)"}
              value={fmtPct(d.margin)}
              tone={d.profit < 0 ? 'bad' : 'good'}
              tip={
                <Breakdown
                  rows={[
                    ['Revenue + fees', fmtMoneyExact(d.revenue + d.feeRevenue)],
                    ...(svcSplit ? serviceRows(svcSplit, '- ') : ([['- COGS', fmtMoneyExact(d.cogs)]] as [string, string][])),
                    ['- Marketing', fmtMoneyExact(d.marketing)],
                    ...(d.compute > 0 ? ([['- Compute share', fmtMoneyExact(d.compute)]] as [string, string][]) : []),
                  ]}
                  total={['Net margin = profit / revenue; profit / wk', fmtMoneyExact(d.profit)]}
                />
              }
            />
            {d.shareElsewhere ? (
              <Kpi
                label={`Share (${d.shareElsewhere.segmentName})`}
                value={fmtPct(d.shareElsewhere.share, 1)}
                tip={
                  <Breakdown
                    rows={[
                      [`Target segment (${d.shareElsewhere.targetName})`, `no longer buys ${d.categoryName}: 0%`],
                      [`Share in ${d.shareElsewhere.segmentName}, its best segment`, fmtPct(d.shareElsewhere.share, 2)],
                    ]}
                    total={['See table below', 'per segment']}
                  />
                }
              />
            ) : (
              <Kpi
                label="Share (target)"
                value={fmtPct(d.targetShare, 1)}
                tip={<Breakdown rows={[['Share of the target segment pool', fmtPct(d.targetShare, 2)]]} total={['See table below', 'per segment']} />}
              />
            )}
            <Kpi
              label="Awareness"
              value={fmtPct(d.awareness)}
              tip={
                d.awarenessDrivers ? (
                  <Breakdown
                    rows={[
                      ['Marketing push (budget vs market size)', d.awarenessDrivers.sov.toFixed(2)],
                      ['Brand', d.awarenessDrivers.brand.toFixed(2)],
                      ['Word of mouth', d.awarenessDrivers.wom.toFixed(2)],
                      ['Launch buzz', d.awarenessDrivers.buzz.toFixed(2)],
                    ]}
                    total={['Driver sum x', d.awarenessDrivers.x.toFixed(2)]}
                  />
                ) : (
                  'Not live yet.'
                )
              }
            />
            <Kpi
              label="Quality"
              value={d.quality.toFixed(0)}
              tip={
                <Breakdown
                  rows={[
                    ['Quality target', String(d.qualityTarget)],
                    ['Freshness', fmtPct(d.freshness)],
                  ]}
                  total={['Current quality', d.quality.toFixed(1)]}
                />
              }
            />
            <Kpi
              label="Tech debt added"
              value={fmtNum(d.techDebtAdded)}
              tip={
                <Breakdown
                  rows={[
                    ['Lifetime debt from this product', fmtNum(d.techDebtAdded, 2)],
                    ['Company debt ratio', fmtPct(game.company.debtRatio)],
                  ]}
                  total={['Rush adds more, polish less', `x${String(P.modeDebt.rush)} / x${String(P.modeDebt.polish)}`]}
                />
              }
            />
            <Kpi
              label="Users"
              value={fmtNum(d.users)}
              tip={<Breakdown rows={[['Active users', fmtNum(d.users)], ['Installed base', fmtNum(d.installedBase)]]} />}
            />
          </div>
          {hist && <WhatChanged hist={hist} />}
          <ChannelSection d={d} game={game} />
              </>
            )}
      {live && <PlatformCard game={game} productId={d.id} />}

      <section aria-label="Attractiveness">
        <h4 className="panel-title">Attractiveness by segment</h4>
        <div className="table-scroll"><AttractivenessTable rows={d.attractiveness} obsolete={live ? obsoleteCategoryText(d.categoryId, d.categoryName, game.world.era) : null} /></div>
      </section>

          </More>
        </>
      ) : (
        <>
      {d.building && <BuildPanel d={d} />}
      {d.stage !== 'retired' && <ProductTeam game={game} productId={d.id} building={d.building !== null} />}
      {d.stage === 'development' && <EditDesign d={d} game={game} />}

      {live && (
        <>
          <div className="detail-grid">
            <Kpi
              label="Revenue / wk"
              value={fmtMoney(d.revenue + d.feeRevenue)}
              tip={
                <Breakdown
                  rows={[
                    ['Product revenue', fmtMoneyExact(d.revenue)],
                    ['Platform fees collected', fmtMoneyExact(d.feeRevenue)],
                    ['Units / active users', fmtNum(d.units)],
                    ['Demand (unconstrained)', fmtMoneyExact(d.demand)],
                    ['Fulfilled', fmtPct(d.fill)],
                  ]}
                  total={['Total', fmtMoneyExact(d.revenue + d.feeRevenue)]}
                />
              }
            />
            <Kpi
              label="Unit cost"
              value={fmtMoney(d.unitCost)}
              tip={
                <Breakdown
                  rows={[
                    ['Components x era cost decline x tech discounts', fmtMoneyExact(d.unitCost)],
                    ...costMods.map((e): [string, string] => [`Active event: ${e.title} (${e.valueText}, ${String(e.weeksLeft)} wk left)`, 'included above']),
                    [fulfillLabel(fr, `${d.capacity.channel} channel`), fmtMoneyExact(eco.fulfill)],
                  ]}
                  total={[fr.service ? 'Unit cost + service, per sale' : 'Unit cost + fulfillment, per sale', fmtMoneyExact(d.unitCost + eco.fulfill)]}
                />
              }
            />
            <Kpi
              label="COGS / wk"
              value={fmtMoney(d.cogs)}
              tip={
                <Breakdown
                  rows={[
                    ...(svcSplit
                      ? serviceRows(svcSplit)
                      : ([
                          ['Unit cost', fmtMoneyExact(d.unitCost)],
                          ['Units', fmtNum(d.units)],
                          ['Per unit sold (actual, incl. fulfillment)', fmtMoneyExact(cogsPerUnit)],
                        ] as [string, string][])),
                    ...costMods.map((e): [string, string] => [`Active event: ${e.title}`, e.valueText]),
                  ]}
                  total={[fr.service ? 'COGS last week = service (base plus outsourced) + platform fees' : 'COGS last week = units x unit cost + sales x fulfillment', fmtMoneyExact(d.cogs)]}
                />
              }
            />
            <Kpi
              label="Unit margin"
              value={fmtPct(d.revenue + d.feeRevenue > 0 ? (d.revenue + d.feeRevenue - d.cogs) / (d.revenue + d.feeRevenue) : 0)}
              tip={
                <Breakdown
                  rows={[
                    ['Price per unit', fmtMoneyExact(d.price)],
                    ['- Unit cost (incl. active event multipliers)', fmtMoneyExact(d.unitCost)],
                    [fr.service ? '- Service per sale' : '- Fulfillment per sale', fmtMoneyExact(eco.fulfill)],
                    ['Revenue + fees / wk', fmtMoneyExact(d.revenue + d.feeRevenue)],
                    ['- COGS / wk', fmtMoneyExact(d.cogs)],
                  ]}
                  total={['Unit margin = (revenue - COGS) / revenue, before marketing', fmtPct(d.revenue + d.feeRevenue > 0 ? (d.revenue + d.feeRevenue - d.cogs) / (d.revenue + d.feeRevenue) : 0, 1)]}
                />
              }
            />
            <Kpi
              label={d.compute > 0 ? "Net margin (after marketing and compute)" : "Net margin (after marketing)"}
              value={fmtPct(d.margin)}
              tone={d.profit < 0 ? 'bad' : 'good'}
              tip={
                <Breakdown
                  rows={[
                    ['Revenue + fees', fmtMoneyExact(d.revenue + d.feeRevenue)],
                    ...(svcSplit ? serviceRows(svcSplit, '- ') : ([['- COGS', fmtMoneyExact(d.cogs)]] as [string, string][])),
                    ['- Marketing', fmtMoneyExact(d.marketing)],
                    ...(d.compute > 0 ? ([['- Compute share', fmtMoneyExact(d.compute)]] as [string, string][]) : []),
                  ]}
                  total={['Net margin = profit / revenue; profit / wk', fmtMoneyExact(d.profit)]}
                />
              }
            />
            {d.shareElsewhere ? (
              <Kpi
                label={`Share (${d.shareElsewhere.segmentName})`}
                value={fmtPct(d.shareElsewhere.share, 1)}
                tip={
                  <Breakdown
                    rows={[
                      [`Target segment (${d.shareElsewhere.targetName})`, `no longer buys ${d.categoryName}: 0%`],
                      [`Share in ${d.shareElsewhere.segmentName}, its best segment`, fmtPct(d.shareElsewhere.share, 2)],
                    ]}
                    total={['See table below', 'per segment']}
                  />
                }
              />
            ) : (
              <Kpi
                label="Share (target)"
                value={fmtPct(d.targetShare, 1)}
                tip={<Breakdown rows={[['Share of the target segment pool', fmtPct(d.targetShare, 2)]]} total={['See table below', 'per segment']} />}
              />
            )}
            <Kpi
              label="Awareness"
              value={fmtPct(d.awareness)}
              tip={
                d.awarenessDrivers ? (
                  <Breakdown
                    rows={[
                      ['Marketing push (budget vs market size)', d.awarenessDrivers.sov.toFixed(2)],
                      ['Brand', d.awarenessDrivers.brand.toFixed(2)],
                      ['Word of mouth', d.awarenessDrivers.wom.toFixed(2)],
                      ['Launch buzz', d.awarenessDrivers.buzz.toFixed(2)],
                    ]}
                    total={['Driver sum x', d.awarenessDrivers.x.toFixed(2)]}
                  />
                ) : (
                  'Not live yet.'
                )
              }
            />
            <Kpi
              label="Quality"
              value={d.quality.toFixed(0)}
              tip={
                <Breakdown
                  rows={[
                    ['Quality target', String(d.qualityTarget)],
                    ['Freshness', fmtPct(d.freshness)],
                  ]}
                  total={['Current quality', d.quality.toFixed(1)]}
                />
              }
            />
            <Kpi
              label="Tech debt added"
              value={fmtNum(d.techDebtAdded)}
              tip={
                <Breakdown
                  rows={[
                    ['Lifetime debt from this product', fmtNum(d.techDebtAdded, 2)],
                    ['Company debt ratio', fmtPct(game.company.debtRatio)],
                  ]}
                  total={['Rush adds more, polish less', `x${String(P.modeDebt.rush)} / x${String(P.modeDebt.polish)}`]}
                />
              }
            />
            <Kpi
              label="Users"
              value={fmtNum(d.users)}
              tip={<Breakdown rows={[['Active users', fmtNum(d.users)], ['Installed base', fmtNum(d.installedBase)]]} />}
            />
          </div>
          {hist && (
            <div className="detail-grid">
              <div>
                <span className="kpi-label">Revenue, 52 wk</span>
                <TrendChart series={[{ id: 'revenue', label: 'Revenue', values: hist.revenue }]} label="Revenue history" format={fmtMoney} markers={chartMarks(hist, hist.revenue.length)} height={56} />
              </div>
              <div>
                <span className="kpi-label">Target share, 52 wk</span>
                <TrendChart series={[{ id: 'share', label: 'Share', values: hist.share }]} label="Share history" format={(v) => fmtPct(v, 1)} markers={chartMarks(hist, hist.share.length)} height={56} />
              </div>
            </div>
          )}
          {hist && <WhatChanged hist={hist} />}
          <ChannelSection d={d} game={game} />
        </>
      )}
      {live && <PlatformCard game={game} productId={d.id} />}

      <section aria-label="Attractiveness">
        <h4 className="panel-title">Attractiveness by segment</h4>
        <div className="table-scroll"><AttractivenessTable rows={d.attractiveness} obsolete={live ? obsoleteCategoryText(d.categoryId, d.categoryName, game.world.era) : null} /></div>
      </section>

      {d.stage !== 'retired' && <PriceAndMarketing d={d} game={game} />}
      {d.stage !== 'retired' && <Actions d={d} game={game} />}
        </>
      )}
    </section>
  );
}
