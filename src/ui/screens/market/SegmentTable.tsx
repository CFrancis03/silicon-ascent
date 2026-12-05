// The segment overview table (docs/specs/market-ui.md §5.3): one row per segment, sortable, with a tooltip on every number.
import { memo, useMemo } from 'react';
import type { ReactNode } from 'react';
import { BALANCE } from '../../../data/balance';
import { DataTable } from '../../components/DataTable';
import type { Column, SortKey } from '../../components/DataTable';
import { Sparkline } from '../../components/Sparkline';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct } from '../../format';
import { BADGE_LABEL, BADGE_PRIORITY, headroomOf } from './badges';
import { MUI } from './constants';
import { tourSignal } from '../../tutorial/signals';
import { fmtGrowth, fmtPts, fmtShare } from './rows';
import type { SegRow } from './rows';

const D = BALANCE.victory.dominance;
const TT = { focusable: false } as const;

function Lock() {
  return (
    <svg className="mk-lock" viewBox="0 0 12 12" width="11" height="11" role="img" aria-label="Locked">
      <rect x="2" y="5" width="8" height="6" rx="1" fill="currentColor" />
      <path d="M4 5V3.5a2 2 0 0 1 4 0V5" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

const PRICE_WORD = (b: number): string => (b >= MUI.buyerLevels.price[1] ? 'shops on price' : b <= MUI.buyerLevels.price[0] ? 'pays for quality' : 'price matters');

function badgeTip(r: SegRow): ReactNode {
  const b = r.badge;
  switch (b.kind) {
    case 'locked':
      return 'Research the unlock on the Tech Tree to sell here.';
    case 'losing':
      return (
        <Breakdown
          rows={[
            ['Your share now', fmtPct(r.myShare, 1)],
            [`${String(MUI.trendWeeks)} weeks ago`, r.share13 === null ? '-' : fmtPct(r.share13, 1)],
          ]}
          total={['Change', r.delta === null ? '-' : fmtPts(r.delta)]}
        />
      );
    case 'gaining':
      return (
        <Breakdown
          rows={[
            ['Your share now', fmtPct(r.myShare, 1)],
            [`${String(MUI.trendWeeks)} weeks ago`, r.share13 === null ? '-' : fmtPct(r.share13, 1)],
          ]}
          total={['Change', r.delta === null ? '-' : fmtPts(r.delta)]}
        />
      );
    case 'leader':
      return `You hold the largest revenue share here, at least ${fmtPct(MUI.leadMinShare)}.`;
    case 'opportunity': {
      const top = r.owners.find((o) => !o.isYou);
      return `About ${fmtMoney(b.headroom ?? headroomOf({ size: r.size, growth: r.growth, myShare: r.myShare, top: r.top }))}/yr of spend you don't have yet in ${String(MUI.oppHorizonYears)} years.${top ? ` Leader ${top.name} holds ${fmtPct(top.share)}.` : ''}`;
    }
    case 'cantBuild':
      return 'No product category this segment buys is unlocked and sellable yet. Research one on the Tech Tree.';
    default:
      return null;
  }
}

function Badge({ r }: { r: SegRow }) {
  const kind = r.badge.kind;
  if (!kind) return null;
  return (
    <Tooltip content={badgeTip(r)} {...TT}>
      <span className={`mk-badge is-${kind}`}>{BADGE_LABEL[kind]}</span>
    </Tooltip>
  );
}

function trendWord(r: SegRow): string {
  if (r.delta === null) return 'no trend yet';
  if (r.badge.kind === 'losing') return 'falling';
  if (r.badge.kind === 'gaining') return 'rising';
  return 'steady';
}

interface TableProps {
  rows: readonly SegRow[];
  selected: string | null;
  sort: readonly SortKey[];
  onSort: (s: readonly SortKey[]) => void;
  onSelect: (id: string) => void;
  onOpenRival: (id: string) => void;
}

export const SegmentTable = memo(function SegmentTable({ rows, selected, sort, onSort, onSelect, onOpenRival }: TableProps) {
  const columns = useMemo<Column<SegRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Segment',
        width: 'minmax(100px, 1.3fr)',
        sortValue: (r) => r.name,
        headerTip: 'A group of buyers. Locked groups show greyed out.',
        cell: (r) => (
          <Tooltip
            {...TT}
            content={
              <Breakdown
                rows={[
                  ['Cares about brand', r.brandTrack === 'consumer' ? 'Consumer' : 'Enterprise'],
                  ['Buyers', PRICE_WORD(r.priceSensitivity)],
                ]}
              />
            }
          >
            <span className="mk-name">
              {!r.targetable && <Lock />} {r.name}
            </span>
          </Tooltip>
        ),
      },
      {
        id: 'size',
        header: 'Size /yr',
        label: 'Size',
        align: 'right',
        width: '78px',
        sortValue: (r) => r.size,
        headerTip: 'What buyers in this segment spend per year across all categories.',
        cell: (r) => (
          <Tooltip
            {...TT}
            content={
              <Breakdown
                rows={[
                  ['Annual spend', fmtMoneyExact(r.size)],
                  ['Weekly spend', fmtMoneyExact(r.weeklySpend)],
                  ...r.summary.categories.slice(0, 3).map((c): [string, string] => [`${c.name} pool`, `${fmtMoneyExact(c.weeklySpend)}/wk`]),
                ]}
                total={['Size', fmtMoney(r.size)]}
              />
            }
          >
            <span className="num">{fmtMoney(r.size)}</span>
          </Tooltip>
        ),
      },
      {
        id: 'growth',
        header: 'Growth',
        align: 'right',
        width: '66px',
        sortValue: (r) => r.growth,
        headerTip: 'Annual growth of the segment this era.',
        cell: (r) => (
          <Tooltip
            {...TT}
            content={
              <Breakdown
                rows={[
                  ['Annual growth this era', fmtPct(r.growth, 1)],
                  ...(r.size52 === null ? [] : ([['Last 52 weeks', `${r.size52 >= 0 ? '+' : ''}${fmtPct(r.size52, 1)}`]] as [string, string][])),
                ]}
              />
            }
          >
            <span className={`num ${r.growth < 0 ? 'is-bad-text' : ''}`}>{fmtGrowth(r.growth)}</span>
          </Tooltip>
        ),
      },
      {
        id: 'share',
        header: 'Your share',
        align: 'right',
        width: '86px',
        sortValue: (r) => (r.targetable ? r.myShare : null),
        headerTip: 'Your share of the money buyers spend here (13-week average of realized revenue). Dominance victory counts this number.',
        cell: (r) =>
          !r.targetable ? (
            <span className="muted">—</span>
          ) : (
            <Tooltip
              {...TT}
              content={
                <Breakdown
                  rows={[
                    ['Your share (realized revenue, 13-week average)', fmtPct(r.myShare, 1)],
                    ['Your rank here', r.youRank === null ? 'no sales' : `#${String(r.youRank)}`],
                    ...r.owners.slice(0, 3).map((o): [string, string] => [o.isYou ? 'You' : o.name, fmtPct(o.share, 1)]),
                    [`Change over ${String(MUI.trendWeeks)} weeks`, r.delta === null ? 'not enough history' : fmtPts(r.delta)],
                  ]}
                  total={['Dominance counts this number', `${fmtPct(D.share)} in ${String(D.segments)} segments`]}
                />
              }
            >
              <span className="num">{fmtShare(r.myShare)}</span>
            </Tooltip>
          ),
      },
      {
        id: 'trend',
        header: 'Trend',
        align: 'center',
        width: '62px',
        sortValue: (r) => r.delta,
        headerTip: `Your share over the last ${String(MUI.sparkWeeks)} weeks.`,
        cell: (r) =>
          !r.targetable ? null : (
            <Tooltip {...TT} content={r.delta === null ? 'History starts recording this week.' : `Your share changed ${fmtPts(r.delta)} in ${String(MUI.trendWeeks)} weeks.`}>
              <span className={`mk-spark ${r.badge.kind === 'losing' ? 'is-bad' : r.badge.kind === 'gaining' ? 'is-good' : ''}`}>
                <span aria-hidden="true">
                  <Sparkline values={r.spark} width={46} height={20} label="" />
                </span>
                <span className="sr-only">{trendWord(r)}</span>
              </span>
            </Tooltip>
          ),
      },
      {
        id: 'leader',
        header: 'Leader',
        width: 'minmax(64px, 1fr)',
        sortValue: (r) => r.leader?.share ?? null,
        headerTip: 'Who holds the biggest share here. Click a rival to open the Rivals screen.',
        cell: (r) => {
          const l = r.leader;
          if (!l) return <span className="muted">No sales yet</span>;
          return (
            <Tooltip
              {...TT}
              content={
                <Breakdown
                  rows={r.owners.map((o): [string, string] => [o.isYou ? 'You' : o.name, fmtPct(o.share, 1)])}
                  total={['Share of revenue here', 'EMA, 13 weeks']}
                />
              }
            >
              {l.isYou ? (
                <span className="mk-you">You</span>
              ) : (
                <button type="button" className="link mk-leader-link" onClick={() => onOpenRival(l.id)}>
                  {l.name}
                </button>
              )}
            </Tooltip>
          );
        },
      },
      {
        id: 'yours',
        header: 'Yours',
        align: 'center',
        width: '54px',
        sortValue: (r) => r.yours.length,
        headerTip: 'Your live products sold in this segment.',
        cell: (r) =>
          r.yours.length === 0 ? null : (
            <Tooltip
              {...TT}
              content={<Breakdown rows={r.yours.map((p): [string, string] => [`${p.name} (${p.pool})`, `${fmtPct(p.poolShare, 1)} of pool`])} />}
            >
              <span className="mk-pips" role="img" aria-label="Your products here">
                {r.yours.slice(0, 3).map((p) => (
                  <span key={p.productId} className="mk-pip" />
                ))}
                {r.yours.length > 3 && <span className="mk-pip-more">+</span>}
              </span>
            </Tooltip>
          ),
      },
      {
        id: 'status',
        header: 'Status',
        width: '100px',
        sortValue: (r) => (r.badge.kind ? BADGE_PRIORITY[r.badge.kind] : 9),
        headerTip: 'The one thing to know about this segment.',
        cell: (r) => <Badge r={r} />,
      },
    ],
    [onOpenRival],
  );
  const groupFirst = useMemo(() => (r: SegRow) => (r.targetable ? 0 : 1), []);
  const rowClass = useMemo(
    () => (r: SegRow) => `mk-row${r.id === selected ? ' is-picked' : ''}${r.badge.kind === 'leader' ? ' is-lead' : ''}${r.targetable ? '' : ' is-locked'}`,
    [selected],
  );
  return (
    <DataTable<SegRow>
      className="mk-table-body"
      label="Segments"
      rows={rows}
      columns={columns}
      rowKey={(r) => r.id}
      sort={sort}
      onSortChange={onSort}
      groupFirst={groupFirst}
      activeRowKey={selected}
      onActiveChange={(r) => {
        if (r) {
          onSelect(r.id);
          tourSignal('market.segmentSelected');
        }
      }}
      rowClassName={rowClass}
      initialHeight={360}
    />
  );
});
