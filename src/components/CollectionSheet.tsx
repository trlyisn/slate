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
  Text,
  TextInput,
  View,
} from 'react-native';

import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  getDisplayCollectionName,
  getDisplayTitle,
} from '@/services/privacy/kittenMode';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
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

interface CollectionSheetProps {
  item: MediaItem | null;
  visible: boolean;
  onClose: () => void;
}

export function CollectionSheet({ item, visible, onClose }: CollectionSheetProps) {
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [newName, setNewName] = useState('');
  const [openedSession] = useState<{ itemKey: string | null; session: number }>({
    itemKey: null,
    session: lockSessionId,
  });
  const collections = useLibraryStore((s) => s.collections);
  const createCollection = useLibraryStore((s) => s.createCollection);
  const toggleItemInCollection = useLibraryStore((s) => s.toggleItemInCollection);

  // Immediately close the modal when app locks or enters Boss Mode.
  const modalVisible =
    visible &&
    item !== null &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
    openedSession.session === lockSessionId;

  if (!item) return null;
  const mediaKey = getMediaKey(item.providerId, item.id);

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const created = createCollection(trimmed);
    if (created) {
      toggleItemInCollection(created.id, item);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNewName('');
    }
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
            <View style={styles.headerText}>
              <Text style={styles.title}>Save to Collection</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {getDisplayTitle(item.title, mediaKey, kittenMode)}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Done"
            >
              <Text style={[styles.doneText, { color: accent.color }]}>Done</Text>
            </Pressable>
          </View>

          <View style={styles.createRow}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="New collection name..."
              placeholderTextColor={colors.textTertiary}
              style={[
                styles.input,
                {
                  backgroundColor: accent.surfaceTint,
                  borderColor: accent.borderSubtle,
                },
              ]}
              returnKeyType="done"
              onSubmitEditing={handleCreate}
              autoCapitalize="words"
            />
            <Pressable
              onPress={handleCreate}
              disabled={!newName.trim()}
              style={({ pressed }) => [
                styles.addBtn,
                { backgroundColor: accent.color },
                !newName.trim() && styles.addBtnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="add" size={20} color={accent.onAccent} />
            </Pressable>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {collections.length === 0 ? (
              <Text style={styles.emptyText}>
                No collections yet. Create one above to organize saved videos.
              </Text>
            ) : (
              collections.map((col) => {
                const included = col.itemIds.includes(mediaKey);
                return (
                  <Pressable
                    key={col.id}
                    style={({ pressed }) => [
                      styles.row,
                      included
                        ? { backgroundColor: accent.tint, borderColor: accent.borderStrong }
                        : {
                            backgroundColor: accent.surfaceTint,
                            borderColor: accent.borderSubtle,
                          },
                      pressed && styles.rowPressed,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      toggleItemInCollection(col.id, item);
                    }}
                  >
                    <View style={styles.rowLeft}>
                      <Ionicons
                        name={included ? 'folder' : 'folder-outline'}
                        size={22}
                        color={included ? accent.color : colors.textSecondary}
                      />
                      <View>
                        <Text style={styles.rowName}>
                          {getDisplayCollectionName(col.name, col.id, kittenMode)}
                        </Text>
                        <Text style={styles.rowCount}>
                          {col.itemIds.length} {col.itemIds.length === 1 ? 'item' : 'items'}
                        </Text>
                      </View>
                    </View>
                    <Ionicons
                      name={included ? 'checkmark-circle' : 'ellipse-outline'}
                      size={22}
                      color={included ? accent.color : colors.textTertiary}
                    />
                  </Pressable>
                );
              })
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
    maxHeight: '72%',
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
    marginBottom: spacing.md,
  },
  headerText: {
    flex: 1,
    paddingRight: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    ...typography.title3,
  },
  subtitle: {
    color: colors.textSecondary,
    ...typography.footnote,
    marginTop: 2,
  },
  closeBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  doneText: {
    ...typography.callout,
    fontWeight: '600',
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  input: {
    flex: 1,
    height: 46,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    ...typography.subhead,
  },
  addBtn: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDisabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.8,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    gap: spacing.xs,
    paddingBottom: spacing.md,
  },
  emptyText: {
    color: colors.textSecondary,
    ...typography.subhead,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowPressed: {
    opacity: 0.82,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  rowName: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '600',
  },
  rowCount: {
    color: colors.textSecondary,
    ...typography.caption1,
    marginTop: 1,
    ...tabularNums,
  },
});
