// Screen-local UI state for the Products screen (selection, designer mode). Not game state.
import { create } from 'zustand';

export interface DesignerPreset {
  categoryId: string;
  segmentId?: string;
}

interface ProductsUi {
  selected: string | null;
  /** null = designer closed; 'new' = new product (else a product id = new version of it). */
  designer: string | null;
  /** Optional category/segment the next new-product designer opens on. */
  preset: DesignerPreset | null;
  /** Bumped on every open so the designer remounts with a fresh preset. */
  designerSeq: number;
  select: (id: string | null) => void;
  openDesigner: (versionOf?: string, preset?: DesignerPreset) => void;
  closeDesigner: () => void;
  reset: () => void;
}

export const useProductsUi = create<ProductsUi>((set) => ({
  selected: null,
  designer: null,
  preset: null,
  designerSeq: 0,
  select: (selected) => set({ selected, designer: null, preset: null }),
  openDesigner: (versionOf, preset) => set((s) => ({ designer: versionOf ?? 'new', preset: preset ?? null, designerSeq: s.designerSeq + 1 })),
  closeDesigner: () => set({ designer: null, preset: null }),
  reset: () => set({ selected: null, designer: null, preset: null }),
}));
