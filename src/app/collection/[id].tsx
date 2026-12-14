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

import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  getDisplayCollectionName,
  getDisplayProviderName,
  getDisplayThumbnailSource,
  getDisplayTitle,
} from '@/services/privacy/kittenMode';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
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

export default function CollectionDetailScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const kittenMode = useSettingsStore((s) => s.kittenMode);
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

  const displayCollectionName = getDisplayCollectionName(
    collection.name,
    collection.id,
    kittenMode,
  );

  return (
    <View style={styles.container}>
      <AmbientBackdrop height={220} />
      <Stack.Screen
        options={{
          title: displayCollectionName,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: accent.color,
          headerTitleStyle: { color: colors.textPrimary, fontWeight: '600' },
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
                <Ionicons name="pencil-outline" size={20} color={accent.color} />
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
        renderItem={({ item: entry }) => {
          const thumbSource =
            kittenMode || entry.item.thumbnailUrl
              ? getDisplayThumbnailSource(
                  entry.item.thumbnailUrl,
                  entry.item.providerId,
                  entry.key,
                  kittenMode,
                )
              : null;
          return (
            <Pressable
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: accent.surfaceTint,
                  borderColor: accent.borderSubtle,
                },
                pressed && styles.pressed,
              ]}
              onPress={() => handleOpen(entry.item)}
            >
              <View
                style={[
                  styles.thumb,
                  { backgroundColor: accent.surfaceElevatedTint },
                ]}
              >
                {thumbSource !== null ? (
                  <Image
                    source={thumbSource}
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
                  {getDisplayTitle(entry.item.title, entry.key, kittenMode)}
                </Text>
                <Text style={[styles.sub, { color: accent.color }]}>
                  {getDisplayProviderName(
                    entry.item.providerId,
                    entry.item.providerId,
                    kittenMode,
                  )}
                </Text>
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
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View
              style={[
                styles.emptyIconCircle,
                { backgroundColor: accent.tint, borderColor: accent.borderSubtle },
              ]}
            >
              <Ionicons name="folder-open-outline" size={30} color={accent.color} />
            </View>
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
          <Pressable style={styles.modalCardWrap} onPress={() => {}}>
            <LiquidGlassSurface
              variant="regular"
              borderRadius={radii.xl}
              borderColor={accent.borderSubtle}
              style={styles.modalCard}
            >
              <Text style={styles.modalTitle}>Rename Collection</Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Collection name"
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: accent.surfaceTint,
                    borderColor: accent.borderSubtle,
                  },
                ]}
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
            </LiquidGlassSurface>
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
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumb: {
    width: 112,
    height: 63,
    borderRadius: radii.sm,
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
    ...typography.caption2,
    fontWeight: '600',
    ...tabularNums,
  },
  meta: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '600',
  },
  sub: {
    ...typography.caption1,
    fontWeight: '600',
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
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    color: colors.textPrimary,
    ...typography.headline,
  },
  emptyText: {
    color: colors.textSecondary,
    ...typography.subhead,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlayDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  modalCardWrap: {
    width: '100%',
  },
  modalCard: {
    width: '100%',
    padding: spacing.xl,
  },
  modalTitle: {
    color: colors.textPrimary,
    ...typography.title3,
    marginBottom: spacing.md,
  },
  modalInput: {
    height: 46,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    ...typography.callout,
    marginBottom: spacing.lg,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  modalCancelBtn: {
    paddingHorizontal: spacing.lg,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    justifyContent: 'center',
  },
  modalCancelText: {
    color: colors.textSecondary,
    ...typography.subhead,
    fontWeight: '600',
  },
  modalSaveBtn: {
    paddingHorizontal: spacing.xl,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    justifyContent: 'center',
  },
  modalSaveDisabled: {
    opacity: 0.4,
  },
  modalSaveText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.78,
  },
});
