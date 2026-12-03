// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ERA_CLASSES } from './era';
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

/** Reads the `--var: value;` declarations of the first rule for an era class. */
function theme(cls: string): Record<string, string> {
  const m = new RegExp(`(?:^|\\n)(?:[^{\\n]*,\\s*)?\\.${cls}\\s*\\{([^}]*)\\}`).exec(css);
  if (!m) throw new Error(`no theme rule for ${cls}`);
  const vars: Record<string, string> = {};
  for (const d of (m[1] ?? '').matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[d[1] as string] = (d[2] as string).trim();
  return vars;
}

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (ch[0] as number) + 0.7152 * (ch[1] as number) + 0.0722 * (ch[2] as number);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const REQUIRED = [
  'bg', 'panel', 'panel-2', 'border', 'text', 'muted', 'accent', 'accent-text', 'good', 'bad', 'warn', 'focus',
  'font', 'radius', 'shadow', 'backdrop', 'panel-fill', 'btn-fill',
];

describe('era themes', () => {
  it('defines six era classes', () => expect(ERA_CLASSES).toHaveLength(6));

  for (const cls of ERA_CLASSES) {
    describe(cls, () => {
      const t = theme(cls);
      it('defines every variable', () => {
        for (const k of REQUIRED) expect(t[k], `--${k}`).toBeDefined();
      });
      it('has readable text on every surface (>= 4.5:1)', () => {
        for (const surface of ['bg', 'panel', 'panel-2'] as const) {
          for (const fg of ['text', 'muted', 'good', 'bad', 'warn', 'accent'] as const) {
            expect.soft(contrast(t[fg] as string, t[surface] as string), `${fg} on ${surface}`).toBeGreaterThanOrEqual(4.5);
          }
        }
        expect.soft(contrast(t['accent-text'] as string, t['accent'] as string), 'accent-text on accent').toBeGreaterThanOrEqual(4.5);
      });
      it('has a visible focus ring (>= 3:1 on surfaces; the ring is drawn outside the control)', () => {
        for (const surface of ['bg', 'panel', 'panel-2'] as const) {
          expect.soft(contrast(t['focus'] as string, t[surface] as string), `focus on ${surface}`).toBeGreaterThanOrEqual(3);
        }
      });
      it('has borders distinguishable from the panel (>= 1.5:1)', () => {
        expect.soft(contrast(t['border'] as string, t['panel'] as string)).toBeGreaterThanOrEqual(1.5);
      });
    });
  }
});
