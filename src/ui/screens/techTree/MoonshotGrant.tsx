// M39 E2 moonshot grant (m39-living-market.md §E2): buy moonshot progress with cash at a poor rate. Shown on a
// moonshot's side panel from era research.grant.minEra on. Reads `grantQuote` and dispatches `fundMoonshot` only.
import { BALANCE } from '../../../data/balance';
import { grantQuote } from '../../../sim';
import type { GameState } from '../../../sim';
import { Breakdown, Tooltip } from '../../components/Tooltip';
import { fmtMoney, fmtNum } from '../../format';
import { useGameStore } from '../../store';

const G = BALANCE.research.grant;
/** The small grant button buys this share of the moonshot's cost (display choice, not a rule). */
const STEP_FRAC = 0.1;

export function MoonshotGrant({ game, id }: { game: GameState; id: string }) {
  const dispatch = useGameStore((s) => s.dispatch);
  if (game.world.era < G.minEra) return null;
  const q = grantQuote(game, id);
  const step = Math.min(q.maxAmount, STEP_FRAC * q.cost * q.pricePerRp);
  const pct = (x: number): string => `${String(Math.round(x * 100))}%`;
  const cash = game.company.cash;
  return (
    <div className="tt-grant" data-testid="moonshot-grant">
      <h4 className="panel-sub">Moonshot grant</h4>
      <div className="kv">
        <span>Price</span>
        <Tooltip
          content={
            <Breakdown
              rows={[
                [`${String(G.premium)}x the outside-lab price`, `${fmtMoney(q.payTerm)} / RP`],
                [`${pct(G.valueFrac)} of company value / cost`, `${fmtMoney(q.valueTerm)} / RP`],
              ]}
              total={['Price (the higher)', `${fmtMoney(q.pricePerRp)} / RP`]}
            />
          }
        >
          <span className="num">{fmtMoney(q.pricePerRp)} / RP</span>
        </Tooltip>
      </div>
      <div className="kv">
        <span>Granted</span>
        <span className="num">
          {fmtNum(q.granted, 0)} of {fmtNum(q.capRp, 0)} RP ({pct(G.maxFrac)} of the cost at most)
        </span>
      </div>
      {q.reason !== null ? (
        <p className="muted">{q.reason}</p>
      ) : (
        <div className="action-row">
          <button type="button" disabled={step <= 0 || step > cash} onClick={() => dispatch({ type: 'fundMoonshot', nodeId: id, amount: step })}>
            Fund {fmtNum((step / q.pricePerRp / Math.max(1, q.cost)) * 100, 0)}% ({fmtMoney(step)})
          </button>
          <button type="button" disabled={q.maxAmount > cash} onClick={() => dispatch({ type: 'fundMoonshot', nodeId: id, amount: q.maxAmount })}>
            Fund the rest ({fmtMoney(q.maxAmount)})
          </button>
        </div>
      )}
      <p className="muted">The success roll is unchanged.</p>
    </div>
  );
}
