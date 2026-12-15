import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  syncContentBlockerPreference,
  syncPrivacyShieldPreference,
} from '@/services/native/bridge';
import { normalizeMutedTag, parseMutedTagInput } from '@/services/privacy/tagBlacklist';
import {
  DEFAULT_UNIFIED_CONTENT_FILTER,
  deriveVideoContentPreference,
  normalizeUnifiedContentFilter,
  type UnifiedAudienceMode,
  type UnifiedCategoryToggleKey,
  type UnifiedContentFilter,
} from '@/services/privacy/unifiedContentFilter';
import type { ContentPreference } from '@/services/providers/types';
import type { RelockTimeout } from '@/services/security/lockPolicy';
import type { AccentThemeId } from '@/theme/accents';
import { asyncStateStorage, SETTINGS_STORAGE_KEY } from './storage';

export type LayoutMode = 'single' | 'grid';

interface SettingsDataState {
  activeProviderId: string;
  layoutMode: LayoutMode;
  incognitoMode: boolean;
  lockEnabled: boolean;
  biometricsEnabled: boolean;
  relockTimeout: RelockTimeout;
  privacyShieldEnabled: boolean;
  contentBlockerEnabled: boolean;
  hdOnlyDefault: boolean;
  contentPreference: ContentPreference;
  contentFilter: UnifiedContentFilter;
  kittenMode: boolean;
  mutedTags: string[];
  lifetimeBlockedCount: number;
  accentTheme: AccentThemeId;
  phosphorThemeUnlocked: boolean;
  decoyPinEnabled: boolean;
  gameDisguiseEnabled: boolean;
}

export interface SettingsStore extends SettingsDataState {
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  setActiveProviderId: (providerId: string) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  toggleLayoutMode: () => void;
  setIncognitoMode: (enabled: boolean) => void;
  toggleIncognitoMode: () => void;
  setLockEnabled: (enabled: boolean) => void;
  setBiometricsEnabled: (enabled: boolean) => void;
  setRelockTimeout: (timeout: RelockTimeout) => void;
  setPrivacyShieldEnabled: (enabled: boolean) => void;
  setContentBlockerEnabled: (enabled: boolean) => void;
  setHdOnlyDefault: (enabled: boolean) => void;
  setContentPreference: (pref: ContentPreference) => void;
  setContentFilter: (filter: UnifiedContentFilter) => void;
  setAudienceMode: (audience: UnifiedAudienceMode) => void;
  setContentCategoryToggle: (key: UnifiedCategoryToggleKey, enabled: boolean) => void;
  setStrictJumpscareShield: (enabled: boolean) => void;
  resetContentFilter: () => void;
  setKittenMode: (enabled: boolean) => void;
  toggleKittenMode: () => void;
  addMutedTag: (raw: string) => string[];
  removeMutedTag: (tag: string) => void;
  setMutedTags: (tags: string[]) => void;
  mergeMutedTags: (tags: string[]) => void;
  clearMutedTags: () => void;
  incrementBlockedCount: (delta?: number) => void;
  setAccentTheme: (theme: AccentThemeId) => void;
  unlockPhosphorTheme: () => void;
  setDecoyPinEnabled: (enabled: boolean) => void;
  setGameDisguiseEnabled: (enabled: boolean) => void;
  resetAll: () => void;
}

const initialSettings: SettingsDataState = {
  activeProviderId: 'eporner',
  layoutMode: 'single',
  incognitoMode: false,
  lockEnabled: false,
  biometricsEnabled: true,
  relockTimeout: 'immediate',
  privacyShieldEnabled: true,
  contentBlockerEnabled: true,
  hdOnlyDefault: true,
  contentPreference: 'standard',
  contentFilter: { ...DEFAULT_UNIFIED_CONTENT_FILTER },
  kittenMode: false,
  mutedTags: [],
  lifetimeBlockedCount: 0,
  accentTheme: 'blue',
  phosphorThemeUnlocked: false,
  decoyPinEnabled: false,
  gameDisguiseEnabled: false,
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...initialSettings,
      hydrated: false,

      setHydrated: (value) => set({ hydrated: value }),

      setActiveProviderId: (activeProviderId) => set({ activeProviderId }),

      setLayoutMode: (layoutMode) => set({ layoutMode }),

      toggleLayoutMode: () =>
        set((state) => ({ layoutMode: state.layoutMode === 'single' ? 'grid' : 'single' })),

      setIncognitoMode: (incognitoMode) => set({ incognitoMode }),

      toggleIncognitoMode: () =>
        set((state) => ({ incognitoMode: !state.incognitoMode })),

      setLockEnabled: (lockEnabled) => set({ lockEnabled }),

      setBiometricsEnabled: (biometricsEnabled) => set({ biometricsEnabled }),

      setRelockTimeout: (relockTimeout) => set({ relockTimeout }),

      setPrivacyShieldEnabled: (privacyShieldEnabled) => {
        syncPrivacyShieldPreference(privacyShieldEnabled);
        set({ privacyShieldEnabled });
      },

      setContentBlockerEnabled: (contentBlockerEnabled) => {
        syncContentBlockerPreference(contentBlockerEnabled);
        set({ contentBlockerEnabled });
      },

      setHdOnlyDefault: (hdOnlyDefault) => set({ hdOnlyDefault }),

      setContentPreference: (contentPreference) => set({ contentPreference }),

      setContentFilter: (rawFilter) => {
        const contentFilter = normalizeUnifiedContentFilter(rawFilter);
        set({
          contentFilter,
          contentPreference: deriveVideoContentPreference(contentFilter),
        });
      },

      setAudienceMode: (audience) =>
        set((state) => {
          const contentFilter = normalizeUnifiedContentFilter({
            ...state.contentFilter,
            audience,
          });
          return {
            contentFilter,
            contentPreference: deriveVideoContentPreference(contentFilter),
          };
        }),

      setContentCategoryToggle: (key, enabled) =>
        set((state) => {
          const contentFilter = normalizeUnifiedContentFilter({
            ...state.contentFilter,
            [key]: enabled,
          });
          return {
            contentFilter,
            contentPreference: deriveVideoContentPreference(contentFilter),
          };
        }),

      setStrictJumpscareShield: (strictJumpscareShield) =>
        set((state) => {
          const contentFilter = normalizeUnifiedContentFilter({
            ...state.contentFilter,
            strictJumpscareShield,
          });
          return {
            contentFilter,
            contentPreference: deriveVideoContentPreference(contentFilter),
          };
        }),

      resetContentFilter: () => {
        const contentFilter = { ...DEFAULT_UNIFIED_CONTENT_FILTER };
        set({
          contentFilter,
          contentPreference: deriveVideoContentPreference(contentFilter),
        });
      },

      setKittenMode: (kittenMode) => set({ kittenMode }),

      toggleKittenMode: () => set((state) => ({ kittenMode: !state.kittenMode })),

      addMutedTag: (raw) => {
        const parsed = parseMutedTagInput(raw);
        if (parsed.length === 0) return [];
        const added: string[] = [];
        set((state) => {
          const existing = new Set(state.mutedTags.map(normalizeMutedTag));
          const next = [...state.mutedTags];
          for (const tag of parsed) {
            if (!existing.has(tag)) {
              existing.add(tag);
              next.push(tag);
              added.push(tag);
            }
          }
          if (added.length === 0) return state;
          return { mutedTags: next };
        });
        return added;
      },

      removeMutedTag: (tag) => {
        const target = normalizeMutedTag(tag);
        if (!target) return;
        set((state) => ({
          mutedTags: state.mutedTags.filter((item) => normalizeMutedTag(item) !== target),
        }));
      },

      setMutedTags: (tags) => {
        const seen = new Set<string>();
        const normalized: string[] = [];
        for (const raw of tags) {
          const norm = normalizeMutedTag(raw);
          if (!norm || seen.has(norm)) continue;
          seen.add(norm);
          normalized.push(norm);
        }
        set({ mutedTags: normalized });
      },

      mergeMutedTags: (tags) => {
        if (tags.length === 0) return;
        set((state) => {
          const existing = new Set(state.mutedTags.map(normalizeMutedTag));
          const next = [...state.mutedTags];
          let changed = false;
          for (const raw of tags) {
            const norm = normalizeMutedTag(raw);
            if (!norm || existing.has(norm)) continue;
            existing.add(norm);
            next.push(norm);
            changed = true;
          }
          return changed ? { mutedTags: next } : state;
        });
      },

      clearMutedTags: () => set({ mutedTags: [] }),

      incrementBlockedCount: (delta = 1) =>
        set((state) => ({
          lifetimeBlockedCount: state.lifetimeBlockedCount + Math.max(0, delta),
        })),

      setAccentTheme: (accentTheme) => set({ accentTheme }),

      unlockPhosphorTheme: () => set({ phosphorThemeUnlocked: true }),

      setDecoyPinEnabled: (decoyPinEnabled) => set({ decoyPinEnabled }),

      setGameDisguiseEnabled: (gameDisguiseEnabled) => set({ gameDisguiseEnabled }),

      resetAll: () => {
        syncPrivacyShieldPreference(initialSettings.privacyShieldEnabled);
        syncContentBlockerPreference(initialSettings.contentBlockerEnabled);
        set({
          ...initialSettings,
          contentFilter: { ...DEFAULT_UNIFIED_CONTENT_FILTER },
        });
      },
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      storage: asyncStateStorage,
      partialize: (state) => ({
        activeProviderId: state.activeProviderId,
        layoutMode: state.layoutMode,
        incognitoMode: state.incognitoMode,
        lockEnabled: state.lockEnabled,
        biometricsEnabled: state.biometricsEnabled,
        relockTimeout: state.relockTimeout,
        privacyShieldEnabled: state.privacyShieldEnabled,
        contentBlockerEnabled: state.contentBlockerEnabled,
        hdOnlyDefault: state.hdOnlyDefault,
        contentPreference: state.contentPreference,
        contentFilter: state.contentFilter,
        kittenMode: state.kittenMode,
        mutedTags: state.mutedTags,
        lifetimeBlockedCount: state.lifetimeBlockedCount,
        accentTheme: state.accentTheme,
        phosphorThemeUnlocked: state.phosphorThemeUnlocked,
        decoyPinEnabled: state.decoyPinEnabled,
        gameDisguiseEnabled: state.gameDisguiseEnabled,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          syncPrivacyShieldPreference(state.privacyShieldEnabled);
          syncContentBlockerPreference(state.contentBlockerEnabled);
          const normalized = normalizeUnifiedContentFilter(state.contentFilter);
          state.setContentFilter(normalized);
          state.setHydrated(true);
        } else {
          useSettingsStore.getState().setHydrated(true);
        }
      },
    },
  ),
);
