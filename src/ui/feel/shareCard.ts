// Share card (M33 section 5): a 1200x630 canvas PNG of the run. Only the company name (opt-out) appears: no profile or leaderboard data.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { rulesHash } from '../../sim';
import type { GameState } from '../../sim';
import { GAME_VERSION } from '../../sim/version';
import { eras } from '../../data/eras';
import { fmtMoney, formatMonthYear } from '../format';
import { PATH_LABEL } from '../pathLabels';
import { EraArt } from './eraArt';
import type { ArtPalette } from './palette';

export const CARD_W = 1200;
export const CARD_H = 630;

export interface ShareFields {
  brand: string;
  outcome: string;
  /** null when the name is hidden. */
  company: string | null;
  years: string;
  score: string;
  difficulty: string;
  stats: [label: string, value: string][];
  footer: string;
}

const yearOf = (tick: number): number => Number(formatMonthYear(tick).slice(-4));

export const shareFileName = (g: GameState): string => `silicon-ascent-${String(g.seed)}.png`;

/** What the card says, as plain data (tested without a canvas). */
export function shareCardFields(g: GameState, opts: { showName: boolean }): ShareFields {
  const o = g.outcome;
  const st = g.victory.stats;
  const y0 = yearOf(g.meta.startTick);
  const y1 = yearOf(g.tick);
  const won = o?.kind === 'victory';
  const eraDef = eras.find((e) => e.era === g.world.era);
  const hash = (g.replay?.rulesHash ?? rulesHash()).slice(0, 8);
  return {
    brand: `Silicon Ascent v${GAME_VERSION}`,
    outcome: o === null ? 'Run in progress' : won ? `Victory: ${PATH_LABEL[o.path]}` : `Defeat: ${o.reason}`,
    company: opts.showName ? g.company.name : null,
    years: `${String(y0)}\u2013${String(y1)}, ${String(Math.max(1, y1 - y0))} years`,
    score: Math.round(g.victory.score?.total ?? 0).toLocaleString('en-US'),
    difficulty: g.difficulty,
    stats: [
      ...(won ? [] : ([['Best victory progress', `${String(Math.round(st.peakProgress * 100))}%`]] as [string, string][])),
      ['Peak valuation', fmtMoney(st.peakValuation)],
      ['Techs researched', String(g.research.purchasedCount)],
      ['Final era', eraDef?.name ?? `Era ${String(g.world.era)}`],
    ],
    footer: `Play seed ${String(g.seed)} \u00b7 rules ${hash}`,
  };
}

/** Colours resolved from the running app (era and light/dark mode), so the card matches the theme. */
export function resolvePalette(root: Element): ArtPalette & { bg: string; border: string; font: string } {
  const cs = getComputedStyle(root);
  const v = (n: string, fallback: string): string => cs.getPropertyValue(n).trim() || fallback;
  return {
    bg: v('--bg', '#0b0d12'),
    panel: v('--panel-2', '#1a1e27'),
    border: v('--border', '#323947'),
    text: v('--text', '#e6e9ef'),
    muted: v('--muted', '#98a2b3'),
    accent: v('--accent', '#fbbf24'),
    warn: v('--warn', '#fbbf24'),
    font: cs.fontFamily || 'sans-serif',
  };
}

function loadArt(era: number, p: ArtPalette): Promise<HTMLImageElement | null> {
  const markup = renderToStaticMarkup(createElement(EraArt, { era, palette: p })).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" ');
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/** Draws the card on a fresh canvas. */
export async function renderShareCard(g: GameState, opts: { showName: boolean }, root: Element): Promise<HTMLCanvasElement> {
  const f = shareCardFields(g, opts);
  const p = resolvePalette(root);
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  c.fillStyle = p.bg;
  c.fillRect(0, 0, CARD_W, CARD_H);
  c.fillStyle = p.accent;
  c.fillRect(0, 0, CARD_W, 10);
  const font = (size: number, weight = 400): string => `${String(weight)} ${String(size)}px ${p.font}`;
  const fit = (text: string, size: number, weight: number, maxW: number): void => {
    let s = size;
    c.font = font(s, weight);
    while (c.measureText(text).width > maxW && s > 16) {
      s -= 2;
      c.font = font(s, weight);
    }
  };
  c.textBaseline = 'alphabetic';
  c.fillStyle = p.muted;
  c.font = font(26, 600);
  c.fillText(f.brand.toUpperCase(), 56, 72);
  c.fillStyle = p.accent;
  fit(f.outcome, 56, 700, 540);
  c.fillText(f.outcome, 56, 150);
  let y = 150;
  if (f.company !== null) {
    c.fillStyle = p.text;
    fit(f.company, 36, 600, 540);
    y += 52;
    c.fillText(f.company, 56, y);
  }
  c.fillStyle = p.muted;
  c.font = font(24);
  y += 40;
  c.fillText(f.years, 56, y);
  y += 78;
  c.fillStyle = p.text;
  c.font = font(72, 700);
  c.fillText(f.score, 56, y);
  c.fillStyle = p.muted;
  c.font = font(22);
  c.fillText(`score on ${f.difficulty}`, 56, y + 34);
  y += 84;
  for (const [label, value] of f.stats) {
    c.fillStyle = p.muted;
    c.font = font(22);
    c.fillText(label, 56, y);
    c.fillStyle = p.text;
    c.font = font(22, 600);
    c.textAlign = 'right';
    c.fillText(value, 560, y);
    c.textAlign = 'left';
    y += 42;
  }
  c.fillStyle = p.panel;
  c.strokeStyle = p.border;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(620, 120, 524, 295, 16);
  c.fill();
  c.stroke();
  const art = await loadArt(g.world.era, p);
  if (art) c.drawImage(art, 620, 120, 524, 295);
  c.fillStyle = p.muted;
  c.font = font(22);
  c.fillText(f.footer, 56, CARD_H - 36);
  return canvas;
}

export const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

/** Downloads the PNG through an object URL and a temporary <a download>. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
