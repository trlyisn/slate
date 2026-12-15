import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Alert,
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
  isDefaultUnifiedContentFilter,
  UNIFIED_AUDIENCE_OPTIONS,
  UNIFIED_CATEGORY_TOGGLE_OPTIONS,
} from '@/services/privacy/unifiedContentFilter';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface UnifiedContentFilterSheetProps {
  visible: boolean;
  openedSession: number;
  initialTab?: 'filter' | 'tags';
  onClose: () => void;
}

export function UnifiedContentFilterSheet({
  visible,
  openedSession,
  initialTab = 'filter',
  onClose,
}: UnifiedContentFilterSheetProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const contentFilter = useSettingsStore((s) => s.contentFilter);
  const mutedTags = useSettingsStore((s) => s.mutedTags);
  const setAudienceMode = useSettingsStore((s) => s.setAudienceMode);
  const setContentCategoryToggle = useSettingsStore((s) => s.setContentCategoryToggle);
  const setStrictJumpscareShield = useSettingsStore((s) => s.setStrictJumpscareShield);
  const resetContentFilter = useSettingsStore((s) => s.resetContentFilter);
  const addMutedTag = useSettingsStore((s) => s.addMutedTag);
  const removeMutedTag = useSettingsStore((s) => s.removeMutedTag);
  const clearMutedTags = useSettingsStore((s) => s.clearMutedTags);

  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [tabState, setTabState] = useState<{
    session: number;
    tab: 'filter' | 'tags';
  } | null>(null);
  const [tagInput, setTagInput] = useState('');

  const activeTab =
    tabState?.session === openedSession ? tabState.tab : initialTab;

  const modalVisible =
    visible &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession === lockSessionId;

  const canResetFilter = !isDefaultUnifiedContentFilter(contentFilter);
  const isAllMode = contentFilter.audience === 'all';

  const handleSelectTab = (tab: 'filter' | 'tags') => {
    if (tab === activeTab) return;
    Haptics.selectionAsync().catch(() => {});
    setTabState({ session: openedSession, tab });
  };

  const handleAddTags = () => {
    const added = addMutedTag(tagInput);
    if (added.length > 0) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setTagInput('');
  };

  const handleClearTags = () => {
    Alert.alert(
      'Clear Blocked Tags',
      'Remove all blocked tags across Videos, Photos, and Loops?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: clearMutedTags },
      ],
    );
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
              {kittenMode ? 'Cozy Filter' : 'Content Filter'}
            </Text>
            <View style={styles.headerActions}>
              {activeTab === 'filter' && canResetFilter ? (
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    resetContentFilter();
                  }}
                  style={styles.headerBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Reset content filter"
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

          <Text style={styles.subtitle}>
            {kittenMode
              ? 'Applies across all cozy videos, photos, and loops.'
              : 'Applies across Videos, Photos, and Loops.'}
          </Text>

          <View
            style={[
              styles.segmentedControl,
              {
                backgroundColor: accent.surfaceTint,
                borderColor: accent.borderSubtle,
              },
            ]}
          >
            <Pressable
              onPress={() => handleSelectTab('filter')}
              style={[
                styles.segmentBtn,
                activeTab === 'filter' && {
                  backgroundColor: accent.tintStrong,
                  borderColor: accent.borderStrong,
                  borderWidth: StyleSheet.hairlineWidth,
                },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'filter' }}
            >
              <Text
                style={[
                  styles.segmentText,
                  activeTab === 'filter' && styles.segmentTextActive,
                ]}
              >
                Categories
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleSelectTab('tags')}
              style={[
                styles.segmentBtn,
                activeTab === 'tags' && {
                  backgroundColor: accent.tintStrong,
                  borderColor: accent.borderStrong,
                  borderWidth: StyleSheet.hairlineWidth,
                },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'tags' }}
            >
              <Text
                style={[
                  styles.segmentText,
                  activeTab === 'tags' && styles.segmentTextActive,
                ]}
              >
                {mutedTags.length > 0 ? `Blocked Tags (${mutedTags.length})` : 'Blocked Tags'}
              </Text>
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {activeTab === 'filter' ? (
              <>
                <Text style={styles.sectionLabel}>Audience Focus</Text>
                <View style={styles.audienceList}>
                  {UNIFIED_AUDIENCE_OPTIONS.map((opt) => {
                    const selected = contentFilter.audience === opt.value;
                    const title = kittenMode ? opt.kittenLabel : opt.label;
                    const desc = kittenMode ? opt.kittenDescription : opt.description;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setAudienceMode(opt.value);
                        }}
                        style={({ pressed }) => [
                          styles.audienceCard,
                          selected
                            ? {
                                backgroundColor: accent.tint,
                                borderColor: accent.borderStrong,
                              }
                            : {
                                backgroundColor: accent.surfaceTint,
                                borderColor: accent.borderSubtle,
                              },
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                      >
                        <View style={styles.audienceTextWrap}>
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
                </View>

                <Text style={styles.sectionLabel}>Include Additional Categories</Text>
                {isAllMode ? (
                  <Text style={styles.allModeHint}>
                    All audience categories are included while &apos;All Categories&apos; is selected.
                  </Text>
                ) : null}
                <View
                  style={[
                    styles.groupCard,
                    {
                      backgroundColor: accent.surfaceTint,
                      borderColor: accent.borderSubtle,
                    },
                    isAllMode && styles.dimmedCard,
                  ]}
                >
                  {UNIFIED_CATEGORY_TOGGLE_OPTIONS.map((opt, idx) => (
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
                          <Text style={[styles.rowTitle, isAllMode && styles.disabledText]}>
                            {kittenMode ? opt.kittenLabel : opt.label}
                          </Text>
                          <Text style={styles.rowDesc}>
                            {kittenMode ? opt.kittenDescription : opt.description}
                          </Text>
                        </View>
                        <Switch
                          value={isAllMode ? true : contentFilter[opt.key]}
                          disabled={isAllMode}
                          onValueChange={(next) => {
                            Haptics.selectionAsync().catch(() => {});
                            setContentCategoryToggle(opt.key, next);
                          }}
                          trackColor={{ false: '#39393D', true: accent.color }}
                        />
                      </View>
                    </React.Fragment>
                  ))}
                </View>

                <Text style={styles.sectionLabel}>Safety</Text>
                <View
                  style={[
                    styles.groupCard,
                    {
                      backgroundColor: accent.surfaceTint,
                      borderColor: accent.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.toggleRow}>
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
                      <View style={styles.toggleText}>
                        <Text style={styles.rowTitle}>
                          {kittenMode ? 'Cozy Safety Shield' : 'Strict Jumpscare Shield'}
                        </Text>
                        <Text style={styles.rowDesc}>
                          {kittenMode
                            ? 'Keeps every gallery calm across all modes.'
                            : 'Blocks extreme & shock tags across Videos, Photos, and Loops.'}
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={contentFilter.strictJumpscareShield}
                      onValueChange={(next) => {
                        Haptics.selectionAsync().catch(() => {});
                        setStrictJumpscareShield(next);
                      }}
                      trackColor={{ false: '#39393D', true: colors.success }}
                    />
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.blockedSection}>
                <View style={styles.blockedHeader}>
                  <View style={styles.blockedTitleWrap}>
                    <Text style={styles.sectionLabel}>Global Blocked Tags</Text>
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
                        <Text style={[styles.countText, { color: accent.color }]}>
                          {mutedTags.length}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {mutedTags.length > 0 ? (
                    <Pressable onPress={handleClearTags} hitSlop={8}>
                      <Text style={styles.clearLink}>Clear</Text>
                    </Pressable>
                  ) : null}
                </View>

                <Text style={styles.rowDesc}>
                  {kittenMode
                    ? 'Hides matching cozy tags everywhere across the app.'
                    : 'Hides matching Videos, Photos, and Loops everywhere.'}
                </Text>

                <View style={styles.inputRow}>
                  <TextInput
                    value={tagInput}
                    onChangeText={setTagInput}
                    placeholder={
                      kittenMode ? 'Block cozy tag(s)…' : 'Add tag(s) to block…'
                    }
                    placeholderTextColor={colors.textTertiary}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleAddTags}
                    style={[
                      styles.input,
                      {
                        backgroundColor: accent.surfaceElevatedTint,
                        borderColor: accent.borderSubtle,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={handleAddTags}
                    disabled={!tagInput.trim()}
                    style={({ pressed }) => [
                      styles.addBtn,
                      { backgroundColor: accent.color },
                      !tagInput.trim() && styles.addBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Add blocked tag"
                  >
                    <Ionicons name="add" size={20} color={accent.onAccent} />
                  </Pressable>
                </View>

                {mutedTags.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {mutedTags.map((tag) => {
                      const display = getDisplayTag(tag, kittenMode);
                      return (
                        <Pressable
                          key={tag}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                              () => {},
                            );
                            removeMutedTag(tag);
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
                ) : (
                  <View
                    style={[
                      styles.emptyTagsCard,
                      {
                        backgroundColor: accent.surfaceTint,
                        borderColor: accent.borderSubtle,
                      },
                    ]}
                  >
                    <Ionicons
                      name="pricetag-outline"
                      size={22}
                      color={colors.textTertiary}
                    />
                    <Text style={styles.emptyTagsText}>
                      No blocked tags yet. Enter comma- or space-separated tags above.
                    </Text>
                  </View>
                )}
              </View>
            )}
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
    maxHeight: '88%',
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
  subtitle: {
    color: colors.textSecondary,
    ...typography.footnote,
    marginBottom: spacing.md,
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
  segmentedControl: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.md,
    gap: 2,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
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
    marginTop: spacing.xs,
  },
  allModeHint: {
    color: colors.textTertiary,
    ...typography.caption1,
    marginTop: -2,
  },
  audienceList: {
    gap: spacing.xs + 2,
  },
  audienceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH_TARGET + 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  audienceTextWrap: {
    flex: 1,
  },
  groupCard: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  dimmedCard: {
    opacity: 0.55,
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
  disabledText: {
    color: colors.textTertiary,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.md,
  },
  blockedSection: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  blockedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  blockedTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  countBadge: {
    minWidth: 20,
    height: 18,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    ...typography.caption2,
    fontWeight: '700',
    ...tabularNums,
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
    marginTop: 2,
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
    marginTop: 2,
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
  emptyTagsCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  emptyTagsText: {
    color: colors.textSecondary,
    ...typography.footnote,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.76,
  },
});
