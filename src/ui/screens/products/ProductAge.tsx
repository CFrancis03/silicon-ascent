// M39 B (m39-living-market.md §B UI): a live product's age against the state of the art and its three answers.
// Reads `productAge` and dispatches `setMilk` / `remaster` only; the sequel opens the designer like "New version".
import { BALANCE } from '../../../data/balance';
import { productAge, productAgeText } from '../../../sim';
import type { GameState } from '../../../sim';
import { ConfirmButton } from '../../components/Confirm';
import { fmtNum } from '../../format';
import { useGameStore } from '../../store';
import { useProductsUi } from './uiStore';

const P = BALANCE.products;

export function ProductAge({ game, productId }: { game: GameState; productId: string }) {
  const dispatch = useGameStore((s) => s.dispatch);
  const openDesigner = useProductsUi((s) => s.openDesigner);
  const a = productAge(game, productId);
  if (!a) return null;
  const r = a.remaster;
  return (
    <section aria-label="Product age" data-testid="product-age">
      <h4 className="panel-title">Age</h4>
      <p className="hint">
        {productAgeText(a)}
        {a.outdated && <strong className="is-warn"> Outdated.</strong>}
      </p>
      <div className="action-row">
        <ConfirmButton
          label={a.milk ? 'Stop milking' : 'Milk'}
          disabled={!a.milk && a.milkBlocked !== null}
          reason={a.milkBlocked ?? undefined}
          cost={
            a.milk ? (
              <>Updates stay locked for {String(P.milk.exitWeeks)} more weeks.</>
            ) : (
              <>
                No marketing, upkeep or updates. It goes stale {String(P.milk.freshMult)}x and loses users {String(P.milk.churnMult)}x as fast.
              </>
            )
          }
          onConfirm={() => dispatch({ type: 'setMilk', productId, on: !a.milk })}
        />
        <ConfirmButton
          label="Remaster"
          disabled={r.error !== null}
          reason={r.error ?? undefined}
          cost={
            <>
              Newest parts for {fmtNum(r.work)} dev points of your team&apos;s time. Users kept; quality stays at most its target; {String(P.remaster.debtMult)}x tech debt.
            </>
          }
          onConfirm={() => dispatch({ type: 'remaster', productId, componentIds: r.componentIds })}
        />
        <button type="button" onClick={() => openDesigner(productId)}>
          Sequel...
        </button>
      </div>
    </section>
  );
}
