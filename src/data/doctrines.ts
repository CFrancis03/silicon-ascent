// Doctrine groups (research.md §8). Options are mutually exclusive for the whole run.
import type { DoctrineGroup } from '../sim/types/content';

export const doctrineGroups: DoctrineGroup[] = [
  { id: 'licensing', name: 'Licensing', era: 1, options: ['sw_open_source', 'sw_proprietary_moat'] },
  { id: 'velocity', name: 'Velocity', era: 1, options: ['ds_move_fast', 'ds_five_nines'] },
  { id: 'talent', name: 'Talent', era: 1, options: ['nw_hire_stars', 'nw_grow_talent', 'nw_mercenaries'] },
  { id: 'integration', name: 'Integration', era: 2, options: ['hw_vertical_integration', 'hw_platform_ecosystem'] },
  { id: 'culture', name: 'Culture', era: 2, options: ['nw_hustle', 'nw_sustainable_pace'] },
  { id: 'gotomarket', name: 'Go-to-Market', era: 2, options: ['sw_product_led', 'sw_enterprise_sales'] },
  { id: 'pricing', name: 'Pricing', era: 2, options: ['ds_premium', 'ds_mass_market', 'ds_freemium_first'] },
  { id: 'rnd', name: 'R&D', era: 2, options: ['ai_blue_sky_lab', 'ai_applied_engineering'] },
  { id: 'capital', name: 'Capital', era: 2, options: ['ai_bootstrapped', 'ai_blitzscale'] },
  { id: 'data', name: 'Data', era: 3, options: ['ai_data_maximalism', 'ai_privacy_first'] },
  { id: 'silicon', name: 'Silicon', era: 3, options: ['hw_custom_silicon', 'hw_commodity_parts'] },
  { id: 'infrastructure', name: 'Infrastructure', era: 4, options: ['nw_own_the_metal', 'nw_asset_light'] },
  { id: 'governance', name: 'Platform Governance', era: 4, options: ['sw_walled_garden', 'sw_open_platform'] },
  { id: 'aiposture', name: 'AI Posture', era: 5, options: ['ai_safety_first', 'ai_race_to_scale'] },
  // M15 (tech-tree-v2.md §4.5)
  { id: 'service', name: 'Customer Service', era: 2, options: ['ds_ticket_factory', 'ds_customer_success'] },
  { id: 'architecture', name: 'Architecture', era: 3, options: ['sw_monolith', 'sw_modular_services'] },
  { id: 'designethos', name: 'Design Ethos', era: 3, options: ['ds_craft', 'ds_data_driven'] },
  { id: 'manufacturing', name: 'Manufacturing', era: 4, options: ['hw_volume_fabs', 'hw_precision_lines'] },
  { id: 'security', name: 'Security Posture', era: 5, options: ['nw_defense_in_depth', 'nw_ship_and_patch'] },
  { id: 'automation', name: 'Automation Policy', era: 6, options: ['ai_augment_workers', 'ai_automate_roles'] },
];
