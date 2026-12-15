import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground } from '@/components/AuroraBackground';
import { AuroraSearchBar } from '@/components/AuroraSearchBar';
import { CollectionSheet } from '@/components/CollectionSheet';
import { FullscreenPhotoViewer } from '@/components/FullscreenPhotoViewer';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { PhotoTile } from '@/components/PhotoTile';
import { SavedLoopPlayerModal } from '@/components/SavedLoopPlayerModal';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { VideoCard } from '@/components/VideoCard';
import {
  getDisplayCollectionName,
  getDisplayThumbnailSource,
  getDisplayTitle,
  getKittenImage,
} from '@/services/privacy/kittenMode';
import { formatDuration } from '@/services/providers/eporner';
import {
  getPhotoKey,
  type PhotoItem,
} from '@/services/providers/photoTypes';
import type { LoopItem } from '@/services/providers/redgifs';
import { getMediaKey, type MediaItem } from '@/services/providers/types';
import { type MediaCollection, useLibraryStore } from '@/store/useLibraryStore';
import { useLoopsStore } from '@/store/useLoopsStore';
import { type PhotoCollection, usePhotosStore } from '@/store/usePhotosStore';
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
import { getPhotoImageSource } from '@/utils/imageSource';
import {
  filterAndSortPhotos,
  filterAndSortVideos,
  PHOTO_SORT_OPTIONS,
  type PhotoSortOption,
  pickRandomIndex,
  VIDEO_SORT_OPTIONS,
  type VideoSortOption,
} from '@/utils/libraryFilters';

type MediaTab = 'videos' | 'photos' | 'loops';
type Segment = 'saved' | 'collections' | 'history';
type PhotoSegment = 'saved' | 'collections';

const SEGMENTS: { key: Segment; label: string }[] = [
  { key: 'saved', label: 'Saved' },
  { key: 'collections', label: 'Collections' },
  { key: 'history', label: 'History' },
];

const PHOTO_SEGMENTS: { key: PhotoSegment; label: string }[] = [
  { key: 'saved', label: 'Saved' },
  { key: 'collections', label: 'Collections' },
];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const isLocked = useSecurityUiStore((s) => s.isLocked);
  const bossModeActive = useSecurityUiStore((s) => s.bossModeActive);
  const gameDisguiseActive = useSecurityUiStore((s) => s.gameDisguiseActive);
  const lockSessionId = useSecurityUiStore((s) => s.lockSessionId);

  const [mediaTab, setMediaTab] = useState<MediaTab>('videos');
  const [segment, setSegment] = useState<Segment>('saved');
  const [photoSegment, setPhotoSegment] = useState<PhotoSegment>('saved');
  const [videoQuery, setVideoQuery] = useState('');
  const [videoSort, setVideoSort] = useState<VideoSortOption>('newest');
  const [photoQuery, setPhotoQuery] = useState('');
  const [photoSort, setPhotoSort] = useState<PhotoSortOption>('newest');
  const [photoViewerState, setPhotoViewerState] = useState<{
    index: number;
    session: number;
    token: number;
  } | null>(null);
  const [loopPlayerState, setLoopPlayerState] = useState<{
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
    target: 'video' | 'photo';
    session: number;
  } | null>(null);
  const [editingCollection, setEditingCollection] = useState<MediaCollection | null>(null);
  const [editingPhotoCollection, setEditingPhotoCollection] =
    useState<PhotoCollection | null>(null);
  const [collectionName, setCollectionName] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);

  const photosListRef = useRef<FlatList<PhotoItem>>(null);
  const videosListRef = useRef<FlatList<MediaItem>>(null);

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > 480;
    setShowScrollTop((prev) => (prev === next ? prev : next));
  }, []);

  const handleScrollToTop = useCallback(() => {
    if (mediaTab === 'photos' && photoSegment === 'saved') {
      photosListRef.current?.scrollToOffset({ offset: 0, animated: true });
    } else if (mediaTab === 'videos' && segment === 'saved') {
      videosListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
    setShowScrollTop(false);
  }, [mediaTab, photoSegment, segment]);

  const modalVisible =
    modalState !== null &&
    !isLocked &&
    !bossModeActive &&
    !gameDisguiseActive &&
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
  const photoCollections = usePhotosStore((s) => s.photoCollections);
  const photosById = usePhotosStore((s) => s.photosById);
  const createPhotoCollection = usePhotosStore((s) => s.createPhotoCollection);
  const renamePhotoCollection = usePhotosStore((s) => s.renamePhotoCollection);
  const deletePhotoCollection = usePhotosStore((s) => s.deletePhotoCollection);
  const setPendingSearchTag = usePhotosStore((s) => s.setPendingSearchTag);
  const favoriteLoops = useLoopsStore((s) => s.favoriteLoops);
  const setPendingLoopTag = useLoopsStore((s) => s.setPendingSearchTag);

  const bookmarkSet = useMemo(
    () => new Set(bookmarks.map((b) => getMediaKey(b.providerId, b.id))),
    [bookmarks],
  );

  const filteredBookmarks = useMemo(
    () => filterAndSortVideos(bookmarks, videoQuery, videoSort, kittenMode),
    [bookmarks, videoQuery, videoSort, kittenMode],
  );

  const filteredPhotos = useMemo(
    () => filterAndSortPhotos(favoritePhotos, photoQuery, photoSort, kittenMode),
    [favoritePhotos, photoQuery, photoSort, kittenMode],
  );

  const openPlayer = (item: MediaItem) => {
    putCachedItem(item);
    router.push({
      pathname: '/player/[provider]/[id]',
      params: { provider: item.providerId, id: item.id },
    });
  };

  const handleSurpriseVideo = () => {
    if (filteredBookmarks.length <= 1) return;
    const idx = pickRandomIndex(filteredBookmarks.length);
    if (idx === -1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    openPlayer(filteredBookmarks[idx]);
  };

  const handleSurprisePhoto = () => {
    if (filteredPhotos.length <= 1) return;
    const idx = pickRandomIndex(filteredPhotos.length);
    if (idx === -1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPhotoViewerState({ index: idx, session: lockSessionId, token: Date.now() });
  };

  const openCreateModal = (target: 'video' | 'photo') => {
    setEditingCollection(null);
    setEditingPhotoCollection(null);
    setCollectionName('');
    setModalState({ mode: 'create', target, session: lockSessionId });
  };

  const openRenameModal = (col: MediaCollection) => {
    setEditingPhotoCollection(null);
    setEditingCollection(col);
    setCollectionName(col.name);
    setModalState({ mode: 'rename', target: 'video', session: lockSessionId });
  };

  const openRenamePhotoModal = (col: PhotoCollection) => {
    setEditingCollection(null);
    setEditingPhotoCollection(col);
    setCollectionName(col.name);
    setModalState({ mode: 'rename', target: 'photo', session: lockSessionId });
  };

  const submitCollectionModal = () => {
    const trimmed = collectionName.trim();
    if (!trimmed) return;
    if (modalState?.target === 'photo') {
      if (modalState.mode === 'create') {
        createPhotoCollection(trimmed);
      } else if (editingPhotoCollection) {
        renamePhotoCollection(editingPhotoCollection.id, trimmed);
      }
    } else if (modalState?.mode === 'create') {
      createCollection(trimmed);
    } else if (modalState?.mode === 'rename' && editingCollection) {
      renameCollection(editingCollection.id, trimmed);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setModalState(null);
    setCollectionName('');
    setEditingCollection(null);
    setEditingPhotoCollection(null);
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

  const confirmDeletePhotoCollection = (col: PhotoCollection) => {
    Alert.alert(
      'Delete Collection',
      `Delete “${col.name}”? Saved photos won’t be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deletePhotoCollection(col.id),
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
          {mediaTab === 'videos' && segment === 'saved' && filteredBookmarks.length > 1 ? (
            <Pressable
              onPress={handleSurpriseVideo}
              hitSlop={4}
              style={({ pressed }) => pressed && styles.pressed}
              accessibilityRole="button"
              accessibilityLabel="Surprise me random saved video"
            >
              <LiquidGlassSurface
                variant="regular"
                interactive
                borderRadius={radii.pill}
                style={styles.shuffleBtn}
              >
                <Ionicons name="shuffle-outline" size={18} color={colors.textPrimary} />
              </LiquidGlassSurface>
            </Pressable>
          ) : mediaTab === 'videos' && segment === 'collections' ? (
            <Pressable
              onPress={() => openCreateModal('video')}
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
          ) : mediaTab === 'photos' && photoSegment === 'saved' && filteredPhotos.length > 1 ? (
            <Pressable
              onPress={handleSurprisePhoto}
              hitSlop={4}
              style={({ pressed }) => pressed && styles.pressed}
              accessibilityRole="button"
              accessibilityLabel="Surprise me random saved photo"
            >
              <LiquidGlassSurface
                variant="regular"
                interactive
                borderRadius={radii.pill}
                style={styles.shuffleBtn}
              >
                <Ionicons name="shuffle-outline" size={18} color={colors.textPrimary} />
              </LiquidGlassSurface>
            </Pressable>
          ) : mediaTab === 'photos' && photoSegment === 'collections' ? (
            <Pressable
              onPress={() => openCreateModal('photo')}
              style={({ pressed }) => [
                styles.actionPill,
                { backgroundColor: accent.color },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="add" size={18} color={accent.onAccent} />
              <Text style={[styles.actionPillText, { color: accent.onAccent }]}>New</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.mediaSwitchWrap}>
        <View style={styles.mediaSwitchRow}>
          {(['videos', 'photos', 'loops'] as const).map((tab) => {
            const active = mediaTab === tab;
            const count =
              tab === 'photos'
                ? favoritePhotos.length
                : tab === 'loops'
                  ? favoriteLoops.length
                  : bookmarks.length;
            const iconName =
              tab === 'videos'
                ? 'play-circle-outline'
                : tab === 'photos'
                  ? 'images-outline'
                  : 'infinite-outline';
            const label =
              tab === 'videos' ? 'Videos' : tab === 'photos' ? 'Photos' : 'Loops';
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setMediaTab(tab);
                  setShowScrollTop(false);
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
                  name={iconName}
                  size={15}
                  color={active ? accent.color : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.mediaPillText,
                    active && { color: colors.textPrimary, fontWeight: '700' },
                  ]}
                >
                  {label}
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
                    setShowScrollTop(false);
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
        <View style={styles.segmentWrap}>
          <LiquidGlassSurface variant="regular" borderRadius={radii.md} style={styles.segmentedControl}>
            {PHOTO_SEGMENTS.map((seg) => {
              const active = photoSegment === seg.key;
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
                    setPhotoSegment(seg.key);
                    setShowScrollTop(false);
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

      {mediaTab === 'photos' && photoSegment === 'saved' ? (
        <>
          {favoritePhotos.length > 0 ? (
            <View style={styles.controlsWrap}>
              <AuroraSearchBar
                value={photoQuery}
                onChangeText={setPhotoQuery}
                onSubmit={() => {}}
                onClear={() => setPhotoQuery('')}
                placeholder={
                  kittenMode
                    ? 'Filter cozy tags…'
                    : 'Filter saved photos by tag…'
                }
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sortRow}
              >
                {PHOTO_SORT_OPTIONS.map((opt) => {
                  const active = photoSort === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setPhotoSort(opt.key);
                      }}
                      style={({ pressed }) => [
                        styles.sortChip,
                        active
                          ? {
                              backgroundColor: accent.tintStrong,
                              borderColor: accent.borderStrong,
                            }
                          : styles.sortChipIdle,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sortChipText,
                          active && { color: accent.color, fontWeight: '700' },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
          <FlatList
            ref={photosListRef}
            key="library-photos-2col"
            data={filteredPhotos}
            numColumns={2}
            keyExtractor={(item: PhotoItem) => getPhotoKey(item.source, item.id)}
            columnWrapperStyle={styles.gridRow}
            scrollEventThrottle={32}
            onScroll={handleScroll}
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
              favoritePhotos.length > 0 && photoQuery.trim().length > 0 ? (
                <View style={styles.empty}>
                  <View
                    style={[
                      styles.emptyIconCircle,
                      { backgroundColor: accent.tint, borderColor: accent.borderSubtle },
                    ]}
                  >
                    <Ionicons name="search-outline" size={28} color={accent.color} />
                  </View>
                  <Text style={styles.emptyTitle}>No matching photos</Text>
                  <Text style={styles.emptyText}>
                    No saved photos matched “{photoQuery.trim()}”.
                  </Text>
                  <Pressable
                    style={[styles.emptyBtn, { backgroundColor: accent.color }]}
                    onPress={() => setPhotoQuery('')}
                  >
                    <Text style={[styles.emptyBtnText, { color: accent.onAccent }]}>
                      Clear Filter
                    </Text>
                  </Pressable>
                </View>
              ) : (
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
              )
            }
          />
        </>
      ) : null}

      {mediaTab === 'photos' && photoSegment === 'collections' ? (
        <FlatList
          data={photoCollections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          renderItem={({ item: col }) => {
            const firstId = col.photoIds[0];
            const coverPhoto = firstId
              ? photosById[firstId] ?? favoritePhotos.find((p) => p.id === firstId)
              : undefined;
            const coverSource = kittenMode
              ? firstId
                ? getKittenImage(`${coverPhoto?.source ?? 'realbooru'}:${firstId}`)
                : null
              : coverPhoto
                ? getPhotoImageSource(coverPhoto.thumbnailUrl, coverPhoto.source)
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
                    pathname: '/photo-collection/[id]',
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
                    <Ionicons name="images-outline" size={24} color={accent.color} />
                  )}
                </View>
                <View style={styles.collectionMeta}>
                  <Text style={styles.collectionName} numberOfLines={1}>
                    {displayColName}
                  </Text>
                  <Text style={styles.collectionCount}>
                    {col.photoIds.length}{' '}
                    {col.photoIds.length === 1 ? 'photo' : 'photos'}
                  </Text>
                </View>
                <View style={styles.collectionActions}>
                  <Pressable
                    onPress={() => openRenamePhotoModal(col)}
                    style={styles.iconBtn}
                    accessibilityLabel={`Rename ${displayColName}`}
                  >
                    <Ionicons name="pencil-outline" size={18} color={accent.color} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDeletePhotoCollection(col)}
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
              <Text style={styles.emptyTitle}>No photo collections yet</Text>
              <Text style={styles.emptyText}>
                Create local folders to organize saved photos your way.
              </Text>
              <Pressable
                style={[styles.emptyBtn, { backgroundColor: accent.color }]}
                onPress={() => openCreateModal('photo')}
              >
                <Text style={[styles.emptyBtnText, { color: accent.onAccent }]}>
                  Create Collection
                </Text>
              </Pressable>
            </View>
          }
        />
      ) : null}

      {mediaTab === 'videos' && segment === 'saved' ? (
        <>
          {bookmarks.length > 0 ? (
            <View style={styles.controlsWrap}>
              <AuroraSearchBar
                value={videoQuery}
                onChangeText={setVideoQuery}
                onSubmit={() => {}}
                onClear={() => setVideoQuery('')}
                placeholder="Filter saved videos…"
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sortRow}
              >
                {VIDEO_SORT_OPTIONS.map((opt) => {
                  const active = videoSort === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setVideoSort(opt.key);
                      }}
                      style={({ pressed }) => [
                        styles.sortChip,
                        active
                          ? {
                              backgroundColor: accent.tintStrong,
                              borderColor: accent.borderStrong,
                            }
                          : styles.sortChipIdle,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sortChipText,
                          active && { color: accent.color, fontWeight: '700' },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
          <FlatList
            ref={videosListRef}
            key={layoutMode}
            data={filteredBookmarks}
            numColumns={layoutMode === 'grid' ? 2 : 1}
            keyExtractor={(item) => getMediaKey(item.providerId, item.id)}
            columnWrapperStyle={layoutMode === 'grid' ? styles.gridRow : undefined}
            scrollEventThrottle={32}
            onScroll={handleScroll}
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
              bookmarks.length > 0 && videoQuery.trim().length > 0 ? (
                <View style={styles.empty}>
                  <View
                    style={[
                      styles.emptyIconCircle,
                      { backgroundColor: accent.tint, borderColor: accent.borderSubtle },
                    ]}
                  >
                    <Ionicons name="search-outline" size={28} color={accent.color} />
                  </View>
                  <Text style={styles.emptyTitle}>No matching videos</Text>
                  <Text style={styles.emptyText}>
                    No saved videos matched “{videoQuery.trim()}”.
                  </Text>
                  <Pressable
                    style={[styles.emptyBtn, { backgroundColor: accent.color }]}
                    onPress={() => setVideoQuery('')}
                  >
                    <Text style={[styles.emptyBtnText, { color: accent.onAccent }]}>
                      Clear Filter
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.empty}>
                  <View style={[styles.emptyIconCircle, { backgroundColor: accent.tint, borderColor: accent.borderSubtle }]}>
                    <Ionicons name="bookmark-outline" size={30} color={accent.color} />
                  </View>
                  <Text style={styles.emptyTitle}>No saved videos</Text>
                  <Text style={styles.emptyText}>
                    Tap the bookmark icon on any video to keep it here on-device.
                  </Text>
                </View>
              )
            }
          />
        </>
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
                onPress={() => openCreateModal('video')}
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

      {mediaTab === 'loops' ? (
        <FlatList
          key="library-loops-2col"
          data={favoriteLoops}
          numColumns={2}
          keyExtractor={(item: LoopItem) => item.id}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE },
          ]}
          renderItem={({ item, index }) => {
            const posterSource = kittenMode
              ? getKittenImage(`redgifs:${item.id}`)
              : item.thumbnailUrl
                ? getPhotoImageSource(item.thumbnailUrl, 'redgifs')
                : null;
            return (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setLoopPlayerState({
                    index,
                    session: lockSessionId,
                    token: Date.now(),
                  });
                }}
                style={({ pressed }) => [styles.loopCard, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={kittenMode ? 'Cozy saved loop' : `Saved loop ${item.id}`}
              >
                {posterSource !== null ? (
                  <Image
                    source={posterSource}
                    style={styles.thumbImg}
                    contentFit="cover"
                    transition={160}
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.loopFallback}>
                    <Ionicons name="infinite-outline" size={26} color={colors.textTertiary} />
                  </View>
                )}

                {item.hasAudio && !kittenMode ? (
                  <View style={styles.loopAudioBadge}>
                    <Ionicons name="volume-high" size={11} color={colors.textPrimary} />
                  </View>
                ) : null}

                <View
                  style={[
                    styles.loopBookmarkBadge,
                    {
                      backgroundColor: accent.tintStrong,
                      borderColor: accent.borderStrong,
                    },
                  ]}
                >
                  <Ionicons name="bookmark" size={12} color={accent.color} />
                </View>

                {item.duration > 0 ? (
                  <View style={styles.loopDurationBadge}>
                    <Text style={styles.durationSmallText}>
                      {formatDuration(item.duration)}
                    </Text>
                  </View>
                ) : null}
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
                <Ionicons name="infinite-outline" size={30} color={accent.color} />
              </View>
              <Text style={styles.emptyTitle}>No saved loops</Text>
              <Text style={styles.emptyText}>
                Double-tap or bookmark any clip in the Loops tab to keep it here on-device.
              </Text>
              <Pressable
                style={[styles.emptyBtn, { backgroundColor: accent.color }]}
                onPress={() => router.navigate('/loops')}
              >
                <Text style={[styles.emptyBtnText, { color: accent.onAccent }]}>
                  Browse Loops
                </Text>
              </Pressable>
            </View>
          }
        />
      ) : null}

      <ScrollToTopButton
        visible={
          showScrollTop &&
          ((mediaTab === 'photos' && photoSegment === 'saved') ||
            (mediaTab === 'videos' && segment === 'saved'))
        }
        onPress={handleScrollToTop}
      />

      <SavedLoopPlayerModal
        key={loopPlayerState ? `lib_loop_${loopPlayerState.token}` : 'lib_loop_closed'}
        loops={favoriteLoops}
        initialIndex={loopPlayerState?.index ?? 0}
        visible={loopPlayerState !== null}
        openedSession={loopPlayerState?.session ?? -1}
        onClose={() => setLoopPlayerState(null)}
        onSelectTag={(tag) => {
          setPendingLoopTag(tag);
          router.navigate('/loops');
        }}
      />

      <FullscreenPhotoViewer
        key={photoViewerState ? `lib_viewer_${photoViewerState.token}` : 'lib_viewer_closed'}
        photos={filteredPhotos}
        initialIndex={photoViewerState?.index ?? 0}
        visible={photoViewerState !== null}
        openedSession={photoViewerState?.session ?? -1}
        onClose={() => setPhotoViewerState(null)}
        onSelectTag={(tag, source) => {
          setPendingSearchTag(tag, source);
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
                {modalState?.mode === 'rename'
                  ? modalState.target === 'photo'
                    ? 'Rename Photo Collection'
                    : 'Rename Collection'
                  : modalState?.target === 'photo'
                    ? 'New Photo Collection'
                    : 'New Collection'}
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
  shuffleBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsWrap: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  sortRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  sortChip: {
    height: 30,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortChipIdle: {
    backgroundColor: colors.glassSurface,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  sortChipText: {
    color: colors.textSecondary,
    ...typography.caption1,
    fontWeight: '600',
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
  loopCard: {
    flex: 1,
    aspectRatio: 3 / 4,
    marginBottom: 12,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.cardSurface,
    overflow: 'hidden',
  },
  loopFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loopAudioBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.durationPillBg,
    borderWidth: 1,
    borderColor: colors.durationPillBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loopBookmarkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loopDurationBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: colors.badgeDark,
  },
});
