import { useMemo } from 'react';
import { victoryPaths } from '../../sim';
import type { GameState, VictoryPathView } from '../../sim';
import { Breakdown, Tooltip } from './Tooltip';
import { fmtMoney, fmtNum, fmtPct } from '../format';
import { PATH_LABEL } from '../pathLabels';

function rowsOf(p: VictoryPathView): [string, string][] {
  const rows: [string, string][] = [
    ['Progress', fmtPct(p.progress, 1)],
    ['Condition holds now', p.holding ? 'yes' : 'no'],
    ['Weeks held', p.holdWeeks > 0 ? `${String(p.weeks)} / ${String(p.holdWeeks)}` : 'wins on success'],
    ['Opens in era', String(p.minEra)],
  ];
  if (p.ecosystem && p.ecosystem.target > 0) {
    rows.push([
      p.closed
        ? 'Software on your devices earns'
        : p.integrated
          ? `Rivals + ${fmtPct(p.integrated.firstPartyWeight)} of your own apps earn`
          : 'Rivals earn on your platforms',
      `${fmtMoney(p.ecosystem.perYear)}/yr of ${fmtMoney(p.ecosystem.target)}/yr`,
    ]);
  }
  if (p.closed) {
    rows.push(['Device share', `${fmtPct(p.closed.current)} of ${fmtPct(p.closed.deviceShare)} of world console and smartphone sales`]);
    rows.push(['Vertical Integration + Walled Garden', 'no platform-share or third-party target; software on your devices, yours or rivals\', counts toward the ecosystem']);
  }
  if (p.integrated) {
    rows.push(['Vertical Integration', `share target ${fmtPct(p.integrated.share)}, third-party target ${fmtPct(p.integrated.minThirdParty)}; your own software on your own devices counts toward the ecosystem`]);
  }
  if (p.moonshot) {
    const s = p.moonshot;
    rows.push(['Moonshot', s.name], ['Research points', `${fmtNum(s.done)} of ${fmtNum(s.cost)} (${fmtPct(s.fraction, 1)})`], ['Chance when done', fmtPct(s.chance)]);
    rows.push(['Status', s.cooldownWeeks > 0 ? `failed, retry in ${String(s.cooldownWeeks)} wk` : s.active ? 'researching' : 'not queued (queue it in the Tech Tree)']);
    if (s.computeNeed > 0) rows.push(['Compute', `${fmtNum(s.computeHave)} of ${fmtNum(s.computeNeed)} CU`]);
  }
  rows.push(['Blocker', p.blocker ?? 'none']);
  return rows;
}

/** Compact progress per victory path: bar, percent, and what stands in the way as visible text. */
export function VictoryPanel({ g }: { g: GameState }) {
  const paths = useMemo(() => victoryPaths(g), [g.victory, g.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="panel" aria-label="Victory progress" data-tour="victory">
      <h3 className="panel-title">Victory paths</h3>
      {paths.map((p) => {
        const label = PATH_LABEL[p.path];
        return (
          <div className="victory-row" key={p.path} data-path={p.path}>
            <div className="kv">
              <span>{label}</span>
              <Tooltip content={<Breakdown rows={rowsOf(p)} total={['Weighting', '80% metric, 20% weeks held']} />}>
                <span className="num">
                  <progress max={1} value={p.progress} aria-label={`${label} progress`} /> {fmtPct(p.progress)}
                  {p.holding ? ' (holding)' : ''}
                  <span className="sr-only">{`. ${label} detail: ${p.blocker ?? 'conditions met'}. Press Enter for the breakdown.`}</span>
                </span>
              </Tooltip>
            </div>
            {p.blocker && (
              <div className="victory-now" data-testid={`victory-blocker-${p.path}`}>
                {p.blocker}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
