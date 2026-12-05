import { create } from 'zustand';

/** Hover intent: delay before opening, and grace before closing so the pointer can travel onto the bubble. */
export const TOOLTIP_OPEN_MS = 120;
export const TOOLTIP_CLOSE_MS = 200;
export const GAP = 6;
export const MARGIN = 8;

/** Only one tooltip is open at a time; `pinned` means it was clicked/tapped open and stays until dismissed. */
interface TooltipState {
  openId: string | null;
  pinned: boolean;
  show: (id: string, pinned?: boolean) => void;
  hide: (id: string) => void;
}
export const useTooltipStore = create<TooltipState>((set, get) => ({
  openId: null,
  pinned: false,
  show: (id, pinned = false) => set({ openId: id, pinned }),
  hide: (id) => {
    if (get().openId === id) set({ openId: null, pinned: false });
  },
}));

/** Where the bubble goes: below the host, flipped above when it doesn't fit, clamped inside the viewport. */
export function placeBubble(
  host: { left: number; top: number; bottom: number; width: number },
  bubble: { width: number; height: number },
  view: { width: number; height: number },
): { left: number; top: number; maxHeight: number } {
  const below = view.height - host.bottom - GAP - MARGIN;
  const above = host.top - GAP - MARGIN;
  const flip = bubble.height > below && above > below;
  const room = Math.max(80, flip ? above : below);
  const h = Math.min(bubble.height, room);
  const top = flip ? host.top - GAP - h : host.bottom + GAP;
  const left = Math.min(Math.max(MARGIN, host.left), Math.max(MARGIN, view.width - MARGIN - bubble.width));
  return { left, top: Math.max(MARGIN, top), maxHeight: room };
}

