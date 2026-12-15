import type { HostComparisonRow } from '../../../sim';
import { fmtNum, fmtPct } from '../../format';

/** One line per host for the Port dropdown: base, fee and how much of it is yours. */
export function hostOptionText(h: HostComparisonRow): string {
  return `${h.name} (${h.isYours ? 'you' : h.ownerName}, base ${fmtNum(h.installedBase + h.users)}, fee ${fmtPct(h.feeRate)}, your products ${String(h.hostedYours)}/${String(h.hostedTotal)})`;
}
