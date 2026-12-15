import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/AuroraBackground';
import { BackupModal } from '@/components/BackupModal';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { LoopFilterSheet } from '@/components/LoopFilterSheet';
import { PinSetupModal } from '@/components/PinSetupModal';
import { VaultTelemetryModal } from '@/components/VaultTelemetryModal';
import { getShieldRank } from '@/services/easterEggs/shieldRanks';
import {
  getDisplayContentPreferenceLabel,
  getDisplayProviderDescription,
  getDisplayProviderName,
  getDisplayTag,
} from '@/services/privacy/kittenMode';
import { countActiveLoopFilterOverrides } from '@/services/privacy/loopContentFilter';
import { getConcretePhotoProviders } from '@/services/providers/photoRegistry';
import { getConcreteProviders } from '@/services/providers/registry';
import { CONTENT_PREFERENCE_OPTIONS } from '@/services/providers/types';
import {
  RELOCK_TIMEOUT_OPTIONS,
  type RelockTimeout,
} from '@/services/security/lockPolicy';
import { clearDecoyPin, hasDecoyPin, hasPin } from '@/services/security/pin';
import { clearAllLocalData } from '@/services/storage/clearAll';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useLoopsStore } from '@/store/useLoopsStore';
import { usePhotosStore } from '@/store/usePhotosStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { getAvailableAccentThemes } from '@/theme/accents';
import {
  colors,
  radii,
  spacing,
  TAB_BAR_CLEARANCE,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';
import { DEFAULT_APP_VERSION, formatAppVersionDisplay } from '@/utils/appVersion';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [pinModal, setPinModal] = useState<{
    mode: 'create' | 'change' | 'decoy';
    session: number;
  } | null>(null);
  const [backupSession, setBackupSession] = useState<number | null>(null);
  const [telemetrySession, setTelemetrySession] = useState<number | null>(null);
  const [loopFilterSession, setLoopFilterSession] = useState<number | null>(null);
  const [mutedInput, setMutedInput] = useState('');
  const [versionHint, setVersionHint] = useState<string | null>(null);
  const versionTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const versionHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lockEnabled = useSettingsStore((s) => s.lockEnabled);
  const biometricsEnabled = useSettingsStore((s) => s.biometricsEnabled);
  const decoyPinEnabled = useSettingsStore((s) => s.decoyPinEnabled);
  const relockTimeout = useSettingsStore((s) => s.relockTimeout);
  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const mutedTags = useSettingsStore((s) => s.mutedTags);
  const privacyShieldEnabled = useSettingsStore((s) => s.privacyShieldEnabled);
  const contentBlockerEnabled = useSettingsStore((s) => s.contentBlockerEnabled);
  const hdOnlyDefault = useSettingsStore((s) => s.hdOnlyDefault);
  const contentPreference = useSettingsStore((s) => s.contentPreference);
  const lifetimeBlockedCount = useSettingsStore((s) => s.lifetimeBlockedCount);
  const activeProviderId = useSettingsStore((s) => s.activeProviderId);
  const activePhotoProvider = usePhotosStore((s) => s.activePhotoProvider);
  const accentTheme = useSettingsStore((s) => s.accentTheme);
  const phosphorThemeUnlocked = useSettingsStore((s) => s.phosphorThemeUnlocked);

  const setLockEnabled = useSettingsStore((s) => s.setLockEnabled);
  const setBiometricsEnabled = useSettingsStore((s) => s.setBiometricsEnabled);
  const setDecoyPinEnabled = useSettingsStore((s) => s.setDecoyPinEnabled);
  const setRelockTimeout = useSettingsStore((s) => s.setRelockTimeout);
  const setIncognitoMode = useSettingsStore((s) => s.setIncognitoMode);
  const setKittenMode = useSettingsStore((s) => s.setKittenMode);
  const addMutedTag = useSettingsStore((s) => s.addMutedTag);
  const removeMutedTag = useSettingsStore((s) => s.removeMutedTag);
  const clearMutedTags = useSettingsStore((s) => s.clearMutedTags);
  const setPrivacyShieldEnabled = useSettingsStore((s) => s.setPrivacyShieldEnabled);
  const setContentBlockerEnabled = useSettingsStore((s) => s.setContentBlockerEnabled);
  const setHdOnlyDefault = useSettingsStore((s) => s.setHdOnlyDefault);
  const setContentPreference = useSettingsStore((s) => s.setContentPreference);
  const setAccentTheme = useSettingsStore((s) => s.setAccentTheme);
  const unlockPhosphorTheme = useSettingsStore((s) => s.unlockPhosphorTheme);

  const historyCount = useLibraryStore((s) => s.history.length);
  const searchesCount = useLibraryStore((s) => s.recentSearches.length);
  const bookmarksCount = useLibraryStore((s) => s.bookmarks.length);
  const favoritePhotosCount = usePhotosStore((s) => s.favoritePhotos.length);
  const loopFilterPrefs = useLoopsStore((s) => s.filterPrefs);
  const loopFilterOverrideCount = countActiveLoopFilterOverrides(loopFilterPrefs);
  const clearHistory = useLibraryStore((s) => s.clearHistory);
  const clearRecentSearches = useLibraryStore((s) => s.clearRecentSearches);

  const providers = getConcreteProviders();
  const photoProviders = getConcretePhotoProviders();
  const accentOptions = getAvailableAccentThemes(phosphorThemeUnlocked);
  const shieldRank = getShieldRank(lifetimeBlockedCount);
  const appName = Constants.expoConfig?.name ?? 'Slate';
  const appVersion = Constants.expoConfig?.version ?? DEFAULT_APP_VERSION;
  const buildNumber = Constants.expoConfig?.ios?.buildNumber;
  const formattedVersion = formatAppVersionDisplay(appVersion, buildNumber);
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
      setPinModal({ mode: 'create', session: lockSessionId });
    }
  };

  const handleToggleDecoyPin = async (next: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    if (!next) {
      setDecoyPinEnabled(false);
      await clearDecoyPin();
      return;
    }
    const exists = await hasDecoyPin();
    if (exists) {
      setDecoyPinEnabled(true);
    } else {
      setPinModal({ mode: 'decoy', session: lockSessionId });
    }
  };

  const handleVersionTap = () => {
    if (phosphorThemeUnlocked) {
      Haptics.selectionAsync().catch(() => {});
      setTelemetrySession(lockSessionId);
      return;
    }

    const now = Date.now();
    const count =
      now - versionTapRef.current.lastAt > 1200 ? 1 : versionTapRef.current.count + 1;
    versionTapRef.current = { count, lastAt: now };

    if (versionHintTimerRef.current) clearTimeout(versionHintTimerRef.current);

    if (count >= 7) {
      versionTapRef.current = { count: 0, lastAt: 0 };
      setVersionHint(null);
      unlockPhosphorTheme();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTelemetrySession(lockSessionId);
    } else if (count >= 4) {
      Haptics.selectionAsync().catch(() => {});
      const remaining = 7 - count;
      setVersionHint(`${remaining} ${remaining === 1 ? 'tap' : 'taps'} away…`);
      versionHintTimerRef.current = setTimeout(() => setVersionHint(null), 1500);
    }
  };

  const handleAddMutedTags = () => {
    const added = addMutedTag(mutedInput);
    if (added.length > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setMutedInput('');
  };

  const handleClearMutedTags = () => {
    Alert.alert('Clear Muted Tags', 'Remove all muted tags across Videos and Photos?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearMutedTags },
    ]);
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Local Data',
      'This deletes all bookmarks, saved photos, saved loops, collections, muted tags, watch history, recent searches, settings, and your saved PINs.',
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

  const groupStyle = [
    styles.group,
    {
      backgroundColor: accent.surfaceTint,
      borderColor: accent.borderSubtle,
    },
  ];
  const sepStyle = [styles.separator, { backgroundColor: accent.borderSubtle }];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AuroraBackground />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE + 12 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenTitle}>Settings</Text>

        {/* Appearance */}
        <Text style={styles.sectionHeader}>Appearance</Text>
        <View style={groupStyle}>
          <View style={styles.previewWrap}>
            <LinearGradient
              colors={[...accent.ambientGradient]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.themePreview,
                {
                  backgroundColor: accent.surfaceElevatedTint,
                  borderColor: accent.borderSubtle,
                },
              ]}
            >
              <View style={styles.previewLeft}>
                <View style={[styles.previewSwatch, { backgroundColor: accent.color }]} />
                <View>
                  <Text style={styles.previewTitle}>{accent.label}</Text>
                  <Text style={styles.previewSub}>Aurora UI · Frosted Glass</Text>
                </View>
              </View>
              <LiquidGlassSurface
                variant="regular"
                borderRadius={radii.pill}
                borderColor={accent.borderStrong}
                style={styles.previewBadge}
              >
                <Text style={[styles.previewBadgeText, { color: accent.color }]}>Active</Text>
              </LiquidGlassSurface>
            </LinearGradient>
          </View>

          <View style={sepStyle} />

          <View style={styles.stackedRow}>
            <Text style={styles.rowLabel}>Accent Theme</Text>
            <View style={styles.accentGrid}>
              {accentOptions.map((opt) => {
                const active = accentTheme === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    style={[
                      styles.accentPill,
                      {
                        backgroundColor: active ? opt.tintStrong : opt.surfaceElevatedTint,
                        borderColor: active ? opt.color : opt.borderSubtle,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setAccentTheme(opt.id);
                    }}
                  >
                    <View style={[styles.accentDot, { backgroundColor: opt.color }]} />
                    <Text
                      style={[
                        styles.accentPillText,
                        active && { color: colors.textPrimary, fontWeight: '700' },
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

        {/* Privacy & Security */}
        <Text style={styles.sectionHeader}>Privacy & Security</Text>
        <View style={groupStyle}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="lock-closed" size={16} color={accent.color} />
              </View>
              <Text style={styles.rowLabel}>App Lock (PIN / Face ID)</Text>
            </View>
            <Switch
              value={lockEnabled}
              onValueChange={handleToggleLock}
              trackColor={{ false: '#39393D', true: accent.color }}
            />
          </View>

          <View style={sepStyle} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="scan-outline" size={16} color={accent.color} />
              </View>
              <Text style={[styles.rowLabel, !lockEnabled && styles.disabledText]}>
                Face ID / Touch ID
              </Text>
            </View>
            <Switch
              value={biometricsEnabled}
              disabled={!lockEnabled}
              onValueChange={setBiometricsEnabled}
              trackColor={{ false: '#39393D', true: accent.color }}
            />
          </View>

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => setPinModal({ mode: 'change', session: lockSessionId })}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="keypad-outline" size={16} color={accent.color} />
              </View>
              <Text style={styles.rowLabel}>
                {lockEnabled ? 'Change 4-Digit PIN' : 'Set 4-Digit PIN'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>

          <View style={sepStyle} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="calculator-outline" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.rowLabel, !lockEnabled && styles.disabledText]}>
                  Decoy PIN (Boss Mode)
                </Text>
                <Text style={styles.rowSub}>
                  Opens a working calculator; type 1337= or hold AC to return
                </Text>
              </View>
            </View>
            <Switch
              value={decoyPinEnabled}
              disabled={!lockEnabled}
              onValueChange={handleToggleDecoyPin}
              trackColor={{ false: '#39393D', true: accent.color }}
            />
          </View>

          {decoyPinEnabled && lockEnabled ? (
            <>
              <View style={sepStyle} />
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: accent.surfaceElevatedTint },
                ]}
                onPress={() => setPinModal({ mode: 'decoy', session: lockSessionId })}
              >
                <View style={styles.rowLeft}>
                  <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                    <Ionicons name="key-outline" size={16} color={accent.color} />
                  </View>
                  <Text style={styles.rowLabel}>Change Decoy PIN</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
              </Pressable>
            </>
          ) : null}

          <View style={sepStyle} />

          <View style={styles.stackedRow}>
            <Text style={styles.rowLabel}>Re-lock Timer</Text>
            <View style={styles.pillGroup}>
              {RELOCK_TIMEOUT_OPTIONS.map((opt) => {
                const active = relockTimeout === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[
                      styles.optionPill,
                      {
                        backgroundColor: active ? accent.color : accent.surfaceElevatedTint,
                        borderColor: active ? accent.color : accent.borderSubtle,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setRelockTimeout(opt.value as RelockTimeout);
                    }}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        active && { color: accent.onAccent, fontWeight: '700' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={sepStyle} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: colors.incognitoTint }]}>
                <Ionicons name="eye-off" size={16} color={colors.incognito} />
              </View>
              <Text style={styles.rowLabel}>Incognito Mode</Text>
            </View>
            <Switch
              value={incognitoMode}
              onValueChange={setIncognitoMode}
              trackColor={{ false: '#39393D', true: colors.incognito }}
            />
          </View>

          <View style={sepStyle} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="paw" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Kitten Mode</Text>
                <Text style={styles.rowSub}>
                  Replace thumbnails, titles & labels with kittens
                </Text>
              </View>
            </View>
            <Switch
              value={kittenMode}
              onValueChange={setKittenMode}
              trackColor={{ false: '#39393D', true: accent.color }}
            />
          </View>

          <View style={sepStyle} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: colors.successTint }]}>
                <Ionicons name="shield-checkmark" size={16} color={colors.success} />
              </View>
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
          Playback WebViews always run in non-persistent incognito storage. Tip: tap Slate 3× on
          Feed for Calculator — type 1337= to return, or 738= (PET) / 228= (CAT) to toggle
          Kitten Mode.
        </Text>

        {/* Playback & Shield */}
        <Text style={styles.sectionHeader}>Playback & Shield</Text>
        <View style={groupStyle}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: colors.successTint }]}>
                <Ionicons name="shield" size={16} color={colors.success} />
              </View>
              <View style={styles.flexOne}>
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

          <View style={sepStyle} />

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Blocked Popups & Overlays</Text>
            <Text style={[styles.rowValue, { color: accent.color, fontWeight: '600' }]}>
              {lifetimeBlockedCount}
            </Text>
          </View>

          <View style={sepStyle} />

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Shield Rank</Text>
            <Text style={[styles.rowValue, { color: colors.success, fontWeight: '600' }]}>
              {shieldRank.title}
            </Text>
          </View>

          <View style={sepStyle} />

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Default HD Only</Text>
            <Switch
              value={hdOnlyDefault}
              onValueChange={setHdOnlyDefault}
              trackColor={{ false: '#39393D', true: accent.color }}
            />
          </View>

          <View style={sepStyle} />

          <View style={styles.stackedRow}>
            <Text style={styles.rowLabel}>Content Filter</Text>
            <Text style={styles.rowSub}>Applies to Feed and Search</Text>
            <View style={styles.filterGrid}>
              {CONTENT_PREFERENCE_OPTIONS.map((opt) => {
                const active = contentPreference === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? accent.color : accent.surfaceElevatedTint,
                        borderColor: active ? accent.color : accent.borderSubtle,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setContentPreference(opt.value);
                    }}
                  >
                    <Text
                      style={[
                        styles.optionPillText,
                        active && { color: accent.onAccent, fontWeight: '700' },
                      ]}
                    >
                      {getDisplayContentPreferenceLabel(opt.value, kittenMode)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={sepStyle} />

          <View style={styles.stackedRow}>
            <View style={styles.mutedHeaderRow}>
              <View style={styles.mutedTitleWrap}>
                <Text style={styles.rowLabel}>Muted Tags</Text>
                {mutedTags.length > 0 ? (
                  <View
                    style={[
                      styles.mutedCountBadge,
                      {
                        backgroundColor: accent.tint,
                        borderColor: accent.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.mutedCountText, { color: accent.color }]}>
                      {mutedTags.length}
                    </Text>
                  </View>
                ) : null}
              </View>
              {mutedTags.length > 0 ? (
                <Pressable onPress={handleClearMutedTags} hitSlop={8}>
                  <Text style={styles.mutedClearText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.rowSub}>
              Hides matching videos in Feed/Search and excludes tags in Photos
            </Text>
            <View style={styles.mutedInputRow}>
              <TextInput
                value={mutedInput}
                onChangeText={setMutedInput}
                placeholder="Add tag(s) to mute…"
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleAddMutedTags}
                style={[
                  styles.mutedInput,
                  {
                    backgroundColor: accent.surfaceElevatedTint,
                    borderColor: accent.borderSubtle,
                  },
                ]}
              />
              <Pressable
                onPress={handleAddMutedTags}
                disabled={!mutedInput.trim()}
                style={({ pressed }) => [
                  styles.mutedAddBtn,
                  { backgroundColor: accent.color },
                  !mutedInput.trim() && styles.mutedAddBtnDisabled,
                  pressed && styles.mutedPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Add muted tag"
              >
                <Ionicons name="add" size={20} color={accent.onAccent} />
              </Pressable>
            </View>
            {mutedTags.length > 0 ? (
              <View style={styles.mutedChipsWrap}>
                {mutedTags.map((tag) => {
                  const displayTag = getDisplayTag(tag, kittenMode);
                  return (
                    <Pressable
                      key={tag}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        removeMutedTag(tag);
                      }}
                      style={({ pressed }) => [
                        styles.mutedChip,
                        {
                          backgroundColor: accent.surfaceElevatedTint,
                          borderColor: accent.borderSubtle,
                        },
                        pressed && styles.mutedPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Unmute ${displayTag}`}
                    >
                      <Text style={styles.mutedChipText}>
                        <Text style={{ color: accent.color }}>#</Text>
                        {displayTag}
                      </Text>
                      <Ionicons name="close" size={13} color={colors.textSecondary} />
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => setLoopFilterSession(lockSessionId)}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="infinite" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>
                  {kittenMode ? 'Cozy Loop Filter' : 'Loops Content Filter'}
                </Text>
                <Text style={styles.rowSub}>
                  {loopFilterOverrideCount === 0
                    ? kittenMode
                      ? 'Classic sunlit clips only'
                      : 'Straight & Sapphic only'
                    : `${loopFilterOverrideCount} custom ${loopFilterOverrideCount === 1 ? 'rule' : 'rules'} active`}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>
        </View>

        {/* Providers */}
        <Text style={styles.sectionHeader}>Providers</Text>
        <View style={groupStyle}>
          {providers.map((provider, idx) => {
            const isActive = activeProviderId === 'all' || provider.id === activeProviderId;
            return (
              <React.Fragment key={provider.id}>
                {idx > 0 ? <View style={sepStyle} /> : null}
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: isActive ? colors.success : colors.textTertiary },
                      ]}
                    />
                    <View style={styles.flexOne}>
                      <Text style={styles.rowLabel}>
                        {getDisplayProviderName(provider.id, provider.name, kittenMode)}
                      </Text>
                      <Text style={styles.rowSub}>
                        {getDisplayProviderDescription(
                          provider.id,
                          provider.description,
                          kittenMode,
                        )}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.providerBadge,
                      isActive
                        ? { backgroundColor: accent.tint, borderColor: accent.borderSubtle }
                        : { backgroundColor: accent.surfaceElevatedTint, borderColor: colors.hairline },
                    ]}
                  >
                    <Text
                      style={[
                        styles.providerBadgeText,
                        { color: isActive ? accent.color : colors.textSecondary },
                      ]}
                    >
                      {isActive ? 'Active' : 'Ready'}
                    </Text>
                  </View>
                </View>
              </React.Fragment>
            );
          })}
        </View>

        {/* Photo Providers */}
        <Text style={styles.sectionHeader}>Photo Providers</Text>
        <View style={groupStyle}>
          {photoProviders.map((provider, idx) => {
            const isActive =
              activePhotoProvider === 'all' || provider.id === activePhotoProvider;
            return (
              <React.Fragment key={provider.id}>
                {idx > 0 ? <View style={sepStyle} /> : null}
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: isActive ? colors.success : colors.textTertiary },
                      ]}
                    />
                    <View style={styles.flexOne}>
                      <Text style={styles.rowLabel}>
                        {getDisplayProviderName(provider.id, provider.name, kittenMode)}
                      </Text>
                      <Text style={styles.rowSub}>
                        {getDisplayProviderDescription(
                          provider.id,
                          provider.description,
                          kittenMode,
                        )}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.providerBadge,
                      isActive
                        ? { backgroundColor: accent.tint, borderColor: accent.borderSubtle }
                        : {
                            backgroundColor: accent.surfaceElevatedTint,
                            borderColor: colors.hairline,
                          },
                    ]}
                  >
                    <Text
                      style={[
                        styles.providerBadgeText,
                        { color: isActive ? accent.color : colors.textSecondary },
                      ]}
                    >
                      {isActive ? 'Active' : 'Ready'}
                    </Text>
                  </View>
                </View>
              </React.Fragment>
            );
          })}
        </View>

        {/* Data & Storage */}
        <Text style={styles.sectionHeader}>Data & Storage</Text>
        <View style={groupStyle}>
          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => setBackupSession(lockSessionId)}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="archive-outline" size={16} color={accent.color} />
              </View>
              <Text style={styles.rowLabel}>Export / Import Backup (JSON)</Text>
            </View>
            <Text style={[styles.rowValue, { color: accent.color, fontWeight: '600' }]}>
              {bookmarksCount + favoritePhotosCount}
            </Text>
          </Pressable>

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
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

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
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

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={handleClearAll}
          >
            <Text style={styles.destructiveText}>Clear All Local Data</Text>
          </Pressable>
        </View>

        {/* About */}
        <Text style={styles.sectionHeader}>About</Text>
        <View style={groupStyle}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>App</Text>
            <Text style={styles.rowValue}>{appName}</Text>
          </View>
          <View style={sepStyle} />
          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={handleVersionTap}
          >
            <Text style={styles.rowLabel}>Version</Text>
            <Text style={styles.rowValue}>{versionHint ?? formattedVersion}</Text>
          </Pressable>
          <View style={sepStyle} />
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Bundle ID</Text>
            <Text style={styles.rowValueSmall}>{bundleId}</Text>
          </View>
        </View>
      </ScrollView>

      <PinSetupModal
        visible={pinModal !== null}
        mode={pinModal?.mode ?? 'create'}
        openedSession={pinModal?.session}
        onCancel={() => setPinModal(null)}
        onSuccess={() => {
          const finishedMode = pinModal?.mode;
          setPinModal(null);
          if (finishedMode === 'decoy') {
            setDecoyPinEnabled(true);
          } else {
            setLockEnabled(true);
          }
        }}
      />

      <BackupModal
        key={`backup_${backupSession ?? 'closed'}`}
        visible={backupSession !== null}
        openedSession={backupSession ?? -1}
        onClose={() => setBackupSession(null)}
      />

      <VaultTelemetryModal
        key={`telemetry_${telemetrySession ?? 'closed'}`}
        visible={telemetrySession !== null}
        openedSession={telemetrySession ?? -1}
        onClose={() => setTelemetrySession(null)}
      />

      <LoopFilterSheet
        visible={loopFilterSession !== null}
        openedSession={loopFilterSession ?? -1}
        onClose={() => setLoopFilterSession(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  screenTitle: {
    color: colors.textPrimary,
    ...typography.largeTitle,
    marginBottom: spacing.sm,
  },
  sectionHeader: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginLeft: spacing.sm,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  group: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  previewWrap: {
    padding: spacing.md,
  },
  themePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  previewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  previewSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  previewTitle: {
    color: colors.textPrimary,
    ...typography.headline,
  },
  previewSub: {
    color: colors.textSecondary,
    ...typography.caption1,
  },
  previewBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  previewBadgeText: {
    ...typography.caption1,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  stackedRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  rowLabel: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '500',
  },
  rowSub: {
    color: colors.textSecondary,
    ...typography.caption1,
    marginTop: 2,
  },
  disabledText: {
    color: colors.textTertiary,
  },
  rowValue: {
    color: colors.textSecondary,
    ...typography.subhead,
    ...tabularNums,
  },
  rowValueSmall: {
    color: colors.textSecondary,
    ...typography.footnote,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg,
  },
  accentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 2,
  },
  accentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  accentDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  accentPillText: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '600',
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
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionPill: {
    flex: 1,
    height: 36,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionPillText: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '600',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  providerBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  providerBadgeText: {
    ...typography.caption1,
    fontWeight: '700',
  },
  destructiveText: {
    color: colors.destructive,
    ...typography.subhead,
    fontWeight: '600',
  },
  footerNote: {
    color: colors.textTertiary,
    ...typography.caption1,
    marginHorizontal: spacing.sm,
    marginTop: spacing.xs,
  },
  mutedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mutedTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  mutedCountBadge: {
    minWidth: 20,
    height: 18,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mutedCountText: {
    ...typography.caption2,
    fontWeight: '700',
    ...tabularNums,
  },
  mutedClearText: {
    color: colors.destructive,
    ...typography.footnote,
    fontWeight: '600',
  },
  mutedInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  mutedInput: {
    flex: 1,
    height: 40,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    ...typography.subhead,
  },
  mutedAddBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mutedAddBtnDisabled: {
    opacity: 0.4,
  },
  mutedChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  mutedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  mutedChipText: {
    color: colors.textPrimary,
    ...typography.caption1,
    fontWeight: '600',
  },
  mutedPressed: {
    opacity: 0.72,
  },
});
