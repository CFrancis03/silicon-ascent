// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ERA_CLASSES } from './era';
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

function rule(selector: string): Record<string, string> {
  const esc = selector.replace(/\./g, '\\.');
  const m = new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`).exec(css);
  if (!m) throw new Error(`no rule for ${selector}`);
  const vars: Record<string, string> = {};
  for (const d of (m[1] ?? '').matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[d[1] as string] = (d[2] as string).trim();
  return vars;
}
/** Neutrals come from the colour mode, the accent from the era; both together make the theme. */
const theme = (mode: string, cls: string): Record<string, string> => ({ ...rule(`.mode-${mode}`), ...rule(`.mode-${mode}.${cls}`) });
const MODES = ['dark', 'light'] as const;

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

const REQUIRED = ['bg', 'panel', 'panel-2', 'panel-3', 'border', 'hairline', 'text', 'muted', 'accent', 'accent-text', 'good', 'bad', 'warn', 'focus', 'shadow', 'backdrop'];
const SURFACES = ['bg', 'panel', 'panel-2', 'panel-3'] as const;

describe('era themes', () => {
  it('defines six era classes', () => expect(ERA_CLASSES).toHaveLength(6));

  for (const mode of MODES) {
    for (const cls of ERA_CLASSES) {
      describe(`${mode} ${cls}`, () => {
        const t = theme(mode, cls);
        it('defines every variable', () => {
          for (const k of REQUIRED) expect(t[k], `--${k}`).toBeDefined();
        });
        it('has readable text on every surface (>= 4.5:1)', () => {
          for (const surface of SURFACES) {
            for (const fg of ['text', 'muted', 'good', 'bad', 'warn'] as const) {
              expect.soft(contrast(t[fg] as string, t[surface] as string), `${fg} on ${surface}`).toBeGreaterThanOrEqual(4.5);
            }
          }
          expect.soft(contrast(t['accent-text'] as string, t['accent'] as string), 'accent-text on accent').toBeGreaterThanOrEqual(4.5);
        });
        it('keeps the accent legible on every surface (used as link text, so held to 4.5:1; the spec floor is 3:1)', () => {
          for (const surface of SURFACES) {
            expect.soft(contrast(t['accent'] as string, t[surface] as string), `accent on ${surface}`).toBeGreaterThanOrEqual(4.5);
          }
        });
        it('has a visible focus ring (>= 3:1 on surfaces)', () => {
          for (const surface of SURFACES) {
            expect.soft(contrast(t['focus'] as string, t[surface] as string), `focus on ${surface}`).toBeGreaterThanOrEqual(3);
          }
        });
        it('has control borders distinguishable from the panel (>= 1.5:1)', () => {
          expect.soft(contrast(t['border'] as string, t['panel'] as string)).toBeGreaterThanOrEqual(1.5);
        });
      });
    }
  }

  it('is not green by default: no era accent is a green hue', () => {
    for (const mode of MODES) {
      for (const cls of ERA_CLASSES) {
        const hex = theme(mode, cls)['accent'] as string;
        const n = parseInt(hex.slice(1), 16);
        const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        const max = Math.max(r, g, b);
        const d = max - Math.min(r, g, b);
        const hue = d === 0 ? 0 : max === r ? (((g - b) / d) % 6) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
        expect(hue >= 70 && hue <= 160, `${mode} ${cls} ${hex} hue ${hue.toFixed(0)}`).toBe(false);
      }
    }
  });
});
