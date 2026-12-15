import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { asyncStateStorage, SNAKE_STORAGE_KEY } from './storage';

interface SnakeDataState {
  bestScore: number;
  gamesPlayed: number;
}

export interface SnakeStore extends SnakeDataState {
  recordRun: (score: number) => boolean;
  resetAll: () => void;
}

const initialState: SnakeDataState = {
  bestScore: 0,
  gamesPlayed: 0,
};

export const useSnakeStore = create<SnakeStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      recordRun: (score) => {
        const cleanScore = Math.max(0, Math.floor(score));
        const prevBest = get().bestScore;
        const isNewBest = cleanScore > prevBest && cleanScore > 0;
        set((state) => ({
          bestScore: isNewBest ? cleanScore : state.bestScore,
          gamesPlayed: state.gamesPlayed + 1,
        }));
        return isNewBest;
      },

      resetAll: () => set({ ...initialState }),
    }),
    {
      name: SNAKE_STORAGE_KEY,
      storage: asyncStateStorage,
      partialize: (state) => ({
        bestScore: state.bestScore,
        gamesPlayed: state.gamesPlayed,
      }),
    },
  ),
);
