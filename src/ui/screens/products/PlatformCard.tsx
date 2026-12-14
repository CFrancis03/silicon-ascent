// Platform side of a platform product (M26 M10): installed base, hosted products, fees and the ecosystem; plus the
// host comparison under the Port dropdown. All numbers come from the pure selectors `platformInfo` / `hostComparison`.
import { useMemo } from 'react';
import { platformInfo } from '../../../sim';
import type { GameState, HostComparisonRow } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtNum, fmtPct } from '../../format';

export function PlatformCard({ game, productId }: { game: GameState; productId: string }) {
  const info = useMemo(() => platformInfo(game, productId), [game, productId]);
  if (!info) return null;
  const size = info.installedBase + info.users;
  return (
    <section aria-label="Platform" className="platform-card">
      <h4 className="panel-title">Platform</h4>
      <div className="detail-grid">
        <div className="kpi">
          <span className="kpi-label">Installed base</span>
          <Tooltip content={<Breakdown rows={[['Installed base', fmtNum(info.installedBase)], ['Active users', fmtNum(info.users)]]} total={['Size the market counts', fmtNum(size)]} />}>
            <span className="kpi-value num">{fmtNum(size)}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Hosted products</span>
          <Tooltip content={<Breakdown rows={[['Yours', String(info.hostedYours)], ["Rivals'", String(info.hostedRivals)]]} total={['Live products running on this platform', String(info.hosted.length)]} />}>
            <span className="kpi-value num">{info.hosted.length}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Your platform share</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Your platforms in this category (base + users)', fmtPct(info.categoryShare, 1)],
                  ...info.rivals.slice(0, 4).map((r): [string, string] => [`${r.ownerName}: ${r.name}`, fmtNum(r.size)]),
                ]}
                total={['Share of all live platforms in the category', fmtPct(info.categoryShare, 1)]}
              />
            }
          >
            <span className="kpi-value num">{fmtPct(info.categoryShare)}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Fees collected / wk</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Fee rate on rivals’ hosted products', info.collectsFees ? fmtPct(info.feeRate, 1) : 'none (platform fees not unlocked)'],
                  ['Collected last week', fmtMoneyExact(info.feeRevenue)],
                  ['Your own hosted products pay you nothing', ''],
                ]}
                total={['Fees / wk', fmtMoneyExact(info.feeRevenue)]}
              />
            }
          >
            <span className="kpi-value num">{fmtMoney(info.feeRevenue)}</span>
          </Tooltip>
        </div>
        <div className="kpi">
          <span className="kpi-label">Network + ecosystem pull</span>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Network (installed base makes it more attractive)', `+${info.network.toFixed(2)}`],
                  [`Ecosystem (${String(info.hosted.length)} hosted products)`, `+${info.ecosystem.toFixed(2)}`],
                ]}
                total={['Utility added to this platform in every segment', `+${(info.network + info.ecosystem).toFixed(2)}`]}
              />
            }
          >
            <span className="kpi-value num">+{(info.network + info.ecosystem).toFixed(2)}</span>
          </Tooltip>
        </div>
      </div>
      {info.hosted.length > 0 ? (
        <table className="data-table" aria-label="Hosted products">
          <thead>
            <tr><th>Hosted product</th><th>Owner</th><th>Users</th><th>Revenue / wk</th></tr>
          </thead>
          <tbody>
            {info.hosted.map((h) => (
              <tr key={h.id}>
                <td>{h.name}</td>
                <td>{h.isPlayer ? 'You' : h.ownerName}</td>
                <td className="num">{fmtNum(h.users + h.installedBase)}</td>
                <td className="num">{h.revenue === null ? '-' : fmtMoney(h.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="hint">Nothing runs on this platform yet. Hosted products add to its ecosystem pull and, with platform fees, to your income.</p>
      )}
    </section>
  );
}

/** Side-by-side hosts a product could be ported to. */
export function HostComparisonTable({ rows, selected }: { rows: readonly HostComparisonRow[]; selected: string }) {
  if (rows.length === 0) return null;
  return (
    <div className="table-scroll">
      <table className="data-table" aria-label="Host comparison">
        <thead>
          <tr><th>Host</th><th>Owner</th><th>Installed base</th><th>Share of hosts</th><th>Fee</th><th>Your products on it</th></tr>
        </thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.id} className={h.id === selected ? 'is-selected' : undefined}>
              <td>{h.name}{h.current ? ' (current)' : ''}</td>
              <td>{h.isYours ? 'You' : h.ownerName}</td>
              <td className="num">{fmtNum(h.installedBase + h.users)}</td>
              <td className="num">{fmtPct(h.baseShare)}</td>
              <td className="num">{fmtPct(h.feeRate)}</td>
              <td className="num">{`${String(h.hostedYours)} of ${String(h.hostedTotal)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
