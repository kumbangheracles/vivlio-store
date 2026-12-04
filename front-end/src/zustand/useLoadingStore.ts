import { create } from "zustand";

interface LoadingState {
  loading: boolean;
  progress: number;
  start: () => void;
  finish: () => void;
  increment: () => void;
}

export const useLoadingStore = create<LoadingState>((set) => ({
  loading: false,
  progress: 0,

  start: () => {
    set({ loading: true, progress: 10 });
  },
  finish: () => {
    set({ progress: 100 });

    setTimeout(() => {
      set({ loading: false, progress: 0 });
    }, 300);
  },

  increment: () =>
    set((state) => ({
      progress: Math.min(state.progress + 10, 90),
    })),
}));
