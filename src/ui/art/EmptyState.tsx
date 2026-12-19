import type { ReactNode } from 'react';

export type EmptyKind = 'products' | 'research' | 'rivals' | 'events' | 'people';

const C = { text: 'var(--text)', muted: 'var(--muted)', panel: 'var(--panel-2)', accent: 'var(--accent)', warn: 'var(--warn)' };
const rng = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** 160x100 scenes in the era palette: a blank workbench, an empty queue, a distant skyline, a quiet mailbox, an empty office. */
const SCENES: Record<EmptyKind, { title: string; scene: ReactNode }> = {
  products: {
    title: 'An empty workbench with a blueprint and a lightbulb',
    scene: (
      <>
        <ellipse cx="80" cy="84" rx="62" ry="6" fill={C.accent} opacity="0.14" />
        <path d="M20 76H140M30 76V92M130 76V92" stroke={C.text} />
        <rect x="42" y="38" width="52" height="38" rx="3" fill={C.panel} stroke={C.text} />
        <path d="M50 50H80M50 58H70M50 66H86" stroke={C.muted} strokeDasharray="3 4" />
        <path d="M76 38L86 30L94 38" stroke={C.muted} />
        <rect x="104" y="58" width="22" height="18" rx="2" fill={C.panel} stroke={C.text} />
        <path d="M104 64H126" stroke={C.muted} />
        <g className="art-bob">
          <circle cx="122" cy="30" r="9" fill={C.warn} opacity="0.85" />
          <circle cx="122" cy="30" r="15" fill={C.warn} opacity="0.14" />
          <path d="M119 41H125M120.5 44H123.5" stroke={C.text} />
        </g>
        <path d="M122 12V15M106 18L108.5 20.5M138 18L135.5 20.5" stroke={C.warn} />
      </>
    ),
  },
  research: {
    title: 'An empty queue of cards beside a microscope',
    scene: (
      <>
        <ellipse cx="80" cy="86" rx="64" ry="5" fill={C.accent} opacity="0.14" />
        {rng(3).map((i) => <rect key={i} x={28 + i * 6} y={30 + i * 6} width="52" height="34" rx="4" fill={C.panel} stroke={i === 2 ? C.text : C.muted} strokeDasharray={i === 2 ? undefined : '4 4'} />)}
        <path d="M44 54H66M44 60H58" stroke={C.muted} />
        <circle cx="52" cy="52" r="3" fill={C.accent} />
        <path d="M104 80H134M119 80V68M108 52L128 60" stroke={C.text} />
        <rect x="106" y="38" width="12" height="26" rx="3" fill={C.panel} stroke={C.text} transform="rotate(-24 112 51)" />
        <circle cx="132" cy="38" r="8" fill={C.accent} opacity="0.2" stroke={C.accent} className="art-pulse" />
        <path d="M128 38H136M132 34V42" stroke={C.accent} />
      </>
    ),
  },
  rivals: {
    title: 'A distant skyline of company towers behind a fence',
    scene: (
      <>
        <circle cx="120" cy="26" r="11" fill={C.warn} opacity="0.55" />
        <path d="M6 80H154" stroke={C.text} />
        {[[22, 40, 20], [46, 28, 18], [68, 46, 16], [90, 34, 22], [116, 50, 18], [138, 42, 14]].map(([x, y, w], i) => (
          <g key={i}>
            <rect x={x} y={y} width={w} height={80 - (y ?? 0)} fill={C.panel} stroke={C.muted} strokeDasharray="3 3" />
            {rng(3).map((k) => <path key={k} d={`M${String((x ?? 0) + 4)} ${String((y ?? 0) + 8 + k * 9)}H${String((x ?? 0) + (w ?? 0) - 4)}`} stroke={C.muted} opacity="0.6" />)}
          </g>
        ))}
        <path d="M10 92H150" stroke={C.muted} />
        <path d="M14 80V92M40 80V92M66 80V92M92 80V92M118 80V92M144 80V92" stroke={C.muted} />
        <g className="art-bob"><path d="M76 20L82 10L88 20" stroke={C.accent} /><path d="M82 10V24" stroke={C.accent} /></g>
      </>
    ),
  },
  events: {
    title: 'A quiet mailbox and a sleeping clock',
    scene: (
      <>
        <ellipse cx="80" cy="88" rx="58" ry="5" fill={C.accent} opacity="0.14" />
        <path d="M44 88V56M44 56H88V40C88 32 82 28 74 28H58C50 28 44 32 44 40Z" fill={C.panel} stroke={C.text} transform="translate(0 0)" />
        <path d="M54 28V62" stroke={C.muted} transform="translate(0 -6)" />
        <rect x="58" y="36" width="22" height="10" rx="2" fill={C.panel} stroke={C.muted} />
        <path d="M60 38L69 43L78 38" stroke={C.muted} />
        <path d="M88 44H100V36" stroke={C.warn} />
        <circle cx="114" cy="52" r="18" fill={C.panel} stroke={C.text} />
        <path d="M114 52V42M114 52L122 56" stroke={C.text} />
        <g className="art-bob" stroke={C.muted}><path d="M116 28H122L116 34H122M126 18H131L126 23H131" /></g>
      </>
    ),
  },
  people: {
    title: 'An empty office with a desk and a chair',
    scene: (
      <>
        <ellipse cx="80" cy="88" rx="62" ry="5" fill={C.accent} opacity="0.14" />
        <rect x="30" y="48" width="64" height="6" rx="2" fill={C.panel} stroke={C.text} />
        <path d="M36 54V86M88 54V86" stroke={C.text} />
        <rect x="46" y="28" width="30" height="20" rx="2" fill={C.panel} stroke={C.text} />
        <path d="M61 48V54M52 54H70" stroke={C.text} />
        <path d="M52 36H70M52 42H64" stroke={C.accent} />
        <path d="M110 52V74M100 86L110 74L120 86M104 52H116" stroke={C.muted} />
        <rect x="102" y="40" width="16" height="12" rx="5" fill={C.panel} stroke={C.muted} />
        <g className="art-bob"><circle cx="134" cy="30" r="7" fill={C.accent} opacity="0.2" stroke={C.accent} /><path d="M134 27V33M131 30H137" stroke={C.accent} /></g>
      </>
    ),
  },
};

/** A small friendly scene with one or two short lines, for a panel that has nothing in it yet. */
export function EmptyState({ kind, title, hint, children }: { kind: EmptyKind; title: string; hint?: string; children?: ReactNode }) {
  const s = SCENES[kind];
  return (
    <div className="art-empty" data-empty={kind}>
      <svg className="art-empty-svg" viewBox="0 0 160 100" width="160" height="100" role="img" aria-label={s.title} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {s.scene}
      </svg>
      <p className="art-empty-title">{title}</p>
      {hint && <p className="hint">{hint}</p>}
      {children}
    </div>
  );
}
