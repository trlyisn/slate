import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type {
  PhotoContentFilter,
  PhotoItem,
  PhotoProviderId,
  PhotoSourceId,
  RedgifsMediaFilter,
  RedgifsOrderOption,
} from '@/services/providers/photoTypes';
import { asyncStateStorage, PHOTOS_STORAGE_KEY } from './storage';

const MAX_RECENT_PHOTO_TAGS = 12;

export interface PhotoCollection {
  id: string;
  name: string;
  createdAt: number;
  photoIds: string[];
}

export interface PhotosStore {
  favoritePhotos: PhotoItem[];
  photoCollections: PhotoCollection[];
  photosById: Record<string, PhotoItem>;
  recentPhotoTags: string[];
  gridColumns: 2 | 3;
  activePhotoProvider: PhotoProviderId;
  redgifsOrder: RedgifsOrderOption;
  redgifsMediaFilter: RedgifsMediaFilter;
  photoContentFilter: PhotoContentFilter;
  strictPhotoShield: boolean;
  pendingSearchTag: string | null;
  pendingSearchSource: PhotoSourceId | null;
  toggleFavoritePhoto: (photo: PhotoItem) => boolean;
  updatePhotoImageUrl: (id: string, imageUrl: string) => void;
  createPhotoCollection: (name: string) => PhotoCollection | null;
  renamePhotoCollection: (collectionId: string, name: string) => void;
  deletePhotoCollection: (collectionId: string) => void;
  togglePhotoInCollection: (collectionId: string, photo: PhotoItem) => boolean;
  removePhotoFromCollection: (collectionId: string, photoId: string) => void;
  importPhotosBackup: (
    payload: {
      favoritePhotos: PhotoItem[];
      photoCollections: PhotoCollection[];
      photosById: Record<string, PhotoItem>;
    },
    mode: 'merge' | 'replace',
  ) => void;
  addRecentPhotoTag: (query: string, incognito: boolean) => void;
  removeRecentPhotoTag: (query: string) => void;
  clearRecentPhotoTags: () => void;
  toggleGridColumns: () => void;
  setActivePhotoProvider: (provider: PhotoProviderId) => void;
  setRedgifsOrder: (order: RedgifsOrderOption) => void;
  setRedgifsMediaFilter: (filter: RedgifsMediaFilter) => void;
  setPhotoContentFilter: (filter: PhotoContentFilter) => void;
  setStrictPhotoShield: (enabled: boolean) => void;
  setPendingSearchTag: (tag: string | null, source?: PhotoSourceId | null) => void;
  resetAll: () => void;
}

const initialPersisted = {
  favoritePhotos: [] as PhotoItem[],
  photoCollections: [] as PhotoCollection[],
  photosById: {} as Record<string, PhotoItem>,
  recentPhotoTags: [] as string[],
  gridColumns: 2 as 2 | 3,
  activePhotoProvider: 'all' as PhotoProviderId,
  redgifsOrder: 'trending' as RedgifsOrderOption,
  redgifsMediaFilter: 'all' as RedgifsMediaFilter,
  photoContentFilter: 'straight-sapphic' as PhotoContentFilter,
  strictPhotoShield: true,
};

function createPhotoCollectionId(): string {
  return `pcol_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function pruneUnreferencedPhotos(
  favoritePhotos: PhotoItem[],
  photoCollections: PhotoCollection[],
  photosById: Record<string, PhotoItem>,
): Record<string, PhotoItem> {
  const activeIds = new Set<string>();
  for (const photo of favoritePhotos) activeIds.add(photo.id);
  for (const col of photoCollections) {
    for (const id of col.photoIds) activeIds.add(id);
  }
  const next: Record<string, PhotoItem> = {};
  for (const id of activeIds) {
    const existing = photosById[id];
    if (existing) next[id] = existing;
  }
  return next;
}

export const usePhotosStore = create<PhotosStore>()(
  persist(
    (set, get) => ({
      ...initialPersisted,
      pendingSearchTag: null,
      pendingSearchSource: null,

      toggleFavoritePhoto: (photo) => {
        const exists = get().favoritePhotos.some((p) => p.id === photo.id);
        if (exists) {
          set((state) => {
            const nextFavorites = state.favoritePhotos.filter((p) => p.id !== photo.id);
            return {
              favoritePhotos: nextFavorites,
              photosById: pruneUnreferencedPhotos(
                nextFavorites,
                state.photoCollections,
                state.photosById,
              ),
            };
          });
          return false;
        }
        set((state) => ({
          favoritePhotos: [photo, ...state.favoritePhotos.filter((p) => p.id !== photo.id)],
          photosById: { ...state.photosById, [photo.id]: photo },
        }));
        return true;
      },

      updatePhotoImageUrl: (id, imageUrl) => {
        if (!imageUrl) return;
        set((state) => {
          const favIdx = state.favoritePhotos.findIndex((p) => p.id === id);
          const mapItem = state.photosById[id];
          const favChanged =
            favIdx !== -1 && state.favoritePhotos[favIdx].imageUrl !== imageUrl;
          const mapChanged = Boolean(mapItem && mapItem.imageUrl !== imageUrl);
          if (!favChanged && !mapChanged) {
            return state;
          }
          const nextFavorites = favChanged ? [...state.favoritePhotos] : state.favoritePhotos;
          if (favChanged) {
            nextFavorites[favIdx] = { ...nextFavorites[favIdx], imageUrl };
          }
          const nextMap = mapChanged
            ? { ...state.photosById, [id]: { ...mapItem, imageUrl } }
            : state.photosById;
          return { favoritePhotos: nextFavorites, photosById: nextMap };
        });
      },

      createPhotoCollection: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const collection: PhotoCollection = {
          id: createPhotoCollectionId(),
          name: trimmed,
          createdAt: Date.now(),
          photoIds: [],
        };
        set((state) => ({
          photoCollections: [collection, ...state.photoCollections],
        }));
        return collection;
      },

      renamePhotoCollection: (collectionId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((state) => ({
          photoCollections: state.photoCollections.map((c) =>
            c.id === collectionId ? { ...c, name: trimmed } : c,
          ),
        }));
      },

      deletePhotoCollection: (collectionId) => {
        set((state) => {
          const nextCollections = state.photoCollections.filter((c) => c.id !== collectionId);
          return {
            photoCollections: nextCollections,
            photosById: pruneUnreferencedPhotos(
              state.favoritePhotos,
              nextCollections,
              state.photosById,
            ),
          };
        });
      },

      togglePhotoInCollection: (collectionId, photo) => {
        let added = false;
        set((state) => {
          const nextCollections = state.photoCollections.map((col) => {
            if (col.id !== collectionId) return col;
            const exists = col.photoIds.includes(photo.id);
            if (exists) {
              return { ...col, photoIds: col.photoIds.filter((id) => id !== photo.id) };
            }
            added = true;
            return { ...col, photoIds: [photo.id, ...col.photoIds] };
          });
          const nextMap = added
            ? { ...state.photosById, [photo.id]: photo }
            : pruneUnreferencedPhotos(state.favoritePhotos, nextCollections, state.photosById);
          return {
            photoCollections: nextCollections,
            photosById: nextMap,
          };
        });
        return added;
      },

      removePhotoFromCollection: (collectionId, photoId) => {
        set((state) => {
          const nextCollections = state.photoCollections.map((col) =>
            col.id === collectionId
              ? { ...col, photoIds: col.photoIds.filter((id) => id !== photoId) }
              : col,
          );
          return {
            photoCollections: nextCollections,
            photosById: pruneUnreferencedPhotos(
              state.favoritePhotos,
              nextCollections,
              state.photosById,
            ),
          };
        });
      },

      importPhotosBackup: (payload, mode) => {
        set((state) => {
          if (mode === 'replace') {
            const nextMap: Record<string, PhotoItem> = { ...payload.photosById };
            for (const photo of payload.favoritePhotos) {
              nextMap[photo.id] = photo;
            }
            return {
              favoritePhotos: payload.favoritePhotos,
              photoCollections: payload.photoCollections,
              photosById: pruneUnreferencedPhotos(
                payload.favoritePhotos,
                payload.photoCollections,
                nextMap,
              ),
            };
          }

          const existingFavIds = new Set(state.favoritePhotos.map((p) => p.id));
          const mergedFavorites = [
            ...state.favoritePhotos,
            ...payload.favoritePhotos.filter((p) => !existingFavIds.has(p.id)),
          ];

          const colMap = new Map<string, PhotoCollection>(
            state.photoCollections.map((c) => [c.id, { ...c, photoIds: [...c.photoIds] }]),
          );
          for (const incomingCol of payload.photoCollections) {
            const existing = colMap.get(incomingCol.id);
            if (existing) {
              const seen = new Set(existing.photoIds);
              for (const id of incomingCol.photoIds) {
                if (!seen.has(id)) {
                  existing.photoIds.push(id);
                  seen.add(id);
                }
              }
            } else {
              colMap.set(incomingCol.id, {
                ...incomingCol,
                photoIds: [...incomingCol.photoIds],
              });
            }
          }
          const mergedCollections = Array.from(colMap.values());

          const mergedMap: Record<string, PhotoItem> = {
            ...state.photosById,
            ...payload.photosById,
          };
          for (const photo of payload.favoritePhotos) {
            mergedMap[photo.id] = photo;
          }

          return {
            favoritePhotos: mergedFavorites,
            photoCollections: mergedCollections,
            photosById: pruneUnreferencedPhotos(mergedFavorites, mergedCollections, mergedMap),
          };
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

      setActivePhotoProvider: (activePhotoProvider) => set({ activePhotoProvider }),

      setRedgifsOrder: (redgifsOrder) => set({ redgifsOrder }),

      setRedgifsMediaFilter: (redgifsMediaFilter) => set({ redgifsMediaFilter }),

      setPhotoContentFilter: (photoContentFilter) => set({ photoContentFilter }),

      setStrictPhotoShield: (strictPhotoShield) => set({ strictPhotoShield }),

      setPendingSearchTag: (pendingSearchTag, source = null) =>
        set({ pendingSearchTag, pendingSearchSource: source }),

      resetAll: () =>
        set({
          ...initialPersisted,
          pendingSearchTag: null,
          pendingSearchSource: null,
        }),
    }),
    {
      name: PHOTOS_STORAGE_KEY,
      storage: asyncStateStorage,
      partialize: (state) => ({
        favoritePhotos: state.favoritePhotos,
        photoCollections: state.photoCollections,
        photosById: state.photosById,
        recentPhotoTags: state.recentPhotoTags,
        gridColumns: state.gridColumns,
        activePhotoProvider: state.activePhotoProvider,
        redgifsOrder: state.redgifsOrder,
        redgifsMediaFilter: state.redgifsMediaFilter,
        photoContentFilter: state.photoContentFilter,
        strictPhotoShield: state.strictPhotoShield,
      }),
    },
  ),
);
