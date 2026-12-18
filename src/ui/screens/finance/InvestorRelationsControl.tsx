// M30 L3 investor relations (docs/specs/design-m30-a.md §2): a minimal budget control on the Public stock panel.
// Display and dispatch only; every figure comes from the sim's `investorRelationsView` and `irTarget`.
import { useState } from 'react';
import { BALANCE } from '../../../data/balance';
import { investorRelationsView, irAdjOf, irTarget } from '../../../sim';
import type { GameState } from '../../../sim';
import { fmtMoney, fmtPct } from '../../format';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { useGameStore } from '../../store';

export function InvestorRelationsControl({ g }: { g: GameState }) {
  const dispatch = useGameStore((st) => st.dispatch);
  const v = investorRelationsView(g);
  const [frac, setFrac] = useState(v.maxWeekly > 0 ? Math.min(1, v.weekly / v.maxWeekly) : 0);
  const K = BALANCE.finance.investorRelations;
  const weekly = Math.round(v.maxWeekly * frac);
  const settles = irAdjOf(irTarget(weekly, g.finance.revenueEma, K), K) - 1;
  const level = Math.round(v.level * 100);
  const settleLevel = irTarget(weekly, g.finance.revenueEma, K);
  const revFrac = g.finance.revenueEma > 0 ? weekly / g.finance.revenueEma : 0;
  const fadeWeeks = Math.round(Math.log(2) / Math.max(1e-9, -Math.log(1 - K.decay)));
  return (
    <div data-testid="ir-control">
      <label>
        Investor relations{' '}
        <Tooltip
          content={
            <Breakdown
              rows={[
                ['Budget this week', fmtMoney(weekly)],
                ['As a share of weekly revenue', fmtPct(revFrac, 1)],
                [`Level it settles at (1 - e^-(share / ${fmtPct(K.refFrac, 0)}))`, fmtPct(settleLevel, 0)],
                ['Level now', `${String(level)}%`],
                ['Maximum lift on the valuation multiple', `+${fmtPct(K.maxLift, 0)}`],
              ]}
              total={['Lift once settled', `+${fmtPct(settles, 1)}`]}
            />
          }
        >
          <strong className="num">{fmtMoney(weekly)}/wk</strong>
        </Tooltip>{' '}
        (now {fmtMoney(v.weekly)}/wk, at most {fmtMoney(v.maxWeekly)}/wk)
        <input type="range" min={0} max={1} step={0.05} value={frac} onChange={(ev) => setFrac(Number(ev.target.value))} aria-label="Investor relations budget" />
      </label>
      <p className="hint" data-testid="ir-summary">
        Level {String(level)}%: valuation multiple +{fmtPct(v.lift, 1)} now. This budget costs {fmtMoney(weekly)} a week ({fmtMoney(weekly * 52)} a year) and settles
        at +{fmtPct(settles, 1)} in about a year (at most +{fmtPct(v.maxLift, 0)}). Each extra dollar buys less. Stop paying and the lift halves about every{' '}
        {String(fadeWeeks)} weeks.
      </p>
      <button type="button" disabled={!v.available || weekly === Math.round(v.weekly)} onClick={() => dispatch({ type: 'setInvestorRelations', weekly })}>
        Set investor relations budget
      </button>
    </div>
  );
}
