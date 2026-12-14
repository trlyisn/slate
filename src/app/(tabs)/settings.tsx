import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PinSetupModal } from '@/components/PinSetupModal';
import { getProviders } from '@/services/providers/registry';
import { CONTENT_PREFERENCE_OPTIONS } from '@/services/providers/types';
import {
  RELOCK_TIMEOUT_OPTIONS,
  type RelockTimeout,
} from '@/services/security/lockPolicy';
import { hasPin } from '@/services/security/pin';
import { clearAllLocalData } from '@/services/storage/clearAll';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, radii, spacing, tabularNums } from '@/theme/tokens';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [pinModal, setPinModal] = useState<'create' | 'change' | null>(null);

  const lockEnabled = useSettingsStore((s) => s.lockEnabled);
  const biometricsEnabled = useSettingsStore((s) => s.biometricsEnabled);
  const relockTimeout = useSettingsStore((s) => s.relockTimeout);
  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const privacyShieldEnabled = useSettingsStore((s) => s.privacyShieldEnabled);
  const contentBlockerEnabled = useSettingsStore((s) => s.contentBlockerEnabled);
  const hdOnlyDefault = useSettingsStore((s) => s.hdOnlyDefault);
  const contentPreference = useSettingsStore((s) => s.contentPreference);
  const lifetimeBlockedCount = useSettingsStore((s) => s.lifetimeBlockedCount);
  const activeProviderId = useSettingsStore((s) => s.activeProviderId);

  const setLockEnabled = useSettingsStore((s) => s.setLockEnabled);
  const setBiometricsEnabled = useSettingsStore((s) => s.setBiometricsEnabled);
  const setRelockTimeout = useSettingsStore((s) => s.setRelockTimeout);
  const setIncognitoMode = useSettingsStore((s) => s.setIncognitoMode);
  const setPrivacyShieldEnabled = useSettingsStore((s) => s.setPrivacyShieldEnabled);
  const setContentBlockerEnabled = useSettingsStore((s) => s.setContentBlockerEnabled);
  const setHdOnlyDefault = useSettingsStore((s) => s.setHdOnlyDefault);
  const setContentPreference = useSettingsStore((s) => s.setContentPreference);

  const historyCount = useLibraryStore((s) => s.history.length);
  const searchesCount = useLibraryStore((s) => s.recentSearches.length);
  const clearHistory = useLibraryStore((s) => s.clearHistory);
  const clearRecentSearches = useLibraryStore((s) => s.clearRecentSearches);

  const providers = getProviders();
  const appName = Constants.expoConfig?.name ?? 'Slate';
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const bundleId = Constants.expoConfig?.ios?.bundleIdentifier ?? 'com.personal.slate';

  const handleToggleLock = async (next: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    if (!next) {
      setLockEnabled(false);
      return;
    }
    const exists = await hasPin();
    if (exists) {
      setLockEnabled(true);
    } else {
      setPinModal('create');
    }
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Local Data',
      'This deletes all bookmarks, collections, watch history, recent searches, settings, and your saved PIN.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Everything',
          style: 'destructive',
          onPress: async () => {
            await clearAllLocalData();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 96 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenTitle}>Settings</Text>

        {/* Privacy & Security */}
        <Text style={styles.sectionHeader}>Privacy & Security</Text>
        <View style={styles.group}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="lock-closed" size={18} color={colors.accent} />
              <Text style={styles.rowLabel}>App Lock (PIN / Face ID)</Text>
            </View>
            <Switch
              value={lockEnabled}
              onValueChange={handleToggleLock}
              trackColor={{ false: '#39393D', true: colors.accent }}
            />
          </View>

          <View style={styles.separator} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="scan-outline" size={18} color={colors.textSecondary} />
              <Text style={[styles.rowLabel, !lockEnabled && styles.disabledText]}>
                Face ID / Touch ID
              </Text>
            </View>
            <Switch
              value={biometricsEnabled}
              disabled={!lockEnabled}
              onValueChange={setBiometricsEnabled}
              trackColor={{ false: '#39393D', true: colors.accent }}
            />
          </View>

          <View style={styles.separator} />

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => setPinModal('change')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="keypad-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.rowLabel}>
                {lockEnabled ? 'Change 4-Digit PIN' : 'Set 4-Digit PIN'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>

          <View style={styles.separator} />

          <View style={styles.stackedRow}>
            <Text style={styles.rowLabel}>Re-lock Timer</Text>
            <View style={styles.pillGroup}>
              {RELOCK_TIMEOUT_OPTIONS.map((opt) => {
                const active = relockTimeout === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[styles.optionPill, active && styles.optionPillActive]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setRelockTimeout(opt.value as RelockTimeout);
                    }}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        active && styles.optionPillTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.separator} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="eye-off" size={18} color={colors.incognito} />
              <Text style={styles.rowLabel}>Incognito Mode</Text>
            </View>
            <Switch
              value={incognitoMode}
              onValueChange={setIncognitoMode}
              trackColor={{ false: '#39393D', true: colors.incognito }}
            />
          </View>

          <View style={styles.separator} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="shield-checkmark" size={18} color={colors.success} />
              <Text style={styles.rowLabel}>App Switcher Blur Shield</Text>
            </View>
            <Switch
              value={privacyShieldEnabled}
              onValueChange={setPrivacyShieldEnabled}
              trackColor={{ false: '#39393D', true: colors.success }}
            />
          </View>
        </View>
        <Text style={styles.footerNote}>
          Playback WebViews always run in non-persistent incognito storage. Incognito Mode
          additionally pauses watch and search history recording.
        </Text>

        {/* Playback & Shield */}
        <Text style={styles.sectionHeader}>Playback & Shield</Text>
        <View style={styles.group}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="shield" size={18} color={colors.success} />
              <View>
                <Text style={styles.rowLabel}>Native Content Blocker</Text>
                <Text style={styles.rowSub}>
                  WKContentRuleList + JS hardening (restart applies native rules)
                </Text>
              </View>
            </View>
            <Switch
              value={contentBlockerEnabled}
              onValueChange={setContentBlockerEnabled}
              trackColor={{ false: '#39393D', true: colors.success }}
            />
          </View>

          <View style={styles.separator} />

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Blocked Popups & Overlays</Text>
            <Text style={styles.rowValue}>{lifetimeBlockedCount}</Text>
          </View>

          <View style={styles.separator} />

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Default HD Only</Text>
            <Switch
              value={hdOnlyDefault}
              onValueChange={setHdOnlyDefault}
              trackColor={{ false: '#39393D', true: colors.accent }}
            />
          </View>

          <View style={styles.separator} />

          <View style={styles.stackedRow}>
            <Text style={styles.rowLabel}>Eporner Content Filter</Text>
            <Text style={styles.rowSub}>Applies to Feed and Search</Text>
            <View style={styles.filterGrid}>
              {CONTENT_PREFERENCE_OPTIONS.map((opt) => {
                const active = contentPreference === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[styles.filterPill, active && styles.optionPillActive]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setContentPreference(opt.value);
                    }}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        active && styles.optionPillTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Providers */}
        <Text style={styles.sectionHeader}>Providers</Text>
        <View style={styles.group}>
          {providers.map((provider, idx) => (
            <React.Fragment key={provider.id}>
              {idx > 0 ? <View style={styles.separator} /> : null}
              <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <View style={styles.statusDot} />
                  <View>
                    <Text style={styles.rowLabel}>{provider.name}</Text>
                    <Text style={styles.rowSub}>{provider.description}</Text>
                  </View>
                </View>
                <Text style={styles.rowValue}>
                  {provider.id === activeProviderId ? 'Active' : 'Ready'}
                </Text>
              </View>
            </React.Fragment>
          ))}
        </View>

        {/* Data & Storage */}
        <Text style={styles.sectionHeader}>Data & Storage</Text>
        <View style={styles.group}>
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => {
              Alert.alert('Clear Watch History', 'Delete all local watch history?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearHistory },
              ]);
            }}
          >
            <Text style={styles.rowLabel}>Clear Watch History</Text>
            <Text style={styles.rowValue}>{historyCount}</Text>
          </Pressable>

          <View style={styles.separator} />

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => {
              Alert.alert('Clear Recent Searches', 'Delete all saved search queries?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearRecentSearches },
              ]);
            }}
          >
            <Text style={styles.rowLabel}>Clear Recent Searches</Text>
            <Text style={styles.rowValue}>{searchesCount}</Text>
          </Pressable>

          <View style={styles.separator} />

          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={handleClearAll}
          >
            <Text style={styles.destructiveText}>Clear All Local Data</Text>
          </Pressable>
        </View>

        {/* About */}
        <Text style={styles.sectionHeader}>About</Text>
        <View style={styles.group}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>App</Text>
            <Text style={styles.rowValue}>{appName}</Text>
          </View>
          <View style={styles.separator} />
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Version</Text>
            <Text style={styles.rowValue}>{appVersion}</Text>
          </View>
          <View style={styles.separator} />
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Bundle ID</Text>
            <Text style={styles.rowValueSmall}>{bundleId}</Text>
          </View>
        </View>
      </ScrollView>

      <PinSetupModal
        visible={pinModal !== null}
        mode={pinModal ?? 'create'}
        onCancel={() => setPinModal(null)}
        onSuccess={() => {
          setPinModal(null);
          setLockEnabled(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  screenTitle: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: spacing.md,
  },
  sectionHeader: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: spacing.sm,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  group: {
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceElevated,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  stackedRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  rowLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  rowSub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  disabledText: {
    color: colors.textTertiary,
  },
  rowValue: {
    color: colors.textSecondary,
    fontSize: 15,
    ...tabularNums,
  },
  rowValueSmall: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
    marginLeft: spacing.lg,
  },
  pillGroup: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 2,
  },
  filterPill: {
    minWidth: '22%',
    flexGrow: 1,
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionPill: {
    flex: 1,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  optionPillText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  optionPillTextActive: {
    color: colors.textPrimary,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  destructiveText: {
    color: colors.destructive,
    fontSize: 15,
    fontWeight: '600',
  },
  footerNote: {
    color: colors.textTertiary,
    fontSize: 12,
    lineHeight: 16,
    marginHorizontal: spacing.sm,
    marginTop: spacing.xs,
  },
});
