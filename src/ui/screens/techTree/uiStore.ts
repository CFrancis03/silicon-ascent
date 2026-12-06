// Tech-tree view state (selection, target, search, cameras, view mode). UI-only; survives switching screens.
import { create } from 'zustand';
import type { Discipline } from '../../../sim';

export interface Camera {
  x: number;
  y: number;
  k: number;
}

export type TechView = 'tree' | 'list';

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 2.5;
export const VIEW_KEY = 'sa.tech.view';

function storedView(): TechView {
  try {
    return globalThis.localStorage?.getItem(VIEW_KEY) === 'list' ? 'list' : 'tree';
  } catch {
    return 'tree';
  }
}

interface TreeUi {
  selected: string | null;
  target: string | null;
  search: string;
  /** Per-view camera: the two geometries differ. The tree view only writes its camera here when a gesture ends (it renders from a live camera outside React). */
  cameras: { tree: Camera; list: Camera };
  /** Set once the first fit has been applied, per view. */
  fitted: { tree: boolean; list: boolean };
  view: TechView;
  /** Tree view: dim all but one discipline column. */
  focusBranch: Discipline | null;
  minimap: boolean;
  /** Ask the graph to center on a node (seq makes repeated requests distinct). */
  focus: { id: string; seq: number } | null;
  select: (id: string | null) => void;
  setTarget: (id: string | null) => void;
  setSearch: (q: string) => void;
  setCamera: (view: TechView, c: Camera, fitted?: boolean) => void;
  setView: (v: TechView) => void;
  setFocusBranch: (d: Discipline | null) => void;
  setMinimap: (on: boolean) => void;
  requestFocus: (id: string) => void;
  reset: () => void;
}

const cam = (): Camera => ({ x: 0, y: 0, k: 0.5 });
const initial = () => ({
  selected: null,
  target: null,
  search: '',
  cameras: { tree: cam(), list: cam() },
  fitted: { tree: false, list: false },
  view: 'tree' as TechView,
  focusBranch: null,
  minimap: false,
  focus: null,
});

export const useTreeUi = create<TreeUi>((set) => ({
  ...initial(),
  view: storedView(),
  select: (selected) => set({ selected }),
  setTarget: (target) => set({ target }),
  setSearch: (search) => set({ search }),
  setCamera: (view, camera, fitted) =>
    set((s) => ({ cameras: { ...s.cameras, [view]: camera }, fitted: fitted === undefined ? s.fitted : { ...s.fitted, [view]: fitted } })),
  setView: (view) => {
    try {
      globalThis.localStorage?.setItem(VIEW_KEY, view);
    } catch {
      /* private mode: the choice just doesn't persist */
    }
    set({ view });
  },
  setFocusBranch: (focusBranch) => set({ focusBranch }),
  setMinimap: (minimap) => set({ minimap }),
  requestFocus: (id) => set((s) => ({ focus: { id, seq: (s.focus?.seq ?? 0) + 1 } })),
  // A new run starts from a clean camera, selection and focus, but keeps the player's Tree/List choice.
  reset: () => set((s) => ({ ...initial(), view: s.view })),
}));

export const clampZoom = (k: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));
