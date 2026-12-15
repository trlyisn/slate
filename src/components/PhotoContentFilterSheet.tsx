import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  getPhotoContentFilterOption,
  PHOTO_CONTENT_FILTER_OPTIONS,
  type PhotoContentFilter,
} from '@/services/privacy/photoContentFilter';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface PhotoContentFilterSheetProps {
  value: PhotoContentFilter;
  strictShield: boolean;
  onChange: (next: PhotoContentFilter) => void;
  onToggleStrictShield: (enabled: boolean) => void;
}

export function PhotoContentFilterSheet({
  value,
  strictShield,
  onChange,
  onToggleStrictShield,
}: PhotoContentFilterSheetProps) {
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

  const activeOpt = getPhotoContentFilterOption(value);
  const isCustomChoice = value !== 'straight-sapphic';
  const pillLabel = kittenMode ? activeOpt.kittenLabel : activeOpt.shortLabel;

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
        accessibilityLabel={`Photo content filter, currently ${pillLabel}`}
      >
        <LiquidGlassSurface
          variant="regular"
          interactive
          borderRadius={radii.pill}
          tintColor={isCustomChoice ? accent.tintStrong : undefined}
          borderColor={isCustomChoice ? accent.borderStrong : undefined}
          style={styles.pill}
        >
          <Ionicons
            name={isCustomChoice ? 'funnel' : 'shield-checkmark-outline'}
            size={14}
            color={isCustomChoice ? accent.color : colors.success}
          />
          <Text style={styles.pillText} numberOfLines={1}>
            {pillLabel}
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
                {kittenMode ? 'Gallery Filter' : 'Photo Filter'}
              </Text>
              <Text style={styles.sheetSubtitle}>
                {kittenMode
                  ? 'Pick the cozy photo style you want to see'
                  : 'Defaults to Straight & Sapphic so you never get jumpscared. Opt in to other categories below.'}
              </Text>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.list}
                style={styles.scroll}
              >
                {PHOTO_CONTENT_FILTER_OPTIONS.map((opt) => {
                  const selected = opt.value === value;
                  const title = kittenMode ? opt.kittenLabel : opt.label;
                  const desc = kittenMode ? opt.kittenDescription : opt.description;
                  return (
                    <Pressable
                      key={opt.value}
                      style={({ pressed }) => [
                        styles.row,
                        selected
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
                        onChange(opt.value);
                        closeModal();
                      }}
                    >
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>{title}</Text>
                        <Text style={styles.rowDesc}>{desc}</Text>
                      </View>
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={selected ? accent.color : colors.textTertiary}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View
                style={[styles.separator, { backgroundColor: accent.borderSubtle }]}
              />

              <View style={styles.shieldRow}>
                <View style={styles.shieldLeft}>
                  <View
                    style={[
                      styles.shieldIcon,
                      { backgroundColor: colors.successTint },
                    ]}
                  >
                    <Ionicons
                      name="shield-checkmark"
                      size={16}
                      color={colors.success}
                    />
                  </View>
                  <View style={styles.shieldTextWrap}>
                    <Text style={styles.rowTitle}>
                      {kittenMode ? 'Cozy Safety Shield' : 'Strict Jumpscare Shield'}
                    </Text>
                    <Text style={styles.rowDesc}>
                      {kittenMode
                        ? 'Keeps gallery calm across all filters'
                        : 'Blocks extreme & shock tags across all modes'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={strictShield}
                  onValueChange={(next) => {
                    Haptics.selectionAsync().catch(() => {});
                    onToggleStrictShield(next);
                  }}
                  trackColor={{ false: '#39393D', true: colors.success }}
                />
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
    maxHeight: '86%',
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
    marginBottom: spacing.md,
  },
  scroll: {
    maxHeight: 380,
  },
  list: {
    gap: spacing.xs + 2,
    paddingBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH_TARGET + 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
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
    ...typography.subhead,
    fontWeight: '600',
  },
  rowDesc: {
    color: colors.textSecondary,
    ...typography.caption1,
    marginTop: 2,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.md,
  },
  shieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  shieldLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  shieldIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldTextWrap: {
    flex: 1,
  },
});
