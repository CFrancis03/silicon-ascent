import { useMemo } from 'react';
import { pressureView, victoryPaths } from '../../sim';
import type { GameState, VictoryPathView } from '../../sim';
import { Breakdown, Tooltip } from './Tooltip';
import { fmtMoney, fmtNum, fmtPct } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { pathReaches } from '../pathReach';
import type { PathReach } from '../pathReach';
import { dominanceRows } from '../dominanceDetail';
import { legacyLever } from '../legacyLever';
import { valuationBreakdown } from '../valuationBreakdown';
import { ALERTS } from '../../data/balance';
import { closestPath } from '../closestPath';
import { useView } from '../viewState';

function rowsOf(p: VictoryPathView, g: GameState, reach: PathReach | undefined): [string, string][] {
  const rows: [string, string][] = [
    ['Progress', fmtPct(p.progress, 1)],
    ['Condition holds now', p.holding ? 'yes' : 'no'],
    ['Weeks held', p.holdWeeks > 0 ? `${String(p.weeks)} / ${String(p.holdWeeks)}` : 'wins on success'],
    ['Opens in era', String(p.minEra)],
  ];
  if (reach) rows.push(['Finish', reach.late ? `no: ${reach.why}` : reach.label]);
  const banked = bankedText(p);
  if (banked) rows.push(['Milestones banked', banked]);
  if (p.path === 'marketCap') {
    const v = valuationBreakdown(g.finance);
    if (v) {
      const T = p.bar.effective;
      const need = v.need(T);
      rows.push(['Value now', `${fmtMoney(v.operating)} x${v.sentiment.toFixed(2)} + ${fmtMoney(v.nonOperatingNow)} = ${fmtMoney(v.total)}`]);
      rows.push([`Operating x sentiment for ${fmtMoney(T)}`, `${fmtMoney(need.operatingTimesSentiment)} (now ${fmtMoney(v.operating * v.sentiment)})`]);
    }
  }
  if (p.path === 'dominance') {
    rows.push(...dominanceRows(g));
  }
  if (p.path === 'legacy') {
    const L = legacyLever(g);
    rows.push(['Third-party share', `${fmtPct(L.thirdFrac, 1)}${L.target > 0 ? ` of ${fmtPct(L.target, 0)} needed` : ''}`]);
    if (L.ownApps.length > 0) {
      for (const a of L.ownApps) rows.push([`Own app: ${a.name}`, `${fmtMoney(a.revenue)}/wk on ${a.platformName}`]);
      rows.push(['Raise it', 'Retire your own apps on your platform (Products).']);
    } else {
      rows.push(['Own apps on your platforms', 'none']);
    }
  }
  if (p.ecosystem && p.ecosystem.target > 0) {
    rows.push([
      p.closed
        ? 'Software on your devices'
        : p.integrated
          ? `Rivals + ${fmtPct(p.integrated.firstPartyWeight)} of own apps`
          : 'Rivals on your platforms',
      `${fmtMoney(p.ecosystem.perYear)}/yr of ${fmtMoney(p.ecosystem.target)}/yr`,
    ]);
  }
  if (p.closed) {
    rows.push(['Device share', `${fmtPct(p.closed.current)} of ${fmtPct(p.closed.deviceShare)}`]);
  }
  if (p.integrated) {
    rows.push(['Vertical Integration', `share ${fmtPct(p.integrated.share)}, third-party ${fmtPct(p.integrated.minThirdParty)}`]);
  }
  if (p.moonshot) {
    const s = p.moonshot;
    rows.push(['Moonshot', s.name], ['Research', `${fmtNum(s.done)} of ${fmtNum(s.cost)} (${fmtPct(s.fraction, 1)})`], ['Chance when done', fmtPct(s.chance)]);
    rows.push(['Status', s.cooldownWeeks > 0 ? `failed, retry in ${String(s.cooldownWeeks)} wk` : s.active ? 'researching' : 'not queued']);
    if (s.computeNeed > 0) rows.push(['Compute', `${fmtNum(s.computeHave)} of ${fmtNum(s.computeNeed)} CU`]);
  }
  rows.push(['Blocker', p.blocker ?? 'none']);
  return rows;
}

/**
 * The effective bar after claimed era milestones (M27 §1.1 victoryBars), e.g. "hold 124 weeks, 32 banked"; null with
 * nothing banked.
 */
function bankedText(p: VictoryPathView): string | null {
  if (p.bar.bank <= 0) return null;
  switch (p.path) {
    case 'dominance':
    case 'legacy':
      return `hold ${String(p.bar.effective)} weeks, ${String(p.bar.base - p.bar.effective)} banked`;
    case 'marketCap':
      return `bar ${fmtMoney(p.bar.effective)}, ${fmtPct(p.bar.bank, 0)} banked (was ${fmtMoney(p.bar.base)})`;
    case 'moonshot':
      return `victory moonshot cost ${fmtPct(1 - p.bar.bank, 0)} of normal, ${fmtPct(p.bar.bank, 0)} banked`;
  }
}

/** Compact progress per victory path: bar, percent, and what stands in the way as visible text. */
export function VictoryPanel({ g }: { g: GameState }) {
  const paths = useMemo(() => victoryPaths(g), [g.victory, g.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const reaches = useMemo(() => pathReaches(g, paths), [g.research, g.tick, paths]); // eslint-disable-line react-hooks/exhaustive-deps
  const pressure = useMemo(() => pressureView(g), [g.victory, g.world.era, g.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const simple = useView() === 'simple';
  const era = g.world.era;
  const shown = simple ? [closestPath(paths, era)] : paths;
  return (
    <section className="panel" aria-label="Victory progress" data-tour="victory">
      <h3 className="panel-title" data-tour="victory-panel">{simple ? 'Closest victory path' : 'Victory paths'}</h3>
      {!simple && pressure && (
        <p className="hint" data-testid="victory-pressure">
          {pressure.pressure >= ALERTS.race.pressureChipMin ? <span className="pressure-chip">{pressure.text}</span> : pressure.text}
        </p>
      )}
      {shown.map((p) => {
        const label = PATH_LABEL[p.path];
        const reach = reaches[p.path];
        return (
          <div className={`victory-row${reach?.late ? ' is-late' : ''}`} key={p.path} data-path={p.path}>
            <div className="kv">
              <span>{label}</span>
              <Tooltip content={<Breakdown rows={rowsOf(p, g, reach)} total={p.path === 'moonshot' ? ['Progress', 'research done, then one roll'] : ['Weighting', '80% metric, 20% weeks held']} />}>
                <span className="num">
                  {p.minEra > g.world.era ? (
                    <span data-testid={`victory-opens-${p.path}`}>opens in era {p.minEra}</span>
                  ) : (
                    <>
                      <progress max={1} value={p.progress} aria-label={`${label} progress`} /> {fmtPct(p.progress)}
                      {p.holding ? ' (holding)' : ''}
                    </>
                  )}
                  <span className="sr-only">{`. ${label} detail: ${reach?.late ? "can't finish in time. " : ''}${p.blocker ?? 'conditions met'}. Press Enter for the breakdown.`}</span>
                </span>
              </Tooltip>
            </div>
            {reach && (
              <div className={`victory-reach${reach.late ? ' is-warn' : ''}`} data-testid={`victory-reach-${p.path}`}>
                {reach.late ? "Can't finish in time: " : 'Finish: '}
                {reach.label}
                {reach.late ? `. ${reach.why}` : ''}
              </div>
            )}
            {!simple && p.blocker && (
              <div className="victory-now" data-testid={`victory-blocker-${p.path}`}>
                {p.blocker}
              </div>
            )}
            {!simple && p.blocker && p.path !== 'moonshot' && p.minEra <= g.world.era && (
              <div className="victory-now muted" data-testid={`victory-why-${p.path}`}>
                {`The bar is ${fmtPct(p.progress, 0)}: 80% how close the condition is, 20% weeks held${p.holdWeeks > 0 ? ` (${String(p.weeks)} of ${String(p.holdWeeks)})` : ''}. The line above is what is missing right now.`}
              </div>
            )}
            {!simple && p.bar.bank > 0 && (
              <div className="victory-now" data-testid={`victory-banked-${p.path}`}>
                Banked: {bankedText(p)}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
