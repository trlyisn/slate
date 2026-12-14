import { create } from 'zustand';

import { getMediaKey, type MediaItem } from '@/services/providers/types';

interface PlayerCacheStore {
  items: Record<string, MediaItem>;
  put: (item: MediaItem) => void;
  get: (providerId: string, id: string) => MediaItem | undefined;
  clear: () => void;
}

export const usePlayerCacheStore = create<PlayerCacheStore>()((set, get) => ({
  items: {},
  put: (item) =>
    set((state) => ({
      items: {
        ...state.items,
        [getMediaKey(item.providerId, item.id)]: item,
      },
    })),
  get: (providerId, id) => get().items[getMediaKey(providerId, id)],
  clear: () => set({ items: {} }),
}));
