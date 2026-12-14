import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';

import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, tabularNums } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';
import { getThumbnailImageSource } from '@/utils/imageSource';

export default function CollectionDetailScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);
  const params = useLocalSearchParams<{ id?: string }>();
  const collectionId = Array.isArray(params.id) ? params.id[0] : params.id ?? '';

  const collection = useLibraryStore((s) =>
    s.collections.find((c) => c.id === collectionId),
  );
  const itemsByKey = useLibraryStore((s) => s.itemsByKey);
  const renameCollection = useLibraryStore((s) => s.renameCollection);
  const deleteCollection = useLibraryStore((s) => s.deleteCollection);
  const removeItemFromCollection = useLibraryStore((s) => s.removeItemFromCollection);
  const putCachedItem = usePlayerCacheStore((s) => s.put);

  const [renameSession, setRenameSession] = useState<number | null>(null);
  const [nameInput, setNameInput] = useState('');
  const renameOpen =
    renameSession !== null &&
    !isLocked &&
    !bossModeActive &&
    renameSession === lockSessionId;

  const resolvedItems = useMemo(() => {
    if (!collection) return [];
    return collection.itemIds
      .map((key) => ({ key, item: itemsByKey[key] }))
      .filter((entry): entry is { key: string; item: MediaItem } => Boolean(entry.item));
  }, [collection, itemsByKey]);

  const handleOpen = (item: MediaItem) => {
    putCachedItem(item);
    router.push({
      pathname: '/player/[provider]/[id]',
      params: { provider: item.providerId, id: item.id },
    });
  };

  const handleRenameSubmit = () => {
    const trimmed = nameInput.trim();
    if (!trimmed || !collection) return;
    renameCollection(collection.id, trimmed);
    setRenameSession(null);
  };

  const handleDelete = () => {
    if (!collection) return;
    Alert.alert(
      'Delete Collection',
      `Delete “${collection.name}”?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteCollection(collection.id);
            router.back();
          },
        },
      ],
    );
  };

  if (!collection) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Collection' }} />
        <Text style={styles.emptyTitle}>Collection not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: collection.name,
          headerRight: () => (
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => {
                  setNameInput(collection.name);
                  setRenameSession(lockSessionId);
                }}
                hitSlop={8}
                accessibilityLabel="Rename collection"
              >
                <Ionicons name="pencil-outline" size={20} color={colors.textPrimary} />
              </Pressable>
              <Pressable
                onPress={handleDelete}
                hitSlop={8}
                accessibilityLabel="Delete collection"
              >
                <Ionicons name="trash-outline" size={20} color={colors.destructive} />
              </Pressable>
            </View>
          ),
        }}
      />

      <FlatList
        data={resolvedItems}
        keyExtractor={(entry) => entry.key}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + spacing.xxl },
        ]}
        renderItem={({ item: entry }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={() => handleOpen(entry.item)}
          >
            <View style={styles.thumb}>
              {entry.item.thumbnailUrl ? (
                <Image
                  source={getThumbnailImageSource(
                    entry.item.thumbnailUrl,
                    entry.item.providerId,
                  )}
                  style={styles.thumbImg}
                  contentFit="cover"
                />
              ) : (
                <Ionicons name="film-outline" size={20} color={colors.textTertiary} />
              )}
              <View style={styles.durationBadge}>
                <Text style={styles.durationText}>{entry.item.durationFormatted}</Text>
              </View>
            </View>
            <View style={styles.meta}>
              <Text style={styles.title} numberOfLines={2}>
                {entry.item.title}
              </Text>
              <Text style={styles.sub}>{entry.item.providerId}</Text>
            </View>
            <Pressable
              onPress={() =>
                removeItemFromCollection(
                  collection.id,
                  getMediaKey(entry.item.providerId, entry.item.id),
                )
              }
              style={styles.removeBtn}
              accessibilityLabel="Remove from collection"
            >
              <Ionicons name="remove-circle-outline" size={21} color={colors.destructive} />
            </Pressable>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="folder-open-outline" size={38} color={colors.textTertiary} />
            <Text style={styles.emptyTitle}>Collection is empty</Text>
            <Text style={styles.emptyText}>
              Tap the folder icon on any video card or inside the player to add videos here.
            </Text>
          </View>
        }
      />

      <Modal
        visible={renameOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameSession(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setRenameSession(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Rename Collection</Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Collection name"
              placeholderTextColor={colors.textTertiary}
              style={styles.modalInput}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleRenameSubmit}
            />
            <View style={styles.modalButtons}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setRenameSession(null)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modalSaveBtn,
                  { backgroundColor: accent.color },
                  !nameInput.trim() && styles.modalSaveDisabled,
                ]}
                onPress={handleRenameSubmit}
                disabled={!nameInput.trim()}
              >
                <Text style={[styles.modalSaveText, { color: accent.onAccent }]}>Save</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  thumb: {
    width: 112,
    height: 63,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceElevated,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  durationBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  durationText: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '600',
    ...tabularNums,
  },
  meta: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
  },
  sub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 3,
    textTransform: 'capitalize',
  },
  removeBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 88,
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  modalCard: {
    width: '100%',
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  modalInput: {
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    marginBottom: spacing.lg,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  modalCancelBtn: {
    paddingHorizontal: spacing.lg,
    height: 40,
    borderRadius: radii.pill,
    justifyContent: 'center',
  },
  modalCancelText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  modalSaveBtn: {
    paddingHorizontal: spacing.xl,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    justifyContent: 'center',
  },
  modalSaveDisabled: {
    opacity: 0.4,
  },
  modalSaveText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.78,
  },
});
