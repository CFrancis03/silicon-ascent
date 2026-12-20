// Action audit: every sim `Action` type must have a UI dispatcher (or an explicit reason it does not).
import { describe, expect, it } from 'vitest';
import { ACTION_TYPES } from '../sim';
import type { ActionType } from '../sim';

const sources = import.meta.glob<string>('/src/ui/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
const uiSources = Object.entries(sources).filter(([path]) => !/\.test\.tsx?$/.test(path));

/** Where each action is dispatched from. `null` entry point = intentionally no UI, with the reason. */
export const ACTION_ENTRY_POINTS: Record<ActionType, { entry: string; file: string } | { entry: null; reason: string }> = {
  noop: { entry: null, reason: 'Placeholder for bots and tests; has no player meaning.' },
  setCompanyName: { entry: 'People > Company > Rename', file: 'screens/People.tsx' },
  hire: { entry: 'People > Candidates > Hire', file: 'screens/People.tsx' },
  fire: { entry: 'People > Staff > select rows > Fire', file: 'screens/people/BulkBar.tsx' },
  setSalary: { entry: 'People > Staff > Salary Set / bulk Raise / Reset to market', file: 'screens/people/StaffCells.tsx' },
  setCrunch: { entry: 'People > Staff > Crunch / Crunch everyone / bulk Crunch on-off', file: 'screens/People.tsx' },
  assign: { entry: 'People > Staff > Assignment; Products > detail > Team', file: 'screens/people/StaffCells.tsx' },
  assignMany: { entry: 'People > Staff > select rows > Set focus; Research push', file: 'screens/people/bulkActions.ts' },
  setDebtPaydown: { entry: 'Finance > Tech debt', file: 'screens/finance/OperationsPanels.tsx' },
  moveOffice: { entry: 'People > Office', file: 'screens/people/OfficePanel.tsx' },
  buyCompute: { entry: 'Finance > Compute > Buy compute', file: 'screens/finance/OperationsPanels.tsx' },
  setRentedCompute: { entry: 'Finance > Compute > Set rented units', file: 'screens/finance/OperationsPanels.tsx' },
  setContract: { entry: 'Finance > Fulfilment contracts > Set contract', file: 'screens/finance/OperationsPanels.tsx' },
  queueResearch: { entry: 'Tech Tree > side panel / queue', file: 'screens/techTree/SidePanel.tsx' },
  dequeueResearch: { entry: 'Tech Tree > queue', file: 'screens/techTree/QueuePanel.tsx' },
  designProduct: { entry: 'Products > New product', file: 'screens/products/Designer.tsx' },
  editDesign: { entry: 'Products > detail > Edit design (in development)', file: 'screens/products/ProductDetail.tsx' },
  setDevMode: { entry: 'Products > detail > Development mode', file: 'screens/products/ProductDetail.tsx' },
  setPrice: { entry: 'Products > detail > Price', file: 'screens/products/ProductDetail.tsx' },
  setMarketing: { entry: 'Products > detail > Marketing', file: 'screens/products/ProductDetail.tsx' },
  releaseUpdate: { entry: 'Products > detail > Release update', file: 'screens/products/ProductDetail.tsx' },
  newVersion: { entry: 'Products > detail > New version...', file: 'screens/products/Designer.tsx' },
  portProduct: { entry: 'Products > detail > Port to host', file: 'screens/products/ProductDetail.tsx' },
  retireProduct: { entry: 'Products > detail > Retire / Cancel development', file: 'screens/products/ProductDetail.tsx' },
  poachFromRival: { entry: 'Rivals > detail > Poach staff', file: 'screens/Rivals.tsx' },
  respondToOffer: { entry: 'Rival offer modal', file: 'components/OfferBanner.tsx' },
  resolveEvent: { entry: 'Event modal', file: 'components/EventModal.tsx' },
  requestTermSheet: { entry: 'Finance > Funding', file: 'screens/Finance.tsx' },
  acceptTermSheet: { entry: 'Finance > Funding > Term sheet', file: 'screens/Finance.tsx' },
  declineTermSheet: { entry: 'Finance > Funding > Term sheet', file: 'screens/Finance.tsx' },
  ipo: { entry: 'Finance > Go public', file: 'screens/Finance.tsx' },
  takeLoan: { entry: 'Finance > Loans', file: 'screens/Finance.tsx' },
  repayLoan: { entry: 'Finance > Loans > Repay all', file: 'screens/Finance.tsx' },
  buyback: { entry: 'Finance > Public stock', file: 'screens/Finance.tsx' },
  acquireRival: { entry: 'Finance > M&A', file: 'screens/finance/RivalDeals.tsx' },
  buyStartup: { entry: 'Finance > M&A > Startups', file: 'screens/Finance.tsx' },
  endIntegration: { entry: 'Finance > M&A > Integrated teams', file: 'screens/Finance.tsx' },
  solicitBuyout: { entry: 'Finance > M&A > Sell the company', file: 'screens/Finance.tsx' },
  acceptBuyout: { entry: 'Finance > M&A > Sell the company', file: 'screens/Finance.tsx' },
  buyStake: { entry: 'Rivals > detail > Strategic stake > Buy', file: 'screens/StakePanel.tsx' },
  sellStake: { entry: 'Rivals > detail > Strategic stake > Sell stake', file: 'screens/StakePanel.tsx' },
  claimMilestone: { entry: 'Dashboard > Next goals > Claim era N', file: 'components/MilestoneCards.tsx' },
  setStaffPolicy: { entry: 'People > Standing policies', file: 'screens/people/PolicyPanel.tsx' },
  retire: { entry: 'Dashboard > How to win > Retire now', file: 'components/VictoryGuide.tsx' },
  setInvestorRelations: { entry: 'Finance > Public stock > Investor relations', file: 'screens/finance/InvestorRelationsControl.tsx' },
  setContractResearch: { entry: 'Finance > Contract research > Set budget', file: 'screens/finance/OperationsPanels.tsx' },
  startRecruitingDrive: { entry: 'People > Recruiting drive > Start', file: 'screens/people/RecruitingDrive.tsx' },
  fundMoonshot: { entry: 'Tech Tree > side panel > Moonshot grant', file: 'screens/techTree/MoonshotGrant.tsx' },
  setMilk: { entry: 'Products > detail > Age > Milk / Stop milking', file: 'screens/products/ProductAge.tsx' },
  remaster: { entry: 'Products > detail > Age > Remaster', file: 'screens/products/ProductAge.tsx' },
};

describe('action audit', () => {
  it('lists every action type exactly once', () => {
    expect(Object.keys(ACTION_ENTRY_POINTS).sort()).toEqual([...ACTION_TYPES].sort());
  });

  for (const type of ACTION_TYPES) {
    it(`${type} has a UI dispatcher or a documented reason`, () => {
      const row = ACTION_ENTRY_POINTS[type];
      if (row.entry === null) {
        expect(row.reason.length).toBeGreaterThan(10);
        return;
      }
      const literal = new RegExp(`type:\\s*'${type}'`);
      const file = uiSources.find(([path]) => path.endsWith(`/src/ui/${row.file}`));
      expect(file, `${row.file} should exist`).toBeDefined();
      expect(literal.test(file?.[1] ?? ''), `${row.file} should dispatch ${type}`).toBe(true);
    });
  }
});
