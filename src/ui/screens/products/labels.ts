// Labels and small pure helpers for the Products / Market screens. Display only.
import { gameData } from '../../../data';
import { ALERTS, BALANCE } from '../../../data/balance';
import { categoryInEra } from '../../../sim';
import type { BusinessModel, DevMode, GameState, UtilityParts } from '../../../sim';
import { fmtPct } from '../../format';

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const MODEL_LABEL: Record<BusinessModel, string> = {
  oneTime: 'One-time sale',
  licensing: 'Licensing',
  subscription: 'Subscription',
  freemium: 'Freemium',
  ads: 'Ads',
  platformFees: 'Platform fees',
};

/** Price unit by business model (price is $/unit or $/user-year). */
export function priceUnit(model: BusinessModel): string {
  return model === 'subscription' || model === 'freemium' || model === 'ads' ? '/user-yr' : '/unit';
}

const P = BALANCE.products;

export const MODE_INFO: Record<DevMode, { label: string; text: string }> = {
  rush: {
    label: 'Rush',
    text: `${fmtPct(P.modeSpeed.rush - 1)} faster; quality ${String(P.modeQuality.rush)}; tech debt x${String(P.modeDebt.rush)}.`,
  },
  normal: { label: 'Normal', text: 'Baseline speed, quality and tech debt.' },
  polish: {
    label: 'Polish',
    text: `${fmtPct(1 - P.modeSpeed.polish)} slower; quality +${String(P.modeQuality.polish)}; tech debt x${String(P.modeDebt.polish)}.`,
  },
};

const PART_LABELS: [keyof UtilityParts, string][] = [
  ['feature', 'Features (vs best in pool)'],
  ['quality', 'Quality'],
  ['brand', 'Brand'],
  ['price', 'Price'],
  ['fresh', 'Freshness'],
  ['network', 'Network effect'],
  ['ecosystem', 'Ecosystem'],
  ['host', 'Host platform'],
  ['sales', 'Sales force'],
  ['offTarget', 'Off-target penalty'],
  ['ads', 'Ads'],
];

export const sgn = (n: number): string => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;

export function utilityRows(parts: UtilityParts): [string, string][] {
  return PART_LABELS.filter(([k]) => Math.abs(parts[k]) > 0.005).map(([k, label]) => [label, sgn(parts[k])]);
}


const TEAM_ROLES = ['engineer', 'designer', 'manager'];

/** Staff who can join a new product: not already on one. */
export function freeStaff(game: GameState): GameState['company']['staff'] {
  return game.company.staff.filter((e) => TEAM_ROLES.includes(e.role) && e.assignment.kind !== 'product');
}

/**
 * Default team (M26 M3, L1): the idle engineers and designers. With no idle engineer it borrows a small crew from
 * research (ALERTS.defaultTeam; highest skill first) and the quote shows the RP that costs. Managers are never
 * pre-ticked: on the company team they coordinate sales, marketing, support and ops.
 */
export function defaultTeam(game: GameState): string[] {
  const free = freeStaff(game).filter((e) => e.role !== 'manager');
  const idle = free.filter((e) => e.assignment.kind === 'company');
  if (idle.some((e) => e.role === 'engineer')) return idle.map((e) => e.id);
  const bySkill = (a: { skill: number; id: string }, b: { skill: number; id: string }): number => b.skill - a.skill || (a.id < b.id ? -1 : 1);
  const K = ALERTS.defaultTeam;
  const engineers = free.filter((e) => e.role === 'engineer').sort(bySkill).slice(0, K.borrowEngineers);
  const idleDesigners = idle.filter((e) => e.role === 'designer');
  const designers = idleDesigners.length > 0 ? idleDesigners : free.filter((e) => e.role === 'designer').sort(bySkill).slice(0, K.borrowDesigners);
  return [...engineers, ...designers].map((e) => e.id);
}


/** "Ironclad Kit Computer (Hobbyists)": category only when the name does not already say it. */
export function rivalProductLabel(p: { name: string; categoryName: string; segmentName: string }): string {
  const hasCat = p.name.toLowerCase().includes(p.categoryName.toLowerCase());
  return `${p.name} (${hasCat ? p.segmentName : `${p.categoryName}, ${p.segmentName}`})`;
}

/** One entry per host platform (an owner's versions of the same platform collapse to the one with the biggest base). */
export function dedupeHosts<T extends { id: string; name: string; ownerId: string; installedBase: number }>(hosts: readonly T[], keepId?: string | null): T[] {
  const best = new Map<string, T>();
  for (const h of hosts) {
    const k = `${h.ownerId}|${h.name}`;
    const cur = best.get(k);
    if (!cur || h.id === keepId || (cur.id !== keepId && h.installedBase > cur.installedBase)) best.set(k, h);
  }
  return hosts.filter((h) => best.get(`${h.ownerId}|${h.name}`) === h);
}

/** Float noise from the sim (1.0000000000000004) never reaches the screen. */
export const tidy = (n: number, digits = 1): string => String(Number(n.toFixed(digits)));

/** Why launch quality falls short of the target ("below target: no designers (coverage 0%)"), or null when it meets it. */
export function qualityShortfall(p: { estQuality: number; coverage: number; team: { designers: number } }, qualityTarget: number, debtRatio: number): string | null {
  if (p.estQuality >= qualityTarget - 0.5) return null;
  const cov = `coverage ${String(Math.round(p.coverage * 100))}%`;
  if (p.team.designers === 0) return `below target: no designers (${cov})`;
  if (p.coverage < 0.95) return `below target: not enough design work yet (${cov}, ${String(p.team.designers)} designer${p.team.designers === 1 ? '' : 's'}); add designers or allow more weeks`;
  if (debtRatio > 0.05) return `below target: tech debt (${String(Math.round(debtRatio * 100))}% of code) and development mode`;
  return 'below target: development mode lowers quality';
}

/**
 * Per-sale economics, one vocabulary on the product screen (matches systems/market.ts: COGS = units x unitCost + sales x fulfillCost):
 * unit margin = price - unit cost - fulfillment, shown as $ per unit and as a share of price.
 */
export function unitEconomics(price: number, unitCost: number, fulfillRate: number): { fulfill: number; margin: number; pct: number } {
  const fulfill = price * fulfillRate;
  const margin = price - unitCost - fulfill;
  return { fulfill, margin, pct: price > 0 ? margin / price : 0 };
}

/** E7: the category stopped selling with an era; a live product in it earns nothing. `null` when it still sells. */
export function obsoleteCategoryText(categoryId: string, categoryName: string, era: number): string | null {
  const cat = gameData.categories.find((c) => c.id === categoryId);
  if (!cat || categoryInEra(cat, era)) return null;
  return era < cat.eraFrom
    ? `${categoryName} does not sell until era ${String(cat.eraFrom)}.`
    : `${categoryName} is obsolete in this era: no segment buys it any more, so this product earns nothing. Retire it or replace it with a product in a category that continues.`;
}

