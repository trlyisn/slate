import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/AuroraBackground';
import { BackupModal } from '@/components/BackupModal';
import { PinSetupModal } from '@/components/PinSetupModal';
import {
  AppearanceSheet,
  PlaybackShieldSheet,
  SecurityLockSheet,
  SourcesSheet,
  StorageSheet,
} from '@/components/SettingsModalSheets';
import { UnifiedContentFilterSheet } from '@/components/UnifiedContentFilterSheet';
import { VaultTelemetryModal } from '@/components/VaultTelemetryModal';
import { getShieldRank } from '@/services/easterEggs/shieldRanks';
import { getDisplayProviderName } from '@/services/privacy/kittenMode';
import {
  getUnifiedFilterSummary,
  isDefaultUnifiedContentFilter,
} from '@/services/privacy/unifiedContentFilter';
import { getPhotoProviderMeta } from '@/services/providers/photoRegistry';
import { getDefaultProvider, getProvider } from '@/services/providers/registry';
import { RELOCK_TIMEOUT_OPTIONS } from '@/services/security/lockPolicy';
import { clearDecoyPin, hasDecoyPin, hasPin } from '@/services/security/pin';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useLoopsStore } from '@/store/useLoopsStore';
import { usePhotosStore } from '@/store/usePhotosStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  colors,
  radii,
  spacing,
  TAB_BAR_CLEARANCE,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';
import {
  APP_MILESTONE_NAME,
  DEFAULT_APP_VERSION,
  formatAppVersionDisplay,
} from '@/utils/appVersion';

type SheetKind =
  | 'appearance'
  | 'content-filter'
  | 'blocked-tags'
  | 'playback'
  | 'security'
  | 'sources'
  | 'storage'
  | 'backup'
  | 'telemetry';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const enterGameDisguise = useSecurityUiStore((s) => s.enterGameDisguise);

  const [activeSheet, setActiveSheet] = useState<{
    kind: SheetKind;
    session: number;
  } | null>(null);
  const [pinModal, setPinModal] = useState<{
    mode: 'create' | 'change' | 'decoy';
    session: number;
  } | null>(null);
  const [versionHint, setVersionHint] = useState<string | null>(null);

  const versionTapRef = useRef<{ count: number; lastAt: number }>({
    count: 0,
    lastAt: 0,
  });
  const versionHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (versionHintTimerRef.current) clearTimeout(versionHintTimerRef.current);
      if (pinTransitionTimerRef.current) clearTimeout(pinTransitionTimerRef.current);
    };
  }, []);

  const lockEnabled = useSettingsStore((s) => s.lockEnabled);
  const gameDisguiseEnabled = useSettingsStore((s) => s.gameDisguiseEnabled);
  const biometricsEnabled = useSettingsStore((s) => s.biometricsEnabled);
  const relockTimeout = useSettingsStore((s) => s.relockTimeout);
  const privacyShieldEnabled = useSettingsStore((s) => s.privacyShieldEnabled);
  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const mutedTags = useSettingsStore((s) => s.mutedTags);
  const contentBlockerEnabled = useSettingsStore((s) => s.contentBlockerEnabled);
  const hdOnlyDefault = useSettingsStore((s) => s.hdOnlyDefault);
  const contentFilter = useSettingsStore((s) => s.contentFilter);
  const lifetimeBlockedCount = useSettingsStore((s) => s.lifetimeBlockedCount);
  const activeProviderId = useSettingsStore((s) => s.activeProviderId);
  const phosphorThemeUnlocked = useSettingsStore((s) => s.phosphorThemeUnlocked);

  const setLockEnabled = useSettingsStore((s) => s.setLockEnabled);
  const setGameDisguiseEnabled = useSettingsStore((s) => s.setGameDisguiseEnabled);
  const setDecoyPinEnabled = useSettingsStore((s) => s.setDecoyPinEnabled);
  const setIncognitoMode = useSettingsStore((s) => s.setIncognitoMode);
  const setKittenMode = useSettingsStore((s) => s.setKittenMode);
  const unlockPhosphorTheme = useSettingsStore((s) => s.unlockPhosphorTheme);

  const historyCount = useLibraryStore((s) => s.history.length);
  const videoSearchesCount = useLibraryStore((s) => s.recentSearches.length);
  const bookmarksCount = useLibraryStore((s) => s.bookmarks.length);
  const favoritePhotosCount = usePhotosStore((s) => s.favoritePhotos.length);
  const photoSearchesCount = usePhotosStore((s) => s.recentPhotoTags.length);
  const activePhotoProvider = usePhotosStore((s) => s.activePhotoProvider);
  const loopSearchesCount = useLoopsStore((s) => s.recentLoopTags.length);

  const totalSearchesCount =
    videoSearchesCount + photoSearchesCount + loopSearchesCount;

  const shieldRank = getShieldRank(lifetimeBlockedCount);
  const appName = Constants.expoConfig?.name ?? 'Slate';
  const appVersion = Constants.expoConfig?.version ?? DEFAULT_APP_VERSION;
  const buildNumber = Constants.expoConfig?.ios?.buildNumber;
  const formattedVersion = formatAppVersionDisplay(appVersion, buildNumber);
  const bundleId = Constants.expoConfig?.ios?.bundleIdentifier ?? 'com.personal.slate';

  const activeVideoProvider = getProvider(activeProviderId) ?? getDefaultProvider();
  const videoProviderLabel = getDisplayProviderName(
    activeVideoProvider.id,
    activeVideoProvider.name,
    kittenMode,
  );
  const photoProviderMeta = getPhotoProviderMeta(activePhotoProvider);
  const photoProviderLabel = getDisplayProviderName(
    activePhotoProvider === 'all' ? 'all-photos' : activePhotoProvider,
    photoProviderMeta.name,
    kittenMode,
  );

  const relockLabel =
    RELOCK_TIMEOUT_OPTIONS.find((opt) => opt.value === relockTimeout)?.label ??
    'Immediately';
  const securitySummary = lockEnabled
    ? `${biometricsEnabled ? 'PIN & Face ID' : 'PIN Only'} · ${relockLabel}`
    : `Off · ${privacyShieldEnabled ? 'Blur Shield On' : 'Blur Shield Off'}`;

  const playbackSummary = `${contentBlockerEnabled ? 'Blocker On' : 'Blocker Off'} · ${hdOnlyDefault ? 'HD' : 'Auto'} · ${shieldRank.title}`;
  const filterIsCustom = !isDefaultUnifiedContentFilter(contentFilter);

  const openSheet = (kind: SheetKind) => {
    Haptics.selectionAsync().catch(() => {});
    setActiveSheet({ kind, session: lockSessionId });
  };

  const closeSheet = () => setActiveSheet(null);

  const openPinAfterSheetClose = (mode: 'create' | 'change' | 'decoy') => {
    const targetSession = lockSessionId;
    setActiveSheet(null);
    if (pinTransitionTimerRef.current) {
      clearTimeout(pinTransitionTimerRef.current);
    }
    pinTransitionTimerRef.current = setTimeout(() => {
      setPinModal({ mode, session: targetSession });
    }, 240);
  };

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
      openPinAfterSheetClose('create');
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
      openPinAfterSheetClose('decoy');
    }
  };

  const handleVersionTap = () => {
    if (phosphorThemeUnlocked) {
      Haptics.selectionAsync().catch(() => {});
      setActiveSheet({ kind: 'telemetry', session: lockSessionId });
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
      setActiveSheet({ kind: 'telemetry', session: lockSessionId });
    } else if (count >= 4) {
      Haptics.selectionAsync().catch(() => {});
      const remaining = 7 - count;
      setVersionHint(`${remaining} ${remaining === 1 ? 'tap' : 'taps'} away…`);
      versionHintTimerRef.current = setTimeout(() => setVersionHint(null), 1500);
    }
  };

  const groupStyle = [
    styles.group,
    {
      backgroundColor: accent.surfaceTint,
      borderColor: accent.borderSubtle,
    },
  ];
  const sepStyle = [styles.separator, { backgroundColor: accent.borderSubtle }];

  const sheetOpen = (kind: SheetKind) => activeSheet?.kind === kind;
  const sheetSession = activeSheet?.session ?? -1;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AuroraBackground />
      <ScrollView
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
          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('appearance')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.swatchBadge, { backgroundColor: accent.color }]} />
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Theme & Accent</Text>
                <Text style={styles.rowSub}>
                  {accent.label} · Aurora UI · Glass
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>
        </View>

        {/* Content & Shield */}
        <Text style={styles.sectionHeader}>Content & Shield</Text>
        <View style={groupStyle}>
          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('content-filter')}
          >
            <View style={styles.rowLeft}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: filterIsCustom
                      ? accent.tint
                      : colors.successTint,
                  },
                ]}
              >
                <Ionicons
                  name={filterIsCustom ? 'funnel' : 'shield-checkmark'}
                  size={16}
                  color={filterIsCustom ? accent.color : colors.success}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>
                  {kittenMode ? 'Cozy Content Filter' : 'Content Filter'}
                </Text>
                <Text style={styles.rowSub}>
                  {getUnifiedFilterSummary(contentFilter, kittenMode)}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('blocked-tags')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="pricetag-outline" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Blocked Tags</Text>
                <Text style={styles.rowSub}>Videos, Photos & Loops</Text>
              </View>
            </View>
            <View style={styles.rowTrailing}>
              {mutedTags.length > 0 ? (
                <View
                  style={[
                    styles.countBadge,
                    {
                      backgroundColor: accent.tint,
                      borderColor: accent.borderSubtle,
                    },
                  ]}
                >
                  <Text style={[styles.countBadgeText, { color: accent.color }]}>
                    {mutedTags.length}
                  </Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            </View>
          </Pressable>

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('playback')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: colors.successTint }]}>
                <Ionicons name="shield-outline" size={16} color={colors.success} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Playback & Ad-Shield</Text>
                <Text style={styles.rowSub}>{playbackSummary}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>
        </View>

        {/* Privacy & Disguise */}
        <Text style={styles.sectionHeader}>Privacy & Disguise</Text>
        <View style={groupStyle}>
          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('security')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="lock-closed" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>App Lock & Security</Text>
                <Text style={styles.rowSub}>{securitySummary}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>

          <View style={sepStyle} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="game-controller" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Game Disguise (Slate Snake)</Text>
                <Text style={styles.rowSub}>
                  {gameDisguiseEnabled
                    ? 'Boots to Slate Snake · ↑↑↓↓←→←→ unlocks'
                    : 'Launch as a cozy Snake game; no PIN on boot'}
                </Text>
              </View>
            </View>
            <Switch
              value={gameDisguiseEnabled}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setGameDisguiseEnabled(next);
              }}
              trackColor={{ false: '#39393D', true: accent.color }}
            />
          </View>

          {gameDisguiseEnabled ? (
            <>
              <View style={sepStyle} />
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: accent.surfaceElevatedTint },
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  enterGameDisguise();
                }}
              >
                <View style={styles.rowLeft}>
                  <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                    <Ionicons name="play-outline" size={16} color={accent.color} />
                  </View>
                  <Text style={styles.rowLabel}>Open Slate Snake</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
              </Pressable>
            </>
          ) : null}

          <View style={sepStyle} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: colors.incognitoTint }]}>
                <Ionicons name="eye-off" size={16} color={colors.incognito} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Incognito Mode</Text>
                <Text style={styles.rowSub}>Pause watch & search history</Text>
              </View>
            </View>
            <Switch
              value={incognitoMode}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setIncognitoMode(next);
              }}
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
                <Text style={styles.rowSub}>Family-friendly thumbnails & labels</Text>
              </View>
            </View>
            <Switch
              value={kittenMode}
              onValueChange={(next) => {
                Haptics.selectionAsync().catch(() => {});
                setKittenMode(next);
              }}
              trackColor={{ false: '#39393D', true: accent.color }}
            />
          </View>
        </View>
        <Text style={styles.footerNote}>
          Playback WebViews always use non-persistent incognito storage. Tip: tap Slate 3× on
          Feed for Calculator (1337= returns, 738=/228= toggles Kitten Mode).
        </Text>

        {/* Sources & Data */}
        <Text style={styles.sectionHeader}>Sources & Data</Text>
        <View style={groupStyle}>
          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('sources')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="layers-outline" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Media Sources</Text>
                <Text style={styles.rowSub}>
                  {videoProviderLabel} · {photoProviderLabel}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('backup')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="archive-outline" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Backup & Restore</Text>
                <Text style={styles.rowSub}>Export or import library JSON</Text>
              </View>
            </View>
            <View style={styles.rowTrailing}>
              <Text style={[styles.rowValue, { color: accent.color, fontWeight: '600' }]}>
                {bookmarksCount + favoritePhotosCount}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            </View>
          </Pressable>

          <View style={sepStyle} />

          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={() => openSheet('storage')}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBadge, { backgroundColor: accent.tint }]}>
                <Ionicons name="folder-outline" size={16} color={accent.color} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.rowLabel}>Storage & Reset</Text>
                <Text style={styles.rowSub}>
                  {historyCount} watched · {totalSearchesCount} searches
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>
        </View>

        {/* About */}
        <Text style={styles.sectionHeader}>About</Text>
        <View style={groupStyle}>
          <Pressable
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: accent.surfaceElevatedTint },
            ]}
            onPress={handleVersionTap}
          >
            <View style={styles.flexOne}>
              <Text style={styles.rowLabel}>{appName} Version</Text>
              <Text style={styles.rowSub}>{APP_MILESTONE_NAME}</Text>
            </View>
            <Text style={styles.rowValue}>{versionHint ?? formattedVersion}</Text>
          </Pressable>
          <View style={sepStyle} />
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Bundle ID</Text>
            <Text style={styles.rowValueSmall}>{bundleId}</Text>
          </View>
        </View>
      </ScrollView>

      <AppearanceSheet
        visible={sheetOpen('appearance')}
        openedSession={sheetSession}
        onClose={closeSheet}
      />

      <UnifiedContentFilterSheet
        key={`ucf_${sheetOpen('blocked-tags') ? 'tags' : 'filter'}_${sheetOpen('content-filter') || sheetOpen('blocked-tags') ? sheetSession : 'closed'}`}
        visible={sheetOpen('content-filter') || sheetOpen('blocked-tags')}
        openedSession={sheetSession}
        initialTab={sheetOpen('blocked-tags') ? 'tags' : 'filter'}
        onClose={closeSheet}
      />

      <PlaybackShieldSheet
        visible={sheetOpen('playback')}
        openedSession={sheetSession}
        onClose={closeSheet}
      />

      <SecurityLockSheet
        visible={sheetOpen('security')}
        openedSession={sheetSession}
        onClose={closeSheet}
        onToggleLock={handleToggleLock}
        onToggleDecoyPin={handleToggleDecoyPin}
        onRequestPin={openPinAfterSheetClose}
      />

      <SourcesSheet
        visible={sheetOpen('sources')}
        openedSession={sheetSession}
        onClose={closeSheet}
      />

      <StorageSheet
        visible={sheetOpen('storage')}
        openedSession={sheetSession}
        onClose={closeSheet}
      />

      <BackupModal
        key={`backup_${sheetOpen('backup') ? sheetSession : 'closed'}`}
        visible={sheetOpen('backup')}
        openedSession={sheetSession}
        onClose={closeSheet}
      />

      <VaultTelemetryModal
        key={`telemetry_${sheetOpen('telemetry') ? sheetSession : 'closed'}`}
        visible={sheetOpen('telemetry')}
        openedSession={sheetSession}
        onClose={closeSheet}
      />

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
    marginBottom: spacing.xs,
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  rowTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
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
  rowValueSmall: {
    color: colors.textSecondary,
    ...typography.footnote,
  },
  countBadge: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    ...typography.caption2,
    fontWeight: '700',
    ...tabularNums,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg,
  },
  footerNote: {
    color: colors.textTertiary,
    ...typography.caption1,
    marginHorizontal: spacing.sm,
    marginTop: spacing.xs + 2,
  },
});
