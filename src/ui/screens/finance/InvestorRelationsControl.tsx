// M30 L3 investor relations (docs/specs/design-m30-a.md §2): a minimal budget control on the Public stock panel.
// Display and dispatch only; every figure comes from the sim's `investorRelationsView` and `irTarget`.
import { useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { investorRelationsView, irAdjOf, irTarget } from '../../../sim';
import type { GameState } from '../../../sim';
import { fmtMoney, fmtPct } from '../../format';
import { useGameStore } from '../../store';

export function InvestorRelationsControl({ g }: { g: GameState }) {
  const dispatch = useGameStore((st) => st.dispatch);
  const v = investorRelationsView(g);
  const [frac, setFrac] = useState(v.maxWeekly > 0 ? Math.min(1, v.weekly / v.maxWeekly) : 0);
  const K = BALANCE.finance.investorRelations;
  const weekly = Math.round(v.maxWeekly * frac);
  const settles = irAdjOf(irTarget(weekly, g.finance.revenueEma, K), K) - 1;
  return (
    <div data-testid="ir-control">
      <label>
        Investor relations <strong className="num">{fmtMoney(weekly)}/wk</strong> (now {fmtMoney(v.weekly)}/wk, at most {fmtMoney(v.maxWeekly)}/wk)
        <input type="range" min={0} max={1} step={0.05} value={frac} onChange={(ev) => setFrac(Number(ev.target.value))} aria-label="Investor relations budget" />
      </label>
      <p className="hint">
        Valuation multiple +{fmtPct(v.lift, 1)} now; this budget settles at +{fmtPct(settles, 1)} in about a year (at most +{fmtPct(v.maxLift, 0)}). Paid from cash every week; the lift fades if you stop.
      </p>
      <button type="button" disabled={!v.available || weekly === Math.round(v.weekly)} onClick={() => dispatch({ type: 'setInvestorRelations', weekly })}>
        Set investor relations budget
      </button>
    </div>
  );
}
