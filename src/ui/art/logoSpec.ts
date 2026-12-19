import { stream } from './seed';

/** Identity colours (series palette per light/dark mode) plus the era accent as the shared second colour. */
const IDENTITY = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)', 'var(--series-6)', 'var(--series-7)', 'var(--series-8)'] as const;

export interface LogoSpec {
  shape: 'pillars' | 'chevrons' | 'burst' | 'orbit' | 'chip' | 'ring';
  primary: string;
  secondary: string;
  /** 0-based variant counts: pillar columns, chevron count, burst points, orbit dots. */
  n: number;
  tilt: number;
  initials: string;
}

const SHAPE_OF: Record<string, LogoSpec['shape']> = {
  incumbent: 'pillars',
  fastFollower: 'chevrons',
  blitzscaler: 'burst',
  openCollective: 'orbit',
  hardwareTitan: 'chip',
};

const SKIP = new Set(['&', 'and', 'of', 'the', 'sons']);

/** "Meridian Business Systems" gives "MB"; "Ditto Digital" gives "DD"; a lone word gives its first two letters. */
export function initialsOf(name: string, fallback = '??'): string {
  const words = name.split(/[\s-]+/).filter((w) => /^[A-Za-z]/.test(w) && !SKIP.has(w.toLowerCase()));
  if (words.length === 0) return fallback;
  const a = words[0] as string;
  const b = words[1];
  return ((a[0] as string) + (b ? (b[0] as string) : (a[1] ?? ''))).toUpperCase();
}

/** Everything about a logo, derived only from the rival's id, archetype and name. */
export function logoSpec(id: string, archetype: string, name = ''): LogoSpec {
  const s = stream(`logo:${id}:${archetype}`);
  const primary = s.pick(IDENTITY);
  let secondary = 'var(--accent)';
  if (primary === 'var(--series-1)' && s.next() < 0.3) secondary = 'var(--warn)';
  return {
    shape: SHAPE_OF[archetype] ?? 'ring',
    primary,
    secondary,
    n: s.int(3),
    tilt: s.int(4) * 6 - 9,
    initials: initialsOf(name, id.slice(-2).toUpperCase()),
  };
}

