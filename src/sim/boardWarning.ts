// Board warning (docs/specs/finance.md §3 7g′): an early, display-only warning before the board can fire the
// founder (pressure at the max while equity is under controlEquity). Pure read of GameState: no state, no rule.
import { ALERTS, BALANCE } from '../data/balance';
import type { AlertKnobs } from '../data/balance';
import { hasBoard } from './finance';
import type { Alert } from './selectors';
import type { Balance, DeepReadonly, GameState } from './types';

/** near: inside the margin above the control line; under: below it; danger: below it with pressure rising high. */
export type BoardWarningKind = 'near' | 'under' | 'danger';

export interface BoardWarning {
  kind: BoardWarningKind;
  equity: number;
  controlEquity: number;
  pressure: number;
  maxPressure: number;
  isPublic: boolean;
  /** Public and under the line: share of market cap a buyback needs to bring equity back to controlEquity. */
  buybackToControl: number | null;
  /** Dashboard alert (id 'board-control'). */
  alert: Alert;
}

const PCT = 100;
const pct = (x: number, digits: number): string => `${(PCT * x).toFixed(digits).replace(/\.0+$/, '')}%`;

/** The warning, or null when the founder is safely in control or there is no board (finance.md §3 7g′). */
export function boardWarning(
  state: GameState,
  balance: DeepReadonly<Balance> = BALANCE,
  knobs: DeepReadonly<Pick<AlertKnobs, 'board'>> = ALERTS,
): BoardWarning | null {
  const B = balance.finance;
  const K = knobs.board;
  const f = state.finance;
  if (!hasBoard(f)) return null;
  const e = f.founderEquity;
  const c = B.controlEquity;
  if (e >= c + K.equityMargin) return null;
  const p = f.boardPressure;
  const max = B.maxPressure;
  const isPublic = f.public !== null;
  const kind: BoardWarningKind = e >= c ? 'near' : p >= K.dangerPressure ? 'danger' : 'under';
  // Buyback rule (financeActions.buyback): e' = e × cap / (cap − a), solved for e' = c gives a / cap = 1 − e / c.
  const buybackToControl = isPublic && e < c ? 1 - e / c : null;

  const eTxt = pct(e, 1);
  const cTxt = pct(c, 1);
  const pTxt = p.toFixed(0);
  const maxTxt = String(max);
  const runway = `keep runway above ${String(B.lowRunwayWeeks)} weeks`;
  const levers: string[] = [];
  if (isPublic) {
    const cap = `up to ${pct(B.maxBuybackFrac, 1)} per quarter`;
    levers.push(buybackToControl === null ? `buy back shares (${cap})` : `buy back shares (${cap}; about ${pct(buybackToControl, 1)} of market cap restores control)`);
    levers.push('pay cash, not stock, for acquisitions');
  } else {
    levers.push('avoid more funding rounds (an IPO also sells shares)');
  }
  if (kind !== 'near') {
    levers.push(isPublic ? 'beat earnings expectations' : 'hit investor revenue targets');
    levers.push(runway);
  }
  const fix = `Fix: ${levers.join('; ')}.`;

  const head =
    kind === 'near'
      ? `Board control: you own ${eTxt}, close to the ${cTxt} control line. Below it, a board at full pressure (${maxTxt}) can fire you.`
      : kind === 'under'
        ? `The board can fire you: you own ${eTxt}, under the ${cTxt} control line. Pressure is ${pTxt} of ${maxTxt}; at ${maxTxt} the run ends.`
        : `The board is close to firing you: pressure ${pTxt} of ${maxTxt} (ultimatum at ${String(B.ultimatumAt)}), and you own ${eTxt}, under the ${cTxt} control line.`;

  return {
    kind,
    equity: e,
    controlEquity: c,
    pressure: p,
    maxPressure: max,
    isPublic,
    buybackToControl,
    alert: { id: 'board-control', level: kind === 'danger' ? 'bad' : 'warn', text: `${head} ${fix}` },
  };
}
