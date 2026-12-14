import { useSettingsStore } from '@/store/useSettingsStore';
import { getAccentTheme, type AccentTheme } from './accents';

export function useAccent(): AccentTheme {
  const accentId = useSettingsStore((s) => s.accentTheme);
  return getAccentTheme(accentId);
}
