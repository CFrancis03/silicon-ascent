// Shared components for the Products / Market screens.
import { BALANCE } from '../../../data/balance';
import { gameData } from '../../../data';
import { categoryInEra, stageExplain } from '../../../sim';
import type { DevMode, GameState, SegmentAttractiveness } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct } from '../../format';
import { sgn, utilityRows } from './labels';
import { stageView } from './stageText';

const P = BALANCE.products;

export function ModeTradeoff({ mode }: { mode: DevMode }) {
  return (
    <Breakdown
      rows={[
        ['Speed multiplier', `x${String(P.modeSpeed[mode])}`],
        ['Quality at launch', `${P.modeQuality[mode] >= 0 ? '+' : ''}${String(P.modeQuality[mode])}`],
        ['Tech debt multiplier', `x${String(P.modeDebt[mode])}`],
      ]}
    />
  );
}

/** Per-segment attractiveness: utility total (tooltip = parts), share now and at reference awareness. */
/** E7: the category stopped selling with an era; a live product in it earns nothing. `null` when it still sells. */
export function obsoleteCategoryText(categoryId: string, categoryName: string, era: number): string | null {
  const cat = gameData.categories.find((c) => c.id === categoryId);
  if (!cat || categoryInEra(cat, era)) return null;
  return era < cat.eraFrom
    ? `${categoryName} does not sell until era ${String(cat.eraFrom)}.`
    : `${categoryName} is obsolete in this era: no segment buys it any more, so this product earns nothing. Retire it or replace it with a product in a category that continues.`;
}

export function AttractivenessTable({ rows, obsolete }: { rows: SegmentAttractiveness[]; obsolete?: string | null }) {
  if (rows.length === 0) return <p className={obsolete ? 'hint is-warn' : 'muted'} data-testid="attractiveness-empty">{obsolete ?? 'No segment buys this product yet.'}</p>;
  return (
    <table className="data-table" aria-label="Attractiveness by segment">
      <thead>
        <tr>
          <th>Segment</th>
          <th>Utility</th>
          <th>Share now</th>
          <th>At typical awareness</th>
          <th>Pool $/wk</th>
          <th>Rivals</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.segmentId}>
            <td>
              {r.name}
              {r.isTarget ? ' (target)' : ''}
            </td>
            <td className="num">
              <Tooltip
                content={
                  <Breakdown
                    rows={[...utilityRows(r.parts), ['Outside option', sgn(r.outsideUtility)]]}
                    total={['Product utility', sgn(r.parts.total)]}
                  />
                }
              >
                <span>{r.parts.total.toFixed(2)}</span>
              </Tooltip>
            </td>
            <td className="num">
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Relative feature score', fmtPct(r.parts.featureRel)],
                      ['Utility', sgn(r.parts.total)],
                      ['Outside option', sgn(r.outsideUtility)],
                      ['Other products in pool', String(r.competitors)],
                    ]}
                    total={['Share (logit, scaled by awareness)', fmtPct(r.shareNow, 1)]}
                  />
                }
              >
                <span>{fmtPct(r.shareNow, 1)}</span>
              </Tooltip>
            </td>
            <td className="num">
              <Tooltip content={<Breakdown rows={[['Same utility and rivals as "Share now"', fmtPct(r.shareNow, 1)], ['Awareness assumed', 'typical for a live product']]} total={['Share at typical awareness', fmtPct(r.shareAtRefAwareness, 1)]} />}>
                <span>{fmtPct(r.shareAtRefAwareness, 1)}</span>
              </Tooltip>
            </td>
            <td className="num">
              <Tooltip content={<Breakdown rows={[['Segment spend per year / 52', fmtMoneyExact(r.poolWeekly)]]} total={['Pool per week', fmtMoney(r.poolWeekly)]} />}>
                <span>{fmtMoney(r.poolWeekly)}</span>
              </Tooltip>
            </td>
            <td className="num">
              <Tooltip content={<Breakdown rows={[['Other live products in the pool', String(r.competitors)]]} />}>
                <span>{fmtNum(r.competitors)}</span>
              </Tooltip>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Lifecycle stage badge. The stage is the sim's freshness/features concept, so the tooltip says that and puts the
 * revenue trend next to it; a "decline" product that is growing or leading its pool reads "ageing".
 */
export function StageBadge({
  game,
  productId,
  stage,
  revenue,
  share,
  income = 0,
}: {
  game: GameState;
  productId: string;
  stage: string;
  revenue?: readonly number[];
  share?: number;
  income?: number;
}) {
  const x = stageExplain(game, productId);
  const v = stageView(stage, revenue, share, income);
  const tip = (
    <Breakdown
      rows={[
        ['Stage', stage],
        ['What a stage means', 'a lifecycle label from freshness and features, not from revenue'],
        ['Why', x?.why ?? '-'],
        ['Revenue, last 4 wk vs a quarter earlier', v.trend === null ? 'not enough history' : `${v.trend >= 0 ? '+' : ''}${fmtPct(v.trend, 0)}`],
        ...(share !== undefined ? ([['Share of its target pool', fmtPct(share, 1)]] as [string, string][]) : []),
        ...(v.ageing ? ([['Shown as ageing', 'the stage says decline, but revenue is growing or it still leads its pool']] as [string, string][]) : []),
        ...(x?.fix ? ([['What helps', x.fix]] as [string, string][]) : []),
        ...(v.retireHint ? ([['Retire?', v.retireHint]] as [string, string][]) : []),
      ]}
    />
  );
  return (
    <Tooltip content={tip}>
      <span className={`stage-badge stage-${v.ageing ? 'maturity' : stage}`} tabIndex={0}>{v.label}{v.retireHint ? ' (retire?)' : ''}</span>
    </Tooltip>
  );
}
