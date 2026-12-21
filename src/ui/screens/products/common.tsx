// Shared components for the Products / Market screens.
import { BALANCE } from '../../../data/balance';
import { stageExplain } from '../../../sim';
import type { DevMode, GameState, SegmentAttractiveness } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct } from '../../format';
import { sgn, utilityRows } from './labels';
import { stageView } from './stageText';
import { weeksLabel } from '../../followNotice';
import type { FollowEntrant } from '../../followNotice';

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

/**
 * Per-segment attractiveness: utility total (tooltip = parts), share now and at reference awareness. `entrants` (the
 * designer, M39 D) are announced followers not yet shipped; the Rivals column counts them beside the live products.
 */
export function AttractivenessTable({ rows, obsolete, entrants = [] }: { rows: SegmentAttractiveness[]; obsolete?: string | null; entrants?: FollowEntrant[] }) {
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
              <Tooltip
                content={
                  <Breakdown
                    rows={[
                      ['Other live products in the pool', String(r.competitors)],
                      ...entrants.map((e): [string, string] => [`Announced: ${e.rival}, ${e.entry}`, `ships in ~${weeksLabel(e.weeks)}`]),
                    ]}
                  />
                }
              >
                <span>
                  {fmtNum(r.competitors)}
                  {entrants.length > 0 && <span className="is-warn"> +{entrants.length} soon</span>}
                </span>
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
        ['Why', x?.why ?? '-'],
        ['Revenue trend', v.trend === null ? 'not enough history' : `${v.trend >= 0 ? '+' : ''}${fmtPct(v.trend, 0)}`],
        ...(share !== undefined ? ([['Pool share', fmtPct(share, 1)]] as [string, string][]) : []),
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
