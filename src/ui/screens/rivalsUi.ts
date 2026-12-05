// Rivals screen selection. UI-only; lets other screens (Market) open Rivals on a given rival.
import { create } from 'zustand';

interface RivalsUi {
  selected: string | null;
  select: (id: string | null) => void;
}

export const useRivalsUi = create<RivalsUi>((set) => ({
  selected: null,
  select: (selected) => set({ selected }),
}));
