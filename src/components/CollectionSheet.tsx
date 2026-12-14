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

import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, tabularNums } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';

interface CollectionSheetProps {
  item: MediaItem | null;
  visible: boolean;
  onClose: () => void;
}

export function CollectionSheet({ item, visible, onClose }: CollectionSheetProps) {
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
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
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Save to Collection</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {item.title}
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
              style={styles.input}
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
                    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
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
                        <Text style={styles.rowName}>{col.name}</Text>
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    maxHeight: '72%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textTertiary,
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
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  doneText: {
    color: colors.accent,
    fontSize: 16,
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
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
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
    fontSize: 14,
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
    backgroundColor: colors.surface,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  rowName: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  rowCount: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 1,
    ...tabularNums,
  },
});
