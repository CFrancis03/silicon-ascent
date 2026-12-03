import type { ReactNode } from 'react';
import type { ScreenId } from '../store';

// 16px stroke icons (Lucide-style geometry, hand-written so no icon library is needed).
const PATHS: Record<ScreenId, ReactNode> = {
  dashboard: (
    <>
      <rect x="2" y="2" width="5" height="6" rx="1" />
      <rect x="9" y="2" width="5" height="3.5" rx="1" />
      <rect x="9" y="7.5" width="5" height="6.5" rx="1" />
      <rect x="2" y="10" width="5" height="4" rx="1" />
    </>
  ),
  people: (
    <>
      <circle cx="6" cy="5.5" r="2.5" />
      <path d="M1.5 13.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4" />
      <path d="M10.5 3.3a2.5 2.5 0 0 1 0 4.4M12 9.8c1.5.4 2.5 1.7 2.5 3.7" />
    </>
  ),
  products: (
    <>
      <path d="M8 1.8 13.8 4.8v6.4L8 14.2 2.2 11.2V4.8z" />
      <path d="M2.4 5 8 8l5.6-3M8 8v6" />
    </>
  ),
  tech: (
    <>
      <circle cx="3.5" cy="8" r="1.6" />
      <circle cx="12.5" cy="3.5" r="1.6" />
      <circle cx="12.5" cy="12.5" r="1.6" />
      <path d="M5 8h2.5c1.5 0 1.5-4.5 3.4-4.5M7.5 8c1.5 0 1.5 4.5 3.4 4.5" />
    </>
  ),
  market: (
    <>
      <path d="M2 13.5h12" />
      <path d="M3.5 13.5V9M7 13.5V5.5M10.5 13.5V7.5M13.5 13.5V2.5" />
    </>
  ),
  rivals: (
    <>
      <path d="M3 13 13 3M9.5 3H13v3.5" />
      <path d="M3 3l3 3M10 10l3 3" />
    </>
  ),
  finance: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.5v7M9.8 6.2C9.4 5.5 8.8 5.2 8 5.2c-1 0-1.8.5-1.8 1.4 0 1.9 3.8.9 3.8 2.9 0 .9-.8 1.4-1.9 1.4-.9 0-1.6-.4-2-1.1" />
    </>
  ),
  events: <path d="M8.8 1.8 3.5 9h4l-.8 5.2L12.5 7h-4z" />,
};

export function NavIcon({ id }: { id: ScreenId }) {
  return (
    <svg className="nav-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[id]}
    </svg>
  );
}
