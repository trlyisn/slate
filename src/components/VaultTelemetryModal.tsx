import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { computeLibraryTelemetry } from '@/services/easterEggs/telemetry';
import {
  getDisplayProviderName,
  getDisplayTag,
} from '@/services/privacy/kittenMode';
import { formatDuration } from '@/services/providers/eporner';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { ACCENT_THEMES } from '@/theme/accents';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { formatAppVersionDisplay } from '@/utils/appVersion';

interface VaultTelemetryModalProps {
  visible: boolean;
  openedSession: number;
  onClose: () => void;
}

export function VaultTelemetryModal({
  visible,
  openedSession,
  onClose,
}: VaultTelemetryModalProps) {
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const collections = useLibraryStore((s) => s.collections);
  const history = useLibraryStore((s) => s.history);
  const lifetimeBlockedCount = useSettingsStore((s) => s.lifetimeBlockedCount);
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const accentTheme = useSettingsStore((s) => s.accentTheme);
  const setAccentTheme = useSettingsStore((s) => s.setAccentTheme);

  const telemetry = useMemo(
    () =>
      computeLibraryTelemetry({
        bookmarks,
        collections,
        history,
        lifetimeBlockedCount,
      }),
    [bookmarks, collections, history, lifetimeBlockedCount],
  );

  const modalVisible =
    visible &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession === lockSessionId;

  const { shieldRank } = telemetry;
  const progressPct =
    shieldRank.next === null
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((lifetimeBlockedCount - shieldRank.min) /
                Math.max(1, shieldRank.next - shieldRank.min)) *
                100,
            ),
          ),
        );

  const isPhosphorActive = accentTheme === 'phosphor';
  const versionLabel = formatAppVersionDisplay(
    Constants.expoConfig?.version,
    Constants.expoConfig?.ios?.buildNumber,
  );

  return (
    <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="terminal" size={20} color={ACCENT_THEMES.phosphor.color} />
              <View>
                <Text style={styles.title}>Vault Telemetry</Text>
                <Text style={styles.versionTag}>v{versionLabel}</Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.rankBox}>
              <Text style={styles.rankLabel}>AD-SHIELD RANK</Text>
              <Text style={styles.rankTitle}>{shieldRank.title}</Text>
              <Text style={styles.rankMeta}>
                {lifetimeBlockedCount} blocked
                {shieldRank.next !== null ? ` · Next rank at ${shieldRank.next}` : ' · Max rank'}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
              </View>
            </View>

            <View style={styles.statGrid}>
              <View style={styles.statTile}>
                <Text style={styles.statValue}>{telemetry.totalSaved}</Text>
                <Text style={styles.statLabel}>Saved</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statValue}>{telemetry.totalCollections}</Text>
                <Text style={styles.statLabel}>Collections</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statValue}>{telemetry.totalWatched}</Text>
                <Text style={styles.statLabel}>Watched</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statValue}>
                  {formatDuration(telemetry.totalWatchDurationSec)}
                </Text>
                <Text style={styles.statLabel}>Runtime</Text>
              </View>
            </View>

            {telemetry.providerBreakdown.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Sources</Text>
                <View style={styles.chipRow}>
                  {telemetry.providerBreakdown.map((entry) => (
                    <View key={entry.providerId} style={styles.pill}>
                      <Text style={styles.pillText}>
                        {getDisplayProviderName(
                          entry.providerId,
                          entry.providerId,
                          kittenMode,
                        )}
                        : {entry.count}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {telemetry.topTags.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Top Tags</Text>
                <View style={styles.chipRow}>
                  {telemetry.topTags.map((entry) => (
                    <View key={entry.tag} style={styles.pill}>
                      <Text style={styles.pillText}>
                        #{getDisplayTag(entry.tag, kittenMode)} ({entry.count})
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <Pressable
              style={({ pressed }) => [
                styles.phosphorBtn,
                isPhosphorActive && styles.phosphorBtnActive,
                pressed && styles.pressed,
              ]}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                setAccentTheme('phosphor');
              }}
            >
              <Ionicons
                name={isPhosphorActive ? 'checkmark-circle' : 'color-wand'}
                size={18}
                color={isPhosphorActive ? '#000000' : ACCENT_THEMES.phosphor.color}
              />
              <Text
                style={[
                  styles.phosphorBtnText,
                  isPhosphorActive && styles.phosphorBtnTextActive,
                ]}
              >
                {isPhosphorActive ? 'Phosphor Theme Active' : 'Apply Secret Phosphor Theme'}
              </Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    maxHeight: '82%',
    borderRadius: radii.xl,
    backgroundColor: '#0A0E0A',
    borderWidth: 1,
    borderColor: 'rgba(57, 255, 20, 0.35)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(57, 255, 20, 0.2)',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: ACCENT_THEMES.phosphor.color,
    ...typography.headline,
  },
  versionTag: {
    color: colors.textSecondary,
    ...typography.caption2,
    ...tabularNums,
  },
  closeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  rankBox: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: '#111611',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(57, 255, 20, 0.25)',
    gap: 4,
  },
  rankLabel: {
    color: ACCENT_THEMES.phosphor.color,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  rankTitle: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  rankMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    ...tabularNums,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: ACCENT_THEMES.phosphor.color,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statTile: {
    width: '48%',
    flexGrow: 1,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    ...tabularNums,
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  pillText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
    ...tabularNums,
  },
  phosphorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: ACCENT_THEMES.phosphor.color,
    backgroundColor: 'rgba(57, 255, 20, 0.12)',
    marginTop: spacing.xs,
  },
  phosphorBtnActive: {
    backgroundColor: ACCENT_THEMES.phosphor.color,
  },
  phosphorBtnText: {
    color: ACCENT_THEMES.phosphor.color,
    fontSize: 14,
    fontWeight: '700',
  },
  phosphorBtnTextActive: {
    color: '#000000',
  },
  pressed: {
    opacity: 0.78,
  },
});
