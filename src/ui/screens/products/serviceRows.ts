// M39 C (m39-living-market.md §C UI): one served product's cogs split, as tooltip rows. The figures come from the
// sim's `productService`; rows add up to the product's cogs.
import type { ProductService } from '../../../sim';
import { fmtMoneyExact, fmtPct } from '../../format';

/** `sign` prefixes each label ('- ' where the rows are subtracted from revenue). */
export function serviceRows(s: ProductService, sign = ''): [string, string][] {
  return [
    [`${sign}Service base (${fmtPct(s.baseRate)} of revenue)`, fmtMoneyExact(s.base)],
    [`${sign}Outsourced support (team covers ${fmtPct(s.covered)} of users)`, fmtMoneyExact(s.outsourced)],
    ...(s.fees > 0 ? ([[`${sign}Platform fees`, fmtMoneyExact(s.fees)]] as [string, string][]) : []),
  ];
}
