// Plain-language descriptions of node effects.
import type { Effect, GameData, ModifierKey } from '../../../sim';

const MODIFIER_LABELS: Partial<Record<ModifierKey, string>> = {
  'rp.hardware': 'Hardware research output',
  'rp.software': 'Software research output',
  'rp.networking': 'Networking research output',
  'rp.data': 'Data/AI research output',
  'rp.design': 'Design research output',
  'rp.all': 'All research output',
  salaryCost: 'Salary cost',
  hiringCost: 'Hiring cost',
  rentCost: 'Office rent',
  moraleTarget: 'Morale target',
  burnoutGain: 'Burnout build-up',
  crunchOutput: 'Crunch output',
  quitChance: 'Quit chance',
  skillGrowth: 'Skill growth',
  managerSpan: 'Manager span',
  candidateSkill: 'Candidate skill',
  computeCost: 'Compute cost',
  opsCapacity: 'Ops capacity',
  researchCost: 'Research cost',
  moonshotCost: 'Moonshot cost',
  breakthroughChance: 'Breakthrough chance',
  observedDiscount: 'Discount on techs rivals own',
  moonshotChance: 'Moonshot success chance',
  researchSlots: 'Research slots',
  outageChance: 'Outage chance',
  breachChance: 'Breach chance',
  privacyRisk: 'Privacy risk',
  fundingValuation: 'Funding valuation',
  interestRate: 'Interest rate',
  boardPressure: 'Board pressure',
  rivalCopySpeed: 'Rival copy speed',
  poachChance: 'Poaching chance',
  devSpeed: 'Development speed',
  techDebtGain: 'Tech debt build-up',
  debtPaydown: 'Debt paydown',
  brooksOverhead: 'Team-size overhead',
  qualityBonus: 'Quality',
  updateCost: 'Update cost',
  computeNeed: 'Compute needed',
  marketingEff: 'Marketing effectiveness',
  salesEff: 'Sales effectiveness',
  unitCost: 'Unit cost',
  priceSensitivity: 'Customer price sensitivity',
  obsolescence: 'Obsolescence rate',
  churn: 'Customer churn',
  networkEffect: 'Network effect',
  platformAttract: 'Platform attraction',
  adRevenue: 'Ad revenue',
  dataGain: 'Data gathered',
  brandConsumer: 'Consumer brand',
  brandEnterprise: 'Enterprise brand',
  platformFee: 'Platform fee share',
};

const humanize = (s: string): string => s.replace(/[_.]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

/** The display name of a modifier key ("Ad revenue"). */
export function modifierName(key: ModifierKey): string {
  return MODIFIER_LABELS[key] ?? humanize(key);
}

export function describeEffect(e: Effect, data: GameData): string {
  switch (e.kind) {
    case 'unlockComponent':
      return `Unlocks component: ${data.components.find((c) => c.id === e.componentId)?.name ?? humanize(e.componentId)}`;
    case 'unlockCategory':
      return `Unlocks product category: ${data.categories.find((c) => c.id === e.categoryId)?.name ?? humanize(e.categoryId)}`;
    case 'unlockBusinessModel':
      return `Unlocks business model: ${humanize(e.model)}`;
    case 'unlockSegment':
      return `Unlocks market segment: ${data.segments.find((s) => s.id === e.segmentId)?.name ?? humanize(e.segmentId)}`;
    case 'unlockFeature':
      return `Unlocks: ${humanize(e.feature)}`;
    case 'modifier': {
      const label = modifierName(e.key);
      if (e.op === 'mul') {
        const pct = Math.round((e.value - 1) * 100);
        return `${label} ${pct >= 0 ? '+' : '-'}${String(Math.abs(pct))}%`;
      }
      const sign = e.value >= 0 ? '+' : '-';
      return `${label} ${sign}${String(Math.abs(e.value))}`;
    }
  }
}

const TYPE_WORDS: readonly string[] = ['doctrine', 'moonshot', 'process'];

/** Whether a node matches a (lower-case, trimmed) query. A query that is a node type word matches that type only. */
export function nodeMatches(text: string, type: string, q: string): boolean {
  return TYPE_WORDS.includes(q) ? type === q : text.includes(q);
}

/** Searchable text of a node (name, discipline, effects). */
export function searchText(name: string, effects: string[], discipline: string, type?: string): string {
  return `${name} ${discipline} ${type ?? ''} ${effects.join(' ')}`.toLowerCase();
}
