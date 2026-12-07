// Badge glyph for a tech-tree node (tech-tree-v2.md section 3.4). Pure; the first matching rule wins.
import type { Discipline, GameData, ModifierKey, TechNode } from '../../../sim';
import type { TechIconId } from '../../../sim/types/content';

const CATEGORY_ICON: Record<string, TechIconId> = {
  kit_computer: 'chip', hobby_software: 'code', pc: 'display', os: 'terminal', dev_tools: 'code', office_suite: 'window',
  business_db: 'database', game: 'gamepad', console: 'gamepad', peripheral: 'keyboard', network_gear: 'network', browser: 'globe',
  search: 'eye', ecommerce: 'coin', smartphone: 'phone', mobile_app: 'phone', app_store: 'puzzle', social_network: 'people',
  ad_network: 'megaphone', saas_app: 'cloud', cloud_infra: 'cloud', foundation_model: 'spark', ai_app: 'brain', robotics: 'robot',
  pda: 'handheld', security_suite: 'shield', wearable: 'watch',
};

const SLOT_ICON: Record<string, TechIconId> = {
  cpu: 'chip', memory: 'memory', storage: 'disk', display: 'display', connectivity: 'antenna', sensors: 'eye', actuator: 'robot',
  device: 'keyboard', switching: 'network', security: 'shield', core: 'code', kernel: 'terminal', ui: 'window', engine: 'gamepad',
  media: 'speaker', backend: 'layers', ai: 'brain', compute: 'rack', model: 'spark',
};

const FEATURE_ICON = { rentCompute: 'cloud', ownCompute: 'rack', platformHosting: 'puzzle', acquisitions: 'handshake' } as const satisfies Record<string, TechIconId>;

const KEY_GROUPS: [TechIconId, readonly string[]][] = [
  ['people', ['salaryCost', 'hiringCost', 'moraleTarget', 'quitChance', 'skillGrowth', 'burnoutGain', 'crunchOutput', 'candidateSkill', 'managerSpan', 'rentCost', 'poachChance']],
  ['gear', ['devSpeed', 'techDebtGain', 'debtPaydown', 'brooksOverhead', 'updateCost']],
  ['pen', ['qualityBonus']],
  ['megaphone', ['marketingEff', 'brandConsumer', 'brandEnterprise']],
  ['coin', ['salesEff', 'priceSensitivity', 'unitCost', 'platformFee', 'fundingValuation', 'interestRate', 'boardPressure', 'obsolescence']],
  ['factory', ['opsCapacity', 'supportCapacity']],
  ['rack', ['computeCost', 'computeNeed']],
  ['shield', ['outageChance', 'breachChance', 'privacyRisk']],
  ['chart', ['dataGain', 'adRevenue', 'churn']],
  ['network', ['networkEffect', 'platformAttract']],
  ['atom', ['researchCost', 'researchSlots', 'breakthroughChance', 'moonshotChance', 'moonshotCost', 'observedDiscount']],
  ['eye', ['rivalCopySpeed']],
];
const KEY_ICON = new Map<string, TechIconId>();
for (const [icon, keys] of KEY_GROUPS) for (const k of keys) KEY_ICON.set(k, icon);

const DISCIPLINE_ICON: Record<Discipline, TechIconId> = { hardware: 'chip', software: 'code', networking: 'globe', data: 'brain', design: 'pen' };

const COMPONENT_SLOT = new WeakMap<object, Map<string, string>>();
function slotOf(data: GameData, id: string): string | undefined {
  let m = COMPONENT_SLOT.get(data.components);
  if (!m) {
    m = new Map(data.components.map((c) => [c.id, c.slot]));
    COMPONENT_SLOT.set(data.components, m);
  }
  return m.get(id);
}

function modifierIcon(key: ModifierKey): TechIconId | null {
  if (key.startsWith('rp.')) return 'spark';
  return KEY_ICON.get(key) ?? null;
}

export function deriveIcon(node: TechNode, data: GameData): TechIconId {
  if (node.icon) return node.icon;
  if (node.type === 'moonshot') return 'rocket';
  if (node.type === 'doctrine') return 'fork';
  for (const e of node.effects) {
    switch (e.kind) {
      case 'unlockCategory': {
        const i = CATEGORY_ICON[e.categoryId];
        if (i) return i;
        break;
      }
      case 'unlockComponent': {
        const slot = slotOf(data, e.componentId);
        const i = slot ? SLOT_ICON[slot] : undefined;
        if (i) return i;
        break;
      }
      case 'unlockBusinessModel':
        return 'coin';
      case 'unlockSegment':
        return 'people';
      case 'unlockFeature':
        return FEATURE_ICON[e.feature];
      case 'modifier':
        break;
    }
  }
  for (const e of node.effects) {
    if (e.kind !== 'modifier') continue;
    const i = modifierIcon(e.key);
    if (i) return i;
  }
  return DISCIPLINE_ICON[node.discipline];
}
