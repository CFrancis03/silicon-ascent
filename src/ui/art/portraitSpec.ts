import { stream } from './seed';

const SKIN = ['#f6d9bf', '#ecc19b', '#d9a273', '#bd7f4f', '#8f5a35', '#63402a'] as const;
const HAIR = ['#1f1612', '#3b2616', '#6b4423', '#a56b32', '#c9a15b', '#8e8e93', '#d9d9de', '#7a2e2e', '#2f3a5c'] as const;
const SHIRT = ['var(--accent)', 'var(--series-1)', 'var(--series-2)', 'var(--series-4)', 'var(--series-5)', 'var(--series-7)', 'var(--series-8)', 'var(--series-3)'] as const;
const BG = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)', 'var(--series-6)', 'var(--series-7)', 'var(--series-8)', 'var(--accent)'] as const;
const HAIR_STYLES = ['bald', 'short', 'long', 'bun', 'curly', 'side', 'crop', 'mohawk'] as const;
const GLASSES = ['none', 'round', 'square', 'none'] as const;
const BGSHAPES = ['circle', 'squircle', 'hex', 'diamond'] as const;

export interface PortraitSpec {
  skin: string;
  hair: string;
  hairStyle: (typeof HAIR_STYLES)[number];
  glasses: (typeof GLASSES)[number];
  beard: boolean;
  shirt: string;
  collar: 'crew' | 'v' | 'turtle';
  bg: string;
  bgShape: (typeof BGSHAPES)[number];
  smile: number;
}

/** Everything about a portrait, derived only from the id. */
export function portraitSpec(id: string): PortraitSpec {
  const s = stream(`portrait:${id}`);
  const hairStyle = s.pick(HAIR_STYLES);
  return {
    skin: s.pick(SKIN),
    hair: s.pick(HAIR),
    hairStyle,
    glasses: s.pick(GLASSES),
    beard: s.next() < 0.28,
    shirt: s.pick(SHIRT),
    collar: s.pick(['crew', 'v', 'turtle'] as const),
    bg: s.pick(BG),
    bgShape: s.pick(BGSHAPES),
    smile: s.int(3),
  };
}

