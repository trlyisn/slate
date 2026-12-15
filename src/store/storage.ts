import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

export const LIBRARY_STORAGE_KEY = 'slate.library.v1';
export const SETTINGS_STORAGE_KEY = 'slate.settings.v1';
export const PHOTOS_STORAGE_KEY = 'slate.photos.v1';
export const LOOPS_STORAGE_KEY = 'slate.loops.v1';
export const SNAKE_STORAGE_KEY = 'slate.snake.v1';

export const asyncStateStorage = createJSONStorage(() => AsyncStorage);
