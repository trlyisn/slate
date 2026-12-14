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

import { AuroraBackground } from '@/components/AuroraBackground';
import { CollectionSheet } from '@/components/CollectionSheet';
import { FullscreenPhotoViewer } from '@/components/FullscreenPhotoViewer';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { PhotoTile } from '@/components/PhotoTile';
import { VideoCard } from '@/components/VideoCard';
import {
  getDisplayCollectionName,
  getDisplayThumbnailSource,
  getDisplayTitle,
} from '@/services/privacy/kittenMode';
import type { PhotoItem } from '@/services/providers/realbooru';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { type MediaCollection, useLibraryStore } from '@/store/useLibraryStore';
import { usePhotosStore } from '@/store/usePhotosStore';
import { usePlayerCacheStore } from '@/store/usePlayerCacheStore';
import { useSecurityUiStore } from '@/store/useSecurityUiStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import {
  colors,
  MIN_TOUCH_TARGET,
  radii,
  spacing,
  TAB_BAR_CLEARANCE,
  tabularNums,
  typography,
} from '@/theme/tokens';
import { useAccent } from '@/theme/useAccent';
import { formatRelativeTime } from '@/utils/format';

type MediaTab = 'videos' | 'photos';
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

  const [mediaTab, setMediaTab] = useState<MediaTab>('videos');
  const [segment, setSegment] = useState<Segment>('saved');
  const [photoViewerState, setPhotoViewerState] = useState<{
    index: number;
    session: number;
    token: number;
  } | null>(null);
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
  const kittenMode = useSettingsStore((s) => s.kittenMode);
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
  const favoritePhotos = usePhotosStore((s) => s.favoritePhotos);
  const setPendingSearchTag = usePhotosStore((s) => s.setPendingSearchTag);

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
      <AuroraBackground />
      <View style={styles.header}>
        <Text style={styles.title}>Library</Text>
        <View style={styles.headerActions}>
          {mediaTab === 'videos' && segment === 'collections' ? (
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
          ) : mediaTab === 'videos' && segment === 'history' && history.length > 0 ? (
            <Pressable
              onPress={confirmClearHistory}
              style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
            >
              <Text style={styles.clearBtnText}>Clear</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.mediaSwitchWrap}>
        <View style={styles.mediaSwitchRow}>
          {(['videos', 'photos'] as const).map((tab) => {
            const active = mediaTab === tab;
            const count = tab === 'photos' ? favoritePhotos.length : bookmarks.length;
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setMediaTab(tab);
                }}
                style={({ pressed }) => [
                  styles.mediaPill,
                  active
                    ? {
                        backgroundColor: accent.tintStrong,
                        borderColor: accent.borderStrong,
                      }
                    : styles.mediaPillIdle,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={tab === 'videos' ? 'play-circle-outline' : 'images-outline'}
                  size={15}
                  color={active ? accent.color : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.mediaPillText,
                    active && { color: colors.textPrimary, fontWeight: '700' },
                  ]}
                >
                  {tab === 'videos' ? 'Videos' : 'Photos'}
                  {count > 0 ? ` (${count})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {mediaTab === 'videos' ? (
        <View style={styles.segmentWrap}>
          <LiquidGlassSurface variant="regular" borderRadius={radii.md} style={styles.segmentedControl}>
            {SEGMENTS.map((seg) => {
              const active = segment === seg.key;
              return (
                <Pressable
                  key={seg.key}
                  style={[
                    styles.segmentBtn,
                    active && {
                      backgroundColor: accent.tintStrong,
                      borderWidth: StyleSheet.hairlineWidth,
                      borderColor: accent.borderStrong,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setSegment(seg.key);
                  }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {seg.label}
                  </Text>
                </Pressable>
              );
            })}
          </LiquidGlassSurface>
        </View>
      ) : null}

      {mediaTab === 'photos' ? (
        <FlatList
          key="library-photos-2col"
          data={favoritePhotos}
          numColumns={2}
          keyExtractor={(item: PhotoItem) => item.id}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          renderItem={({ item, index }) => (
            <PhotoTile
              photo={item}
              columns={2}
              bookmarked
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setPhotoViewerState({
                  index,
                  session: lockSessionId,
                  token: Date.now(),
                });
              }}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: accent.tint, borderColor: accent.borderSubtle },
                ]}
              >
                <Ionicons name="images-outline" size={30} color={accent.color} />
              </View>
              <Text style={styles.emptyTitle}>No saved photos</Text>
              <Text style={styles.emptyText}>
                Open any photo in the Photos tab and tap bookmark to keep it here on-device.
              </Text>
              <Pressable
                style={[styles.emptyBtn, { backgroundColor: accent.color }]}
                onPress={() => router.navigate('/photos')}
              >
                <Text style={[styles.emptyBtnText, { color: accent.onAccent }]}>
                  Browse Photos
                </Text>
              </Pressable>
            </View>
          }
        />
      ) : null}

      {mediaTab === 'videos' && segment === 'saved' ? (
        <FlatList
          key={layoutMode}
          data={bookmarks}
          numColumns={layoutMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => getMediaKey(item.providerId, item.id)}
          columnWrapperStyle={layoutMode === 'grid' ? styles.gridRow : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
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
              <View style={[styles.emptyIconCircle, { backgroundColor: accent.tint, borderColor: accent.borderSubtle }]}>
                <Ionicons name="bookmark-outline" size={30} color={accent.color} />
              </View>
              <Text style={styles.emptyTitle}>No saved videos</Text>
              <Text style={styles.emptyText}>
                Tap the bookmark icon on any video to keep it here on-device.
              </Text>
            </View>
          }
        />
      ) : null}

      {mediaTab === 'videos' && segment === 'collections' ? (
        <FlatList
          data={collections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          renderItem={({ item: col }) => {
            const firstKey = col.itemIds[0];
            const coverItem = firstKey ? itemsByKey[firstKey] : undefined;
            const cover = coverItem?.thumbnailUrl;
            const coverSource =
              kittenMode || (cover && coverItem)
                ? getDisplayThumbnailSource(
                    cover ?? '',
                    coverItem?.providerId,
                    firstKey ?? col.id,
                    kittenMode,
                  )
                : null;
            const displayColName = getDisplayCollectionName(
              col.name,
              col.id,
              kittenMode,
            );
            return (
              <Pressable
                style={({ pressed }) => [
                  styles.collectionCard,
                  {
                    backgroundColor: accent.surfaceTint,
                    borderColor: accent.borderSubtle,
                  },
                  pressed && styles.pressed,
                ]}
                onPress={() =>
                  router.push({
                    pathname: '/collection/[id]',
                    params: { id: col.id },
                  })
                }
              >
                <View
                  style={[
                    styles.collectionThumb,
                    { backgroundColor: accent.surfaceElevatedTint },
                  ]}
                >
                  {coverSource !== null ? (
                    <Image
                      source={coverSource}
                      style={styles.thumbImg}
                      contentFit="cover"
                    />
                  ) : (
                    <Ionicons name="folder-outline" size={24} color={accent.color} />
                  )}
                </View>
                <View style={styles.collectionMeta}>
                  <Text style={styles.collectionName} numberOfLines={1}>
                    {displayColName}
                  </Text>
                  <Text style={styles.collectionCount}>
                    {col.itemIds.length} {col.itemIds.length === 1 ? 'video' : 'videos'}
                  </Text>
                </View>
                <View style={styles.collectionActions}>
                  <Pressable
                    onPress={() => openRenameModal(col)}
                    style={styles.iconBtn}
                    accessibilityLabel={`Rename ${displayColName}`}
                  >
                    <Ionicons name="pencil-outline" size={18} color={accent.color} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDeleteCollection(col)}
                    style={styles.iconBtn}
                    accessibilityLabel={`Delete ${displayColName}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.destructive} />
                  </Pressable>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIconCircle, { backgroundColor: accent.tint, borderColor: accent.borderSubtle }]}>
                <Ionicons name="folder-outline" size={30} color={accent.color} />
              </View>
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

      {mediaTab === 'videos' && segment === 'history' ? (
        <FlatList
          data={history}
          keyExtractor={(entry) =>
            `${getMediaKey(entry.item.providerId, entry.item.id)}_${entry.watchedAt}`
          }
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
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
          renderItem={({ item: entry }) => {
            const mediaKey = getMediaKey(entry.item.providerId, entry.item.id);
            const thumbSource =
              kittenMode || entry.item.thumbnailUrl
                ? getDisplayThumbnailSource(
                    entry.item.thumbnailUrl,
                    entry.item.providerId,
                    mediaKey,
                    kittenMode,
                  )
                : null;
            return (
              <Pressable
                style={({ pressed }) => [
                  styles.historyRow,
                  {
                    backgroundColor: accent.surfaceTint,
                    borderColor: accent.borderSubtle,
                  },
                  pressed && styles.pressed,
                ]}
                onPress={() => openPlayer(entry.item)}
              >
                <View
                  style={[
                    styles.historyThumb,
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
                  <View style={styles.durationSmall}>
                    <Text style={styles.durationSmallText}>
                      {entry.item.durationFormatted}
                    </Text>
                  </View>
                </View>
                <View style={styles.historyMeta}>
                  <Text style={styles.historyTitle} numberOfLines={2}>
                    {getDisplayTitle(entry.item.title, mediaKey, kittenMode)}
                  </Text>
                  <Text style={styles.historySub}>{formatRelativeTime(entry.watchedAt)}</Text>
                </View>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    toggleBookmark(entry.item);
                  }}
                  style={styles.iconBtn}
                  accessibilityLabel="Toggle bookmark"
                >
                  <Ionicons
                    name={bookmarkSet.has(mediaKey) ? 'bookmark' : 'bookmark-outline'}
                    size={19}
                    color={bookmarkSet.has(mediaKey) ? accent.color : colors.textSecondary}
                  />
                </Pressable>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIconCircle, { backgroundColor: accent.tint, borderColor: accent.borderSubtle }]}>
                <Ionicons name="time-outline" size={30} color={accent.color} />
              </View>
              <Text style={styles.emptyTitle}>No watch history</Text>
              <Text style={styles.emptyText}>
                Videos you play outside Incognito mode appear here chronologically.
              </Text>
            </View>
          }
        />
      ) : null}

      <FullscreenPhotoViewer
        key={photoViewerState ? `lib_viewer_${photoViewerState.token}` : 'lib_viewer_closed'}
        photos={favoritePhotos}
        initialIndex={photoViewerState?.index ?? 0}
        visible={photoViewerState !== null}
        openedSession={photoViewerState?.session ?? -1}
        onClose={() => setPhotoViewerState(null)}
        onSelectTag={(tag) => {
          setPendingSearchTag(tag);
          router.navigate('/photos');
        }}
      />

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
          <Pressable style={styles.modalCardWrap} onPress={() => {}}>
            <LiquidGlassSurface
              variant="regular"
              borderRadius={radii.xl}
              borderColor={accent.borderSubtle}
              style={styles.modalCard}
            >
              <Text style={styles.modalTitle}>
                {modalState?.mode === 'rename' ? 'Rename Collection' : 'New Collection'}
              </Text>
              <TextInput
                value={collectionName}
                onChangeText={setCollectionName}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mediaSwitchWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  mediaSwitchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  mediaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  mediaPillIdle: {
    backgroundColor: colors.glassSurface,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  mediaPillText: {
    color: colors.textSecondary,
    ...typography.footnote,
    fontWeight: '600',
    ...tabularNums,
  },
  title: {
    color: colors.textPrimary,
    ...typography.title1,
    fontWeight: '800',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md + 2,
    height: 36,
    borderRadius: radii.pill,
  },
  actionPillText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  clearBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  clearBtnText: {
    color: colors.destructive,
    ...typography.subhead,
    fontWeight: '600',
  },
  segmentWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 4,
    gap: 2,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: radii.sm,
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
  emptyBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  emptyBtnText: {
    ...typography.subhead,
    fontWeight: '600',
  },
  collectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
  },
  collectionThumb: {
    width: 78,
    height: 52,
    borderRadius: radii.sm,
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
    ...typography.headline,
  },
  collectionCount: {
    color: colors.textSecondary,
    ...typography.caption1,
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(191, 90, 242, 0.35)',
    marginBottom: spacing.md,
  },
  incognitoText: {
    color: colors.incognito,
    ...typography.footnote,
    fontWeight: '500',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  historyThumb: {
    width: 112,
    height: 63,
    borderRadius: radii.sm,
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
    ...typography.caption2,
    fontWeight: '600',
    ...tabularNums,
  },
  historyMeta: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  historyTitle: {
    color: colors.textPrimary,
    ...typography.subhead,
    fontWeight: '600',
  },
  historySub: {
    color: colors.textSecondary,
    ...typography.caption1,
    marginTop: 4,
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
