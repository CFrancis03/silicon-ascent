// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { toHsl, isBanned } from '../noGreen.test';
import { EmptyState } from './EmptyState';
import type { EmptyKind } from './EmptyState';
import { Portrait } from './Portrait';
import { portraitSpec } from './portraitSpec';
import { RivalLogo } from './RivalLogo';
import { initialsOf, logoSpec } from './logoSpec';

const ARCHES = ['incumbent', 'fastFollower', 'blitzscaler', 'openCollective', 'hardwareTitan'];
const html = (n: React.ReactElement): string => renderToStaticMarkup(n);

function bannedColours(markup: string): string[] {
  const out: string[] = [];
  for (const m of markup.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
    const n = parseInt(m[0].slice(1), 16);
    if (isBanned(toHsl((n >> 16) & 255, (n >> 8) & 255, n & 255))) out.push(m[0]);
  }
  return out;
}

describe('rival logos', () => {
  it('are deterministic', () => {
    for (const a of ARCHES) expect(html(<RivalLogo id="rival-3" archetype={a} name="Quickstep Microsystems" />)).toBe(html(<RivalLogo id="rival-3" archetype={a} name="Quickstep Microsystems" />));
  });
  it('differ by archetype shape and by id', () => {
    expect(new Set(ARCHES.map((a) => logoSpec('x', a).shape)).size).toBe(5);
    const ids = Array.from({ length: 40 }, (_, i) => html(<RivalLogo id={`rival-${String(i)}`} archetype="incumbent" name="A B" />));
    expect(new Set(ids).size).toBeGreaterThan(8);
  });
  it('makes initials', () => {
    expect(initialsOf('Meridian Business Systems')).toBe('MB');
    expect(initialsOf('Halvard & Reeves')).toBe('HR');
    expect(initialsOf('Ditto')).toBe('DI');
  });
  it('uses only palette variables', () => {
    for (const a of ARCHES) expect(html(<RivalLogo id="r" archetype={a} name="Zed Co" />)).not.toMatch(/#[0-9a-f]{3,6}/i);
  });
});

describe('portraits', () => {
  it('are deterministic and varied', () => {
    expect(html(<Portrait id="emp-1" />)).toBe(html(<Portrait id="emp-1" />));
    const outs = new Set(Array.from({ length: 60 }, (_, i) => html(<Portrait id={`emp-${String(i)}`} />).replace(/pc[a-zA-Z0-9]+/g, '')));
    expect(outs.size).toBeGreaterThan(40);
    const hair = new Set(Array.from({ length: 60 }, (_, i) => portraitSpec(`e${String(i)}`).hairStyle));
    expect(hair.size).toBeGreaterThanOrEqual(6);
  });
  it('contain no green', () => {
    for (let i = 0; i < 200; i++) expect(bannedColours(html(<Portrait id={`p${String(i)}`} />))).toEqual([]);
  });
});

describe('empty states', () => {
  it('render every scene with no green and no images', () => {
    for (const k of ['products', 'research', 'rivals', 'events', 'people'] as EmptyKind[]) {
      const m = html(<EmptyState kind={k} title="None" hint="Later." />);
      expect(m).toContain('<svg');
      expect(m).not.toContain('<img');
      expect(bannedColours(m)).toEqual([]);
    }
  });
});
