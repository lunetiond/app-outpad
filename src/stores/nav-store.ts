import { create } from "zustand";

type NavState = {
  stack: string[];
  index: number;
  push: (path: string) => void;
  goToIndex: (index: number) => void;
};

export const useNavStore = create<NavState>((set, get) => ({
  stack: [],
  index: -1,

  push: (path) => {
    const state = get();
    if (state.stack[state.index] === path) {
      return;
    }
    const stack = [...state.stack.slice(0, state.index + 1), path];
    set({ stack, index: stack.length - 1 });
  },

  goToIndex: (index) => {
    const state = get();
    if (index < 0 || index >= state.stack.length) {
      return;
    }
    set({ index });
  },
}));
