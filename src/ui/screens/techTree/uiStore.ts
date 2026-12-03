// Tech-tree view state (selection, target, search, camera). UI-only; survives switching screens.
import { create } from 'zustand';

export interface Camera {
  x: number;
  y: number;
  k: number;
}

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 2.5;

interface TreeUi {
  selected: string | null;
  target: string | null;
  search: string;
  camera: Camera;
  /** Set once the first fit has been applied. */
  fitted: boolean;
  /** Ask the graph to center on a node (seq makes repeated requests distinct). */
  focus: { id: string; seq: number } | null;
  select: (id: string | null) => void;
  setTarget: (id: string | null) => void;
  setSearch: (q: string) => void;
  setCamera: (c: Camera, fitted?: boolean) => void;
  requestFocus: (id: string) => void;
  reset: () => void;
}

const INITIAL = { selected: null, target: null, search: '', camera: { x: 0, y: 0, k: 0.5 }, fitted: false, focus: null };

export const useTreeUi = create<TreeUi>((set) => ({
  ...INITIAL,
  select: (selected) => set({ selected }),
  setTarget: (target) => set({ target }),
  setSearch: (search) => set({ search }),
  setCamera: (camera, fitted) => set((s) => ({ camera, fitted: fitted ?? s.fitted })),
  requestFocus: (id) => set((s) => ({ focus: { id, seq: (s.focus?.seq ?? 0) + 1 } })),
  reset: () => set(INITIAL),
}));

export const clampZoom = (k: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));
