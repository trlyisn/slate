import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { getProviders } from '@/services/providers/registry';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';

interface ProviderSwitcherProps {
  activeProviderId: string;
  onSelect: (providerId: string) => void;
}

export function ProviderSwitcher({ activeProviderId, onSelect }: ProviderSwitcherProps) {
  const [open, setOpen] = useState(false);
  const providers = getProviders();
  const active = providers.find((p) => p.id === activeProviderId) ?? providers[0];

  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Switch provider, currently ${active.name}`}
      >
        <View style={styles.dot} />
        <Text style={styles.pillText}>{active.name}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Providers</Text>
            <Text style={styles.sheetSubtitle}>
              Modular JSON API sources normalized into Slate
            </Text>

            <View style={styles.list}>
              {providers.map((provider) => {
                const isSelected = provider.id === active.id;
                return (
                  <Pressable
                    key={provider.id}
                    style={({ pressed }) => [
                      styles.row,
                      isSelected && styles.rowSelected,
                      pressed && styles.rowPressed,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelect(provider.id);
                      setOpen(false);
                    }}
                  >
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{provider.name}</Text>
                      <Text style={styles.rowDesc}>{provider.description}</Text>
                    </View>
                    {isSelected ? (
                      <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
                    ) : (
                      <Ionicons name="ellipse-outline" size={22} color={colors.textTertiary} />
                    )}
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.hint}>
              Add additional provider modules in src/services/providers/ to expand this list.
            </Text>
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
    backgroundColor: colors.success,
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
  rowSelected: {
    borderColor: colors.accent,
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
  hint: {
    color: colors.textTertiary,
    fontSize: 12,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
});
