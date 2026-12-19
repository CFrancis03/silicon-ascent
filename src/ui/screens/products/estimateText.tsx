// Display text for the price and marketing estimates (M39 #8, #16). Pure: no state, no dispatch.
import type { ReactNode } from 'react';
import { BALANCE } from '../../../data/balance';
import type { MarketingPreview, PriceOutlook } from '../../../sim';
import { fmtMoney, fmtPct, fmtWeeks } from '../../format';

const P = BALANCE.products;

const CLIFF_FRAC = 0.5;

/** M39 #8: the warning shown before a price change whose preview loses more than half of the revenue; null otherwise. */
export function priceCliffText(o: PriceOutlook, users: boolean): ReactNode | null {
  if (o.current.revenue <= 0 || o.typed.revenue >= o.current.revenue * (1 - CLIFF_FRAC)) return null;
  const back = Math.ceil(Math.log(0.1) / Math.log(1 - BALANCE.market.adoptRate));
  return (
    <>
      <strong>This price loses {fmtPct(1 - o.typed.revenue / o.current.revenue)} of revenue.</strong> The preview says {fmtMoney(o.current.revenue)}/wk becomes{' '}
      {fmtMoney(o.typed.revenue)}/wk over the next {String(o.weeks)} wk.{' '}
      {users ? `Reverting is slow: the price is locked for ${String(P.priceCooldown)} wk, then users return at about ${fmtPct(BALANCE.market.adoptRate)} of the gap a week (roughly ${fmtWeeks(back)} to win most of them back).` : `The price is locked for ${String(P.priceCooldown)} wk, so you cannot undo it sooner.`}
    </>
  );
}

/** How the steady-state figure relates to what is earned now, so two estimates on one screen do not read as a contradiction. */
export function marketingContext(m: MarketingPreview, draft: boolean, fmt: (n: number) => string): string {
  if (draft) return ' Steady state after launch buzz fades; the launch quote counts that buzz, so it reads higher at first.';
  if (m.revenueNow > 0 && m.revenueSteady < m.revenueNow * 0.7) return ` Today it earns ${fmt(m.revenueNow)}/wk at awareness ${fmtPct(m.awarenessNow)}, so revenue falls toward this as awareness decays.`;
  if (m.revenueSteady > m.revenueNow * 1.3) return ` Today it earns ${fmt(m.revenueNow)}/wk; revenue climbs toward this as awareness builds.`;
  return '';
}

