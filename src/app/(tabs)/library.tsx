import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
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

import { CollectionSheet } from '@/components/CollectionSheet';
import { VideoCard } from '@/components/VideoCard';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { type MediaCollection, useLibraryStore } from '@/store/useLibraryStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { colors, MIN_TOUCH_TARGET, radii, spacing, tabularNums } from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';
import { formatRelativeTime } from '@/utils/format';
import { getThumbnailImageSource } from '@/utils/imageSource';

type Segment = 'saved' | 'collections' | 'history';

const SEGMENTS: { key: Segment; label: string }[] = [
  { key: 'saved', label: 'Saved' },
  { key: 'collections', label: 'Collections' },
  { key: 'history', label: 'History' },
];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [segment, setSegment] = useState<Segment>('saved');
  const [collectionState, setCollectionState] = useState<{
    item: MediaItem | null;
    session: number;
  }>({ item: null, session: -1 });
  const [modalState, setModalState] = useState<{
    mode: 'create' | 'rename';
    session: number;
  } | null>(null);
  const [editingCollection, setEditingCollection] = useState<MediaCollection | null>(null);
  const [collectionName, setCollectionName] = useState('');

  const modalVisible =
    modalState !== null &&
    !isLocked &&
    !bossModeActive &&
    modalState.session === lockSessionId;

  const incognitoMode = useSettingsStore((s) => s.incognitoMode);
  const layoutMode = useSettingsStore((s) => s.layoutMode);
  const bookmarks = useLibraryStore((s) => s.bookmarks);
  const history = useLibraryStore((s) => s.history);
  const collections = useLibraryStore((s) => s.collections);
  const itemsByKey = useLibraryStore((s) => s.itemsByKey);
  const toggleBookmark = useLibraryStore((s) => s.toggleBookmark);
  const createCollection = useLibraryStore((s) => s.createCollection);
  const renameCollection = useLibraryStore((s) => s.renameCollection);
  const deleteCollection = useLibraryStore((s) => s.deleteCollection);
  const clearHistory = useLibraryStore((s) => s.clearHistory);
  const putCachedItem = usePlayerCacheStore((s) => s.put);

  const bookmarkSet = useMemo(
    () => new Set(bookmarks.map((b) => getMediaKey(b.providerId, b.id))),
    [bookmarks],
  );

  const openPlayer = (item: MediaItem) => {
    putCachedItem(item);
    router.push({
      pathname: '/player/[provider]/[id]',
      params: { provider: item.providerId, id: item.id },
    });
  };

  const openCreateModal = () => {
    setEditingCollection(null);
    setCollectionName('');
    setModalState({ mode: 'create', session: lockSessionId });
  };

  const openRenameModal = (col: MediaCollection) => {
    setEditingCollection(col);
    setCollectionName(col.name);
    setModalState({ mode: 'rename', session: lockSessionId });
  };

  const submitCollectionModal = () => {
    const trimmed = collectionName.trim();
    if (!trimmed) return;
    if (modalState?.mode === 'create') {
      createCollection(trimmed);
    } else if (modalState?.mode === 'rename' && editingCollection) {
      renameCollection(editingCollection.id, trimmed);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setModalState(null);
    setCollectionName('');
    setEditingCollection(null);
  };

  const confirmDeleteCollection = (col: MediaCollection) => {
    Alert.alert(
      'Delete Collection',
      `Delete “${col.name}”? Saved videos in bookmarks won’t be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteCollection(col.id),
        },
      ],
    );
  };

  const confirmClearHistory = () => {
    Alert.alert('Clear Watch History', 'Remove all watched items from your local history?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearHistory },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Library</Text>
        {segment === 'collections' ? (
          <Pressable
            onPress={openCreateModal}
            style={({ pressed }) => [
              styles.actionPill,
              { backgroundColor: accent.color },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="add" size={18} color={accent.onAccent} />
            <Text style={[styles.actionPillText, { color: accent.onAccent }]}>New</Text>
          </Pressable>
        ) : segment === 'history' && history.length > 0 ? (
          <Pressable
            onPress={confirmClearHistory}
            style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
          >
            <Text style={styles.clearBtnText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.segmentWrap}>
        <View style={styles.segmentedControl}>
          {SEGMENTS.map((seg) => {
            const active = segment === seg.key;
            return (
              <Pressable
                key={seg.key}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSegment(seg.key);
                }}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {seg.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {segment === 'saved' ? (
        <FlatList
          key={layoutMode}
          data={bookmarks}
          numColumns={layoutMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => getMediaKey(item.providerId, item.id)}
          columnWrapperStyle={layoutMode === 'grid' ? styles.gridRow : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 84 },
          ]}
          renderItem={({ item }) => (
            <VideoCard
              item={item}
              mode={layoutMode}
              bookmarked
              onPress={openPlayer}
              onToggleBookmark={toggleBookmark}
              onOpenCollections={(selected) =>
                setCollectionState({ item: selected, session: lockSessionId })
              }
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="bookmark-outline" size={38} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>No saved videos</Text>
              <Text style={styles.emptyText}>
                Tap the bookmark icon on any video to keep it here on-device.
              </Text>
            </View>
          }
        />
      ) : null}

      {segment === 'collections' ? (
        <FlatList
          data={collections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 84 },
          ]}
          renderItem={({ item: col }) => {
            const firstKey = col.itemIds[0];
            const coverItem = firstKey ? itemsByKey[firstKey] : undefined;
            const cover = coverItem?.thumbnailUrl;
            return (
              <Pressable
                style={({ pressed }) => [styles.collectionCard, pressed && styles.pressed]}
                onPress={() =>
                  router.push({
                    pathname: '/collection/[id]',
                    params: { id: col.id },
                  })
                }
              >
                <View style={styles.collectionThumb}>
                  {cover && coverItem ? (
                    <Image
                      source={getThumbnailImageSource(cover, coverItem.providerId)}
                      style={styles.thumbImg}
                      contentFit="cover"
                    />
                  ) : (
                    <Ionicons name="folder-outline" size={24} color={colors.textTertiary} />
                  )}
                </View>
                <View style={styles.collectionMeta}>
                  <Text style={styles.collectionName} numberOfLines={1}>
                    {col.name}
                  </Text>
                  <Text style={styles.collectionCount}>
                    {col.itemIds.length} {col.itemIds.length === 1 ? 'video' : 'videos'}
                  </Text>
                </View>
                <View style={styles.collectionActions}>
                  <Pressable
                    onPress={() => openRenameModal(col)}
                    style={styles.iconBtn}
                    accessibilityLabel={`Rename ${col.name}`}
                  >
                    <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDeleteCollection(col)}
                    style={styles.iconBtn}
                    accessibilityLabel={`Delete ${col.name}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.destructive} />
                  </Pressable>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="folder-outline" size={38} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>No collections yet</Text>
              <Text style={styles.emptyText}>
                Create local folders to organize videos your way.
              </Text>
              <Pressable
                style={[styles.emptyBtn, { backgroundColor: accent.color }]}
                onPress={openCreateModal}
              >
                <Text style={[styles.emptyBtnText, { color: accent.onAccent }]}>
                  Create Collection
                </Text>
              </Pressable>
            </View>
          }
        />
      ) : null}

      {segment === 'history' ? (
        <FlatList
          data={history}
          keyExtractor={(entry) =>
            `${getMediaKey(entry.item.providerId, entry.item.id)}_${entry.watchedAt}`
          }
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 84 },
          ]}
          ListHeaderComponent={
            incognitoMode ? (
              <View style={styles.incognitoBanner}>
                <Ionicons name="eye-off" size={15} color={colors.incognito} />
                <Text style={styles.incognitoText}>
                  Incognito is on — new watches are not recorded.
                </Text>
              </View>
            ) : undefined
          }
          renderItem={({ item: entry }) => (
            <Pressable
              style={({ pressed }) => [styles.historyRow, pressed && styles.pressed]}
              onPress={() => openPlayer(entry.item)}
            >
              <View style={styles.historyThumb}>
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
                <View style={styles.durationSmall}>
                  <Text style={styles.durationSmallText}>
                    {entry.item.durationFormatted}
                  </Text>
                </View>
              </View>
              <View style={styles.historyMeta}>
                <Text style={styles.historyTitle} numberOfLines={2}>
                  {entry.item.title}
                </Text>
                <Text style={styles.historySub}>{formatRelativeTime(entry.watchedAt)}</Text>
              </View>
              <Pressable
                onPress={() => toggleBookmark(entry.item)}
                style={styles.iconBtn}
                accessibilityLabel="Toggle bookmark"
              >
                <Ionicons
                  name={
                    bookmarkSet.has(getMediaKey(entry.item.providerId, entry.item.id))
                      ? 'bookmark'
                      : 'bookmark-outline'
                  }
                  size={19}
                  color={
                    bookmarkSet.has(getMediaKey(entry.item.providerId, entry.item.id))
                      ? accent.color
                      : colors.textSecondary
                  }
                />
              </Pressable>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="time-outline" size={38} color={colors.textTertiary} />
              <Text style={styles.emptyTitle}>No watch history</Text>
              <Text style={styles.emptyText}>
                Videos you play outside Incognito mode appear here chronologically.
              </Text>
            </View>
          }
        />
      ) : null}

      <CollectionSheet
        key={collectionState.session}
        item={collectionState.session === lockSessionId ? collectionState.item : null}
        visible={collectionState.item !== null && collectionState.session === lockSessionId}
        onClose={() => setCollectionState({ item: null, session: -1 })}
      />

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalState(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setModalState(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>
              {modalState?.mode === 'rename' ? 'Rename Collection' : 'New Collection'}
            </Text>
            <TextInput
              value={collectionName}
              onChangeText={setCollectionName}
              placeholder="Collection name"
              placeholderTextColor={colors.textTertiary}
              style={styles.modalInput}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={submitCollectionModal}
            />
            <View style={styles.modalButtons}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setModalState(null)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modalSaveBtn,
                  { backgroundColor: accent.color },
                  !collectionName.trim() && styles.modalSaveDisabled,
                ]}
                onPress={submitCollectionModal}
                disabled={!collectionName.trim()}
              >
                <Text style={[styles.modalSaveText, { color: accent.onAccent }]}>
                  {modalState?.mode === 'rename' ? 'Save' : 'Create'}
                </Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  actionPillText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  clearBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  clearBtnText: {
    color: colors.destructive,
    fontSize: 15,
    fontWeight: '600',
  },
  segmentWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceElevated,
  },
  segmentBtn: {
    flex: 1,
    height: 34,
    borderRadius: radii.sm + 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#3A3A3C',
  },
  segmentText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  gridRow: {
    gap: spacing.md,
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
    marginTop: spacing.xs,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  emptyBtnText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  collectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    marginBottom: spacing.md,
  },
  collectionThumb: {
    width: 78,
    height: 52,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  collectionMeta: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  collectionName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  collectionCount: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
    ...tabularNums,
  },
  collectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incognitoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.incognitoTint,
    marginBottom: spacing.md,
  },
  incognitoText: {
    color: colors.incognito,
    fontSize: 13,
    fontWeight: '500',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  historyThumb: {
    width: 112,
    height: 63,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceElevated,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationSmall: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: colors.badgeDark,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  durationSmallText: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '600',
    ...tabularNums,
  },
  historyMeta: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  historyTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
  },
  historySub: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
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
