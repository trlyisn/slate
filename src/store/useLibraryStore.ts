import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { getMediaKey, type MediaItem } from '@/services/providers/types';
import type { LibraryBackupPayload } from '@/services/storage/backup';
import { asyncStateStorage, LIBRARY_STORAGE_KEY } from './storage';

const MAX_HISTORY_ITEMS = 200;
const MAX_RECENT_SEARCHES = 25;

export interface HistoryEntry {
  item: MediaItem;
  watchedAt: number;
}

export interface MediaCollection {
  id: string;
  name: string;
  createdAt: number;
  itemIds: string[];
}

interface LibraryDataState {
  bookmarks: MediaItem[];
  history: HistoryEntry[];
  collections: MediaCollection[];
  itemsByKey: Record<string, MediaItem>;
  recentSearches: string[];
}

export interface LibraryStore extends LibraryDataState {
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  toggleBookmark: (item: MediaItem) => boolean;
  isBookmarked: (providerId: string, id: string) => boolean;
  recordWatch: (item: MediaItem, incognito: boolean, timestamp?: number) => void;
  createCollection: (name: string) => MediaCollection | null;
  renameCollection: (collectionId: string, name: string) => void;
  deleteCollection: (collectionId: string) => void;
  toggleItemInCollection: (collectionId: string, item: MediaItem) => boolean;
  isItemInCollection: (collectionId: string, providerId: string, id: string) => boolean;
  removeItemFromCollection: (collectionId: string, key: string) => void;
  addRecentSearch: (query: string, incognito: boolean) => void;
  removeRecentSearch: (query: string) => void;
  clearHistory: () => void;
  clearRecentSearches: () => void;
  importBackup: (payload: LibraryBackupPayload, mode: 'merge' | 'replace') => void;
  resetAll: () => void;
}

const initialData: LibraryDataState = {
  bookmarks: [],
  history: [],
  collections: [],
  itemsByKey: {},
  recentSearches: [],
};

function createId(): string {
  return `col_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function pruneUnreferencedItems(state: LibraryDataState): Record<string, MediaItem> {
  const activeKeys = new Set<string>();
  for (const bm of state.bookmarks) activeKeys.add(getMediaKey(bm.providerId, bm.id));
  for (const h of state.history) activeKeys.add(getMediaKey(h.item.providerId, h.item.id));
  for (const col of state.collections) {
    for (const key of col.itemIds) activeKeys.add(key);
  }
  const next: Record<string, MediaItem> = {};
  for (const key of activeKeys) {
    const existing = state.itemsByKey[key];
    if (existing) next[key] = existing;
  }
  return next;
}

export const useLibraryStore = create<LibraryStore>()(
  persist(
    (set, get) => ({
      ...initialData,
      hydrated: false,

      setHydrated: (value) => set({ hydrated: value }),

      toggleBookmark: (item) => {
        const key = getMediaKey(item.providerId, item.id);
        let added = false;
        set((state) => {
          const exists = state.bookmarks.some(
            (b) => getMediaKey(b.providerId, b.id) === key,
          );
          if (exists) {
            const nextBookmarks = state.bookmarks.filter(
              (b) => getMediaKey(b.providerId, b.id) !== key,
            );
            const nextState = { ...state, bookmarks: nextBookmarks };
            return {
              bookmarks: nextBookmarks,
              itemsByKey: pruneUnreferencedItems(nextState),
            };
          }
          added = true;
          return {
            bookmarks: [item, ...state.bookmarks],
            itemsByKey: { ...state.itemsByKey, [key]: item },
          };
        });
        return added;
      },

      isBookmarked: (providerId, id) => {
        const key = getMediaKey(providerId, id);
        return get().bookmarks.some((b) => getMediaKey(b.providerId, b.id) === key);
      },

      recordWatch: (item, incognito, timestamp = Date.now()) => {
        if (incognito) return;
        const key = getMediaKey(item.providerId, item.id);
        set((state) => {
          const filtered = state.history.filter(
            (h) => getMediaKey(h.item.providerId, h.item.id) !== key,
          );
          const nextHistory = [{ item, watchedAt: timestamp }, ...filtered].slice(
            0,
            MAX_HISTORY_ITEMS,
          );
          return {
            history: nextHistory,
            itemsByKey: { ...state.itemsByKey, [key]: item },
          };
        });
      },

      createCollection: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const collection: MediaCollection = {
          id: createId(),
          name: trimmed,
          createdAt: Date.now(),
          itemIds: [],
        };
        set((state) => ({
          collections: [collection, ...state.collections],
        }));
        return collection;
      },

      renameCollection: (collectionId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((state) => ({
          collections: state.collections.map((c) =>
            c.id === collectionId ? { ...c, name: trimmed } : c,
          ),
        }));
      },

      deleteCollection: (collectionId) => {
        set((state) => {
          const nextCollections = state.collections.filter((c) => c.id !== collectionId);
          const nextState = { ...state, collections: nextCollections };
          return {
            collections: nextCollections,
            itemsByKey: pruneUnreferencedItems(nextState),
          };
        });
      },

      toggleItemInCollection: (collectionId, item) => {
        const key = getMediaKey(item.providerId, item.id);
        let added = false;
        set((state) => {
          const nextCollections = state.collections.map((col) => {
            if (col.id !== collectionId) return col;
            const exists = col.itemIds.includes(key);
            if (exists) {
              return { ...col, itemIds: col.itemIds.filter((id) => id !== key) };
            }
            added = true;
            return { ...col, itemIds: [key, ...col.itemIds] };
          });
          const nextItems = added
            ? { ...state.itemsByKey, [key]: item }
            : pruneUnreferencedItems({ ...state, collections: nextCollections });
          return {
            collections: nextCollections,
            itemsByKey: nextItems,
          };
        });
        return added;
      },

      isItemInCollection: (collectionId, providerId, id) => {
        const key = getMediaKey(providerId, id);
        const col = get().collections.find((c) => c.id === collectionId);
        return col ? col.itemIds.includes(key) : false;
      },

      removeItemFromCollection: (collectionId, key) => {
        set((state) => {
          const nextCollections = state.collections.map((col) =>
            col.id === collectionId
              ? { ...col, itemIds: col.itemIds.filter((id) => id !== key) }
              : col,
          );
          return {
            collections: nextCollections,
            itemsByKey: pruneUnreferencedItems({ ...state, collections: nextCollections }),
          };
        });
      },

      addRecentSearch: (query, incognito) => {
        if (incognito) return;
        const trimmed = query.trim();
        if (!trimmed) return;
        set((state) => {
          const lower = trimmed.toLowerCase();
          const deduped = state.recentSearches.filter((q) => q.toLowerCase() !== lower);
          return {
            recentSearches: [trimmed, ...deduped].slice(0, MAX_RECENT_SEARCHES),
          };
        });
      },

      removeRecentSearch: (query) => {
        const lower = query.toLowerCase();
        set((state) => ({
          recentSearches: state.recentSearches.filter((q) => q.toLowerCase() !== lower),
        }));
      },

      clearHistory: () => {
        set((state) => {
          const nextState = { ...state, history: [] };
          return {
            history: [],
            itemsByKey: pruneUnreferencedItems(nextState),
          };
        });
      },

      clearRecentSearches: () => set({ recentSearches: [] }),

      importBackup: (payload, mode) => {
        set((state) => {
          if (mode === 'replace') {
            const nextItems: Record<string, MediaItem> = { ...payload.itemsByKey };
            for (const bm of payload.bookmarks) {
              nextItems[getMediaKey(bm.providerId, bm.id)] = bm;
            }
            const nextData: LibraryDataState = {
              bookmarks: payload.bookmarks,
              history: state.history,
              collections: payload.collections,
              itemsByKey: nextItems,
              recentSearches: state.recentSearches,
            };
            return {
              bookmarks: nextData.bookmarks,
              collections: nextData.collections,
              itemsByKey: pruneUnreferencedItems(nextData),
            };
          }

          // Merge bookmarks (dedup by providerId:id, incoming first for visibility)
          const existingBmKeys = new Set(
            state.bookmarks.map((b) => getMediaKey(b.providerId, b.id)),
          );
          const mergedBookmarks = [
            ...state.bookmarks,
            ...payload.bookmarks.filter(
              (b) => !existingBmKeys.has(getMediaKey(b.providerId, b.id)),
            ),
          ];

          // Merge collections (union itemIds when IDs match, append new collections)
          const colMap = new Map<string, MediaCollection>(
            state.collections.map((c) => [c.id, { ...c, itemIds: [...c.itemIds] }]),
          );
          for (const incomingCol of payload.collections) {
            const existing = colMap.get(incomingCol.id);
            if (existing) {
              const seen = new Set(existing.itemIds);
              for (const id of incomingCol.itemIds) {
                if (!seen.has(id)) {
                  existing.itemIds.push(id);
                  seen.add(id);
                }
              }
            } else {
              colMap.set(incomingCol.id, { ...incomingCol, itemIds: [...incomingCol.itemIds] });
            }
          }

          const mergedItems: Record<string, MediaItem> = {
            ...state.itemsByKey,
            ...payload.itemsByKey,
          };
          for (const bm of payload.bookmarks) {
            mergedItems[getMediaKey(bm.providerId, bm.id)] = bm;
          }

          const nextData: LibraryDataState = {
            bookmarks: mergedBookmarks,
            history: state.history,
            collections: Array.from(colMap.values()),
            itemsByKey: mergedItems,
            recentSearches: state.recentSearches,
          };

          return {
            bookmarks: nextData.bookmarks,
            collections: nextData.collections,
            itemsByKey: pruneUnreferencedItems(nextData),
          };
        });
      },

      resetAll: () => set({ ...initialData }),
    }),
    {
      name: LIBRARY_STORAGE_KEY,
      storage: asyncStateStorage,
      partialize: (state) => ({
        bookmarks: state.bookmarks,
        history: state.history,
        collections: state.collections,
        itemsByKey: state.itemsByKey,
        recentSearches: state.recentSearches,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
