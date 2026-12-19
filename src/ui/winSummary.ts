import { BALANCE } from '../data/balance';
import { gameData } from '../data';
import type { GameState, VictoryPath } from '../sim';
import { fmtMoney, fmtNum } from './format';
import { effectiveBars } from './components/victoryRule';
import { eraName } from './era';

const V = BALANCE.victory;

/**
 * What the win required, in one plain sentence (numbers from BALANCE.victory; with `g`, the run's effective holds and
 * Market Cap bar after banked milestones, M27 §1.1).
 */
export function winRule(path: VictoryPath, g?: GameState): string {
  const e = effectiveBars(g);
  switch (path) {
    case 'marketCap':
      return `Held a company value of ${fmtMoney(e.marketCapThreshold)} while public for ${String(V.marketCap.holdWeeks)} weeks.`;
    case 'dominance':
      return `Led ${String(V.dominance.segments)} market segments with at least ${fmtNum(e.dominanceShare * 100, 0)}% share until the hold clock reached ${String(e.dominanceHold)} weeks.`;
    case 'moonshot':
      return 'Completed a victory moonshot, the biggest research bet in the tech tree.';
    case 'legacy':
      return `Kept your platform on top and other companies building on it for ${String(e.legacyHold)} weeks.`;
  }
}

/** Key figures for the win: date, era, and the numbers that mattered for the path. */
export function winFigures(g: GameState, path: VictoryPath): [string, string, string][] {
  const st = g.victory.stats;
  const rows: [string, string, string][] = [
    ['Era', `${String(g.world.era)}: ${eraName(g.world.era)}`, 'The tech era the world was in when the run ended.'],
  ];
  if (path === 'marketCap') rows.push(['Peak company value', fmtMoney(st.peakValuation), 'Highest company valuation during the run.']);
  if (path === 'dominance') rows.push(['Segments led at once (peak)', String(st.peakDominated), 'Most market segments you led at the same time.']);
  if (path === 'moonshot') rows.push(['Victory moonshot', moonshotVictoryName(g) ?? 'unknown', 'The moonshot whose success ended the run.']);
  if (path === 'moonshot') rows.push(['Moonshots completed', String(st.moonshotsCompleted), 'Moonshot technologies you own.']);
  if (path === 'legacy') {
    rows.push(['Peak platform share', `${fmtNum(st.peakLegacyShare * 100, 0)}%`, 'Your highest share of the revenue of products running on platforms.']);
    rows.push(['Third-party revenue on your platforms', `${fmtMoney(g.victory.ecosystemEma * BALANCE.time.weeksPerYear)} a year`, 'Revenue other companies earn on your platforms (weekly average x 52).']);
  }
  return rows;
}

/** The victory moonshot that won the run ("Artificial General Intelligence"), or null when the run was won another way. */
export function moonshotVictoryName(g: GameState): string | null {
  const key = g.research.victoryMoonshot;
  if (key === null) return null;
  return gameData.techTree.find((n) => n.moonshot?.victory === key)?.name ?? key;
}
