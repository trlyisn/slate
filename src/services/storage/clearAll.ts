import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearDecoyPin, clearPin } from '@/services/security/pin';
import {
  LIBRARY_STORAGE_KEY,
  LOOPS_STORAGE_KEY,
  PHOTOS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from '@/store/storage';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useLoopsStore } from '@/store/useLoopsStore';
import { usePhotosStore } from '@/store/usePhotosStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
import { useSettingsStore } from '@/store/useSettingsStore';

export async function clearAllLocalData(): Promise<void> {
  await Promise.all([
    AsyncStorage.multiRemove([
      LIBRARY_STORAGE_KEY,
      SETTINGS_STORAGE_KEY,
      PHOTOS_STORAGE_KEY,
      LOOPS_STORAGE_KEY,
    ]),
    clearPin(),
    clearDecoyPin(),
  ]);
  useLibraryStore.getState().resetAll();
  usePhotosStore.getState().resetAll();
  useLoopsStore.getState().resetAll();
  useSettingsStore.getState().resetAll();
  usePlayerCacheStore.getState().clear();
}
