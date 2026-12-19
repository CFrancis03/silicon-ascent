import type { ReactNode } from 'react';
import { iconKind } from './iconKinds';
import type { IconKind } from './iconKinds';

const PATHS: Record<IconKind, ReactNode> = {
  computer: (<><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /><path d="M6 8h4" /></>),
  code: (<><path d="M9 7l-5 5 5 5M15 7l5 5-5 5M13.5 5l-3 14" /></>),
  database: (<><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></>),
  gamepad: (<><rect x="2.5" y="7" width="19" height="10" rx="5" /><path d="M7 10v4M5 12h4" /><circle cx="16" cy="11" r="1" /><circle cx="18" cy="13.5" r="1" /></>),
  network: (<><circle cx="12" cy="5" r="2" /><circle cx="5" cy="18" r="2" /><circle cx="19" cy="18" r="2" /><path d="M11 7l-5 9M13 7l5 9M7 18h10" /></>),
  globe: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>),
  phone: (<><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M10.5 18.5h3" /></>),
  apps: (<><rect x="4" y="4" width="6" height="6" rx="1.5" /><rect x="14" y="4" width="6" height="6" rx="1.5" /><rect x="4" y="14" width="6" height="6" rx="1.5" /><rect x="14" y="14" width="6" height="6" rx="1.5" /></>),
  cloud: (<><path d="M7 18a4 4 0 0 1-.6-7.9A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z" /></>),
  brain: (<><path d="M12 5v14M9 5a3 3 0 0 0-3 3 3 3 0 0 0-1 5 3 3 0 0 0 4 4 3 3 0 0 0 3 2M15 5a3 3 0 0 1 3 3 3 3 0 0 1 1 5 3 3 0 0 1-4 4 3 3 0 0 1-3 2" /></>),
  robot: (<><rect x="5" y="8" width="14" height="11" rx="2" /><path d="M12 8V4M12 4h.01" /><circle cx="9.5" cy="13" r="1.2" /><circle cx="14.5" cy="13" r="1.2" /><path d="M9.5 17h5M3 13v3M21 13v3" /></>),
  shield: (<><path d="M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></>),
};

/** 24x24 line icon in currentColor. */
export function CategoryIcon({ categoryId, size = 24 }: { categoryId: string; size?: number }) {
  const k = iconKind(categoryId);
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-icon={k}>
      {PATHS[k]}
    </svg>
  );
}
