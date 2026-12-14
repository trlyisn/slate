import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { getProviders } from '@/services/providers/registry';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface ProviderSwitcherProps {
  activeProviderId: string;
  onSelect: (providerId: string) => void;
}

export function ProviderSwitcher({ activeProviderId, onSelect }: ProviderSwitcherProps) {
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [openState, setOpenState] = useState<{ open: boolean; session: number }>({
    open: false,
    session: -1,
  });

  const isVisible =
    openState.open && !isLocked && !bossModeActive && openState.session === lockSessionId;

  const providers = getProviders();
  const active = providers.find((p) => p.id === activeProviderId) ?? providers[0];

  const closeModal = () => setOpenState({ open: false, session: -1 });

  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpenState({ open: true, session: lockSessionId });
        }}
        accessibilityRole="button"
        accessibilityLabel={`Switch provider, currently ${active.name}`}
      >
        <View style={[styles.dot, { backgroundColor: colors.success }]} />
        <Text style={styles.pillText}>{active.name}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
      </Pressable>

      <Modal
        visible={isVisible}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <Pressable style={styles.backdrop} onPress={closeModal}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Providers</Text>
            <Text style={styles.sheetSubtitle}>Choose a source or blend them all</Text>

            <View style={styles.list}>
              {providers.map((provider) => {
                const isSelected = provider.id === active.id;
                return (
                  <Pressable
                    key={provider.id}
                    style={({ pressed }) => [
                      styles.row,
                      isSelected && { borderColor: accent.color },
                      pressed && styles.rowPressed,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelect(provider.id);
                      closeModal();
                    }}
                  >
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{provider.name}</Text>
                      <Text style={styles.rowDesc}>{provider.description}</Text>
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
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  pillPressed: {
    backgroundColor: colors.surfacePressed,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pillText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surfaceElevated,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl + 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textTertiary,
    marginBottom: spacing.lg,
  },
  sheetTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  sheetSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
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
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  rowText: {
    flex: 1,
    paddingRight: spacing.md,
  },
  rowTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  rowDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
});
