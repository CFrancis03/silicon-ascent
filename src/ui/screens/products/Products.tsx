import { useMemo } from 'react';
import { BALANCE } from '../../../data/balance';
import { productList, productService } from '../../../sim';
import type { GameState, ProductSummary } from '../../../sim';
import { Sparkline } from '../../components/Sparkline';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct, fmtWeeks } from '../../format';
import { useGameStore } from '../../store';
import { followNotices } from '../../followNotice';
import type { FollowNotice } from '../../followNotice';
import { FollowCountdown } from './FollowCountdown';
import { Designer } from './Designer';
import { CategoryIcon } from '../../feel/categoryIcons';
import { EmptyState } from '../../art/EmptyState';
import { ProductDetailPanel } from './ProductDetail';
import { StageBadge } from './common';
import { MODEL_LABEL } from './labels';
import { serviceRows } from './serviceRows';
import { useProductsUi } from './uiStore';
import { useView, useViewUi } from '../../viewState';

/** Build progress and ETA ("40% (6 wk)" or "0% stalled"). M8: an update or port shows it beside the revenue, not instead of it. */
function BuildCell({ p }: { p: ProductSummary }) {
  return (
    <Tooltip content={<Breakdown rows={[['Progress', fmtPct(p.buildProgress ?? 0)], ['ETA', p.etaWeeks === null ? 'stalled' : fmtWeeks(p.etaWeeks)], ['Team', String(p.teamSize)]]} />}>
      <span>{fmtPct(p.buildProgress ?? 0)}{p.etaWeeks !== null ? ` (${fmtWeeks(p.etaWeeks)})` : ' stalled'}</span>
    </Tooltip>
  );
}

function Row({ game, p, selected, debt, rev, share, follow }: { game: GameState; p: ProductSummary; selected: boolean; debt: number; rev: readonly number[] | undefined; share: readonly number[] | undefined; follow: FollowNotice | undefined }) {
  const select = useProductsUi((s) => s.select);
  const income = p.revenue + p.feeRevenue;
  const svc = productService(game, p.id);
  return (
    <tr className={selected ? 'is-selected' : undefined}>
      <td>
        <button type="button" className="row-link" aria-pressed={selected} onClick={() => select(p.id)}>
          {p.name}
        </button>
        <div className="hint detail-only pr-cat">
          <CategoryIcon categoryId={p.categoryId} size={16} />
          <span>{p.categoryName}, {MODEL_LABEL[p.businessModel]}</span>
        </div>
        {follow && <FollowCountdown notice={follow} compact />}
      </td>
      <td>
        <StageBadge game={game} productId={p.id} stage={p.stage} revenue={rev} share={p.targetShare} income={income} />
      </td>
      <td className="num col-lo detail-only" data-plain="">v{p.version}</td>
      <td className="num">
        {p.building === 'development' ? (
          <BuildCell p={p} />
        ) : (
          <>
            <Tooltip
              content={
                <Breakdown
                  rows={[
                    ['Product revenue', fmtMoneyExact(p.revenue)],
                    ['Platform fees', fmtMoneyExact(p.feeRevenue)],
                    ['Fulfilled demand', fmtPct(p.fill)],
                  ]}
                  total={['Revenue last week', fmtMoneyExact(income)]}
                />
              }
            >
              <span>{fmtMoney(income)}</span>
            </Tooltip>
            {rev && <Sparkline values={rev} width={80} height={20} label={`${p.name} revenue`} />}
            {p.building && (
              <div className="hint">
                {p.building}: <BuildCell p={p} />
              </div>
            )}
          </>
        )}
      </td>
      <td className="num detail-only">
        {p.building === 'development' ? (
          '-'
        ) : (
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Revenue', fmtMoneyExact(income)],
                  ...(svc ? serviceRows(svc, '- ') : ([['- COGS', fmtMoneyExact(p.cogs)]] as [string, string][])),
                  ['- Marketing', fmtMoneyExact(p.marketing)],
                  ...(p.compute > 0 ? ([['- Compute share', fmtMoneyExact(p.compute)]] as [string, string][]) : []),
                ]}
                total={['Profit', fmtMoneyExact(p.profit)]}
              />
            }
          >
            <span className={p.profit < 0 ? 'log-bad' : undefined}>{fmtPct(p.margin)}</span>
          </Tooltip>
        )}
      </td>
      <td className="num">
        {p.building === 'development' ? (
          '-'
        ) : (
          <>
            {p.shareElsewhere ? (
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      [`Target segment (${p.shareElsewhere.targetName})`, `no longer buys ${p.categoryName}: 0%`],
                      [`Share in ${p.shareElsewhere.segmentName}, its best segment`, fmtPct(p.shareElsewhere.share, 2)],
                    ]}
                  />
                }
              >
                <span data-testid="share-elsewhere">
                  {fmtPct(p.shareElsewhere.share, 1)} <span className="muted share-where">in {p.shareElsewhere.segmentName}</span>
                </span>
              </Tooltip>
            ) : (
              <Tooltip content={<Breakdown rows={[['Share of the target segment pool', fmtPct(p.targetShare, 2)]]} />}>
                <span>{fmtPct(p.targetShare, 1)}</span>
              </Tooltip>
            )}
            {share && <Sparkline values={share} width={80} height={20} label={`${p.name} share`} />}
          </>
        )}
      </td>
      <td className="num col-lo detail-only">
        <Tooltip content={<Breakdown rows={[['Share of the market that considers it', fmtPct(p.awareness, 1)]]} />}>
          <span>{fmtPct(p.awareness)}</span>
        </Tooltip>
      </td>
      <td className="num">
        <Tooltip content={<Breakdown rows={[['Quality now', p.quality.toFixed(1)], ['Quality target', String(p.qualityTarget)], ['Freshness', fmtPct(p.freshness)]]} />}>
          <span>{p.quality.toFixed(0)}</span>
        </Tooltip>
      </td>
      <td className="num col-lo detail-only">
        <Tooltip content={<Breakdown rows={[['Lifetime tech debt this product added', fmtNum(debt, 2)]]} total={['Rush / polish multiplier', `x${String(BALANCE.products.modeDebt.rush)} / x${String(BALANCE.products.modeDebt.polish)}`]} />}>
          <span>{fmtNum(debt)}</span>
        </Tooltip>
      </td>
    </tr>
  );
}

/** Products screen: list + detail, or the designer. */
export function Products() {
  const game = useGameStore((s) => s.game) as GameState;
  const history = useGameStore((s) => s.productHistory);
  const selected = useProductsUi((s) => s.selected);
  const designer = useProductsUi((s) => s.designer);
  const openDesigner = useProductsUi((s) => s.openDesigner);
  const designerSeq = useProductsUi((s) => s.designerSeq);
  const list = useMemo(() => productList(game), [game]);
  const follows = useMemo(() => followNotices(game), [game]);
  const sel = selected !== null && list.some((p) => p.id === selected) ? selected : null;
  const debt = game.company.debtRatio;
  const simple = useView() === 'simple';
  const showAll = useViewUi((s) => s.open['products-all'] ?? false);
  const setOpen = useViewUi((s) => s.setOpen);
  // Simple: the best sellers first (the selected one always stays); the rest sit behind a button.
  const cap = 7;
  const ranked = useMemo(() => [...list].sort((a, b) => b.revenue + b.feeRevenue - (a.revenue + a.feeRevenue)), [list]);
  const shown = simple && !showAll && list.length > cap ? ranked.filter((p, i) => i < cap || p.id === sel) : list;

  return (
    <div className="products-screen">
      <div className="screen-head">
        <h2>Products</h2>
        <span className="muted">
          Tech debt{' '}
          <Tooltip content={<Breakdown rows={[['Company tech debt ratio', fmtPct(debt, 1)]]} total={['Slows dev, lowers launch quality', 'see each product']} />}>
            <span className="num">{fmtPct(debt)}</span>
          </Tooltip>
        </span>
        <button type="button" className="primary" data-tour="new-product" onClick={() => openDesigner()} disabled={designer === 'new'}>
          New product
        </button>
      </div>
      {designer !== null && <Designer key={`${designer}:${String(designerSeq)}`} versionOf={designer === 'new' ? null : designer} />}
      <div className={sel ? 'pr-body' : 'pr-body pr-body-solo'}>
        <section className="panel pr-table-wrap" aria-label="Product list" data-tour="product-list">
          {list.length === 0 ? (
            <EmptyState kind="products" title="No products yet" hint="Start one with New product." />
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th data-tour="product-stage-col">Stage</th>
                  <th className="col-lo detail-only">Ver</th>
                  <th>Revenue / wk</th>
                  <th className="detail-only">Net margin</th>
                  <th>Share</th>
                  <th className="col-lo detail-only">Aware</th>
                  <th>Qual</th>
                  <th className="col-lo detail-only">Debt</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <Row key={p.id} game={game} p={p} selected={sel === p.id} debt={game.products.find((x) => x.id === p.id)?.techDebtAdded ?? 0} rev={history[p.id]?.revenue} share={history[p.id]?.share} follow={follows.get(p.id)} />
                ))}
              </tbody>
            </table>
          )}
          {simple && list.length > shown.length && (
            <button type="button" className="link" onClick={() => setOpen('products-all', true)}>
              +{list.length - shown.length} more
            </button>
          )}
          <p className="hint detail-only">
            {fmtNum(list.length)} product{list.length === 1 ? '' : 's'}. Tech debt grows with every product; rushing makes it worse.
          </p>
        </section>
        {sel ? <ProductDetailPanel productId={sel} /> : <section className="panel muted">Select a product.</section>}
      </div>
    </div>
  );
}
