// @vitest-environment node
// Guard: the owner's rule is that the UI has nothing green (and nothing teal). Scans source for colour literals.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../', import.meta.url).pathname;
const HUE_MIN = 75;
const HUE_MAX = 190;

/** CSS named colours that could land in the banned range (others cannot, so need no entry). */
const NAMED: Record<string, string> = {
  greenyellow: '#adff2f', chartreuse: '#7fff00', lawngreen: '#7cfc00', lime: '#00ff00', limegreen: '#32cd32', palegreen: '#98fb98',
  lightgreen: '#90ee90', mediumspringgreen: '#00fa9a', springgreen: '#00ff7f', mediumseagreen: '#3cb371', seagreen: '#2e8b57',
  forestgreen: '#228b22', green: '#008000', darkgreen: '#006400', yellowgreen: '#9acd32', olivedrab: '#6b8e23', olive: '#808000',
  darkolivegreen: '#556b2f', darkseagreen: '#8fbc8f', aquamarine: '#7fffd4', mediumaquamarine: '#66cdaa', lightseagreen: '#20b2aa',
  darkcyan: '#008b8b', teal: '#008080', aqua: '#00ffff', cyan: '#00ffff', lightcyan: '#e0ffff', turquoise: '#40e0d0',
  mediumturquoise: '#48d1cc', darkturquoise: '#00ced1', paleturquoise: '#afeeee', cadetblue: '#5f9ea0', lightyellow: '#ffffe0',
  khaki: '#f0e68c', darkkhaki: '#bdb76b', palegoldenrod: '#eee8aa', yellow: '#ffff00', mintcream: '#f5fffa', honeydew: '#f0fff0',
  azure: '#f0ffff', ivory: '#fffff0', beige: '#f5f5dc',
};

export function toHsl(r: number, g: number, b: number): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, s * 100, l * 100];
}

export function isBanned([h, s, l]: [number, number, number]): boolean {
  return h >= HUE_MIN && h <= HUE_MAX && s > 20 && l >= 10 && l <= 95;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const x = hex.slice(1);
  if (![3, 4, 6, 8].includes(x.length)) return null;
  const full = x.length <= 4 ? [...x].map((c) => c + c).join('') : x;
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const num = (v: string, pct = 255): number => (v.endsWith('%') ? (parseFloat(v) / 100) * pct : parseFloat(v));

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const S = s / 100;
  const L = l / 100;
  const k = (n: number): number => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number): number => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return [f(0), f(8), f(4)];
}

export interface Hit { line: number; text: string; hsl: [number, number, number] }

/** Finds every banned colour literal in a source text. Comments are skipped for CSS. */
export function scan(text: string, file: string): Hit[] {
  const hits: Hit[] = [];
  const isCss = file.endsWith('.css');
  const lines = (isCss ? text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')) : text).split('\n');
  lines.forEach((line, i) => {
    const add = (lit: string, rgb: [number, number, number] | null): void => {
      if (!rgb) return;
      const hsl = toHsl(...rgb);
      if (isBanned(hsl)) hits.push({ line: i + 1, text: lit, hsl });
    };
    for (const m of line.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) add(m[0], hexToRgb(m[0]));
    for (const m of line.matchAll(/\brgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)/gi)) {
      add(m[0], [num(m[1] as string), num(m[2] as string), num(m[3] as string)]);
    }
    for (const m of line.matchAll(/\bhsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/gi)) {
      add(m[0], hslToRgb(parseFloat(m[1] as string), parseFloat(m[2] as string), parseFloat(m[3] as string)));
    }
    // Named colours: as a CSS value (after a colon) or as a whole quoted string in TS/JSON/SVG.
    const named = isCss
      ? [...line.matchAll(/:\s*([^;{}]*)/g)].flatMap((m) => (m[1] as string).match(/[a-z]+/gi) ?? [])
      : [...line.matchAll(/(["'])([a-zA-Z]+)\1/g)].map((m) => m[2] as string);
    for (const w of named) {
      const hex = Object.hasOwn(NAMED, w.toLowerCase()) ? NAMED[w.toLowerCase()] : undefined;
      if (hex) add(w, hexToRgb(hex));
    }
  });
  return hits;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function targets(): string[] {
  const src = walk(join(ROOT, 'src')).filter((f) => /\.(css|ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f));
  const pub = readdirSync(join(ROOT, 'public')).filter((f) => /\.(json|svg|webmanifest)$/.test(f)).map((f) => join(ROOT, 'public', f));
  return [...src, ...pub, join(ROOT, 'index.html')];
}

describe('no green or teal anywhere in the UI', () => {
  it('finds no colour literal with hue 75-190, saturation > 20%, lightness 10-95%', () => {
    const problems: string[] = [];
    for (const f of targets()) {
      for (const h of scan(readFileSync(f, 'utf8'), f)) {
        problems.push(`${relative(ROOT, f)}:${h.line}  ${h.text}  (hue ${h.hsl[0].toFixed(0)}, sat ${h.hsl[1].toFixed(0)}%, light ${h.hsl[2].toFixed(0)}%)`);
      }
    }
    expect(problems, `green/teal colours found:\n${problems.join('\n')}`).toEqual([]);
  });

  it('actually detects every literal form (self-check)', () => {
    const bad = ['#34d399', '#3d9', '#3d9f', '#34d39980', 'rgb(52, 211, 153)', 'rgba(52 211 153 / 0.5)', 'hsl(160, 60%, 50%)', 'hsla(120, 50%, 40%, 0.5)'];
    for (const b of bad) expect(scan(`a { color: ${b}; }`, 'x.css'), b).toHaveLength(1);
    expect(scan('a { fill: teal; }', 'x.css')).toHaveLength(1);
    expect(scan("const c = 'seagreen';", 'x.ts')).toHaveLength(1);
    const ok = ['#38bdf8', '#e879f9', 'rgb(56, 189, 248)', 'hsl(204, 90%, 60%)', '#888', '#0b0d12'];
    for (const g of ok) expect(scan(`a { color: ${g}; }`, 'x.css'), g).toHaveLength(0);
    expect(scan('/* #34d399 */ a { color: red; }', 'x.css')).toHaveLength(0);
  });
});
