import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  DEFAULT_LOOP_FILTER_PREFERENCES,
  type LoopFilterPreferences,
  type LoopFilterToggleKey,
} from '@/services/privacy/loopContentFilter';
import {
  normalizeMutedTag,
  parseMutedTagInput,
} from '@/services/privacy/tagBlacklist';
import type {
  LoopItem,
  LoopOrderOption,
} from '@/services/providers/redgifs';
import { asyncStateStorage, LOOPS_STORAGE_KEY } from './storage';

const MAX_RECENT_LOOP_TAGS = 12;

export interface LoopsStore {
  favoriteLoops: LoopItem[];
  recentLoopTags: string[];
  muted: boolean;
  hdQuality: boolean;
  contentFit: 'cover' | 'contain';
  order: LoopOrderOption;
  filterPrefs: LoopFilterPreferences;
  pendingSearchTag: string | null;
  toggleFavoriteLoop: (loop: LoopItem) => boolean;
  updateLoopUrls: (id: string, refreshed: LoopItem) => void;
  toggleMuted: () => void;
  setMuted: (muted: boolean) => void;
  toggleHdQuality: () => void;
  toggleContentFit: () => void;
  setOrder: (order: LoopOrderOption) => void;
  setFilterToggle: (key: LoopFilterToggleKey, enabled: boolean) => void;
  addBlockedTag: (raw: string) => string[];
  removeBlockedTag: (tag: string) => void;
  clearBlockedTags: () => void;
  resetFilterPrefs: () => void;
  addRecentLoopTag: (query: string, incognito: boolean) => void;
  clearRecentLoopTags: () => void;
  setPendingSearchTag: (tag: string | null) => void;
  resetAll: () => void;
}

const initialPersisted = {
  favoriteLoops: [] as LoopItem[],
  recentLoopTags: [] as string[],
  muted: true,
  hdQuality: true,
  contentFit: 'cover' as 'cover' | 'contain',
  order: 'trending' as LoopOrderOption,
  filterPrefs: {
    ...DEFAULT_LOOP_FILTER_PREFERENCES,
    blockedTags: [] as string[],
  },
};

export const useLoopsStore = create<LoopsStore>()(
  persist(
    (set, get) => ({
      ...initialPersisted,
      pendingSearchTag: null,

      toggleFavoriteLoop: (loop) => {
        const exists = get().favoriteLoops.some((item) => item.id === loop.id);
        if (exists) {
          set((state) => ({
            favoriteLoops: state.favoriteLoops.filter((item) => item.id !== loop.id),
          }));
          return false;
        }
        set((state) => ({
          favoriteLoops: [
            loop,
            ...state.favoriteLoops.filter((item) => item.id !== loop.id),
          ],
        }));
        return true;
      },

      updateLoopUrls: (id, refreshed) => {
        set((state) => {
          const idx = state.favoriteLoops.findIndex((item) => item.id === id);
          if (idx === -1) return state;
          const next = [...state.favoriteLoops];
          next[idx] = {
            ...next[idx],
            hdUrl: refreshed.hdUrl,
            sdUrl: refreshed.sdUrl,
            thumbnailUrl: refreshed.thumbnailUrl || next[idx].thumbnailUrl,
            views: refreshed.views || next[idx].views,
          };
          return { favoriteLoops: next };
        });
      },

      toggleMuted: () => set((state) => ({ muted: !state.muted })),

      setMuted: (muted) => set({ muted }),

      toggleHdQuality: () => set((state) => ({ hdQuality: !state.hdQuality })),

      toggleContentFit: () =>
        set((state) => ({
          contentFit: state.contentFit === 'cover' ? 'contain' : 'cover',
        })),

      setOrder: (order) => set({ order }),

      setFilterToggle: (key, enabled) =>
        set((state) => ({
          filterPrefs: {
            ...state.filterPrefs,
            [key]: enabled,
          },
        })),

      addBlockedTag: (raw) => {
        const parsed = parseMutedTagInput(raw);
        if (parsed.length === 0) return [];
        const added: string[] = [];
        set((state) => {
          const existing = new Set(
            state.filterPrefs.blockedTags.map(normalizeMutedTag),
          );
          const next = [...state.filterPrefs.blockedTags];
          for (const tag of parsed) {
            if (!existing.has(tag)) {
              existing.add(tag);
              next.push(tag);
              added.push(tag);
            }
          }
          if (added.length === 0) return state;
          return {
            filterPrefs: {
              ...state.filterPrefs,
              blockedTags: next,
            },
          };
        });
        return added;
      },

      removeBlockedTag: (tag) => {
        const target = normalizeMutedTag(tag);
        if (!target) return;
        set((state) => ({
          filterPrefs: {
            ...state.filterPrefs,
            blockedTags: state.filterPrefs.blockedTags.filter(
              (item) => normalizeMutedTag(item) !== target,
            ),
          },
        }));
      },

      clearBlockedTags: () =>
        set((state) => ({
          filterPrefs: {
            ...state.filterPrefs,
            blockedTags: [],
          },
        })),

      resetFilterPrefs: () =>
        set({
          filterPrefs: {
            ...DEFAULT_LOOP_FILTER_PREFERENCES,
            blockedTags: [],
          },
        }),

      addRecentLoopTag: (query, incognito) => {
        if (incognito) return;
        const trimmed = query.trim();
        if (!trimmed) return;
        set((state) => ({
          recentLoopTags: [
            trimmed,
            ...state.recentLoopTags.filter(
              (item) => item.toLowerCase() !== trimmed.toLowerCase(),
            ),
          ].slice(0, MAX_RECENT_LOOP_TAGS),
        }));
      },

      clearRecentLoopTags: () => set({ recentLoopTags: [] }),

      setPendingSearchTag: (pendingSearchTag) => set({ pendingSearchTag }),

      resetAll: () =>
        set({
          ...initialPersisted,
          filterPrefs: {
            ...DEFAULT_LOOP_FILTER_PREFERENCES,
            blockedTags: [],
          },
          pendingSearchTag: null,
        }),
    }),
    {
      name: LOOPS_STORAGE_KEY,
      storage: asyncStateStorage,
      partialize: (state) => ({
        favoriteLoops: state.favoriteLoops,
        recentLoopTags: state.recentLoopTags,
        muted: state.muted,
        hdQuality: state.hdQuality,
        contentFit: state.contentFit,
        order: state.order,
        filterPrefs: state.filterPrefs,
      }),
    },
  ),
);
