export const ICON_KINDS = ['computer', 'code', 'database', 'gamepad', 'network', 'globe', 'phone', 'apps', 'cloud', 'brain', 'robot', 'shield'] as const;
export type IconKind = (typeof ICON_KINDS)[number];

/** Category id to icon: 27 categories share 12 hand-made 24x24 icons. */
const KIND_OF: Record<string, IconKind> = {
  kit_computer: 'computer', pc: 'computer', hobby_software: 'code', os: 'code', dev_tools: 'code', office_suite: 'code', business_db: 'database',
  game: 'gamepad', console: 'gamepad', peripheral: 'network', network_gear: 'network', browser: 'globe', search: 'globe', ecommerce: 'globe',
  smartphone: 'phone', pda: 'phone', wearable: 'phone', app_store: 'apps', mobile_app: 'apps', social_network: 'apps', ad_network: 'apps',
  saas_app: 'apps', cloud_infra: 'cloud', foundation_model: 'brain', ai_app: 'brain', robotics: 'robot', security_suite: 'shield',
};
export const iconKind = (categoryId: string): IconKind => KIND_OF[categoryId] ?? 'code';
