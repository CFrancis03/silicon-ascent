import { memo, useId } from 'react';
import type { ReactNode } from 'react';

import { portraitSpec } from './portraitSpec';
import type { PortraitSpec } from './portraitSpec';

function bgShape(p: PortraitSpec, f: Record<string, string | number>): ReactNode {
  switch (p.bgShape) {
    case 'circle': return <circle cx="32" cy="32" r="30" {...f} />;
    case 'squircle': return <rect x="3" y="3" width="58" height="58" rx="17" {...f} />;
    case 'hex': return <path d="M32 2L58 17V47L32 62L6 47V17Z" strokeLinejoin="round" {...f} />;
    default: return <path d="M32 1.5L62.5 32L32 62.5L1.5 32Z" strokeLinejoin="round" {...f} />;
  }
}

function hairBack(p: PortraitSpec): ReactNode {
  const h = p.hair;
  switch (p.hairStyle) {
    case 'long': return <path d="M18 29C18 14 25 10 32 10S46 14 46 29V46H40V30H24V46H18Z" fill={h} />;
    case 'bun': return <circle cx="32" cy="9.5" r="6" fill={h} />;
    case 'curly': return <g fill={h}>{[[20, 24], [24, 17], [32, 14], [40, 17], [44, 24]].map(([x, y]) => <circle key={`${String(x)}${String(y)}`} cx={x} cy={y} r="6.5" />)}</g>;
    default: return null;
  }
}

function hairFront(p: PortraitSpec): ReactNode {
  const h = p.hair;
  switch (p.hairStyle) {
    case 'short': return <path d="M22 25C21 14 27 11 32 11S43 14 42 25C39 20 35 18 32 18S25 20 22 25Z" fill={h} />;
    case 'long': return <path d="M22 26C22 15 27 12 32 12S42 15 42 26C38 19 26 19 22 26Z" fill={h} />;
    case 'bun': return <path d="M22 25C22 15 27 12 32 12S42 15 42 25C38 19 26 19 22 25Z" fill={h} />;
    case 'curly': return <path d="M22 24C25 17 39 17 42 24C37 21 27 21 22 24Z" fill={h} />;
    case 'side': return <path d="M21.5 27C20 15 28 10.5 34 11.5S44 16 42.5 26C41 20 37 17.5 33 18C28 19 24 22 21.5 27Z" fill={h} />;
    case 'crop': return <path d="M21.5 23C22 15 27 13 32 13S42 15 42.5 23C38 20 26 20 21.5 23Z" fill={h} />;
    case 'mohawk': return <path d="M28.5 18L29.5 7H34.5L35.5 18Z" fill={h} />;
    default: return null;
  }
}

function glasses(kind: PortraitSpec['glasses']): ReactNode {
  if (kind === 'none') return null;
  const common = { fill: 'none', stroke: 'var(--text)', strokeWidth: 1.4 };
  return kind === 'round' ? (
    <g {...common}><circle cx="27" cy="30" r="3.7" /><circle cx="37" cy="30" r="3.7" /><path d="M30.7 30H33.3M23.3 29.5L21.5 28.5M40.7 29.5L42.5 28.5" /></g>
  ) : (
    <g {...common}><rect x="22.8" y="26.8" width="8" height="6.4" rx="1.4" /><rect x="33.2" y="26.8" width="8" height="6.4" rx="1.4" /><path d="M30.8 29.5H33.2" /></g>
  );
}

/** A stylised head-and-shoulders avatar, same id same face. */
export const Portrait = memo(function Portrait({ id, size = 40, title }: { id: string; size?: number; title?: string }) {
  const p = portraitSpec(id);
  const clip = `pc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const mouth = p.smile === 0 ? 'M28.5 39.5Q32 41.5 35.5 39.5' : p.smile === 1 ? 'M29 39.8H35' : 'M28 38.8Q32 43.2 36 38.8';
  const collar =
    p.collar === 'v' ? <path d="M26 49L32 57L38 49" fill={p.skin} />
    : p.collar === 'turtle' ? <rect x="26" y="45.5" width="12" height="6" rx="3" fill={p.shirt} stroke="var(--panel)" strokeWidth="0.8" />
    : <path d="M26 49Q32 54 38 49" fill={p.skin} />;
  return (
    <svg className="art-portrait" viewBox="0 0 64 64" width={size} height={size} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false" data-portrait={p.hairStyle}>
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={clip}>{bgShape(p, {})}</clipPath>
      </defs>
      {bgShape(p, { fill: p.bg, fillOpacity: 0.28 })}
      <g clipPath={`url(#${clip})`}>
        {hairBack(p)}
        <path d="M8 66C8 54 17 48 26 46H38C47 48 56 54 56 66Z" fill={p.shirt} />
        <rect x="27.5" y="40" width="9" height="9" rx="3" fill={p.skin} />
        {collar}
        <ellipse cx="32" cy="30" rx="10.5" ry="12" fill={p.skin} />
        <ellipse cx="21.6" cy="31" rx="2" ry="3" fill={p.skin} />
        <ellipse cx="42.4" cy="31" rx="2" ry="3" fill={p.skin} />
        {p.beard && <path d="M22 33C22 44 27 46 32 46S42 44 42 33C40 38 36 39 32 39S24 38 22 33Z" fill={p.hair} opacity="0.92" />}
        {hairFront(p)}
        <circle cx="27.5" cy="30" r="1.3" fill="#1f1612" />
        <circle cx="36.5" cy="30" r="1.3" fill="#1f1612" />
        <path d={mouth} fill="none" stroke={p.beard ? '#f6d9bf' : '#5a2f24'} strokeWidth="1.3" strokeLinecap="round" />
        {glasses(p.glasses)}
      </g>
      {bgShape(p, { fill: 'none', stroke: p.bg, strokeWidth: 1.5 })}
    </svg>
  );
});
