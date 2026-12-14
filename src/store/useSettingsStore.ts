import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  syncContentBlockerPreference,
  syncPrivacyShieldPreference,
} from '@/services/native/bridge';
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
  kittenMode: boolean;
  lifetimeBlockedCount: number;
  accentTheme: AccentThemeId;
  phosphorThemeUnlocked: boolean;
  decoyPinEnabled: boolean;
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
  setKittenMode: (enabled: boolean) => void;
  toggleKittenMode: () => void;
  incrementBlockedCount: (delta?: number) => void;
  setAccentTheme: (theme: AccentThemeId) => void;
  unlockPhosphorTheme: () => void;
  setDecoyPinEnabled: (enabled: boolean) => void;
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
  kittenMode: false,
  lifetimeBlockedCount: 0,
  accentTheme: 'blue',
  phosphorThemeUnlocked: false,
  decoyPinEnabled: false,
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

      setKittenMode: (kittenMode) => set({ kittenMode }),

      toggleKittenMode: () => set((state) => ({ kittenMode: !state.kittenMode })),

      incrementBlockedCount: (delta = 1) =>
        set((state) => ({
          lifetimeBlockedCount: state.lifetimeBlockedCount + Math.max(0, delta),
        })),

      setAccentTheme: (accentTheme) => set({ accentTheme }),

      unlockPhosphorTheme: () => set({ phosphorThemeUnlocked: true }),

      setDecoyPinEnabled: (decoyPinEnabled) => set({ decoyPinEnabled }),

      resetAll: () => {
        syncPrivacyShieldPreference(initialSettings.privacyShieldEnabled);
        syncContentBlockerPreference(initialSettings.contentBlockerEnabled);
        set({ ...initialSettings });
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
        kittenMode: state.kittenMode,
        lifetimeBlockedCount: state.lifetimeBlockedCount,
        accentTheme: state.accentTheme,
        phosphorThemeUnlocked: state.phosphorThemeUnlocked,
        decoyPinEnabled: state.decoyPinEnabled,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          syncPrivacyShieldPreference(state.privacyShieldEnabled);
          syncContentBlockerPreference(state.contentBlockerEnabled);
          state.setHydrated(true);
        }
      },
    },
  ),
);
