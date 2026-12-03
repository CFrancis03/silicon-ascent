// Screen-local UI state for the Products screen (selection, designer mode). Not game state.
import { create } from 'zustand';

interface ProductsUi {
  selected: string | null;
  /** null = designer closed; 'new' = new product (else a product id = new version of it). */
  designer: string | null;
  select: (id: string | null) => void;
  openDesigner: (versionOf?: string) => void;
  closeDesigner: () => void;
  reset: () => void;
}

export const useProductsUi = create<ProductsUi>((set) => ({
  selected: null,
  designer: null,
  select: (selected) => set({ selected, designer: null }),
  openDesigner: (versionOf) => set({ designer: versionOf ?? 'new' }),
  closeDesigner: () => set({ designer: null }),
  reset: () => set({ selected: null, designer: null }),
}));
