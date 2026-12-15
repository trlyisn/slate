import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  getDisplayProviderDescription,
  getDisplayProviderName,
} from '@/services/privacy/kittenMode';
import {
  getPhotoProviderMeta,
  getPhotoProviders,
} from '@/services/providers/photoRegistry';
import type { PhotoProviderId } from '@/services/providers/photoTypes';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface PhotoProviderSwitcherProps {
  activeProviderId: PhotoProviderId;
  onSelect: (providerId: PhotoProviderId) => void;
}

function getKittenProviderKey(id: PhotoProviderId): string {
  return id === 'all' ? 'all-photos' : id;
}

export function PhotoProviderSwitcher({
  activeProviderId,
  onSelect,
}: PhotoProviderSwitcherProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [openState, setOpenState] = useState<{ open: boolean; session: number }>({
    open: false,
    session: -1,
  });

  const isVisible =
    openState.open &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openState.session === lockSessionId;

  const providers = getPhotoProviders();
  const active = getPhotoProviderMeta(activeProviderId);
  const activeName = getDisplayProviderName(
    getKittenProviderKey(active.id),
    active.name,
    kittenMode,
  );

  const closeModal = () => setOpenState({ open: false, session: -1 });

  return (
    <>
      <Pressable
        style={({ pressed }) => pressed && styles.pillPressed}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpenState({ open: true, session: lockSessionId });
        }}
        accessibilityRole="button"
        accessibilityLabel={`Switch photo provider, currently ${activeName}`}
      >
        <LiquidGlassSurface
          variant="regular"
          interactive
          borderRadius={radii.pill}
          style={styles.pill}
        >
          <View style={[styles.dot, { backgroundColor: accent.color }]} />
          <Text style={styles.pillText} numberOfLines={1}>
            {activeName}
          </Text>
          <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
        </LiquidGlassSurface>
      </Pressable>

      <Modal
        visible={isVisible}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <Pressable style={styles.backdrop} onPress={closeModal}>
          <Pressable style={styles.sheetWrap} onPress={() => {}}>
            <LiquidGlassSurface
              variant="regular"
              borderRadius={radii.xl}
              borderColor={accent.borderSubtle}
              style={styles.sheet}
            >
              <View style={styles.handle} />
              <Text style={styles.sheetTitle}>
                {kittenMode ? 'Galleries' : 'Photo Sources'}
              </Text>
              <Text style={styles.sheetSubtitle}>
                {kittenMode
                  ? 'Choose a cozy gallery or blend them all'
                  : 'Choose a photo source or blend them all'}
              </Text>

              <View style={styles.list}>
                {providers.map((provider) => {
                  const isSelected = provider.id === active.id;
                  const kittenKey = getKittenProviderKey(provider.id);
                  const displayName = getDisplayProviderName(
                    kittenKey,
                    provider.name,
                    kittenMode,
                  );
                  const displayDesc = getDisplayProviderDescription(
                    kittenKey,
                    provider.description,
                    kittenMode,
                  );
                  return (
                    <Pressable
                      key={provider.id}
                      style={({ pressed }) => [
                        styles.row,
                        isSelected
                          ? {
                              backgroundColor: accent.tint,
                              borderColor: accent.borderStrong,
                            }
                          : {
                              backgroundColor: accent.surfaceTint,
                              borderColor: accent.borderSubtle,
                            },
                        pressed && styles.rowPressed,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        onSelect(provider.id);
                        closeModal();
                      }}
                    >
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>{displayName}</Text>
                        <Text style={styles.rowDesc}>{displayDesc}</Text>
                      </View>
                      {isSelected ? (
                        <Ionicons name="checkmark-circle" size={22} color={accent.color} />
                      ) : (
                        <Ionicons name="ellipse-outline" size={22} color={colors.textTertiary} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </LiquidGlassSurface>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    maxWidth: 196,
    paddingHorizontal: spacing.md,
  },
  pillPressed: {
    opacity: 0.78,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    flexShrink: 0,
  },
  pillText: {
    color: colors.textPrimary,
    ...typography.footnote,
    fontWeight: '600',
    flexShrink: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.lg,
  },
  sheetWrap: {
    width: '100%',
  },
  sheet: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
    marginBottom: spacing.lg,
  },
  sheetTitle: {
    color: colors.textPrimary,
    ...typography.title2,
  },
  sheetSubtitle: {
    color: colors.textSecondary,
    ...typography.footnote,
    marginTop: 4,
    marginBottom: spacing.lg,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH_TARGET + 14,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowPressed: {
    opacity: 0.82,
  },
  rowText: {
    flex: 1,
    paddingRight: spacing.md,
  },
  rowTitle: {
    color: colors.textPrimary,
    ...typography.callout,
    fontWeight: '600',
  },
  rowDesc: {
    color: colors.textSecondary,
    ...typography.caption1,
    marginTop: 2,
  },
});
