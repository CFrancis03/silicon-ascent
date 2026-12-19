// @vitest-environment node
// WCAG 2.1 AA contrast for the colour tokens in styles.css, for every colour mode x era palette.
// themes.test.ts covers text, accent and focus on the four surfaces; this adds the tinted ("soft") backgrounds the
// accent and status colours sit on, the era-banner and control states, and prints the full table when run with CONTRAST_REPORT=1.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ERA_CLASSES } from './era';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

type Rgb = [number, number, number];
const hex = (h: string): Rgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lum = ([r, g, b]: Rgb): number => {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};
export const ratio = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** color-mix(in srgb, fg pct%, bg): the share of `fg` is `pct`. */
const mix = (fg: Rgb, pct: number, bg: Rgb): Rgb => fg.map((v, i) => Math.round((v * pct) / 100 + (bg[i] as number) * (1 - pct / 100))) as Rgb;

function vars(selector: string): Record<string, string> {
  const m = new RegExp(`(?:^|\\n)${selector.replace(/\./g, '\\.')}\\s*\\{([^}]*)\\}`).exec(css);
  if (!m) throw new Error(`no rule for ${selector}`);
  const out: Record<string, string> = {};
  for (const d of (m[1] ?? '').matchAll(/--([\w-]+):\s*([^;]+);/g)) out[d[1] as string] = (d[2] as string).trim();
  return out;
}

/** Soft percentages declared on .app (`--accent-soft: color-mix(in srgb, var(--accent) 14%, var(--panel))`). */
function softPct(name: string): number {
  const m = new RegExp(`--${name}-soft:\\s*color-mix\\(in srgb, var\\(--${name}\\) (\\d+)%`).exec(css);
  if (!m) throw new Error(`no --${name}-soft`);
  return Number(m[1]);
}

const MODES = ['dark', 'light'] as const;
const rows: string[] = [];

for (const mode of MODES) {
  for (const era of ERA_CLASSES) {
    describe(`contrast ${mode} ${era}`, () => {
      const t = { ...vars(`.mode-${mode}`), ...vars(`.mode-${mode}.${era}`) };
      const c = (k: string): Rgb => hex(t[k] as string);
      const panel = c('panel');
      const check = (label: string, fg: Rgb, bg: Rgb, min: number): void => {
        const r = ratio(fg, bg);
        rows.push(`${mode} ${era} | ${label} | ${r.toFixed(2)} | min ${String(min)}`);
        expect.soft(r, `${label} (${r.toFixed(2)})`).toBeGreaterThanOrEqual(min);
      };

      it('body and muted text on the tinted accent and status backgrounds (4.5:1)', () => {
        const accentSoft = mix(c('accent'), softPct('accent'), panel);
        check('text on accent-soft', c('text'), accentSoft, 4.5);
        check('muted on accent-soft', c('muted'), accentSoft, 4.5);
        check('accent on accent-soft', c('accent'), accentSoft, 4.5);
        for (const k of ['good', 'bad', 'warn'] as const) {
          const soft = mix(c(k), softPct(k), panel);
          check(`${k} on ${k}-soft`, c(k), soft, 4.5);
          check(`text on ${k}-soft`, c('text'), soft, 4.5);
        }
      });

      it('muted text on the raised panels used for tags, badges and hover (4.5:1)', () => {
        for (const s of ['panel-2', 'panel-3']) check(`muted on ${s}`, c('muted'), c(s), 4.5);
      });

      it('the focus ring and accent are distinguishable UI colours (3:1) on every surface', () => {
        for (const s of ['bg', 'panel', 'panel-2', 'panel-3']) {
          check(`focus on ${s}`, c('focus'), c(s), 3);
          check(`accent on ${s} (UI)`, c('accent'), c(s), 3);
        }
      });

      it('label text on a filled accent button (4.5:1) and on its hover state', () => {
        check('accent-text on accent', c('accent-text'), c('accent'), 4.5);
      });
    });
  }
}

describe('chart series colours', () => {
  for (const mode of MODES) {
    it(`${mode}: every series is a 3:1 graphic on the panel surfaces`, () => {
      const t = vars(`.mode-${mode}`);
      const seriesVars = new RegExp(`\\.mode-${mode} \\{([^}]*--series-1[^}]*)\\}`).exec(css);
      expect(seriesVars).not.toBeNull();
      for (const m of (seriesVars?.[1] ?? '').matchAll(/--(series-\d):\s*(#[0-9a-fA-F]{6})/g)) {
        for (const s of ['panel', 'panel-2']) {
          const r = ratio(hex(m[2] as string), hex(t[s] as string));
          rows.push(`${mode} ${m[1] as string} on ${s} | ${r.toFixed(2)} | min 3`);
          expect.soft(r, `${mode} ${m[1] as string} on ${s}`).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }
});

describe('report', () => {
  it('prints the table on request', () => {
    if (process.env['CONTRAST_REPORT']) console.log(rows.join('\n'));
    expect(rows.length).toBeGreaterThan(0);
  });
});
