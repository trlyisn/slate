import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { getDisplayTag } from '@/services/privacy/kittenMode';
import {
  countActiveLoopFilterOverrides,
  LOOP_FILTER_GROUP_OPTIONS,
} from '@/services/privacy/loopContentFilter';
import { useLoopsStore } from '@/store/useLoopsStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface LoopFilterSheetProps {
  visible: boolean;
  openedSession: number;
  onClose: () => void;
}

export function LoopFilterSheet({
  visible,
  openedSession,
  onClose,
}: LoopFilterSheetProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const filterPrefs = useLoopsStore((s) => s.filterPrefs);
  const setFilterToggle = useLoopsStore((s) => s.setFilterToggle);
  const addBlockedTag = useLoopsStore((s) => s.addBlockedTag);
  const removeBlockedTag = useLoopsStore((s) => s.removeBlockedTag);
  const clearBlockedTags = useLoopsStore((s) => s.clearBlockedTags);
  const resetFilterPrefs = useLoopsStore((s) => s.resetFilterPrefs);

  const [blockedInput, setBlockedInput] = useState('');

  const modalVisible =
    visible &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession === lockSessionId;

  const hasOverrides = countActiveLoopFilterOverrides(filterPrefs) > 0;

  const handleAddBlocked = () => {
    const added = addBlockedTag(blockedInput);
    if (added.length > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setBlockedInput('');
  };

  return (
    <Modal
      visible={modalVisible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <LiquidGlassSurface
          variant="regular"
          borderRadius={radii.xl}
          borderColor={accent.borderSubtle}
          style={styles.sheet}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>
              {kittenMode ? 'Cozy Loop Filter' : 'Loop Filter'}
            </Text>
            <View style={styles.headerActions}>
              {hasOverrides ? (
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    resetFilterPrefs();
                  }}
                  style={styles.headerBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Reset loop filters"
                >
                  <Text style={styles.resetText}>Reset</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={onClose}
                style={styles.headerBtn}
                accessibilityRole="button"
                accessibilityLabel="Done"
              >
                <Text style={[styles.doneText, { color: accent.color }]}>Done</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            <Text style={styles.subtitle}>
              {kittenMode
                ? 'Defaults to classic sunlit clips. Toggle extra cozy groups below.'
                : 'Defaults to Straight & Sapphic only. Toggle additional categories or add custom blocked tags below.'}
            </Text>

            <View
              style={[
                styles.groupCard,
                {
                  backgroundColor: accent.surfaceTint,
                  borderColor: accent.borderSubtle,
                },
              ]}
            >
              {LOOP_FILTER_GROUP_OPTIONS.map((opt, idx) => (
                <React.Fragment key={opt.key}>
                  {idx > 0 ? (
                    <View
                      style={[
                        styles.separator,
                        { backgroundColor: accent.borderSubtle },
                      ]}
                    />
                  ) : null}
                  <View style={styles.toggleRow}>
                    <View style={styles.toggleText}>
                      <Text style={styles.rowTitle}>
                        {kittenMode ? opt.kittenLabel : opt.label}
                      </Text>
                      <Text style={styles.rowDesc}>
                        {kittenMode ? opt.kittenDescription : opt.description}
                      </Text>
                    </View>
                    <Switch
                      value={filterPrefs[opt.key]}
                      onValueChange={(next) => {
                        Haptics.selectionAsync().catch(() => {});
                        setFilterToggle(opt.key, next);
                      }}
                      trackColor={{ false: '#39393D', true: accent.color }}
                    />
                  </View>
                </React.Fragment>
              ))}
            </View>

            <View style={styles.blockedSection}>
              <View style={styles.blockedHeader}>
                <Text style={styles.sectionLabel}>Blocked Tags</Text>
                {filterPrefs.blockedTags.length > 0 ? (
                  <Pressable onPress={clearBlockedTags} hitSlop={8}>
                    <Text style={styles.clearLink}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.inputRow}>
                <TextInput
                  value={blockedInput}
                  onChangeText={setBlockedInput}
                  placeholder={
                    kittenMode ? 'Block cozy tag(s)…' : 'Add tag(s) to block…'
                  }
                  placeholderTextColor={colors.textTertiary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleAddBlocked}
                  style={[
                    styles.input,
                    {
                      backgroundColor: accent.surfaceElevatedTint,
                      borderColor: accent.borderSubtle,
                    },
                  ]}
                />
                <Pressable
                  onPress={handleAddBlocked}
                  disabled={!blockedInput.trim()}
                  style={({ pressed }) => [
                    styles.addBtn,
                    { backgroundColor: accent.color },
                    !blockedInput.trim() && styles.addBtnDisabled,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Add blocked tag"
                >
                  <Ionicons name="add" size={20} color={accent.onAccent} />
                </Pressable>
              </View>

              {filterPrefs.blockedTags.length > 0 ? (
                <View style={styles.chipsWrap}>
                  {filterPrefs.blockedTags.map((tag) => {
                    const display = getDisplayTag(tag, kittenMode);
                    return (
                      <Pressable
                        key={tag}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                            () => {},
                          );
                          removeBlockedTag(tag);
                        }}
                        style={({ pressed }) => [
                          styles.chip,
                          {
                            backgroundColor: accent.surfaceElevatedTint,
                            borderColor: accent.borderSubtle,
                          },
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Unblock ${display}`}
                      >
                        <Text style={styles.chipText}>
                          <Text style={{ color: accent.color }}>#</Text>
                          {display}
                        </Text>
                        <Ionicons
                          name="close"
                          size={13}
                          color={colors.textSecondary}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          </ScrollView>
        </LiquidGlassSurface>
      </KeyboardAvoidingView>
    </Modal>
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
    marginBottom: spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  headerBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  title: {
    color: colors.textPrimary,
    ...typography.title2,
  },
  resetText: {
    color: colors.destructive,
    ...typography.subhead,
    fontWeight: '600',
  },
  doneText: {
    ...typography.callout,
    fontWeight: '600',
  },
  body: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  subtitle: {
    color: colors.textSecondary,
    ...typography.footnote,
  },
  groupCard: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  toggleText: {
    flex: 1,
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
    marginLeft: spacing.md,
  },
  blockedSection: {
    gap: spacing.sm,
  },
  blockedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    color: colors.textSecondary,
    ...typography.caption1,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  clearLink: {
    color: colors.destructive,
    ...typography.footnote,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    height: 42,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    ...typography.subhead,
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDisabled: {
    opacity: 0.4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: {
    color: colors.textPrimary,
    ...typography.caption1,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.76,
  },
});
