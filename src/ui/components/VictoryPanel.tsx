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

function rowsOf(p: VictoryPathView, g: GameState, reach: PathReach | undefined): [string, string][] {
  const rows: [string, string][] = [
    ['Progress', fmtPct(p.progress, 1)],
    ['Condition holds now', p.holding ? 'yes' : 'no'],
    ['Weeks held', p.holdWeeks > 0 ? `${String(p.weeks)} / ${String(p.holdWeeks)}` : 'wins on success'],
    ['Opens in era', String(p.minEra)],
  ];
  if (reach) rows.push(['Can it finish before the run ends?', reach.late ? `no: ${reach.why}` : `${reach.label}. ${reach.why}`]);
  const banked = bankedText(p);
  if (banked) rows.push(['Milestones banked', banked]);
  if (p.path === 'marketCap') {
    const v = valuationBreakdown(g.finance);
    if (v) {
      const T = p.bar.effective;
      const need = v.need(T);
      rows.push(['Company value now', `${fmtMoney(v.operating)} operating x${v.sentiment.toFixed(2)} sentiment + ${fmtMoney(v.nonOperatingNow)} cash, stakes and debt = ${fmtMoney(v.total)}${g.finance.public ? '' : ' (private: cash counts 1x until you list)'}`]);
      rows.push([
        `Operating x sentiment needed for ${fmtMoney(T)} at today's cash`,
        `${fmtMoney(need.operatingTimesSentiment)} (now ${fmtMoney(v.operating * v.sentiment)}): ${fmtMoney(need.operating)} operating value at today's sentiment`,
      ]);
    }
  }
  if (p.path === 'dominance') {
    rows.push(...dominanceRows(g));
  }
  if (p.path === 'legacy') {
    const L = legacyLever(g);
    rows.push(['Third-party share now', `${fmtPct(L.thirdFrac, 1)}${L.target > 0 ? ` of ${fmtPct(L.target, 0)} needed` : ''} (other companies' revenue on your platforms / all revenue on your platforms)`]);
    if (L.ownApps.length > 0) {
      for (const a of L.ownApps) rows.push([`Your own app on your platform: ${a.name}`, `${fmtMoney(a.revenue)}/wk on ${a.platformName}, counts against third-party share`]);
      rows.push(['How to raise it', 'Retire your own apps that run on your own platform (Products, Retire): their revenue leaves the total and third-party share rises. Other companies keep theirs.']);
    } else {
      rows.push(['Your own apps on your platforms', 'none: third-party share rises only by attracting more outside products']);
    }
  }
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
  return (
    <section className="panel" aria-label="Victory progress" data-tour="victory">
      <h3 className="panel-title">Victory paths</h3>
      {pressure && (
        <p className="hint" data-testid="victory-pressure">
          {pressure.pressure >= ALERTS.race.pressureChipMin ? <span className="pressure-chip">{pressure.text}</span> : pressure.text}
        </p>
      )}
      {paths.map((p) => {
        const label = PATH_LABEL[p.path];
        const reach = reaches[p.path];
        return (
          <div className={`victory-row${reach?.late ? ' is-late' : ''}`} key={p.path} data-path={p.path}>
            <div className="kv">
              <span>{label}</span>
              <Tooltip content={<Breakdown rows={rowsOf(p, g, reach)} total={p.path === 'moonshot' ? ['Progress', 'research done, then one roll'] : ['Weighting', '80% metric, 20% weeks held']} />}>
                <span className="num">
                  <progress max={1} value={p.progress} aria-label={`${label} progress`} /> {fmtPct(p.progress)}
                  {p.holding ? ' (holding)' : ''}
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
            {p.blocker && (
              <div className="victory-now" data-testid={`victory-blocker-${p.path}`}>
                {p.blocker}
              </div>
            )}
            {p.bar.bank > 0 && (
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
