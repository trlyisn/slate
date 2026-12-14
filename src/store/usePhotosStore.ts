import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { PhotoItem } from '@/services/providers/realbooru';
import { asyncStateStorage, PHOTOS_STORAGE_KEY } from './storage';

const MAX_RECENT_PHOTO_TAGS = 12;

export interface PhotosStore {
  favoritePhotos: PhotoItem[];
  recentPhotoTags: string[];
  gridColumns: 2 | 3;
  pendingSearchTag: string | null;
  toggleFavoritePhoto: (photo: PhotoItem) => boolean;
  updatePhotoImageUrl: (id: string, imageUrl: string) => void;
  addRecentPhotoTag: (query: string, incognito: boolean) => void;
  removeRecentPhotoTag: (query: string) => void;
  clearRecentPhotoTags: () => void;
  toggleGridColumns: () => void;
  setPendingSearchTag: (tag: string | null) => void;
  resetAll: () => void;
}

const initialPersisted = {
  favoritePhotos: [] as PhotoItem[],
  recentPhotoTags: [] as string[],
  gridColumns: 2 as 2 | 3,
};

export const usePhotosStore = create<PhotosStore>()(
  persist(
    (set, get) => ({
      ...initialPersisted,
      pendingSearchTag: null,

      toggleFavoritePhoto: (photo) => {
        const exists = get().favoritePhotos.some((p) => p.id === photo.id);
        if (exists) {
          set((state) => ({
            favoritePhotos: state.favoritePhotos.filter((p) => p.id !== photo.id),
          }));
          return false;
        }
        set((state) => ({
          favoritePhotos: [photo, ...state.favoritePhotos.filter((p) => p.id !== photo.id)],
        }));
        return true;
      },

      updatePhotoImageUrl: (id, imageUrl) => {
        if (!imageUrl) return;
        set((state) => {
          const idx = state.favoritePhotos.findIndex((p) => p.id === id);
          if (idx === -1 || state.favoritePhotos[idx].imageUrl === imageUrl) {
            return state;
          }
          const next = [...state.favoritePhotos];
          next[idx] = { ...next[idx], imageUrl };
          return { favoritePhotos: next };
        });
      },

      addRecentPhotoTag: (query, incognito) => {
        if (incognito) return;
        const trimmed = query.trim();
        if (!trimmed) return;
        set((state) => ({
          recentPhotoTags: [
            trimmed,
            ...state.recentPhotoTags.filter(
              (item) => item.toLowerCase() !== trimmed.toLowerCase(),
            ),
          ].slice(0, MAX_RECENT_PHOTO_TAGS),
        }));
      },

      removeRecentPhotoTag: (query) =>
        set((state) => ({
          recentPhotoTags: state.recentPhotoTags.filter((item) => item !== query),
        })),

      clearRecentPhotoTags: () => set({ recentPhotoTags: [] }),

      toggleGridColumns: () =>
        set((state) => ({ gridColumns: state.gridColumns === 2 ? 3 : 2 })),

      setPendingSearchTag: (pendingSearchTag) => set({ pendingSearchTag }),

      resetAll: () => set({ ...initialPersisted, pendingSearchTag: null }),
    }),
    {
      name: PHOTOS_STORAGE_KEY,
      storage: asyncStateStorage,
      partialize: (state) => ({
        favoritePhotos: state.favoritePhotos,
        recentPhotoTags: state.recentPhotoTags,
        gridColumns: state.gridColumns,
      }),
    },
  ),
);
