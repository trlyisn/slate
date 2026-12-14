import { Platform, Settings } from 'react-native';

const PRIVACY_SHIELD_KEY = 'slate_privacy_shield_enabled';
const CONTENT_BLOCKER_KEY = 'slate_content_blocker_enabled';

function setIosDefault(key: string, value: boolean): void {
  if (Platform.OS === 'ios' && Settings && typeof Settings.set === 'function') {
    try {
      Settings.set({ [key]: value });
    } catch {
      // Silently ignore outside native iOS runtime
    }
  }
}

export function syncPrivacyShieldPreference(enabled: boolean): void {
  setIosDefault(PRIVACY_SHIELD_KEY, enabled);
}

export function syncContentBlockerPreference(enabled: boolean): void {
  setIosDefault(CONTENT_BLOCKER_KEY, enabled);
}
