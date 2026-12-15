import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { getShieldRank } from '@/services/easterEggs/shieldRanks';
import {
  getDisplayProviderDescription,
  getDisplayProviderName,
} from '@/services/privacy/kittenMode';
import { getPhotoProviders } from '@/services/providers/photoRegistry';
import { getProviders } from '@/services/providers/registry';
import {
  RELOCK_TIMEOUT_OPTIONS,
  type RelockTimeout,
} from '@/services/security/lockPolicy';
import { clearAllLocalData } from '@/services/storage/clearAll';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useLoopsStore } from '@/store/useLoopsStore';
import { usePhotosStore } from '@/store/usePhotosStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { getAvailableAccentThemes } from '@/theme/accents';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface SheetBaseProps {
  visible: boolean;
  openedSession: number;
  onClose: () => void;
}

interface SettingsSheetShellProps extends SheetBaseProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

function SettingsSheetShell({
  visible,
  openedSession,
  title,
  subtitle,
  onClose,
  children,
}: SettingsSheetShellProps) {
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const modalVisible =
    visible &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession === lockSessionId;

  return (
    <Modal
      visible={modalVisible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <LiquidGlassSurface
          variant="regular"
          borderRadius={radii.xl}
          borderColor={accent.borderSubtle}
          style={styles.sheet}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable
              onPress={onClose}
              style={styles.doneBtn}
              accessibilityRole="button"
              accessibilityLabel="Done"
            >
              <Text style={[styles.doneText, { color: accent.color }]}>Done</Text>
            </Pressable>
          </View>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {children}
          </ScrollView>
        </LiquidGlassSurface>
      </View>
    </Modal>
  );
}

export function AppearanceSheet({ visible, openedSession, onClose }: SheetBaseProps) {
  const accent = useAccent();
  const accentTheme = useSettingsStore((s) => s.accentTheme);
  const phosphorThemeUnlocked = useSettingsStore((s) => s.phosphorThemeUnlocked);
  const setAccentTheme = useSettingsStore((s) => s.setAccentTheme);
  const accentOptions = getAvailableAccentThemes(phosphorThemeUnlocked);

  return (
    <SettingsSheetShell
      visible={visible}
      openedSession={openedSession}
      title="Theme & Accent"
      subtitle="Personalize Aurora glows, glass borders, and active highlights."
      onClose={onClose}
    >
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

      <Text style={styles.sectionLabel}>Accent Palette</Text>
      <View style={styles.accentGrid}>
        {accentOptions.map((opt) => {
          const active = accentTheme === opt.id;
          return (
            <Pressable
              key={opt.id}
              style={({ pressed }) => [
                styles.accentPill,
                {
                  backgroundColor: active ? opt.tintStrong : opt.surfaceElevatedTint,
                  borderColor: active ? opt.color : opt.borderSubtle,
                },
                pressed && styles.pressed,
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
    </SettingsSheetShell>
  );
}

export function PlaybackShieldSheet({
  visible,
  openedSession,
  onClose,
}: SheetBaseProps) {
  const accent = useAccent();
  const contentBlockerEnabled = useSettingsStore((s) => s.contentBlockerEnabled);
  const hdOnlyDefault = useSettingsStore((s) => s.hdOnlyDefault);
  const lifetimeBlockedCount = useSettingsStore((s) => s.lifetimeBlockedCount);
  const setContentBlockerEnabled = useSettingsStore((s) => s.setContentBlockerEnabled);
  const setHdOnlyDefault = useSettingsStore((s) => s.setHdOnlyDefault);

  const shieldRank = getShieldRank(lifetimeBlockedCount);
  const groupStyle = [
    styles.groupCard,
    {
      backgroundColor: accent.surfaceTint,
      borderColor: accent.borderSubtle,
    },
  ];
  const sepStyle = [styles.separator, { backgroundColor: accent.borderSubtle }];

  return (
    <SettingsSheetShell
      visible={visible}
      openedSession={openedSession}
      title="Playback & Ad-Shield"
      subtitle="Hardened playback WebViews and default video quality."
      onClose={onClose}
    >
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
            onValueChange={(next) => {
              Haptics.selectionAsync().catch(() => {});
              setContentBlockerEnabled(next);
            }}
            trackColor={{ false: '#39393D', true: colors.success }}
          />
        </View>

        <View style={sepStyle} />

        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
              <Ionicons name="sparkles-outline" size={16} color={accent.color} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.rowLabel}>Default HD Only</Text>
              <Text style={styles.rowSub}>
                Prefer HD streams on Feed and Search
              </Text>
            </View>
          </View>
          <Switch
            value={hdOnlyDefault}
            onValueChange={(next) => {
              Haptics.selectionAsync().catch(() => {});
              setHdOnlyDefault(next);
            }}
            trackColor={{ false: '#39393D', true: accent.color }}
          />
        </View>
      </View>

      <Text style={styles.sectionLabel}>Shield Telemetry</Text>
      <View style={groupStyle}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Blocked Popups & Overlays</Text>
          <Text style={[styles.rowValue, { color: accent.color, fontWeight: '700' }]}>
            {lifetimeBlockedCount}
          </Text>
        </View>
        <View style={sepStyle} />
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Shield Rank</Text>
          <Text style={[styles.rowValue, { color: colors.success, fontWeight: '700' }]}>
            {shieldRank.title}
          </Text>
        </View>
      </View>
    </SettingsSheetShell>
  );
}

interface SecurityLockSheetProps extends SheetBaseProps {
  onToggleLock: (next: boolean) => void;
  onToggleDecoyPin: (next: boolean) => void;
  onRequestPin: (mode: 'change' | 'decoy') => void;
}

export function SecurityLockSheet({
  visible,
  openedSession,
  onClose,
  onToggleLock,
  onToggleDecoyPin,
  onRequestPin,
}: SecurityLockSheetProps) {
  const accent = useAccent();
  const lockEnabled = useSettingsStore((s) => s.lockEnabled);
  const biometricsEnabled = useSettingsStore((s) => s.biometricsEnabled);
  const decoyPinEnabled = useSettingsStore((s) => s.decoyPinEnabled);
  const relockTimeout = useSettingsStore((s) => s.relockTimeout);
  const privacyShieldEnabled = useSettingsStore((s) => s.privacyShieldEnabled);

  const setBiometricsEnabled = useSettingsStore((s) => s.setBiometricsEnabled);
  const setRelockTimeout = useSettingsStore((s) => s.setRelockTimeout);
  const setPrivacyShieldEnabled = useSettingsStore((s) => s.setPrivacyShieldEnabled);

  const groupStyle = [
    styles.groupCard,
    {
      backgroundColor: accent.surfaceTint,
      borderColor: accent.borderSubtle,
    },
  ];
  const sepStyle = [styles.separator, { backgroundColor: accent.borderSubtle }];

  return (
    <SettingsSheetShell
      visible={visible}
      openedSession={openedSession}
      title="App Lock & Security"
      subtitle="Protect Slate with PIN, Face ID, decoy calculator, and blur shield."
      onClose={onClose}
    >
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
            onValueChange={onToggleLock}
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
            onValueChange={(next) => {
              Haptics.selectionAsync().catch(() => {});
              setBiometricsEnabled(next);
            }}
            trackColor={{ false: '#39393D', true: accent.color }}
          />
        </View>

        <View style={sepStyle} />

        <Pressable
          style={({ pressed }) => [
            styles.row,
            pressed && { backgroundColor: accent.surfaceElevatedTint },
          ]}
          onPress={() => onRequestPin('change')}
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
                Opens calculator; type 1337= or hold AC to return
              </Text>
            </View>
          </View>
          <Switch
            value={decoyPinEnabled}
            disabled={!lockEnabled}
            onValueChange={onToggleDecoyPin}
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
              onPress={() => onRequestPin('decoy')}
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
      </View>

      <Text style={styles.sectionLabel}>Re-lock Timer</Text>
      <View style={groupStyle}>
        <View style={styles.stackedRow}>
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
            <View style={[styles.iconBadge, { backgroundColor: colors.successTint }]}>
              <Ionicons name="shield-checkmark" size={16} color={colors.success} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.rowLabel}>App Switcher Blur Shield</Text>
              <Text style={styles.rowSub}>Obscure preview when leaving the app</Text>
            </View>
          </View>
          <Switch
            value={privacyShieldEnabled}
            onValueChange={(next) => {
              Haptics.selectionAsync().catch(() => {});
              setPrivacyShieldEnabled(next);
            }}
            trackColor={{ false: '#39393D', true: colors.success }}
          />
        </View>
      </View>
    </SettingsSheetShell>
  );
}

export function SourcesSheet({ visible, openedSession, onClose }: SheetBaseProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const activeProviderId = useSettingsStore((s) => s.activeProviderId);
  const setActiveProviderId = useSettingsStore((s) => s.setActiveProviderId);
  const activePhotoProvider = usePhotosStore((s) => s.activePhotoProvider);
  const setActivePhotoProvider = usePhotosStore((s) => s.setActivePhotoProvider);

  const videoProviders = getProviders();
  const photoProviders = getPhotoProviders();

  const groupStyle = [
    styles.groupCard,
    {
      backgroundColor: accent.surfaceTint,
      borderColor: accent.borderSubtle,
    },
  ];
  const sepStyle = [styles.separator, { backgroundColor: accent.borderSubtle }];

  return (
    <SettingsSheetShell
      visible={visible}
      openedSession={openedSession}
      title="Media Sources"
      subtitle="Choose active Video and Photo sources across Slate."
      onClose={onClose}
    >
      <Text style={styles.sectionLabel}>Video Source</Text>
      <View style={groupStyle}>
        {videoProviders.map((provider, idx) => {
          const selected = provider.id === activeProviderId;
          return (
            <React.Fragment key={provider.id}>
              {idx > 0 ? <View style={sepStyle} /> : null}
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: accent.surfaceElevatedTint },
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveProviderId(provider.id);
                }}
              >
                <View style={styles.rowLeft}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: selected
                          ? colors.success
                          : colors.textTertiary,
                      },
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
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={21}
                  color={selected ? accent.color : colors.textTertiary}
                />
              </Pressable>
            </React.Fragment>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>Photo Source</Text>
      <View style={groupStyle}>
        {photoProviders.map((provider, idx) => {
          const selected = provider.id === activePhotoProvider;
          const kittenKey = provider.id === 'all' ? 'all-photos' : provider.id;
          return (
            <React.Fragment key={provider.id}>
              {idx > 0 ? <View style={sepStyle} /> : null}
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: accent.surfaceElevatedTint },
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActivePhotoProvider(provider.id);
                }}
              >
                <View style={styles.rowLeft}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: selected
                          ? colors.success
                          : colors.textTertiary,
                      },
                    ]}
                  />
                  <View style={styles.flexOne}>
                    <Text style={styles.rowLabel}>
                      {getDisplayProviderName(kittenKey, provider.name, kittenMode)}
                    </Text>
                    <Text style={styles.rowSub}>
                      {getDisplayProviderDescription(
                        kittenKey,
                        provider.description,
                        kittenMode,
                      )}
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={21}
                  color={selected ? accent.color : colors.textTertiary}
                />
              </Pressable>
            </React.Fragment>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>Loops Source</Text>
      <View style={groupStyle}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
              <Ionicons name="infinite" size={16} color={accent.color} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.rowLabel}>
                {kittenMode ? 'PurrSnaps Loops' : 'RedGIFs API v2'}
              </Text>
              <Text style={styles.rowSub}>
                {kittenMode
                  ? 'Vertical cozy short clips'
                  : 'RedGIFs API v2 · Vertical MP4'}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: accent.tint,
                borderColor: accent.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: accent.color }]}>Active</Text>
          </View>
        </View>
      </View>
    </SettingsSheetShell>
  );
}

export function StorageSheet({ visible, openedSession, onClose }: SheetBaseProps) {
  const accent = useAccent();
  const historyCount = useLibraryStore((s) => s.history.length);
  const videoSearchesCount = useLibraryStore((s) => s.recentSearches.length);
  const photoSearchesCount = usePhotosStore((s) => s.recentPhotoTags.length);
  const loopSearchesCount = useLoopsStore((s) => s.recentLoopTags.length);
  const totalSearchesCount =
    videoSearchesCount + photoSearchesCount + loopSearchesCount;

  const clearHistory = useLibraryStore((s) => s.clearHistory);
  const clearRecentSearches = useLibraryStore((s) => s.clearRecentSearches);
  const clearRecentPhotoTags = usePhotosStore((s) => s.clearRecentPhotoTags);
  const clearRecentLoopTags = useLoopsStore((s) => s.clearRecentLoopTags);

  const handleClearHistory = () => {
    Alert.alert('Clear Watch History', 'Delete all local watch history?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearHistory },
    ]);
  };

  const handleClearAllSearches = () => {
    Alert.alert(
      'Clear Recent Searches',
      'Delete saved recent searches across Videos, Photos, and Loops?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            clearRecentSearches();
            clearRecentPhotoTags();
            clearRecentLoopTags();
          },
        },
      ],
    );
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Local Data',
      'This deletes all bookmarks, saved photos, saved loops, collections, blocked tags, watch history, recent searches, settings, and your saved PINs.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Everything',
          style: 'destructive',
          onPress: async () => {
            await clearAllLocalData();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => {},
            );
            onClose();
          },
        },
      ],
    );
  };

  const groupStyle = [
    styles.groupCard,
    {
      backgroundColor: accent.surfaceTint,
      borderColor: accent.borderSubtle,
    },
  ];
  const sepStyle = [styles.separator, { backgroundColor: accent.borderSubtle }];

  return (
    <SettingsSheetShell
      visible={visible}
      openedSession={openedSession}
      title="Storage & Reset"
      subtitle="Clear local activity or wipe all saved data on this device."
      onClose={onClose}
    >
      <View style={groupStyle}>
        <Pressable
          style={({ pressed }) => [
            styles.row,
            pressed && { backgroundColor: accent.surfaceElevatedTint },
          ]}
          onPress={handleClearHistory}
        >
          <View style={styles.rowLeft}>
            <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
              <Ionicons name="time-outline" size={16} color={accent.color} />
            </View>
            <Text style={styles.rowLabel}>Clear Watch History</Text>
          </View>
          <Text style={styles.rowValue}>{historyCount}</Text>
        </Pressable>

        <View style={sepStyle} />

        <Pressable
          style={({ pressed }) => [
            styles.row,
            pressed && { backgroundColor: accent.surfaceElevatedTint },
          ]}
          onPress={handleClearAllSearches}
        >
          <View style={styles.rowLeft}>
            <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
              <Ionicons name="search-outline" size={16} color={accent.color} />
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.rowLabel}>Clear Recent Searches</Text>
              <Text style={styles.rowSub}>Videos, Photos & Loops</Text>
            </View>
          </View>
          <Text style={styles.rowValue}>{totalSearchesCount}</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionLabel}>Danger Zone</Text>
      <View style={groupStyle}>
        <Pressable
          style={({ pressed }) => [
            styles.row,
            pressed && { backgroundColor: accent.surfaceElevatedTint },
          ]}
          onPress={handleClearAll}
        >
          <View style={styles.rowLeft}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: 'rgba(255, 69, 58, 0.16)' },
              ]}
            >
              <Ionicons name="trash-outline" size={16} color={colors.destructive} />
            </View>
            <Text style={styles.destructiveText}>Clear All Local Data</Text>
          </View>
        </Pressable>
      </View>
    </SettingsSheetShell>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.lg,
  },
  sheet: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    maxHeight: '86%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: colors.textPrimary,
    ...typography.title2,
  },
  subtitle: {
    color: colors.textSecondary,
    ...typography.footnote,
    marginBottom: spacing.md,
  },
  doneBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  doneText: {
    ...typography.callout,
    fontWeight: '600',
  },
  body: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  sectionLabel: {
    color: colors.textSecondary,
    ...typography.caption1,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: spacing.sm,
  },
  groupCard: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  stackedRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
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
  rowValue: {
    color: colors.textSecondary,
    ...typography.subhead,
    ...tabularNums,
  },
  disabledText: {
    color: colors.textTertiary,
  },
  destructiveText: {
    color: colors.destructive,
    ...typography.subhead,
    fontWeight: '600',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.md,
  },
  themePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radii.lg,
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
  accentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  accentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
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
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badgeText: {
    ...typography.caption1,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.76,
  },
});
