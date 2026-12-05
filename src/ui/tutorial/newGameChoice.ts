// Whether the New game screen opens with the "New game with tutorial" choice showing (set from Help → Tutorial).
import { create } from 'zustand';

interface NewGameChoice {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useNewGameChoice = create<NewGameChoice>((set) => ({ open: false, setOpen: (open) => set({ open }) }));
