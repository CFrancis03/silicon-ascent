import type { ReactNode } from 'react';
import { CSS_PALETTE } from './palette';
import type { ArtPalette } from './palette';

type Scene = (p: ArtPalette) => ReactNode;
const rng = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** 1978: an open garage at dusk, a workbench with a glowing kit computer, soldering iron, bare bulb. */
const garage: Scene = (p) => (
  <>
    <circle cx="150" cy="250" r="70" fill={p.accent} opacity="0.18" />
    <path className="d" d="M0 300H640" stroke={p.muted} />
    <path className="d" d="M60 300V90L200 40L340 90V300" stroke={p.text} />
    <path className="d" d="M90 300V120H310V300" stroke={p.muted} />
    {rng(5).map((i) => <path key={i} className="d" d="M96 0H304" transform={`translate(0 ${String(150 + i * 14)})`} stroke={p.muted} opacity="0.6" />)}
    <path className="d" d="M90 120L310 120M90 134H310" stroke={p.text} />
    <path className="d" d="M300 20V120" stroke={p.muted} transform="translate(130 -20)" />
    <circle cx="430" cy="110" r="12" fill={p.warn} opacity="0.9" />
    <circle cx="430" cy="110" r="30" fill={p.warn} opacity="0.15" />
    <path className="d" d="M430 40V98" stroke={p.muted} />
    <path className="d" d="M380 260H600M390 260V300M590 260V300" stroke={p.text} />
    <rect className="d" x="430" y="222" width="90" height="38" rx="3" fill={p.panel} stroke={p.text} />
    <rect className="d" x="440" y="230" width="34" height="20" fill={p.warn} opacity="0.75" stroke={p.warn} />
    {rng(4).map((i) => <circle key={i} cx={486 + i * 8} cy="240" r="2" fill={p.accent} />)}
    <path className="d" d="M540 258L585 205L592 210" stroke={p.text} />
    <path className="d" d="M585 205C600 190 610 200 604 210" stroke={p.muted} />
    <path className="d" d="M30 60l2 0M80 30l2 0M560 50l2 0M600 90l2 0M500 30l2 0" stroke={p.text} strokeLinecap="round" strokeWidth="4" />
  </>
);

/** 1985: a desk with a beige PC and CRT, fanned floppies, a mouse, blind stripes. */
const desktop: Scene = (p) => (
  <>
    {rng(7).map((i) => <path key={i} className="d" d="M0 0H640" transform={`translate(0 ${String(30 + i * 16)})`} stroke={p.muted} opacity="0.45" />)}
    <path className="d" d="M40 290H600M80 290V340M560 290V340" stroke={p.text} />
    <rect className="d" x="220" y="90" width="190" height="150" rx="10" fill={p.panel} stroke={p.text} />
    <rect className="d" x="236" y="106" width="158" height="112" rx="6" fill={p.accent} opacity="0.2" stroke={p.accent} />
    <path className="d" d="M254 130H300M254 150H340" stroke={p.accent} />
    <rect x="254" y="168" width="12" height="18" fill={p.accent} />
    <path className="d" d="M270 240L260 290M360 240L370 290M250 290H380" stroke={p.text} />
    <rect className="d" x="430" y="236" width="150" height="54" rx="4" fill={p.panel} stroke={p.text} />
    <path className="d" d="M446 262H520" stroke={p.muted} />
    <circle cx="552" cy="263" r="4" fill={p.warn} />
    {rng(3).map((i) => <rect key={i} className="d" x="70" y="250" width="44" height="44" rx="3" fill={p.panel} stroke={p.text} transform={`rotate(${String(-24 + i * 22)} 92 292)`} />)}
    <rect className="d" x="256" y="266" width="110" height="22" rx="3" fill={p.panel} stroke={p.muted} />
    <ellipse className="d" cx="410" cy="278" rx="12" ry="9" fill={p.panel} stroke={p.text} />
  </>
);

/** 1995: a tower PC and modem, a browser window with a globe, cables to a dotted world map. */
const network: Scene = (p) => (
  <>
    <path className="d" d="M0 320H640" stroke={p.muted} />
    <rect className="d" x="50" y="160" width="76" height="160" rx="4" fill={p.panel} stroke={p.text} />
    <path className="d" d="M64 190H112M64 206H112" stroke={p.muted} />
    <circle cx="88" cy="290" r="6" fill={p.warn} />
    <rect className="d" x="150" y="286" width="110" height="34" rx="3" fill={p.panel} stroke={p.text} />
    {rng(5).map((i) => <circle key={i} cx={166 + i * 14} cy="303" r="3" fill={i % 2 ? p.accent : p.warn} />)}
    <rect className="d" x="290" y="60" width="250" height="170" rx="6" fill={p.panel} stroke={p.text} />
    <path className="d" d="M290 86H540" stroke={p.text} />
    {rng(3).map((i) => <circle key={i} cx={304 + i * 12} cy="73" r="3" fill={p.muted} />)}
    <circle className="d" cx="415" cy="158" r="52" stroke={p.accent} />
    <ellipse className="d" cx="415" cy="158" rx="22" ry="52" stroke={p.accent} />
    <path className="d" d="M363 158H467M375 130H455M375 186H455" stroke={p.accent} />
    <path className="d" d="M126 250C170 150 230 180 290 190M260 300C320 330 440 330 470 250" stroke={p.muted} />
    <path className="d" d="M470 250C500 240 520 260 560 270" stroke={p.muted} />
    <path d="M330 300H600M360 320H580M400 340H560" stroke={p.muted} strokeWidth="5" strokeDasharray="1 9" strokeLinecap="round" fill="none" />
  </>
);

/** 2005: a hand with a smartphone full of app tiles, notification bubbles, a night skyline. */
const mobile: Scene = (p) => (
  <>
    {[40, 100, 160, 400, 450, 520, 580].map((x, i) => <rect key={x} x={x} y={200 - (i % 4) * 22} width="40" height={160 + (i % 4) * 22} fill={p.panel} opacity="0.9" />)}
    {rng(10).map((i) => <circle key={i} cx={52 + i * 56} cy={250 + (i % 3) * 26} r="2.5" fill={p.warn} />)}
    <rect className="d" x="240" y="30" width="160" height="300" rx="22" fill={p.panel} stroke={p.text} strokeWidth="3" />
    <path className="d" d="M300 46H340" stroke={p.muted} />
    {rng(12).map((i) => <rect key={i} x={258 + (i % 3) * 46} y={80 + Math.floor(i / 3) * 52} width="36" height="36" rx="9" fill={i % 5 === 0 ? p.warn : p.accent} opacity={i % 2 ? 0.55 : 0.9} />)}
    <path className="d" d="M200 360C210 310 240 300 260 330M400 330C430 300 450 320 460 360" stroke={p.text} />
    <rect className="d" x="430" y="90" width="130" height="36" rx="12" fill={p.panel} stroke={p.accent} />
    <rect className="d" x="80" y="120" width="120" height="34" rx="12" fill={p.panel} stroke={p.warn} />
    <rect className="d" x="450" y="150" width="100" height="30" rx="12" fill={p.panel} stroke={p.muted} />
    <path className="d" d="M446 106H540M96 136H180" stroke={p.muted} />
  </>
);

/** 2015: server racks under a stylised cloud, data lines flowing up into it. */
const cloud: Scene = (p) => (
  <>
    <path className="d" d="M180 130C130 130 120 70 175 62C190 20 260 12 285 48C320 14 390 24 395 70C450 62 480 120 430 130Z" fill={p.panel} stroke={p.accent} strokeWidth="3" />
    {[110, 190, 270, 350, 430].map((x) => (
      <g key={x}>
        <rect className="d" x={x} y="220" width="64" height="120" rx="3" fill={p.panel} stroke={p.text} />
        {rng(4).map((i) => <path key={i} className="d" d={`M${String(x + 8)} ${String(236 + i * 24)}H${String(x + 40)}`} stroke={p.muted} />)}
        {rng(4).map((i) => <circle key={i} cx={x + 52} cy={236 + i * 24} r="3" fill={i % 2 ? p.accent : p.warn} />)}
        <path d={`M${String(x + 32)} 210V140`} stroke={p.accent} strokeWidth="3" strokeDasharray="3 8" strokeLinecap="round" fill="none" />
      </g>
    ))}
    <path className="d" d="M60 340H580" stroke={p.muted} />
    <path className="d" d="M480 60C520 50 560 60 580 80" stroke={p.muted} opacity="0.6" />
  </>
);

/** 2025: a lattice of nodes forming a head in profile over a datacenter at dawn, a robot arm in front. */
const intelligence: Scene = (p) => {
  const n: [number, number][] = [[250, 70], [300, 50], [350, 70], [380, 110], [395, 150], [420, 175], [395, 190], [380, 225], [340, 240], [290, 235], [255, 200], [235, 150], [240, 105], [300, 110], [330, 160], [290, 170]];
  const e: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 0], [13, 14], [14, 15], [15, 13], [13, 1], [13, 12], [14, 3], [15, 10], [14, 7], [13, 3]];
  return (
    <>
      <circle cx="320" cy="320" r="120" fill={p.accent} opacity="0.16" />
      <path className="d" d="M0 320H640" stroke={p.muted} />
      {[20, 80, 140, 470, 530].map((x) => <rect key={x} className="d" x={x} y="260" width="52" height="60" fill={p.panel} stroke={p.muted} />)}
      {e.map(([a, b]) => <path key={`${String(a)}-${String(b)}`} className="d" d={`M${String((n[a] ?? [0, 0])[0])} ${String((n[a] ?? [0, 0])[1])}L${String((n[b] ?? [0, 0])[0])} ${String((n[b] ?? [0, 0])[1])}`} stroke={p.accent} opacity="0.8" />)}
      {n.map(([x, y]) => <circle key={`${String(x)}-${String(y)}`} cx={x} cy={y} r="5" fill={p.text} />)}
      <path className="d" d="M450 340V300L500 250L560 270" stroke={p.text} strokeWidth="5" />
      <rect className="d" x="430" y="336" width="60" height="14" rx="3" fill={p.panel} stroke={p.text} />
      <circle cx="500" cy="250" r="7" fill={p.warn} />
      <path className="d" d="M560 270L575 258M560 270L575 284" stroke={p.text} strokeWidth="4" />
    </>
  );
};

const ERA_SCENES: readonly Scene[] = [garage, desktop, network, mobile, cloud, intelligence];
const ERA_ART_TITLES = ['A garage workbench at dusk', 'A desk with a PC and floppy disks', 'A tower PC, modem and web browser', 'A smartphone with app tiles', 'Server racks under a cloud', 'A network head and a robot arm'] as const;

/** One inline illustration per era (1..6), 640x360. */
export function EraArt({ era, palette = CSS_PALETTE, className }: { era: number; palette?: ArtPalette; className?: string }) {
  const i = Math.min(5, Math.max(0, Math.floor(era) - 1));
  const scene = ERA_SCENES[i] ?? garage;
  return (
    <svg className={`era-art${className ? ` ${className}` : ''}`} viewBox="0 0 640 360" role="img" aria-label={ERA_ART_TITLES[i]} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      {scene(palette)}
    </svg>
  );
}
