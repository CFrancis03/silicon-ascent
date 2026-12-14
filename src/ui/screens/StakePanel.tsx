// Strategic stakes in a rival (midlate-game.md §1.2, §1.8): buy a slice with the price and its premium breakdown,
// the board seat, and what it does to your company value; sell the whole stake. Reuses the confirm pattern of the
// acquisition rows (RivalDeals).
import { useMemo, useState } from 'react';
import { BALANCE, DIFFICULTY } from '../../data/balance';
import { hasBoardSeat, makeContext, stakeQuote, stakeSaleQuote } from '../../sim';
import type { GameState, RivalView } from '../../sim';
import { ConfirmButton } from '../components/Confirm';
import { Breakdown, Tooltip } from '../components/Tooltip';
import { fmtMoney, fmtMoneyExact, fmtPct } from '../format';
import { useGameStore } from '../store';

const S = BALANCE.finance.mna.stakes;

/** Slice sizes still open (whole steps up to the cap), smallest first. */
function slices(room: number): number[] {
  const out: number[] = [];
  const n = Math.round(room / S.step);
  for (let k = 1; k <= n; k++) out.push(Math.round(k * S.step * 1e9) / 1e9);
  return out;
}

export function StakePanel({ game, r }: { game: GameState; r: RivalView }) {
  const ctx = useMemo(() => ({ data: makeContext(game).data, balance: BALANCE, diff: DIFFICULTY[game.difficulty] }), [game.difficulty]); // eslint-disable-line react-hooks/exhaustive-deps
  const dispatch = useGameStore((s) => s.dispatch);
  const [frac, setFrac] = useState<number>(S.step);
  const probe = stakeQuote(game, r.id, S.step, ctx);
  if (!probe) return null;
  const options = slices(probe.room);
  const pick = options.includes(frac) ? frac : (options[0] ?? S.step);
  const q = stakeQuote(game, r.id, pick, ctx) ?? probe;
  const sale = stakeSaleQuote(game, r.id, ctx);
  const seatNew = q.seat && q.held < S.seatAt - 1e-9;
  return (
    <section className="panel" aria-label="Strategic stake" data-testid="stake-panel">
      <h3 className="panel-title">Strategic stake</h3>
      <p className="hint">
        Buy up to {fmtPct(S.max, 0)} of {r.name} from its shareholders, in {fmtPct(S.step, 0)} slices. Its cash does not change. The stake counts in your company value with your cash (above a year of revenue,
        idle cash and stakes count {fmtPct(BALANCE.finance.excessCashWeight, 0)} once you are public) and moves with theirs; from {fmtPct(S.seatAt, 0)} you get a board seat that keeps their grudge at or below {S.seatGrudgeCap} (it does not calm front-runner pressure).
      </p>
      {q.held > 0 && (
        <p className="hint" data-testid="stake-held">
          You hold {fmtPct(q.held, 0)}{hasBoardSeat(game, r.id, BALANCE) ? ' and a board seat' : ''}: worth {fmtMoney(q.held * q.valuation)} at their value (paid {fmtMoney(sale?.cost ?? 0)}).
        </p>
      )}
      {options.length > 0 && (
        <div className="action-row">
          <label>
            Buy{' '}
            <select value={pick} onChange={(e) => setFrac(Number(e.target.value))} aria-label="Stake to buy">
              {options.map((x) => (
                <option key={x} value={x}>
                  {fmtPct(x, 0)}
                </option>
              ))}
            </select>
          </label>
          <Tooltip
            content={
              <Breakdown
                rows={[
                  ['Their value', fmtMoneyExact(q.valuation)],
                  [`x ${fmtPct(pick, 0)} stake`, fmtMoneyExact(pick * q.valuation)],
                  ['Stake premium', fmtPct(S.premium, 0)],
                  [`Grudge premium (their grudge ${r.grudge.toFixed(0)} of ${String(BALANCE.rivals.grudgeMax)})`, fmtPct(q.grudgePremium, 1)],
                ]}
                total={['Price', fmtMoneyExact(q.price)]}
              />
            }
          >
            <span className="num" data-testid="stake-price">
              {fmtMoney(q.price)} (premium {fmtPct(q.premium, 1)})
            </span>
          </Tooltip>
          <ConfirmButton
            label={`Buy ${fmtPct(pick, 0)}`}
            disabled={q.blocked !== null}
            reason={q.blocked}
            cost={
              <span data-testid="stake-confirm">
                Pay {fmtMoneyExact(q.price)} for {fmtPct(pick, 0)} of {r.name} (you will hold {fmtPct(q.after, 0)}){seatNew ? ' and take a board seat' : ''}. Company value {fmtMoney(q.valueNow)} now, about{' '}
                {fmtMoney(q.valueAfter)} after (the stake joins your cash at their value; the premium is the cost).
              </span>
            }
            onConfirm={() => dispatch({ type: 'buyStake', rivalId: r.id, frac: pick })}
          />
        </div>
      )}
      {q.blocked !== null && <p className="hint is-warn">{q.blocked}</p>}
      {sale && (
        <div className="action-row">
          <ConfirmButton
            label="Sell stake"
            disabled={sale.blocked !== null}
            reason={sale.blocked}
            cost={
              <span>
                Sell your {fmtPct(sale.frac, 0)} for {fmtMoneyExact(sale.proceeds)} ({fmtPct(S.sellDiscount, 0)} below their value; you paid {fmtMoney(sale.cost)}).
              </span>
            }
            onConfirm={() => dispatch({ type: 'sellStake', rivalId: r.id })}
          />
        </div>
      )}
    </section>
  );
}
