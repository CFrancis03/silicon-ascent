import { memo } from 'react';
import type { ReactNode } from 'react';
import { hash32 } from './seed';

import { logoSpec } from './logoSpec';
import type { LogoSpec } from './logoSpec';

function shapeArt(sp: LogoSpec): ReactNode {
  const { primary: c1, secondary: c2, n } = sp;
  const soft = { fill: c1, fillOpacity: 0.2, stroke: c1, strokeWidth: 1.6, strokeLinejoin: 'round' as const };
  switch (sp.shape) {
    case 'pillars': {
      const cols = n + 2;
      const w = 22 / cols;
      return (
        <>
          <rect x="4" y="4" width="32" height="32" rx="4" {...soft} />
          <path d="M7 15L20 7L33 15Z" fill={c2} fillOpacity="0.85" />
          {Array.from({ length: cols }, (_, i) => <rect key={i} x={9 + i * (22 / cols) + w * 0.15} y="17" width={w * 0.7} height="14" fill={c1} fillOpacity="0.5" />)}
          <rect x="6" y="32" width="28" height="2" fill={c2} />
        </>
      );
    }
    case 'chevrons':
      return (
        <>
          <rect x="4" y="4" width="32" height="32" rx="9" {...soft} />
          {Array.from({ length: n + 2 }, (_, i) => (
            <path key={i} d={`M${String(9 + i * 7)} 10L${String(17 + i * 7)} 20L${String(9 + i * 7)} 30`} fill="none" stroke={i % 2 ? c1 : c2} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity={0.45 + i * 0.2} />
          ))}
        </>
      );
    case 'burst': {
      const pts = n + 7;
      const d = Array.from({ length: pts * 2 }, (_, i) => {
        const a = (Math.PI * i) / pts + (sp.tilt * Math.PI) / 180;
        const r = i % 2 ? 11 : 18;
        return `${(20 + Math.cos(a) * r).toFixed(1)},${(20 + Math.sin(a) * r).toFixed(1)}`;
      }).join(' ');
      return (
        <>
          <polygon points={d} {...soft} />
          <circle cx="20" cy="20" r="9.5" fill={c2} fillOpacity="0.28" stroke={c2} strokeWidth="1.2" />
        </>
      );
    }
    case 'orbit': {
      const dots = n + 5;
      return (
        <>
          <circle cx="20" cy="20" r="15" fill="none" stroke={c1} strokeWidth="1.4" strokeDasharray="2 3" />
          <circle cx="20" cy="20" r="9.5" {...soft} />
          {Array.from({ length: dots }, (_, i) => {
            const a = (Math.PI * 2 * i) / dots - Math.PI / 2 + (sp.tilt * Math.PI) / 180;
            return <circle key={i} cx={20 + Math.cos(a) * 15} cy={20 + Math.sin(a) * 15} r="2.6" fill={i % 3 === 0 ? c2 : c1} />;
          })}
        </>
      );
    }
    case 'chip': {
      const pins = n + 3;
      return (
        <>
          {Array.from({ length: pins }, (_, i) => {
            const p = 9 + i * (22 / (pins - 1));
            return <path key={i} d={`M${p.toFixed(1)} 2.5V8M${p.toFixed(1)} 32V37.5M2.5 ${p.toFixed(1)}H8M32 ${p.toFixed(1)}H37.5`} stroke={c2} strokeWidth="2" strokeLinecap="round" />;
          })}
          <path d="M12 6H28L34 12V28L28 34H12L6 28V12Z" {...soft} />
          <path d="M12 6H28L34 12V28L28 34H12L6 28V12Z" fill="none" stroke={c1} strokeWidth="0.8" transform="translate(20 20) scale(0.8) translate(-20 -20)" opacity="0.7" />
        </>
      );
    }
    default:
      return <circle cx="20" cy="20" r="16" {...soft} />;
  }
}

/** A distinct company mark for one rival. The shape says what kind of company it is; the colour says which. */
export const RivalLogo = memo(function RivalLogo({ id, archetype, name, size = 32, title }: { id: string; archetype: string; name?: string; size?: number; title?: string }) {
  const sp = logoSpec(id, archetype, name);
  return (
    <svg className="art-logo" viewBox="0 0 40 40" width={size} height={size} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false" data-logo={sp.shape} data-hash={hash32(id)}>
      {title && <title>{title}</title>}
      {shapeArt(sp)}
      <text x="20" y="24.6" textAnchor="middle" fontSize={sp.initials.length > 1 ? 12.5 : 14} fontWeight="800" fontFamily="var(--font)" fill="var(--text)" stroke="var(--panel)" strokeWidth="2.4" paintOrder="stroke" letterSpacing="-0.3">
        {sp.initials}
      </text>
    </svg>
  );
});
