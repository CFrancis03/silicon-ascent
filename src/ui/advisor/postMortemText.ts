import type { DeathCause } from '../../sim';

export const CAUSE_NAME: Record<DeathCause['cause'], string> = {
  payroll: 'Too many people for the money',
  'no-product': 'Nothing to sell',
  office: 'Office too big for the team',
  marketing: 'Marketing outran sales',
  debt: 'Loan payments',
  'revenue-drop': 'Revenue fell away',
  'era-costs': 'Era pay rise',
  'one-off': 'One-off shocks',
};

/** The "Next run" line: names the advisor item that would have flagged it. */
export const NEXT_RUN: Record<DeathCause['cause'], string> = {
  payroll: 'Hire slower. The advisor flags payroll above revenue.',
  'no-product': 'Ship a first product in your first half year.',
  office: 'Move down a size when the office is half empty.',
  marketing: 'Keep marketing near a quarter of what a product earns.',
  debt: 'Borrow only when revenue covers the payments.',
  'revenue-drop': 'Update products before they age and rivals catch up.',
  'era-costs': 'Build a cash cushion before the next era raises pay.',
  'one-off': 'Keep cash for shocks: events, severance and deals.',
};

