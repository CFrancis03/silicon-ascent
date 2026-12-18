// Assignment options for the People screen and the product team editor. Display + validation via the sim's own rules.
import { DISCIPLINES, assignmentError } from '../../../sim';
import type { Assignment, Employee, GameState } from '../../../sim';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const encodeAssignment = (a: Assignment): string =>
  a.kind === 'company' ? 'company' : a.kind === 'research' ? `research:${a.discipline}` : `product:${a.productId}`;

export function decodeAssignment(v: string): Assignment {
  if (v.startsWith('research:')) return { kind: 'research', discipline: v.slice(9) as (typeof DISCIPLINES)[number] };
  if (v.startsWith('product:')) return { kind: 'product', productId: v.slice(8) };
  return { kind: 'company' };
}

/**
 * D13: a product's name in an assignment label. A new version in development shares its name with the live one it
 * replaces, so when two unretired products share a name each is shown with its version and stage.
 */
export function productLabel(products: GameState['products'], productId: string): string {
  const p = products.find((x) => x.id === productId);
  if (!p) return productId;
  const clash = products.some((x) => x.id !== p.id && x.stage !== 'retired' && x.name === p.name);
  if (!clash || p.stage === 'retired') return p.name;
  return `${p.name} v${String(p.version.major)}.${String(p.version.minor)}${p.stage === 'development' ? ' (in development)' : ''}`;
}

export function assignmentLabel(game: GameState, a: Assignment, role?: Employee['role']): string {
  if (a.kind === 'research') return `Research: ${cap(a.discipline)}`;
  if (a.kind === 'product') return `Product: ${productLabel(game.products, a.productId)}`;
  if (role === 'manager') return 'Company (coordination)';
  return role === 'sales' || role === 'marketing' || role === 'support' || role === 'ops' ? 'Company' : 'Bench';
}

export interface AssignOption {
  value: string;
  label: string;
  group: 'Company' | 'Research' | 'Product';
}

/** Every assignment this employee may take (research disciplines, live/in-development products, the bench). */
export function assignOptions(game: GameState, e: Employee): AssignOption[] {
  const out: AssignOption[] = [];
  const add = (a: Assignment, group: AssignOption['group']): void => {
    if (assignmentError(e.role, a) === null) out.push({ value: encodeAssignment(a), label: assignmentLabel(game, a, e.role), group });
  };
  add({ kind: 'company' }, 'Company');
  for (const d of DISCIPLINES) add({ kind: 'research', discipline: d }, 'Research');
  for (const p of game.products) if (p.stage !== 'retired') add({ kind: 'product', productId: p.id }, 'Product');
  return out;
}

/** Roles that can staff a product. */
export const PRODUCT_ROLES: readonly Employee['role'][] = ['engineer', 'designer', 'manager'];
