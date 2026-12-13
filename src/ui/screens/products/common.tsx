// Shared components for the Products / Market screens.
import { BALANCE } from '../../../data/balance';
import { stageExplain } from '../../../sim';
import type { DevMode, GameState, SegmentAttractiveness } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct } from '../../format';
import { sgn, utilityRows } from './labels';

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
export function AttractivenessTable({ rows }: { rows: SegmentAttractiveness[] }) {
  if (rows.length === 0) return <p className="muted">No segment buys this product yet.</p>;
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

/** Lifecycle stage badge; the tooltip names what put the product in this stage and what fixes a bad one. */
export function StageBadge({ game, productId, stage }: { game: GameState; productId: string; stage: string }) {
  const x = stageExplain(game, productId);
  const tip = (
    <Breakdown
      rows={[['Stage', stage], ['Why', x?.why ?? '-'], ...(x?.fix ? ([['What helps', x.fix]] as [string, string][]) : [])]}
    />
  );
  return (
    <Tooltip content={tip}>
      <span className={`stage-badge stage-${stage}`} tabIndex={0}>{stage}</span>
    </Tooltip>
  );
}
